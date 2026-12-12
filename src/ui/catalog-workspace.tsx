import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { ArrowRight, Bot } from 'lucide-react';
import Archive from './archive';
import { Button, ButtonLink } from './components/motion/button/base';
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from './components/motion/card';
import { Pagination } from './components/motion/pagination';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/motion/tabs';
import CatalogFilters from './filters';
import type { CatalogView } from './contracts';

export function CatalogWorkspace({ initialView }: { initialView: CatalogView }) {
  const [view, setView] = useState(initialView);
  const [loading, setLoading] = useState(false);
  const [failedHref, setFailedHref] = useState('');
  const requestRef = useRef<AbortController | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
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
      if (!response.ok) throw new Error(`Catalog request: ${response.status}`);
      const next: CatalogView = await response.json();
      if (request.signal.aborted) return;
      if (!fromHistory && next.href !== window.location.pathname + window.location.search) {
        window.history.pushState(null, '', next.href);
      }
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

  return <section className="browse" id="browse" aria-labelledby="browse-title">
    <div className="browse-head">
      <div><Heading id="browse-title" ref={headingRef}>{view.title}</Heading>{view.description && <p className="muted">{view.description}</p>}</div>
      {view.exchangeHref && <ButtonLink variant="outline" href={view.exchangeHref} data-track="exchange">{t('Token 交换', 'Token exchange')} ↗</ButtonLink>}
    </div>
    <Tabs value={view.active} variant="pill" className="catalog-tabs" onValueChange={value => {
      const target = view.tabs.find(tab => tab.value === value);
      if (target && (value !== view.active || loading)) void navigate(value === view.active ? view.href : target.href);
    }} labels={english ? undefined : { scrollLeft: '向左滚动分类', scrollRight: '向右滚动分类' }}>
      <CatalogFilters {...view.filters} navigate={navigate} categories={
        <TabsList aria-label={t('档案类型', 'Listing categories')} data-component-source="beui-tabs">
          {view.tabs.map(tab => <TabsTrigger key={tab.value} value={tab.value}>{tab.label}</TabsTrigger>)}
        </TabsList>
      } />
      {failedHref && <p className="filter-warning" role="alert">
        {t('暂时无法更新档案。', 'Could not update the listings.')} <Button variant="ghost" size="sm" type="button" onClick={() => void navigate(failedHref)}>{t('重试', 'Retry')}</Button>
      </p>}
      <div aria-busy={loading}>
        <TabsContent value={view.active} key={view.href} className="catalog-results mt-0">
          <div className="results-line"><span role="status">{t(`${view.count} 条档案`, `${view.count} ${view.count === 1 ? 'listing' : 'listings'}`)}</span>
            <div className="results-actions">
              <ButtonLink href={view.botHref} variant="secondary" size="sm"><Bot size={15} aria-hidden />{t('交给 Bot', 'Send to a bot')}</ButtonLink>
            </div>
          </div>
          {view.cards.length ? <Archive locale={view.locale} cards={view.cards} /> : <Card>
            <CardHeader>
              <CardTitle as="h3">{t('没有匹配的档案', 'No matching listings')}</CardTitle>
              <CardDescription>{t('调整筛选条件，或查看其他分类。', 'Change the filters or browse another category.')}</CardDescription>
            </CardHeader>
            <CardFooter><ButtonLink variant="outline" href={view.resetHref} onClick={event => followPage(event, view.resetHref)}>{t('重置筛选', 'Reset filters')}</ButtonLink></CardFooter>
          </Card>}
          {view.landing && view.nextHref && <div className="pagination"><ButtonLink href={view.nextHref} variant="outline">{t('浏览全部档案', 'Browse all listings')} <ArrowRight size={15} aria-hidden /></ButtonLink></div>}
          {!view.landing && view.pageCount > 1 && <div className="pagination">
            <Pagination totalPages={view.pageCount} page={view.page} siblings={0} getHref={pageHref}
              labels={english ? undefined : { label: '分页', previous: '上一页', next: '下一页', back: '往前 {count} 页', forward: '往后 {count} 页', page: '第 {page} 页' }}
              onPageChange={page => {
              headingRef.current?.scrollIntoView();
              void navigate(pageHref(page));
            }} />
          </div>}
        </TabsContent>
      </div>
    </Tabs>
  </section>;
}
