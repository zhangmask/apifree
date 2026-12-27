import type { Env } from '../index';
import { getUserFromRequest } from '../auth';
import { EVENT_PERK_TAGS } from '../tag_pools';
import { activityTime, asText, catalogEntry, categoryLabel, getLocale, loadContentRow, relatedContent, machineEntry, safeUrl, subLabel, wording, type Entry, type Locale } from '../catalog';
import { english } from '../english';
import { guides } from '../guides';
import { codePanel } from './home';
import { dateLabel, escapeHtml as esc, renderSitePage, renderWidget, scriptJson, siteHref, stateLabel } from './site';
import type { ListingDetail } from '../ui/contracts';

function inlineMarkdown(source: string) {
  const inlineText = (text: string) => esc(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>');
  let out = '', cursor = 0;
  for (const match of source.matchAll(/`([^`]+)`|(!?)\[([^\]]*)\]\(([^)\s]+)\)/g)) {
    out += inlineText(source.slice(cursor, match.index));
    const [whole, code, image, label, destination] = match;
    if (code) out += '<code>' + esc(code) + '</code>';
    else {
      const url = safeUrl(destination, true) || (/^\/content\/\d+$/.test(destination) ? destination : null);
      out += !url ? inlineText(whole) : image ? `<img src="${esc(url)}" alt="${esc(label)}" loading="lazy">`
        : `<a href="${esc(url)}"${url.startsWith('/') ? '' : ' target="_blank" rel="noopener noreferrer"'}>${inlineText(label)}</a>`;
    }
    cursor = (match.index || 0) + whole.length;
  }
  return out + inlineText(source.slice(cursor));
}

function renderMarkdown(markdown: string) {
  const splitRow = (line: string) => line.replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
  const cell = (tag: string, value: string) => `<${tag}>${inlineMarkdown(value)}</${tag}>`;
  const lines = markdown.split(/\r?\n/);
  const blocks: string[] = [];
  const paragraph: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  let code = false;
  function flush() {
    if (paragraph.length) blocks.push('<p>' + inlineMarkdown(paragraph.splice(0).join(' ')) + '</p>');
    if (list) { blocks.push(`</${list}>`); list = null; }
  }
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index].trim();
    if (line.startsWith('```')) {
      flush(); blocks.push(code ? '</code></pre>' : '<pre><code>'); code = !code; continue;
    }
    if (code) { blocks.push(esc(lines[index])); continue; }
    if (!line) { flush(); continue; }
    if (line.includes('|') && /^[|:\s-]+$/.test(lines[index + 1] || '') && (lines[index + 1] || '').includes('-')) {
      flush();
      const header = splitRow(line).map(value => cell('th', value)).join('');
      const rows: string[] = [];
      index += 2;
      while (index < lines.length && lines[index].includes('|')) {
        rows.push('<tr>' + splitRow(lines[index].trim()).map(value => cell('td', value)).join('') + '</tr>');
        index++;
      }
      index--;
      blocks.push(`<div class="table-wrap"><table><thead><tr>${header}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`);
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.*)/);
    if (heading) { flush(); blocks.push(cell('h' + Math.max(2, heading[1].length), heading[2])); continue; }
    if (line === '---' || line === '***') { flush(); blocks.push('<hr>'); continue; }
    if (line.startsWith('>')) { flush(); blocks.push(cell('blockquote', line.slice(1).trim())); continue; }
    const item = line.match(/^([-*+]|\d+\.)\s+(.*)/);
    if (item) {
      const type = /^\d/.test(item[1]) ? 'ol' : 'ul';
      if (list !== type) { flush(); list = type; blocks.push(`<${type}>`); }
      blocks.push(cell('li', item[2])); continue;
    }
    if (list) flush();
    paragraph.push(line);
  }
  if (code) blocks.push('</code></pre>');
  flush();
  return blocks.join('\n');
}

