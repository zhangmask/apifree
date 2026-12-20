import { fingerprint, getUserFromRequest, type Env } from './auth';
import { logSecurity, minute, sourceId } from './security-events';
import { hasBrowsePass } from './security';

const recovery = new Set(['/login','/verify','/robots.txt','/sitemap.xml','/favicon.ico','/api/health','/api/metrics','/api/track']);
export function skipBehavior(path: string) {
  if (!path.startsWith('/api/') && /\.(?:css|js|map|png|jpe?g|gif|webp|svg|ico|avif|woff2?|ttf)$/i.test(path)) return !isProbe(path);
  return recovery.has(path) || /^\/(?:api\/auth|assets|media)\//.test(path);
}

function isProbe(path: string) {
  try { path = decodeURIComponent(path); } catch { return false; }
  return /(?:^|\/)(?:\.env(?:\.[\w.-]+)?|\.git(?:\/.*)?|wp-config\.php|phpinfo\.php|admin\/config\.(?:js|json|php))\/?$/i.test(path);
}

function limited(until: number) {
  return Response.json({ error:'rate_limited', message:'请求过于频繁，请稍后再试。Please retry later.' }, {
    status:429, headers:{ 'Cache-Control':'private, no-store', 'Retry-After':String(Math.max(1, Math.ceil((until-Date.now())/1000))) }
  });
}

function gate(request: Request, login: boolean, until: number) {
  const url = new URL(request.url);
  const target = (login ? '/login?' : '/verify?') + (url.searchParams.get('lang') === 'en' ? 'lang=en&' : '') +
    'next=' + encodeURIComponent(url.pathname + url.search);
  const headers = { 'Cache-Control':'private, no-store', Vary:'Cookie, Accept' };
  if (!url.pathname.startsWith('/api/') && request.headers.get('Accept')?.includes('text/html')) {
    return new Response(null, { status:302, headers:{ ...headers, Location:target } });
  }
  const retry = String(Math.max(1, Math.ceil((until - Date.now()) / 1000)));
  return Response.json(login ? { error:'need_login', login:target } : { error:'verification_required', verify:target },
    { status:login ? 401 : 429, headers:{ ...headers, 'Retry-After':retry } });
}

// Each distinct value contributes once to a minute. Never write a requested URL to D1.
function distinct(env: Env, source: string, bucket: number, kind: string, value: string) {
  return [
    env.DB.prepare('INSERT OR IGNORE INTO security_counts(bucket,event,subject,hits) VALUES(?,?,?,1)')
      .bind(bucket,kind+':'+value,source),
    env.DB.prepare('SELECT COUNT(*) AS total FROM security_counts WHERE subject=? AND bucket=? AND event GLOB ?')
      .bind(source,bucket,kind+':*')
  ];
}

// Avoid repeat D1 writes during a ban. Cold isolates read the expiry from D1.
const bans = new Map<string,number>();
const burstCooldown = new Map<string,number>();
// A single source can retry hundreds of times. Record the transition once in this isolate,
// while the D1 counter still measures every hit up to the hard stop across isolates.
const reported = new Map<string,number>();
function firstReport(key:string, bucket:number) {
  if (reported.get(key) === bucket) return false;
  if (reported.size >= 1024) reported.delete(reported.keys().next().value!);
  reported.set(key,bucket);
  return true;
}
function suspended(source: string, until: number) {
  if (bans.size >= 1024) bans.delete(bans.keys().next().value!);
  bans.set(source,until);
  return limited(until);
}

async function restrict(request: Request, env: Env, source: string, reason: string, peak: number) {
  const now = Date.now();
  const prior = await env.DB.prepare("SELECT MAX(until_ms) AS expiry FROM security_events WHERE source=? AND action='ban' AND until_ms>?")
    .bind(source,now-60*minute).first<number>('expiry');
  if (prior && prior > now) return limited(prior);
  const until = now + (prior ? 30 : reason === 'missing_pages' ? 2 : 10) * minute;
  await logSecurity(request, env, reason, 'ban', 3, peak, until, source);
  return suspended(source,until);
}

