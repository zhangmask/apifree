// ===== 认证模块 =====
// 邮箱密码注册/登录，JWT token
// 密码用 PBKDF2 哈希（Cloudflare Workers 原生支持 Web Crypto API）

function getJwtSecret(env: Pick<Env, 'JWT_SECRET'>): string {
  if (!env.JWT_SECRET) throw new Error('JWT_SECRET 未配置');
  return env.JWT_SECRET;
}

export interface AuthUser {
  id: number;
  email: string;
  username: string;
  is_vip: number;
  is_admin: number;
  admin_level: number; // 0=用户 1=管理员 2=超级管理员
}

// ===== 密码哈希（PBKDF2-SHA256）=====
export async function hashPassword(password: string): Promise<string> {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial, 256
  );
  // 格式: pbkdf2$100000$salt_hex$hash_hex
  const saltHex = [...salt].map(b => b.toString(16).padStart(2, '0')).join('');
  const hashHex = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
  return `pbkdf2$100000$${saltHex}$${hashHex}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = parseInt(parts[1]);
  const salt = new Uint8Array(parts[2].match(/.{2}/g)!.map(h => parseInt(h, 16)));
  const expectedHash = parts[3];

  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    keyMaterial, 256
  );
  const hashHex = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex === expectedHash;
}

// ===== JWT（HS256，base64url，UTF-8 安全）=====
function base64UrlEncode(data: string): string {
  const bytes = new TextEncoder().encode(data);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(data: string): string {
  const padded = data.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  const bin = atob(padded + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// Uint8Array -> base64url 字符串
function bytesToB64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function signToken(user: AuthUser, env: Pick<Env, 'JWT_SECRET'>): Promise<string> {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({
    id: user.id,
    email: user.email,
    username: user.username,
    is_vip: user.is_vip,
    is_admin: user.is_admin,
    admin_level: user.admin_level ?? (user.is_admin ? 1 : 0),
    iat: Date.now(),
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000 // 30 天
  }));
  const data = header + '.' + payload;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(getJwtSecret(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  const sigB64 = bytesToB64Url(new Uint8Array(sigBuf));
  return data + '.' + sigB64;
}

export async function verifyToken(token: string, env: Pick<Env, 'JWT_SECRET'>): Promise<AuthUser | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, sig] = parts;
    const data = header + '.' + payload;
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw', enc.encode(getJwtSecret(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const expectedBuf = await crypto.subtle.sign('HMAC', key, enc.encode(data));
    const expectedB64 = bytesToB64Url(new Uint8Array(expectedBuf));

    if (sig !== expectedB64) return null;

    const payloadObj = JSON.parse(base64UrlDecode(payload));
    if (payloadObj.exp && Date.now() > payloadObj.exp) return null;

    const adminLevel = payloadObj.admin_level ?? (payloadObj.is_admin ? 1 : 0);
    return {
      id: payloadObj.id,
      email: payloadObj.email,
      username: payloadObj.username,
      is_vip: payloadObj.is_vip,
      is_admin: adminLevel >= 1 ? 1 : 0,
      admin_level: adminLevel
    };
  } catch {
    return null;
  }
}

// ===== 请求辅助：从 header 提取当前用户 =====
// 页面跳转（浏览器直接 GET）带不了 Authorization 头，所以登录/注册时同时种一个同源 cookie，
// 服务端才能在这些请求上认出「已登录」，全站浏览门禁才不会被自己的用户挡住。
const SESSION_COOKIE = 'rl_session';
const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

function cookieValue(request: Request, name: string): string | null {
  const raw = request.headers.get('Cookie') || '';
  const match = raw.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function sessionCookie(token: string, request: Request): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;
}

export async function getUserFromRequest(request: Request, env: Env): Promise<AuthUser | null> {
  const auth = request.headers.get('Authorization') || request.headers.get('authorization');
  const token = auth && auth.startsWith('Bearer ') ? auth.slice(7) : cookieValue(request, SESSION_COOKIE);
  if (!token) return null;
  return await verifyToken(token, env);
}

export interface Env {
  DB: D1Database;
  ENVIRONMENT: string;
  JWT_SECRET?: string;
}

// ===== CORS =====
// 允许任何 origin（Workers 限制不支持 cookie + CORS 组合），但生产建议改为固定域名
export function corsHeaders(origin?: string): Record<string, string> {
  const allowedOrigin = origin && origin !== 'null' ? origin : '*';
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    // 安全响应头
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer'
  };
}

// ===== 积分工具 =====
// credits 实时查 DB，不进 JWT（避免余额不一致）

// 查询用户积分
export async function getCredits(env: any, userId: number): Promise<number> {
  const row = await env.DB.prepare('SELECT credits FROM users WHERE id = ?').bind(userId).first() as any;
  return row?.credits ?? 0;
}

// 扣减积分（余额不足返回 false，事务性更新）
export async function deductCredits(env: any, userId: number, amount: number): Promise<boolean> {
  // UPDATE ... WHERE credits >= ? 保证原子性，避免负数
  const result = await env.DB.prepare(
    'UPDATE users SET credits = credits - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND credits >= ?'
  ).bind(amount, userId, amount).run();
  return (result.meta.changes ?? 0) > 0;
}

// 增加积分
export async function addCredits(env: any, userId: number, amount: number): Promise<void> {
  await env.DB.prepare(
    'UPDATE users SET credits = credits + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).bind(amount, userId).run();
}

// 每日签到：+10 积分，同一天只能签一次。返回 { ok, credits, gained }
export async function dailyCheckin(env: any, userId: number): Promise<{ ok: boolean; credits: number; gained: number; message: string }> {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const row = await env.DB.prepare('SELECT credits FROM users WHERE id = ?').bind(userId).first() as any;
  if (!row) return { ok: false, credits: 0, gained: 0, message: '用户不存在' };
  // 原子更新：WHERE 条件保证并发重复请求下同一天只加一次积分
  const r = await env.DB.prepare(
    "UPDATE users SET credits = credits + 10, last_checkin = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND (last_checkin IS NULL OR last_checkin < ?)"
  ).bind(today, userId, today).run();
  if ((r.meta.changes ?? 0) !== 1) {
    return { ok: false, credits: row.credits ?? 0, gained: 0, message: '今日已签到' };
  }
  return { ok: true, credits: (row.credits ?? 0) + 10, gained: 10, message: '签到成功 +10 积分' };
}
