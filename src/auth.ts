// ===== 认证模块 =====
// 邮箱密码注册/登录，JWT token
// 密码用 PBKDF2 哈希（Cloudflare Workers 原生支持 Web Crypto API）

// JWT 签名密钥 —— 部署时务必用 wrangler secret put JWT_SECRET 设置
// 本地回退值仅用于开发，生产环境会被 env.JWT_SECRET 覆盖
const JWT_SECRET_FALLBACK = 'apifree-dev-secret-change-me';
let _jwtSecret: string | null = null;
function getJwtSecret(env?: any): string {
  if (env?.JWT_SECRET) _jwtSecret = env.JWT_SECRET;
  return _jwtSecret || JWT_SECRET_FALLBACK;
}

export interface AuthUser {
  id: number;
  email: string;
  username: string;
  is_vip: number;
  is_admin: number;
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

// ===== JWT（HS256，base64url）=====
function base64UrlEncode(data: string): string {
  return btoa(data).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(data: string): string {
  const padded = data.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  return atob(padded + pad);
}

// Uint8Array -> base64url 字符串
function bytesToB64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function signToken(user: AuthUser, env?: any): Promise<string> {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({
    id: user.id,
    email: user.email,
    username: user.username,
    is_vip: user.is_vip,
    is_admin: user.is_admin,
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

export async function verifyToken(token: string, env?: any): Promise<AuthUser | null> {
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

    return {
      id: payloadObj.id,
      email: payloadObj.email,
      username: payloadObj.username,
      is_vip: payloadObj.is_vip,
      is_admin: payloadObj.is_admin
    };
  } catch {
    return null;
  }
}

// ===== 请求辅助：从 header 提取当前用户 =====
export async function getUserFromRequest(request: Request, env: Env): Promise<AuthUser | null> {
  const auth = request.headers.get('Authorization') || request.headers.get('authorization');
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7);
  return await verifyToken(token, env);
}

export interface Env {
  DB: D1Database;
  BROWSER: any;
  AI: Ai;
  ENVIRONMENT: string;
}

// ===== CORS =====
export function corsHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-User-Id'
  };
}
