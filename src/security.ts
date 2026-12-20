import { fingerprint, type Env } from './auth';

const windowMs = 5 * 60_000;
const day = 86_400_000;

async function count(env: Env, bucket: number, event: string, subject = '') {
  const row = await env.DB.prepare(`INSERT INTO security_counts(bucket,event,subject,hits) VALUES(?,?,?,1)
    ON CONFLICT(bucket,event,subject) DO UPDATE SET hits=hits+1 RETURNING hits`)
    .bind(bucket, event, subject).first<{ hits: number }>();
  if (!row) throw new Error('Security counter unavailable');
  return row.hits;
}

export function crossOriginWrite(request: Request) {
  if (['GET','HEAD','OPTIONS'].includes(request.method)) return false;
  const origin = request.headers.get('Origin');
  const site = request.headers.get('Sec-Fetch-Site');
  return (origin !== null && origin !== new URL(request.url).origin) ||
    (site !== null && site !== 'same-origin' && site !== 'none');
}

export async function limitAuth(request: Request, env: Env, action: 'login' | 'register', email: string) {
  const now = Date.now();
  const bucket = now - now % windowMs;
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const address = await fingerprint(env, 'ip:' + bucket + ':' + ip);
  const attempts = await count(env, bucket, action, address);
  if (attempts === 1) {
    await env.DB.prepare('DELETE FROM security_counts WHERE bucket < ?').bind(bucket - day).run();
  }
  const blocked = action === 'register' ? attempts > 5 : attempts > 20 ||
    await count(env, bucket, 'account', await fingerprint(env, 'account:' + bucket + ':' + email)) > 10;
  if (!blocked) return null;
  return Response.json({ error: '请求过于频繁，请稍后重试。Too many attempts. Try again later.' }, {
    status: 429, headers: { 'Retry-After': String(Math.ceil((bucket + windowMs - now) / 1000)) }
  });
}

// 异常事件只保留分时汇总，不记录账号、IP、请求体或凭据。
export function monitor(request: Request, response: Response, env: Env, ctx: ExecutionContext) {
  const path = new URL(request.url).pathname;
  const status = response.status;
  const event = crossOriginWrite(request) ? 'origin_blocked'
    : status === 429 ? 'throttled'
    : path === '/api/auth/login' && status === 401 ? 'login_failed'
    : (path.startsWith('/api/admin/') || path === '/api/seed' || path === '/admin' || path === '/admin/') && [401,403].includes(status) ? 'admin_denied'
    : path.startsWith('/api/keys/') && status === 403 ? 'key_denied'
    : status >= 500 ? 'server_error' : null;
  if (!event) return;
  const bucket = Math.floor(Date.now() / windowMs) * windowMs;
  ctx.waitUntil(count(env, bucket, event).then(async hits => {
    if (hits === 1) await env.DB.prepare('DELETE FROM security_counts WHERE bucket < ?').bind(bucket - day).run();
    if (hits === 10 || hits % 100 === 0) console.warn('security', { event, bucket, hits });
  }).catch(() => console.warn('Security counter write failed')));
}

export async function securitySummary(env: Env) {
  const { results } = await env.DB.prepare(`SELECT event, SUM(hits) AS total FROM security_counts
    WHERE bucket >= ? AND subject = '' GROUP BY event`).bind(Date.now() - day).all<{event:string,total:number}>();
  return Object.fromEntries(results.map(row => [row.event, row.total]));
}
