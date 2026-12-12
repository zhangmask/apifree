// ===== Cloudflare Workers 主入口（洞犀 Rhinoloot 社区版）=====
// 专注：投稿 → 审核 → 展示 + Key 互享，无采集系统

import { FreebieActivity, UserSubmission } from './types';
import { OFFICIAL_TAGS, hasBigComputeSubsidy } from './tag_pools';
import { asText, canSeeSource, catalogEntry, instructions, kinds, loadContentRow, loadEntries, localDay, machineEntry, readFilters, regionCodes, safeUrl, selectEntries, subcategories } from './catalog';
import { catalogView, filterIssue, getBotPage, getExchangePage, getHomePage } from './pages/home';
import { getAdminPage } from './pages/admin';
import { getLoginPage } from './pages/login';
import { getAccountPage, getNotificationsPage } from './pages/account';
import { getSubmitPage } from './pages/submit';
import { getContentPage, getMissingPage } from './pages/content';
import { escapeHtml } from './pages/site';
import { servePreviewCover } from './share-cover';
import {
  hashPassword, verifyPassword, signToken, verifyToken,
  getUserFromRequest, AuthUser, corsHeaders,
  getCredits, addCredits, dailyCheckin
} from './auth';
import {
  handleKeySubmit, handleKeyList, handleKeyClaim, handleKeyView,
  handleKeyDelete, handleKeyTest, handleKeyMyClaims, handleKeyMyShares
} from './keys';

// Cloudflare Workers 环境绑定
export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  ASSETS: Fetcher;
  ENVIRONMENT: string;
  JWT_SECRET?: string;
}

export { corsHeaders };

