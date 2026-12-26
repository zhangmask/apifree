import {
  PAGE_SIZE, localDay, benefitAudiences, categoryLabel, currencies, getLocale, kinds, readFilters,
  selectEntries, subcategories, subLabel, wording, type Entry, type Filters, type Kind, type Locale
} from '../catalog';
import { dateLabel, escapeHtml as esc, renderSitePage, renderWidget, scriptJson, siteHref, stateLabel } from './site';
import type { CatalogCard, CatalogFilterProps, CatalogView, TimelineEntry } from '../ui/contracts';
import { categoryTone } from '../ui/tone';
import { previewCoverPath } from '../share-cover';
import { topics, topicFor } from '../topics';

export function filterIssue(filters: Filters) {
  if ((filters.min !== null || filters.max !== null || filters.sort === 'amount') && !filters.currency) return 'currency';
  if (filters.min !== null && filters.max !== null && filters.min > filters.max) return 'amount_range';
  if (filters.from && filters.to && filters.from > filters.to) return 'date_range';
  return null;
}

const kindLink = (kind: Kind | undefined, locale: Locale) => siteHref(kind ? `/browse?kind=${kind}` : '/browse', locale);

function withFilters(url: URL, path: string, changes: Record<string, string | null> = {}) {
  const params = new URLSearchParams(url.searchParams);
  params.delete('page');
  for (const [key, value] of Object.entries(changes)) if (value) params.set(key, value); else params.delete(key);
  const query = params.toString();
  return path + (query ? '?' + query : '');
}

/** 主视觉三项统计：只数真实在申的条目，不含已结束。 */
function heroStats(entries: Entry[], now: number) {
  const open = entries.filter(entry => entry.state !== 'ended');
  return {
    open: open.length,
    soon: open.filter(entry => entry.deadline !== null && entry.deadline >= now && entry.deadline <= now + 7 * 86_400_000).length,
    cash: open.filter(entry => entry.amount?.kind === 'cash_prize').length,
  };
}

const CURRENCY_SIGN: Record<string, string> = {
  CNY: '¥', USD: '$', EUR: '€', GBP: '£', INR: '₹', JPY: '¥', CAD: 'CA$', AUD: 'A$', SGD: 'S$', HKD: 'HK$',
};
/** 只用于柱高：把奖金折成人民币量级，让「钱多的更高」在视觉上成立。 */
const CURRENCY_CNY: Record<string, number> = {
  CNY: 1, USD: 7.1, INR: 0.085, EUR: 7.8, GBP: 9.1, JPY: 0.047, CAD: 5.2, AUD: 4.7, SGD: 5.3, HKD: 0.91,
};

/** 截止地平线：把在申条目按截止时间排成一条可拖动的时间轴。数据以 JSON 交给 site.ts 的 canvas 渲染。 */
function deadlineHorizon(entries: Entry[], locale: Locale, now: number) {
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const open = entries.filter(entry => entry.state !== 'ended');
  if (!open.length) return '';
  const day = 86_400_000;
  const items = open.map(entry => {
    const amount = entry.amount;
    const sign = amount ? CURRENCY_SIGN[amount.currency] ?? `${amount.currency} ` : '';
    return {
      id: entry.row.id,
      t: entry.row.title.slice(0, 80),
      p: entry.row.platform,
      k: categoryLabel(entry.row.main_cat, locale),
      d: entry.deadline === null ? null : (entry.deadline - now) / day,
      v: amount ? `${sign}${Number(amount.value).toLocaleString('en-US')}` : entry.value.slice(0, 40),
      a: amount ? amount.value * (CURRENCY_CNY[amount.currency] ?? 1) : 0,
      cash: amount?.kind === 'cash_prize',
      nc: entry.needCard === false,
      href: siteHref(`/content/${entry.row.id}`, locale),
    };
  });
  const chip = (value: string, zh: string, en: string, pressed = false) =>
    `<button class="hz-chip" type="button" data-hz="${value}" aria-pressed="${pressed}">${t(zh, en)}</button>`;
  return `<div class="hz" id="hzWrap">
    <div class="hz-top">
      <span class="hz-cap"><b>${t('时间轴', 'Timeline')}</b><i></i><span>${t('今天 → +90 天', 'Today → +90 days')}</span><i></i><span id="hzCount">${open.length} ${t('条', 'items')}</span><i></i><span>${t('拖动 · ← → 切换', 'Drag · ← → to switch')}</span></span>
      <div class="hz-filters" role="group" aria-label="${esc(t('高亮筛选', 'Highlight filter'))}">
        ${chip('all', '全部', 'All', true)}${chip('soon', '七天内截止', 'Closing in 7 days')}${chip('cash', '有现金奖', 'Cash prizes')}${chip('noCard', '免绑卡', 'No card')}${chip('long', '长期有效', 'No deadline')}
      </div>
    </div>
    <div class="hz-stage" id="hzStage">
      <canvas id="hz" role="img" aria-label="${esc(t('按截止时间排布的机会地平线', 'Opportunity horizon by deadline'))}"></canvas>
      <aside class="hz-card" id="hzCard" aria-live="polite">
        <div class="hz-card-top"><span class="hz-eta" id="hzEta"><i></i><span>—</span></span><span class="hz-kind" id="hzKind"></span></div>
        <h3 id="hzTitle"></h3>
        <div class="hz-card-meta"><span id="hzPlat"></span><b id="hzVal"></b></div>
      </aside>
    </div>
    <script type="application/json" id="hzData">${scriptJson(items)}</script>
  </div>`;
}

