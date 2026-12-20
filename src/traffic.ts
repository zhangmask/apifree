const allowed = new Set(['utm_source','utm_medium','utm_campaign','kind','q','sub','scope','audience','card','online','state','sort','page','tag','within','from','to','date','min','max','currency','region','lang']);

// Do not persist arbitrary query strings (redirects, credentials, email addresses).
export function metricPath(input: unknown, empty = false) {
  if (typeof input !== 'string' || !input.startsWith('/') || input.startsWith('//')) return '';
  const url = new URL(input, 'https://rhinoloot.invalid');
  if (url.origin !== 'https://rhinoloot.invalid' || url.pathname.startsWith('//')) return '';
  const params = new URLSearchParams();
  for (const [name, raw] of url.searchParams) {
    const value = raw.trim();
    if (!allowed.has(name) || !value || value.length > 64 || /@|https?:|[A-Za-z0-9_-]{26}|\d{9}|\b(?:sk|key|token)[-_]/i.test(value)) continue;
    params.append(name, value);
  }
  if (empty && params.has('q')) params.set('_empty', '1');
  return (url.pathname + (params.size ? '?' + params : '')).slice(0, 480);
}

type Count = { n: number; converted: number };
function add(map: Map<string, Count>, name: string, n: number, converted: number) {
  const count = map.get(name) ?? { n: 0, converted: 0 };
  count.n += n;
  count.converted += converted;
  map.set(name, count);
}
function top(map: Map<string, Count>) {
  return [...map].map(([name, values]) => ({ name, ...values })).sort((a,b) => b.n - a.n).slice(0, 15);
}

export async function growthReport(db: D1Database, days: number) {
  const since = "datetime('now','+8 hours','start of day','-' || ?1 || ' days','-8 hours')";
  const query = (sql: string) => db.prepare(sql).bind(days - 1);
  // First observed entry in the selected window. Match the official link to the same detail.
  const [channels, searches, reports, retention] = await db.batch<any>([
    query(`WITH pv AS (
      SELECT path, referer, visitor, ts, date(ts,'+8 hours') day,
        row_number() OVER (PARTITION BY visitor ORDER BY ts,id) seq
      FROM analytics_pv WHERE is_bot=0 AND ts >= ${since}
    ), detail AS (
      SELECT visitor, CAST(substr(path,10) AS INTEGER) item, min(ts) first_at
      FROM pv WHERE path GLOB '/content/[0-9]*' GROUP BY visitor,item
    ), exits AS (
      SELECT DISTINCT c.visitor FROM analytics_clicks c JOIN detail d
        ON d.visitor=c.visitor AND c.content_id=d.item AND c.ts>=d.first_at
      WHERE c.ts >= ${since} AND c.is_bot=0 AND c.target='official'
    ), visits AS (
      SELECT visitor, count(distinct day)>1 returning_user,
        max(path GLOB '/content/[0-9]*') saw_detail,
        max(path LIKE '/browse?%') filtered FROM pv GROUP BY visitor
    )
    SELECT p.path,p.referer,count(*) n,sum(v.saw_detail) details,sum(v.filtered) filtered,
      sum(v.returning_user) returning_uv,count(e.visitor) official
    FROM pv p JOIN visits v USING(visitor) LEFT JOIN exits e USING(visitor)
    WHERE p.seq=1 GROUP BY p.path,p.referer`),
    query(`SELECT path,count(*) n FROM analytics_pv WHERE is_bot=0 AND ts>=${since}
      AND path LIKE '/browse?%' AND (path LIKE '%?q=%' OR path LIKE '%&q=%') GROUP BY path`),
    query(`SELECT c.content_id, a.title,
        count(distinct CASE WHEN c.target='success' THEN c.visitor END) confirmed,
        count(distinct CASE WHEN c.target='invalid' THEN c.visitor END) invalid,
        count(distinct CASE WHEN c.target='official' THEN c.visitor END) official
      FROM analytics_clicks c LEFT JOIN activities a ON c.content_id=a.id
      WHERE c.ts>=${since} AND c.is_bot=0 AND c.target in ('official','success','invalid')
      GROUP BY c.content_id ORDER BY invalid DESC, official DESC, confirmed DESC LIMIT 30`),
    query(`WITH firsts AS (
      SELECT p.visitor, date(min(p.ts),'+8 hours') first_day
      FROM analytics_pv p WHERE p.is_bot=0 AND p.ts>=${since}
      AND NOT EXISTS (SELECT 1 FROM analytics_pv old WHERE old.visitor=p.visitor AND old.is_bot=0 AND old.ts<${since})
      GROUP BY p.visitor
    ), intervals(n) AS (VALUES(1),(7),(30))
    SELECT n,count(*) eligible,sum(EXISTS(SELECT 1 FROM analytics_pv r WHERE r.visitor=f.visitor AND r.is_bot=0
        AND date(r.ts,'+8 hours')=date(first_day,'+'||n||' days'))) retained
    FROM firsts f CROSS JOIN intervals WHERE date(first_day,'+'||n||' days') < date('now','+8 hours') GROUP BY n`),
  ]);
  const sources = new Map<string, Count>(), terms = new Map<string, Count>();
  const totals = { details: 0, official: 0, returning: 0, filtered: 0 };
  for (const row of channels.results) {
    const params = new URLSearchParams(row.path.split('?')[1]);
    const channel = [params.get('utm_source') || row.referer || '直接或未知', params.get('utm_medium'), params.get('utm_campaign')].filter(Boolean).join(' / ');
    add(sources, channel, row.n, row.official);
    totals.details += row.details;
    totals.official += row.official;
    totals.returning += row.returning_uv;
    totals.filtered += row.filtered;
  }
  for (const row of searches.results) {
    const params = new URLSearchParams(metricPath(row.path).split('?')[1]);
    const term = params.get('q')?.trim().toLowerCase();
    if (term) add(terms, term, row.n, row.path.includes('&_empty=1') ? row.n : 0);
  }
  return { ...totals, sources: top(sources), searches: top(terms), reports: reports.results, retention: retention.results };
}