export default {
  // ===== HTTP 请求处理 =====
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // CORS 预检
    if (method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders(url.origin) });
    }

    try {
      if (path.startsWith('/assets/')) return env.ASSETS.fetch(request);
      // Web 首页
      if (path === '/' || path === '/index.html' || path === '/browse') {
        const now = Date.now();
        const entries = await loadEntries(env.DB, readFilters(url.searchParams).kind, now);
        if (path === '/browse' && method === 'GET' && request.headers.get('Accept') === 'application/json') {
          return Response.json(catalogView(url, entries, now), { headers: { 'Cache-Control': 'no-store', Vary: 'Accept' } });
        }
        const response = page(getHomePage(url, entries, now));
        if (path === '/browse') response.headers.set('Vary', 'Accept');
        return response;
      }

      if (path === '/bot') return page(getBotPage(url));
      if (path === '/login') return page(getLoginPage(url));
      if (path === '/account' || path === '/account/') return page(getAccountPage(url));
      if (path === '/notifications' || path === '/notifications/') return page(getNotificationsPage(url));
      if (path === '/exchange') return page(getExchangePage(url));
      if (path === '/api/catalog' && method === 'GET') return await handleCatalog(request, env);
      if (path === '/feed.xml' && method === 'GET') return await handleFeed(url, env);

      // 管理后台页面
      if (path === '/admin' || path === '/admin/') {
        return new Response(getAdminPage(), {
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }

      // 投稿页
      if (path === '/submit' || path === '/submit/') {
        return new Response(getSubmitPage(url), {
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }

      // 内容详情页（人类可读 + AI 可抓取 SEO/GEO）
      if (path.startsWith('/content/')) {
        const id = Number(path.match(/^\/content\/(\d+)\/?$/)?.[1]);
        const html = Number.isSafeInteger(id) && id > 0 ? await getContentPage(env, id, request) : null;
        return page(html || getMissingPage(url), html ? 200 : 404);
      }

      // AI 抓取入口：llms.txt（全站内容索引，纯文本）
      if (path === '/llms.txt') {
        return await handleLlmsTxt(request, env);
      }

      // 搜索引擎：robots.txt
      if (path === '/robots.txt') {
        const base = new URL(request.url).origin;
        return new Response(
          'User-agent: *\nAllow: /\n\nSitemap: ' + base + '/sitemap.xml\n\n# AI/LLM 索引入口\n# ' + base + '/llms.txt\n# 单条内容 JSON：' + base + '/api/content/<id>\n',
          { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
        );
      }

      // 搜索引擎：sitemap.xml
      if (path === '/sitemap.xml') {
        return await handleSitemap(request, env);
      }

      // AI 抓取入口：单条内容 JSON
      if (path.startsWith('/api/content/') && method === 'GET') {
        const id = Number(path.match(/^\/api\/content\/(\d+)\/?$/)?.[1]);
        if (!Number.isSafeInteger(id) || id <= 0) return json({ error: '参数错误' }, 400);
        return await handleContentJson(request, env, id);
      }

      // 点击统计：还没开放的入口（Token 交换 / 开发者接入）记一笔「谁在哪儿点了」
      if (path === '/api/track' && method === 'POST') {
        return await handleTrack(request, env);
      }

      // 站内通知
      if (path === '/api/notifications' && method === 'GET') {        return await handleNotifications(request, env);
      }
      if (path === '/api/notifications/read' && method === 'POST') {
        return await handleNotificationsRead(request, env);
      }

      // 图片上传（R2，登录用户，前端已压缩至 1MB 以下）
      if (path === '/api/upload' && method === 'POST') {
        return await handleUploadImage(request, env);
      }

      // R2 图片读取
      if (path.startsWith('/media/') && method === 'GET') {
        const id = Number(path.match(/^\/media\/preview\/(\d+)$/)?.[1]);
        if (Number.isSafeInteger(id) && id > 0) return await servePreviewCover(env, id);
        return await handleMediaGet(path, request, env);
      }

      // 健康检查
      if (path === '/api/health') {
        return await handleHealth(request, env);
      }

      // 比赛活动采集分组（给 AI 定时核查用）
      if (path === '/api/collect-groups' && method === 'GET') {
        return await handleCollectGroups(request, env);
      }

      // 种子数据（仅管理员可用，防止未授权写入）
      if (path === '/api/seed' && method === 'POST') {
        const seedUser = await getUserFromRequest(request, env);
        if (!seedUser) return json({ error: '未登录' }, 401);
        if (!seedUser.is_admin) return json({ error: '无权限' }, 403);
        return await handleSeed(request, env);
      }

      // ===== 认证 =====
      // 注册
      if (path === '/api/auth/register' && method === 'POST') {
        return await handleRegister(request, env);
      }
      // 登录
      if (path === '/api/auth/login' && method === 'POST') {
        return await handleLogin(request, env);
      }
      // 当前用户
      if (path === '/api/auth/me' && method === 'GET') {
        return await handleMe(request, env);
      }
      // 每日签到
      if (path === '/api/auth/checkin' && method === 'POST') {
        return await handleCheckin(request, env);
      }
      // 积分查询
      if (path === '/api/auth/credits' && method === 'GET') {
        return await handleCredits(request, env);
      }

      // 活动列表
      if (path === '/api/activities' && method === 'GET') {
        return await handleGetActivities(request, env);
      }

      // 用户投稿（需登录）
      if (path === '/api/activities/submit' && method === 'POST') {
        return await handleSubmitActivity(request, env);
      }

      // ===== 官方后台 =====
      // 待审核列表
      if (path === '/api/admin/pending' && method === 'GET') {
        return await handleAdminPending(request, env);
      }
      // 审核操作（录用/忽略/分类）
      if (path === '/api/admin/review' && method === 'POST') {
        return await handleAdminReview(request, env);
      }
      // 管理员直接添加内容（长期福利/短期快讯）
      if (path === '/api/admin/add' && method === 'POST') {
        return await handleAdminAdd(request, env);
      }
      // 审核日志
      if (path === '/api/admin/logs' && method === 'GET') {
        return await handleAdminLogs(request, env);
      }
      // 已发布内容管理列表
      if (path === '/api/admin/content' && method === 'GET') {
        return await handleAdminContent(request, env);
      }
      // 删除内容（管理员）
      if (path === '/api/admin/delete' && method === 'POST') {
        return await handleAdminDelete(request, env);
      }
      // 管理员列表（仅超级管理员）
      if (path === '/api/admin/admins' && method === 'GET') {
        return await handleAdminAdmins(request, env);
      }
      // 任免管理员（仅超级管理员）
      if (path === '/api/admin/promote' && method === 'POST') {
        return await handleAdminPromote(request, env);
      }
      if (path === '/api/admin/demote' && method === 'POST') {
        return await handleAdminDemote(request, env);
      }

      // ===== API Key 互享池（积分领取）=====
      // 提交 key（需登录，后端真实测试，分享者设定所需积分与名额）
      if (path === '/api/keys/submit' && method === 'POST') {
        return await handleKeySubmit(request, env);
      }
      // 测试 key（不入库）
      if (path === '/api/keys/test' && method === 'POST') {
        return await handleKeyTest(request, env);
      }
      // key 列表（需登录，遮罩，附剩余名额与是否已领）
      if (path === '/api/keys' && method === 'GET') {
        return await handleKeyList(request, env);
      }
      // 我的领取记录
      if (path === '/api/keys/my-claims' && method === 'GET') {
        return await handleKeyMyClaims(request, env);
      }
      // 我分享的 key
      if (path === '/api/keys/my-shares' && method === 'GET') {
        return await handleKeyMyShares(request, env);
      }
      // 领取 key（扣积分、记录、给分享者加积分）
      if (path.startsWith('/api/keys/') && path.endsWith('/claim') && method === 'POST') {
        const id = path.split('/')[3];
        return await handleKeyClaim(request, env, id);
      }
      // 查看完整 key（仅 owner 或已领取者）
      if (path.startsWith('/api/keys/') && path.endsWith('/view') && method === 'GET') {
        const id = path.split('/')[3];
        return await handleKeyView(request, env, id);
      }
      // 删除/撤回 key
      if (path.startsWith('/api/keys/') && path.endsWith('/delete') && method === 'POST') {
        const id = path.split('/')[3];
        return await handleKeyDelete(request, env, id);
      }

      return new Response(
        JSON.stringify({ error: 'Not Found' }),
        { status: 404, headers: corsHeaders(url.origin) }
      );
    } catch (error) {
      console.error('Request error:', error);
      return new Response(
        JSON.stringify({ error: 'Internal Server Error' }),
        { status: 500, headers: corsHeaders(new URL(request.url).origin) }
      );
    }
  }
};

// ===== API 处理函数 =====

/**
 * 健康检查 + 数据库统计
 * GET /api/health
 */
async function handleHealth(request: Request, env: Env): Promise<Response> {
  const origin = new URL(request.url).origin;
  try {
    const activities = await env.DB.prepare(
      `SELECT COUNT(*) as count FROM activities`
    ).first();
    const approved = await env.DB.prepare(
      `SELECT COUNT(*) as count FROM activities WHERE status = 'approved'`
    ).first();

    return new Response(
      JSON.stringify({
        success: true,
        status: 'ok',
        stats: {
          total_activities: activities?.count || 0,
          approved: approved?.count || 0
        },
        timestamp: new Date().toISOString()
      }),
      { headers: corsHeaders(origin) }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: '服务内部错误' }),
      { status: 500, headers: corsHeaders(origin) }
    );
  }
}

/**
 * 比赛活动采集分组清单
 * GET /api/collect-groups
 * 分组 = 平台 + 渠道/账号集合；targets 为可直接核查的入口
 */
async function handleCollectGroups(request: Request, env: Env): Promise<Response> {
  try {
    const rows = await env.DB.prepare(
      `SELECT group_key, name, platform, channel, main_cat, sub_cat, cadence, tier,
              targets_json, note, last_checked_at
         FROM collect_groups WHERE enabled = 1
        ORDER BY tier, group_key`
    ).all();
    const data = (rows.results || []).map((r: any) => {
      let targets: any[] = [];
      try { targets = JSON.parse(r.targets_json || '[]'); } catch (e) { targets = []; }
      const rest: any = { ...r };
      delete rest.targets_json;
      return { ...rest, targets };
    });
    return json({ success: true, count: data.length, data }, 200, request);
  } catch (error) {
    return json({ success: false, error: '分组读取失败' }, 500, request);
  }
}

/**
 * 插入测试种子数据（验证前端联调用）
 * POST /api/seed
 */
async function handleSeed(request: Request, env: Env): Promise<Response> {
  const seeds = [
    {
      source: 'official', source_url: 'https://developers.cloudflare.com/workers/',
      platform: 'Cloudflare', category: 'infra', main_cat: 'api', sub_cat: 'long',
      title: 'Cloudflare Workers 免费额度',
      description: '每天 10 万次免费请求，含 D1 数据库 500MB、KV 1GB、R2 10GB 存储',
      benefit_type: 'free_tier', benefit_amount: '10万请求/天',
      is_time_limited: 0, confidence: 0.95,
      ai_summary: 'Cloudflare 全家桶长期免费，Workers+D1+KV+R2，薅羊毛首选'
    },
    {
      source: 'official', source_url: 'https://openai.com/api/',
      platform: 'OpenAI', category: 'llm', main_cat: 'api', sub_cat: 'short',
      title: 'OpenAI 新用户 $5 体验额度',
      description: '新注册用户可获得 $5 API 体验额度，有效期 3 个月，可调用 GPT-4o 等模型',
      benefit_type: 'credit', benefit_amount: '$5',
      is_time_limited: 1, confidence: 0.85,
      ai_summary: 'OpenAI 新用户限时 $5 额度，3 个月有效，可体验 GPT-4o'
    },
    {
      source: 'ugc', source_url: 'https://open.bigmodel.cn/',
      platform: '智谱AI', category: 'llm', main_cat: 'api', sub_cat: 'short',
      title: '智谱AI 新用户送 2000 万 Token',
      description: '注册即送 2000 万 GLM-4 Token，可用于大模型 API 调用，长期有效',
      benefit_type: 'token', benefit_amount: '2000万 Token',
      is_time_limited: 0, confidence: 0.9,
      ai_summary: '智谱AI 注册即送 2000 万 Token，国产大模型白嫖首选'
    },
    {
      source: 'official', source_url: 'https://www.mapbox.com/pricing',
      platform: 'Mapbox', category: 'map', main_cat: 'api', sub_cat: 'long',
      title: 'Mapbox 地图 API 免费额度',
      description: '每月 5 万次地图加载、5 万次地理编码免费，含导航、卫星图等',
      benefit_type: 'free_tier', benefit_amount: '5万次/月',
      is_time_limited: 0, confidence: 0.92,
      ai_summary: 'Mapbox 地图 API 长期免费 5 万次/月，比 Google Maps 更大方'
    },
    {
      source: 'official', source_url: 'https://supabase.com/pricing',
      platform: 'Supabase', category: 'database', main_cat: 'api', sub_cat: 'long',
      title: 'Supabase 免费数据库套餐',
      description: '500MB PostgreSQL 数据库、1GB 存储、5万月活用户认证、实时订阅',
      benefit_type: 'free_tier', benefit_amount: '500MB DB',
      is_time_limited: 0, confidence: 0.93,
      ai_summary: 'Supabase 免费送 PostgreSQL+认证+存储，全栈后端一站式'
    },
    {
      source: 'official', source_url: 'https://www.twilio.com/docs/messaging',
      platform: 'Twilio', category: 'sms', main_cat: 'api', sub_cat: 'short',
      title: 'Twilio 短信 API 试用额度',
      description: '新用户 $15 试用额度，可发送短信验证码、语音通话等',
      benefit_type: 'trial', benefit_amount: '$15',
      is_time_limited: 1, confidence: 0.8,
      ai_summary: 'Twilio 新用户 $15 短信额度，适合做短信验证码功能'
    },
    {
      source: 'ugc', source_url: 'https://vercel.com/pricing',
      platform: 'Vercel', category: 'infra', main_cat: 'api', sub_cat: 'long',
      title: 'Vercel 免费部署套餐',
      description: '100GB 带宽/月、Serverless 函数、自动 HTTPS、Preview 部署',
      benefit_type: 'free_tier', benefit_amount: '100GB带宽/月',
      is_time_limited: 0, confidence: 0.94,
      ai_summary: 'Vercel 免费部署前端项目，Next.js 原生支持，100GB 带宽'
    },
    {
      source: 'official', source_url: 'https://serpapi.com/pricing',
      platform: 'SerpAPI', category: 'search', main_cat: 'api', sub_cat: 'long',
      title: 'SerpAPI 搜索 API 免费额度',
      description: '每月 100 次免费搜索 API 调用，支持 Google/Bing/百度等',
      benefit_type: 'free_tier', benefit_amount: '100次/月',
      is_time_limited: 0, confidence: 0.85,
      ai_summary: 'SerpAPI 搜索结果抓取，每月 100 次免费，做搜索功能可用'
    },
    {
      source: 'ugc', source_url: 'https://clerk.com/pricing',
      platform: 'Clerk', category: 'auth', main_cat: 'api', sub_cat: 'long',
      title: 'Clerk 认证服务免费额度',
      description: '1 万月活用户免费，含邮箱/手机/社交登录、MFA、用户管理',
      benefit_type: 'free_tier', benefit_amount: '1万MAU',
      is_time_limited: 0, confidence: 0.88,
      ai_summary: 'Clerk 认证服务 1 万月活免费，比 Auth0 更友好的开发者体验'
    }
  ];

  let inserted = 0;
  for (const s of seeds) {
    const existing = await env.DB.prepare(
      `SELECT id FROM activities WHERE title = ?`
    ).bind(s.title).first();
    if (existing) continue;

    await env.DB.prepare(`
      INSERT INTO activities (
        source, source_url, platform, category, main_cat, sub_cat,
        title, description, benefit_type, benefit_amount,
        is_time_limited, confidence, ai_summary, status,
        collected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      s.source, s.source_url, s.platform, s.category,
      s.main_cat, s.sub_cat,
      s.title, s.description, s.benefit_type, s.benefit_amount,
      s.is_time_limited, s.confidence, s.ai_summary, 'approved',
      new Date().toISOString()
    ).run();
    inserted++;
  }

  return new Response(
    JSON.stringify({ success: true, message: `插入 ${inserted} 条种子数据` }),
    { headers: corsHeaders(new URL(request.url).origin) }
  );
}

// ===== 类目体系 =====
// 主类 → 允许的子类
const TAXONOMY = Object.fromEntries(kinds.map(kind => [kind, subcategories(kind).map(([key]) => key)]));
function validTax(mainCat: string, subCat: string): boolean {
  return Object.hasOwn(TAXONOMY, mainCat) && TAXONOMY[mainCat].includes(subCat);
}

// 官方标签白名单（可检索），来自 src/tag_pools.ts；自定义标签不进入 tags 字段（不可检索）
function sanitizeTags(raw: any): string {
  const arr = Array.isArray(raw) ? raw : String(raw || '').split(/[,，]/);
  const cleaned = arr.map(t => String(t).trim()).filter(t => OFFICIAL_TAGS.includes(t));
  return [...new Set(cleaned)].slice(0, 8).join(',');
}

// 赛事优势标签校验：大额算力补贴必须写明 >= $20（约 ¥144）的算力额度
function validatePerkTags(mainCat: string, tags: string, ctx: Record<string, any>): string | null {
  if (mainCat !== 'events') return null;
  if (!tags.split(',').includes('大额算力补贴')) return null;
  if (hasBigComputeSubsidy(ctx)) return null;
  return '「大额算力补贴」需在描述/额度中写明算力补贴金额，且不低于 20 美元（约 ¥144）';
}

// extra_data 白名单键（按主类），防止任意注入
const EXTRA_KEYS = [
  // events
  'reg_start', 'reg_end', 'event_start', 'event_end', 'custom_periods',
  'organizer', 'prize_pool', 'prize_detail', 'eligibility', 'custom_tags',
  // api
  'token_amount', 'model', 'rpm', 'concurrency', 'duration_note', 'benefit_note'
];
function sanitizeExtra(raw: any, allowSponsor = false): string {
  let obj = raw;
  if (typeof raw === 'string') { try { obj = JSON.parse(raw); } catch { return '{}'; } }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return '{}';
  const out: any = {};
  for (const k of EXTRA_KEYS) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') out[k] = obj[k];
  }
  if (Array.isArray(out.custom_periods)) {
    out.custom_periods = out.custom_periods
      .filter((p: any) => p && (p.name || p.start || p.end))
      .slice(0, 10)
      .map((p: any) => ({ name: String(p.name || '').slice(0, 50), start: String(p.start || '').slice(0, 30), end: String(p.end || '').slice(0, 30) }));
  }
  if (Array.isArray(out.custom_tags)) {
    out.custom_tags = out.custom_tags.map((t: any) => String(t).trim().slice(0, 20)).filter(Boolean).slice(0, 5);
  }
  const regions = regionCodes(obj.eligible_regions);
  const steps = instructions(obj.claim_steps);
  const usage = asText(obj.usage_note).slice(0, 1800);
  const sponsor = allowSponsor ? asText(obj.sponsor).slice(0, 120) : '';
  if (regions.length) out.eligible_regions = regions;
  if (steps.length) out.claim_steps = steps;
  if (usage) out.usage_note = usage;
  if (sponsor) out.sponsor = sponsor;
  return JSON.stringify(out);
}

async function handleCatalog(request: Request, env: Env) {
  const url = new URL(request.url);
  const filters = readFilters(url.searchParams);
  const invalid = filterIssue(filters);
  if (invalid) return json({ success: false, error: invalid }, 400, request);
  const now = Date.now();
  const entries = selectEntries(await loadEntries(env.DB, filters.kind, now), filters, now);
  const requested = Number(url.searchParams.get('limit'));
  const limit = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, 100) : 12;
  const offset = (filters.page - 1) * limit;
  const user = request.headers.has('Authorization') ? await getUserFromRequest(request, env) : null;
  return json({ success: true, count: entries.length, page: filters.page, limit,
    data: entries.slice(offset, offset + limit).map(entry => machineEntry(entry, url.origin, !!user)) }, 200, request);
}

async function handleFeed(url: URL, env: Env) {
  const filters = readFilters(url.searchParams);
  const invalid = filterIssue(filters);
  if (invalid) return new Response(invalid, { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const now = Date.now();
  const entries = selectEntries(await loadEntries(env.DB, filters.kind, now), { ...filters, sort: 'updated' }, now).slice(0, 30);
  const browseUrl = new URL('/browse' + url.search, url.origin);
  const xml = (value: unknown) => escapeHtml(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const items = entries.map(entry => {
    const link = `${url.origin}/content/${entry.row.id}${url.searchParams.get('lang') === 'en' ? '?lang=en' : ''}`;
    return `<item><title>${xml(entry.row.title)}</title><link>${xml(link)}</link><guid>${xml(link)}</guid>${entry.updated ? `<pubDate>${new Date(entry.updated).toUTCString()}</pubDate>` : ''}<description>${xml(entry.summary)}</description></item>`;
  }).join('\n');
  return new Response(`<?xml version="1.0" encoding="utf-8"?>\n<rss version="2.0"><channel><title>Rhinoloot</title><link>${xml(browseUrl.href)}</link><description>AI benefits, competitions, tools and tech news</description>${items}</channel></rss>`, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' }
  });
}

/**
 * 获取活动列表
 * GET /api/activities?main_cat=events&sub_cat=hackathon&source=official&limit=20
 */
async function handleGetActivities(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const source = url.searchParams.get('source');
  const mainCat = url.searchParams.get('main_cat');
  const subCat = url.searchParams.get('sub_cat');
  const collectGroup = url.searchParams.get('collect_group');
  const limitParam = url.searchParams.get('limit');
  const limit = (limitParam && !isNaN(Number(limitParam))) ? Math.min(Number(limitParam), 100) : 20;
  const offsetParam = url.searchParams.get('offset');
  const offset = (offsetParam && !isNaN(Number(offsetParam))) ? Number(offsetParam) : 0;

  // 已结束内容仍返回给前台，由 is_expired 标记为「已结束」；pending/rejected 不公开
  let query = `SELECT a.*, u.username AS submitter_name,
    CASE
      WHEN a.status = 'expired' THEN 1
      WHEN COALESCE(NULLIF(a.deadline,''), NULLIF(a.valid_until,''), NULLIF(a.end_date,'')) IS NOT NULL
       AND datetime(
         CASE
           WHEN instr(COALESCE(NULLIF(a.deadline,''), NULLIF(a.valid_until,''), NULLIF(a.end_date,'')), ' ') = 0
            AND instr(COALESCE(NULLIF(a.deadline,''), NULLIF(a.valid_until,''), NULLIF(a.end_date,'')), 'T') = 0
           THEN COALESCE(NULLIF(a.deadline,''), NULLIF(a.valid_until,''), NULLIF(a.end_date,'')) || ' 23:59:59'
           ELSE replace(COALESCE(NULLIF(a.deadline,''), NULLIF(a.valid_until,''), NULLIF(a.end_date,'')), 'T', ' ')
         END
       ) < datetime('now','+8 hours')
      THEN 1 ELSE 0
    END AS is_expired,
    COALESCE(NULLIF(a.deadline,''), NULLIF(a.valid_until,''), NULLIF(a.end_date,'')) AS effective_end
    FROM activities a
    LEFT JOIN users u ON a.submitted_by = u.id
    WHERE a.status IN ('approved','expired')`;
  const params: any[] = [];

  if (source) {
    query += ` AND a.source = ?`;
    params.push(source);
  }
  if (mainCat) {
    query += ` AND a.main_cat = ?`;
    params.push(mainCat);
  }
  if (subCat) {
    query += ` AND a.sub_cat = ?`;
    params.push(subCat);
  }
  if (collectGroup) {
    query += ` AND a.collect_group = ?`;
    params.push(collectGroup);
  }

  // 纯展示：统一按发布时间倒序
  query += ` ORDER BY a.created_at DESC LIMIT ? OFFSET ?`;
  params.push(limit, offset);

  const { results } = await env.DB.prepare(query).bind(...params).all();

  // 短期福利：未登录只隐藏领取入口（source_url），标题与额度照常展示
  const user = await getUserFromRequest(request, env);
  const loggedIn = !!user;
  const data = results.map((a: any) => {
    if (a.sub_cat === 'short' && !loggedIn) {
      return { ...a, source_url: null, locked: true };
    }
    return { ...a, locked: false };
  });

  return new Response(
    JSON.stringify({
      success: true,
      data,
      count: data.length,
      loggedIn
    }),
    { headers: { ...corsHeaders(new URL(request.url).origin), 'Cache-Control': 'no-store' } }
  );
}

/**
 * 用户投稿活动
 * POST /api/activities/submit  需登录
 */
async function handleSubmitActivity(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '请先登录' }, 401);

  const body: any = await request.json();
  const platform = String(body.platform || '').trim();
  const title = String(body.title || '').trim();
  const mainCat = String(body.main_cat || '');
  const subCat = String(body.sub_cat || '');
  const sourceUrl = String(body.source_url || '').trim();
  const initialSourceUrl = String(body.initial_source_url || '').trim() || null;
  const description = String(body.description || '').trim();
  const benefitAmount = String(body.benefit_amount || '').trim();
  const benefitType = String(body.benefit_type || 'free_tier');
  const contentMd = String(body.content_md || '').trim().slice(0, 50000);
  const coverImage = String(body.cover_image || '').trim() || null;
  const isLlmApi = body.is_llm_api ? 1 : 0;
  const tags = sanitizeTags(body.tags);
  const extraData = sanitizeExtra(body.extra_data, !!user.is_admin);
  const isTimeLimited = subCat === 'short' ? 1 : 0;
  const endDate = String(body.end_date || '').trim().slice(0, 10) || null;

  if (!platform || !title) {
    return json({ error: '平台和标题必填' }, 400);
  }
  if (!validTax(mainCat, subCat)) {
    return json({ error: '请选择正确的分类' }, 400);
  }
  // 所有信息必须有官方来源
  if (!sourceUrl || !/^https?:\/\//i.test(sourceUrl)) {
    return json({ error: '必须填写信息来源链接（官方来源，http/https）' }, 400);
  }
  const perkErr = validatePerkTags(mainCat, tags, {
    benefit_amount: benefitAmount,
    quota_amount: body.quota_amount,
    description,
    content_md: contentMd,
    extra_data: extraData,
  });
  if (perkErr) return json({ error: perkErr }, 400);
  // API 短期活动：模型 / Token 数 / 并发 / 分钟限制 必填
  if (mainCat === 'api' && subCat === 'short') {
    let extra: any = {};
    try { extra = JSON.parse(extraData); } catch {}
    if (!extra.model || !extra.token_amount) {
      return json({ error: '短期活动必须写明模型名称和赠送 Token 数量' }, 400);
    }
    if (!extra.rpm || !extra.concurrency) {
      return json({ error: '短期活动必须填写并发数与每分钟请求限制（RPM）' }, 400);
    }
  }

  // 管理员/总管理员投稿 = 直接发布，带官方标签
  const isAdmin = !!(user as any).is_admin;
  const finalStatus = isAdmin ? 'approved' : 'pending_review';
  const finalSource = isAdmin ? 'official' : 'ugc';
  const finalTags = isAdmin
    ? (tags ? '官方,' + tags : '官方')
    : tags;

  const result = await env.DB.prepare(`
    INSERT INTO activities (
      source, source_url, initial_source_url, platform, category, main_cat, sub_cat,
      title, description, benefit_type, benefit_amount,
      is_time_limited, start_date, end_date,
      confidence, ai_summary, status, submitted_by,
      content_md, cover_image, extra_data, is_llm_api, tags,
      collected_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    finalSource, sourceUrl, initialSourceUrl, platform, mainCat + '/' + subCat, mainCat, subCat,
    title, description, benefitType, benefitAmount,
    isTimeLimited, null, endDate,
    0.5, '', finalStatus, user.id,
    contentMd, coverImage, extraData, isLlmApi, finalTags,
    new Date().toISOString()
  ).run();
  const id = result.meta.last_row_id;

  // 更新用户提交计数
  await env.DB.prepare(
    `UPDATE users SET submission_count = submission_count + 1 WHERE id = ?`
  ).bind(user.id).run();

  const msg = isAdmin
    ? '已直接发布（官方收录），并带有官方标签'
    : '投稿成功，等待官方审核，结果将通过站内通知告知';
  return json({ success: true, message: msg, published: isAdmin });
}

/**
 * 图片上传 POST /api/upload  需登录
 * 前端已压缩至 1MB 以下；服务端再校验一次
 */
async function handleUploadImage(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '请先登录' }, 401);

  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.startsWith('image/')) {
    return json({ error: '仅支持图片文件' }, 400);
  }
  const buf = await request.arrayBuffer();
  if (buf.byteLength > 1024 * 1024) {
    return json({ error: '图片必须压缩到 1MB 以内' }, 400);
  }
  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif'
  };
  const ext = extMap[contentType.split(';')[0].trim()] || 'jpg';
  const key = 'img/' + user.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;

  await env.MEDIA.put(key, buf, {
    httpMetadata: { contentType: contentType.split(';')[0].trim(), cacheControl: 'public, max-age=31536000, immutable' }
  });

  return json({ success: true, url: '/media/' + key });
}

