// ===== Cloudflare Workers 主入口 =====

import { AgentCollector } from './agent/collector';
import { FreebieActivity, UserSubmission } from './types';
import { getHomePage } from './pages/home';
import { getAdminPage } from './pages/admin';
import {
  hashPassword, verifyPassword, signToken, verifyToken,
  getUserFromRequest, AuthUser, corsHeaders
} from './auth';

// Cloudflare Workers 环境绑定
export interface Env {
  DB: D1Database;
  BROWSER: any; // Browser Rendering API
  AI: Ai;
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
      return new Response(null, { headers: corsHeaders() });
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

      // 健康检查
      if (path === '/api/health') {
        return await handleHealth(env);
      }

      // 种子数据（仅开发测试用）
      if (path === '/api/seed' && method === 'POST') {
        return await handleSeed(env);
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
      // 获取当前用户
      if (path === '/api/auth/me' && method === 'GET') {
        return await handleMe(request, env);
      }

      // 采集日志
      if (path === '/api/agent/logs') {
        return await handleGetLogs(env);
      }

      // 活动列表
      if (path === '/api/activities' && method === 'GET') {
        return await handleGetActivities(request, env);
      }

      // 用户投稿（需登录）
      if (path === '/api/activities/submit' && method === 'POST') {
        return await handleSubmitActivity(request, env);
      }

      // 点赞
      if (path.startsWith('/api/activities/') && path.endsWith('/upvote') && method === 'POST') {
        const id = path.split('/')[3];
        return await handleUpvote(request, env, id);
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

      // 手动触发采集
      if (path === '/api/agent/run' && method === 'POST') {
        return await handleRunAgent(request, env, ctx);
      }

      return new Response(
        JSON.stringify({ error: 'Not Found', path }),
        { status: 404, headers: corsHeaders() }
      );
    } catch (error) {
      console.error('Request error:', error);
      return new Response(
        JSON.stringify({ error: 'Internal Server Error', detail: String(error) }),
        { status: 500, headers: corsHeaders() }
      );
    }
  },

  // ===== 定时任务触发（Cron Trigger）=====
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log('[Cron] 定时任务触发:', new Date().toISOString());

    try {
      const collector = new AgentCollector(env.BROWSER, env.AI, env.DB);
      const results = await collector.runOfficialCollection();
      console.log('[Cron] 采集结果:', results);

      await collector.verifyPendingActivities();
      console.log('[Cron] 验证完成');
    } catch (error) {
      console.error('[Cron] 定时任务失败:', error);
    }
  }
};

// ===== API 处理函数 =====

/**
 * 健康检查 + 数据库统计
 * GET /api/health
 */
async function handleHealth(env: Env): Promise<Response> {
  try {
    const activities = await env.DB.prepare(
      `SELECT COUNT(*) as count FROM activities`
    ).first();
    const approved = await env.DB.prepare(
      `SELECT COUNT(*) as count FROM activities WHERE status = 'approved'`
    ).first();
    const logs = await env.DB.prepare(
      `SELECT COUNT(*) as count FROM agent_logs`
    ).first();

    return new Response(
      JSON.stringify({
        success: true,
        status: 'ok',
        stats: {
          total_activities: activities?.count || 0,
          approved: approved?.count || 0,
          agent_logs: logs?.count || 0
        },
        timestamp: new Date().toISOString()
      }),
      { headers: corsHeaders() }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: String(error) }),
      { status: 500, headers: corsHeaders() }
    );
  }
}

/**
 * 插入测试种子数据（验证前端联调用）
 * POST /api/seed
 */
