import { bingCode } from '../indexnow';
import { categoryLabel, getLocale, kinds, wording, type Kind, type Locale } from '../catalog';
import { sessionScript } from './session';
import { siteStyles } from './theme';
import { hasServerRenderer, renderWidgetHtml } from '../ui/ssr';
import type { PublicComponents } from '../ui/contracts';

// Optional public address, supplied by the deployment through nodejs_compat.
declare const process: { env: { PUBLIC_CONTACT_EMAIL?: string } };
export const contactEmail = typeof process === 'undefined' ? '' : process.env.PUBLIC_CONTACT_EMAIL?.trim() || '';

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => entities[char]);
export const scriptJson = (value: unknown) => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, char => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);

/**
 * content 是手写的兜底 HTML：服务端渲染一旦抛错就退回它，页面不至于空着。
 * 正常情况下这里走 renderWidgetHtml，输出和客户端 React 的完全一致。
 */
export function renderWidget<K extends keyof PublicComponents>(name: K, props: PublicComponents[K], content = '') {
  let html = content;
  if (hasServerRenderer(name)) {
    try { html = renderWidgetHtml(name, props); }
    catch (error) { console.error('Rhinoloot server render', name, error); }
  }
  /* 档案区的 JS 是懒挂载的，挂上之前筛选面板根本不存在。给静态按钮挂一个原生 onclick，
     点它就直接去列表页用同一组参数；客户端一旦挂载就会整块重建，这个属性自然消失。 */
  if (name === 'catalog') html = html.replace(/class="([^"]*\bcatalog-filter-trigger\b[^"]*)"/, 'data-fallback="/browse" onclick="location.assign(this.dataset.fallback+location.search)" class="$1"');
  return `<div data-widget="${name}">${html}</div><script type="application/json">${scriptJson(props)}</script>`;
}

export function siteHref(path: string, locale: Locale) {
  const url = new URL(path, 'https://rhinoloot.invalid');
  if (locale === 'en') url.searchParams.set('lang', 'en');
  else url.searchParams.delete('lang');
  return url.pathname + url.search + url.hash;
}

export function dateLabel(timestamp: number | null, locale: Locale, short = false) {
  if (timestamp === null || !timestamp) return '';
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'zh-CN', {
    timeZone: 'Asia/Shanghai', month: short ? 'short' : 'numeric', day: 'numeric', ...(short ? {} : { year: 'numeric' })
  }).format(timestamp);
}

export function stateLabel(state: string, locale: Locale) {
  const text: Record<string, [string, string]> = {
    open: ['进行中', 'Open'], upcoming: ['未开始', 'Upcoming'], ended: ['已结束', 'Ended'],
    unverified: ['时效待核实', 'Dates unverified'], published: ['已收录', 'Published']
  };
  return text[state]?.[locale === 'en' ? 1 : 0] || '';
}

export function sectionNav(url: URL, active?: Kind, overHero = false) {
  const locale = getLocale(url);
  const t = (zh: string, en: string) => wording(locale, zh, en);
  return `<header class="site-head${overHero ? ' over-hero' : ''}">
    <div class="wrap site-head-inner">
      <a class="brand" href="${escapeHtml(siteHref('/', locale))}" aria-label="${t('洞犀 Rhinoloot 首页', 'Rhinoloot 洞犀 home')}"><span class="brand-mark" aria-hidden="true"></span>${t('洞犀', 'Rhinoloot')}</a>
      <nav class="site-nav" aria-label="${t('主导航', 'Main navigation')}">
        ${kinds.map(kind => `<a data-kind="${kind}" href="${escapeHtml(siteHref(`/browse?kind=${kind}`, locale))}"${kind === active ? ' aria-current="page"' : ''}>${categoryLabel(kind, locale)}</a>`).join('')}
        <a href="${escapeHtml(siteHref('/bot', locale))}"${url.pathname === '/bot' ? ' aria-current="page"' : ''}>${t('给 Bot', 'For bots')}</a>
      </nav>
      <div class="head-actions">
        <a class="locale-link" href="${escapeHtml(siteHref(url.pathname + url.search, locale === 'en' ? 'zh' : 'en'))}" lang="${locale === 'en' ? 'zh-CN' : 'en'}" aria-label="${locale === 'en' ? '切换为中文' : 'Switch to English'}">${locale === 'en' ? '中文' : 'EN'}</a>
        ${renderWidget('search', { locale, categories: [
          ...kinds.map(kind => ({ value: kind, label: categoryLabel(kind, locale), href: siteHref('/browse?kind=' + kind, locale) })),
          { value: 'bot', label: t('给 Bot', 'For bots'), href: siteHref('/bot', locale) }
        ] })}
        <a class="head-link head-submit" href="${escapeHtml(siteHref('/submit', locale))}"${url.pathname === '/submit' ? ' aria-current="page"' : ''}>${t('投稿', 'Submit')}</a>
        <a class="btn" id="notifBtn" href="${escapeHtml(siteHref('/notifications', locale))}" hidden>${t('通知', 'Inbox')}<span class="notification-count" id="notifDot" style="display:none"></span></a>
        <a class="btn btn-primary" id="authBtn" href="${escapeHtml(siteHref('/login', locale))}">${t('登录', 'Sign in')}</a>
      </div>
    </div>
  </header>`;
}