/**
 * R2 图片读取 GET /media/:key
 */
async function handleMediaGet(path: string, request: Request, env: Env): Promise<Response> {
  const key = decodeURIComponent(path.slice('/media/'.length));
  // 防止路径穿越：移除所有 /../ 和 /./ 序列后验证
  const normalized = key.replace(/\/\.\.\//g, '/').replace(/\/\.\//g, '/');
  if (!normalized.startsWith('img/') || normalized !== key) return json({ error: 'Not found' }, 404, request);
  const obj = await env.MEDIA.get(key);
  if (!obj) return json({ error: 'Not found' }, 404, request);
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', obj.httpEtag);
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(obj.body, { headers });
}

/**
 * 点赞活动（已下线：纯展示，无点赞）
 */

// ===== 工具函数 =====
// corsHeaders 已从 auth.ts 导入

// ========================================================
//  认证 handler
// ========================================================

/**
 * 注册 POST /api/auth/register
 * { email, password, username }
 */
async function handleRegister(request: Request, env: Env): Promise<Response> {
  const body: any = await request.json();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const username = String(body.username || '').trim();

  if (!email || !password) {
    return json({ error: '邮箱和密码必填' }, 400);
  }
  if (password.length < 8) {
    return json({ error: '密码至少 8 位' }, 400);
  }
  if (!username) {
    return json({ error: '用户名必填' }, 400);
  }

  // 检查邮箱是否已注册
  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) {
    return json({ error: '该邮箱已注册' }, 409);
  }
  // 检查用户名
  const existingName = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first();
  if (existingName) {
    return json({ error: '该用户名已被占用' }, 409);
  }

  const passwordHash = await hashPassword(password);
  // 第一个注册的用户设为超级管理员（站长），之后由超管任免管理员
  const userCount = await env.DB.prepare('SELECT COUNT(*) as c FROM users').first();
  const isFirst = userCount && (userCount as any).c === 0;
  const isAdmin = isFirst ? 1 : 0;
  const adminLevel = isFirst ? 2 : 0;

  const result = await env.DB.prepare(
    'INSERT INTO users (email, username, password_hash, is_admin, admin_level) VALUES (?, ?, ?, ?, ?)'
  ).bind(email, username, passwordHash, isAdmin, adminLevel).run();

  const user: AuthUser = {
    id: result.meta.last_row_id as number,
    email, username,
    is_vip: 0, is_admin: isAdmin, admin_level: adminLevel
  };
  const token = await signToken(user, env);

  return json({ success: true, token, user: { ...user, credits: 100 } });
}