async function handleSeed(env: Env): Promise<Response> {
  const seeds = [
    {
      source: 'official', source_url: 'https://developers.cloudflare.com/workers/',
      platform: 'Cloudflare', category: 'infra',
      title: 'Cloudflare Workers 免费额度',
      description: '每天 10 万次免费请求，含 D1 数据库 500MB、KV 1GB、R2 10GB 存储',
      benefit_type: 'free_tier', benefit_amount: '10万请求/天',
      is_time_limited: 0, confidence: 0.95,
      ai_summary: 'Cloudflare 全家桶长期免费，Workers+D1+KV+R2，薅羊毛首选'
    },
    {
      source: 'official', source_url: 'https://openai.com/api/',
      platform: 'OpenAI', category: 'llm',
      title: 'OpenAI 新用户 $5 体验额度',
      description: '新注册用户可获得 $5 API 体验额度，有效期 3 个月，可调用 GPT-4o 等模型',
      benefit_type: 'credit', benefit_amount: '$5',
      is_time_limited: 1, confidence: 0.85,
      ai_summary: 'OpenAI 新用户限时 $5 额度，3 个月有效，可体验 GPT-4o'
    },
    {
      source: 'ugc', source_url: 'https://open.bigmodel.cn/',
      platform: '智谱AI', category: 'llm',
      title: '智谱AI 新用户送 2000 万 Token',
      description: '注册即送 2000 万 GLM-4 Token，可用于大模型 API 调用，长期有效',
      benefit_type: 'token', benefit_amount: '2000万 Token',
      is_time_limited: 0, confidence: 0.9,
      ai_summary: '智谱AI 注册即送 2000 万 Token，国产大模型白嫖首选'
    },
    {
      source: 'official', source_url: 'https://www.mapbox.com/pricing',
      platform: 'Mapbox', category: 'map',
      title: 'Mapbox 地图 API 免费额度',
      description: '每月 5 万次地图加载、5 万次地理编码免费，含导航、卫星图等',
      benefit_type: 'free_tier', benefit_amount: '5万次/月',
      is_time_limited: 0, confidence: 0.92,
      ai_summary: 'Mapbox 地图 API 长期免费 5 万次/月，比 Google Maps 更大方'
    },
    {
      source: 'official', source_url: 'https://supabase.com/pricing',
      platform: 'Supabase', category: 'database',
      title: 'Supabase 免费数据库套餐',
      description: '500MB PostgreSQL 数据库、1GB 存储、5万月活用户认证、实时订阅',
      benefit_type: 'free_tier', benefit_amount: '500MB DB',
      is_time_limited: 0, confidence: 0.93,
      ai_summary: 'Supabase 免费送 PostgreSQL+认证+存储，全栈后端一站式'
    },
    {
      source: 'official', source_url: 'https://www.twilio.com/docs/messaging',
      platform: 'Twilio', category: 'sms',
      title: 'Twilio 短信 API 试用额度',
      description: '新用户 $15 试用额度，可发送短信验证码、语音通话等',
      benefit_type: 'trial', benefit_amount: '$15',
      is_time_limited: 1, confidence: 0.8,
      ai_summary: 'Twilio 新用户 $15 短信额度，适合做短信验证码功能'
    },
    {
      source: 'ugc', source_url: 'https://vercel.com/pricing',
      platform: 'Vercel', category: 'infra',
      title: 'Vercel 免费部署套餐',
      description: '100GB 带宽/月、Serverless 函数、自动 HTTPS、Preview 部署',
      benefit_type: 'free_tier', benefit_amount: '100GB带宽/月',
      is_time_limited: 0, confidence: 0.94,
      ai_summary: 'Vercel 免费部署前端项目，Next.js 原生支持，100GB 带宽'
    },
    {
      source: 'official', source_url: 'https://serpapi.com/pricing',
      platform: 'SerpAPI', category: 'search',
      title: 'SerpAPI 搜索 API 免费额度',
      description: '每月 100 次免费搜索 API 调用，支持 Google/Bing/百度等',
      benefit_type: 'free_tier', benefit_amount: '100次/月',
      is_time_limited: 0, confidence: 0.85,
      ai_summary: 'SerpAPI 搜索结果抓取，每月 100 次免费，做搜索功能可用'
    },
    {
      source: 'ugc', source_url: 'https://clerk.com/pricing',
      platform: 'Clerk', category: 'auth',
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
        source, source_url, platform, category,
        title, description, benefit_type, benefit_amount,
        is_time_limited, confidence, ai_summary, status,
        collected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      s.source, s.source_url, s.platform, s.category,
      s.title, s.description, s.benefit_type, s.benefit_amount,
      s.is_time_limited, s.confidence, s.ai_summary, 'approved',
      new Date().toISOString()
    ).run();
    inserted++;
  }

  return new Response(
    JSON.stringify({ success: true, message: `插入 ${inserted} 条种子数据` }),
    { headers: corsHeaders() }
  );
}

