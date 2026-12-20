import { fingerprint, type Env } from './auth';

export const minute = 60_000;
const day = 86400000;
export type Action = 'observe' | 'deny' | 'verify' | 'login' | 'throttle' | 'ban' | 'passed';

export async function sourceId(request: Request, env: Env) {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return '';
  // A different browser sharing this address does not inherit a restriction.
  const agent = (request.headers.get('User-Agent') || '').slice(0, 256);
  return (await fingerprint(env, JSON.stringify(['security', ip, agent]))).slice(0, 22);
}

let nextCleanup = 0;
export async function logSecurity(request: Request, env: Env, reason: string, action: Action,
  risk: number, peak = 1, until = 0, source?: string) {
  const now = Date.now();
  const country = String(request.cf?.country || request.headers.get('CF-IPCountry') || '');
  const id = source || await sourceId(request, env) || 'unknown';
  await env.DB.prepare(`INSERT INTO security_events(bucket,source,reason,action,country,risk,last_seen,hits,peak,until_ms)
    VALUES (?,?,?,?,?,?,?,1,?,?)
    ON CONFLICT(bucket,source,reason,action) DO UPDATE SET last_seen=MAX(last_seen,excluded.last_seen),
    hits=hits+1, peak=MAX(peak,excluded.peak), until_ms=MAX(until_ms,excluded.until_ms)`)
    .bind(now - now % minute, id, reason, action, /^[A-Z]{2}$/.test(country) ? country : '',
      risk, now, peak, until).run();
}

export function cleanupSecurity(env: Env, ctx: ExecutionContext) {
  const now = Date.now();
  if (now < nextCleanup) return;
  nextCleanup = now + 60 * minute;
  ctx.waitUntil(env.DB.batch([
    env.DB.prepare('DELETE FROM security_events WHERE bucket < ?').bind(now - 7 * day),
    env.DB.prepare('DELETE FROM browse_windows WHERE bucket < ?').bind(now - 2 * minute),
    env.DB.prepare('DELETE FROM security_counts WHERE bucket < ?').bind(now - day)
  ]).catch(() => { nextCleanup = now + minute; console.warn('Security cleanup unavailable'); }));
}

export async function readSecurityEvents(env: Env, url: URL) {
  const now = Date.now();
  const hours = [1,24,168].includes(Number(url.searchParams.get('hours'))) ? Number(url.searchParams.get('hours')) : 24;
  const risk = Number(url.searchParams.get('risk'));
  const since = now - hours * 3600000;
  const offset = Math.max(0, Math.min(10000, Number.parseInt(url.searchParams.get('offset') || '0') || 0));
  const where = 'WHERE bucket >= ? AND last_seen >= ?' + ([1,2,3].includes(risk) ? ' AND risk=' + risk : '');
  const [summary, recent] = await env.DB.batch([
    env.DB.prepare(`SELECT COUNT(*) AS groups_total, COUNT(DISTINCT source) AS sources,
      COALESCE(SUM(CASE WHEN action IN ('deny','throttle','ban','login') THEN hits ELSE 0 END),0) AS denied,
      COALESCE(SUM(CASE WHEN action='verify' THEN hits ELSE 0 END),0) AS challenges,
      COUNT(DISTINCT CASE WHEN action='ban' AND until_ms > ? THEN source END) AS active
      FROM security_events ${where}`).bind(now, since - since % minute, since),
    env.DB.prepare(`SELECT last_seen,substr(source,1,10) AS source,country,reason,action,risk,hits,peak,until_ms
      FROM security_events ${where} ORDER BY last_seen DESC,source,reason,action LIMIT 30 OFFSET ?`).bind(since - since % minute, since, offset)
  ]);
  return { success: true, now, hours, offset, summary: summary.results[0], events: recent.results };
}