/**
 * 登录 POST /api/auth/login
 * { email, password }
 */
async function handleLogin(request: Request, env: Env): Promise<Response> {
  const body: any = await request.json();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!email || !password) {
    return json({ error: '邮箱和密码必填' }, 400);
  }

  const row = await env.DB.prepare(
    'SELECT * FROM users WHERE email = ?'
  ).bind(email).first() as any;

  if (!row || !row.password_hash) {
    return json({ error: '邮箱或密码错误' }, 401);
  }

  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) {
    return json({ error: '邮箱或密码错误' }, 401);
  }

  const user: AuthUser = {
    id: row.id, email: row.email, username: row.username,
    is_vip: row.is_vip,
    is_admin: row.admin_level >= 1 ? 1 : row.is_admin,
    admin_level: row.admin_level ?? (row.is_admin ? 1 : 0)
  };
  const token = await signToken(user, env);

  return json({ success: true, token, user: { ...user, credits: row.credits ?? 100 } });
}

/**
 * 当前用户 GET /api/auth/me
 */
async function handleMe(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  const credits = await getCredits(env, user.id);
  const row = await env.DB.prepare('SELECT last_checkin, submission_count, created_at FROM users WHERE id = ?').bind(user.id).first() as any;
  return json({ success: true, user: { ...user, credits, last_checkin: row?.last_checkin ?? null, submission_count: row?.submission_count ?? 0, created_at: row?.created_at ?? null } });
}