interface SitePage {
  url: URL;
  title: string;
  description: string;
  body: string;
  kind?: Kind;
  canonical?: string;
  localized?: boolean;
  head?: string;
  after?: string;
  /** 页面顶部有深色主视觉时，顶栏先以深色玻璃浮在它上面，滚过去再切回浅色。 */
  overHero?: boolean;
}

export function renderSitePage({ url, title, description, body, kind, canonical, localized: translated, head = '', after = '', overHero = false }: SitePage) {
  const locale = getLocale(url);
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const href = (path: string) => escapeHtml(siteHref(path, locale));
  const canonicalPath = canonical || url.pathname;
  // Detail pages share a single body. Switching the controls does not translate it.
  const localized = translated || canonicalPath === '/' || canonicalPath.startsWith('/browse');
  const canonicalUrl = new URL(siteHref(canonicalPath, localized ? locale : 'zh'), url.origin).href;
  return `<!doctype html>
<html lang="${locale === 'en' ? 'en' : 'zh-CN'}">
<head>
<meta charset="utf-8">
${url.pathname === '/' ? `<meta name="msvalidate.01" content="${bingCode}">` : ''}
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#f6f8ff">
<title>${escapeHtml(title)} · Rhinoloot</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${escapeHtml(canonicalUrl)}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${escapeHtml(canonicalUrl)}">
<meta property="og:type" content="${canonicalPath.startsWith('/content/') ? 'article' : 'website'}">
<meta property="og:site_name" content="Rhinoloot">
${localized ? `<link rel="alternate" hreflang="zh-CN" href="${escapeHtml(new URL(siteHref(canonicalPath, 'zh'), url.origin).href)}">
<link rel="alternate" hreflang="en" href="${escapeHtml(new URL(siteHref(canonicalPath, 'en'), url.origin).href)}">
<link rel="alternate" hreflang="x-default" href="${escapeHtml(new URL(canonicalPath, url.origin).href)}">` : ''}
${!localized && !canonicalPath.startsWith('/content/') ? '<meta name="robots" content="noindex,follow">' : ''}
<link rel="alternate" type="application/rss+xml" title="Rhinoloot" href="/feed.xml">
${head}
<style>@layer theme, base, site, utilities; @layer site {${siteStyles}}</style>
<link rel="stylesheet" href="/assets/components.css">
<script type="module" src="/assets/site.js"></script>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<filter id="rl-refract" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feImage x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64'%3E%3Cdefs%3E%3ClinearGradient id='a' x1='0' x2='1'%3E%3Cstop offset='0' stop-color='%23000000'/%3E%3Cstop offset='.12' stop-color='%23800000'/%3E%3Cstop offset='.88' stop-color='%23800000'/%3E%3Cstop offset='1' stop-color='%23ff0000'/%3E%3C/linearGradient%3E%3ClinearGradient id='b' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0' stop-color='%23000000'/%3E%3Cstop offset='.12' stop-color='%23008000'/%3E%3Cstop offset='.88' stop-color='%23008000'/%3E%3Cstop offset='1' stop-color='%2300ff00'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' fill='url(%23a)'/%3E%3Crect width='64' height='64' fill='url(%23b)' style='mix-blend-mode:lighten'/%3E%3C/svg%3E"/>
<feDisplacementMap in="SourceGraphic" in2="map" scale="41.1" xChannelSelector="R" yChannelSelector="G" result="dR"/>
<feDisplacementMap in="SourceGraphic" in2="map" scale="48.4" xChannelSelector="R" yChannelSelector="G" result="dG"/>
<feDisplacementMap in="SourceGraphic" in2="map" scale="55.7" xChannelSelector="R" yChannelSelector="G" result="dB"/>
<feColorMatrix in="dR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cR"/>
<feColorMatrix in="dG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cG"/>
<feColorMatrix in="dB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="cB"/>
<feComposite in="cR" in2="cG" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="cRG"/>
<feComposite in="cRG" in2="cB" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/>
</filter>
</defs></svg>
<a class="skip btn" href="#main">${t('跳到正文', 'Skip to main content')}</a>
${sectionNav(url, kind, overHero)}
<main id="main">${body}</main>
<footer class="site-footer">
  <div class="wrap foot-inner">
    <a class="brand" href="${href('/')}"><span class="brand-mark" aria-hidden="true"></span>Rhinoloot</a>
    <nav class="foot-links" aria-label="${t('页脚导航', 'Footer navigation')}">
      <a href="${href('/directory')}">${t('专题与目录', 'Guides & directory')}</a>
      <a href="${href('/submit')}">${t('提交线索', 'Submit a listing')}</a>
      ${contactEmail ? `<a href="mailto:${escapeHtml(contactEmail)}">${t('编辑合作', 'Partnerships')}</a>` : ''}
      <a href="${href('/exchange')}" data-track="exchange">${t('Token 交换', 'Token exchange')}</a>
      <a href="${href('/bot')}">${t('Bot 接入', 'Bot access')}</a>
      <a href="/feed.xml">RSS</a>
    </nav>
  </div>
</footer>
<dialog class="site-dialog" id="modalMask" aria-label="${t('账号和通知', 'Account and notifications')}">
  <div class="dialog-head"><span></span><button class="btn icon-btn" type="button" data-dialog-close aria-label="${t('关闭', 'Close')}">×</button></div>
  <div class="modal" id="modalBody"></div>
</dialog>
<div class="toast" id="toast" role="status"></div>
<script>${sessionScript}</script>
<script>${siteScript}</script>
${after}
</body>
</html>`;
}

