import { categoryLabel, getLocale, kinds, localDay, wording, type Entry } from '../catalog';
import { english } from '../english';
import { dueThisMonth, guideGroups, publicEntries } from '../guides';
import { escapeHtml as esc, renderSitePage, scriptJson, siteHref, stateLabel } from './site';

export function directoryPage(url: URL, entries: Entry[], now: number) {
  const locale = getLocale(url);
  const en = locale === 'en';
  const t = (zh: string, eng: string) => wording(locale, zh, eng);
  const href = (path: string) => esc(siteHref(path, locale));
  const list = publicEntries(entries).sort((a,b) => b.updated - a.updated || b.row.id - a.row.id);
  const groups = guideGroups(list);
  const group = groups.find(g => '/guides/' + g.guide.slug === url.pathname);
  const items = group ? group.items : list;
  const title = group ? t(...group.guide.title) : t('AI 福利、赛事与工具目录', 'AI credits, competitions and tools directory');
  const description = group ? t(...group.guide.intro) :
    t('按主题比较可申请的机会，或按分类查找已收录的全部档案。分类内按最近更新排列。', 'Compare current opportunities by topic or explore the complete catalog by category, most recently updated first. Original titles are preserved when translations are unavailable.');
  const name = (e: Entry) => en ? english(e)?.title || e.row.title : e.row.title;
  const path = (e: Entry) => siteHref('/content/' + e.row.id, locale);
  const link = (e: Entry) => `<a href="${esc(path(e))}">${esc(name(e))}</a>`;
  const indexable = items.length > 0;
  const address = url.origin + siteHref(url.pathname, locale);
  const schema = { '@context':'https://schema.org', '@type':'CollectionPage', name:title, description, url:address,
    inLanguage:en ? 'en' : 'zh-CN', mainEntity:{ '@type':'ItemList', itemListElement:items.map((e,i) => ({
      '@type':'ListItem', position:i+1, name:name(e), url:url.origin+(en && !english(e) ? '/content/'+e.row.id : path(e))
    })) }};
  const topics = `<nav class="guide-links" aria-label="${t('专题','Guides')}">${groups.filter(g => g !== group && g.items.length).map(({guide,items}) =>
    `<a href="${href('/guides/'+guide.slug)}"><span>${esc(t(...guide.title))}</span><small>${items.length} ↗</small></a>`).join('')}</nav>`;
  const categories = kinds.map(kind => ({ kind, rows: list.filter(e => e.row.main_cat === kind) })).filter(g => g.rows.length);
  const directory = () => `${topics}
    <nav class="directory-jump" aria-label="${t('跳转到分类','Jump to category')}">${categories.map(({kind,rows}) =>
      `<a class="link" href="#${kind}">${categoryLabel(kind,locale)} · ${rows.length}</a>`).join('')}</nav>
    ${categories.map(({kind,rows}) => `<section id="${kind}"><h2>${categoryLabel(kind,locale)}</h2>
      <ul class="directory-list">${rows.map(e => `<li>${link(e)}<small>${stateLabel(e.state, locale)}</small></li>`).join('')}</ul></section>`).join('')}`;
  function comparison(e: Entry) {
    const api = e.row.main_cat === 'api';
    const eligibility = api ? [
      e.tags.includes('需授权') && t('需授权','Permission required'),
      e.audiences.includes('student') && t('学生认证','Student verification'),
      e.audiences.includes('new') && t('新用户','New users'),
      e.tags.includes('实名认证') && t('实名认证','ID verification'),
      e.needCard === null ? t('绑卡要求待核实','Card policy unknown') : e.needCard ? t('需要绑卡','Card required') : t('无需绑卡','No card required')
    ] : [
      /线上.{0,3}线下|hybrid/i.test(e.summary) ? t('线上及线下','Hybrid') : e.online ? t('线上','Online') : e.tags.includes('线下举办') ? t('线下','In person') : t('形式待核实','Format unconfirmed'),
      e.tags.includes('免费参赛') && t('免费参赛','Free entry'),
      e.tags.includes('团队参赛') && t('团队参赛','Team entry')
    ];
    return `<li><div>${link(e)}<small>${eligibility.filter(Boolean).join(' · ')}</small></div>
      <div><strong>${esc((en && english(e)?.value) || e.value || t('见官方规则','See provider terms'))}</strong>
        <small>${e.deadline ? t('截止 ','Closes ') + localDay(e.deadline) : t('未列明截止日','No listed deadline')}</small></div></li>`;
  }
  const month = items.filter(e => dueThisMonth(e,now)).length;
  const body = `<div class="wrap reading directory">
    <a class="link" href="${href(group ? '/directory' : '/browse')}">← ${group ? t('全部专题与目录','All guides and listings') : t('浏览与筛选','Browse and filter')}</a>
    <h1>${esc(title)}</h1><p>${esc(description)}</p>
    ${group ? `<aside>${esc(t(...group.guide.advice))}</aside>
      <h2>${t('当前机会','Current listings')} · ${items.length}</h2>
      ${items.length ? `<p>${t('按截止日排序 · 本月截止 '+month+' 条 · 北京时间','Sorted by deadline · '+month+' closing this month · UTC+8')}</p>
        <ul class="directory-list compare-list">${items.map(comparison).join('')}</ul>` :
        `<p>${t('暂无符合条件的项目，可查看其他专题。','No matching listings right now. Explore another guide below.')}</p>`}
      <h2>${t('更多专题','More guides')}</h2>${topics}` : directory()}
    </div>`;
  return renderSitePage({url,title,description,body,localized:true,
    head:indexable ? `<script type="application/ld+json">${scriptJson(schema)}</script>` : '<meta name="robots" content="noindex,follow">'});
}