/** 主视觉：行星地平线。静态服务端渲染，H1 留在 HTML 里；动效由 CSS + site.ts 的增强脚本接手。 */
function hero(locale: Locale, entries: Entry[], now: number) {
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const stats = heroStats(entries, now);
  const searchLabel = t('搜索厂商、模型或赛事', 'Search providers, models or competitions');
  const soonest = entries.filter(entry => entry.state === 'open' && entry.deadline !== null && entry.deadline >= now)
    .sort((a, b) => (a.deadline ?? 0) - (b.deadline ?? 0)).slice(0, 14);
  const tapeItem = (entry: Entry) => {
    const deadline = entry.deadline as number;
    const days = Math.ceil((deadline - now) / 86_400_000);
    return `<li><time datetime="${esc(new Date(deadline).toISOString())}">${esc(dateLabel(deadline, locale, true))}</time>`
      + `<span>${esc(entry.row.title.slice(0, 40))}</span>`
      + `<em>${days <= 0 ? t('今天截止', 'Today') : t(`剩 ${days} 天`, `${days}d left`)}</em></li>`;
  };
  const tape = soonest.length ? `<div class="hero-tape">
      <span class="hero-live"><i></i>${t('实时截止', 'LIVE')}</span>
      <div class="hero-tape-track"><ul>${soonest.map(tapeItem).join('')}${soonest.map(tapeItem).join('')}</ul></div>
    </div>` : '';
  return `<section class="hero" id="top" aria-labelledby="hero-title">
    <div class="hero-cover">
      <div class="hero-sky" aria-hidden="true"><div class="hero-limb"><i class="hero-glow"></i><i class="hero-rim"></i><i class="hero-glint"></i><i class="hero-body"></i></div></div>
      <div class="hero-inner">
        <h1 class="hero-title" id="hero-title">${t('找到机会', 'Find opportunities')}<span class="grad">${t('看清条件', 'Know the terms')}</span></h1>
        <p class="hero-sub">${t('AI 额度、开发者赛事、值得一试的工具，一次收齐', 'AI credits, developer competitions and tools worth trying, in one place')}</p>
        <form class="hero-search" action="/browse" role="search">
          ${locale === 'en' ? '<input type="hidden" name="lang" value="en">' : ''}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input name="q" maxlength="100" type="search" aria-label="${esc(searchLabel)}" placeholder="${esc(searchLabel)}">
          <button class="hero-go" type="submit">${t('搜索', 'Search')}</button>
        </form>
        <div class="hero-stats">
          <span><b data-count="${stats.open}">${stats.open}</b>${t('在申', 'open')}</span><i></i>
          <span><b data-count="${stats.soon}">${stats.soon}</b>${t('七天内截止', 'close in 7 days')}</span><i></i>
          <span><b data-count="${stats.cash}">${stats.cash}</b>${t('有现金奖', 'with cash prizes')}</span>
        </div>
      </div>
    </div>
    ${deadlineHorizon(entries, locale, now)}
    ${tape}
  </section>`;
}