/**
 * 获取采集日志
 * GET /api/agent/logs?limit=20
 */
async function handleGetLogs(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    `SELECT * FROM agent_logs ORDER BY created_at DESC LIMIT 20`
  ).all();

  return new Response(
    JSON.stringify({ success: true, data: results }),
    { headers: corsHeaders() }
  );
}

/**
 * 获取活动列表
 * GET /api/activities?source=official&category=llm&duration=long|short&limit=20
 * duration=long  长期免费套餐
 * duration=short 短期限时活动/黑客松福利
 */
async function handleGetActivities(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const source = url.searchParams.get('source');
  const category = url.searchParams.get('category');
  const duration = url.searchParams.get('duration'); // long | short
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '20'), 100);
  const offset = parseInt(url.searchParams.get('offset') || '0');

  let query = `SELECT a.*, u.username AS submitter_name
    FROM activities a
    LEFT JOIN users u ON a.submitted_by = u.id
    WHERE a.status = 'approved'`;
  const params: any[] = [];

  if (source) {
    query += ` AND a.source = ?`;
    params.push(source);
  }
  if (category) {
    query += ` AND a.category = ?`;
    params.push(category);
  }
  if (duration === 'long') {
    query += ` AND a.is_time_limited = 0`;
  } else if (duration === 'short') {
    query += ` AND a.is_time_limited = 1`;
  }

  // 短期按时间倒序（最新优先），长期按点赞
  if (duration === 'short') {
    query += ` ORDER BY a.created_at DESC, a.upvotes DESC LIMIT ? OFFSET ?`;
  } else {
    query += ` ORDER BY a.upvotes DESC, a.created_at DESC LIMIT ? OFFSET ?`;
  }
  params.push(limit, offset);

  const { results } = await env.DB.prepare(query).bind(...params).all();

  // 短期快讯权限：未登录用户不返回标题/链接等详情，只返回锁定标记
  const user = await getUserFromRequest(request, env);
  const loggedIn = !!user;
  const data = results.map((a: any) => {
    if (a.is_time_limited == 1 && !loggedIn) {
      return {
        ...a,
        title: '登录后查看短期快讯',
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
    { headers: corsHeaders() }
  );
}

/**
 * 用户投稿活动
 * POST /api/activities/submit  需登录
 */
async function handleSubmitActivity(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '请先登录' }, 401);

  const body = await request.json();
  const platform = String(body.platform || '').trim();
  const title = String(body.title || '').trim();
  const category = String(body.category || 'other');
  const sourceUrl = String(body.source_url || '').trim();
  const description = String(body.description || '').trim();
  const benefitAmount = String(body.benefit_amount || '').trim();
  const benefitType = String(body.benefit_type || 'free_tier');
  const isTimeLimited = body.is_time_limited ? 1 : 0;

  if (!platform || !title) {
    return json({ error: '平台和标题必填' }, 400);
  }

  await env.DB.prepare(`
    INSERT INTO activities (
      source, source_url, platform, category,
      title, description, benefit_type, benefit_amount,
      is_time_limited, start_date, end_date,
      confidence, ai_summary, status, submitted_by,
      collected_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    'ugc', sourceUrl, platform, category,
    title, description, benefitType, benefitAmount,
    isTimeLimited, null, body.end_date || null,
    0.5, '', 'pending_review', user.id,
    new Date().toISOString()
  ).run();

  // 更新用户提交计数
  await env.DB.prepare(
    `UPDATE users SET submission_count = submission_count + 1 WHERE id = ?`
  ).bind(user.id).run();

  return json({ success: true, message: '投稿成功，等待官方审核' });
}

/**
 * 点赞活动
 * POST /api/activities/:id/upvote
 */
async function handleUpvote(request: Request, env: Env, activityId: string): Promise<Response> {
  const userId = request.headers.get('X-User-Id') || '0';
  const id = parseInt(activityId);

  if (userId !== '0') {
    const existing = await env.DB.prepare(
      `SELECT id FROM upvotes WHERE user_id = ? AND activity_id = ?`
    ).bind(parseInt(userId), id).first();

    if (existing) {
      return new Response(
        JSON.stringify({ error: 'Already upvoted' }),
        { status: 400, headers: corsHeaders() }
      );
    }

    await env.DB.prepare(
      `INSERT INTO upvotes (user_id, activity_id) VALUES (?, ?)`
    ).bind(parseInt(userId), id).run();
  }

  await env.DB.prepare(
    `UPDATE activities SET upvotes = upvotes + 1 WHERE id = ?`
  ).bind(id).run();

  return new Response(
    JSON.stringify({ success: true }),
    { headers: corsHeaders() }
  );
}

/**
 * 手动触发 Agent 采集
 * POST /api/agent/run
 */
async function handleRunAgent(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  // 异步执行，不阻塞响应
  ctx.waitUntil((async () => {
    try {
      const collector = new AgentCollector(env.BROWSER, env.AI, env.DB);
      await collector.runOfficialCollection();
      await collector.verifyPendingActivities();
    } catch (error) {
      console.error('[Agent Run] 失败:', error);
    }
  })());

  return new Response(
    JSON.stringify({ success: true, message: 'Agent 采集任务已启动，查看日志: /api/agent/logs' }),
    { headers: corsHeaders() }
  );
}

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
  const body = await request.json();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const username = String(body.username || '').trim();

  if (!email || !password) {
    return json({ error: '邮箱和密码必填' }, 400);
  }
  if (password.length < 6) {
    return json({ error: '密码至少 6 位' }, 400);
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
  // 第一个注册的用户设为管理员
  const userCount = await env.DB.prepare('SELECT COUNT(*) as c FROM users').first();
  const isAdmin = userCount && (userCount as any).c === 0 ? 1 : 0;

  const result = await env.DB.prepare(
    'INSERT INTO users (email, username, password_hash, is_admin) VALUES (?, ?, ?, ?)'
  ).bind(email, username, passwordHash, isAdmin).run();

  const user: AuthUser = {
    id: result.meta.last_row_id as number,
    email, username,
    is_vip: 0, is_admin: isAdmin
  };
  const token = await signToken(user, env);

  return json({ success: true, token, user });
}

/**
 * 登录 POST /api/auth/login
 * { email, password }
 */
async function handleLogin(request: Request, env: Env): Promise<Response> {
  const body = await request.json();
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
    is_vip: row.is_vip, is_admin: row.is_admin
  };
  const token = await signToken(user, env);

  return json({ success: true, token, user });
}

/**
 * 当前用户 GET /api/auth/me
 */
async function handleMe(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  return json({ success: true, user });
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
 * { activity_id, action: 'approve'|'reject', duration?: 'long'|'short', category?, ai_summary? }
 * approve + duration=long  → is_time_limited=0, status=approved
 * approve + duration=short → is_time_limited=1, status=approved
 * reject                    → status=rejected
 */
async function handleAdminReview(request: Request, env: Env): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '未登录' }, 401);
  if (!user.is_admin) return json({ error: '无权限' }, 403);

  const body = await request.json();
  const activityId = parseInt(body.activity_id);
  const action = String(body.action || '');

  if (!activityId || !['approve', 'reject'].includes(action)) {
    return json({ error: '参数错误' }, 400);
  }

  if (action === 'reject') {
    await env.DB.prepare(
      "UPDATE activities SET status = 'rejected', updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    ).bind(activityId).run();
    return json({ success: true, message: '已忽略' });
  }

  // approve
  const duration = body.duration === 'short' ? 'short' : 'long';
  const isTimeLimited = duration === 'short' ? 1 : 0;
  const category = body.category || null;
  const aiSummary = body.ai_summary || null;

  await env.DB.prepare(
    `UPDATE activities
     SET status = 'approved', is_time_limited = ?,
         category = COALESCE(?, category),
         ai_summary = COALESCE(?, ai_summary),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).bind(isTimeLimited, category, aiSummary, activityId).run();

  return json({ success: true, message: '已录用，归类：' + (duration === 'short' ? '短期快讯' : '长期福利') });
}

// JSON 响应辅助
function json(data: any, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders()
  });
}