/**
 * 每日签到 POST /api/auth/checkin  +10 积分/天
 */
async function handleCheckin(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  const r = await dailyCheckin(env, user.id);
  return json({ success: r.ok, ...r }, r.ok ? 200 : 400);
}

/**
 * 积分查询 GET /api/auth/credits
 */
async function handleCredits(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  const credits = await getCredits(env, user.id);
  return json({ success: true, credits });
}

// ========================================================
//  后台审核 handler
// ========================================================

/**
 * 待审核列表 GET /api/admin/pending
 * 需管理员登录
 */
async function handleAdminPending(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (!user.is_admin) return json({ error: '无权限' }, 403);

  const { results } = await env.DB.prepare(
    `SELECT a.*, u.username AS submitter_name
     FROM activities a
     LEFT JOIN users u ON a.submitted_by = u.id
     WHERE a.status = 'pending_review'
     ORDER BY a.created_at DESC LIMIT 50`
  ).all();

  return json({ success: true, data: results });
}

/**
 * 审核 POST /api/admin/review
 * { activity_id, action: 'approve'|'reject', main_cat?, sub_cat?, ai_summary?, reason? }
 * approve → status=approved + 站内通知投稿者
 * reject  → status=rejected + 必填原因 + 站内通知投稿者
 */
async function handleAdminReview(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (!user.is_admin) return json({ error: '无权限' }, 403);

  const body: any = await request.json();
  const activityId = parseInt(body.activity_id);
  if (isNaN(activityId)) return json({ error: '参数错误' }, 400);
  const action = String(body.action || '');

  if (!activityId || !['approve', 'reject'].includes(action)) {
    return json({ error: '参数错误' }, 400);
  }

  const act = await env.DB.prepare(
    'SELECT id, title, submitted_by FROM activities WHERE id = ?'
  ).bind(activityId).first() as any;
  if (!act) return json({ error: '内容不存在' }, 404);

  if (action === 'reject') {
    const reason = String(body.reason || '').trim();
    if (!reason) {
      return json({ error: '驳回必须填写具体原因，将站内通知投稿者' }, 400);
    }
    await env.DB.prepare(
      "UPDATE activities SET status = 'rejected', updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    ).bind(activityId).run();
    await env.DB.prepare(
      'INSERT INTO admin_audit_logs (admin_id, admin_name, action, target_id, target_title, detail) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(user.id, user.username, 'reject', activityId, act.title, JSON.stringify({ reason })).run();
    // 站内通知投稿者（含驳回原因）
    if (act.submitted_by) {
      await env.DB.prepare(
        'INSERT INTO notifications (user_id, type, title, body, link) VALUES (?, ?, ?, ?, ?)'
      ).bind(act.submitted_by, 'review',
        '投稿未通过：《' + act.title + '》',
        '原因：' + reason, null).run();
    }
    return json({ success: true, message: '已驳回，并已站内通知投稿者' });
  }

  // approve：归类到主类/子类
  const mainCat = String(body.main_cat || '');
  const subCat = String(body.sub_cat || '');
  if (!validTax(mainCat, subCat)) {
    return json({ error: '请选择正确的归类' }, 400);
  }
  const isTimeLimited = subCat === 'short' ? 1 : 0;
  const aiSummary = body.ai_summary || null;

  await env.DB.prepare(
    `UPDATE activities
     SET status = 'approved', main_cat = ?, sub_cat = ?, is_time_limited = ?,
         category = ?, ai_summary = COALESCE(?, ai_summary),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).bind(mainCat, subCat, isTimeLimited, mainCat + '/' + subCat, aiSummary, activityId).run();

  // 投稿被录用奖励投稿者 +50 积分
  if (act.submitted_by) {
    await addCredits(env, act.submitted_by, 50);
    // 站内通知投稿者
    await env.DB.prepare(
      'INSERT INTO notifications (user_id, type, title, body, link) VALUES (?, ?, ?, ?, ?)'
    ).bind(act.submitted_by, 'review',
      '投稿已通过：《' + act.title + '》',
      '你的投稿已被录用并发布，奖励 50 积分。', '/content/' + activityId).run();
  }

  // 写审核日志
  await env.DB.prepare(
    'INSERT INTO admin_audit_logs (admin_id, admin_name, action, target_id, target_title, detail) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(user.id, user.username, 'approve', activityId, act.title, JSON.stringify({ main_cat: mainCat, sub_cat: subCat })).run();
  return json({ success: true, message: '已录用并归类，投稿者 +50 积分，并已站内通知' });
}

/**
 * 管理员直接添加内容 POST /api/admin/add
 * { platform, title, main_cat, sub_cat, source_url, description, benefit_amount, benefit_type, ai_summary, end_date? }
 * 管理员和超级管理员都可发布
 */
async function handleAdminAdd(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (!user.is_admin) return json({ error: '无权限' }, 403);

  const body: any = await request.json();
  const platform = String(body.platform || '').trim();
  const title = String(body.title || '').trim();
  const mainCat = String(body.main_cat || '');
  const subCat = String(body.sub_cat || '');
  const sourceUrl = String(body.source_url || '').trim();
  const initialSourceUrl = String(body.initial_source_url || '').trim() || null;
  const description = String(body.description || '').trim();
  const benefitAmount = String(body.benefit_amount || '').trim();
  const benefitType = String(body.benefit_type || 'free_tier');
  const aiSummaryInput = String(body.ai_summary || '').trim();
  const contentMd = String(body.content_md || '').trim().slice(0, 50000);
  const coverImage = String(body.cover_image || '').trim() || null;
  const isLlmApi = body.is_llm_api ? 1 : 0;
  const tags = sanitizeTags(body.tags);
  const extraData = sanitizeExtra(body.extra_data, true);
  const endDate = String(body.end_date || '').trim().slice(0, 10) || null;

  if (!platform || !title) {
    return json({ error: '平台和标题必填' }, 400);
  }
  if (!validTax(mainCat, subCat)) {
    return json({ error: '请选择正确的分类' }, 400);
  }

  const perkErr = validatePerkTags(mainCat, tags, {
    benefit_amount: benefitAmount,
    quota_amount: body.quota_amount,
    description,
    content_md: contentMd,
    extra_data: extraData,
  });
  if (perkErr) return json({ error: perkErr }, 400);

  const isTimeLimited = subCat === 'short' ? 1 : 0;
  const finalTags = tags ? '官方,' + tags : '官方';
  const aiSummary = aiSummaryInput || description.slice(0, 160);
  const result = await env.DB.prepare(`
    INSERT INTO activities (
      source, source_url, initial_source_url, platform, category, main_cat, sub_cat,
      title, description, benefit_type, benefit_amount,
      is_time_limited, start_date, end_date,
      confidence, ai_summary, status, submitted_by,
      content_md, cover_image, extra_data, is_llm_api, tags,
      collected_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    'official', sourceUrl, initialSourceUrl, platform, mainCat + '/' + subCat, mainCat, subCat,
    title, description, benefitType, benefitAmount,
    isTimeLimited, null, endDate,
    1.0, aiSummary, 'approved', user.id,
    contentMd, coverImage, extraData, isLlmApi, finalTags,
    new Date().toISOString()
  ).run();

  // D1 Workers runtime: last_row_id is in result.meta, fallback to SELECT
  const newId = result.meta?.last_row_id
    || (await env.DB.prepare('SELECT last_insert_rowid() AS id').first())?.id
    || 0;

  // 写审核日志
  if (newId) {
    await env.DB.prepare(
      'INSERT INTO admin_audit_logs (admin_id, admin_name, action, target_id, target_title, detail) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(user.id, user.username, 'publish', newId, title, JSON.stringify({ platform, main_cat: mainCat, sub_cat: subCat, source_url: sourceUrl, benefit_amount: benefitAmount })).run();
  }

  return json({ success: true, id: newId, message: '已发布' });
}

/**
 * 管理员列表 GET /api/admin/admins（仅超级管理员）
 */
async function handleAdminAdmins(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (user.admin_level !== 2) return json({ error: '仅超级管理员可管理管理员' }, 403);

  const { results } = await env.DB.prepare(
    `SELECT id, username, admin_level, created_at FROM users WHERE admin_level > 0 ORDER BY admin_level DESC, created_at ASC`
  ).all();

  return json({ success: true, data: results });
}

/**
 * 添加管理员 POST /api/admin/promote（仅超级管理员）
 * { identifier }  // 用户名或邮箱
 */
async function handleAdminPromote(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (user.admin_level !== 2) return json({ error: '仅超级管理员可任免管理员' }, 403);

  const body: any = await request.json();
  const identifier = String(body.identifier || '').trim().toLowerCase();
  if (!identifier) return json({ error: '请输入用户名或邮箱' }, 400);

  const target = await env.DB.prepare(
    'SELECT id, username, email, admin_level FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?'
  ).bind(identifier, identifier).first() as any;

  if (!target) return json({ error: '未找到该用户' }, 404);
  if (target.admin_level > 0) return json({ error: '该用户已是管理员' }, 400);

  await env.DB.prepare(
    'UPDATE users SET admin_level = 1, is_admin = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).bind(target.id).run();

  await env.DB.prepare(
    'INSERT INTO admin_audit_logs (admin_id, admin_name, action, target_id, target_title, detail) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(user.id, user.username, 'promote', target.id, target.username, '{}').run();

  return json({ success: true, message: '已将 @' + target.username + ' 设为管理员' });
}

/**
 * 移除管理员 POST /api/admin/demote（仅超级管理员，不能动超级管理员）
 * { user_id }
 */
async function handleAdminDemote(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (user.admin_level !== 2) return json({ error: '仅超级管理员可任免管理员' }, 403);

  const body: any = await request.json();
  const targetId = parseInt(body.user_id);
  if (isNaN(targetId)) return json({ error: '参数错误' }, 400);
  if (!targetId) return json({ error: '参数错误' }, 400);
  if (targetId === user.id) return json({ error: '不能移除自己' }, 400);

  const target = await env.DB.prepare(
    'SELECT id, username, admin_level FROM users WHERE id = ?'
  ).bind(targetId).first() as any;

  if (!target) return json({ error: '未找到该用户' }, 404);
  if (target.admin_level === 2) return json({ error: '不能移除超级管理员' }, 400);
  if (target.admin_level === 0) return json({ error: '该用户不是管理员' }, 400);

  await env.DB.prepare(
    'UPDATE users SET admin_level = 0, is_admin = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).bind(targetId).run();

  await env.DB.prepare(
    'INSERT INTO admin_audit_logs (admin_id, admin_name, action, target_id, target_title, detail) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(user.id, user.username, 'demote', target.id, target.username, '{}').run();

  return json({ success: true, message: '已移除 @' + target.username + ' 的管理员权限' });
}

/**
 * 审核日志 GET /api/admin/logs
 */
async function handleAdminLogs(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (!user.is_admin) return json({ error: '无权限' }, 403);

  const { results } = await env.DB.prepare(
    `SELECT id, admin_id, admin_name, action, target_id, target_title, detail, created_at
     FROM admin_audit_logs
     ORDER BY created_at DESC
     LIMIT 100`
  ).all();

  return json({ success: true, data: results, count: results.length });
}

/**
 * 已发布内容管理列表 GET /api/admin/content（管理员）
 */
async function handleAdminContent(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (!user.is_admin) return json({ error: '无权限' }, 403);
  const { results } = await env.DB.prepare(
    `SELECT a.id, a.title, a.description, a.main_cat, a.sub_cat, a.platform, a.tags,
            a.source, a.created_at, u.username AS submitter_name
     FROM activities a
     LEFT JOIN users u ON a.submitted_by = u.id
     WHERE a.status = 'approved'
     ORDER BY a.created_at DESC
     LIMIT 200`
  ).all();
  return json({ success: true, data: results, count: results.length });
}

/**
 * 删除内容 POST /api/admin/delete（管理员）
 * { activity_id }  彻底删除内容及其点赞记录，记日志并通知投稿者
 */
async function handleAdminDelete(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (!user.is_admin) return json({ error: '无权限' }, 403);

  const body: any = await request.json().catch(() => ({}));
  const activityId = parseInt(body.activity_id);
  if (isNaN(activityId)) return json({ error: '参数错误' }, 400);
  if (!activityId) return json({ error: '参数错误' }, 400);

  const act = await env.DB.prepare(
    'SELECT id, title, status, submitted_by FROM activities WHERE id = ?'
  ).bind(activityId).first() as any;
  if (!act) return json({ error: '内容不存在' }, 404);

  // 删除内容
  await env.DB.prepare('DELETE FROM activities WHERE id = ?').bind(activityId).run();

  // 审计日志
  await env.DB.prepare(
    'INSERT INTO admin_audit_logs (admin_id, admin_name, action, target_id, target_title, detail) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(user.id, user.username, 'delete', activityId, act.title,
    JSON.stringify({ status_before: act.status })).run();

  // 通知投稿者（若非管理员自己发布）
  if (act.submitted_by && act.submitted_by !== user.id) {
    await env.DB.prepare(
      'INSERT INTO notifications (user_id, type, title, body, link) VALUES (?, ?, ?, ?, ?)'
    ).bind(act.submitted_by, 'review',
      '内容已删除：《' + act.title + '》',
        '管理员已删除该内容，如有疑问请联系管理员', null).run();
  }

  return json({ success: true, message: '已删除《' + act.title + '》' });
}

/**
 * 站内通知列表 GET /api/notifications
 */
async function handleNotifications(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  const { results } = await env.DB.prepare(
    `SELECT id, type, title, body, link, is_read, created_at
     FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`
  ).bind(user.id).all();
  const unread = await env.DB.prepare(
    'SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0'
  ).bind(user.id).first() as any;
  return json({ success: true, data: results, unread: unread?.c || 0 });
}

/**
 * 标记通知已读 POST /api/notifications/read { id? }  无 id 则全部已读
 */
async function handleNotificationsRead(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  const body: any = await request.json().catch(() => ({}));
  if (body.id) {
    const nid = parseInt(body.id);
    if (!isNaN(nid)) {
      await env.DB.prepare(
        'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?'
      ).bind(nid, user.id).run();
    }
  } else {
    await env.DB.prepare(
      'UPDATE notifications SET is_read = 1 WHERE user_id = ?'
    ).bind(user.id).run();
  }
  return json({ success: true });
}

/**
 * llms.txt：AI 抓取入口，全站已发布内容索引（纯文本）
 * GET /llms.txt
 */
async function handleLlmsTxt(request: Request, env: Env): Promise<Response> {
  const base = new URL(request.url).origin;
  const { results } = await env.DB.prepare(
    `SELECT id, title, platform, main_cat, sub_cat, ai_summary, description, tags, collected_at
     FROM activities WHERE status = 'approved' ORDER BY created_at DESC LIMIT 500`
  ).all() as any;
  const lines: string[] = [
    '# 洞犀 Rhinoloot',
    '',
    '> 洞犀 Rhinoloot 收录 AI 赛事、开发者工具、API 福利与科技资讯。Rhinoloot indexes AI benefits, competitions, tools and tech news.',
    '> 每条内容的机器可读版本见 /api/content/<id>，人类可读版本见 /content/<id>。',
    '',
    '- 筛选与分页 / Filtered JSON: ' + base + '/api/catalog',
    '- 接入说明 / Bot guide: ' + base + '/bot?lang=en',
    '- 最近变化 / RSS: ' + base + '/feed.xml',
    ''
  ];
  const catName: Record<string, string> = {
    events: '比赛活动', products: '产品推荐', api: 'API 福利', news: '科技资讯'
  };
  for (const a of results) {
    lines.push('## ' + a.title);
    lines.push('- URL: ' + base + '/content/' + a.id);
    lines.push('- JSON: ' + base + '/api/content/' + a.id);
    lines.push('- 分类: ' + (catName[a.main_cat] || a.main_cat) + ' / ' + (a.sub_cat || ''));
    if (a.platform) lines.push('- 平台: ' + a.platform);
    if (a.tags) lines.push('- 标签: ' + a.tags);
    const sum = (a.ai_summary || a.description || '').slice(0, 200);
    if (sum) lines.push('- 摘要: ' + sum);
    lines.push('');
  }
  return new Response(lines.join('\n'), {
    headers: { ...corsHeaders(base), 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

/**
 * 站点地图 GET /sitemap.xml（approved 内容全列表，SEO 抓取入口）
 */
async function handleSitemap(request: Request, env: Env): Promise<Response> {
  const base = new URL(request.url).origin;
  const { results } = await env.DB.prepare(
    `SELECT id FROM activities WHERE status = 'approved' ORDER BY created_at DESC LIMIT 1000`
  ).all() as any;
  const urls: Array<[string, string, string]> = [
    [base + '/', '1.0', 'daily'],
    [base + '/browse', '0.9', 'daily'],
    ...kinds.map((kind): [string, string, string] => [base + '/browse?kind=' + kind, '0.8', 'daily']),
    [base + '/bot', '0.7', 'monthly'],
    [base + '/submit', '0.3', 'monthly']
  ];
  for (const a of results || []) urls.push([base + '/content/' + a.id, '0.8', 'weekly']);
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => '  <url><loc>' + escapeHtml(u[0]) + '</loc><changefreq>' + u[2] + '</changefreq><priority>' + u[1] + '</priority></url>').join('\n') +
    '\n</urlset>';
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' }
  });
}

/**
 * 单条内容机器可读 JSON GET /api/content/:id
 */
async function handleContentJson(request: Request, env: Env, id: number): Promise<Response> {
  const base = new URL(request.url).origin;
  const a = await loadContentRow(env.DB, id);
  if (!a) return json({ error: '内容不存在或未发布' }, 404, request);
  const entry = catalogEntry(a);
  const loggedIn = entry.locked && !!(await getUserFromRequest(request, env));
  const gated = !canSeeSource(a, loggedIn);
  const data = machineEntry(entry, base, loggedIn);
  const extra = { ...entry.extra };
  if (gated) for (const key of ['claim_url', 'claim_steps', 'claim', 'registration', 'registration_url']) delete extra[key];
  return json({
    success: true,
    data: {
      ...data,
      availability: entry.state,
      summary: a.ai_summary || a.description || null,
      description: a.description,
      content_md: a.content_md || null,
      extra,
      is_llm_api: !!a.is_llm_api,
      expired: entry.state === 'ended',
      effective_end: entry.deadline === null ? null : localDay(entry.deadline),
      benefit: { type: a.benefit_type, amount: a.benefit_amount, time_limited: !!a.is_time_limited },
      source_tier: a.source_tier || null,
      channel_type: a.channel_type || null,
      value_level: a.value_level || null,
      quota_amount: a.quota_amount || null,
      need_card: entry.needCard,
      deadline: a.deadline || null,
      valid_until: a.valid_until || null,
      tier_code: a.tier_code || null,
      source_url: data.claim.official_url,
      end_date: a.end_date,
      submitter: a.submitter_name,
      cover_image: entry.cover,
      initial_source_url: gated ? null : safeUrl(a.initial_source_url),
      published_at: a.collected_at
    }
  }, 200, request);
}

// ===== 点击统计 =====
// 「Token 交换」「开发者接入」还没开放，但要先知道有多少人想用。
// 只记 target / 页面 / locale / UA，登录用户另外记 user_id 和冗余的账号信息；不存任何页面内容。
const TRACK_TARGETS = new Set(['exchange', 'developer']);

async function handleTrack(request: Request, env: Env) {
  let payload: any = null;
  try { payload = await request.json(); } catch { payload = null; }
  const target = typeof payload?.target === 'string' ? payload.target : '';
  if (!TRACK_TARGETS.has(target)) return json({ error: '参数错误' }, 400, request);

  const clip = (value: unknown, max: number) => typeof value === 'string' ? value.slice(0, max) : null;
  const user = await getUserFromRequest(request, env).catch(() => null);
  try {
    await env.DB.prepare(
      `INSERT INTO click_events (target, user_id, user_name, user_email, page, locale, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      target,
      user?.id ?? null,
      user?.username ?? null,
      user?.email ?? null,
      clip(payload?.page, 200),
      clip(payload?.locale, 8),
      clip(request.headers.get('User-Agent'), 200)
    ).run();
  } catch (error) {
    // 表没建好也不能让按钮卡住：照样返回 200，只是不计数
    console.error('track insert failed', error);
    return json({ success: false, counted: false, total: null }, 200, request);
  }
  const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM click_events WHERE target = ?')
    .bind(target).first<{ n: number }>().catch(() => null);
  return json({ success: true, counted: true, total: total?.n ?? null }, 200, request);
}

function page(html: string, status = 200) {
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

// JSON 响应辅助（自动附加 CORS 安全头，origin 来自当前请求）
function json(data: any, status = 200, request?: Request): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(request ? new URL(request.url).origin : undefined), 'Cache-Control': 'no-store' }
  });
}