function latestUpdates(entries: Entry[], locale: Locale): TimelineEntry[] {
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const recent = entries.filter(entry => entry.updated > 0 && !entry.sponsor).sort((a, b) => b.updated - a.updated || b.row.id - a.row.id).slice(0, 8);
  return recent.map(entry => ({
    id: entry.row.id, title: entry.row.title, date: new Date(entry.updated).toISOString(), platform: entry.row.platform,
    kind: entry.row.main_cat, category: categoryLabel(entry.row.main_cat, locale), href: siteHref(`/content/${entry.row.id}`, locale),
    label: entry.state === 'ended' ? t('已结束', 'Ended') : entry.updated - entry.published > 60_000 ? t('条目更新', 'Updated') : t('新增收录', 'New'),
    value: entry.value.slice(0, 100), cover: entry.cover ?? previewCoverPath(entry.row),
  }));
}

/** 最近有变化：唯一的变化流入口。带封面缩略图的两列列表，不再另开一条横向时间线。 */
function updateDigest(events: TimelineEntry[], locale: Locale) {
  if (!events.length) return '';
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const row = (event: TimelineEntry) => {
    const tone = categoryTone[event.kind] ?? categoryTone.api;
    return `<li><a href="${esc(event.href)}">
      <span class="changes-thumb" style="background:${esc(tone.tile)}"><i>${esc(event.category)}</i>${event.cover ? `<img src="${esc(event.cover)}" alt="" width="112" height="72" decoding="async" referrerpolicy="no-referrer" onerror="this.hidden=true">` : ''}</span>
      <span class="changes-body">
        <span class="changes-meta"><time datetime="${esc(event.date)}">${dateLabel(Date.parse(event.date), locale, true)}</time><em>${esc(event.label)}</em></span>
        <strong>${esc(event.title)}</strong>
        <small>${esc(event.platform)} · ${esc(event.category)}</small>
      </span>
    </a></li>`;
  };
  return `<section class="changes" id="updates" aria-labelledby="changes-title">
    <div class="section-heading"><h2 id="changes-title">${t('最近有变化', 'Latest changes')}</h2>
      <a class="link" rel="nofollow" href="${esc(siteHref('/browse?sort=updated&state=all', locale))}">${t('全部更新', 'All updates')} →</a></div>
    <ul class="changes-list">${events.slice(0, 6).map(row).join('')}</ul>
  </section>`;
}

/** 截止雷达：按"多久之后截止"分组，让"还剩多少时间"一眼可见。 */
function deadlineRadar(entries: Entry[], locale: Locale, now: number) {
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const day = 86_400_000;
  const open = entries.filter(entry => entry.state === 'open' && entry.deadline !== null && entry.deadline >= now)
    .sort((a, b) => (a.deadline ?? 0) - (b.deadline ?? 0));
  const bucket = (from: number, to: number) => open.filter(entry => {
    const left = (entry.deadline as number) - now;
    return left > from * day && left <= to * day;
  });
  const groups = [
    { name: t('三天内', 'In 3 days'), hint: t('马上截止', 'Closing now'), list: bucket(-Infinity, 3) },
    { name: t('七天内', 'In 7 days'), hint: t('本周内', 'This week'), list: bucket(3, 7) },
    { name: t('十四天内', 'In 14 days'), hint: t('两周内', 'Within two weeks'), list: bucket(7, 14) },
    { name: t('三十天内', 'In 30 days'), hint: t('本月内', 'This month'), list: bucket(14, 30) },
  ].filter(group => group.list.length);
  if (!groups.length) return '';
  const row = (entry: Entry) => {
    const days = Math.ceil(((entry.deadline as number) - now) / day);
    const left = days <= 0 ? t('今天截止', 'Today') : t(`剩 ${days} 天`, `${days}d left`);
    return `<li class="radar-row"><a href="${esc(siteHref(`/content/${entry.row.id}`, locale))}">
      <span class="radar-name">${esc(entry.row.title)}</span>
      <span class="radar-meta">${esc(entry.row.platform)} · ${esc(dateLabel(entry.deadline, locale, true))}</span>
      <span class="radar-left${days <= 3 ? ' urgent' : days <= 7 ? ' soon' : ''}">${esc(left)}</span>
    </a></li>`;
  };
  return `<section class="radar" id="deadlines" aria-labelledby="radar-title">
    <div class="section-heading"><h2 id="radar-title">${t('截止雷达', 'Deadline radar')}</h2>
      <a class="link" rel="nofollow" href="${esc(siteHref('/browse?within=30&state=open&sort=deadline', locale))}">${t('按截止时间浏览', 'Browse by deadline')} →</a></div>
    <div class="radar-groups">${groups.map(group => `<div class="radar-group">
      <h3><b>${esc(group.name)}</b><small>${esc(group.hint)} · ${group.list.length}</small></h3>
      <ul>${group.list.slice(0, 6).map(row).join('')}</ul>
    </div>`).join('')}</div>
  </section>`;
}

