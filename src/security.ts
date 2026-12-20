import { logSecurity, minute, sourceId } from './security-events';
import { makePuzzle, steps } from './registration-puzzle';
import { fingerprint, getUserFromRequest, type Env } from './auth';

const windowMs = 5 * 60_000;
const day = 86_400_000;

async function count(env: Env, bucket: number, event: string, subject = '') {
  const row = await env.DB.prepare(`INSERT INTO security_counts(bucket,event,subject,hits) VALUES(?,?,?,1)
    ON CONFLICT(bucket,event,subject) DO UPDATE SET hits=hits+1 RETURNING hits`)
    .bind(bucket, event, subject).first<{ hits: number }>();
  if (!row) throw new Error('Security counter unavailable');
  return row.hits;
}

// Only cache active cooldowns. All isolates share the authoritative counters in D1.
const cooldowns = new Map<string, number>();

function crawlerDenied(gpt: boolean, until: number, now: number, path: string) {
  // Do not send another redirect to /login. POST /api/auth/login stays open.
  const login = gpt && path !== '/login';
  return Response.json(login
    ? { error: 'need_login', login: '/login', api_login: '/api/auth/login', message: 'Sign in to continue crawling.' }
    : { error: 'rate_limited', message: 'Slow down and retry later.' }, {
    status: login ? 401 : 429,
    headers: { 'Cache-Control': 'private, no-store', 'Retry-After': String(Math.ceil((until - now) / 1000)),
      'Vary': 'Cookie, User-Agent', 'X-Robots-Tag': 'noindex' }
  });
}

export async function limitCrawler(request: Request, env: Env, path: string, gpt: boolean) {
  const now = Date.now();
  const bucket = now - now % minute;
  if (gpt && await getUserFromRequest(request, env)) return null;
  // GPTBot rotates addresses. Count anonymous requests to the site together.
  // Other clients share a limit per source, even if their agent string changes.
  const subject = gpt ? 'anonymous' : await fingerprint(env, 'crawler:' + (request.headers.get('CF-Connecting-IP') || 'local'));
  const cached = cooldowns.get(subject);
  if (cached && cached > now) return crawlerDenied(gpt, cached, now, path);
  const event = gpt ? 'gpt_minute' : 'crawler_minute';
  const hard = gpt ? 60 : 90;
  // A request during the cooldown must not extend it. Check and count atomically.
  const row = await env.DB.prepare(`INSERT INTO security_counts(bucket,event,subject,hits)
    SELECT ?,?,?,1 WHERE NOT EXISTS (
      SELECT 1 FROM security_counts WHERE bucket >= ? AND bucket <= ? AND event=? AND subject=? AND hits > ?
    ) ON CONFLICT(bucket,event,subject) DO UPDATE SET hits=hits+1 RETURNING hits`)
    .bind(bucket,event,subject,bucket - 15 * minute,bucket,event,subject,hard).first<{hits:number}>();
  if (row?.hits === 1) {
    await env.DB.prepare('DELETE FROM security_counts WHERE bucket < ?').bind(bucket - day).run();
  }
  if (!row || row.hits > hard) {
    const start = row ? bucket : await env.DB.prepare(`SELECT MAX(bucket) AS start FROM security_counts
      WHERE bucket >= ? AND bucket <= ? AND event=? AND subject=? AND hits > ?`)
      .bind(bucket - 15 * minute,bucket,event,subject,hard).first<number>('start');
    if (start === null) throw new Error('Missing cooldown');
    const until = start + 16 * minute;
    if (cooldowns.size >= 1024) cooldowns.delete(cooldowns.keys().next().value!);
    if (row) await logSecurity(request,env,gpt ? 'gpt_gate' : 'crawler_ban',gpt ? 'login' : 'ban',2,row.hits,until)
      .catch(() => console.warn('Crawler event unavailable'));
    cooldowns.set(subject, until);
    return crawlerDenied(gpt, until, now, path);
  }
  if (!gpt && row.hits === 31) await logSecurity(request,env,'crawler_limit','throttle',1,row.hits,bucket+minute)
    .catch(() => console.warn('Crawler event unavailable'));
  return !gpt && row.hits > 30 ? crawlerDenied(false, bucket + minute, now, path) : null;
}