const siteScript = String.raw`
  const localeQuery = document.documentElement.lang === 'en' ? '?lang=en' : '';

  /* ===== 访问统计（第一方、匿名） =====
     记页面浏览和点击（站内导航、详情页、外链），管理员在后台「访问统计」里看汇总。
     visitor 只存在浏览器 localStorage 里的随机串，用来估算 UV，不采集个人身份信息。 */
  (function visitMetrics() {
    if (location.pathname.indexOf('/admin') === 0) return;
    const ignore = () => { try { return localStorage.getItem('rl_ignore_metrics') === '1'; } catch { return false; } };
    let vid = '';
    try {
      vid = localStorage.getItem('rl_vid') || '';
      if (!/^[A-Za-z0-9_-]{6,40}$/.test(vid)) {
        vid = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        localStorage.setItem('rl_vid', vid);
      }
    } catch (e) {}
    const lang = document.documentElement.lang === 'en' ? 'en' : 'zh';
    const mode = document.querySelector('meta[name="metrics-mode"]')?.content;
    function send(payload) {
      if (ignore() || mode === 'feedback' || (mode === 'clicks' && (payload.event === 'pv' || payload.event === 'exit'))) return;
      const body = JSON.stringify(payload);
      try {
        if (navigator.sendBeacon) {
          if (navigator.sendBeacon('/api/metrics', new Blob([body], { type: 'text/plain;charset=UTF-8' }))) return;
        }
      } catch (e) {}
      try {
        fetch('/api/metrics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true }).catch(function () {});
      } catch (e) {}
    }
    function pageView(count, initial) {
      send({ event: 'pv', path: location.pathname + location.search, empty: count === 0, view_type: initial ? 'load' : 'filter',
        referer: initial ? document.referrer : '', visitor: vid, locale: lang });
    }
    /* 页面停留段：停留时长（可见且活跃的时间）+ 最大滚动深度，页面隐藏 / 离开时回传一条 exit。
       切回标签页或列表内筛选重渲染后重新计一段，不重复累加。 */
    let activeSince = document.visibilityState === 'hidden' ? 0 : Date.now();
    let activeMs = 0, maxScroll = 0, exitSent = false;
    function readScroll() {
      try {
        const doc = document.documentElement;
        const span = doc.scrollHeight - window.innerHeight;
        if (span <= 0) { maxScroll = Math.max(maxScroll, 100); return; }
        maxScroll = Math.max(maxScroll, Math.min(100, Math.round((window.scrollY || doc.scrollTop || 0) * 100 / span)));
      } catch (e) {}
    }
    function resetEngagement() {
      activeMs = 0; maxScroll = 0; exitSent = false;
      activeSince = document.visibilityState === 'hidden' ? 0 : Date.now();
    }
    function flushExit(prevPath) {
      if (exitSent) return;
      exitSent = true;
      if (activeSince) { activeMs += Date.now() - activeSince; activeSince = 0; }
      send({ event: 'exit', path: typeof prevPath === 'string' && prevPath ? prevPath : location.pathname + location.search,
        dwell_ms: Math.min(activeMs, 21600000), scroll: maxScroll, visitor: vid, locale: lang });
    }
    window.addEventListener('scroll', function () { if (maxScroll < 100) readScroll(); }, { passive: true });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') { readScroll(); flushExit(); }
      else resetEngagement();
    });
    window.addEventListener('pagehide', function () { readScroll(); flushExit(); });
    pageView(Number(document.querySelector('meta[name="catalog-count"]')?.content), true);
    window.addEventListener('rhino:catalog', e => {
      // 列表内筛选 / 翻页：先按旧地址把上一段停留记下来，再开新一段（之前直接 reset，这一段停留就丢了）
      flushExit(e.detail && typeof e.detail.previous === 'string' ? e.detail.previous : '');
      resetEngagement();
      pageView(e.detail.count, false);
    });
    const report = document.querySelector('[data-report]');
    if (report) {
      const message = report.querySelector('[role="status"]');
      const buttons = report.querySelectorAll('button');
      const key = 'rl_report_' + location.pathname;
      const done = () => {
        buttons.forEach(b => b.disabled = true);
        message.textContent = lang === 'en' ? 'Thanks for the update.' : '谢谢反馈。';
      };
      try { if (localStorage.getItem(key)) done(); } catch {}
      report.addEventListener('click', async e => {
        const btn = e.target.closest('button[data-result]');
        if (!btn || btn.disabled) return;
        if (ignore()) { message.textContent = lang === 'en' ? 'Tracking is off on this device.' : '本设备已排除统计。'; return; }
        buttons.forEach(b => b.disabled = true);
        try {
          const res = await fetch('/api/metrics', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event: 'click', path: location.pathname, target: btn.dataset.result, visitor: vid, locale: lang }) });
          const result = await res.json();
          if (result.excluded) { message.textContent = lang === 'en' ? 'Admin feedback is excluded.' : '管理员反馈不计入统计。'; return; }
          if (!result.counted) throw new Error();
          done();
          try { localStorage.setItem(key, '1'); } catch {}
        } catch {
          buttons.forEach(b => b.disabled = false);
          message.textContent = lang === 'en' ? 'Not recorded. Please retry.' : '未记录，请稍后重试。';
        }
      });
    }
    document.addEventListener('click', function (event) {
      const node = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!node) return;
      let abs = null;
      try { abs = new URL(node.getAttribute('href'), location.href); } catch (e) { return; }
      if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return;
      if (abs.href.split('#')[0] === location.href.split('#')[0]) return;   /* 页内锚点不算 */
      let target = 'link';
      if (node.hasAttribute('data-official')) target = 'official';
      else if (node.hasAttribute('data-track')) target = 'cta';
      else if (abs.origin !== location.origin) target = 'outbound';
      else if (/^\/content\/\d+/.test(abs.pathname)) target = 'detail';
      else if (node.closest('.site-head, .site-nav, nav, .foot-links, .site-footer')) target = 'nav';
      send({
        event: 'click', path: location.pathname + location.search, target: target,
        href: abs.href.slice(0, 380),
        label: (node.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100),
        visitor: vid, locale: lang
      });
    }, true);
  })();

  function addText(parent, tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }

  function addLink(parent, label, href, className) {
    const link = addText(parent, 'a', label, className);
    link.href = href;
    return link;
  }

  document.addEventListener('click', event => {
    const close = event.target.closest('[data-dialog-close]');
    if (close) close.closest('dialog').close();
  });

  /* ===== 未开放入口的点击统计 =====
     「Token 交换」还没开放：点了不跳转，只弹一句「正在内测中」，同时记一笔有多少人想用。
     用事件委托，SSR 页脚和 React 渲染的 CTA 都能覆盖。 */
  document.addEventListener('click', event => {
    const node = event.target instanceof Element ? event.target.closest('[data-track]') : null;
    if (!node) return;
    event.preventDefault();
    const target = node.dataset.track;
    const en = document.documentElement.lang === 'en';
    const beta = target === 'exchange'
      ? siteText('Token 交换正在内测中', 'Token exchange is in closed beta')
      : siteText('开发者接入正在内测中', 'Developer access is in closed beta');
    fetch('/api/track', {
      method: 'POST', headers: authHeaders(),
      body: JSON.stringify({ target, page: location.pathname + location.search, locale: en ? 'en' : 'zh' })
    }).then(response => response.json()).then(result => {
      const total = typeof result?.total === 'number' ? result.total : 0;
      toast(total > 0 ? beta + (en ? ' · ' + total + ' people asked for it.' : '，已有 ' + total + ' 人想要。') : beta);
    }).catch(() => toast(beta));
  });

  /* ===== 档案卡片的指针柔光 =====
     只有 React 版（archive.tsx）带 onPointerMove，SSR 渲染的 /browse 和首页没有，
     柔光会一直钉在卡片顶部中点、跟着鼠标走不了。用事件委托补上；
     React 那边重复写入的值完全一样，没有副作用。 */
  document.addEventListener('pointermove', event => {
    const card = event.target instanceof Element ? event.target.closest('.listing-card') : null;
    if (!card) return;
    if (card._mxRaf) return;
    card._mxRaf = requestAnimationFrame(() => {
      card._mxRaf = 0;
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', (event.clientX - box.left) + 'px');
      card.style.setProperty('--my', (event.clientY - box.top) + 'px');
    });
  }, { passive: true });

  /* ===== 档案卡片瀑布流 =====
     封面按原比例显示之后，同一行卡片高度差很多，网格会把整行拉到最高那张，
     矮的下面留一大块空白。改成按「当前最矮的一列」依次摆放：顺序仍然是先左后右，
     但每张卡片保持自己的自然高度 —— 宽图竖图混排时就是瀑布流。 */
  (function listingMasonry() {
    let queued = false;
    const observer = 'ResizeObserver' in window ? new ResizeObserver(schedule) : null;

    /* 用微任务而不是 requestAnimationFrame 重排：
       React 提交完 DOM 之后、浏览器绘制之前，微任务一定先跑完，
       这样「React 把 DOM 重建 → 瀑布流被抹掉」这一帧永远不会被画出来。 */
    function schedule() {
      if (queued) return;
      queued = true;
      queueMicrotask(() => { queued = false; for (const grid of document.querySelectorAll('.listing-grid')) layout(grid); });
    }

    /* 定位全部写内联：React 水合 / 重渲染会把 className 重置回 listing-grid，
       靠 class 挂的 position:absolute 会被一起抹掉，瀑布流就塌回普通网格。 */
    function layout(grid) {
      const items = [...grid.children].filter(node => node.tagName === 'LI');
      if (!items.length) { grid.style.cssText = ''; return; }
      const gap = parseFloat(getComputedStyle(grid).columnGap) || 16;
      const cols = matchMedia('(max-width: 600px)').matches ? 1 : matchMedia('(max-width: 900px)').matches ? 2 : 3;
      const colWidth = (grid.clientWidth - gap * (cols - 1)) / cols;
      grid.style.display = 'block';
      grid.style.position = 'relative';
      const heights = new Array(cols).fill(0);
      for (const item of items) {
        item.style.position = 'absolute';
        item.style.left = '0';
        item.style.top = '0';
        item.style.width = colWidth.toFixed(2) + 'px';
        let col = 0;
        for (let i = 1; i < cols; i++) if (heights[i] < heights[col] - 0.5) col = i;
        item.style.transform = 'translate(' + (col * (colWidth + gap)).toFixed(2) + 'px,' + heights[col].toFixed(2) + 'px)';
        heights[col] += item.offsetHeight + gap;
        observer?.observe(item);
      }
      grid.style.height = Math.max(0, Math.max(...heights) - gap).toFixed(2) + 'px';
    }

    /* 必须监听 React 的根容器，不能监听卡片所在的 <section>：
       createRoot 是把整个根容器清空重建的，<section> 自己会被摘掉，
       挂在它上面的观察器收不到任何通知，React 一挂载瀑布流就再也不会重排。 */
    const roots = new Set();
    for (const grid of document.querySelectorAll('.listing-grid')) roots.add(grid.closest('[data-widget]') || grid.parentNode || document.body);
    const mutations = new MutationObserver(schedule);
    for (const root of roots.size ? roots : [document.body]) mutations.observe(root, { childList: true, subtree: true });
    let timer = 0;
    addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(schedule, 120); }, { passive: true });
    for (const grid of document.querySelectorAll('.listing-grid')) layout(grid);   /* 首帧同步排一次，别等 rAF */
  })();

  /* ===== 主视觉增强（只在有 .hero 的页面跑，其余页面直接返回）===== */
  (function heroMotion() {
    const hero = document.querySelector('.hero');
    if (!hero) return;
    const head = document.querySelector('.site-head');
    const root = document.documentElement;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* 顶栏高度 → --head-h：主视觉靠它钻到顶栏下面，窗口变化时同步 */
    const syncHead = () => { if (head) root.style.setProperty('--head-h', head.offsetHeight + 'px'); };
    syncHead();
    addEventListener('resize', syncHead, { passive: true });

    /* 滚过主视觉后，顶栏从深色玻璃切回浅色 */
    if (head && 'IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => head.classList.toggle('is-light', !entry.isIntersecting), { rootMargin: '-64px 0px 0px 0px' }).observe(hero);
    }

    /* 标题逐字入场：把首段文本拆成 .hero-char，错峰由 --i 控制 */
    const title = hero.querySelector('.hero-title');
    const first = title && title.firstChild;
    if (title && !reduce && first && first.nodeType === 3 && first.textContent.trim()) {
      const frag = document.createDocumentFragment();
      [...first.textContent].forEach((ch, i) => {
        const span = document.createElement('span');
        span.className = 'hero-char';
        span.style.setProperty('--i', i);
        span.textContent = ch;
        frag.append(span);
      });
      title.replaceChild(frag, first);
    }

    /* 统计数字滚动 */
    const counts = hero.querySelectorAll('[data-count]');
    if (!reduce && counts.length) {
      const run = el => {
        const goal = Number(el.dataset.count) || 0;
        const t0 = performance.now();
        const step = now => {
          const p = Math.min(1, (now - t0) / 1100);
          el.textContent = String(Math.round(goal * (1 - Math.pow(1 - p, 3))));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries, obs) => entries.forEach(e => { if (e.isIntersecting) { run(e.target); obs.unobserve(e.target); } }), { threshold: .4 });
        counts.forEach(el => io.observe(el));
      } else counts.forEach(run);
    }

    /* 指针视差：只写两个变量，位移交给 CSS */
    if (!reduce && matchMedia('(pointer: fine)').matches) {
      let raf = 0;
      hero.addEventListener('pointermove', e => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const r = hero.getBoundingClientRect();
          root.style.setProperty('--px', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
          root.style.setProperty('--py', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
        });
      }, { passive: true });
      hero.addEventListener('pointerleave', () => { root.style.setProperty('--px', 0); root.style.setProperty('--py', 0); });
    }
  })();

  /* ===== 截止地平线：按截止时间排布的可拖动时间轴 ===== */
  (function horizonTimeline() {
    const stage = document.getElementById('hzStage');
    const cv = document.getElementById('hz');
    const card = document.getElementById('hzCard');
    const dataNode = document.getElementById('hzData');
    if (!stage || !cv || !card || !dataNode) return;
    let DATA = [];
    try { DATA = JSON.parse(dataNode.textContent) || []; } catch (err) { return; }
    if (!DATA.length) return;

    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const SPAN = 90;
    const en = document.documentElement.lang === 'en';
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canBlur = 'filter' in ctx;
    /* 辉光在 1/4 分辨率的离屏画布上做：像素量是 1/16，模糊半径同步缩到 4px，观感等价 */
    let glowCv = null, glowCtx = null, reflCv = null, reflCtx = null;

    /* 数据 → 柱：按天分桶，同一天按奖金量级排序后向上堆叠 */
    const buckets = new Map();
    DATA.filter(r => r.d !== null).forEach(r => {
      const k = Math.max(-1, Math.min(SPAN, Math.round(r.d)));
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(r);
    });
    const cols = [];
    buckets.forEach((list, day) => {
      list.sort((a, b) => b.a - a.a);
      list.forEach((r, i) => cols.push({ r, day, stack: i, long: false }));
    });
    DATA.filter(r => r.d === null).forEach((r, i) => cols.push({ r, day: null, stack: i, long: true }));

    let W = 0, H = 0, dpr = 1, worldW = 0, dayW = 0, hy = 0, pan = 0, vel = 0;
    let dragging = false, lastX = 0, moved = 0, ptrX = null, lock = null, focus = null, filter = 'all', raf = 0, alive = true;

    function layout() {
      W = stage.clientWidth; H = stage.clientHeight;
      const narrow = W < 720;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      /* 窄屏把世界拉长：每天的柱更宽，一屏能看到的天数更少但每根都看得清 */
      worldW = W * (narrow ? 2.1 : 1.55);
      dayW = (worldW * 0.9 - 44) / SPAN;
      hy = H - (narrow ? 72 : 96);
      const maxH = hy - 56;
      cols.forEach(c => {
        c.w = c.long ? 4 : Math.max(4, Math.min(dayW * 0.62, 14));
        c.x = c.long ? worldW * 0.955 + (c.stack % 3) * 7 : Math.max(8, 44 + c.day * dayW);
        const bonus = c.r.a > 0 ? Math.min(1, Math.log10(1 + c.r.a) / 6) * 120 : 0;
        c.h = Math.min(maxH, c.long ? 14 + (c.stack % 9) * 3 : 30 + c.stack * 14 + bonus);
        const d = c.r.d;
        c.b = c.long ? 0.2 : d <= 3 ? 1 : d <= 7 ? 0.8 : d <= 30 ? 0.52 : 0.32;
        c.hot = !c.long && d <= 3;
      });
      pan = Math.max(0, Math.min(worldW - W, pan));
    }

    const match = c => {
      const r = c.r, d = r.d;
      if (filter === 'soon') return d !== null && d <= 7;
      if (filter === 'cash') return !!r.cash;
      if (filter === 'noCard') return !!r.nc;
      if (filter === 'long') return d === null;
      return true;
    };

    function pick(px) {
      let best = null, bd = 1e9;
      for (const c of cols) {
        const x = c.x - pan + c.w / 2;
        if (x < -30 || x > W + 30) continue;
        const d = Math.abs(x - px);
        if (d < bd) { bd = d; best = c; }
      }
      return best;
    }

    const etaText = d => d === null ? (en ? 'No deadline' : '长期有效')
      : d <= 0 ? (en ? 'Closes today' : '今天截止')
        : en ? Math.ceil(d) + ' days left' : Math.ceil(d) + ' 天后截止';

    function setFocus(c) {
      if (focus === c) return;
      focus = c;
      if (!c) { card.classList.remove('on'); return; }
      const r = c.r;
      const eta = document.getElementById('hzEta');
      eta.className = 'hz-eta' + (c.hot ? ' hot' : '');
      eta.lastElementChild.textContent = etaText(r.d);
      document.getElementById('hzKind').textContent = r.k;
      document.getElementById('hzTitle').textContent = r.t;
      document.getElementById('hzPlat').textContent = r.p;
      document.getElementById('hzVal').textContent = r.v;
      card.classList.add('on');
    }

    function draw(ts) {
      const t = ts / 1000;
      if (!dragging) { pan += vel; vel *= 0.93; if (Math.abs(vel) < 0.02) vel = 0; }
      pan = Math.max(0, Math.min(worldW - W, pan));
      const scanX = reduce ? -999 : ((t * 0.085) % 1) * (W + 260) - 130;

      /* 入场：柱子从地平线长出来 */
      const sr = stage.getBoundingClientRect();
      const gv = Math.max(0, Math.min(1, (innerHeight - sr.top) / 420));
      const ge = 1 - Math.pow(1 - gv, 3);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      /* 大气光 + 地平线上的暖色晨光 */
      let g = ctx.createLinearGradient(0, hy - 210, 0, hy);
      g.addColorStop(0, 'rgba(64,96,210,0)'); g.addColorStop(1, 'rgba(64,96,210,.20)');
      ctx.fillStyle = g; ctx.fillRect(0, hy - 210, W, 210);
      g = ctx.createLinearGradient(0, hy - 46, 0, hy);
      g.addColorStop(0, 'rgba(255,190,128,0)'); g.addColorStop(1, 'rgba(255,190,128,.11)');
      ctx.fillStyle = g; ctx.fillRect(0, hy - 46, W, 46);

      /* 柱群 */
      for (const c of cols) {
        const x = c.x - pan;
        if (x < -20 || x > W + 20) continue;
        let a = c.b;
        if (filter !== 'all' && !match(c)) a *= 0.12;
        a = Math.min(1, a + Math.exp(-Math.pow((x - scanX) / 70, 2)) * 0.5 + (focus === c ? 0.4 : 0));
        const top = c.hot ? 'rgba(255,228,198,' + a + ')' : 'rgba(210,226,255,' + a + ')';
        const bot = c.hot ? 'rgba(255,170,90,' + (a * 0.22) + ')' : 'rgba(70,100,200,' + (a * 0.24) + ')';
        const hh = c.h * ge;
        const cg = ctx.createLinearGradient(0, hy - hh, 0, hy);
        cg.addColorStop(0, top); cg.addColorStop(1, bot);
        ctx.fillStyle = cg;
        const r = Math.min(c.w / 2, 3);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, hy - hh, c.w, hh, [r, r, 0, 0]); else ctx.rect(x, hy - hh, c.w, hh);
        ctx.fill();
      }

      /* 自模糊叠加 = 真实辉光（不支持 canvas filter 的浏览器跳过，避免把画面叠亮） */
      if (canBlur) {
        const gw = Math.max(2, Math.round(W * dpr * 0.25)), gh = Math.max(2, Math.round(H * dpr * 0.25));
        if (!glowCv) { glowCv = document.createElement('canvas'); glowCtx = glowCv.getContext('2d'); }
        if (glowCv.width !== gw || glowCv.height !== gh) { glowCv.width = gw; glowCv.height = gh; }
        glowCtx.filter = 'none';
        glowCtx.clearRect(0, 0, gw, gh);
        glowCtx.drawImage(cv, 0, 0, gw, gh);
        glowCtx.filter = 'blur(4px)';
        glowCtx.drawImage(glowCv, 0, 0);
        glowCtx.filter = 'none';
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5;
        ctx.drawImage(glowCv, 0, 0, gw, gh, 0, 0, W, H);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      /* 倒影：把地平线以上镜像到线下，轻微模糊后向下淡出——像贴在一片水面上 */
      ctx.save();
      ctx.translate(0, hy * 2); ctx.scale(1, -1);
      ctx.globalAlpha = 0.44;
      if (canBlur) {
        /* 倒影的模糊同样在 1/4 分辨率上做，避免每帧全宽模糊 */
        const rw = Math.max(2, Math.round(W * dpr * 0.25)), rh = Math.max(2, Math.round(hy * dpr * 0.25));
        if (!reflCv) { reflCv = document.createElement('canvas'); reflCtx = reflCv.getContext('2d'); }
        if (reflCv.width !== rw || reflCv.height !== rh) { reflCv.width = rw; reflCv.height = rh; }
        reflCtx.filter = 'none';
        reflCtx.clearRect(0, 0, rw, rh);
        reflCtx.drawImage(cv, 0, 0, W * dpr, hy * dpr, 0, 0, rw, rh);
        reflCtx.filter = 'blur(0.5px)';
        reflCtx.drawImage(reflCv, 0, 0);
        reflCtx.filter = 'none';
        ctx.drawImage(reflCv, 0, 0, rw, rh, 0, 0, W, hy);
      } else {
        ctx.drawImage(cv, 0, 0, W, hy, 0, 0, W, hy);
      }
      ctx.restore();
      const fadeH = Math.max(60, Math.min(150, H - hy - 1));
      const fade = ctx.createLinearGradient(0, hy, 0, hy + fadeH);
      fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.5, 'rgba(0,0,0,.42)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = fade; ctx.fillRect(0, hy + 1, W, fadeH);
      ctx.globalCompositeOperation = 'lighter';

      /* 扫描光 */
      if (scanX > -140) {
        const lg = ctx.createLinearGradient(scanX - 100, 0, scanX + 100, 0);
        lg.addColorStop(0, 'rgba(150,185,255,0)'); lg.addColorStop(0.5, 'rgba(150,185,255,.13)'); lg.addColorStop(1, 'rgba(150,185,255,0)');
        ctx.fillStyle = lg; ctx.fillRect(scanX - 100, 0, 200, hy);
      }

      /* 聚焦光柱 + 引线 */
      const f = lock || (ptrX !== null ? pick(ptrX) : pick(W * 0.42));
      setFocus(f);
      if (f) {
        const fx = f.x - pan + f.w / 2, topY = hy - f.h * ge;
        const wg = ctx.createLinearGradient(fx - 28, 0, fx + 28, 0);
        wg.addColorStop(0, 'rgba(160,190,255,0)'); wg.addColorStop(0.5, 'rgba(160,190,255,.17)'); wg.addColorStop(1, 'rgba(160,190,255,0)');
        ctx.fillStyle = wg; ctx.fillRect(fx - 28, 0, 56, topY);
        ctx.fillStyle = 'rgba(200,220,255,.5)'; ctx.fillRect(fx - 0.5, 0, 1, topY);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(fx, topY, 2.4, 0, 7); ctx.fill();
        const cw = card.offsetWidth || 300;
        if (W < 720) {
          /* 窄屏：卡片停在舞台下方，不盖柱群；引线也就没有意义 */
          card.style.left = '';
        } else {
          const cx = Math.max(16 + cw / 2, Math.min(W - 16 - cw / 2, fx));
          card.style.left = (cx - cw / 2) + 'px';
          const cardBottom = 14 + (card.offsetHeight || 90) + 8;
          if (topY > cardBottom) { ctx.fillStyle = 'rgba(200,220,255,.22)'; ctx.fillRect(fx - 0.5, cardBottom, 1, topY - cardBottom); }
        }
      }
      ctx.globalCompositeOperation = 'source-over';

      /* 地平线 + 刻度 */
      const hgl = ctx.createLinearGradient(0, 0, W, 0);
      hgl.addColorStop(0, 'rgba(140,170,255,0)'); hgl.addColorStop(0.1, 'rgba(170,198,255,.6)'); hgl.addColorStop(0.9, 'rgba(170,198,255,.6)'); hgl.addColorStop(1, 'rgba(140,170,255,0)');
      ctx.fillStyle = hgl; ctx.fillRect(0, hy, W, 1);
      const ug = ctx.createLinearGradient(0, hy, 0, hy + 44);
      ug.addColorStop(0, 'rgba(90,120,220,.16)'); ug.addColorStop(1, 'rgba(90,120,220,0)');
      ctx.fillStyle = ug; ctx.fillRect(0, hy + 1, W, 44);

      ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textBaseline = 'middle';
      const ly = H - 15;
      for (let d = 0; d <= SPAN; d += 3) {
        const x = 44 + d * dayW - pan;
        if (x < -5 || x > W + 5) continue;
        ctx.fillStyle = 'rgba(243,246,251,.16)'; ctx.fillRect(x, hy + 8, 1, d % 7 === 0 ? 7 : 4);
      }
      [[0, en ? 'Today' : '今天'], [7, '+7 ' + (en ? 'd' : '天')], [30, '+30 ' + (en ? 'd' : '天')], [60, '+60 ' + (en ? 'd' : '天')], [90, '+90 ' + (en ? 'd' : '天')]].forEach(pair => {
        const x = 44 + pair[0] * dayW - pan;
        if (x < -60 || x + 6 + ctx.measureText(pair[1]).width > W - 8) return;
        ctx.fillStyle = pair[0] === 0 ? 'rgba(243,246,251,.95)' : 'rgba(243,246,251,.62)';
        ctx.fillText(pair[1], x + 6, ly);
      });
      const lx = worldW * 0.955 - pan;
      if (lx > -40 && lx + 6 + ctx.measureText(en ? 'Long' : '长期').width < W - 8) {
        ctx.fillStyle = 'rgba(243,246,251,.16)'; ctx.fillRect(lx, hy + 8, 1, 7);
        ctx.fillStyle = 'rgba(243,246,251,.62)'; ctx.fillText(en ? 'Long' : '长期', lx + 6, ly);
      }
    }

    function loop(ts) { if (!alive) return; draw(ts); raf = requestAnimationFrame(loop); }

    /* 交互：拖动（带惯性）、悬停聚焦、点击进入详情、键盘切换 */
    stage.addEventListener('pointerdown', e => {
      dragging = true; lastX = e.clientX; vel = 0; moved = 0; lock = null;
      stage.classList.add('drag');
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect(); ptrX = e.clientX - r.left;
      if (dragging) { const dx = e.clientX - lastX; lastX = e.clientX; pan -= dx; vel = -dx; moved += Math.abs(dx); }
      else lock = null;
    });
    const up = () => {
      if (!dragging) return;
      dragging = false; stage.classList.remove('drag');
      if (moved < 5 && focus) location.href = focus.r.href;
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('pointerleave', () => { ptrX = null; });
    stage.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { pan += e.deltaX; e.preventDefault(); }
    }, { passive: false });
    addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const ae = document.activeElement;
      if (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) return;
      const list = cols.filter(c => { const x = c.x - pan; return x > -10 && x < W + 10; }).sort((a, b) => a.x - b.x);
      if (!list.length) return;
      const i = list.indexOf(focus);
      lock = list[Math.max(0, Math.min(list.length - 1, (i < 0 ? 0 : i) + (e.key === 'ArrowRight' ? 1 : -1)))];
      pan = Math.max(0, Math.min(worldW - W, lock.x - W * 0.42));
    });

    document.querySelectorAll('[data-hz]').forEach(b => b.addEventListener('click', () => {
      filter = b.dataset.hz;
      document.querySelectorAll('[data-hz]').forEach(x => x.setAttribute('aria-pressed', x === b));
      const cc = document.getElementById('hzCount');
      if (cc) cc.textContent = cols.filter(match).length + (en ? ' items' : ' 条');
    }));

    layout();
    lock = cols[0] || null;                 /* 开场聚焦最近截止的那一条 */
    draw(performance.now());                /* 首帧同步绘制：不依赖 rAF 也完整 */
    raf = requestAnimationFrame(loop);
    let timer;
    addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { layout(); draw(performance.now()); }, 180); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => entries.forEach(entry => {
        alive = entry.isIntersecting;
        if (alive) { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
      })).observe(stage);
    }
  })();

  /* ===== 首页滚轮惯性（信息页保持原生；地址加 ?nosmooth 可关）===== */
  (function homeSmoothScroll() {
    if (!document.querySelector('.hero')) return;
    if (new URLSearchParams(location.search).has('nosmooth')) return;
    if (matchMedia('(pointer: coarse)').matches) return;
    const root = document.documentElement;
    let target = scrollY, cur = scrollY, raf = 0, last = 0, lastSet = scrollY;

    /* 按时间插值而不是按帧，这样高刷屏不会把滚动变成"瞬移" */
    const tick = now => {
      const dt = Math.min(64, now - (last || now));
      last = now;
      cur += (target - cur) * (1 - Math.exp(-dt / 130));
      if (Math.abs(target - cur) < .5) cur = target;
      lastSet = cur;
      scrollTo(0, cur);
      if (cur !== target) raf = requestAnimationFrame(tick);
      else { raf = 0; last = 0; root.style.scrollBehavior = ''; }
    };
    const start = () => { if (!raf) { last = 0; root.style.scrollBehavior = 'auto'; raf = requestAnimationFrame(tick); } };
    const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; last = 0; root.style.scrollBehavior = ''; } };

    addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (document.body.style.overflow === 'hidden') return;          /* 弹层打开时不动 */
      /* 指针在可滚动容器里（筛选面板、弹窗、横向导航）：交给原生 */
      let node = e.target;
      while (node && node !== document.body) {
        if (node.scrollHeight > node.clientHeight + 1 && /auto|scroll|overlay/.test(getComputedStyle(node).overflowY)) {
          const atTop = node.scrollTop <= 0 && e.deltaY < 0;
          const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1 && e.deltaY > 0;
          if (!atTop && !atBottom) return;
          break;
        }
        node = node.parentElement;
      }
      e.preventDefault();
      const max = root.scrollHeight - innerHeight;
      target = Math.max(0, Math.min(max, target + e.deltaY * (e.deltaMode === 1 ? 32 : 1)));
      start();
    }, { passive: false });

    /* 拖滚动条、键盘、锚点跳转：立刻让出控制权，不回弹 */
    addEventListener('scroll', () => { if (Math.abs(scrollY - lastSet) > 2) { stop(); target = cur = scrollY; } }, { passive: true });
    addEventListener('keydown', e => { if (/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key)) { stop(); target = cur = scrollY; } });
  })();
`;