function sponsorBlock(entries: Entry[], locale: Locale) {
  const item = entries.filter(entry => entry.sponsor && entry.state !== 'ended').sort((a, b) => b.published - a.published)[0];
  if (!item) return '';
  return `<aside class="sponsor-panel"><a href="${esc(siteHref(`/content/${item.row.id}`, locale))}" >
    <span><span class="badge badge-sponsor">${wording(locale, '赞助内容', 'Sponsored')}</span> <strong>${esc(item.row.title)}</strong></span><small>${esc(item.sponsor)} ↗</small>
  </a></aside>`;
}

function catalogFilters(locale: Locale, entries: Entry[], filters: Filters, showKeyword: boolean): CatalogFilterProps {
  const visibleEntries = filters.state === 'all' || filters.state === 'ended' ? entries : entries.filter(entry => entry.state !== 'ended');
  const availableAudiences = new Set(visibleEntries.flatMap(entry => entry.audiences));
  if (filters.audience) availableAudiences.add(filters.audience);
  const availableCurrencies = new Set(visibleEntries.map(entry => entry.amount?.currency));
  if (filters.currency) availableCurrencies.add(filters.currency);
  return {
    locale, values: filters, showKeyword, subcategories: filters.kind ? subcategories(filters.kind).map(([value, names]) => ({ value, label: names[locale === 'en' ? 1 : 0] })) : [],
    audiences: [...availableAudiences].sort().map(value => ({ value, label: benefitAudiences[value][locale === 'en' ? 1 : 0] })),
    currencies: currencies.filter(code => availableCurrencies.has(code)),
  };
}

function listingCard(entry: Entry, locale: Locale, now = Date.now()): CatalogCard {
  const { row } = entry;
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const deadline = dateLabel(entry.deadline, locale, true);
  const opportunity = row.main_cat === 'api' || row.main_cat === 'events';
  return {
    id: row.id, title: row.title, platform: row.platform, kind: row.main_cat, category: subLabel(row.main_cat, row.sub_cat, locale),
    summary: entry.summary.slice(0, 185) + (entry.summary.length > 185 ? '…' : ''), state: entry.state, status: stateLabel(entry.state, locale),
    value: opportunity ? entry.value.slice(0, 72) + (entry.value.length > 72 ? '…' : '') : '',
    date: deadline && opportunity ? t(`截止 ${deadline}`, `Closes ${deadline}`) : dateLabel(entry.published, locale, true),
    daysLeft: opportunity && entry.deadline !== null && entry.deadline >= now ? Math.ceil((entry.deadline - now) / 86_400_000) : null,
    href: siteHref(`/content/${row.id}`, locale), cover: entry.cover ?? previewCoverPath(row),
    tags: [entry.knownNonCash ? t('非现金奖', 'Non-cash prize') : '',
      entry.needCard === false && row.main_cat === 'api' ? t('免绑卡', 'No card') : '',
      ...entry.audiences.filter(value => value !== 'new').map(value => benefitAudiences[value][locale === 'en' ? 1 : 0]),
      entry.sponsor ? t('赞助', 'Sponsored') : ''].filter(Boolean),
  };
}

