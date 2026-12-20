// Daily limits are account-wide. Never use client input or store the deployment token here.
const day = 86_400_000;
export const limits = { requests:100_000, reads:5_000_000, writes:100_000, storage:5_000_000_000, site_storage:500_000_000 };
type Reading = Record<keyof typeof limits | 'site_requests' | 'site_reads' | 'site_writes' | 'observed', number>;
type Level = 0 | 70 | 85 | 95;
const snapshots = new WeakMap<D1Database, { next:number; row:Reading | null }>();

export function quotaStatus(row:Reading | null, now = Date.now()) {
  const reset = now - now % day + day;
  const current = row && row.observed >= reset - day && row.observed <= now + 60_000 ? row : null;
  const stale = !current || now - current.observed > 15 * 60_000;
  // Keep any protection already warranted today if the collector goes offline.
  const peak = current ? Math.max(...(Object.keys(limits) as (keyof typeof limits)[]).map(k => current[k] / limits[k])) : 0;
  const level: Level = peak >= .95 ? 95 : peak >= .85 ? 85 : peak >= .70 ? 70 : 0;
  return { level, stale, reset, limits, current, observed:row?.observed || null };
}

export async function quota(db:D1Database, refresh = false) {
  const now = Date.now();
  const cached = snapshots.get(db);
  if (!refresh && cached && cached.next > now) return quotaStatus(cached.row, now);
  try {
    const row = await db.prepare('SELECT * FROM quota_usage WHERE id=1').first<Reading>();
    snapshots.set(db, {row, next:now+60_000});
    return quotaStatus(row, now);
  } catch {
    if (refresh) throw new Error('Quota unavailable');
    const row = cached?.row || null;
    snapshots.set(db, {row, next:now+60_000});
    return quotaStatus(row, now);
  }
}

export function cacheLifetime(db:D1Database) {
  const level = quotaStatus(snapshots.get(db)?.row || null).level;
  return level === 95 ? 600_000 : level === 85 ? 300_000 : 60_000;
}
