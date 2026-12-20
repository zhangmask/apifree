import { cacheLifetime } from './quota';
export const CATALOG = {
  api: { label: ['API 福利', 'API benefits'], sub: { long: ['长期福利', 'Ongoing'], short: ['限时福利', 'Limited-time'] } },
  events: { label: ['赛事', 'Competitions'], sub: { hackathon: ['黑客松', 'Hackathons'], contest: ['创赛', 'Startup contests'], algorithm: ['算法赛事', 'Algorithms'], aigc: ['AIGC 赛事', 'Generative AI'], other: ['其他赛事', 'Other competitions'] } },
  products: { label: ['产品推荐', 'Tools'], sub: { featured: ['精品推荐', 'Editor’s picks'], hot: ['热门工具', 'Popular tools'] } },
  news: { label: ['科技资讯', 'Tech news'], sub: { release: ['产品与模型发布', 'Releases'], industry: ['行业动态', 'Industry'] } }
} as const;

export type Kind = keyof typeof CATALOG;
export type Locale = 'zh' | 'en';
export const kinds = Object.keys(CATALOG) as Kind[];
export const currencies = ['USD', 'CNY', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD', 'SGD', 'HKD'] as const;
type Currency = typeof currencies[number];
export const benefitAudiences = {
  student: ['学生福利', 'Student offers'], business: ['企业专享', 'Business-only offers'], new: ['新用户福利', 'New-user offers'],
} as const;
type BenefitAudience = keyof typeof benefitAudiences;
type State = 'open' | 'upcoming' | 'ended' | 'unverified' | 'published';
type Extra = Record<string, unknown>;

export const wording = (locale: Locale, zh: string, en: string) => locale === 'en' ? en : zh;
export const getLocale = (url: URL): Locale => url.searchParams.get('lang') === 'en' ? 'en' : 'zh';
export const categoryLabel = (kind: Kind, locale: Locale) => CATALOG[kind]?.label[locale === 'en' ? 1 : 0] || wording(locale, '收录档案', 'Listing');
export function subcategories(kind: Kind): [string, readonly [string, string]][] {
  return Object.entries(CATALOG[kind]?.sub || {});
}
export function subLabel(kind: Kind, sub: string, locale: Locale) {
  return subcategories(kind).find(([key]) => key === sub)?.[1][locale === 'en' ? 1 : 0] || categoryLabel(kind, locale);
}

export interface CatalogRow {
  id: number;
  title: string;
  platform: string;
  main_cat: Kind;
  sub_cat: string;
  source: string;
  source_url: string | null;
  description: string;
  ai_summary: string | null;
  cover_image: string | null;
  tags: string | null;
  benefit_type: string;
  benefit_amount: string | null;
  is_time_limited: number;
  is_llm_api: number;
  start_date: string | null;
  end_date: string | null;
  deadline: string | null;
  valid_until: string | null;
  quota_amount: string | null;
  need_card: number | null;
  tier_code: string | null;
  source_tier: string | null;
  channel_type: string | null;
  value_level: string | null;
  status: string;
  collected_at: string;
  created_at: string;
  updated_at: string;
  verified_at: string | null;
  extra_data: string | null;
}

export interface ContentRow extends CatalogRow {
  content_md: string | null;
  initial_source_url: string | null;
  submitter_name: string | null;
}

export function loadContentRow(db: D1Database, id: number) {
  return db.prepare(`SELECT a.*, u.username AS submitter_name FROM activities a
    LEFT JOIN users u ON a.submitted_by = u.id WHERE a.id = ? AND a.status IN ('approved','expired')`)
    .bind(id).first<ContentRow>();
}

export function asText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

export function readExtra(value: string | null): Extra {
  try {
    const extra = JSON.parse(value || '{}');
    return extra && typeof extra === 'object' && !Array.isArray(extra) ? extra : {};
  } catch {
    return {};
  }
}

export function regionCodes(value: unknown): string[] {
  const codes = (Array.isArray(value) ? value : asText(value).split(/[,，\s]+/))
    .map(code => asText(code).toUpperCase()).filter(code => /^(?:[A-Z]{2}|GLOBAL)$/.test(code));
  return [...new Set(codes)].slice(0, 30);
}

export function instructions(value: unknown): string[] {
  const lines = Array.isArray(value) ? value : asText(value).split(/\r?\n/);
  return lines.map(line => asText(line).slice(0, 500)).filter(Boolean).slice(0, 10);
}

export function safeUrl(value: unknown, allowMedia = false): string | null {
  const text = asText(value);
  if (allowMedia && /^\/media\/[\w./%-]+$/.test(text)) return text;
  try {
    const url = new URL(text);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

// Legacy calendar dates represent China time. Explicit offsets keep their original meaning.
export function activityTime(value: unknown, endOfDay = false): number | null {
  const match = asText(value).match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(\.\d{1,3})?)?(?:\s*(Z|[+-]\d{2}:?\d{2}))?)?$/i);
  if (!match) return null;
  const [, year, month, day, hours, minutes, seconds, fraction, zone] = match;
  const date = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
  const dateOnly = Date.parse(date);
  if (!Number.isFinite(dateOnly) || new Date(dateOnly).toISOString().slice(0, 10) !== date) return null;
  const time = hours ? `${hours.padStart(2, '0')}:${minutes}:${seconds || '00'}${fraction || ''}` : endOfDay ? '23:59:59.999' : '00:00:00';
  const timestamp = Date.parse(`${date}T${time}${zone || '+08:00'}`);
  return Number.isFinite(timestamp) ? timestamp : null;
}