export function crossOriginWrite(request: Request) {
  if (['GET','HEAD','OPTIONS'].includes(request.method)) return false;
  const origin = request.headers.get('Origin');
  const site = request.headers.get('Sec-Fetch-Site');
  return (origin !== null && origin !== new URL(request.url).origin) ||
    (site !== null && site !== 'same-origin' && site !== 'none');
}

type CaptchaInput = { id?: string; proof?: string; position?: number };

function captchaProof(env: Env, id: string, ip: string, email: string, position: number, scope: string) {
  return fingerprint(env, JSON.stringify([scope, id, ip, email, position]));
}

async function verifyCaptcha(env: Env, input: CaptchaInput, ip: string, email: string, now: number, scope = 'register') {
  const { id, proof, position } = input;
  if (typeof id !== 'string' || !/^\d{13}\.[a-f0-9-]{36}$/.test(id) ||
      typeof proof !== 'string' || typeof position !== 'number' || !Number.isInteger(position) || position < 1 || position > steps) return false;
  const issued = Number(id.slice(0, 13));
  if (issued > now || now - issued >= windowMs) return false;
  // A wrong answer also consumes the nonce. Use one atomic write for concurrent submissions.
  if (await count(env, issued, 'captcha_used', await fingerprint(env, 'nonce:' + id)) !== 1) return false;
  return proof === await captchaProof(env, id, ip, email, position, scope);
}

