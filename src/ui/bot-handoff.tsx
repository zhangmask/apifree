import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { BouncyAccordion } from './components/motion/bouncy-accordion';
import { Button } from './components/motion/button/base';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from './components/motion/card';
import { useCopy } from './lib/hooks/use-copy';
import type { PublicComponents } from './contracts';

/** 记一笔「谁在哪儿点了还没开放的入口」。失败就算了，不能让按钮卡住。 */
function trackClick(target: string) {
  const token = localStorage.getItem('apifree_token');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  return fetch('/api/track', {
    method: 'POST', headers,
    body: JSON.stringify({ target, page: location.pathname + location.search, locale: document.documentElement.lang === 'en' ? 'en' : 'zh' })
  }).then(response => response.json()).catch(() => null);
}

export function BotHandoff({ locale, message, archiveHref, queryHref, feedHref }: PublicComponents['botHandoff']) {
  const t = (zh: string, en: string) => locale === 'en' ? en : zh;
  const text = `${message}\n\n${t('档案', 'Listings')} ${archiveHref}\n${t('数据链接', 'Data link')} ${queryHref}`;
  const [copyFailed, setCopyFailed] = useState(false);
  const { copied, copy } = useCopy({ onCopy: async () => {
    setCopyFailed(false);
    try { await navigator.clipboard.writeText(text); }
    catch (error) { setCopyFailed(true); throw error; }
  } });

  /* 开发者接入：查询接口不开放，只给站点索引和 RSS。
     按钮一点就记一笔有多少人在等，同时给出一段可以直接粘给 AI 的话，点了复制就变成「已复制」。 */
  const origin = typeof location === 'undefined' ? '' : location.origin;
  const devText = t(
    `洞犀收录 AI 赛事、API 福利与开发者工具。请先读索引 ${origin}/llms.txt 了解全站结构，再用 ${origin}/feed.xml 订阅更新；需要某一条的细节时，再去抓它对应的条目页。`,
    `Rhinoloot indexes AI competitions, API credits and developer tools. Read the index at ${origin}/llms.txt first, then follow updates at ${origin}/feed.xml; fetch a listing page only when you need its details.`
  );
  const [devCopied, setDevCopied] = useState(false);
  const copyDev = async () => {
    try { await navigator.clipboard.writeText(devText); setDevCopied(true); } catch { /* 没有剪贴板权限就保持原样 */ }
  };

  return <div className="bot-handoff">
    <Card className="bot-message-card">
      <CardHeader><CardTitle as="h2">{t('发给 AI 的话', 'Message for your AI')}</CardTitle></CardHeader>
      <CardContent><p className="bot-message">{message}</p>
        {copyFailed && <div className="bot-copy-error">
          <p role="status">{t('可以选中下方的完整内容手动复制。', 'Select the full message below to copy it manually.')}</p>
          <textarea rows={5} readOnly value={text} aria-label={t('完整复制内容', 'Full message')} />
        </div>}
      </CardContent>
      <CardFooter className="bot-message-actions">
        <Button type="button" onClick={() => void copy()}>
          {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
          {copied ? t('已复制', 'Copied') : t('复制给我的 AI', 'Copy for my AI')}
        </Button>
        <span className="muted" role="status">{copied ? t('粘贴到对话里，再补上你想找什么。', 'Paste it into your chat and add what you want to find.') : ''}</span>
      </CardFooter>
    </Card>
    <BouncyAccordion
      onValueChange={value => { if (value === 'developer') void trackClick('developer'); }}
      items={[{
        id: 'developer', title: t('开发者接入', 'Developer access'),
        description: <div className="bot-developer">
          <p className="bot-developer-note">{t('查询接口暂不开放，站点索引和 RSS 可以直接抓。', 'The listings API is not public yet. The site index and the RSS feed are.')}</p>
          <pre className="bot-developer-text">{devText}</pre>
          <div className="bot-developer-actions">
            <Button type="button" onClick={() => void copyDev()}>
              {devCopied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
              {devCopied ? t('已复制', 'Copied') : t('复制这段话', 'Copy this')}
            </Button>
            <ul className="bot-developer-links">
              <li><a className="link" href="/llms.txt">{t('站点索引', 'Site index')}</a></li>
              <li><a className="link" href={feedHref}>{t('RSS 订阅', 'RSS feed')}</a></li>
            </ul>
          </div>
        </div>,
      }]} />
  </div>;
}
