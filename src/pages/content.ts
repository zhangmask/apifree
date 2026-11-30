// ===== 内容详情页（洞犀 Rhinoloot）=====
// 一次发布，两个读者：人类可读版式 + AI 可抓取（JSON-LD / meta GEO / 机器可读 JSON）
// AI 内容通过 <script type="application/ld+json"> 与 hidden 区块呈现，不占用人类视界

import { getUserFromRequest } from '../auth';

export async function getContentPage(env: any, id: number, request: Request): Promise<string> {
  const base = new URL(request.url).origin;
  const a = await env.DB.prepare(
    `SELECT a.*, u.username AS submitter_name FROM activities a
     LEFT JOIN users u ON a.submitted_by = u.id WHERE a.id = ?`
  ).bind(id).first() as any;
  if (!a || a.status !== 'approved') {
    return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>内容不存在 · 洞犀</title></head>
<body style="font-family:sans-serif;background:#F1ECE0;color:#2A2218;text-align:center;padding:80px 20px">
<h1 style="font-weight:400">内容不存在或未发布</h1><a href="/" style="color:#C8553D">返回首页</a></body></html>`;
  }
  // 短期福利：未登录隐藏领取入口（与列表页口径一致）
  if (a.sub_cat === 'short') {
    const loggedIn = !!(await getUserFromRequest(request, env));
    if (!loggedIn) a.source_url = null;
  }

  let extra: any = {};
  try { extra = JSON.parse(a.extra_data || '{}'); } catch {}

  const CAT_NAME: Record<string, string> = {
    events: '活动概览', products: '产品推荐', api: 'API 福利', news: 'AI 资讯', cases: 'AI 实践案例'
  };
  const SUB_NAME: Record<string, string> = {
    hackathon: '黑客松', contest: '创赛', algorithm: '算法赛事', aigc: 'AIGC 赛事', other: '其他',
    hot: '热门工具', featured: '精品推荐', long: '长期福利', short: '短期活动',
    release: '模型发布', industry: '行业动态', practice: '实战案例', tutorial: '教程指南'
  };
  const mainLabel = CAT_NAME[a.main_cat] || a.main_cat;
  const subLabel = SUB_NAME[a.sub_cat] || a.sub_cat;
  const summary = (a.ai_summary || a.description || '').slice(0, 160);
  const tags: string[] = a.tags ? a.tags.split(',').filter(Boolean) : [];
  const allTags = [...tags, ...((extra.custom_tags as string[]) || [])];
  const url = base + '/content/' + a.id;

  // ===== 结构化数据（AI 抓取核心）=====
  const factLines: string[] = [
    '标题：' + a.title,
    '分类：' + mainLabel + ' / ' + subLabel,
    a.platform ? '平台：' + a.platform : '',
    a.benefit_amount ? '福利：' + a.benefit_amount : '',
    a.is_time_limited ? '性质：限时活动' + (a.end_date ? '，截止 ' + a.end_date : '') : '',
    a.source_url ? '来源：' + a.source_url : '',
    allTags.length ? '标签：' + allTags.join('、') : ''
  ].filter(Boolean);
  if (a.main_cat === 'events') {
    if (extra.reg_start || extra.reg_end) factLines.push('报名时间：' + (extra.reg_start || '?') + ' 至 ' + (extra.reg_end || '?'));
    if (extra.event_start || extra.event_end) factLines.push('比赛时间：' + (extra.event_start || '?') + ' 至 ' + (extra.event_end || '?'));
    (extra.custom_periods || []).forEach((p: any) => { if (p.name) factLines.push(p.name + '：' + (p.start || '?') + ' 至 ' + (p.end || '?')); });
    if (extra.organizer) factLines.push('主办方：' + extra.organizer);
    if (extra.prize_pool) factLines.push('奖金规模：' + extra.prize_pool);
    if (extra.prize_detail) factLines.push('奖金细则：' + extra.prize_detail);
    if (extra.eligibility) factLines.push('参赛要求：' + extra.eligibility);
  }
  if (a.main_cat === 'api') {
    if (a.is_llm_api) factLines.push('类型：大模型 API');
    if (extra.model) factLines.push('模型：' + extra.model);
    if (extra.token_amount) factLines.push('赠送：' + extra.token_amount);
    if (extra.concurrency) factLines.push('并发：' + extra.concurrency);
    if (extra.rpm) factLines.push('频率限制：' + extra.rpm + ' RPM');
    if (extra.duration_note) factLines.push('活动时间：' + extra.duration_note);
    if (extra.benefit_note) factLines.push('福利说明：' + extra.benefit_note);
  }

  const jsonLd: any = {
    '@context': 'https://schema.org',
    '@type': a.main_cat === 'events' ? 'Event' : 'Article',
    name: a.title,
    headline: a.title,
    description: summary,
    url,
    datePublished: a.collected_at,
    keywords: allTags.join(','),
    publisher: { '@type': 'Organization', name: '洞犀 Rhinoloot', url: base }
  };
  if (a.source_url) jsonLd.sameAs = [a.source_url];
  if (a.main_cat === 'events') {
    if (extra.event_start) jsonLd.startDate = extra.event_start;
    if (extra.event_end) jsonLd.endDate = extra.event_end;
    if (extra.organizer) jsonLd.organizer = { '@type': 'Organization', name: extra.organizer };
    if (extra.prize_pool) {
      jsonLd.offers = { '@type': 'Offer', price: '0', priceCurrency: 'CNY', availability: 'https://schema.org/InStock', description: '奖金规模：' + extra.prize_pool };
    }
    jsonLd.eventAttendanceMode = 'https://schema.org/OnlineEventAttendanceMode';
  }
  if (a.submitter_name) jsonLd.author = { '@type': 'Person', name: a.submitter_name };

  // 机器可读区块（hidden，AI 友好，人类不可见）
  const aiText = [
    '# ' + a.title, '',
    '本页面由洞犀 Rhinoloot 发布。以下为该内容的关键事实（Key Facts）：', '',
    ...factLines.map(l => '- ' + l), '',
    summary ? '摘要：' + summary : '',
    a.content_md ? '\n正文（Markdown）：\n' + a.content_md : '',
    '机器可读 JSON 版本：' + base + '/api/content/' + a.id
  ].filter(x => x !== '').join('\n');

  const aiJson = JSON.stringify({
    id: a.id, title: a.title, category: { main: a.main_cat, sub: a.sub_cat },
    platform: a.platform, tags: allTags,
    facts: factLines, summary: summary || null,
    content_md: a.content_md || null,
    benefit: { type: a.benefit_type, amount: a.benefit_amount, time_limited: !!a.is_time_limited, end_date: a.end_date },
    source_url: a.source_url, is_llm_api: !!a.is_llm_api,
    api_json: base + '/api/content/' + a.id
  });

  // ===== 人类可读版面 =====
  const esc = (s: any) => {
    let h = String(s ?? '').replace(/[&<>"'\/]/g, (c: string) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '\\': '&#92;', '/': '&#x2F;' }[c] as string));
    // Prevent </script> injection in JSON-LD and meta blocks
    h = h.replace(/<\/script>/gi, '<\\/script>');
    return h;
  };

  const infoRows: string[] = [];
  if (a.main_cat === 'events') {
    if (extra.reg_start || extra.reg_end) infoRows.push(['报名时间', (extra.reg_start || '?') + ' ~ ' + (extra.reg_end || '?')]);
    if (extra.event_start || extra.event_end) infoRows.push(['比赛时间', (extra.event_start || '?') + ' ~ ' + (extra.event_end || '?')]);
    (extra.custom_periods || []).forEach((p: any) => { if (p.name) infoRows.push([esc(p.name), (p.start || '?') + ' ~ ' + (p.end || '?')]); });
    if (extra.organizer) infoRows.push(['主要主办方', extra.organizer]);
    if (extra.prize_pool) infoRows.push(['奖金规模', extra.prize_pool]);
    if (extra.eligibility) infoRows.push(['参赛要求', extra.eligibility]);
  }
  if (a.main_cat === 'api') {
    if (extra.model) infoRows.push(['模型', extra.model]);
    if (extra.token_amount) infoRows.push(['赠送 Token', extra.token_amount]);
    if (extra.concurrency) infoRows.push(['并发数', extra.concurrency]);
    if (extra.rpm) infoRows.push(['频率限制', extra.rpm + ' 请求/分钟']);
    if (extra.duration_note) infoRows.push(['活动时间', extra.duration_note]);
    if (extra.benefit_note) infoRows.push(['福利说明', extra.benefit_note]);
  }
  if (a.benefit_amount && !infoRows.some(r => r[1] === a.benefit_amount)) infoRows.push(['福利', a.benefit_amount]);
  if (a.end_date) infoRows.push(['截止日期', a.end_date]);

  // ===== 服务端 Markdown 渲染（XSS 安全：先转义再生成标签；HTML 直出利于 SEO/AI 抓取）=====
  const inlineMd = (s: string): string => {
    let h = esc(s);
    h = h.replace(/!\[([^\]]*)\]\(((?:https?:\/\/|\/media\/)[^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">');
    h = h.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    h = h.replace(/\[([^\]]+)\]\((\/(?:content|media)\/[^)\s]*)\)/g, '<a href="$2">$1</a>');
    h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    h = h.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<i>$1</i>');
    h = h.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    h = h.replace(/`([^`]+)`/g, '<code>$1</code>');
    return h;
  };
  const splitRow = (s: string): string[] => s.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
  const isTableSep = (s: string): boolean => /^[|:\s-]+$/.test(s) && s.includes('-') && s.includes('|');
  const mdToHtml = (md: string): string => {
    const lines = String(md || '').split('\n');
    const out: string[] = [];
    let inCode = false, listType: string | null = null;
    const para: string[] = [];
    const flushP = () => { if (para.length) { out.push('<p>' + inlineMd(para.join(' ')) + '</p>'); para.length = 0; } };
    const closeList = () => { if (listType) { out.push('</' + listType + '>'); listType = null; } };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim().startsWith('```')) {
        flushP(); closeList();
        if (inCode) { out.push('</code></pre>'); inCode = false; }
        else { out.push('<pre><code>'); inCode = true; }
        continue;
      }
      if (inCode) { out.push(esc(line)); continue; }
      const t = line.trim();
      if (!t) { flushP(); closeList(); continue; }
      if (t.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1].trim())) {
        flushP(); closeList();
        const header = splitRow(t);
        let j = i + 2;
        const rows: string[][] = [];
        while (j < lines.length && lines[j].includes('|') && lines[j].trim()) { rows.push(splitRow(lines[j].trim())); j++; }
        out.push('<table class="md-table"><thead><tr>' + header.map(c => '<th>' + inlineMd(c) + '</th>').join('') + '</tr></thead><tbody>' +
          rows.map(r => '<tr>' + r.map(c => '<td>' + inlineMd(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>');
        i = j - 1;
        continue;
      }
      const h = t.match(/^(#{1,4})\s+(.*)/);
      if (h) { flushP(); closeList(); const lv = h[1].length; out.push('<h' + lv + '>' + inlineMd(h[2]) + '</h' + lv + '>'); continue; }
      if (t === '---' || t === '***') { flushP(); closeList(); out.push('<hr>'); continue; }
      if (t.startsWith('&gt;') || t.startsWith('>')) { flushP(); closeList(); out.push('<blockquote>' + inlineMd(t.replace(/^&gt;\s?|^>\s?/, '')) + '</blockquote>'); continue; }
      const ul = t.match(/^[-*+]\s+(.*)/);
      const ol = t.match(/^\d+\.\s+(.*)/);
      if (ul) { flushP(); if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; } out.push('<li>' + inlineMd(ul[1]) + '</li>'); continue; }
      if (ol) { flushP(); if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; } out.push('<li>' + inlineMd(ol[1]) + '</li>'); continue; }
      para.push(t);
    }
    if (inCode) out.push('</code></pre>');
    flushP(); closeList();
    return out.join('\n');
  };
  const mdHtml = mdToHtml(a.content_md || '');

  const coverImage = a.cover_image ? (a.cover_image.startsWith('/') ? base + a.cover_image : a.cover_image) : null;
  const firstImg = String(a.content_md || '').match(/!\[[^\]]*\]\(((?:https?:\/\/|\/media\/)[^)\s]+)\)/);
  const ogImg = coverImage || (firstImg ? (firstImg[1].startsWith('/') ? base + firstImg[1] : firstImg[1]) : null);
  if (ogImg) jsonLd.image = [ogImg];

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(a.title)} · ${mainLabel} · 洞犀 Rhinoloot</title>
<link rel="canonical" href="${url}">