export const localDay = (timestamp: number) => new Date(timestamp + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);

const MONEY_CODES: Record<string, Currency> = {
  '$': 'USD', 'US$': 'USD', USD: 'USD', '美元': 'USD', '美金': 'USD',
  '¥': 'CNY', CNY: 'CNY', RMB: 'CNY', '人民币': 'CNY', '元': 'CNY',
  '€': 'EUR', EUR: 'EUR', '欧元': 'EUR', '£': 'GBP', GBP: 'GBP', '英镑': 'GBP',
  '₹': 'INR', INR: 'INR', JPY: 'JPY', '日元': 'JPY', CAD: 'CAD', 'CA$': 'CAD',
  AUD: 'AUD', 'AU$': 'AUD', SGD: 'SGD', 'S$': 'SGD', HKD: 'HKD', 'HK$': 'HKD'
};
const currencyPattern = Object.keys(MONEY_CODES).sort((a, b) => b.length - a.length)
  .map(code => code.replace(/\$/g, '\\$')).join('|');
const numberPattern = '(\\d+(?:,\\d{3})*(?:\\.\\d+)?)\\s*([千万元亿km])?';
const moneyPattern = new RegExp(`(?<![A-Z0-9])(?:(${currencyPattern})\\s*${numberPattern}(?![\\d.,])|${numberPattern}\\s*(${currencyPattern})(?![A-Z]))`, 'gi');
const multipliers: Record<string, number> = { k: 1000, '千': 1000, '万': 10000, m: 1000000, '亿': 100000000 };

export function monetaryAmount(raw: string): { currency: Currency; value: number } | null {
  const text = raw.normalize('NFKC');
  if (/\d\s*[-–—~至到]\s*[\d$¥€£₹]|折合|equivalent|\$\s*0(?=\D|$)/i.test(text)) return null;
  const [match, next] = [...text.matchAll(moneyPattern)];
  if (!match || next) return null;
  const currency = MONEY_CODES[(match[1] || match[6]).toUpperCase()];
  const number = (match[2] || match[4]).replace(/,/g, '');
  const unit = (match[3] || match[5] || '').toLowerCase();
  const value = Number(number) * (multipliers[unit] || 1);
  return currency && Number.isFinite(value) && value > 0 ? { currency, value } : null;
}

/**
 * 官方入口（source_url）对所有人开放，包括未登录访客。
 * 这些链接本来就在公开 API 与页面 data 里给机器读，藏起来只挡得住普通访客、挡不住任何人抓接口，
 * 结果是「想用的人被劝退、想抄的人照样拿到」。登录的门槛只留在加工过的领取步骤与 Bot 核对指令上。
 */
export function canSeeSource(_row: Pick<CatalogRow, 'main_cat' | 'sub_cat'>, _signedIn: boolean) {
  return true;
}