function renderArchive(cards: CatalogCard[], locale: Locale) {
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const action = t('看详情', 'View details');
  const countdown = (days: number) => days <= 0 ? t('今天截止', 'Today') : t(`剩 ${days} 天`, `${days}d left`);
  return `<ul class="listing-grid">${cards.map(card => `<li><article class="listing-card">
    <div class="listing-top"><span class="listing-tile" style="background:${esc((categoryTone[card.kind] ?? categoryTone.api).tile)}"></span>
      <span class="listing-cat">${esc(card.category)}</span><span class="badge badge-${esc(card.state)}">${esc(card.status)}</span></div>
    <h3 class="listing-title">${esc(card.title)}</h3>
    <p class="listing-provider">${esc(card.platform)}</p>
    ${card.value ? `<p class="listing-value"><b>${esc(card.value)}</b></p>` : `<p class="listing-summary">${esc(card.summary)}</p>`}
    <div class="listing-media" style="background:${esc((categoryTone[card.kind] ?? categoryTone.api).tile)}"><span class="listing-media-fallback" aria-hidden="true"><b>${esc(card.category)}</b></span>${card.cover ? `<img class="listing-cover" src="${esc(card.cover)}" alt="" decoding="async" referrerpolicy="no-referrer" onerror="this.hidden=true">` : ''}</div>
    ${card.tags.length ? `<ul class="listing-tags">${card.tags.map(tag => `<li>${esc(tag)}</li>`).join('')}</ul>` : ''}
    <div class="listing-foot"><span class="listing-dl">${esc(card.date)}${card.daysLeft !== null ? `<em${card.daysLeft <= 3 ? ' class="urgent"' : ''}>${esc(countdown(card.daysLeft))}</em>` : ''}</span>
    <a class="listing-go" href="${esc(card.href)}" aria-label="${esc(`${action} · ${card.title}`)}">${action} ↗</a></div>
  </article></li>`).join('')}</ul>`;
}

export function catalogView(url: URL, entries: Entry[], now = Date.now()): CatalogView {
  const locale = getLocale(url);
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const landing = url.pathname !== '/browse';
  const filters = readFilters(url.searchParams);
  const selected = filterIssue(filters) ? [] : selectEntries(entries, filters, now);
  const pageSize = landing ? 6 : PAGE_SIZE;
  const pageCount = Math.max(1, Math.ceil(selected.length / pageSize));
  const page = landing ? 1 : Math.min(pageCount, filters.page);
  const description = filters.kind === 'api' ? t('免费额度、报名送 Token 的赛事，以及把免费档讲清楚的推荐工具', 'Free credits, hackathons that pay credits on sign-up, and free tools worth switching to')
    : filters.kind === 'events' ? t('查看奖金、参与资格和报名截止', 'Browse prizes, eligibility, and registration deadlines')
    : filters.kind === 'news' ? t('模型和产品发布、与开发者相关的行业变化', 'Model releases, product launches, and industry changes that matter to developers')
    : filters.kind === 'products' ? t('从实际用途出发挑选的开发者工具', 'Developer tools with a concrete use case') : '';
  const topic = topicFor(url);
  return {
    href: url.pathname + url.search, languageHref: siteHref(url.pathname + url.search, locale === 'en' ? 'zh' : 'en'),
    locale, landing, title: topic ? topic.title[locale === 'en' ? 1 : 0] : filters.kind ? categoryLabel(filters.kind, locale) : t('机会档案', 'Opportunity archive'),
    description: topic ? topic.description[locale === 'en' ? 1 : 0] : description,
    exchangeHref: filters.kind === 'api' ? siteHref('/exchange', locale) : '',
    active: filters.kind ?? 'all',
    tabs: [{ value: 'all', label: t('全部', 'All'), href: kindLink(undefined, locale) }, ...kinds.map(kind => ({
      value: kind, label: categoryLabel(kind, locale), href: kindLink(kind, locale),
    }))],
    filters: catalogFilters(locale, entries, filters, !landing),
    cards: selected.slice((page - 1) * pageSize, page * pageSize).map(entry => listingCard(entry, locale, now)), count: selected.length,
    botHref: withFilters(url, '/bot'),
    resetHref: kindLink(filters.kind, locale), page, pageCount,
    previousHref: page > 1 ? withFilters(url, '/browse', { page: String(page - 1) }) : '',
    nextHref: page < pageCount ? withFilters(url, '/browse', landing ? {} : { page: String(page + 1) }) : '',
  };
}