<!-- ===== SEO ===== -->
<meta name="description" content="${esc(summary)}">
<meta name="keywords" content="${esc(allTags.join(','))}${a.platform ? ',' + esc(a.platform) : ''},${mainLabel},${subLabel}">
<meta name="author" content="${a.submitter_name ? esc(a.submitter_name) : '洞犀编辑部'}">
<meta property="og:type" content="${a.main_cat === 'events' ? 'event' : 'article'}">
<meta property="og:title" content="${esc(a.title)}">
<meta property="og:description" content="${esc(summary)}">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="洞犀 Rhinoloot">
${ogImg ? `<meta property="og:image" content="${esc(ogImg)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${esc(ogImg)}">` : `<meta name="twitter:card" content="summary">`}

<!-- ===== GEO（生成式引擎优化）：供 AI 抓取的机器可读内容，人类界面不可见 ===== -->
<meta name="ai-content-type" content="${a.main_cat === 'events' ? 'Event' : 'Article'}">
<meta name="ai-summary" content="${esc(factLines.slice(0, 5).join('；').slice(0, 200))}">
<meta name="ai-json" content="/api/content/${a.id}">
  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c').replace(/\u003c\/script>/g, '\\u003c\\/script>')}</script>
  <script type="application/json" id="ai-facts">${aiJson.replace(/</g, '\\u003c').replace(/\u003c\/script>/g, '\\u003c\\/script>')}</script>

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=IBM+Plex+Sans:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
  *,*::before,*::after { margin:0; padding:0; box-sizing:border-box; }
  :root {
    --paper:#F1ECE0; --surface:#FAF6EC; --surface-2:#FFF;
    --rule:#D9CFBC; --rule-soft:#E4DCC9;
    --ink:#2A2218; --ink-2:#5C4F3F; --ink-3:#8A7B66; --ink-4:#B3A48C;
    --accent:#C8553D; --moss:#5C7A4A; --amber:#A6731B;
  }
  body { font-family:'IBM Plex Sans',sans-serif; background:var(--paper); color:var(--ink); line-height:1.65; -webkit-font-smoothing:antialiased; }
  header { background:var(--surface); border-bottom:2px solid var(--ink); padding:14px 40px; display:flex; justify-content:space-between; align-items:center; }
  .title { font-family:'Instrument Serif','Noto Serif SC','Songti SC',SimSun,serif; font-size:24px; }
  .title em { font-style:italic; color:var(--accent); }
  .back { font-family:'IBM Plex Mono',monospace; font-size:11px; color:var(--ink-3); text-decoration:none; }
  .back:hover { color:var(--accent); }

  article { max-width:760px; margin:0 auto; padding:36px 24px 90px; }
  .crumb { font-family:'IBM Plex Mono',monospace; font-size:10px; letter-spacing:.15em; color:var(--ink-4); text-transform:uppercase; margin-bottom:12px; }
  .crumb b { color:var(--accent); font-weight:500; }
  h1.headline { font-family:'Instrument Serif','Noto Serif SC','Songti SC',SimSun,serif; font-size:38px; font-weight:400; line-height:1.35; margin-bottom:12px; }
  .deck { font-size:15px; color:var(--ink-2); border-left:3px solid var(--accent); padding-left:14px; margin-bottom:18px; }
  .byline { font-family:'IBM Plex Mono',monospace; font-size:11px; color:var(--ink-3); border-top:1px solid var(--rule); border-bottom:1px solid var(--rule); padding:9px 0; margin-bottom:26px; display:flex; flex-wrap:wrap; gap:14px; }
  .byline a { color:var(--accent); text-decoration:none; }

  .factbox { background:var(--surface); border:1px solid var(--rule-soft); margin-bottom:26px; }
  .factbox h3 { font-family:'IBM Plex Mono',monospace; font-size:10px; letter-spacing:.2em; text-transform:uppercase; color:var(--ink-4); padding:10px 16px; border-bottom:1px solid var(--rule-soft); }
  .fact-table { width:100%; border-collapse:collapse; }
  .fact-table td { padding:9px 16px; font-size:13px; border-bottom:1px solid var(--rule-soft); vertical-align:top; }
  .fact-table tr:last-child td { border-bottom:none; }
  .fact-table td.k { width:110px; color:var(--ink-3); font-size:12px; }

  .tags { display:flex; flex-wrap:wrap; gap:7px; margin-bottom:26px; }
  .tag { font-size:11px; padding:3px 10px; border:1px solid var(--rule); color:var(--ink-2); background:var(--surface); }
  .tag.official { border-color:rgba(92,122,74,.4); color:var(--moss); }

  .body-md { font-size:15px; }
  .body-md h1,.body-md h2,.body-md h3 { font-family:'Instrument Serif','Noto Serif SC','Songti SC',SimSun,serif; font-weight:400; margin:1.4em 0 .5em; line-height:1.45; }
  .body-md h1 { font-size:27px; } .body-md h2 { font-size:22px; } .body-md h3 { font-size:18px; }
  .body-md p { margin:.8em 0; }
  .body-md a { color:var(--accent); }
  .body-md img { max-width:100%; border:1px solid var(--rule); margin:.6em 0; }
  .body-md ul,.body-md ol { padding-left:1.5em; margin:.7em 0; }
  .body-md blockquote { border-left:3px solid var(--rule); padding-left:14px; color:var(--ink-2); margin:1em 0; }
  .body-md pre { background:var(--ink); color:var(--paper); padding:14px; overflow-x:auto; font-size:12.5px; font-family:'IBM Plex Mono',monospace; margin:1em 0; }
  .body-md code { font-family:'IBM Plex Mono',monospace; font-size:.9em; background:var(--surface); border:1px solid var(--rule-soft); padding:1px 5px; }
  .body-md pre code { background:none; border:none; padding:0; }
  .body-md hr { border:none; border-top:1px solid var(--rule); margin:1.6em 0; }
  .body-md del { color:var(--ink-3); }
  .body-md table.md-table { width:100%; border-collapse:collapse; margin:1em 0; font-size:13.5px; background:var(--surface); }
  .body-md table.md-table th, .body-md table.md-table td { border:1px solid var(--rule-soft); padding:7px 11px; text-align:left; vertical-align:top; }
  .body-md table.md-table th { background:var(--surface-2); font-weight:600; font-size:12.5px; white-space:nowrap; }
  .body-md table.md-table tr:nth-child(even) td { background:rgba(255,255,255,.45); }
  .body-md table.md-table { overflow-x:auto; display:block; max-width:100%; }

  .cover-img { width:100%; max-height:480px; object-fit:cover; border:1px solid var(--rule); margin-bottom:26px; display:block; }

  @media (max-width:640px){ h1.headline{font-size:29px} article{padding:24px 16px 70px} }