function detailFacts(entry: Entry, locale: Locale): Pick<ListingDetail, 'facts' | 'requirements'> {
  const { row, extra } = entry;
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const when = entry.deadline === null ? '' : new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'zh-CN', {
    timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short'
  }).format(entry.deadline) + ' (UTC+08:00)';
  const displayNames = new Intl.DisplayNames([locale === 'en' ? 'en' : 'zh-CN'], { type: 'region' });
  const regions = entry.regions.map(code => code === 'GLOBAL' ? t('全球', 'Worldwide') : displayNames.of(code) || code).join(', ');
  const facts: [string, string][] = [
    [t('有效截止', 'Deadline'), when],
    [t('适用地区', 'Eligible regions'), regions],
    [t('最近核验', 'Last verified'), dateLabel(activityTime(row.verified_at), locale)],
  ];
  const requirements: [string, string][] = [[t('参与资格', 'Eligibility'), asText(extra.eligibility)]];
  if (row.main_cat === 'events') {
    requirements.push([t('主办方', 'Organizer'), asText(extra.organizer)], [t('报名时间', 'Registration'), [asText(extra.reg_start), asText(extra.reg_end)].filter(Boolean).join(' — ')],
      [t('比赛时间', 'Competition dates'), [asText(extra.event_start), asText(extra.event_end)].filter(Boolean).join(' — ')],
      [t('奖金构成', 'Prize breakdown'), asText(extra.prize_pool) || asText(extra.prize_detail)]);
    if (Array.isArray(extra.custom_periods)) for (const period of extra.custom_periods) {
      if (period && typeof period === 'object' && asText(period.name)) requirements.push([asText(period.name), [asText(period.start), asText(period.end)].filter(Boolean).join(' — ')]);
    }
  }
  if (row.main_cat === 'api') {
    facts.push([t('绑卡要求', 'Payment card'), entry.needCard === null ? t('尚未核实', 'Unverified') : entry.needCard ? t('需要', 'Required') : t('无需绑卡', 'Not required')]);
    requirements.push(
      [t('模型', 'Model'), asText(extra.model)], [t('可用 Token', 'Tokens'), asText(extra.token_amount)],
      [t('频率限制', 'Rate limit'), asText(extra.rpm) ? `${asText(extra.rpm)} RPM` : ''],
      [t('并发', 'Concurrency'), asText(extra.concurrency)], [t('额度有效期', 'Validity'), asText(row.valid_until) || asText(extra.duration_note)]);
  }
  return { facts: facts.filter(([, value]) => value), requirements: requirements.filter(([, value]) => value) };
}

/** JSON-LD 里的日期：ISO 8601，带站点统一的 +08:00 偏移，和页面上显示的日历日期一致。 */
function isoDate(value: unknown): string | undefined {
  const time = typeof value === 'number' ? value : activityTime(value);
  if (time === null || !Number.isFinite(time)) return undefined;
  return new Date(time + 8 * 3600_000).toISOString().slice(0, 19) + '+08:00';
}

interface EntityContext {
  language: string;
  origin: string; detailUrl: string; summary: string; description: string; category: string;
  source: string | null; original: string | null; cover: string | null; tags: string[];
  published?: string; updated?: string; submitter?: string;
}

/**
 * 结构化数据按条目类型给：
 * 赛事 → Event（起止时间、线上/线下、主办方、报名 Offer），
 * API 福利 / 工具 → SoftwareApplication + Offer，资讯 → NewsArticle，其余 → Article。
 * 缺的字段直接省略，不编造；null 值不会出现在 JSON-LD 里。
 */
