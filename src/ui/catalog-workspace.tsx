import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { ArrowRight, Bot } from 'lucide-react';
import Archive from './archive';
import { Button, ButtonLink } from './components/motion/button/base';
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from './components/motion/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/motion/tabs';
import CatalogFilters from './filters';
import type { CatalogView } from './contracts';

export function CatalogWorkspace({ initialView }: { initialView: CatalogView }) {
  const [view, setView] = useState(initialView);
  const [loading, setLoading] = useState(false);
  const [failedHref, setFailedHref] = useState('');
  const requestRef = useRef<AbortController | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // 上一次展示的列表地址：rhino:catalog 事件带上它，停留统计才能把上一段记到旧地址上
  const lastHrefRef = useRef('');
  const english = view.locale === 'en';
  const t = (zh: string, en: string) => english ? en : zh;
  const Heading = view.landing ? 'h2' : 'h1';

  const navigate = useCallback(async (href: string, fromHistory = false) => {
    if (initialView.landing) {
      window.location.assign(href);
      return;
    }
    requestRef.current?.abort();
    const request = new AbortController();
    requestRef.current = request;
    setLoading(true);
    setFailedHref('');
    try {
      const response = await fetch(href, { headers: { Accept: 'application/json' }, signal: request.signal });
      // 第 2 页起要登录：服务端给 401，这里直接把浏览器送去登录页（带着 next 回到这一页）
      if (response.status === 401) { window.location.assign(href); return; }
      if (response.status === 429) {
        const data = await response.json() as { error?:string; verify?:string };
        if (data.error === 'verification_required' && data.verify?.startsWith('/verify?')) {
          window.location.assign(data.verify);
          return;
        }
      }
      if (!response.ok) throw new Error(`Catalog request: ${response.status}`);
      const next: CatalogView = await response.json();
      if (request.signal.aborted) return;
      const previous = lastHrefRef.current || (window.location.pathname + window.location.search);
      if (!fromHistory && next.href !== window.location.pathname + window.location.search) {
        window.history.pushState(null, '', next.href);
      }
      lastHrefRef.current = next.href;
      window.dispatchEvent(new CustomEvent('rhino:catalog', { detail: { count: next.count, previous } }));
      setView(next);
    } catch {
      if (!request.signal.aborted) setFailedHref(href);
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }, [initialView.landing]);

  useEffect(() => {
    if (initialView.landing) return;
    const onPopState = () => void navigate(window.location.pathname + window.location.search, true);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      requestRef.current?.abort();
    };
  }, [initialView.landing, navigate]);

  useEffect(() => {
    if (view.landing) return;
    document.title = `${view.title} · Rhinoloot`;
    document.querySelector('.locale-link')?.setAttribute('href', view.languageHref);
    for (const link of document.querySelectorAll<HTMLAnchorElement>('.site-nav a[data-kind]')) {
      if (link.dataset.kind === view.active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }, [view]);

  function followPage(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (view.landing || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    headingRef.current?.scrollIntoView();
    void navigate(href);
  }

  function pageHref(page: number) {
    /* 用固定基准而不是 window.location.origin：这个函数会在渲染期间被 Pagination 调用，
       服务端没有 window。view.href 本来就是站内路径，结果不变。 */
    const url = new URL(view.href, 'https://rhinoloot.invalid');
    if (page === 1) url.searchParams.delete('page');
    else url.searchParams.set('page', String(page));
    return url.pathname + url.search;
  }

  const feed = new URL(view.href, 'https://rhinoloot.invalid');
  feed.searchParams.delete('page');
  for (const key of [...feed.searchParams.keys()]) if (key.startsWith('utm_')) feed.searchParams.delete(key);
  const head = <div className="browse-head">
    <div><Heading id="browse-title" ref={headingRef}>{view.title}</Heading>{view.description && <p className="muted">{view.description}</p>}</div>
    {view.exchangeHref && <ButtonLink variant="outline" href={view.exchangeHref} data-track="exchange">{t('Token 交换', 'Token exchange')} ↗</ButtonLink>}
  </div>;

  const results = <>
    <div className="results-line"><span role="status">{t(`${view.count} 条档案`, `${view.count} ${view.count === 1 ? 'listing' : 'listings'}`)}</span>
      <div className="results-actions">
        <ButtonLink href={view.botHref} variant="secondary" size="sm" rel="nofollow"><Bot size={15} aria-hidden />{t('交给 Bot', 'Send to a bot')}</ButtonLink>
      </div>
    </div>
    {view.cards.length ? <Archive locale={view.locale} cards={view.cards} /> : <Card>
      <CardHeader>
        <CardTitle as="h3">{t('没有匹配的档案', 'No matching listings')}</CardTitle>
        <CardDescription>{t('调整筛选条件，或查看其他分类', 'Change the filters or browse another category')}</CardDescription>
      </CardHeader>
      <CardFooter><ButtonLink variant="outline" href={view.resetHref} onClick={event => followPage(event, view.resetHref)}>{t('重置筛选', 'Reset filters')}</ButtonLink></CardFooter>
    </Card>}
    {view.landing && view.nextHref && <div className="pagination"><ButtonLink href={view.nextHref} variant="outline">{t('浏览全部档案', 'Browse all listings')} <ArrowRight size={15} aria-hidden /></ButtonLink></div>}
    {!view.landing && <p className="muted"><a className="link" rel="nofollow" href={'/feed.xml' + feed.search}>
      {t('订阅当前筛选结果 · RSS', 'Subscribe to these results · RSS')}</a></p>}
    {!view.landing && view.pageCount > 1 && <nav className="pagination pager" aria-label={t('分页', 'Pagination')}>
      {view.page > 1 && <a className="pager-step" href={pageHref(view.page - 1)} rel="prev">{t('上一页', 'Previous')}</a>}
      {pagerItems(view.page, view.pageCount).map((item, index) => typeof item === 'number'
        ? <a key={`p${item}`} className={item === view.page ? 'pager-num is-current' : 'pager-num'} href={pageHref(item)}
            aria-current={item === view.page ? 'page' : undefined}>{item}</a>
        : <span key={`gap${index}`} className="pager-gap" aria-hidden="true">…</span>)}
      {view.page < view.pageCount && <a className="pager-step" href={pageHref(view.page + 1)} rel="next">{t('下一页', 'Next')}</a>}
    </nav>}
  </>;

  const failed = failedHref && <p className="filter-warning" role="alert">
    {t('暂时无法更新档案', 'Could not update the listings')} <Button variant="ghost" size="sm" type="button" onClick={() => void navigate(failedHref)}>{t('重试', 'Retry')}</Button>
  </p>;

  /* 首页的分类是纯链接，不是按钮式 tab：首页这个岛上按钮的点击曾经整个失效，
     而链接永远能走；服务端静态 markup 用的也是这排 <a>，两边一致不会闪。 */
  if (view.landing) {
    return <section className="browse" id="browse" aria-labelledby="browse-title">
      {head}
      <CatalogFilters {...view.filters} navigate={navigate} categories={
        <nav className="catalog-tabs-links" aria-label={t('档案类型', 'Listing categories')}>
          {view.tabs.map(tab => <a key={tab.value} href={tab.href} aria-current={tab.value === view.active ? 'page' : undefined}>{tab.label}</a>)}
        </nav>
      } />
      {failed}
      <div aria-busy={loading} className="catalog-results">{results}</div>
    </section>;
  }

  return <section className="browse" id="browse" aria-labelledby="browse-title">
    {head}
    <Tabs value={view.active} variant="pill" className="catalog-tabs" onValueChange={value => {
      const target = view.tabs.find(tab => tab.value === value);
      if (target && (value !== view.active || loading)) void navigate(value === view.active ? view.href : target.href);
    }} labels={english ? undefined : { scrollLeft: '向左滚动分类', scrollRight: '向右滚动分类' }}>
      <CatalogFilters {...view.filters} navigate={navigate} categories={
        <TabsList aria-label={t('档案类型', 'Listing categories')} data-component-source="beui-tabs">
          {view.tabs.map(tab => <TabsTrigger key={tab.value} value={tab.value}>{tab.label}</TabsTrigger>)}
        </TabsList>
      } />
      {failed}
      <div aria-busy={loading}>
        <TabsContent value={view.active} key={view.href} className="catalog-results mt-0">
          {results}
        </TabsContent>
      </div>
    </Tabs>
  </section>;
}

/** 1 … 4 5 6 … 12：页码少时全列，多时只留首尾与当前页附近。 */
function pagerItems(page: number, total: number): Array<number | 'gap'> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const items: Array<number | 'gap'> = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(total - 1, page + 1);
  if (start > 2) items.push('gap');
  for (let index = start; index <= end; index++) items.push(index);
  if (end < total - 1) items.push('gap');
  items.push(total);
  return items;
}
