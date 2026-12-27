import { guideGroups, guides, publicEntries } from './guides';
import { english } from './english';
import { directoryPage } from './pages/directory';
import { quota, cacheLifetime } from './quota';
import { checkBehavior, observeBehavior, skipBehavior } from './behavior';
import { cleanupSecurity, readSecurityEvents } from './security-events';
import { verifiedCrawler, verifySearch } from './search-crawlers';
// ===== Cloudflare Workers 主入口（洞犀 Rhinoloot 社区版）=====
// 专注：投稿 → 审核 → 展示 + Key 互享，无采集系统

import { bingCode, indexKey, notifyIndex as pushChanges } from './indexnow';
import { FreebieActivity, UserSubmission } from './types';
import { OFFICIAL_TAGS, hasBigComputeSubsidy } from './tag_pools';
import { isBenefitEntry, invalidateCatalog, asText, canSeeSource, catalogEntry, instructions, kinds, loadContentRow, loadEntries, localDay, machineEntry, readFilters, regionCodes, safeUrl, selectEntries, subcategories } from './catalog';
import { catalogView, filterIssue, getBotPage, getExchangePage, getHomePage } from './pages/home';
import { getAdminPage } from './pages/admin';
import { getLoginPage } from './pages/login';
import { getAccountPage, getNotificationsPage } from './pages/account';
import { getSubmitPage } from './pages/submit';
import { getContentPage, getMissingPage } from './pages/content';
import { contactEmail, escapeHtml, siteHref } from './pages/site';
import { metricPath, growthReport } from './traffic';
import { topics } from './topics';
import { servePreviewCover } from './share-cover';
import {
  hashPassword, verifyPassword,
  getUserFromRequest, AuthUser, corsHeaders,
  getCredits, addCredits, dailyCheckin,
  createSession, endSession
} from './auth';
import { crossOriginWrite, limitAuth, limitCrawler, monitor, securitySummary, verifyBrowse } from './security';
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
  KEY_POOL_SECRET?: string;
}

export { corsHeaders };

function notifyIndex(ctx: ExecutionContext, request: Request, ...ids: number[]) {
  invalidateCatalog();
  pushChanges(ctx, request, ...ids);
}

// Only cache these public, locale-independent documents before adding bot-specific headers.
async function publicIndex(request: Request, env: Env, ctx: ExecutionContext, render: typeof handleSitemap) {
  const url = new URL(request.url);
  url.search = '';
  const cache = (globalThis.caches as CacheStorage & { default?: Cache })?.default;
  if (!['GET','HEAD'].includes(request.method)) return new Response(null, {status:405,headers:{Allow:'GET, HEAD'}});
  // Change the cache key when the discovery format changes. Query parameters never fragment it.
  url.search = '?discovery=2';
  let response = await cache?.match(url.href).catch(() => undefined);
  if (!response) {
    response = await render(request, env);
    response.headers.set('Cache-Control', 'public, max-age=300');
    if (cache && response.ok) ctx.waitUntil(cache.put(url.href, response.clone()).catch(() => console.warn('Index cache unavailable')));
  }
  const etag = response.headers.get('ETag');
  if (etag && etagMatches(request,etag)) return new Response(null, { status:304, headers:response.headers });
  return request.method === 'HEAD' ? new Response(null, {headers:response.headers,status:response.status}) : response;
}

export default {
  // ===== HTTP 请求处理 =====
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const path = new URL(request.url).pathname;
    const crossSite = crossOriginWrite(request);
    let source: string | undefined;
    let searchCrawler = false;
    let googleCrawler = false;
    const skip = skipBehavior(path);
    if (path.startsWith('/api/auth/') || !skip) cleanupSecurity(env,ctx);
    if (request.method !== 'OPTIONS' && !crossSite && (!skip || path === '/login')) {
      const ua = request.headers.get('User-Agent') || '';
      const gpt = /\bGPTBot\b/i.test(ua);
      const verified = !gpt && await verifySearch(request);
      if (verified) {
        searchCrawler = true;
        googleCrawler = GOOGLE_CRAWLER_UA_RE.test(ua);
      }
      if (!verified && (gpt || (path !== '/login' && (!ua || botIdentity(ua))))) {
        try {
          const denied = await limitCrawler(request, env, path, gpt);
          if (denied) return denied;
        } catch {
          console.error('Crawler counter unavailable');
          return Response.json({ error: 'temporarily_unavailable' }, {
            status: 503, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' }
          });
        }
      }
      if (!verified && path !== '/login') {
        try {
          const result = await checkBehavior(request,env,path);
          if (result.denied) return result.denied;
          source = result.source;
        } catch {
          console.warn('Behavior check unavailable');
        }
      }
    }
    // Core authorization, assets and discovery endpoints do not depend on quota reporting.
    const metered = !crossSite && request.method !== 'OPTIONS' &&
      (['/api/metrics','/api/track'].includes(path) ||
       (!skip && !/^\/(?:admin|api\/(?:admin|keys))(?:\/|$)/.test(path)));
    const level = metered ? (await quota(env.DB)).level : 0;
    let response = crossSite
      ? json({ error: '禁止跨站写入' }, 403)
      : await handleRequest(request, env, ctx, level, searchCrawler, googleCrawler);
    // Google 三家可进需要登录的页面（不再 302）：拿到的是需登录的页面壳，标 X-Robots-Tag: noindex 免得被当内容收录。
    // /browse 分页自带 noindex,follow，不在这里重复加。
    if (googleCrawler && response.status === 200) {
      const u = new URL(request.url);
      if (needsSignIn(u) && !isPagedBrowse(u)) {
        const headers = new Headers(response.headers);
        headers.set('X-Robots-Tag', 'noindex');
        response = new Response(response.body, { status: response.status, statusText: response.statusText, headers });
      }
    }
    if (source && [401,403,404].includes(response.status)) {
      ctx.waitUntil(observeBehavior(request,env,path,response.status,source)
        .catch(() => console.warn('Behavior event unavailable')));
    }
    monitor(request, response, env, ctx);
    const sensitive = /^\/api\/(auth|admin|keys)(\/|$)/.test(path);
    if (sensitive ||
        (request.headers.has('Cookie') && !path.startsWith('/assets/') && !path.startsWith('/media/'))) {
      const headers = new Headers(response.headers);
      headers.set('Cache-Control', 'private, no-store');
      headers.delete('Access-Control-Allow-Origin');
      const privateResponse = new Response(response.body, { status: response.status, statusText: response.statusText, headers });
      if (sensitive) return privateResponse;
      return finalizeBotVisit(request, env, ctx, privateResponse, level);
    }
    // Bot / AI 后处理：不拦内容、不改页面，只记录访问 + 在结构化数据（JSON 的 bot_notice、feed 注释）与响应头里带上抓取规则。
    return await finalizeBotVisit(request, env, ctx, response, level);
  }
};

// Google 三家搜索爬虫（Googlebot / GoogleOther / Google-InspectionTool）：整站放开。
// 只在 verifySearch 已验证（IP 反查 / Cloudflare verifiedBot）且 UA 属于这三家时为 true，伪造 UA 无效。
const GOOGLE_CRAWLER_UA_RE = /Googlebot|GoogleOther|Google-InspectionTool/i;