function catalogMarkup(view: CatalogView) {
  const t = (zh: string, en: string) => wording(view.locale, zh, en);
  const h = view.landing ? 'h2' : 'h1';
  const tabLabel = t('档案类型', 'Listing categories');
  return `<section class="browse" id="browse" aria-labelledby="browse-title">
      <div class="browse-head">
        <div><${h} id="browse-title">${esc(view.title)}</${h}>${view.description ? `<p class="muted">${esc(view.description)}</p>` : ''}</div>
        ${view.exchangeHref ? `<a class="btn" href="${esc(view.exchangeHref)}" data-track="exchange">${t('Token 交换', 'Token exchange')} ↗</a>` : ''}
      </div>
      <nav class="catalog-tabs-links" aria-label="${tabLabel}">
        ${view.tabs.map(tab => `<a href="${esc(tab.href)}"${view.active === tab.value ? ' aria-current="page"' : ''}>${esc(tab.label)}</a>`).join('')}
      </nav>
      <div class="results-line"><span>${t(`${view.count} 条档案`, `${view.count} ${view.count === 1 ? 'listing' : 'listings'}`)}</span>
        <div class="results-actions"><a class="link" rel="nofollow" href="${esc(view.botHref)}">${t('交给 Bot', 'Send to a bot')} ↗</a></div>
      </div>
      ${view.cards.length ? renderArchive(view.cards, view.locale) : `<div class="empty">
        <h3>${t('没有匹配的档案', 'No matching listings')}</h3><p>${t('试试调整筛选条件，或查看其他分类', 'Change the filters or browse another category')}</p>
        <a class="btn" href="${esc(view.resetHref)}">${t('重置筛选', 'Reset filters')}</a></div>`}
      ${view.landing && view.nextHref ? `<div class="pagination"><a class="btn" href="${esc(view.nextHref)}">${t('浏览全部档案', 'Browse all listings')} →</a></div>` : ''}
      ${!view.landing && view.pageCount > 1 ? `<nav class="pagination" aria-label="${t('分页', 'Pagination')}">
        ${view.previousHref ? `<a class="btn" href="${esc(view.previousHref)}">← ${t('上一页', 'Previous')}</a>` : ''}
        <span class="mono">${view.page} / ${view.pageCount}</span>
        ${view.nextHref ? `<a class="btn" href="${esc(view.nextHref)}">${t('下一页', 'Next')} →</a>` : ''}
      </nav>` : ''}
    </section>`;
}

export function getHomePage(url: URL, entries: Entry[], now = Date.now()) {
  const view = catalogView(url, entries, now);
  const { landing, locale } = view;
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const browse = renderWidget('catalog', view, catalogMarkup(view));
  const events = landing ? latestUpdates(entries, locale) : [];
  const today = localDay(now);
  const added = entries.filter(e => e.state !== 'ended' && localDay(e.published) === today).length;
  const body = landing ? `${hero(locale, entries, now)}
  <div class="wrap">
    ${sponsorBlock(entries, locale)}${browse}
    ${deadlineRadar(entries, locale, now)}
    ${updateDigest(events, locale)}
    <nav class="tag-list" aria-label="${t('追踪更新', 'Track updates')}">
      <a class="chip" rel="nofollow" href="${esc(siteHref('/browse?sort=newest&date=published&from=' + today, locale))}">${t('今日新增', 'New today')} · ${added}</a>
      <a class="chip" rel="nofollow" href="${esc(siteHref('/feed.xml?digest=weekly&state=all', locale))}">${t('订阅近 7 天变化 · RSS', 'Last 7 days · RSS')}</a>
      <a class="chip" href="https://github.com/zhangmask/awesome-free-ai-apis">GitHub · Awesome Free AI APIs ↗</a>
    </nav>
    <nav class="tag-list" aria-label="${t('热门专题', 'Popular topics')}">${topics.map(topic =>
      `<a class="chip" href="${esc(siteHref('/browse?' + topic.query, locale))}">${topic.title[locale === 'en' ? 1 : 0]}</a>`).join('')}</nav>
  </div>` : `<div class="wrap">${browse}</div>`;
  const topic = topicFor(url);
  const canonical = landing ? '/' : kindLink(view.filters.values.kind, 'zh');
  const title = landing ? t('免费 AI API 额度、开发者赛事与工具', 'Free AI API credits, hackathons and developer tools') : view.title;
  const description = view.description || t('洞犀 Rhinoloot：查找 AI API 福利、赛事、产品和科技资讯，核对参与条件与官方入口。', 'Rhinoloot (洞犀): compare AI API offers, hackathon prizes and developer tools. Check eligibility, deadlines and official links.');
  // 专题/筛选组合只是首页给用户的快捷入口，不产生独立收录页：noindex,follow，canonical 归到对应的分类页。
  const indexable = view.count > 0 && !topic && [...url.searchParams.keys()].every(key =>
    key === 'lang' || key.startsWith('utm_') || (!landing && key === 'kind' && view.filters.values.kind));
  const address = new URL(siteHref(canonical, locale), url.origin).href;
  const graph = [
    ...(landing ? [{
      '@type': 'Organization', '@id': url.origin + '/#organization', name: 'Rhinoloot', alternateName: ['洞犀', '洞犀 Rhinoloot'],
      url: url.origin + '/', sameAs: ['https://github.com/zhangmask/rhinoloot_skills'],
    }, {
      '@type': 'WebSite', '@id': url.origin + '/#website', name: 'Rhinoloot', alternateName: '洞犀', url: url.origin + '/',
      inLanguage: ['zh-CN', 'en'], publisher: { '@id': url.origin + '/#organization' },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: url.origin + '/browse?q={search_term_string}' },
        'query-input': 'required name=search_term_string',
      },
    }] : []),
    { '@type': 'CollectionPage', name: title, description, url: address, inLanguage: locale === 'en' ? 'en' : 'zh-CN',
      mainEntity: { '@type': 'ItemList', itemListElement: view.cards.map((card, i) => ({
        '@type': 'ListItem', position: i + 1, name: card.title, url: url.origin + '/content/' + card.id,
      })) } },
  ];
  return renderSitePage({ url, title, description, body, kind: view.filters.values.kind, canonical, overHero: landing,
    head: `<meta name="catalog-count" content="${view.count}">` + (indexable ? `<script type="application/ld+json">${scriptJson({ '@context': 'https://schema.org', '@graph': graph })}</script>`
      : '<meta name="robots" content="noindex,follow">') });
}