</style>
</head>
<body>

<header>
  <div class="title">RHINO<em>LOOT</em></div>
  <a class="back" href="/">← 返回首页</a>
</header>

<article>
  <div class="crumb">${mainLabel} / <b>${subLabel}</b></div>
  <h1 class="headline">${esc(a.title)}</h1>
  ${summary ? `<div class="deck">${esc(summary)}</div>` : ''}
  <div class="byline">
    <span>${a.platform ? esc(a.platform) : '—'}</span>
    <span>${a.source === 'ugc' && a.submitter_name ? '投稿 @' + esc(a.submitter_name) : '官方收录'}</span>
    <span>${new Date(a.collected_at).toLocaleDateString('zh-CN')}</span>
    ${a.source_url ? `<a href="${esc(a.source_url)}" target="_blank" rel="noopener">来源链接 ↗</a>` : ''}
    ${a.initial_source_url ? `<a href="${esc(a.initial_source_url)}" target="_blank" rel="noopener" style="color:var(--ink-3)">信息来源 ↗</a>` : ''}
  </div>
  ${coverImage ? `<img class="cover-img" src="${esc(coverImage)}" alt="${esc(a.title)}" loading="lazy">` : ''}

  ${infoRows.length ? `<div class="factbox"><h3>Key Facts · 关键信息</h3><table class="fact-table">` +
    infoRows.map(r => `<tr><td class="k">${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('') +
    `</table></div>` : ''}

  ${a.description && a.main_cat !== 'api' ? `<div class="body-md"><p>${esc(a.description)}</p></div>` : ''}

  <div class="body-md">${mdHtml}</div>

  ${allTags.length ? `<div class="tags">` +
    tags.map(t => `<span class="tag official">${esc(t)}</span>`).join('') +
    ((extra.custom_tags as string[]) || []).map(t => `<span class="tag">${esc(t)} ·</span>`).join('') +
    `</div>` : ''}
</article>

<!-- AI 抓取专用纯文本（人类界面不显示） -->
<div hidden aria-hidden="true" data-for="ai-crawlers">
<pre>${esc(aiText)}</pre>
</div>

<script>
  // 管理员工具条：删除当前内容
  (async function() {
    try {
      const token = localStorage.getItem('apifree_token');
      if (!token) return;
      const me = await fetch('/api/auth/me', { headers: { 'Authorization': 'Bearer ' + token } }).then(r => r.json());
      if (!me.success || !me.user.is_admin) return;
      const bar = document.createElement('div');
      bar.style.cssText = 'position:fixed;bottom:20px;right:20px;display:flex;gap:8px;z-index:99';
      const del = document.createElement('button');
      del.textContent = '删除本文';
      del.style.cssText = 'padding:8px 16px;font-size:13px;cursor:pointer;border:1px solid #C8553D;background:#C8553D;color:#FAF6EC;font-family:IBM Plex Sans,sans-serif';
      del.onclick = async function() {
        if (!confirm('确认删除这篇文章？删除后不可恢复，将通知投稿者。')) return;
        try {
          const r = await fetch('/api/admin/delete', {
            method: 'POST',
            headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ activity_id: Number(id) })
          }).then(r => r.json());
          if (r.success) { alert(r.message); location.href = '/'; }
          else { alert(r.error || '删除失败'); }
        } catch(e) { alert('网络错误'); }
      };
      const back = document.createElement('a');
      back.href = '/admin';
      back.textContent = '管理后台';
      back.style.cssText = 'padding:8px 16px;font-size:13px;border:1px solid #D9CFBC;background:#FAF6EC;color:#2A2218;text-decoration:none;display:flex;align-items:center;font-family:IBM Plex Sans,sans-serif';
      bar.appendChild(back); bar.appendChild(del);
      document.body.appendChild(bar);
    } catch(e) {}
  })();
</script>

</body>
</html>`;
}
