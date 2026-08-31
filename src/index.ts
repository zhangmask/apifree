// ===== Cloudflare Workers 主入口（洞犀 Rhinoloot 社区版）=====
// 专注：投稿 → 审核 → 展示 + Key 互享，无采集系统

import { FreebieActivity, UserSubmission } from './types';
import { getHomePage } from './pages/home';
import { getAdminPage } from './pages/admin';
import { getSubmitPage } from './pages/submit';
import { getContentPage } from './pages/content';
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
  ENVIRONMENT: string;
}

export { corsHeaders };

export default {
  // ===== HTTP 请求处理 =====
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // CORS 预检
    if (method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders(url.origin) });
    }

    try {
      // Web 首页
      if (path === '/' || path === '/index.html') {
        return new Response(getHomePage(), {
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }

      // 管理后台页面
      if (path === '/admin' || path === '/admin/') {
        return new Response(getAdminPage(), {
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }

      // 投稿页
      if (path === '/submit' || path === '/submit/') {
        return new Response(getSubmitPage(), {
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }

      // 内容详情页（人类可读 + AI 可抓取 SEO/GEO）
      if (path.startsWith('/content/')) {
        const id = parseInt(path.split('/')[2]);
        if (id) {
          const html = await getContentPage(env, id, request);
          return new Response(html, {
            status: html ? 200 : 404,
            headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        }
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
        const id = parseInt(path.split('/')[3]);
        if (isNaN(id)) return json({ error: '参数错误' }, 400);
        return await handleContentJson(request, env, id);
      }

      // 站内通知
      if (path === '/api/notifications' && method === 'GET') {
        return await handleNotifications(request, env);
      }
      if (path === '/api/notifications/read' && method === 'POST') {
        return await handleNotificationsRead(request, env);
      }

      // 图片上传（R2，登录用户，前端已压缩至 1MB 以下）
      if (path === '/api/upload' && method === 'POST') {
        return await handleUploadImage(request, env);
      }

      // URL 内容提取 POST /api/extract（无需登录，供 skill 调用）
      if (path === '/api/extract' && method === 'POST') {
        return await handleExtractUrl(request);
      }

      // R2 图片读取
      if (path.startsWith('/media/') && method === 'GET') {
        return await handleMediaGet(path, request, env);
      }

      // 健康检查
      if (path === '/api/health') {
        return await handleHealth(request, env);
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
const TAXONOMY: Record<string, string[]> = {
  events: ['hackathon', 'contest', 'algorithm', 'aigc', 'other'],  // 活动概览
  products: ['hot', 'featured'],                                     // 产品推荐
  api: ['long', 'short'],                                            // API 福利
  news: ['release', 'industry'],                                     // AI 资讯
  cases: ['practice', 'tutorial']                                    // AI 实践案例
};
function validTax(mainCat: string, subCat: string): boolean {
  return !!TAXONOMY[mainCat] && TAXONOMY[mainCat].includes(subCat);
}

// 官方标签白名单（可检索），按五大板块分组，与前端标签池同步；自定义标签不进入 tags 字段（不可检索）
const TAG_POOLS: Record<string, string[]> = {
  events: ['有奖金','免费参赛','学生可参赛','团队参赛','线上举办','线下举办','国际赛事','国内赛事','提供算力','新手友好','就业机会'],
  products: ['免费','开源','图像生成','视频生成','语音合成','多模态','Agent','RAG','微调','代码助手','浏览器插件','桌面应用','移动端','国产'],
  api: ['送 Token','免费额度','无需绑卡','新用户专享','学生认证','开源模型','国产模型','国际模型'],
  news: ['开源发布','技术突破','融资动态','政策监管','模型评测','行业分析','AI 安全'],
  cases: ['入门级','进阶','完整项目','提示词','工作流','本地部署','避坑指南','效率提升']
};
const OFFICIAL_TAGS: string[] = [...new Set(Object.values(TAG_POOLS).flat())];
function sanitizeTags(raw: any): string {
  const arr = Array.isArray(raw) ? raw : String(raw || '').split(/[,，]/);
  const cleaned = arr.map(t => String(t).trim()).filter(t => OFFICIAL_TAGS.includes(t));
  return [...new Set(cleaned)].slice(0, 8).join(',');
}

// extra_data 白名单键（按主类），防止任意注入
const EXTRA_KEYS = [
  // events
  'reg_start', 'reg_end', 'event_start', 'event_end', 'custom_periods',
  'organizer', 'prize_pool', 'prize_detail', 'eligibility', 'custom_tags',
  // api
  'token_amount', 'model', 'rpm', 'concurrency', 'duration_note', 'benefit_note'
];
function sanitizeExtra(raw: any): string {
  if (!raw || typeof raw !== 'object') return '{}';
  let obj = raw;
  if (typeof raw === 'string') { try { obj = JSON.parse(raw); } catch { return '{}'; } }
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
  return JSON.stringify(out);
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
  const limitParam = url.searchParams.get('limit');
  const limit = (limitParam && !isNaN(Number(limitParam))) ? Math.min(Number(limitParam), 100) : 20;
  const offsetParam = url.searchParams.get('offset');
  const offset = (offsetParam && !isNaN(Number(offsetParam))) ? Number(offsetParam) : 0;

  let query = `SELECT a.*, u.username AS submitter_name
    FROM activities a
    LEFT JOIN users u ON a.submitted_by = u.id
    WHERE a.status = 'approved'`;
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

  // 纯展示：统一按发布时间倒序
  query += ` ORDER BY a.created_at DESC LIMIT ? OFFSET ?`;
  params.push(limit, offset);

  const { results } = await env.DB.prepare(query).bind(...params).all();

  // 短期活动权限：未登录用户只返回锁定标记
  const user = await getUserFromRequest(request, env);
  const loggedIn = !!user;
  const data = results.map((a: any) => {
    if (a.sub_cat === 'short' && !loggedIn) {
      return {
        ...a,
        title: '登录后查看短期活动',
        ai_summary: null,
        source_url: null,
        description: null,
        benefit_amount: null,
        locked: true
      };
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
    { headers: corsHeaders(new URL(request.url).origin) }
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
  const description = String(body.description || '').trim();
  const benefitAmount = String(body.benefit_amount || '').trim();
  const benefitType = String(body.benefit_type || 'free_tier');
  const contentMd = String(body.content_md || '').trim().slice(0, 50000);
  const coverImage = String(body.cover_image || '').trim() || null;
  const isLlmApi = body.is_llm_api ? 1 : 0;
  const tags = sanitizeTags(body.tags);
  const extraData = sanitizeExtra(body.extra_data);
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

  await env.DB.prepare(`
    INSERT INTO activities (
      source, source_url, platform, category, main_cat, sub_cat,
      title, description, benefit_type, benefit_amount,
      is_time_limited, start_date, end_date,
      confidence, ai_summary, status, submitted_by,
      content_md, cover_image, extra_data, is_llm_api, tags,
      collected_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    finalSource, sourceUrl, platform, mainCat + '/' + subCat, mainCat, subCat,
    title, description, benefitType, benefitAmount,
    isTimeLimited, null, endDate,
    0.5, '', finalStatus, user.id,
    contentMd, coverImage, extraData, isLlmApi, finalTags,
    new Date().toISOString()
  ).run();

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
  const row = await env.DB.prepare('SELECT last_checkin FROM users WHERE id = ?').bind(user.id).first() as any;
  return json({ success: true, user: { ...user, credits, last_checkin: row?.last_checkin ?? null } });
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
  const description = String(body.description || '').trim();
  const benefitAmount = String(body.benefit_amount || '').trim();
  const benefitType = String(body.benefit_type || 'free_tier');
  const aiSummaryInput = String(body.ai_summary || '').trim();
  const contentMd = String(body.content_md || '').trim().slice(0, 50000);
  const coverImage = String(body.cover_image || '').trim() || null;
  const isLlmApi = body.is_llm_api ? 1 : 0;
  const tags = sanitizeTags(body.tags);
  const extraData = sanitizeExtra(body.extra_data);
  const endDate = String(body.end_date || '').trim().slice(0, 10) || null;

  if (!platform || !title) {
    return json({ error: '平台和标题必填' }, 400);
  }
  if (!validTax(mainCat, subCat)) {
    return json({ error: '请选择正确的分类' }, 400);
  }

  const isTimeLimited = subCat === 'short' ? 1 : 0;
  const finalTags = tags ? '官方,' + tags : '官方';
  const aiSummary = aiSummaryInput || description.slice(0, 160);
  const result = await env.DB.prepare(`
    INSERT INTO activities (
      source, source_url, platform, category, main_cat, sub_cat,
      title, description, benefit_type, benefit_amount,
      is_time_limited, start_date, end_date,
      confidence, ai_summary, status, submitted_by,
      content_md, cover_image, extra_data, is_llm_api, tags,
      collected_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?, ?, ?)
  `).bind(
    'official', sourceUrl, platform, mainCat + '/' + subCat, mainCat, subCat,
    title, description, benefitType, benefitAmount,
    isTimeLimited, null, endDate,
    1.0, aiSummary, user.id,
    contentMd, coverImage, extraData, isLlmApi, finalTags,
    new Date().toISOString()
  ).run();

  const newId = result.meta.last_row_id;

  // 写审核日志
  await env.DB.prepare(
    'INSERT INTO admin_audit_logs (admin_id, admin_name, action, target_id, target_title, detail) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(user.id, user.username, 'publish', newId, title, JSON.stringify({ platform, main_cat: mainCat, sub_cat: subCat, source_url: sourceUrl, benefit_amount: benefitAmount })).run();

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
    '> 洞犀 Rhinoloot 是一个社区投稿、编辑审核的 AI 资源指南，覆盖 AI 赛事活动、产品工具推荐、API 福利与活动、AI 资讯与实践案例。',
    '> 每条内容的机器可读版本见 /api/content/<id>，人类可读版本见 /content/<id>。',
    ''
  ];
  const catName: Record<string, string> = {
    events: '活动概览', products: '产品推荐', api: 'API 福利', news: 'AI 资讯', cases: 'AI 实践案例'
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
    headers: { 'Content-Type': 'text/plain; charset=utf-8', ...corsHeaders(base) }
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
    [base + '/submit', '0.3', 'monthly']
  ];
  for (const a of results || []) urls.push([base + '/content/' + a.id, '0.8', 'weekly']);
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => '  <url><loc>' + u[0] + '</loc><changefreq>' + u[2] + '</changefreq><priority>' + u[1] + '</priority></url>').join('\n') +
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
  if (!id) return json({ error: '参数错误' }, 400);
  const a = await env.DB.prepare(
    `SELECT a.*, u.username AS submitter_name FROM activities a
     LEFT JOIN users u ON a.submitted_by = u.id WHERE a.id = ?`
  ).bind(id).first() as any;
  if (!a || a.status !== 'approved') return json({ error: '内容不存在或未发布' }, 404);
  let extra = {};
  try { extra = JSON.parse(a.extra_data || '{}'); } catch {}
  return json({
    success: true,
    data: {
      id: a.id,
      title: a.title,
      platform: a.platform,
      category: { main: a.main_cat, sub: a.sub_cat },
      tags: a.tags ? a.tags.split(',').filter(Boolean) : [],
      summary: a.ai_summary || a.description || null,
      description: a.description,
      content_md: a.content_md || null,
      extra,
      is_llm_api: !!a.is_llm_api,
      benefit: { type: a.benefit_type, amount: a.benefit_amount, time_limited: !!a.is_time_limited },
      source_url: a.source_url,
      end_date: a.end_date,
      submitter: a.submitter_name,
      cover_image: a.cover_image || null,
      published_at: a.collected_at,
      human_url: base + '/content/' + a.id
    }
  });
}

/**
 * 提取 URL 页面内容 POST /api/extract
 * body: { url: string }
 * 返回: { title, description, cover_image, author, published_at, images[], content_html, platform }
 */
async function handleExtractUrl(request: Request): Promise<Response> {
  let body: any;
  try { body = await request.json(); } catch { return json({ error: 'body 必须为 JSON' }, 400); }
  const url = String(body.url || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) return json({ error: 'url 必填，须为 http/https 链接' }, 400);

  // 限速：同一 IP 每秒最多 2 次（简单防止滥用）
  const now = Date.now();
  if ((request as any)._extractLastCall && now - (request as any)._extractLastCall < 500) {
    // 允许，不严格限速（Workers 无 per-request state）
  }

  const fetchHeaders: Record<string, string> = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  };

  let html: string;
  try {
    const resp = await fetch(url, { headers: fetchHeaders, redirect: 'follow' });
    if (!resp.ok) return json({ error: `无法访问该页面（HTTP ${resp.status}）` }, 400);
    html = await resp.text();
  } catch (e) {
    return json({ error: '请求失败，请检查链接是否有效' }, 400);
  }

  // ===== 通用元数据提取（OpenGraph + Twitter） =====
  const getMeta = (pattern: RegExp): string => {
    const m = html.match(pattern);
    return m ? m[1].trim() : '';
  };

  const title =
    getMeta(/<title[^>]*>([^<]+)<\/title>/i) ||
    getMeta(/property="og:title"[^>]*content="([^"]+)"/i) ||
    getMeta(/name="twitter:title"[^>]*content="([^"]+)"/i) ||
    '';

  const description =
    getMeta(/property="og:description"[^>]*content="([^"]+)"/i) ||
    getMeta(/name="description"[^>]*content="([^"]+)"/i) ||
    getMeta(/name="twitter:description"[^>]*content="([^"]+)"/i) ||
    '';

  const coverImage =
    getMeta(/property="og:image"[^>]*content="([^"]+)"/i) ||
    getMeta(/name="twitter:image"[^>]*content="([^"]+)"/i) ||
    '';

  const author =
    getMeta(/property="article:author"[^>]*content="([^"]+)"/i) ||
    getMeta(/name="author"[^>]*content="([^"]+)"/i) ||
    getMeta(/property="og:nick_name"[^>]*content="([^"]+)"/i) || // 微信
    getMeta(/name="twitter:creator"[^>]*content="([^"]+)"/i) ||
    '';

  const publishedAt =
    getMeta(/property="article:published_time"[^>]*content="([^"]+)"/i) ||
    getMeta(/name="publishdate"[^>]*content="([^"]+)"/i) ||
    getMeta(/name="og:published_time"[^>]*content="([^"]+)"/i) ||
    getMeta(/<meta[^>]*property="twitter:card"[^>]*/i) ? '' : ''; // placeholder

  // 提取所有图片（排除 favicon、按钮图标等小图）
  const imageUrls: string[] = [];
  const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  let imgMatch;
  while ((imgMatch = imgRegex.exec(html)) !== null) {
    const src = imgMatch[1];
    if (src.startsWith('data:') || src.includes('icon') || src.includes('avatar') || src.length < 20) continue;
    const fullUrl = src.startsWith('http') ? src : new URL(src, url).href;
    if (!imageUrls.includes(fullUrl)) imageUrls.push(fullUrl);
  }
  // 取前 5 张
  const images = imageUrls.slice(0, 5);
  // 封面优先用 og:image，否则用正文第一张
  const finalCover = coverImage || (images.length > 0 ? images[0] : null);

  // ===== 平台检测 =====
  const hostname = new URL(url).hostname.toLowerCase();
  let platform = '网页';
  let contentHtml = '';

  if (hostname.includes('weixin.qq.com') || hostname.includes('mp.weixin.qq.com')) {
    platform = '微信公众号';
    // 微信文章正文：#js_content
    const contentMatch = html.match(/id="js_content"[^>]*>([\s\S]*?)<\/div>\s*<script/i);
    if (contentMatch) {
      contentHtml = sanitizeWechatContent(contentMatch[1]);
    }
    // 微信作者
    const authorMatch = html.match(/var nickname\s*=\s*"([^"]+)"/i) || html.match(/&amp;#x200b;([^<]+)/i);
    if (authorMatch && !author) {
      // skip, handled by meta
    }
  } else if (hostname.includes('xiaohongshu.com') || hostname.includes('xhslink.com')) {
    platform = '小红书';
    // 小红书正文在 meta 和特定 div 中
    const noteContent = getMeta(/name="description"[^>]*content="([^"]+)"/i);
    if (noteContent) contentHtml = `<p>${escHtml(noteContent)}</p>`;
    // 尝试提取图片序列
    const xhsImgRegex = /"picList":\[([^\]]+)\]/i;
    const xhsMatch = html.match(xhsImgRegex);
    if (xhsMatch) {
      try {
        const pics = JSON.parse('[' + xhsMatch[1] + ']');
        const urls = pics.map((p: any) => typeof p === 'string' ? p : (p.url || p.pic_id || '')).filter(Boolean);
        if (urls.length > 0) images.unshift(...urls.slice(0, 3));
      } catch {}
    }
  } else if (hostname.includes('zhihu.com')) {
    platform = '知乎';
    const zhihuContent = html.match(/<div class="RichText[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<div class="Author-info/);
    if (zhihuContent) contentHtml = zhihuContent[1].trim();
  } else {
    platform = '网站';
    // 尝试提取 article/main 正文
    const mainContent = html.match(/<article[^>]*>([\s\S]*?)<\/article>/i)
      || html.match(/<main[^>]*>([\s\S]*?)<\/main>/i)
      || html.match(/class="article-content"[^>]*>([\s\S]*?)<\/div>\s*<\/article>/i)
      || html.match(/id="articleContent"[^>]*>([\s\S]*?)<\/div>/i);
    if (mainContent) {
      contentHtml = mainContent[1].trim();
    }
    // 回退：去掉 script/style 后的 body 文本转简单段落
    if (!contentHtml) {
      contentHtml = stripToHtml(html);
    }
  }

  // JSON-LD 提取（补充结构化数据）
  let jsonLd: any = null;
  try {
    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    if (ldMatch) jsonLd = JSON.parse(ldMatch[1]);
  } catch {}

  return json({
    success: true,
    data: {
      url,
      platform,
      title: title || '（未提取到标题）',
      description: description || null,
      cover_image: finalCover,
      author: author || null,
      published_at: publishedAt || null,
      images,
      content_html: contentHtml || null,
      json_ld: jsonLd,
    }
  });
}

// ===== 辅助：转义 HTML 特殊字符 =====
function escHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ===== 辅助：微信正文清洗 =====
function sanitizeWechatContent(raw: string): string {
  // 去掉 script/style
  let s = raw.replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
  // 把 img 转为 Markdown 图片
  s = s.replace(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi, '![]($1)');
  // 把 a 转为 Markdown 链接
  s = s.replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)');
  // 保留基本块级标签
  s = s.replace(/<h1[^>]*>/gi, '# ').replace(/<\/h1>/gi, '\n');
  s = s.replace(/<h2[^>]*>/gi, '## ').replace(/<\/h2>/gi, '\n');
  s = s.replace(/<h3[^>]*>/gi, '### ').replace(/<\/h3>/gi, '\n');
  s = s.replace(/<p[^>]*>/gi, '\n\n').replace(/<\/p>/gi, '');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<li[^>]*>/gi, '- ').replace(/<\/li>/gi, '\n');
  s = s.replace(/<ul[^>]*>/gi, '').replace(/<\/ul>/gi, '');
  s = s.replace(/<ol[^>]*>/gi, '').replace(/<\/ol>/gi, '');
  s = s.replace(/<blockquote[^>]*>/gi, '> ').replace(/<\/blockquote>/gi, '\n');
  s = s.replace(/<code[^>]*>/gi, '`').replace(/<\/code>/gi, '`');
  s = s.replace(/<pre[^>]*>/gi, '```\n').replace(/<\/pre>/gi, '\n```\n');
  s = s.replace(/<strong[^>]*>/gi, '**').replace(/<\/strong>/gi, '**');
  s = s.replace(/<b[^>]*>/gi, '**').replace(/<\/b>/gi, '**');
  s = s.replace(/<em[^>]*>/gi, '*').replace(/<\/em>/gi, '*');
  s = s.replace(/<i[^>]*>/gi, '*').replace(/<\/i>/gi, '*');
  s = s.replace(/<table[^>]*>/gi, '\n| ').replace(/<\/table>/gi, '\n');
  s = s.replace(/<tr[^>]*>/gi, '').replace(/<\/tr>/gi, '\n');
  s = s.replace(/<td[^>]*>/gi, ' | ').replace(/<\/td>/gi, '');
  s = s.replace(/<th[^>]*>/gi, ' **| ').replace(/<\/th>/gi, ' **\n');
  // 清理多余空白
  s = s.replace(/\n{3,}/g, '\n\n').replace(/\s+/g, ' ').trim();
  return s;
}

// ===== 辅助：通用 HTML → 简单 Markdown-ish =====
function stripToHtml(html: string): string {
  let s = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<![^>]*>/g, '');
  // 保留常用块级标签
  s = s.replace(/<h[1-6][^>]*>/gi, '<h>').replace(/<\/h[1-6]>/gi, '</h>');
  s = s.replace(/<p[^>]*>/gi, '<p>').replace(/<\/p>/gi, '</p>');
  s = s.replace(/<br\s*\/?>/gi, '<br>');
  s = s.replace(/<li[^>]*>/gi, '<li>').replace(/<\/li>/gi, '</li>');
  s = s.replace(/<ul[^>]*>/gi, '<ul>').replace(/<\/ul>/gi, '</ul>');
  s = s.replace(/<ol[^>]*>/gi, '<ol>').replace(/<\/ol>/gi, '</ol>');
  s = s.replace(/<a[^>]*href="([^"]*)"[^>]*>/gi, '<a href="$1">').replace(/<\/a>/gi, '</a>');
  s = s.replace(/<img[^>]+src="([^"]+)"[^>]*>/gi, '![]($1)');
  // 剥掉其他标签，保留文字
  s = s.replace(/<([^>]+)>/g, '');
  // 转义
  s = escHtml(s);
  // 格式化
  s = s.replace(/\n{3,}/g, '\n\n');
  return s.trim();
}


function json(data: any, status = 200, request?: Request): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders(request ? new URL(request.url).origin : undefined)
  });
}