function entityJsonLd(entry: Entry, context: EntityContext) {
  const { row, extra } = entry;
  const { origin, detailUrl, summary, category, source, cover, tags } = context;
  const official = source || detailUrl;
  const website = safeUrl(extra.website);
  const ended = entry.state === 'ended';
  const keywords = tags.length ? tags.join(', ') : undefined;
  const description = summary || context.description.slice(0, 300) || undefined;
  const id = detailUrl + '#listing';

  if (row.main_cat === 'events') {
    const venue = asText(extra.venue);
    const online = entry.online || /^线上/.test(venue);
    const offline = !online && (!!venue || tags.includes('线下举办'));
    const mixed = online && (tags.includes('线下举办') || (!!venue && !/^线上/.test(venue)));
    const startDate = isoDate(extra.event_start) || isoDate(row.start_date) || isoDate(extra.reg_start);
    let endDate = isoDate(extra.event_end) || isoDate(row.end_date) || isoDate(entry.deadline ?? undefined);
    if (startDate && endDate && Date.parse(endDate) < Date.parse(startDate)) endDate = undefined;
    const free = tags.includes('免费参赛') || /free|免费/i.test(asText(extra.fee));
    const virtual = { '@type': 'VirtualLocation', url: official, name: venue || row.platform };
    const place = { '@type': 'Place', name: venue || row.platform, address: asText(extra.location) || undefined };
    return {
      '@type': 'Event', '@id': id,
      name: row.title, description, url: detailUrl, image: cover || undefined, keywords,
      startDate, endDate,
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/' + (mixed ? 'MixedEventAttendanceMode' : offline ? 'OfflineEventAttendanceMode' : 'OnlineEventAttendanceMode'),
      location: mixed ? [virtual, place] : offline ? place : virtual,
      organizer: { '@type': 'Organization', name: asText(extra.organizer) || row.platform, url: website || undefined },
      offers: {
        '@type': 'Offer', url: official,
        ...(free ? { price: '0', priceCurrency: 'CNY' } : {}),
        availability: ended ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
        validFrom: isoDate(extra.reg_start),
        validThrough: isoDate(extra.reg_end) || isoDate(entry.deadline ?? undefined),
      },
      isAccessibleForFree: free || undefined,
      inLanguage: context.language,
    };
  }

  if (row.main_cat === 'api' || row.main_cat === 'products') {
    const isApi = row.main_cat === 'api';
    return {
      '@type': 'SoftwareApplication', '@id': id,
      name: row.title, description, url: detailUrl, image: cover || undefined, keywords,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: isApi ? undefined : 'Web',
      offers: {
        '@type': 'Offer', name: entry.value || undefined, description: asText(extra.benefit_note) || undefined,
        url: official, price: '0', priceCurrency: 'CNY',
        availability: ended ? 'https://schema.org/Discontinued' : 'https://schema.org/InStock',
        validThrough: isoDate(entry.deadline ?? undefined),
      },
      provider: { '@type': 'Organization', name: row.platform, url: website || undefined },
      datePublished: context.published, dateModified: context.updated,
      inLanguage: context.language,
    };
  }

  if (row.main_cat === 'news') {
    return {
      '@type': 'NewsArticle', '@id': id,
      headline: row.title.slice(0, 110), description, url: detailUrl,
      mainEntityOfPage: { '@type': 'WebPage', '@id': detailUrl },
      image: cover ? [cover] : undefined,
      datePublished: context.published, dateModified: context.updated,
      articleSection: category, keywords,
      author: context.submitter ? { '@type': 'Person', name: context.submitter }
        : { '@type': 'Organization', name: '洞犀 Rhinoloot', url: origin + '/' },
      publisher: { '@type': 'Organization', name: 'Rhinoloot', alternateName: '洞犀', url: origin + '/' },
      inLanguage: context.language,
    };
  }

  return {
    '@type': 'Article', '@id': id, headline: row.title, articleSection: category, description,
    datePublished: context.published, dateModified: context.updated,
    publisher: { '@type': 'Organization', name: 'Rhinoloot', url: origin + '/' },
    keywords, image: cover || undefined,
    citation: [...new Set([official, context.original].filter(Boolean))],
    author: context.submitter ? { '@type': 'Person', name: context.submitter } : undefined,
  };
}

