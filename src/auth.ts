// ===== 认证模块 =====
// 邮箱密码注册/登录，服务端会话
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

// D1 只存会话凭据的 HMAC。复用 Pages 已配置的 JWT_SECRET，轮换后所有会话失效。
export async function fingerprint(env: Env, value: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(getJwtSecret(env)),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, enc.encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

function sessionDigest(request: Request, env: Env) {
  const match = request.headers.get('Cookie')?.match(/(?:^|;\s*)rl_session=([a-f0-9]{64})(?:;|$)/);
  return match ? fingerprint(env, 'session:' + match[1]) : null;
}

function cookie(request: Request, value: string, seconds: number) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return 'rl_session=' + value + '; Path=/; Max-Age=' + seconds + '; HttpOnly; SameSite=Lax' + secure;
}

export async function createSession(user: AuthUser, request: Request, env: Env) {
  const value = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
  const seconds = user.admin_level ? 8 * 3600 : 7 * 86400;
  const digest = await fingerprint(env, 'session:' + value);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').bind(now),
    env.DB.prepare('INSERT INTO auth_sessions(digest,user_id,admin_level,expires_at) VALUES(?,?,?,?)')
      .bind(digest, user.id, user.admin_level, now + seconds * 1000)
  ]);
  return cookie(request, value, seconds);
}

export async function endSession(request: Request, env: Env) {
  const digest = await sessionDigest(request, env);
  if (digest) await env.DB.prepare('DELETE FROM auth_sessions WHERE digest = ?').bind(digest).run();
  return cookie(request, '', 0);
}

export async function getUserFromRequest(request: Request, env: Env): Promise<AuthUser | null> {
  const digest = await sessionDigest(request, env);
  if (!digest) return null;
  // 权限变更后必须重新登录。两个管理员字段不一致时拒绝授权。
  return env.DB.prepare(`SELECT u.id,u.email,u.username,u.is_vip,u.is_admin,u.admin_level
    FROM auth_sessions s JOIN users u ON u.id = s.user_id
    WHERE s.digest = ? AND s.expires_at > ? AND s.admin_level = u.admin_level
      AND u.admin_level IN (0,1,2) AND u.is_admin = (u.admin_level > 0)`)
    .bind(digest, Date.now()).first<AuthUser>();
}

export interface Env {
  DB: D1Database;
  ENVIRONMENT: string;
  JWT_SECRET?: string;
  KEY_POOL_SECRET?: string;
}

// ===== CORS =====
export function corsHeaders(origin?: string): Record<string, string> {
  const allowedOrigin = origin && origin !== 'null' ? origin : '*';
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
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
