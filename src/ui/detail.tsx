import { useEffect, useState } from 'react';
import { ArrowUpRight, ListChecks, ShieldCheck, X } from 'lucide-react';
import { ListingStatus } from './archive';
import { BouncyAccordion } from './components/motion/bouncy-accordion';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from './components/motion/breadcrumb';
import { Button, ButtonLink } from './components/motion/button/base';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from './components/motion/card';
import { Drawer } from './components/motion/drawer';
import type { ClaimInfo, ListingDetail } from './contracts';

const lockedClaim: ClaimInfo = { officialUrl: null, originalUrl: null, steps: [] };

function FactList({ rows }: { rows: [string, string][] }) {
  return <dl className="facts">
    {rows.map(([label, value], i) => <div key={`${label}-${i}`}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

export function Detail({ id, kind, locale, title, summary, platform, state, status, value, sponsor, published, submitter, path, subcategory, facts, requirements, claim: initialClaim, usage, locked, officialLabel, loginHref }: ListingDetail) {
  const [claim, setClaim] = useState(initialClaim);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const t = (zh: string, en: string) => locale === 'en' ? en : zh;
  const guideLabel = state === 'ended' ? t('参与说明', 'Listing guide') : kind === 'events' ? t('报名指南', 'Registration guide') : t('领取指南', 'Claim guide');
  const closeLabel = t('关闭指南', 'Close guide');
  const hasGuide = claim.steps.length > 0 || ((kind === 'api' || kind === 'events') && (locked || claim.officialUrl || usage));
  const jsonHref = `/api/content/${id}`;

  useEffect(() => {
    if (!locked) return;
    let request: AbortController | undefined;
    function readClaim() {
      request?.abort();
      const token = localStorage.getItem('apifree_token');
      if (!token) {
        // 官方入口对未登录也开放，清空时只清掉「领取步骤」，入口链接保留
        setClaim({ ...lockedClaim, officialUrl: initialClaim.officialUrl, originalUrl: initialClaim.originalUrl });
        setDrawerOpen(false);
        return;
      }
      const controller = request = new AbortController();
      void fetch(jsonHref, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal }).then(async response => {
        if (!response.ok) return;
        const { data } = await response.json<{ data: { claim: { official_url: string | null; steps: string[] } } }>();
        if (!controller.signal.aborted) setClaim({ officialUrl: data.claim.official_url, steps: data.claim.steps, originalUrl: initialClaim.originalUrl });
      }).catch(() => {});
    }
    if (localStorage.getItem('apifree_token')) readClaim();
    window.addEventListener('rhinoloot:session', readClaim);
    return () => {
      window.removeEventListener('rhinoloot:session', readClaim);
      request?.abort();
    };
  }, [initialClaim, jsonHref, locked]);

  const officialLink = claim.officialUrl && <ButtonLink data-official="1" href={claim.officialUrl} target="_blank" rel="noopener noreferrer" className="detail-btn detail-btn-primary">
    {officialLabel}<ArrowUpRight size={16} aria-hidden />
  </ButtonLink>;

  return <>
    <Breadcrumb aria-label={t('当前位置', 'Breadcrumb')} className="detail-breadcrumb">
      <BreadcrumbList>
        {path.map((link, index) => <BreadcrumbItem key={link.href}>
          {index > 0 && <BreadcrumbSeparator />}
          <BreadcrumbLink href={link.href}>{link.label}</BreadcrumbLink>
        </BreadcrumbItem>)}
        <BreadcrumbItem><BreadcrumbSeparator /><BreadcrumbPage>{subcategory}</BreadcrumbPage></BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
    <Card className="detail-hero">
      <CardHeader>
        <div className="entry-meta"><span>{platform}</span><ListingStatus state={state} label={status} />
          {sponsor && <span className="badge badge-sponsor">{t('赞助内容', 'Sponsored')} · {sponsor}</span>}
          {published && <time dateTime={published.iso}>{published.text}</time>}
          {submitter && <span>{t('投稿', 'Submitted by')} {submitter}</span>}
        </div>
        <h1>{title}</h1>
        {summary && <CardDescription className="detail-summary">{summary}</CardDescription>}
      </CardHeader>
      {(value || facts.length > 0) && <CardContent className="detail-key-facts">
        {value && <strong className="metric">{value}</strong>}
        <FactList rows={facts} />
      </CardContent>}
      <CardFooter className="detail-ctas">
        {officialLink || <span className="muted">{t('暂未收录官方入口', 'No official link yet')}</span>}
        {hasGuide && <Button type="button" className="detail-btn" onClick={() => setDrawerOpen(true)}>{guideLabel}</Button>}
        {locked && loginHref && <a className="link detail-cta-login" href={loginHref}>{t('登录后可看领取步骤与 Bot 指令', 'Sign in for the steps and bot checklist')}</a>}
      </CardFooter>
    </Card>
    {(requirements.length > 0 || claim.originalUrl) && <section className="detail-rules" aria-labelledby="detail-rules-title">
      <h2 id="detail-rules-title">{t('参与条件与来源', 'Requirements and sources')}</h2>
      <BouncyAccordion defaultValue={requirements.length ? 'requirements' : 'source'} items={[
        ...(requirements.length ? [{ id: 'requirements', title: t('资格与限制', 'Eligibility and limits'), icon: <ShieldCheck />, description: <FactList rows={requirements} /> }] : []),
        ...(claim.originalUrl ? [{ id: 'source', title: t('初始线索', 'Discovery source'), icon: <ListChecks />,
          description: <a className="link" href={claim.originalUrl} target="_blank" rel="noopener noreferrer">{t('打开原始来源', 'Open the original source')} ↗</a> }] : []),
      ]} />
    </section>}
    <Drawer open={drawerOpen} onOpenChange={setDrawerOpen} ariaLabel={guideLabel} labels={{ close: closeLabel }} className="claim-drawer">
      <div className="claim-panel" data-drawer-no-drag>
        <div className="claim-panel-heading"><h2>{guideLabel}</h2>
          <Button type="button" size="icon" variant="ghost" aria-label={closeLabel} onClick={() => setDrawerOpen(false)}><X size={19} aria-hidden /></Button>
        </div>
        <p className="muted">{title}</p>
        {claim.steps.length > 0 ? <ol>{claim.steps.map((step, i) => <li key={i}>{step}</li>)}</ol> : <p className="muted">
          {locked && !claim.officialUrl ? t('登录后可查看领取步骤。', 'Sign in to view the claim steps.')
            : locked && claim.steps.length === 0 ? t('登录后可查看领取步骤与官方提示。', 'Sign in to view the claim steps and official tips.')
            : t('在官方页面核对最新的参与条件和操作步骤。', 'Check the official page for current requirements and instructions.')}
        </p>}
        {facts.length > 0 && <FactList rows={facts} />}
        {usage && <p>{usage}</p>}
        {officialLink}
      </div>
    </Drawer>
  </>;
}