async function handleRequest(request: Request, env: Env, ctx: ExecutionContext, level: number, searchCrawler = false, googleCrawler = false): Promise<Response> {
    function page(html: string, status = 200) {
      if (level >= 85) html = html.replace('<head>', '<head><meta name="metrics-mode" content="' +
        (level === 95 ? 'feedback' : 'clicks') + '">');
      return htmlPage(html, status);
    }
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // CORS 预检
    if (method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders(url.origin) });
    }

    try {
      if (path.startsWith('/assets/')) return env.ASSETS.fetch(request);
      if (path === '/' + indexKey + '.txt') {
        return new Response(indexKey, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
      if (path === '/BingSiteAuth.xml') {
        return new Response(`<?xml version="1.0"?>
<users>
\t<user>${bingCode}</user>
</users>`, {
          headers: { 'Content-Type': 'application/xml; charset=utf-8' }
        });
      }
      if (path === '/google4ee540fe6233c16a.html') {
        return new Response('google-site-verification: google4ee540fe6233c16a.html', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }

      // ===== 浏览门禁：第 1 页免费，翻页才要账号 =====
      // 高频抓取已在入口处处理，以下是普通页面的登录要求。
      // 已验证的搜索引擎爬虫（IP 反查 / CF 已验证）放行 /browse 第 2 页起：这些分页是公开列表，
      // 只是页面上 noindex,follow（不收录分页本身，只用于沿分页发现条目）；拦住它们只会换来一串 302 → /login。
      // Google 三家（Googlebot / GoogleOther / Google-InspectionTool）整站放开、不设登录墙；Bingbot / OAI-SearchBot 只放行分页。
      // 其余登录墙路径（/admin、/account 等）对其他爬虫照旧关闭。
      if (needsSignIn(url) && !(searchCrawler && (isPagedBrowse(url) || googleCrawler))) {
        const viewer = await getUserFromRequest(request, env);
        if (viewer && (path === '/admin' || path === '/admin/') && !viewer.is_admin) {
          return new Response('仅管理员可访问 / Administrators only', { status: 403 });
        }
        if (!viewer) {
          // 翻页是前端 fetch(JSON) 拿视图数据：这里给 401，让前端把整个浏览器送去登录页；
          // 直接打开链接才用 302。两者都不能让 fetch 静默吃到一页登录页 HTML。
          if ((request.headers.get('Accept') || '').includes('application/json')) {
            return new Response(JSON.stringify({
              error: 'need_login',
              login: '/login?next=' + encodeURIComponent(url.pathname + url.search)
            }), {
              status: 401,
              headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Accept, Cookie' }
            });
          }
          return signInRedirect(url);
        }
      }

      if (path === '/directory' || guides.some(g => path === '/guides/' + g.slug)) {
        if (method !== 'GET' && method !== 'HEAD') return new Response(null, {status:405,headers:{Allow:'GET, HEAD'}});
        const now = Date.now();
        return page(directoryPage(url, await loadEntries(env.DB, undefined, now), now));
      }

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
      if (path === '/verify') return new Response(getLoginPage(url), { headers:{
        'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'X-Robots-Tag':'noindex'
      } });
      if (path === '/api/auth/verify' && method === 'POST') return await verifyBrowse(request,env);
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

      // AI 抓取入口：llms.txt（精简索引）+ llms-full.txt（全量目录），纯文本
      if (path === '/llms.txt') {
        return await publicIndex(request, env, ctx, handleLlmsTxt);
      }
      if (path === '/llms-full.txt') {
        return await publicIndex(request, env, ctx, handleLlmsFullTxt);
      }

      // 搜索引擎 / AI 爬虫：robots.txt
      if (path === '/robots.txt') {
        const base = new URL(request.url).origin;
        // 参数组合陷阱：同一批内容被拼成大量 URL，抓了不收录、纯消耗抓取配额
        const trapRules = [
          '/bot?', '/feed.xml?', '/api/catalog?',
          '/browse?*state=', '/browse?*sort=', '/browse?*within=', '/browse?*from=', '/browse?*to=', '/browse?*date=',
          '/browse?*sub=', '/browse?*region=', '/browse?*min=', '/browse?*max=', '/browse?*currency=',
        ];
        // 需要登录的页面
        const lockedRules = ['/admin', '/account', '/notifications', '/submit', '/exchange', '/api/auth/'];
        const ruleLines = (paths: string[], allow: string[] = []) => ['Allow: /', ...allow, ...paths.map(p => 'Disallow: ' + p)].join('\n');
        // Google 三家（Googlebot / GoogleOther / Google-InspectionTool）整站放开：专属组只写 Allow: /，
        // 不写任何 Disallow（筛选参数、分页、账号页都不拦），避免任何 robots 规则影响 Google 的抓取与收录。
        const googleBots = ['Googlebot', 'GoogleOther', 'Google-InspectionTool'];
        // Bing / OAI 搜索爬虫单独成组：放行公开分页 /browse?*page=（页面本身仍是 noindex,follow，只用于沿分页发现条目）。
        // robots 规范里命中专属组的爬虫不再读 * 组，所以陷阱与登录墙规则在专属组里必须写全。
        const searchBots = ['bingbot', 'OAI-SearchBot'];
        const searchBotGroup = ruleLines([...trapRules, ...lockedRules], ['Allow: /browse?*page=']);
        return new Response(
          '# 洞犀 Rhinoloot 抓取规则：\n' +
          '# 1) 禁止商业使用：未经书面许可，禁止将本站内容或数据用于任何商业目的（含商业模型训练、转售、商业数据服务）。\n' +
          '# 2) 匿名可抓公开内容：/、/browse（第 1 页）、/content/<id>、/api/content/<id>、/api/catalog、/feed.xml、/sitemap.xml、/llms.txt、/llms-full.txt。\n' +
          '#    翻到第 2 页及以后、领取步骤与 /account 等需要登录：' + base + '/login 或 POST ' + base + '/api/auth/login。\n' +
          '#    Googlebot / GoogleOther / Google-InspectionTool 整站放开（见下方专属组：只有 Allow: /，没有任何 Disallow）；\n' +
          '#    Bingbot / OAI-SearchBot（IP 反查验证）可抓 /browse 第 2 页起的公开分页：页面照常返回，但标 noindex,follow，不收录分页本身。\n' +
          '# 3) 未登录限速：未验证的自动抓取每个来源 30 次/分钟，超出返回 429 + Retry-After；每分钟超过 90 次封禁 16 分钟。匿名 GPTBot 60 次/分钟，超出返回 401 need_login。已验证的搜索引擎爬虫（Googlebot / GoogleOther / Google-InspectionTool / Bingbot / OAI-SearchBot）不受此限。\n' +
          '# 4) 身份声明自愿，不影响访问：首次抓取时可 POST ' + base + '/api/bot/declare（JSON：name 名称、operator 所属组织、contact 联系方式、user_agent、purpose 用途、rate_limit 预计抓取频率），告诉我们你是谁、哪个组织、大概多久来一次。已声明名单：GET 同地址。\n' +
          '# 5) 通过限流的 bot / AI 访问会按日去重记录：User-Agent、路径、时间、地区、是否已登录、是否已声明、是否在需登录处被拦。\n' +
          '# 6) 筛选参数组合（状态、排序、日期、范围、币种等）不产生独立内容，对未验证爬虫已禁止抓取；Google 三家不受限制；公开分页 page= 对已验证搜索爬虫放行（见下方专属组）。\n\n' +
          'User-agent: *\n' + ruleLines([...trapRules, '/browse?*page=', ...lockedRules]) + '\n\n' +
          '# Google 三家：整站放开，无任何 Disallow\n' +
          googleBots.map(ua => `User-agent: ${ua}\nAllow: /`).join('\n\n') + '\n\n' +
          '# Bing / OAI 搜索爬虫：规则同 * 组，只是多放行 /browse?*page=\n' +
          searchBots.map(ua => `User-agent: ${ua}\n${searchBotGroup}`).join('\n\n') + '\n\n' +
          'Sitemap: ' + base + '/sitemap.xml\n\n' +
          '# AI/LLM 索引入口：' + base + '/llms.txt （精简索引）· ' + base + '/llms-full.txt （全量目录）\n' +
          '# 单条内容 JSON：' + base + '/api/content/<id>\n',
          { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
        );
      }

      if (path === '/sitemap.xml') return await publicIndex(request, env, ctx, handleSitemap);

      // AI 抓取入口：单条内容 JSON（匿名公开 GET 走边缘缓存 + ETag）
      if (path.startsWith('/api/content/') && method === 'GET') {
        const id = Number(path.match(/^\/api\/content\/(\d+)\/?$/)?.[1]);
        if (!Number.isSafeInteger(id) || id <= 0) return json({ error: '参数错误' }, 400);
        return await handleContentJson(request, env, ctx, id);
      }

      // 点击统计：还没开放的入口（Token 交换 / 开发者接入）记一笔「谁在哪儿点了」
      if (path === '/api/track' && method === 'POST') {
        if (level >= 95) return json({ success:true, counted:false, total:null },200,request);
        return await handleTrack(request, env);
      }

      // 访问统计（第一方、匿名）：页面浏览 PV 与点击
      if (path === '/api/metrics' && method === 'POST') {
        return await handleMetrics(request, env, url, level);
      }

      // Bot / AI 抓取声明：GET 查政策与已声明名单，POST 提交声明
      if (path === '/api/bot/declare' && (method === 'GET' || method === 'POST')) {
        return await handleBotDeclare(request, env, url);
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
        return await handleSeed(request, env, ctx);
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
      // 退出时同步撤销服务端会话
      if (path === '/api/auth/logout' && method === 'POST') {
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { ...corsHeaders(url.origin), 'Cache-Control': 'no-store', 'Set-Cookie': await endSession(request, env) }
        });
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
        return await handleSubmitActivity(request, env, ctx);
      }

      // ===== 官方后台 =====
      // 待审核列表
      if (path === '/api/admin/pending' && method === 'GET') {
        return await handleAdminPending(request, env);
      }
      // 审核操作（录用/忽略/分类）
      if (path === '/api/admin/review' && method === 'POST') {
        return await handleAdminReview(request, env, ctx);
      }
      // 管理员直接添加内容（长期福利/短期快讯）
      if (path === '/api/admin/add' && method === 'POST') {
        return await handleAdminAdd(request, env, ctx);
      }
      if ((path === '/api/admin/security' || path === '/api/admin/quota') && method === 'GET') {
        const user = await getUserFromRequest(request, env);
        if (!user) return json({ error: '未登录' }, 401);
        if (!user.is_admin) return json({ error: '无权限' }, 403);
        if (path === '/api/admin/quota') return json({success:true, ...await quota(env.DB,true)});
        return json(await readSecurityEvents(env,url));
      }
      // 审核日志
      if (path === '/api/admin/logs' && method === 'GET') {
        return await handleAdminLogs(request, env);
      }
      // 已发布内容管理列表
      if (path === '/api/admin/content' && method === 'GET') {
        return await handleAdminContent(request, env);
      }
      // 访问统计报表（PV / UV / 地区 / 页面 / 点击）
      if (path === '/api/admin/analytics' && method === 'GET') {
        return await handleAdminAnalytics(request, env, url);
      }
      // Bot / AI 访问记录与声明名单
      if (path === '/api/admin/bots' && method === 'GET') {
        return await handleAdminBots(request, env, url);
      }
      // 删除内容（管理员）
      if (path === '/api/admin/delete' && method === 'POST') {
        return await handleAdminDelete(request, env, ctx);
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
      if (error instanceof SyntaxError) return json({ error: '请求格式无效' }, 400);
      console.error('Request error', error instanceof Error ? error.name : 'unknown');
      return new Response(
        JSON.stringify({ error: 'Internal Server Error' }),
        { status: 500, headers: corsHeaders(new URL(request.url).origin) }
      );
    }
}

// ===== API 处理函数 =====

/**
 * 健康检查 + 数据库统计
 * GET /api/health
 */
const healthStats = new WeakMap<D1Database, {until:number; total:number; approved:number}>();
async function handleHealth(request: Request, env: Env): Promise<Response> {
  const origin = new URL(request.url).origin;
  try {
    let stats = healthStats.get(env.DB);
    if (!stats || stats.until <= Date.now()) {
      const row = await env.DB.prepare("SELECT COUNT(*) AS total, COUNT(*) FILTER(WHERE status='approved') AS approved FROM activities")
        .first<{total:number;approved:number}>();
      if (!row) throw new Error('Activity totals unavailable');
      stats = {...row, until:Date.now()+60_000};
      healthStats.set(env.DB,stats);
    } else {
      // Exercise the binding without scanning the catalog on every health check.
      await env.DB.prepare('SELECT 1').first();
    }

    return new Response(
      JSON.stringify({
        success: true,
        status: 'ok',
        stats: {
          total_activities: stats.total,
          approved: stats.approved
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
async function handleSeed(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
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

  const inserted: number[] = [];
  for (const s of seeds) {
    const existing = await env.DB.prepare(
      `SELECT id FROM activities WHERE title = ?`
    ).bind(s.title).first();
    if (existing) continue;

    const result = await env.DB.prepare(`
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
    inserted.push(result.meta.last_row_id);
  }
  notifyIndex(ctx, request, ...inserted);

  return new Response(
    JSON.stringify({ success: true, message: `插入 ${inserted.length} 条种子数据` }),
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

// 赛事投稿必填字段校验：官方参与条件/适用地区/报名步骤/起止时间/主办方/奖金规模/正文
function missingEventField(body: any, contentMd: string): string | null {
  let ex: any = body && body.extra_data;
  if (typeof ex === 'string') { try { ex = JSON.parse(ex); } catch { ex = {}; } }
  if (!ex || typeof ex !== 'object' || Array.isArray(ex)) ex = {};
  const filled = (v: any) => Array.isArray(v)
    ? v.some(x => String(typeof x === 'object' ? JSON.stringify(x) : x).trim().length > 0)
    : String(v ?? '').trim().length > 0;
  const required: [string, string][] = [
    ['eligibility', '官方参与条件'],
    ['eligible_regions', '适用地区'],
    ['claim_steps', '领取或报名步骤'],
    ['reg_start', '报名开始'],
    ['reg_end', '报名截止'],
    ['event_start', '比赛开始'],
    ['event_end', '比赛结束'],
    ['organizer', '主要主办方'],
    ['prize_pool', '奖金规模'],
  ];
  for (const [key, label] of required) {
    if (!filled(ex[key])) return label;
  }
  if (!String(contentMd || '').trim()) return '正文';
  return null;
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
  const contact = asText(obj.contact).slice(0, 80);
  if (regions.length) out.eligible_regions = regions;
  if (steps.length) out.claim_steps = steps;
  if (usage) out.usage_note = usage;
  if (sponsor) out.sponsor = sponsor;
  if (contact) out.contact = contact;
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
  const user = await getUserFromRequest(request, env);
  return json({ success: true, count: entries.length, page: filters.page, limit,
    data: entries.slice(offset, offset + limit).map(entry => machineEntry(entry, url.origin, !!user)) }, 200, request);
}

async function handleFeed(url: URL, env: Env) {
  const filters = readFilters(url.searchParams);
  const invalid = filterIssue(filters);
  if (invalid) return new Response(invalid, { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const now = Date.now();
  const weekly = url.searchParams.get('digest') === 'weekly';
  const entries = selectEntries(await loadEntries(env.DB, filters.kind, now), { ...filters, sort: 'updated' }, now)
    .filter(entry => !weekly || entry.updated >= now - 7 * 86400000).slice(0, weekly ? 100 : 30);
  const browseUrl = new URL('/browse' + url.search, url.origin);
  const xml = (value: unknown) => escapeHtml(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const items = entries.map(entry => {
    const link = `${url.origin}/content/${entry.row.id}${url.searchParams.get('lang') === 'en' ? '?lang=en' : ''}`;
    return `<item><title>${xml(entry.row.title)}</title><link>${xml(link)}</link><guid isPermaLink="false">${xml(link)}#${entry.updated}</guid>${entry.updated ? `<pubDate>${new Date(entry.updated).toUTCString()}</pubDate>` : ''}<description>${xml([entry.state, entry.value, entry.summary].filter(Boolean).join(' · '))}</description></item>`;
  }).join('\n');
  return new Response(`<?xml version="1.0" encoding="utf-8"?>\n<rss version="2.0"><channel><title>Rhinoloot${weekly ? ' · Last 7 days' : ''}</title><link>${xml(browseUrl.href)}</link><description>AI benefits, competitions, tools and tech news</description>${items}</channel></rss>`, {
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

  // 官方入口对未登录访客也照常返回：隐藏只会挡住正常访客，抓接口的人一样拿得到
  const user = await getUserFromRequest(request, env);
  const loggedIn = !!user;
  const data = results.map((a: any) => ({ ...a, locked: false }));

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
async function handleSubmitActivity(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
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
  // 投稿必须留联系方式，方便审核有问题时联系
  let contactCheck: any = {};
  try { contactCheck = JSON.parse(extraData); } catch {}
  if (!contactCheck.contact || !String(contactCheck.contact).trim()) {
    return json({ error: '必须填写联系方式（手机号或微信号）' }, 400);
  }
  if (mainCat === 'events') {
    const missingEvent = missingEventField(body, contentMd);
    if (missingEvent) return json({ error: '赛事必须填写：' + missingEvent }, 400);
  }
  const perkErr = validatePerkTags(mainCat, tags, {
    benefit_amount: benefitAmount,
    quota_amount: body.quota_amount,
    description,
    content_md: contentMd,
    extra_data: extraData,
  });
  if (perkErr) return json({ error: perkErr }, 400);
  // API 福利不强制模型/Token/并发/RPM：很多福利不是大模型福利，关键信息写在简介/福利亮点/正文即可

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
  if (isAdmin) notifyIndex(ctx, request, id);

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

  const refresh = body.refresh_captcha === true;
  if (!email || (!password && !refresh)) {
    return json({ error: '邮箱和密码必填' }, 400);
  }
  if (email.length > 320 || password.length > 1024) return json({ error: '输入过长' }, 400);
  const limited = await limitAuth(request, env, 'register', email, body.captcha, refresh);
  if (limited) return limited;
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
  // 注册一律为普通用户，首位超管由站长在 D1 中设置。
  const result = await env.DB.prepare(
    'INSERT INTO users (email, username, password_hash, is_admin, admin_level) VALUES (?, ?, ?, ?, ?)'
  ).bind(email, username, passwordHash, 0, 0).run();

  const user: AuthUser = {
    id: result.meta.last_row_id as number,
    email, username,
    is_vip: 0, is_admin: 0, admin_level: 0
  };
  const cookie = await createSession(user, request, env);

  return new Response(JSON.stringify({ success: true, user: { ...user, credits: 100 } }), {
    status: 200,
    headers: { ...corsHeaders(new URL(request.url).origin), 'Cache-Control': 'no-store', 'Set-Cookie': cookie }
  });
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
  if (email.length > 320 || password.length > 1024) return json({ error: '输入过长' }, 400);
  const limited = await limitAuth(request, env, 'login', email);
  if (limited) return limited;

  const row = await env.DB.prepare(
    'SELECT * FROM users WHERE email = ?'
  ).bind(email).first() as any;

  if (!row || !row.password_hash) {
    return json({ error: '邮箱或密码错误' }, 401);
  }

  const ok = await verifyPassword(password, row.password_hash);
  if (!ok || ![0,1,2].includes(row.admin_level) || row.is_admin !== Number(row.admin_level > 0)) {
    return json({ error: '邮箱或密码错误' }, 401);
  }

  const user: AuthUser = {
    id: row.id, email: row.email, username: row.username,
    is_vip: row.is_vip,
    is_admin: row.is_admin, admin_level: row.admin_level
  };
  const cookie = await createSession(user, request, env);

  return new Response(JSON.stringify({ success: true, user: { ...user, credits: row.credits ?? 100 } }), {
    status: 200,
    headers: { ...corsHeaders(new URL(request.url).origin), 'Cache-Control': 'no-store', 'Set-Cookie': cookie }
  });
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
async function handleAdminReview(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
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
    'SELECT id, title, status, submitted_by FROM activities WHERE id = ?'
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
    if (act.status === 'approved' || act.status === 'expired') notifyIndex(ctx, request, activityId);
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
  notifyIndex(ctx, request, activityId);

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
async function handleAdminAdd(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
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
  if (mainCat === 'events') {
    const missingEvent = missingEventField(body, contentMd);
    if (missingEvent) return json({ error: '赛事必须填写：' + missingEvent }, 400);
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
    notifyIndex(ctx, request, Number(newId));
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

  const { results } = await env.DB.prepare(
    'SELECT id, username, admin_level FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? LIMIT 2'
  ).bind(identifier, identifier).all<{id:number, username:string, admin_level:number}>();
  if (results.length > 1) return json({ error: '匹配到多个用户，请换用唯一标识' }, 409);
  const target = results[0];

  if (!target) return json({ error: '未找到该用户' }, 404);
  if (target.admin_level > 0) return json({ error: '该用户已是管理员' }, 400);

  await env.DB.batch([
    env.DB.prepare('UPDATE users SET admin_level = 1, is_admin = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND admin_level = 0').bind(target.id),
    env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ?').bind(target.id)
  ]);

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

  await env.DB.batch([
    env.DB.prepare('UPDATE users SET admin_level = 0, is_admin = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND admin_level = 1').bind(targetId),
    env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ?').bind(targetId)
  ]);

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

  return json({ success: true, data: results, count: results.length, security: await securitySummary(env) });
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

  // 每个内容的被点击次数与 IP 归属地（Cloudflare 国家/省/城市，匿名 visitor，不存原始 IP）
  let clickAgg: any[] = [];
  let clickRegions: any[] = [];
  try {
    const agg = await env.DB.prepare(
      `SELECT content_id, COUNT(*) AS clicks, COUNT(DISTINCT visitor) AS uv
       FROM ${attributedClicks} WHERE is_bot = 0 AND content_id IS NOT NULL GROUP BY content_id`
    ).all();
    clickAgg = (agg.results || []) as any[];
    const reg = await env.DB.prepare(
      `SELECT content_id, COALESCE(country,'??') AS country, COALESCE(region,'') AS region, COALESCE(city,'') AS city, COUNT(*) AS n
       FROM ${attributedClicks} WHERE is_bot = 0 AND content_id IS NOT NULL
       GROUP BY content_id, country, region, city ORDER BY n DESC`
    ).all();
    clickRegions = (reg.results || []) as any[];
  } catch (_) { /* 统计表没准备好时不影响内容列表 */ }

  const statMap: Record<string, { clicks: number; uv: number; regions: Array<{ country: string; region: string; city: string; n: number }> }> = {};
  for (const r of clickAgg) statMap[String(r.content_id)] = { clicks: r.clicks || 0, uv: r.uv || 0, regions: [] };
  for (const r of clickRegions) {
    const k = String(r.content_id);
    if (!statMap[k]) statMap[k] = { clicks: 0, uv: 0, regions: [] };
    if (statMap[k].regions.length < 6) statMap[k].regions.push({ country: r.country || '??', region: r.region || '', city: r.city || '', n: r.n || 0 });
  }
  const rows = ((results || []) as any[]).map(a => {
    const s = statMap[String(a.id)];
    return { ...a, clicks: s?.clicks || 0, click_uv: s?.uv || 0, click_regions: s?.regions || [] };
  });
  return json({ success: true, data: rows, count: rows.length });
}

/**
 * 删除内容 POST /api/admin/delete（管理员）
 * { activity_id }  彻底删除内容及其点赞记录，记日志并通知投稿者
 */
async function handleAdminDelete(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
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
  if (act.status === 'approved' || act.status === 'expired') notifyIndex(ctx, request, activityId);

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
 * llms.txt：AI 抓取入口的「精简索引」（按 llmstxt.org 惯例：H1 + 一句话 + 少量分组链接，< 5 KB）
 * 全量目录在 /llms-full.txt
 * GET /llms.txt
 */
async function handleLlmsTxt(request: Request, env: Env): Promise<Response> {
  const base = new URL(request.url).origin;
  const entries = (await loadEntries(env.DB)).filter(e => e.row.status === 'approved');
  const open = entries.filter(e => e.state !== 'ended').length;
  const lines: string[] = [
    '# 洞犀 Rhinoloot',
    '',
    '> 洞犀 Rhinoloot 收录 AI 赛事、API 福利、开发者工具与科技资讯，每条标注奖金或额度、参与资格、截止时间与官方来源。Rhinoloot indexes AI hackathons, API credits, developer tools and AI news with prizes, eligibility, deadlines and official links.',
    '',
    `## 核心入口 · Core (${open} 条在申 · ${entries.length} 条已收录)`,
    `- [全部档案 · All listings](${base}/browse): 当前在申的 ${open} 条`,
    `- [API 福利 · API credits](${base}/browse?kind=api): 免费额度、代金券、报名送 Token`,
    `- [开发者赛事 · Competitions](${base}/browse?kind=events): 奖金、资格与报名截止`,
    `- [开发者工具 · Tools](${base}/browse?kind=products): 有免费档或学生优惠的工具`,
    `- [科技资讯 · Tech news](${base}/browse?kind=news): 模型与产品发布、行业动态`,
    '',
    '## 专题 · Topics',
    `- [专题与目录 · Guides and directory](${base}/directory)`,
    ...guideGroups(publicEntries(entries)).filter(g => g.items.length).map(({guide}) => `- [${guide.title[1]} · ${guide.title[0]}](${base}/guides/${guide.slug})`),
    ...topics.map(topic => `- [${topic.title[1]} · ${topic.title[0]}](${base}/browse?${topic.query})`),
    '',
    '## 数据与全量目录 · Data',
    `- [全量目录 llms-full.txt](${base}/llms-full.txt): 全部 ${entries.length} 条的逐条摘要、截止时间、资格、价值与链接`,
    `- [单条内容 JSON](${base}/api/content/{id}): 字段含 title、status、value、deadline_at、eligibility、claim.official_url、claim.steps`,
    `- [筛选目录 JSON](${base}/api/catalog): 支持 kind、q、tag、state、page 等参数`,
    `- [RSS](${base}/feed.xml): 最近 30 条更新；/feed.xml?digest=weekly 为近 7 天变化`,
    `- [站点地图](${base}/sitemap.xml)`,
    '',
    '## 抓取规则 · Bot rules',
    '- 禁止商业使用：不得将本站内容或数据用于商业模型训练、转售或商业数据服务。',
    '- 匿名可抓公开内容；未登录限速 30 次/分钟（超出返回 429 + Retry-After），匿名 GPTBot 60 次/分钟（超出返回 401 need_login）；已验证的搜索引擎爬虫不受限。',
    `- 翻到第 2 页起、领取步骤与 /account 等需要登录：${base}/login 或 POST ${base}/api/auth/login。`,
    `- 身份声明自愿：POST ${base}/api/bot/declare（完整规则见同地址）。`,
    ''
  ];
  return new Response(lines.join('\n'), {
    headers: { ...corsHeaders(base), 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

/**
 * llms-full.txt：全量目录（全部已发布内容的逐条摘要与链接），给需要穷举的 AI / 爬虫。
 * GET /llms-full.txt
 */
async function handleLlmsFullTxt(request: Request, env: Env): Promise<Response> {
  const base = new URL(request.url).origin;
  const entries = (await loadEntries(env.DB)).filter(e => e.row.status === 'approved')
    .sort((a, b) => Number(a.state === 'ended') - Number(b.state === 'ended') || b.updated - a.updated);
  const lines: string[] = [
    '# 洞犀 Rhinoloot · llms-full.txt',
    '',
    '> 洞犀 Rhinoloot 收录 AI 赛事、开发者工具、API 福利与科技资讯。Rhinoloot indexes AI benefits, competitions, tools and tech news.',
    '> 精简索引见 ' + base + '/llms.txt；每条内容的机器可读版本见 /api/content/<id>，人类可读版本见 /content/<id>。',
    '',
    '## BOT 须知 · Bot notice',
    '- 禁止商业使用：未经 Rhinoloot 书面许可，禁止将本站内容或数据用于任何商业目的（含商业模型训练、转售、商业数据服务）。Commercial use is prohibited.',
    '- 匿名可抓公开内容（首页、档案第 1 页、详情页、/api/content/<id>、/api/catalog、/feed.xml、/llms.txt、/llms-full.txt）；未登录限速 30 次/分钟，超出返回 429 + Retry-After；匿名 GPTBot 限 60 次/分钟，超出返回 401 need_login；已验证的搜索引擎爬虫不受限。翻到第 2 页起与领取步骤需要登录 ' + base + '/login 或 POST ' + base + '/api/auth/login（JSON: email, password）。',
    '- 身份声明自愿、不影响访问：首次抓取时可 POST ' + base + '/api/bot/declare（JSON：name 名称、operator 所属组织、contact 联系方式（邮箱或网址）、user_agent 标识、purpose 用途、rate_limit 预计抓取频率，估计即可）。已声明名单：GET 同地址。',
    '- 通过限流的 bot / AI 访问会按日去重记录：User-Agent、路径、时间（UTC）、地区、ASN、是否已登录、是否已声明、是否在需登录处被拦。仅用于访问统计与滥用排查，不存原始 IP。',
    '- 完整规则（机器可读 JSON）：' + base + '/api/bot/declare',
    '',
    '- 筛选与分页 / Filtered JSON: ' + base + '/api/catalog',
    '- Public detail JSON: ' + base + '/api/content/{id}',
    '- 最近变化 / RSS: ' + base + '/feed.xml',
    ''
  ];
  lines.push('## Collections', ...topics.map(topic => '- ' + topic.title[1] + ': ' + base + '/browse?' + topic.query), '',
    '## Listing fields', 'Times are ISO 8601. Missing dates, regions or card terms are unknown. Check the provider for changes.',
    'Open = within the recorded window. Upcoming, ended and unverified entries are not confirmed open.',
    'Public listing metadata is available without login. Detailed claim steps may require a Rhinoloot account.', '');
  for (const entry of entries) {
    const data = machineEntry(entry, base);
    const fields = {
      Status: data.status, Category: data.category.main, Platform: data.platform,
      Value: data.value, Eligibility: data.eligibility, Regions: data.eligible_regions?.join(', '),
      'Card required': data.category.main === 'api' ? data.need_card === null ? 'unknown' : data.need_card ? 'yes' : 'no' : null,
      Deadline: data.deadline_at, Verified: data.verified_at, Summary: data.summary.slice(0, 240),
      URL: data.human_url, JSON: data.json_url, Source: data.claim.official_url, Sponsor: data.sponsor,
    };
    lines.push('## ' + data.title.replace(/\s+/g, ' '));
    for (const [label, value] of Object.entries(fields)) {
      if (value) lines.push('- ' + label + ': ' + String(value).replace(/\s+/g, ' '));
    }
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
  const now = Date.now();
  const entries = await loadEntries(env.DB, undefined, now);
  // 只收录真正的内容页与分类入口；首页的「热门专题」筛选参数组合（?q=…&audience=… 等）不放进 sitemap。
  const paths = ['/', '/browse', ...kinds.map(kind => '/browse?kind=' + kind)];
  const urls: string[] = [];
  const published = publicEntries(entries);
  const groups = guideGroups(published);
  const collections: [string, typeof entries][] = [['/directory', published],
    ...groups.map(({guide,items}): [string, typeof entries] => ['/guides/' + guide.slug, items])];
  for (const path of paths) {
    const kind = readFilters(new URL(path, base).searchParams).kind;
    collections.push([path, published.filter(e => e.state !== 'ended' &&
      (!kind || (kind === 'api' ? isBenefitEntry(e) : e.row.main_cat === kind)))]);
  }
  for (const [path,matched] of collections) {
    if (!matched.length) continue;
    const latest = matched.reduce((max, entry) => Math.max(max, entry.updated || entry.published || 0), 0);
    const modified = latest > 0 && latest <= now ? '<lastmod>' + new Date(latest).toISOString() + '</lastmod>' : '';
    for (const lang of ['zh', 'en'] as const) {
      urls.push('<url><loc>' + escapeHtml(base + siteHref(path, lang)) + '</loc>' + modified + '</url>');
    }
  }
  for (const entry of published) {
    const modified = entry.updated && entry.updated <= now ? '<lastmod>' + new Date(entry.updated).toISOString() + '</lastmod>' : '';
    const detail = base + '/content/' + entry.row.id;
    urls.push('<url><loc>' + escapeHtml(detail) + '</loc>' + modified + '</url>');
    if (english(entry)) urls.push('<url><loc>' + escapeHtml(detail + '?lang=en') + '</loc></url>');
  }
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.join('\n') + '\n</urlset>';
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'ETag': '"' + await hashHex(xml,16) + '"',
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' }
  });
}

/**
 * 单条内容机器可读 JSON GET /api/content/:id
 * 匿名公开 GET：边缘缓存 5 分钟 + ETag（If-None-Match 命中回 304），AI / 爬虫重复抓同一条不回源打 D1。
 * 登录态响应含领取步骤，继续 no-store（带 Cookie 的请求在外层 fetch() 里还会被统一改成 private, no-store）。
 */
async function handleContentJson(request: Request, env: Env, ctx: ExecutionContext, id: number): Promise<Response> {
  const url = new URL(request.url);
  const base = url.origin;
  const loggedIn = !!(await getUserFromRequest(request, env));
  // 只有不带登录态的请求才进共享缓存；缓存的键固定为不带查询串的规范地址。
  const cache = !loggedIn && !request.headers.has('Cookie')
    ? (globalThis.caches as CacheStorage & { default?: Cache })?.default : undefined;
  const cacheKey = new URL('/api/content/' + id, base).href;
  const hit = cache ? await cache.match(cacheKey) : undefined;
  if (hit) {
    const etag = hit.headers.get('ETag') || '';
    if (etag && etagMatches(request, etag)) return notModified(etag);
    return hit;
  }
  const a = await loadContentRow(env.DB, id);
  if (!a) return json({ error: '内容不存在或未发布' }, 404, request);
  const entry = catalogEntry(a);
  const data = machineEntry(entry, base, loggedIn);
  const extra = { ...entry.extra };
  // 官方入口（claim_url / registration_url）对所有人公开；只有加工出来的「领取步骤」按登录状态收起
  const stepsGated = (a.main_cat === 'api' || a.main_cat === 'events') && !loggedIn;
  if (stepsGated) for (const key of ['claim_steps', 'claim']) delete extra[key];
  const payload = {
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
      initial_source_url: safeUrl(a.initial_source_url),
      published_at: a.collected_at
    }
  };
  if (loggedIn) return json(payload, 200, request);
  const body = JSON.stringify(payload);
  const etag = '"' + await hashHex(body, 16) + '"';
  if (etagMatches(request, etag)) return notModified(etag);
  const response = new Response(body, {
    status: 200,
    headers: { ...corsHeaders(), 'Cache-Control': 'public, max-age=300', 'Vary': 'Cookie', 'ETag': etag }
  });
  if (cache) ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(error => console.warn('Content cache', error)));
  return response;
}

/** If-None-Match 是否命中给定 ETag（支持弱比较与多值、*）。 */
function etagMatches(request: Request, etag: string): boolean {
  const inm = request.headers.get('If-None-Match');
  if (!inm) return false;
  const bare = etag.replace(/^W\//, '');
  return inm.trim() === '*' || inm.split(',').some(tag => tag.trim().replace(/^W\//, '') === bare);
}

function notModified(etag: string): Response {
  return new Response(null, {
    status: 304,
    headers: { ...corsHeaders(), 'Cache-Control': 'public, max-age=300', 'Vary': 'Cookie', 'ETag': etag }
  });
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

// ===== 访问统计（第一方、匿名） =====
// 页面浏览 POST /api/metrics {event:'pv'}；点击 POST /api/metrics {event:'click', target, href, label}
// 只用于站点自己看访问量、来源地区、热门页面和点击；不存 IP（visitor 是浏览器本地随机 id，取不到时用 IP+UA 当日哈希）。
const METRICS_BOT_UA = /bot|crawl|spider|slurp|curl|wget|headless|python-requests|httpclient|scrapy|facebookexternalhit|preview/i;
const METRICS_CLICK_TARGETS = new Set(['outbound', 'detail', 'nav', 'link', 'cta', 'official', 'success', 'invalid']);

function metricsClip(value: unknown, max: number): string | null {
  return typeof value === 'string' ? value.slice(0, max) : null;
}

/** 从 User-Agent 粗分类设备 / 系统 / 浏览器（只用于统计，不落原始 UA） */
function deviceInfo(ua: string): { device: string; os: string; browser: string } {
  const u = ua || '';
  const device = /iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(u) ? 'tablet'
    : /Mobi|iPhone|iPod|Android|Windows Phone|HarmonyOS|OpenHarmony|Mobile/i.test(u) ? 'mobile'
    : /Windows NT|Macintosh|X11|CrOS|Linux/i.test(u) ? 'desktop' : 'other';
  const os = /HarmonyOS|OpenHarmony/i.test(u) ? 'HarmonyOS'
    : /iPhone|iPad|iPod/i.test(u) ? 'iOS'
    : /Android/i.test(u) ? 'Android'
    : /Windows NT|Windows Phone/i.test(u) ? 'Windows'
    : /Macintosh|Mac OS X/i.test(u) ? 'macOS'
    : /CrOS/i.test(u) ? 'ChromeOS'
    : /Linux|X11/i.test(u) ? 'Linux' : 'other';
  const browser = /MicroMessenger/i.test(u) ? 'WeChat'
    : /QQBrowser|MQQBrowser/i.test(u) ? 'QQ'
    : /Edg\//i.test(u) ? 'Edge'
    : /OPR\//i.test(u) ? 'Opera'
    : /Firefox\//i.test(u) ? 'Firefox'
    : /Chrome\//i.test(u) ? 'Chrome'
    : /Safari\//i.test(u) ? 'Safari' : 'other';
  return { device, os, browser };
}

async function handleMetrics(request: Request, env: Env, url: URL, level: number): Promise<Response> {
  let payload: any = null;
  try { payload = await request.json(); } catch { payload = null; }
  if (!payload || typeof payload !== 'object') return json({ error: '参数错误' }, 400, request);
  const event = payload.event === 'click' ? 'click' : payload.event === 'pv' ? 'pv' : payload.event === 'exit' ? 'exit' : '';
  if (!event) return json({ error: '参数错误' }, 400, request);

  if ((level >= 85 && (event === 'pv' || event === 'exit')) || (level >= 95 && event === 'click' && !['success','invalid'].includes(payload.target))) {
    return json({ success:true, counted:false },200,request);
  }
  const pagePath = metricPath(payload.path, payload.empty === true);
  // 只收站内路径、后台页面不统计
  if (!pagePath || !pagePath.startsWith('/') || pagePath.startsWith('//') || pagePath.startsWith('/admin')) {
    return json({ success: true, counted: false }, 200, request);
  }

  const ua = request.headers.get('User-Agent') || '';
  const isBot = METRICS_BOT_UA.test(ua) || botIdentity(ua) || verifiedCrawler(request) ? 1 : 0;
  const cf: any = (request as any).cf || {};
  const country = metricsClip(cf.country || request.headers.get('cf-ipcountry'), 8);
  const region = metricsClip(cf.region, 60);
  const city = metricsClip(cf.city, 60);
  const colo = metricsClip(cf.colo, 8);
  const locale = metricsClip(payload.locale, 8) || null;

  let visitor = metricsClip(payload.visitor, 40)?.replace(/[^A-Za-z0-9_-]/g, '') || '';
  if (visitor.length < 6) {
    // 浏览器禁用了本地存储时的兜底：IP + UA + 日期 的当日哈希（不落原始 IP）
    const ip = request.headers.get('cf-connecting-ip') || '';
    const day = new Date().toISOString().slice(0, 10);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + '|' + ua + '|' + day));
    visitor = 'h' + [...new Uint8Array(digest)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  const user = await getUserFromRequest(request, env).catch(() => null);

  if (user?.is_admin || user?.admin_level) return json({ success: true, counted: false, excluded: true }, 200, request);
  const dev = deviceInfo(ua);
  const viewType = payload.view_type === 'filter' ? 'filter' : 'load';
  try {
    if (event === 'pv') {
      // 来源：只留外部主机名；站内跳转不算
      let referer: string | null = metricsClip(payload.referer, 300);
      if (referer) {
        try {
          const ref = new URL(referer);
          referer = ref.origin === url.origin ? null : ref.host.slice(0, 120);
        } catch { referer = null; }
      }
      await env.DB.prepare(
        `INSERT INTO analytics_pv (path, referer, country, region, city, colo, locale, visitor, user_id, is_bot, device, os, browser, view_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(pagePath, referer, country, region, city, colo, locale, visitor, user?.id ?? null, isBot, dev.device, dev.os, dev.browser, viewType).run();
    } else if (event === 'exit') {
      // 页面停留段：停留毫秒 + 最大滚动百分比（页面隐藏 / 离开时回传）
      const dwell = Math.max(0, Math.min(21600000, Math.round(Number(payload.dwell_ms) || 0)));
      const scroll = Math.max(0, Math.min(100, Math.round(Number(payload.scroll) || 0)));
      const itemId = Number(pagePath.match(/^\/content\/(\d+)\/?(?:\?|$)/)?.[1]) || null;
      await env.DB.prepare(
        `INSERT INTO analytics_engagement (path, dwell_ms, scroll, visitor, user_id, locale, country, region, city, device, os, browser, is_bot, content_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(pagePath, dwell, scroll, visitor, user?.id ?? null, locale, country, region, city, dev.device, dev.os, dev.browser, isBot, itemId).run();
    } else {
      const target = METRICS_CLICK_TARGETS.has(payload.target) ? payload.target : 'link';
      const dest = safeUrl(payload.href);
      const link = dest ? new URL(dest) : null;
      const href = link ? (link.origin + (link.origin === url.origin ? metricPath(link.pathname + link.search) : link.pathname)).slice(0, 400) : null;
      const label = metricsClip(payload.label, 120);
      const itemPath = target === 'detail' && link?.origin === url.origin ? link.pathname : pagePath;
      const contentId = Number(itemPath.match(/^\/content\/(\d+)\/?(?:\?|$)/)?.[1]) || null;
      if (['success', 'invalid', 'official'].includes(target) && !contentId) return json({ counted: false }, 400, request);
      await env.DB.prepare(
        `INSERT INTO analytics_clicks (path, target, href, label, country, region, city, colo, locale, visitor, user_id, is_bot, content_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(pagePath, target, href, label, country, region, city, colo, locale, visitor, user?.id ?? null, isBot, contentId).run();
    }
  } catch (error) {
    // 统计写失败不能影响页面本身
    console.error('metrics insert failed', error);
    return json({ success: false, counted: false }, 200, request);
  }
  return json({ success: true, counted: true }, 200, request);
}

/**
 * 访问统计报表 GET /api/admin/analytics?days=7（管理员）
 * 返回：总览（PV/UV/点击、今日）、按天趋势、热门页面、地区分布、点击排行、来源站点
 * 时间一律按北京时间（UTC+8）切日。
 */
// Older list clicks lack content_id. Resolve them without modifying stored events.
const attributedClicks = `(SELECT ts, target, visitor, country, region, city, is_bot,
  COALESCE(content_id, CASE WHEN target='detail' AND href GLOB 'https://rhinoloot.pages.dev/content/[0-9]*'
    THEN CAST(substr(href,length('https://rhinoloot.pages.dev/content/')+1) AS INTEGER) END) AS content_id
  FROM analytics_clicks)`;
const adminSnapshots = new Map<string, { until: number; report: object }>();
async function handleAdminAnalytics(request: Request, env: Env, url: URL) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (!user.is_admin) return json({ error: '无权限' }, 403);

  const days = Math.min(90, Math.max(1, parseInt(url.searchParams.get('days') || '7', 10) || 7));
  const offsetDays = days - 1;
  // 起点：北京时间「今天 0 点」往前推 days-1 天，再换回 UTC 字符串比较
  const SINCE = "datetime('now','+8 hours','start of day','-' || ? || ' days','-8 hours')";
  const TODAY = "ts >= datetime('now','+8 hours','start of day','-8 hours')";
  const cacheKey = days + ':' + localDay(Date.now());
  const cached = adminSnapshots.get(cacheKey);
  if (cached && cached.until > Date.now()) return json(cached.report);

  try {
    const [growth, totalPv, totalClicks, todayPv, todayClicks, dailyPv, dailyClicks, pages, countries, clicks, referers, contentAgg, contentRegions,
      newByDay, hourlyRows, localeRows, deviceRows, browserRows, engageAgg, engagePages, sessionAgg, filterViews] = await Promise.all([
      growthReport(env.DB, days),
      env.DB.prepare(`SELECT COUNT(*) AS pv, COUNT(DISTINCT visitor) AS uv FROM analytics_pv WHERE is_bot = 0 AND ts >= ${SINCE}`).bind(offsetDays).first<any>(),
      env.DB.prepare(`SELECT COUNT(*) AS clicks, COUNT(DISTINCT visitor) AS uv FROM analytics_clicks WHERE is_bot = 0 AND ts >= ${SINCE}`).bind(offsetDays).first<any>(),
      env.DB.prepare(`SELECT COUNT(*) AS pv, COUNT(DISTINCT visitor) AS uv FROM analytics_pv WHERE is_bot = 0 AND ${TODAY}`).first<any>(),
      env.DB.prepare(`SELECT COUNT(*) AS clicks, COUNT(DISTINCT visitor) AS uv FROM analytics_clicks WHERE is_bot = 0 AND ${TODAY}`).first<any>(),
      env.DB.prepare(`SELECT date(ts,'+8 hours') AS day, COUNT(*) AS pv, COUNT(DISTINCT visitor) AS uv FROM analytics_pv WHERE is_bot = 0 AND ts >= ${SINCE} GROUP BY day ORDER BY day`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT date(ts,'+8 hours') AS day, COUNT(*) AS clicks FROM analytics_clicks WHERE is_bot = 0 AND ts >= ${SINCE} GROUP BY day ORDER BY day`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT path, COUNT(*) AS pv, COUNT(DISTINCT visitor) AS uv FROM analytics_pv WHERE is_bot = 0 AND ts >= ${SINCE} GROUP BY path ORDER BY pv DESC LIMIT 30`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT COALESCE(country,'??') AS country, COUNT(*) AS pv, COUNT(DISTINCT visitor) AS uv FROM analytics_pv WHERE is_bot = 0 AND ts >= ${SINCE} GROUP BY country ORDER BY pv DESC LIMIT 30`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT path, target, href, label, COUNT(*) AS n FROM analytics_clicks WHERE is_bot = 0 AND ts >= ${SINCE} GROUP BY path, target, href, label ORDER BY n DESC LIMIT 50`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT referer, COUNT(*) AS n FROM analytics_pv WHERE is_bot = 0 AND ts >= ${SINCE} AND referer IS NOT NULL AND referer <> '' GROUP BY referer ORDER BY n DESC LIMIT 20`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT c.content_id AS content_id, COALESCE(a.title,'') AS title, COUNT(*) AS clicks, COUNT(DISTINCT c.visitor) AS uv, SUM(CASE WHEN c.target = 'detail' THEN 1 ELSE 0 END) AS detail_clicks
        FROM ${attributedClicks} c LEFT JOIN activities a ON a.id = c.content_id
        WHERE c.is_bot = 0 AND c.content_id IS NOT NULL AND c.ts >= ${SINCE}
        GROUP BY c.content_id ORDER BY clicks DESC LIMIT 100`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT content_id, COALESCE(country,'??') AS country, COALESCE(region,'') AS region, COALESCE(city,'') AS city, COUNT(*) AS n
        FROM ${attributedClicks}
        WHERE is_bot = 0 AND content_id IS NOT NULL AND ts >= ${SINCE}
        GROUP BY content_id, country, region, city ORDER BY n DESC`).bind(offsetDays).all(),
      // 新客 vs 回访：按该访客在 analytics_pv 里首次出现的北京日期判定新客
      env.DB.prepare(`WITH firsts AS (
          SELECT visitor, date(min(ts),'+8 hours') AS fd FROM analytics_pv WHERE is_bot = 0 GROUP BY visitor
        )
        SELECT fd AS day, COUNT(*) AS new_uv FROM firsts WHERE fd >= date('now','+8 hours','-' || ? || ' days') GROUP BY fd`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT CAST(strftime('%H', ts, '+8 hours') AS INTEGER) AS hour, COUNT(*) AS pv, COUNT(DISTINCT visitor) AS uv FROM analytics_pv WHERE is_bot = 0 AND ts >= ${SINCE} GROUP BY hour`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT COALESCE(locale,'未知') AS locale, COUNT(*) AS pv, COUNT(DISTINCT visitor) AS uv FROM analytics_pv WHERE is_bot = 0 AND ts >= ${SINCE} GROUP BY locale ORDER BY pv DESC`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT COALESCE(device,'未知') AS device, COUNT(*) AS pv, COUNT(DISTINCT visitor) AS uv FROM analytics_pv WHERE is_bot = 0 AND ts >= ${SINCE} GROUP BY device ORDER BY pv DESC`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT COALESCE(browser,'未知') AS browser, COUNT(*) AS pv, COUNT(DISTINCT visitor) AS uv FROM analytics_pv WHERE is_bot = 0 AND ts >= ${SINCE} GROUP BY browser ORDER BY pv DESC`).bind(offsetDays).all(),
      env.DB.prepare(`SELECT COUNT(*) AS samples, COALESCE(AVG(dwell_ms),0) AS avg_dwell, COALESCE(AVG(scroll),0) AS avg_scroll
        FROM analytics_engagement WHERE is_bot = 0 AND ts >= ${SINCE}`).bind(offsetDays).first<any>(),
      env.DB.prepare(`SELECT path, COUNT(*) AS samples, CAST(AVG(dwell_ms) AS INTEGER) AS avg_dwell, CAST(AVG(scroll) AS INTEGER) AS avg_scroll
        FROM analytics_engagement WHERE is_bot = 0 AND ts >= ${SINCE} GROUP BY path ORDER BY samples DESC LIMIT 20`).bind(offsetDays).all(),
      // 会话：同一访客相邻两次页面打开（view_type=load）间隔超过 30 分钟算新会话
      env.DB.prepare(`WITH pv AS (
          SELECT visitor, ts, LAG(ts) OVER (PARTITION BY visitor ORDER BY ts, id) AS prev
          FROM analytics_pv WHERE is_bot = 0 AND ts >= ${SINCE} AND COALESCE(view_type,'load') = 'load'
        ), flagged AS (
          SELECT visitor, ts, CASE WHEN prev IS NULL OR (strftime('%s', ts) - strftime('%s', prev)) > 1800 THEN 1 ELSE 0 END AS ns FROM pv
        ), numbered AS (
          SELECT visitor, SUM(ns) OVER (PARTITION BY visitor ORDER BY ts ROWS UNBOUNDED PRECEDING) AS sid FROM flagged
        ), sess AS (
          SELECT visitor, sid, COUNT(*) AS n FROM numbered GROUP BY visitor, sid
        )
        SELECT COUNT(*) AS sessions, COALESCE(SUM(CASE WHEN n = 1 THEN 1 ELSE 0 END), 0) AS bounces, COALESCE(SUM(n), 0) AS pvs FROM sess`).bind(offsetDays).first<any>(),
      // 列表内筛选 / 翻页次数（view_type=filter）：不进会话与跳出率，单独展示
      env.DB.prepare(`SELECT COUNT(*) AS n FROM analytics_pv WHERE is_bot = 0 AND ts >= ${SINCE} AND view_type = 'filter'`).bind(offsetDays).first<any>(),
    ]);

    // 每个内容的点击地区明细（IP 归属地：国家/省/城市，不存原始 IP）
    const regionsByContent: Record<string, Array<{ country: string; region: string; city: string; n: number }>> = {};
    for (const row of (contentRegions.results || []) as any[]) {
      const key = String(row.content_id);
      if (!regionsByContent[key]) regionsByContent[key] = [];
      if (regionsByContent[key].length < 12) regionsByContent[key].push({ country: row.country || '??', region: row.region || '', city: row.city || '', n: row.n || 0 });
    }
    const contentClicks = ((contentAgg.results || []) as any[]).map(row => ({
      content_id: row.content_id,
      title: row.title || ('内容 #' + row.content_id),
      clicks: row.clicks || 0,
      uv: row.uv || 0,
      detail_clicks: row.detail_clicks || 0,
      regions: regionsByContent[String(row.content_id)] || [],
    }));

    const clickByDay: Record<string, number> = {};
    for (const row of (dailyClicks.results || []) as any[]) clickByDay[row.day] = row.clicks;
    const pvByDay = new Map((dailyPv.results as any[]).map(row => [row.day, row]));
    const newMap = new Map(((newByDay.results || []) as any[]).map(row => [row.day, row.new_uv || 0]));
    const daily = Array.from({length: days}, (_, i) => {
      const day = localDay(Date.now() - (offsetDays - i) * 86400000);
      const row = pvByDay.get(day);
      const uv = row?.uv || 0;
      const fresh = Math.min(uv, Number(newMap.get(day) || 0));
      return { day, pv: row?.pv || 0, uv, new_uv: fresh, returning_uv: Math.max(0, uv - fresh), clicks: clickByDay[day] || 0 };
    });
    const hourlyMap = new Map(((hourlyRows.results || []) as any[]).map(row => [Number(row.hour), row]));
    const hourly = Array.from({ length: 24 }, (_, hour) => {
      const row: any = hourlyMap.get(hour);
      return { hour, pv: row?.pv || 0, uv: row?.uv || 0 };
    });
    const engagement = {
      sessions: sessionAgg?.sessions || 0,
      bounces: sessionAgg?.bounces || 0,
      pvs: sessionAgg?.pvs || 0,
      bounce_rate: sessionAgg?.sessions ? Math.round(1000 * (sessionAgg.bounces || 0) / sessionAgg.sessions) / 10 : null,
      pages_per_session: sessionAgg?.sessions ? Math.round(100 * (sessionAgg.pvs || 0) / sessionAgg.sessions) / 100 : null,
      samples: engageAgg?.samples || 0,
      avg_dwell_ms: Math.round(engageAgg?.avg_dwell || 0),
      avg_scroll: Math.round(engageAgg?.avg_scroll || 0),
      filter_views: filterViews?.n || 0,
      pages: engagePages.results || [],
    };

    const report = {
      success: true,
      data: {
        days, growth,
        totals: {
          pv: totalPv?.pv || 0, uv: totalPv?.uv || 0,
          clicks: totalClicks?.clicks || 0, clickers: totalClicks?.uv || 0,
        },
        today: {
          pv: todayPv?.pv || 0, uv: todayPv?.uv || 0,
          clicks: todayClicks?.clicks || 0, clickers: todayClicks?.uv || 0,
        },
        daily,
        hourly,
        locales: localeRows.results || [],
        devices: deviceRows.results || [],
        browsers: browserRows.results || [],
        engagement,
        pages: pages.results || [],
        countries: countries.results || [],
        clicks: clicks.results || [],
        referers: referers.results || [],
        content_clicks: contentClicks,
      },
    };
    if (adminSnapshots.size >= 4) adminSnapshots.clear();
    adminSnapshots.set(cacheKey, { until: Date.now() + cacheLifetime(env.DB), report });
    return json(report);
  } catch (error) {
    console.error('analytics query failed', error);
    return json({ success: false, error: '统计表还没准备好' }, 200);
  }
}

// ===== Bot / AI 抓取门禁与记录 =====
// 识别顺序：先对 KNOWN_BOTS 具体名单，再用 GENERIC_BOT_UA_RE 兜底 —— 避免误伤普通手机浏览器的 UA。
const KNOWN_BOTS: Array<[RegExp, string, string]> = [
  [/GPTBot/i, 'GPTBot', 'ai'],
  [/OAI-SearchBot/i, 'OAI-SearchBot', 'ai'],
  [/ChatGPT-User/i, 'ChatGPT-User', 'ai'],
  [/ClaudeBot|Claude-Web/i, 'ClaudeBot', 'ai'],
  [/Claude-User/i, 'Claude-User', 'ai'],
  [/Claude-SearchBot/i, 'Claude-SearchBot', 'ai'],
  [/anthropic-ai/i, 'anthropic-ai', 'ai'],
  [/PerplexityBot/i, 'PerplexityBot', 'ai'],
  [/Perplexity-User/i, 'Perplexity-User', 'ai'],
  [/Google-Extended/i, 'Google-Extended', 'ai'],
  [/Google-InspectionTool/i, 'Google-InspectionTool', 'search'],
  [/GoogleOther/i, 'GoogleOther', 'search'],
  [/Googlebot/i, 'Googlebot', 'search'],
  [/Bingbot/i, 'Bingbot', 'search'],
  [/Applebot-Extended/i, 'Applebot-Extended', 'ai'],
  [/Applebot/i, 'Applebot', 'search'],
  [/Bytespider/i, 'Bytespider', 'ai'],
  [/CCBot/i, 'CCBot', 'bot'],
  [/Amazonbot/i, 'Amazonbot', 'ai'],
  [/meta-externalagent/i, 'meta-externalagent', 'ai'],
  [/meta-externalfetcher/i, 'meta-externalfetcher', 'ai'],
  [/FacebookBot|facebookexternalhit/i, 'Meta/Facebook', 'bot'],
  [/cohere-ai/i, 'cohere-ai', 'ai'],
  [/DuckAssistBot/i, 'DuckAssistBot', 'ai'],
  [/YandexBot/i, 'YandexBot', 'search'],
  [/Baiduspider/i, 'Baiduspider', 'search'],
  // 只认搜狗爬虫，不认搜狗手机浏览器（SogouMobileBrowser）
  [/Sogou[^;)]*spider|SogouPicSpider|Sogou News Spider/i, 'Sogou spider', 'search'],
  [/360Spider/i, '360Spider', 'search'],
  [/PetalBot/i, 'PetalBot', 'search'],
  [/SemrushBot/i, 'SemrushBot', 'bot'],
  [/AhrefsBot/i, 'AhrefsBot', 'bot'],
  [/MJ12bot/i, 'MJ12bot', 'bot'],
  [/DotBot/i, 'DotBot', 'bot'],
  [/TelegramBot/i, 'TelegramBot', 'bot'],
  [/Discordbot/i, 'Discordbot', 'bot'],
  [/Twitterbot/i, 'Twitterbot', 'bot'],
  [/Slackbot/i, 'Slackbot', 'bot'],
  [/LinkedInBot/i, 'LinkedInBot', 'bot'],
  [/ia_archiver|archive\.org_bot/i, 'Internet Archive', 'bot'],
];

// 兜底名单：程序化 / 爬虫特征 + 裸的 "bot" 子串（必须收录裸 bot：UA 里带 bot 就按 bot 识别，给规则提示并记录访问）。
// 未经 Cloudflare 验证的自动化客户端按来源限流。
const GENERIC_BOT_UA_RE = /crawler|spider|slurp|scrapy|curl\/|wget\/|python-requests|python-httpx|httpx\/|aiohttp|go-http-client|okhttp|java\/|node-fetch|undici|axios\/|headlesschrome|phantomjs|puppeteer|playwright|embedly|quora link preview|facebookexternalhit|bot/i;
const BOT_TOKEN_RE = /(?:^|[\s;(])([A-Za-z0-9_.\-]{0,30}bot)(?:\/[\d.]|\s*\(|;|\)|\s|$)/i;

function botIdentity(ua: string): { name: string; kind: string } | null {
  if (!ua) return null;
  // 内置浏览器优先当普通用户（微信 / WhatsApp / QQ / 钉钉 / 微博 / 支付宝 / FB / IG / LINE 等）
  if (/MicroMessenger|WhatsApp\/|MQQBrowser|DingTalk|Weibo|AlipayClient|FBAN|FB4A|Instagram|Line\/|Snapchat|TikTok|BytedanceWebview|aweme/i.test(ua)) return null;
  for (const [re, name, kind] of KNOWN_BOTS) if (re.test(ua)) return { name, kind };
  // UA 里带 "xxxBot/1.0"、"SomeBot (…)"、"CUBOT" 这类 bot 子串的，用 token 名当标识
  const tm = ua.match(BOT_TOKEN_RE);
  if (tm) return { name: tm[1].slice(0, 32), kind: 'bot' };
  if (!GENERIC_BOT_UA_RE.test(ua)) return null;
  const m = ua.match(/^\s*([A-Za-z0-9_.\-]{1,32})/);
  return { name: m ? m[1] : 'Bot', kind: 'bot' };
}

// 规则页 / 登录 / 声明 / 健康检查：本身不是内容，访问不算「遇登录墙」
const BOT_EXEMPT_PATHS = new Set(['/robots.txt', '/llms.txt', '/llms-full.txt', '/bot', '/login', '/api/auth/login', '/api/auth/register', '/api/bot/declare', '/api/health']);

/** BOT 须知（机器可读版）：JSON 响应里放在最前面的 bot_notice 字段。 */
function botNoticeJson(base: string) {
  return {
    title: '洞犀 Rhinoloot · BOT 须知',
    rules: '禁止商业使用。匿名可抓公开内容（首页、/browse 第 1 页、/content/<id>、/api/content/<id>、/api/catalog、/feed.xml、/llms.txt、/llms-full.txt）；未登录限速 30 次/分钟（超出返回 429 + Retry-After），匿名 GPTBot 限 60 次/分钟（超出返回 401 need_login）；已验证的搜索引擎爬虫不受限。翻到第 2 页起、领取步骤需要登录。',
    login: base + '/login',
    api_login: 'POST ' + base + '/api/auth/login {"email":"...","password":"..."}，使用同一 HTTP 会话保存并回传 rl_session Cookie',
    declare_optional: '身份声明自愿：首次抓取时可 POST ' + base + '/api/bot/declare {"name":"bot名","operator":"所属组织","contact":"邮箱或网址","user_agent":"UA 标识","purpose":"用途","rate_limit":"预计频率"}',
    full_notice: base + '/api/bot/declare',
  };
}

/**
 * 在 fetch 返回后调用（只对 bot / AI / 程序化 UA 生效，只处理 GET/HEAD）。
 * BOT 须知只放进结构化数据，不改页面：HTML 页面原样返回，什么都不插；
 *   JSON 接口：顶层第一个字段 bot_notice；feed.xml：XML 顶部注释；llms.txt 在 handler 里排在文件最前面；响应头带 X-Crawl-Policy 等。
 * 内容照常返回、不拦；翻到第 2 页及以后等需要登录的地方按站点正常门禁返回 302/401，并记为「未登录遇登录墙」。
 * 通过限流检查的访问记到 bot_visits（含 blocked、user_id）。
 */
async function finalizeBotVisit(request: Request, env: Env, ctx: ExecutionContext, response: Response, level: number): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return response;
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === '/favicon.ico' || path.startsWith('/api/admin') || path.startsWith('/assets/')) return response;
  const ua = request.headers.get('User-Agent') || '';
  const ident = botIdentity(ua);
  if (!ident) return response;

  const user = level < 85 ? await getUserFromRequest(request, env).catch(() => null) : null;
  const status = response.status;
  const loc = response.headers.get('Location') || '';
  const loginWall = !user && (status === 401 || (status >= 300 && status < 400 && loc.includes('/login')));
  const blocked = loginWall && !BOT_EXEMPT_PATHS.has(path);

  if (level < 85) {
    ctx.waitUntil(recordBotVisit(request, url, env, ua, ident, user?.id ?? null, blocked, status)
      .catch(() => console.warn('Bot visit logging failed')));
  }

  const base = url.origin;
  const headers = new Headers(response.headers);
  headers.set('X-Crawl-Policy', 'Commercial use prohibited. Anonymous crawl allowed at 30 req/min (429 above); sign in at ' + base + '/login or POST ' + base + '/api/auth/login');
  headers.set('X-Crawl-Policy-Url', base + '/api/bot/declare');
  headers.set('X-Bot-Declare', base + '/api/bot/declare');
  headers.delete('content-length');

  const ctype = (response.headers.get('Content-Type') || '').toLowerCase();

  // JSON 接口：bot_notice 放在返回对象的最前面
  if (request.method === 'GET' && status === 200 && ctype.includes('application/json')) {
    let txt = '';
    try {
      txt = await response.text();
      const obj = JSON.parse(txt);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        headers.set('Content-Type', 'application/json; charset=utf-8');
        const body = JSON.stringify({ bot_notice: botNoticeJson(base), ...obj });
        // 公开缓存的 JSON（/api/content/<id>）插了 bot_notice 之后响应体变了，按最终响应体重算 ETag，
        // 并重新判断 If-None-Match，避免把旧 ETag 配新 body 发出去。
        if (/\bpublic\b/.test(response.headers.get('Cache-Control') || '')) {
          const etag = '"' + await hashHex(body, 16) + '"';
          headers.set('ETag', etag);
          if (etagMatches(request, etag)) return new Response(null, { status: 304, statusText: response.statusText, headers });
        }
        return new Response(body, { status: 200, statusText: response.statusText, headers });
      }
      return new Response(txt, { status: 200, statusText: response.statusText, headers });
    } catch (_) {
      return txt ? new Response(txt, { status: 200, statusText: response.statusText, headers })
        : new Response(null, { status, statusText: response.statusText, headers });
    }
  }

  // RSS：XML 顶部加一条注释版须知
  if (request.method === 'GET' && status === 200 && path === '/feed.xml') {
    let xml = '';
    try {
      xml = await response.text();
      const note = '<!-- BOT 须知 · 洞犀 Rhinoloot：禁止商业使用；匿名可抓公开内容，未登录限速 30 次/分钟（匿名 GPTBot 60 次/分钟，超出返回 401 need_login）；翻到第 2 页起需要登录 ' + base + '/login；身份声明自愿，POST ' + base + '/api/bot/declare；完整规则 ' + base + '/api/bot/declare -->';
      const m = xml.match(/^\s*<\?xml[^>]*\?>\s*/);
      xml = m ? m[0] + note + xml.slice(m[0].length) : note + xml;
      return new Response(xml, { status: 200, statusText: response.statusText, headers });
    } catch (_) {
      return xml ? new Response(xml, { status: 200, statusText: response.statusText, headers })
        : new Response(null, { status, statusText: response.statusText, headers });
    }
  }

  // HTML 页面和其他响应：原样返回，不改页面内容，只带上面的响应头
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function hashHex(text: string, bytes = 8): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].slice(0, bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function recordBotVisit(request: Request, url: URL, env: Env, ua: string, ident: { name: string; kind: string }, userId: number | null, blocked: boolean, status: number | null = null) {
  const cf: any = (request as any).cf || {};
  const country = metricsClip(cf.country || request.headers.get('cf-ipcountry'), 8);
  const asn = metricsClip(cf.asOrganization, 80);
  const ip = request.headers.get('cf-connecting-ip') || '';
  // 北京日期（YYYY-MM-DD），用于每日去重
  const day = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const visitor = 'b' + await hashHex(ip + '|' + ua + '|' + day);

  let declared = 0;
  let declarationId: number | null = null;
  let botName = ident.name;
  // Discovery endpoints bypass the browsing gate. Verify asynchronously for metrics only.
  const verified = verifiedCrawler(request) || (ident.kind === 'search' &&
    (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') && await verifySearch(request));
  let kind = verified ? ident.kind + ':verified' : ident.kind;
  try {
    // 已声明的 bot：User-Agent 含登记的 UA 标识就标记为已声明
    const rows = verified ? { results: [] } : await env.DB.prepare(
      "SELECT id, name, user_agent FROM bot_declarations WHERE status = 'declared' AND user_agent IS NOT NULL AND user_agent <> ''"
    ).all();
    const lower = ua.toLowerCase();
    for (const row of (rows.results || []) as any[]) {
      if (row.user_agent && lower.includes(String(row.user_agent).toLowerCase())) {
        declared = 1; declarationId = row.id; botName = row.name; kind = 'declared';
        break;
      }
    }
  } catch (_) { /* 表还没建好也照样按规则处理 */ }

  const fullPath = metricPath(url.pathname + url.search).slice(0, 240);
  await env.DB.prepare(
    `INSERT OR IGNORE INTO bot_visits (day, bot_name, kind, declared, declaration_id, ua, path, method, country, asn, visitor, user_id, blocked, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(day, botName, kind, declared, declarationId, metricsClip(ua, 240), fullPath, request.method, country, asn, visitor, userId, blocked ? 1 : 0, status ?? null).run().catch(() => {});

  if (declared && declarationId && !blocked) {
    await env.DB.prepare(
      "UPDATE bot_declarations SET last_seen_at = datetime('now'), hit_count = hit_count + 1 WHERE id = ?"
    ).bind(declarationId).run().catch(() => {});
  }
}

/** bot / AI 抓取政策（机器可读版），llms.txt、robots.txt 与 /api/bot/declare 共用同一套说法。 */
function botPolicy(base: string) {
  return {
    allow_crawl: true,
    commercial_use: 'prohibited',
    commercial_use_note: '禁止商业使用：未经 Rhinoloot 书面许可，不得将本站内容或数据用于任何商业目的（含商业模型训练、转售、商业数据服务）。',
    login_required_before_crawl: false,
    anonymous_access: '匿名可抓公开内容：/, /browse（第 1 页）, /content/<id>, /api/content/<id>, /api/catalog, /feed.xml, /sitemap.xml, /llms.txt, /llms-full.txt。',
    anonymous_rate_limit: '未登录限速：未验证的自动抓取每个来源 30 次/分钟，超出返回 429 + Retry-After；每分钟超过 90 次封禁 16 分钟。匿名 GPTBot 60 次/分钟，超出返回 401 need_login。已验证的搜索引擎爬虫（Googlebot / GoogleOther / Google-InspectionTool / Bingbot / OAI-SearchBot）不受此限。',
    verified_google_crawlers: 'Googlebot / GoogleOther / Google-InspectionTool 整站放开：robots.txt 专属组只有 Allow: /（无任何 Disallow），不限速、不受登录墙限制；/account 等账号页给的是需登录的页面壳，并标 X-Robots-Tag: noindex。',
    login_required_for: ['/browse 第 2 页及以后', '领取步骤与 Bot 核对指令', '/account', '/admin', '/submit', '/notifications', '/exchange'],
    how_to_login: '需要登录时：网页 ' + base + '/login ，或 POST ' + base + '/api/auth/login（JSON: {"email":"...","password":"..."}），使用同一 HTTP 会话保存并回传 rl_session Cookie。登录后的访问会记到你的账号 id 上。',
    unauthenticated_result: '正常访问可浏览公开内容；遇到 401 请建立登录会话，遇到 429 请按 Retry-After 等待。',
    declare_before_crawl: false,
    declare_after_login_recommended: true,
    declare_fields: { name: 'bot / AI 名称', operator: '所属组织或运营方', contact: '联系方式（邮箱或网址）', user_agent: 'User-Agent 标识（用于识别已声明）', purpose: '用途', rate_limit: '预计抓取频率（估计即可）' },
    how_to_declare: '身份声明自愿、不影响访问：首次抓取时可 POST ' + base + '/api/bot/declare（JSON：name 名称、operator 所属组织、contact 联系方式（邮箱或网址）、user_agent 标识、purpose 用途、rate_limit 预计抓取频率，估计即可）。已声明名单：GET 同地址。',
    ua_recommended: 'MyBot/1.0 (+https://your-site.example; contact@example.com)',
    public_content: ['/', '/browse', '/content/<id>', '/api/catalog', '/api/content/<id>', '/llms.txt', '/llms-full.txt', '/feed.xml', '/sitemap.xml'],
    recording: '通过限流检查的 bot / AI 访问按日、来源和路径去重记录：User-Agent、路径、时间（UTC）、地区、ASN、是否已登录、是否已声明、是否被拒。不存原始 IP。',
    contact: contactEmail || undefined,
    declared_registry: base + '/api/bot/declare',
  };
}

/**
 * Bot / AI 抓取声明
 * GET  /api/bot/declare → 抓取政策 + 已声明名单（公开）
 * POST /api/bot/declare → 提交声明 { name, operator?, contact, user_agent?, purpose?, rate_limit? }
 */
async function handleBotDeclare(request: Request, env: Env, url: URL): Promise<Response> {
  const base = url.origin;
  if (request.method === 'GET') {
    const [list, count] = await Promise.all([
      env.DB.prepare(
        "SELECT id, name, operator, user_agent, purpose, rate_limit, created_at, last_seen_at FROM bot_declarations WHERE status = 'declared' ORDER BY id DESC LIMIT 200"
      ).all().catch(() => ({ results: [] as any[] })),
      env.DB.prepare('SELECT COUNT(*) AS n FROM bot_visits').first<{ n: number }>().catch(() => null),
    ]);
    return json({
      success: true,
      policy: botPolicy(base),
      recorded_visits: count?.n ?? 0,
      data: list.results || [],
    }, 200, request);
  }

  let payload: any = null;
  try { payload = await request.json(); } catch { payload = null; }
  if (!payload || typeof payload !== 'object') return json({ error: '请提交 JSON' }, 400, request);

  // 蜜罐字段：正常表单不会填 hp
  if (typeof payload.hp === 'string' && payload.hp.trim()) {
    return json({ success: true, data: { id: null, name: metricsClip(payload.name, 60) || '', updated: false } }, 200, request);
  }

  const clean = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, max) : '';
  const name = clean(payload.name, 60);
  const operator = clean(payload.operator, 80);
  const contact = clean(payload.contact, 120);
  const userAgent = clean(payload.user_agent, 80);
  const purpose = clean(payload.purpose, 200);
  const rateLimit = clean(payload.rate_limit, 40);

  if (name.length < 2) return json({ error: '请填写名称（至少 2 个字）' }, 400, request);
  if (!contact) return json({ error: '请填写联系方式（邮箱或网址）' }, 400, request);
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact);
  const isUrl = /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(contact);
  if (!isEmail && !isUrl) return json({ error: '联系方式需要是邮箱或 http(s) 网址' }, 400, request);
  if (userAgent && userAgent.length < 3) return json({ error: 'User-Agent 标识至少 3 个字符（或留空）' }, 400, request);
  if (userAgent && !/^[\x20-\x7E]+$/.test(userAgent)) return json({ error: 'User-Agent 标识只能用英文、数字和常见符号' }, 400, request);

  const cf: any = (request as any).cf || {};
  const country = metricsClip(cf.country || request.headers.get('cf-ipcountry'), 8);
  const ip = request.headers.get('cf-connecting-ip') || '';
  const day = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const ipHash = await hashHex('bot-declare|' + ip + '|' + day, 12);

  try {
    // 同一 IP 每天最多提交 5 条
    const today = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM bot_declarations WHERE ip_hash = ? AND created_at >= datetime('now','-1 day')"
    ).bind(ipHash).first<{ n: number }>();
    if ((today?.n || 0) >= 5) return json({ error: '今天提交次数过多，请明天再试' }, 429, request);

    // 同名同联系方式视为更新声明
    const existing = await env.DB.prepare(
      "SELECT id FROM bot_declarations WHERE lower(name) = lower(?) AND lower(contact) = lower(?) AND status = 'declared' ORDER BY id LIMIT 1"
    ).bind(name, contact).first<{ id: number }>();

    if (existing) {
      await env.DB.prepare(
        "UPDATE bot_declarations SET operator = ?, user_agent = ?, purpose = ?, rate_limit = ?, updated_at = datetime('now') WHERE id = ?"
      ).bind(operator || null, userAgent || null, purpose || null, rateLimit || null, existing.id).run();
      return json({ success: true, data: { id: existing.id, name, updated: true } }, 200, request);
    }

    const result = await env.DB.prepare(
      `INSERT INTO bot_declarations (name, operator, contact, user_agent, purpose, rate_limit, ip_hash, country)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(name, operator || null, contact, userAgent || null, purpose || null, rateLimit || null, ipHash, country).run();
    const id = (result as any)?.meta?.last_row_id ?? null;
    return json({
      success: true,
      data: {
        id, name, updated: false,
        note: userAgent
          ? '已登记。之后 User-Agent 包含「' + userAgent + '」的访问会被标记为已声明，并照常记录。'
          : '已登记。建议在 User-Agent 里加上名称与联系方式，方便我们识别为已声明。',
      }
    }, 200, request);
  } catch (error) {
    console.error('bot declare failed', error);
    return json({ error: '登记失败，请稍后再试' }, 500, request);
  }
}

/**
 * 后台：Bot / AI 访问记录与声明名单 GET /api/admin/bots?days=7
 */
async function handleAdminBots(request: Request, env: Env, url: URL) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (!user.is_admin) return json({ error: '无权限' }, 403);

  const days = Math.min(90, Math.max(1, parseInt(url.searchParams.get('days') || '7', 10) || 7));
  const sinceDay = new Date(Date.now() + 8 * 3600 * 1000 - (days - 1) * 86400000).toISOString().slice(0, 10);

  try {
    const [summary, byBot, byPath, recent, declarations, dailyRows, statusRows, errorRows, crawlRows] = await Promise.all([
      env.DB.prepare(
        `SELECT COUNT(*) AS visits, COALESCE(SUM(declared), 0) AS declared_visits, COALESCE(SUM(CASE WHEN declared = 0 THEN 1 ELSE 0 END), 0) AS undeclared_visits,
                COALESCE(SUM(blocked), 0) AS blocked_visits, COALESCE(SUM(CASE WHEN blocked = 0 AND user_id IS NOT NULL THEN 1 ELSE 0 END), 0) AS logged_in_visits,
                COUNT(DISTINCT visitor) AS visitors, COUNT(DISTINCT bot_name) AS bots
         FROM bot_visits WHERE day >= ?`
      ).bind(sinceDay).first<any>(),
      env.DB.prepare(
        `SELECT bot_name, kind, MAX(declared) AS declared, COUNT(*) AS visits, COALESCE(SUM(blocked), 0) AS blocked, MAX(ts) AS last_seen, MAX(country) AS country
         FROM bot_visits WHERE day >= ? GROUP BY bot_name, kind ORDER BY visits DESC LIMIT 30`
      ).bind(sinceDay).all(),
      env.DB.prepare(
        `SELECT path, COUNT(*) AS visits, MAX(ts) AS last_seen FROM bot_visits WHERE day >= ? GROUP BY path ORDER BY visits DESC LIMIT 20`
      ).bind(sinceDay).all(),
      env.DB.prepare(
        `SELECT ts, bot_name, kind, declared, blocked, user_id, path, country, asn, status FROM bot_visits WHERE day >= ? ORDER BY ts DESC, id DESC LIMIT 30`
      ).bind(sinceDay).all(),
      env.DB.prepare(
        `SELECT id, name, operator, contact, user_agent, purpose, rate_limit, created_at, updated_at, last_seen_at, hit_count, status
         FROM bot_declarations ORDER BY id DESC LIMIT 50`
      ).all(),
      env.DB.prepare(
        `SELECT day, COUNT(*) AS visits, COALESCE(SUM(blocked), 0) AS blocked, COALESCE(SUM(CASE WHEN status >= 400 THEN 1 ELSE 0 END), 0) AS errors
         FROM bot_visits WHERE day >= ? GROUP BY day ORDER BY day`
      ).bind(sinceDay).all(),
      env.DB.prepare(
        `SELECT status, COUNT(*) AS visits FROM bot_visits WHERE day >= ? GROUP BY status ORDER BY visits DESC`
      ).bind(sinceDay).all(),
      // 4xx/5xx 明细：坏链或登录墙，用来及时发现需要修的地方
      env.DB.prepare(
        `SELECT ts, bot_name, kind, path, status, country FROM bot_visits WHERE day >= ? AND status >= 400 ORDER BY ts DESC, id DESC LIMIT 50`
      ).bind(sinceDay).all(),
      env.DB.prepare(`SELECT bot_name, COUNT(*) AS requests,
        MAX(CASE WHEN path='/sitemap.xml' AND status IN (200,304) THEN ts END) AS sitemap_ok,
        COUNT(DISTINCT CASE WHEN path GLOB '/content/[0-9]*' AND status=200 AND method='GET'
          THEN substr(path,1,instr(path||'?', '?')-1) END) AS details,
        COUNT(DISTINCT CASE WHEN (path='/directory' OR path LIKE '/guides/%') AND status=200 THEN path END) AS guides,
        SUM(CASE WHEN status>=400 OR blocked=1 THEN 1 ELSE 0 END) AS failures,
        MAX(ts) AS latest
        FROM bot_visits WHERE day>=? AND kind='search:verified' GROUP BY bot_name ORDER BY requests DESC`).bind(sinceDay).all(),
    ]);

    // 连续日期序列（北京时间），没有访问的日期补 0
    const dailyMap = new Map(((dailyRows.results || []) as any[]).map(row => [String(row.day), row]));
    const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
    const todayStart = Date.parse(today + 'T00:00:00Z');
    const daily = Array.from({ length: days }, (_, i) => {
      const day = new Date(todayStart - (days - 1 - i) * 86400000).toISOString().slice(0, 10);
      const row: any = dailyMap.get(day);
      return { day, visits: row?.visits || 0, blocked: row?.blocked || 0, errors: row?.errors || 0 };
    });
    const statuses = ((statusRows.results || []) as any[]).map(row => ({ status: row.status ?? null, visits: row.visits || 0 }));

    const totalVisits = await env.DB.prepare('SELECT COUNT(*) AS n FROM bot_visits').first<{ n: number }>().catch(() => null);

    return json({
      success: true,
      data: {
        days,
        summary: {
          visits: summary?.visits || 0,
          declaredVisits: summary?.declared_visits || 0,
          undeclaredVisits: summary?.undeclared_visits || 0,
          blockedVisits: summary?.blocked_visits || 0,
          loggedInVisits: summary?.logged_in_visits || 0,
          visitors: summary?.visitors || 0,
          bots: summary?.bots || 0,
          totalVisitsAllTime: totalVisits?.n || 0,
          declarations: (declarations.results || []).length,
        },
        crawlers: crawlRows.results,
        bots: byBot.results || [],
        paths: byPath.results || [],
        recent: recent.results || [],
        declarations: declarations.results || [],
        daily,
        statuses,
        errors: errorRows.results || [],
      },
    });
  } catch (error) {
    console.error('admin bots query failed', error);
    return json({ success: false, error: 'Bot 记录表还没准备好' }, 200);
  }
}

function htmlPage(html: string, status = 200) {
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

// JSON 响应辅助（自动附加 CORS 安全头，origin 来自当前请求）
// ===== 浏览门禁的辅助 =====
/**
 * 需要登录才能看的路径。
 * 列表第 1 页与详情页保持免费（让人先看到东西、看到入口），翻页才收口；
 * 个人中心、投稿、后台这类「做事」的页面一律要登录；/bot 是给访客用的「让 AI 帮你找机会」页，公开可读。
  * 机器接口与静态资源不在其内。
 */
/** /browse 的第 2 页及以后（公开列表分页，匿名访问要登录；已验证搜索爬虫放行） */
function isPagedBrowse(url: URL): boolean {
  if (url.pathname !== '/browse') return false;
  const page = Number(url.searchParams.get('page') || '1');
  return Number.isFinite(page) && page > 1;
}

function needsSignIn(url: URL): boolean {
  const path = url.pathname;
  if (path === '/' || path === '/index.html') return false;
  if (path === '/bot' || path === '/bot/') return false;
  if (path === '/browse') return isPagedBrowse(url);
  if (path.startsWith('/content/')) return false;
  return path === '/submit' || path === '/submit/'
    || path === '/admin' || path === '/admin/'
    || path === '/account' || path === '/account/'
    || path === '/notifications' || path === '/notifications/'
    || path === '/exchange' || path === '/exchange/';
}

/** 未登录访问受限页：直接送去登录页，登录完按 next 回到原来那一页 */
function signInRedirect(url: URL): Response {
  const next = url.pathname + url.search;
  return new Response(null, {
    status: 302,
    headers: {
      Location: '/login?next=' + encodeURIComponent(next),
      'Cache-Control': 'no-store',
      Vary: 'Cookie'
    }
  });
}

function json(data: any, status = 200, request?: Request): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(request ? new URL(request.url).origin : undefined), 'Cache-Control': 'no-store' }
  });
}