async function challenge(env: Env, ip: string, email: string, now: number, invalid: boolean, scope = 'register') {
  const { position, puzzle } = makePuzzle();
  const id = now + '.' + crypto.randomUUID();
  const proof = await captchaProof(env, id, ip, email, position, scope);
  return Response.json({
    error: invalid ? 'captcha_invalid' : 'captcha_required',
    captcha: { id, proof, ...puzzle }
  }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
}

export async function hasBrowsePass(request: Request, env: Env, source: string) {
  const match = request.headers.get('Cookie')?.match(/(?:^|;\s*)rl_verified=(\d{13})\.([^;]+)(?:;|$)/);
  return !!match && Number(match[1]) > Date.now() &&
    match[2] === await fingerprint(env, 'browse:'+source+':'+match[1]);
}

export async function verifyBrowse(request: Request, env: Env) {
  const now = Date.now();
  const source = await sourceId(request,env);
  if (!source) return Response.json({ error:'Verification unavailable' },{ status:503 });
  const bucket = now - now % windowMs;
  const ip = request.headers.get('CF-Connecting-IP')!;
  if (await count(env,bucket,'browse_check',await fingerprint(env,'verify:'+ip)) > 12) {
    return Response.json({ error:'请稍后重试。Try again later.' }, {
      status:429, headers:{ 'Retry-After':String(Math.ceil((bucket + windowMs - now)/1000)) }
    });
  }
  const body = await request.json<{captcha?:CaptchaInput}>();
  if (!body?.captcha || !await verifyCaptcha(env,body.captcha,ip,source,now,'browse')) {
    return challenge(env,ip,source,now,!!body?.captcha,'browse');
  }
  const expiry = now + 10 * minute;
  const token = await fingerprint(env,'browse:'+source+':'+expiry);
  return Response.json({ success:true }, { headers:{
    'Set-Cookie':'rl_verified='+expiry+'.'+token+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600'
  } });
}

export async function limitAuth(request: Request, env: Env, action: 'login' | 'register', email: string, captcha?: CaptchaInput, refresh = false) {
  const now = Date.now();
  const bucket = now - now % windowMs;
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const address = await fingerprint(env, 'ip:' + bucket + ':' + ip);
  const attempts = await count(env, bucket, action === 'login' ? 'login' : 'register_request', address);
  if (attempts === 1) {
    await env.DB.prepare('DELETE FROM security_counts WHERE bucket < ?').bind(bucket - day).run();
  }
  if (action === 'login') {
    if (attempts <= 20 && await count(env, bucket, 'account', await fingerprint(env, 'account:' + bucket + ':' + email)) <= 10) return null;
  } else if (attempts <= 12) {
    // Limit both image generation and guesses, without charging a slot for a refresh.
    const needsImage = refresh || (attempts > 2 && !captcha);
    const used = needsImage
      ? (await env.DB.prepare("SELECT hits FROM security_counts WHERE bucket=? AND event='register' AND subject=?")
          .bind(bucket, address).first<number>('hits')) ?? 0
      : await count(env, bucket, 'register', address);
    if (needsImage) {
      if (used < 5) return challenge(env, ip, email, now, false);
    } else if (used <= 5) {
      if (!captcha || await verifyCaptcha(env, captcha, ip, email, now)) return null;
      if (used < 5) return challenge(env, ip, email, now, true);
    }
  }
  return Response.json({ error: '请求过于频繁，请稍后重试。Too many attempts. Try again later.' }, {
    status: 429, headers: { 'Retry-After': String(Math.ceil((bucket + windowMs - now) / 1000)) }
  });
}

// 异常事件只保留分时汇总，不记录账号、IP、请求体或凭据。
export function monitor(request: Request, response: Response, env: Env, ctx: ExecutionContext) {
  const path = new URL(request.url).pathname;
  const status = response.status;
  const event = crossOriginWrite(request) ? 'origin_blocked'
    : path === '/api/auth/register' && status === 403 ? 'captcha_issued'
    : status === 429 ? 'throttled'
    : path === '/api/auth/login' && status === 401 ? 'login_failed'
    : (path.startsWith('/api/admin/') || path === '/api/seed' || path === '/admin' || path === '/admin/') && [401,403].includes(status) ? 'admin_denied'
    : path.startsWith('/api/keys/') && status === 403 ? 'key_denied'
    : status >= 500 ? 'server_error' : null;
  if (path === '/api/auth/verify' && !event && (status === 403 || status === 200)) {
    ctx.waitUntil(logSecurity(request,env,'browse_check',status === 200 ? 'passed' : 'observe',1)
      .catch(() => console.warn('Security event unavailable')));
  }
  if (!event) return;
  const action = event === 'captcha_issued' ? 'verify' : event === 'throttled' ? 'throttle'
    : event === 'server_error' ? 'observe' : 'deny';
  ctx.waitUntil(logSecurity(request,env,event,action,['key_denied','origin_blocked','server_error'].includes(event) ? 2 : 1)
    .catch(() => console.warn('Security event unavailable')));
  const bucket = Math.floor(Date.now() / windowMs) * windowMs;
  ctx.waitUntil(count(env, bucket, event).then(async hits => {
    if (hits === 1) await env.DB.prepare('DELETE FROM security_counts WHERE bucket < ?').bind(bucket - day).run();
    if (hits === 10 || hits % 100 === 0) console.warn('security', { event, bucket, hits });
  }).catch(() => console.warn('Security counter write failed')));
}

export async function securitySummary(env: Env) {
  const { results } = await env.DB.prepare(`SELECT event, SUM(hits) AS total FROM security_counts
    WHERE bucket >= ? AND subject = '' GROUP BY event`).bind(Date.now() - day).all<{event:string,total:number}>();
  const triggers = await env.DB.prepare(`SELECT
    COUNT(CASE WHEN event='gpt_minute' AND hits>60 THEN 1 END) AS gpt_gate,
    COUNT(CASE WHEN event='crawler_minute' AND hits>30 THEN 1 END) AS crawler_limit,
    COUNT(CASE WHEN event='crawler_minute' AND hits>90 THEN 1 END) AS crawler_ban
    FROM security_counts WHERE bucket >= ? AND subject <> ''`).bind(Date.now() - day).first();
  return { ...Object.fromEntries(results.map(row => [row.event, row.total])), ...triggers };
}