export function catalogEntry(row: CatalogRow, now = Date.now()) {
  const extra = readExtra(row.extra_data);
  const isEvent = row.main_cat === 'events';
  const isApi = row.main_cat === 'api';
  const isOpportunity = isApi || isEvent;
  const start = [isEvent ? extra.reg_start : null, row.start_date].map(value => activityTime(value)).find(value => value !== null) ?? null;
  const deadline = [row.deadline, isEvent ? extra.reg_end : null, row.valid_until, row.end_date, isEvent ? extra.event_end : null]
    .map(value => activityTime(value, true)).find(value => value !== null) ?? null;
  const published = (activityTime(row.created_at + (/^\d{4}-\d{2}-\d{2} /.test(row.created_at) ? 'Z' : '')) ?? activityTime(row.collected_at)) || 0;
  const updated = Math.max(published, activityTime(row.updated_at + (/^\d{4}-\d{2}-\d{2} /.test(row.updated_at) ? 'Z' : '')) || 0);
  const expired = row.status === 'expired' || row.tier_code === 'X' || (isOpportunity && deadline !== null && deadline < now);
  const state: State = expired ? 'ended' : !isOpportunity ? 'published' : start !== null && start > now ? 'upcoming'
    : deadline === null && (isEvent || row.is_time_limited || row.sub_cat === 'short') ? 'unverified' : 'open';
  const value = asText(row.quota_amount) || asText(row.benefit_amount) || (isEvent ? asText(extra.prize_pool) : asText(extra.token_amount));
  const prizeDetails = asText(extra.prize_pool);
  // Financial investments, noncash prizes and mixed amounts can't be compared as cash.
  const noncash = /股权|投资额度|跟投|估值|代金券|奖品价值|等值|equity|valuation|in.kind|non[- ]?cash|SAFE\b/i;
  const knownNonCash = isEvent && (/无现金|非现金|仅证书|只有证书|no cash|non[- ]?cash/i.test(value)
    || /无现金奖|不设现金奖|仅颁发证书|no cash prizes?/i.test(prizeDetails));
  const amount = isApi ? monetaryAmount(value) : isEvent && !knownNonCash && !noncash.test(`${value} ${prizeDetails}`) ? monetaryAmount(value) : null;
  const tags = asText(row.tags).split(/[,，]/).map(tag => tag.trim()).filter(Boolean);
  const eligibility = asText(extra.eligibility);
  const audiences: BenefitAudience[] = [];
  if (isApi) {
    if (tags.includes('学生认证') || tags.includes('学生限定') || /^(?:students? only|仅限(?:在校)?学生)(?:$|[。；，.;,])/i.test(eligibility)) audiences.push('student');
    if (tags.includes('企业专享') || /^(?:(?:businesses|enterprise customers|startups) only|仅限(?:初创)?企业(?:用户|客户)?)(?:$|[。；，.;,])/i.test(eligibility)) audiences.push('business');
    if (tags.includes('新用户专享')) audiences.push('new');
  }

  return {
    row, extra, state, deadline, start, published, updated, value, tags, knownNonCash, audiences,
    online: isEvent && tags.includes('线上举办'),
    amount: amount ? { ...amount, kind: isEvent ? 'cash_prize' as const : 'benefit_value' as const } : null,
    regions: regionCodes(extra.eligible_regions),
    needCard: row.need_card === 1 ? true : row.need_card === 0 || tags.includes('无需绑卡') ? false : null,
    locked: !canSeeSource(row, false),
    claimSteps: instructions(extra.claim_steps),
    usage: asText(extra.usage_note),
    sponsor: asText(extra.sponsor),
    cover: safeUrl(row.cover_image, true),
    summary: (asText(row.ai_summary) || asText(row.description)).split(/\n\s*\n/)[0].replace(/\s+/g, ' ')
  };
}

export type Entry = ReturnType<typeof catalogEntry>;

export function parseAmountBound(value: string | null) {
  return value && /^\d{1,12}(?:\.\d{1,2})?$/.test(value) ? Number(value) : null;
}

export function readFilters(params: URLSearchParams) {
  const kind = kinds.find(key => key === params.get('kind'));
  const currency = currencies.find(code => code === params.get('currency'));
  const calendarBound = (key: string) => {
    const value = params.get(key);
    return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && activityTime(value) !== null ? value : '';
  };
  const page = Number(params.get('page'));
  const state = ['open', 'upcoming', 'ended', 'unverified', 'all'].find(value => value === params.get('state')) || 'current';
  const sort = ['newest', 'deadline', 'updated', 'amount'].find(value => value === params.get('sort')) || 'recommended';
  return {
    kind, currency, state, sort,
    q: (params.get('q') || '').trim().slice(0, 100),
    sub: kind ? subcategories(kind).find(([key]) => key === params.get('sub'))?.[0] || '' : '',
    tags: [...new Set(params.getAll('tag').map(tag => tag.trim().slice(0, 30)).filter(Boolean))].slice(0, 12),
    scope: ['llm', 'other'].find(value => value === params.get('scope')) || '',
    audience: (Object.keys(benefitAudiences) as BenefitAudience[]).find(value => value === params.get('audience')),
    online: params.get('online') === '1',
    regions: regionCodes(params.getAll('region')),
    card: params.get('card') === 'no' ? 'no' : '',
    date: params.get('date') === 'published' || kind === 'news' || kind === 'products' ? 'published' : 'deadline',
    from: calendarBound('from'), to: calendarBound('to'),
    within: ['7', '30'].includes(params.get('within') || '') ? Number(params.get('within')) : null,
    min: parseAmountBound(params.get('min')), max: parseAmountBound(params.get('max')),
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 1000) : 1
  };
}