export function codePanel(title: string, code: string, locale: Locale) {
  return renderWidget('code', { locale, title, code }, `<figure class="code-static"><figcaption>${esc(title)}</figcaption><pre>${esc(code)}</pre></figure>`);
}

export function getBotPage(url: URL) {
  const locale = getLocale(url);
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const message = t('这是洞犀的档案入口。请根据我补充的需求和链接里的筛选条件查找，并附上官方来源。\n\n如果我还没说要找什么，先问我。',
    'Here are the Rhinoloot listings. Use my request and any filters in the link to find matches, and include the official sources.\n\nIf I haven’t said what I’m looking for yet, ask me first.');
  const handoff = {
    locale, message,
    archiveHref: url.origin + siteHref(withFilters(url, '/browse'), locale),
    queryHref: url.origin + withFilters(url, '/api/catalog', { lang: null }),
    feedHref: withFilters(url, '/feed.xml'),
  };
  const title = t('让 AI 帮你找机会', 'Find opportunities with your AI');
  const description = t('把洞犀档案链接发给你常用的 AI，再告诉它你想找什么。', 'Share the Rhinoloot listings with your AI, then tell it what you want to find.');
  const body = `<div class="wrap reading bot-reading">
    <header class="detail-head"><h1 class="page-title">${t('让 AI 帮你找机会', 'Find opportunities with your AI')}</h1><p class="deck">${description}</p></header>
    <section class="detail-section" id="handoff">
      ${renderWidget('botHandoff', handoff, `<p class="bot-message">${esc(message)}</p><p><a class="link" rel="nofollow" href="${esc(handoff.archiveHref)}">${t('查看档案', 'View listings')}</a></p>`)}
    </section>
  </div>`;
  return renderSitePage({ url, title, description, body });
}

export function getExchangePage(url: URL) {
  const locale = getLocale(url);
  const t = (zh: string, en: string) => wording(locale, zh, en);
  // 页面上不再放 #list / #secMeta：session.ts 的 renderExchange() 找不到 #list 就直接返回，
  // 免得它把「正在内测中」覆盖成「需要登录」或者一个空池子。
  return renderSitePage({ url, title: t('Token 交换', 'Token exchange'), description: t('洞犀社区的 Key 互享池。', 'Rhinoloot community key exchanges.'),
    body: `<div class="wrap reading"><div class="detail-head"><h1 class="page-title">${t('Token 交换', 'Token exchange')}</h1><p class="deck">${t('查看社区共享 Key 与我的领取记录。', 'Browse shared keys and see your claim history.')}</p></div>
      <div class="detail-section"><div class="empty"><h3>${t('正在内测中', 'Closed beta')}</h3><p>${t('Key 互享池还没开放，「分享我的 Key」入口也一并关闭。在站内点过「Token 交换」的话，我们已经记下你了。', 'The key pool is not open yet, and the “Share my key” entry is closed too. If you clicked “Token exchange” on the site, we have noted it.')}</p></div></div></div>` });
}