export async function checkBehavior(request: Request, env: Env, path: string) {
  const probe = isProbe(path);
  const source = await sourceId(request,env);
  if (!source || await getUserFromRequest(request,env)) return {};
  const now = Date.now();
  const cached = bans.get(source);
  if (cached && cached > now) return { denied:limited(cached) };
  const bucket = now - now % minute;
  const publicRead = !probe && ['GET','HEAD'].includes(request.method) && !path.startsWith('/api/admin/');
  if (publicRead && (burstCooldown.get(source) || 0) > now) return {denied:limited(bucket+minute)};
  const detail = path.match(/^\/(?:api\/)?content\/(\d+)\/?$/)?.[1];
  const token = detail && Number.isSafeInteger(Number(detail)) ? ','+Number(detail)+',' : '';
  const count = probe
    ? env.DB.prepare("INSERT INTO security_counts(bucket,event,subject,hits) VALUES(?,'probe',?,1) ON CONFLICT(bucket,event,subject) DO UPDATE SET hits=hits+1 RETURNING hits,0 AS total")
      .bind(bucket,source)
    : env.DB.prepare(`INSERT INTO browse_windows(bucket,source,hits,details,total) VALUES(?,?,1,?,?)
        ON CONFLICT(bucket,source) DO UPDATE SET hits=hits+1,
          details=CASE WHEN total<25 AND instr(details,excluded.details)=0 THEN details||excluded.details ELSE details END,
          total=total+(total<25 AND instr(details,excluded.details)=0)
        WHERE hits<=180 RETURNING hits,total`).bind(bucket,source,token,token ? 1 : 0);
  // One atomic counter also tracks up to 25 unique detail IDs. Empty tokens never add an ID.
  const [restriction, window] = await env.DB.batch<Record<string,number>>([
    env.DB.prepare("SELECT until_ms FROM security_events WHERE source=? AND action='ban' AND until_ms>? ORDER BY until_ms DESC LIMIT 1")
      .bind(source,now), count
  ]);
  const active = restriction.results[0]?.until_ms;
  if (active) return { denied:suspended(source,active) };
  const until = bucket + minute;
  const entry = window.results[0];
  if (!entry || entry.hits > 180) {
    if (!publicRead) return {source};
    if (burstCooldown.size >= 1024) burstCooldown.delete(burstCooldown.keys().next().value!);
    burstCooldown.set(source,until);
    if (entry) await logSecurity(request,env,'burst','throttle',2,entry.hits,until,source);
    return {denied:limited(until)};
  }
  const {hits,total} = entry;
  if (probe) {
    if (hits >= 3) return { denied:await restrict(request,env,source,'sensitive_probe',hits) };
    await logSecurity(request,env,'sensitive_probe','deny',2,hits,0,source);
    return { denied:Response.json({ error:'Not Found' },{status:404,headers:{'Cache-Control':'no-store'}}) };
  }
  if (detail && total > 24) {
    if (firstReport('detail:'+source,bucket)) {
      await logSecurity(request,env,'detail_sweep','login',2,total,until,source);
    }
    return { denied:gate(request,true,until) };
  }
  if (hits > 60 && publicRead) {
    if (!await hasBrowsePass(request,env,source)) {
      if (firstReport('burst:'+source,bucket)) {
        await logSecurity(request,env,'burst','verify',1,hits,until,source);
      }
      return { denied:gate(request,false,until) };
    }
  }
  return { source };
}

export async function observeBehavior(request: Request, env: Env, path: string, status: number, source: string) {
  const admin = path.startsWith('/api/admin/') && (status === 401 || status === 403);
  if (!admin && status !== 404) return;
  const kind = admin ? 'admin_sweep' : 'missing_pages';
  const now = Date.now();
  const key = (await fingerprint(env,kind+':'+path)).slice(0,22);
  const rows = await env.DB.batch<{total:number}>(distinct(env,source,now-now%minute,kind,key));
  const total = rows[1].results[0].total;
  if (total >= (admin ? 4 : 12)) await restrict(request,env,source,kind,total);
  else if (!admin && total === 6) await logSecurity(request,env,kind,'observe',1,total,0,source);
}