export type Filters = ReturnType<typeof readFilters>;

/** 「API 福利」是福利总集：API 自己发的额度 + 报名就送额度的黑客松 + 标了免费的推荐产品。 */
export function isBenefitEntry(entry: Pick<Entry, 'row' | 'tags'>) {
  const category = entry.row.main_cat;
  if (category === 'api') return true;
  if (category === 'events') return entry.tags.includes('报名送额度');
  if (category === 'products') return entry.tags.includes('免费');
  return false;
}

// Cache rows only. Dates and access rules must still be evaluated for each request.
type Related = Pick<CatalogRow,'id'|'title'|'sub_cat'|'platform'|'updated_at'>;
const catalogCache = new Map<string, { until: number; rows: CatalogRow[] }>();
const relatedCache = new Map<Kind, { until:number; rows:Related[] }>();
let revision = 0;
export function invalidateCatalog() {
  revision++;
  catalogCache.clear();
  relatedCache.clear();
}

// Keep only public candidate fields. Detail visibility and login state are always read fresh.
export async function relatedContent(db:D1Database, row:ContentRow) {
  const now = Date.now();
  const kind = row.main_cat;
  const warm = [catalogCache.get(kind),catalogCache.get('*')].find(item => item && item.until > now);
  const prior = relatedCache.get(kind);
  let candidates:Related[];
  if (warm) {
    candidates = warm.rows.filter(x => x.main_cat === kind && x.status === 'approved');
  } else if (prior && prior.until > now) {
    candidates = prior.rows;
  } else {
    const version = revision;
    const {results} = await db.prepare(`SELECT id,title,sub_cat,platform,updated_at FROM activities
      WHERE status='approved' AND main_cat=?`).bind(kind).all<Related>();
    candidates = results;
    if (version === revision && kinds.includes(kind)) relatedCache.set(kind,{until:now+cacheLifetime(db),rows:results});
  }
  const score = (x:Related) => (row.sub_cat && x.sub_cat === row.sub_cat ? 2 : 0) + Number(x.platform === row.platform);
  return candidates.filter(x => x.id !== row.id).sort((a,b)=>score(b)-score(a) ||
    (a.updated_at === b.updated_at ? b.id-a.id : a.updated_at < b.updated_at ? 1 : -1)).slice(0,3);
}

export async function loadEntries(db: D1Database, kind?: Kind, now = Date.now()): Promise<Entry[]> {
  // api 要跨类捞 events / products，所以它和「全部」一样读全表再在 selectEntries 里筛。
  const single = kind && kind !== 'api' ? kind : null;
  const cached = catalogCache.get(single || '*');
  const all = catalogCache.get('*');
  if (cached && cached.until > now) return cached.rows.map(row => catalogEntry(row, now));
  if (all && all.until > now && single) return all.rows.filter(row => row.main_cat === single).map(row => catalogEntry(row, now));
  const version = revision;
  const query = db.prepare(`SELECT id, title, platform, main_cat, sub_cat, source, source_url,
      description, ai_summary, cover_image, tags, benefit_type, benefit_amount, is_time_limited, is_llm_api,
      start_date, end_date, deadline, valid_until, quota_amount, need_card, tier_code, source_tier, channel_type,
      value_level, status, collected_at, created_at, updated_at, verified_at, extra_data
    FROM activities WHERE status IN ('approved', 'expired')
      AND main_cat ${single ? '= ?' : "IN ('api', 'events', 'products', 'news')"}`);
  const { results } = await (single ? query.bind(single) : query).all<CatalogRow>();
  if (version === revision) catalogCache.set(single || '*', { until: now + cacheLifetime(db), rows: results });
  return results.map(row => catalogEntry(row, now));
}