export function getMissingPage(url: URL) {
  const locale = getLocale(url);
  const title = wording(locale, '内容不存在或未发布', 'This listing is unavailable');
  return renderSitePage({ url, title, description: title, head: '<meta name="robots" content="noindex">', body: `<div class="wrap reading"><div class="empty"><h1>${title}</h1><a class="btn" href="${esc(siteHref('/browse', locale))}">${wording(locale, '返回档案', 'Back to the archive')}</a></div></div>` });
}

export async function getContentPage(env: Env, id: number, request: Request) {
  const url = new URL(request.url);
  const originalRow = await loadContentRow(env.DB, id);
  if (!originalRow) return null;
  const locale = getLocale(url);
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const sourceEntry = catalogEntry(originalRow);
  const translation = english(sourceEntry);
  const en = locale === 'en' && translation;
  const row = en ? { ...originalRow, title:en.title, description:en.note, content_md:null } : originalRow;
  const entry = en ? { ...sourceEntry, row, summary:en.summary, value:en.value } : sourceEntry;
  const signedIn = !!(await getUserFromRequest(request, env));
  const data = machineEntry(entry, url.origin, signedIn);
  // 机会类（API 福利 / 赛事）的官方入口对所有人开放，未登录也能直接点。
  // 登录的门槛只留在「领取步骤」与「交给 Bot 的核对指令」这类加工内容上。
  const isOpportunity = row.main_cat === 'api' || row.main_cat === 'events';
  const source = data.claim.official_url;
  const original = safeUrl(row.initial_source_url);
  const category = categoryLabel(row.main_cat, locale);
  const detailUrl = data.human_url + (en ? '?lang=en' : '');
  const summary = entry.summary.slice(0, 320);
  const description = asText(row.description);
  const tags = [...entry.tags, ...(Array.isArray(entry.extra.custom_tags) ? entry.extra.custom_tags.map(asText).filter(Boolean) : [])];
  const cover = entry.cover ? new URL(entry.cover, url.origin).href : null;
  const officialLabel = entry.state === 'ended' ? t('查看官方说明', 'View official information')
    : row.main_cat === 'events' ? t('查看官方报名', 'Official registration')
    : row.main_cat === 'api' ? t('查看官方领取入口', 'Official claim page') : t('查看官方来源', 'Official source');
  const detail: ListingDetail = {
    id, kind: row.main_cat, locale, title: row.title, summary, platform: row.platform, state: entry.state, status: stateLabel(entry.state, locale),
    value: entry.value, sponsor: entry.sponsor, published: data.published_at ? { iso: data.published_at, text: dateLabel(entry.published, locale) } : null,
    submitter: row.submitter_name || '', path: [{ value: 'archive', label: t('档案', 'Archive'), href: siteHref('/browse', locale) },
      { value: row.main_cat, label: category, href: siteHref(`/browse?kind=${row.main_cat}`, locale) }],
    subcategory: subLabel(row.main_cat, row.sub_cat, locale), ...detailFacts(entry, locale),
    claim: { officialUrl: source, originalUrl: original, steps: isOpportunity && !signedIn ? [] : data.claim.steps },
    usage: entry.usage, locked: isOpportunity && !signedIn, officialLabel,
    loginHref: siteHref('/login?next=' + encodeURIComponent(url.pathname + url.search), locale),
  };
  const title = entry.state === 'ended' ? t('已结束｜', 'Ended | ') + row.title : row.title;
  const snippet = [isOpportunity ? detail.status : '', summary || row.title].filter(Boolean).join(' · ');
  const entity = entityJsonLd(entry, {
    language: en ? 'en' : 'zh-CN',
    origin: url.origin, detailUrl, summary, description, category, source, original, cover, tags,
    published: data.published_at || undefined, updated: data.updated_at || undefined, submitter: row.submitter_name || ''
  });
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage', '@id': detailUrl + '#webpage', url: detailUrl, name: title,
        description: snippet, inLanguage: en ? 'en' : 'zh-CN',
        lastReviewed: /^\d{4}-\d{2}-\d{2}$/.test(row.verified_at || '') ? row.verified_at : undefined,
        breadcrumb: { '@id': detailUrl + '#breadcrumb' }, mainEntity: { '@id': detailUrl + '#listing' },
      },
      {
        '@type': 'BreadcrumbList', '@id': detailUrl + '#breadcrumb',
        itemListElement: [
          ...detail.path.map((link, i) => ({ '@type': 'ListItem', position: i + 1, name: link.label, item: new URL(link.href, url.origin).href })),
          { '@type': 'ListItem', position: detail.path.length + 1, name: row.title },
        ],
      },
      entity,
    ],
  };
  const prompt = t(`读取 ${data.json_url}\n核对适用地区、时效与领取条件。按 claim.steps 和官方页面操作。涉及绑卡、付费或新开账号时先向我确认。`,
    `Read ${data.json_url}\nCheck eligibility, dates, and requirements. Use claim.steps and the official provider page. Ask me first if payment, card details, or a new account are required.`);
  const guideLabel = entry.state === 'ended' ? t('参与说明', 'Listing guide')
    : row.main_cat === 'events' ? t('报名指南', 'Registration guide') : t('领取指南', 'Claim guide');
  const hasGuide = isOpportunity || data.claim.steps.length > 0 || ((row.main_cat === 'api' || row.main_cat === 'events') && !!entry.usage);
  const factList = (rows: [string, string][]) => `<dl class="facts">${rows.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
  // 静态替身要和 detail.tsx 里的 lucide 图标同形，否则水合前后图标位置会跳
  const icon = (size: number, paths: string) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const ICON_CHEVRON_RIGHT = '<path d="m9 18 6-6-6-6"/>';
  const ICON_SHIELD_CHECK = '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>';
  const ICON_LIST_CHECKS = '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>';
  const ICON_CHEVRON_DOWN = '<path d="m6 9 6 6 6-6"/>';
  // 服务端渲染的这段必须和 detail.tsx 水合后的结构、圆角、材质完全一致：
  // 不一致时首屏会先画出一版「方框」（22px 实心面板 + 8px 直角按钮 + 条件被摊平进主卡），
  // 水合后再跳成「圆框」（16px 玻璃卡 + 胶囊按钮 + 条件收进手风琴），用户看到的就是一次闪烁。
  const header = `<nav class="breadcrumbs detail-breadcrumb" aria-label="${t('当前位置', 'Breadcrumb')}"><ol>${detail.path.map((link, index) => `<li>${index ? `<span aria-hidden="true">${icon(14, ICON_CHEVRON_RIGHT)}</span>` : ''}<a href="${esc(link.href)}">${esc(link.label)}</a></li>`).join('')}<li><span aria-hidden="true">${icon(14, ICON_CHEVRON_RIGHT)}</span><span aria-current="page">${esc(detail.subcategory)}</span></li></ol></nav>
    <header class="detail-hero detail-hero-static">
      <div class="detail-hero-head">
        <div class="entry-meta"><span>${esc(row.platform)}</span><span class="badge badge-${entry.state}">${esc(detail.status)}</span>
        ${detail.sponsor ? `<span class="badge badge-sponsor">${t('赞助内容', 'Sponsored')} · ${esc(detail.sponsor)}</span>` : ''}
        ${detail.published ? `<time datetime="${esc(detail.published.iso)}">${esc(detail.published.text)}</time>` : ''}
        ${detail.submitter ? `<span>${t('投稿', 'Submitted by')} ${esc(detail.submitter)}</span>` : ''}</div>
        <h1>${esc(row.title)}</h1>${summary ? `<p class="detail-summary">${esc(summary)}</p>` : ''}
      </div>
      ${entry.value || detail.facts.length ? `<div class="detail-key-facts">${entry.value ? `<strong class="metric">${esc(entry.value)}</strong>` : ''}${factList(detail.facts)}</div>` : ''}
      <div class="detail-ctas">
        ${source ? `<a data-official="1" class="btn btn-primary" target="_blank" rel="noopener noreferrer" href="${esc(source)}">${officialLabel} ↗</a>` : `<span class="muted">${t('暂未收录官方入口', 'No official link yet')}</span>`}
        ${hasGuide ? `<button class="btn" type="button">${guideLabel}</button>` : ''}
        ${isOpportunity && !signedIn ? `<a class="link detail-cta-login" href="${esc(detail.loginHref)}">${t('登录后可看领取步骤与 Bot 指令', 'Sign in for the steps and bot checklist')}</a>` : ''}
      </div>
    </header>
    ${detail.requirements.length || original ? `<section class="detail-rules" aria-labelledby="detail-rules-title"><h2 id="detail-rules-title">${t('参与条件与来源', 'Requirements and sources')}</h2>
      ${detail.requirements.length ? `<div class="acc-static"><div class="acc-static-head"><span class="acc-static-icon">${icon(24, ICON_SHIELD_CHECK)}</span><span class="acc-static-title">${t('资格与限制', 'Eligibility and limits')}</span><span class="acc-static-chevron">${icon(16, ICON_CHEVRON_DOWN)}</span></div><div class="acc-static-body">${factList(detail.requirements)}</div></div>` : ''}
      ${original ? `<div class="acc-static"><div class="acc-static-head"><span class="acc-static-icon">${icon(24, ICON_LIST_CHECKS)}</span><span class="acc-static-title">${t('初始线索', 'Discovery source')}</span><span class="acc-static-chevron">${icon(16, ICON_CHEVRON_DOWN)}</span></div><div class="acc-static-body"><a class="link" href="${esc(original)}" target="_blank" rel="noopener noreferrer">${t('打开原始来源', 'Open the original source')} ↗</a></div></div>` : ''}
    </section>` : ''}`;
  const bodySections = [
    entry.usage ? `<section class="detail-section"><h2>${t('怎么用', 'Usage')}</h2><p>${esc(entry.usage)}</p></section>` : '',
    asText(entry.extra.benefit_note) && !entry.usage ? `<section class="detail-section"><h2>${t('使用条件', 'Usage conditions')}</h2><p>${esc(entry.extra.benefit_note)}</p></section>` : '',
    row.content_md || description && description !== summary ? `<section class="detail-section body-md">${description && description !== summary ? `<p>${esc(description)}</p>` : ''}${renderMarkdown(row.content_md || '')}</section>` : '',
  ].join('');
  const related = await relatedContent(env.DB, row);
  const matched = guides.filter(g => g.matches(sourceEntry));
  const body = `<article class="wrap reading listing-reading" data-content-id="${id}">
    ${renderWidget('detail', detail, header)}
    ${cover ? `<figure class="detail-cover"><img src="${esc(cover)}" alt="" loading="lazy"></figure>` : ''}
    ${bodySections}
    ${en ? `<details class="detail-section"><summary>Read the original listing in Chinese</summary>
      <div class="body-md" lang="zh-CN"><p>${esc(originalRow.description || sourceEntry.summary)}</p>${renderMarkdown(originalRow.content_md || '')}</div></details>` : ''}
    ${tags.length ? `<div class="tag-list">${tags.map(tag => `<a class="chip${EVENT_PERK_TAGS.includes(tag) ? ' badge' : ''}" rel="nofollow" href="${esc(siteHref('/browse?tag=' + encodeURIComponent(tag), locale))}">${esc(tag)}</a>`).join('')}</div>` : ''}
    <section class="detail-section" aria-labelledby="bot-detail-title"><h2 id="bot-detail-title">${t('交给 Bot', 'Send to a bot')}</h2>
      ${isOpportunity ? `<div class="gate-panel" data-bot-gate><p>${t('登录后查看领取步骤与交给 Bot 的核对指令；官方入口上方可免登录直达。', 'Sign in to see the claim steps and the bot checklist; the official link above works without signing in.')}</p>
        <button class="btn btn-primary" type="button" onclick="openAuth()">${t('登录 / 注册', 'Sign in')}</button></div>
      <div data-bot-panel hidden>${codePanel(t('领取核对指令', 'Claim checklist'), prompt, locale)}</div>`
      : codePanel(t('领取核对指令', 'Claim checklist'), prompt, locale)}
    </section>
    ${isOpportunity && source && entry.state !== 'ended' ? `<section class="detail-section" data-report>
      <h2>${t('这条信息还有效吗？', 'Does this offer still work?')}</h2>
      <div class="tag-list"><button type="button" class="btn" data-result="success">${row.main_cat === 'api' ? t('领取成功', 'Claimed') : t('报名成功', 'Registered')}</button>
      <button type="button" class="btn" data-result="invalid">${t('已失效或条件有变', 'Expired or terms changed')}</button></div>
      <p class="muted" role="status"></p></section>` : ''}
    ${matched.length ? `<section class="detail-section"><h2>${t('比较同类机会','Compare similar listings')}</h2>
      <ul>${matched.map(g => `<li><a class="link" href="${esc(siteHref('/guides/'+g.slug,locale))}">${esc(t(...g.title))}</a></li>`).join('')}</ul></section>` : ''}
    ${related.length ? `<section class="detail-section"><h2>${t('相关档案', 'Related listings')}</h2>
      <ul>${related.map(item => `<li><a class="link" href="${esc(siteHref('/content/' + item.id, locale))}">${esc(item.title)}</a></li>`).join('')}</ul></section>` : ''}
    <div class="admin-detail-tools" id="detail-admin" hidden></div>
  </article>`;
  return renderSitePage({ url, title, description: snippet, canonical: '/content/' + id, localized: !!translation, kind: row.main_cat, body,
    head: `<meta name="robots" content="max-image-preview:large">
    ${cover ? `<meta property="og:image" content="${esc(cover)}">` : ''}
    <link rel="alternate" type="application/json" href="/api/content/${id}"><meta name="ai-json" content="/api/content/${id}">
    <script type="application/ld+json">${scriptJson(jsonLd)}</script>`,
    after: `<script>${detailScript}</script>` });
}

const detailScript = String.raw`
  const landingId = document.querySelector('[data-content-id]').dataset.contentId;
  function applyDetailAccount() {
    const tools = document.getElementById('detail-admin');
    tools.hidden = !currentUser?.is_admin;
    if (!tools.hidden && !tools.childElementCount) {
      addLink(tools, siteText('管理后台', 'Admin'), '/admin', 'btn');
      const remove = addText(tools, 'button', siteText('删除本文', 'Delete listing'), 'btn');
      remove.type = 'button';
      remove.onclick = async () => {
        if (!confirm(siteText('确认永久删除这条档案？', 'Permanently delete this listing?'))) return;
        try {
          const result = await fetch('/api/admin/delete', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ activity_id: Number(landingId) }) }).then(response => response.json());
          if (result.success) location.href = '/browse' + localeQuery;
          else toast(result.error || siteText('删除失败', 'Could not delete the listing'));
        } catch { toast(siteText('网络错误', 'Network error')); }
      };
    }
  }
  window.addEventListener('rhinoloot:session', applyDetailAccount);
  applyDetailAccount();
  function applyBotGate() {
    const gate = document.querySelector('[data-bot-gate]');
    const panel = document.querySelector('[data-bot-panel]');
    const signed = !!currentUser;
    if (gate && panel) { gate.hidden = signed; panel.hidden = !signed; }
  }
  window.addEventListener('rhinoloot:session', applyBotGate);
  applyBotGate();
`;