export function selectEntries(entries: Entry[], filters: Filters, now = Date.now()): Entry[] {
  const tokens = filters.q.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const from = activityTime(filters.from);
  const to = activityTime(filters.to, true);
  const within = filters.within ? now + filters.within * 86_400_000 : null;
  const amountFilter = filters.currency || filters.min !== null || filters.max !== null;
  const selected = entries.filter(entry => {
    const row = entry.row;
    if (filters.kind && (filters.kind === 'api' ? !isBenefitEntry(entry) : filters.kind !== row.main_cat) || filters.sub && filters.sub !== row.sub_cat) return false;
    if (filters.state === 'current' && entry.state === 'ended') return false;
    if (filters.state !== 'current' && filters.state !== 'all' && entry.state !== filters.state) return false;
    if (filters.tags.length && !filters.tags.some(tag => entry.tags.includes(tag))) return false;
    if (filters.scope && (row.main_cat !== 'api' || !!row.is_llm_api !== (filters.scope === 'llm'))) return false;
    if (filters.card === 'no' && (row.main_cat !== 'api' || entry.needCard !== false)) return false;
    if (filters.audience && !entry.audiences.includes(filters.audience)) return false;
    if (filters.online && !entry.online) return false;
    if (filters.regions.length && entry.regions.length && !entry.regions.includes('GLOBAL') && !filters.regions.some(region => entry.regions.includes(region))) return false;
    const date = filters.date === 'published' ? entry.published : entry.deadline;
    if (from !== null && (date === null || date < from) || to !== null && (date === null || date > to)) return false;
    if (within !== null && (entry.deadline === null || entry.deadline < now || entry.deadline > within)) return false;
    if (amountFilter) {
      const amount = entry.amount;
      if (!amount || (filters.currency && filters.currency !== amount.currency)) return false;
      if (filters.min !== null && amount.value < filters.min || filters.max !== null && amount.value > filters.max) return false;
    }
    const haystack = [row.title, row.platform, entry.summary, row.description, entry.value, entry.extra.model, ...entry.tags].join(' ').toLocaleLowerCase();
    return tokens.every(token => haystack.includes(token));
  });

  const byDeadline = (entry: Entry) => entry.deadline ?? Infinity;
  const featured = (entry: Entry) => entry.state === 'open' && entry.deadline !== null && entry.deadline <= now + 7 * 86_400_000;
  return selected.sort((a, b) => {
    const ended = Number(a.state === 'ended') - Number(b.state === 'ended');
    if (filters.sort === 'updated') return b.updated - a.updated || b.row.id - a.row.id;
    if (filters.sort === 'newest') return b.published - a.published || b.row.id - a.row.id;
    if (ended) return ended;
    if (filters.sort === 'amount' && filters.currency) return (b.amount?.value || 0) - (a.amount?.value || 0) || b.published - a.published || b.row.id - a.row.id;
    if (filters.sort === 'deadline') return byDeadline(a) - byDeadline(b) || b.published - a.published || b.row.id - a.row.id;
    if (a.knownNonCash !== b.knownNonCash) return Number(a.knownNonCash) - Number(b.knownNonCash);
    const priority = Number(featured(b)) - Number(featured(a));
    return priority || (featured(a) ? byDeadline(a) - byDeadline(b) : 0) || b.published - a.published || b.row.id - a.row.id;
  });
}

export const PAGE_SIZE = 36;

export function machineEntry(entry: Entry, base: string, signedIn = false) {
  const { row } = entry;
  const allowed = canSeeSource(row, signedIn);
  // 官方入口永远公开（未登录也照给）；只有机会类条目的「领取步骤」按登录状态决定，
  // 那是我们加工出来的增量信息，也是登录唯一还能换来的执行细节。
  const stepsGated = (row.main_cat === 'api' || row.main_cat === 'events') && !signedIn;
  return {
    id: row.id, title: row.title, platform: row.platform,
    category: { main: row.main_cat, sub: row.sub_cat },
    summary: entry.summary, status: entry.state, tags: entry.tags,
    eligible_regions: entry.regions.length ? entry.regions : null,
    need_card: entry.needCard,
    eligibility: asText(entry.extra.eligibility) || null,
    value: entry.value || null, monetary_amount: entry.amount,
    prize_type: row.main_cat === 'events' ? entry.amount ? 'cash' : entry.knownNonCash ? 'noncash' : null : null,
    deadline_at: entry.deadline === null ? null : new Date(entry.deadline).toISOString(),
    published_at: entry.published ? new Date(entry.published).toISOString() : null,
    updated_at: entry.updated ? new Date(entry.updated).toISOString() : null,
    verified_at: row.verified_at || null,
    claim: {
      available: entry.state === 'open',
      requires_rhinoloot_login: stepsGated,
      official_url: allowed ? safeUrl(row.source_url) : null,
      steps: allowed && !stepsGated ? entry.claimSteps : [],
      usage: entry.usage || null
    },
    sponsor: entry.sponsor || null,
    human_url: `${base}/content/${row.id}`,
    json_url: `${base}/api/content/${row.id}`
  };
}
