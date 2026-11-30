// ===== Web 首页（洞犀 Rhinoloot）=====
// 设计方向：报纸编辑风 · 左侧大类索引 + 顶部子类标签
// 极简收敛：细分栏线、衬线标题、暖米白纸面

export function getHomePage(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>洞犀 Rhinoloot · 免费资源指南</title>
<meta name="description" content="洞犀 Rhinoloot · 社区投稿、编辑审核的 AI 资源指南：黑客松与算法赛事、产品推荐、大模型 API 福利、AI 资讯与实践案例。">
<link rel="alternate" type="text/plain" href="/llms.txt">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=IBM+Plex+Sans:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  *,*::before,*::after { margin:0; padding:0; box-sizing:border-box; }

  :root {
    --paper: #F1ECE0;       /* 底纸 */
    --surface: #FAF6EC;     /* 卡面 */
    --surface-2: #FFFFFF;   /* hover/浮层 */
    --rule: #D9CFBC;        /* 分割线 */
    --rule-soft: #E4DCC9;   /* 软分割 */
    --ink: #2A2218;         /* 主墨 */
    --ink-2: #5C4F3F;       /* 次墨 */
    --ink-3: #8A7B66;       /* 弱墨 */
    --ink-4: #B3A48C;       /* 最弱 */
    --accent: #C8553D;      /* 赤陶红 */
    --amber: #A6731B;       /* 深琥珀 - 限时 */
    --moss: #5C7A4A;        /* 苔绿 - 官方 */
  }

  html { scroll-behavior: smooth; }
  body {
    font-family: 'IBM Plex Sans', sans-serif;
    background: var(--paper);
    color: var(--ink);
    line-height: 1.55;
    min-height: 100vh;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }

  /* ============ 顶栏 ============ */
  .masthead {
    background: var(--surface);
    border-bottom: 2px solid var(--ink);
  }
  .mast-inner {
    max-width: 1160px; margin: 0 auto;
    padding: 16px 40px;
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
  }
  .mast-brand {
    font-family: 'Instrument Serif', serif;
    font-size: 30px; font-weight: 400; letter-spacing: -.01em; line-height: 1;
    display: flex; align-items: baseline; gap: 12px;
  }
  .mast-brand em { font-style: italic; color: var(--accent); }
  .mast-brand .zh {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 12px; font-weight: 500; color: var(--ink-3);
    letter-spacing: .3em; border-left: 1px solid var(--rule); padding-left: 12px;
  }
  .mast-info {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px; color: var(--ink-3); letter-spacing: .04em; line-height: 1.7;
    display: flex; align-items: center; gap: 10px;
  }
  .mast-info .stat { color: var(--ink); font-weight: 600; font-size: 13px; }
  .actions { display: flex; gap: 6px; align-items: center; }
  .btn {
    font-family: 'IBM Plex Sans', sans-serif; font-size: 12px; font-weight: 500;
    padding: 7px 14px; cursor: pointer; letter-spacing: .02em;
    transition: all .15s; border: 1px solid var(--rule);
    background: var(--surface); color: var(--ink);
  }
  .btn:hover { border-color: var(--ink-2); background: var(--surface-2); }
  .btn-primary { background: var(--accent); color: var(--surface); border-color: var(--accent); }
  .btn-primary:hover { background: #B04830; border-color: #B04830; }

  /* ============ 主体布局：左栏 + 内容 ============ */
  .layout {
    max-width: 1160px; margin: 0 auto;
    padding: 0 40px;
    display: grid; grid-template-columns: 200px 1fr; gap: 0;
    align-content: start;
    min-height: calc(100vh - 180px);
  }

  /* 左侧大类索引 - 报纸版面导航 */
  .sidebar {
    border-right: 1px solid var(--rule);
    padding: 28px 20px 40px 0;
    position: sticky; top: 0; align-self: start;
    max-height: 100vh; overflow-y: auto;
  }
  .side-label {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 9px; color: var(--ink-4); letter-spacing: .2em;
    text-transform: uppercase; margin-bottom: 14px;
  }
  .nav-item {
    display: block; width: 100%; text-align: left;
    font-family: 'Instrument Serif', serif;
    font-size: 19px; font-weight: 400; color: var(--ink-3);
    background: none; border: none; cursor: pointer;
    padding: 7px 0; letter-spacing: .02em;
    border-bottom: 1px solid transparent;
    transition: color .15s;
  }
  .nav-item .idx {
    font-family: 'IBM Plex Mono', monospace; font-size: 10px;
    color: var(--ink-4); margin-right: 8px; vertical-align: 12%;
  }
  .nav-item:hover { color: var(--ink-2); }
  .nav-item.on { color: var(--ink); }
  .nav-item.on .idx { color: var(--accent); }
  .nav-item .cnt {
    font-family: 'IBM Plex Mono', monospace; font-size: 10px;
    color: var(--ink-4); margin-left: 6px; vertical-align: super;
  }
  .side-note {
    margin-top: 26px; padding-top: 16px; border-top: 1px solid var(--rule-soft);
    font-family: 'IBM Plex Mono', monospace; font-size: 10px;
    color: var(--ink-4); line-height: 1.9; letter-spacing: .03em;
  }
  .side-note a { color: var(--ink-3); text-decoration: none; border-bottom: 1px solid var(--rule); }
  .side-note a:hover { color: var(--accent); border-color: var(--accent); }

  /* 内容区 */
  .content { padding: 28px 0 80px 32px; min-width: 0; }

  /* 子类标签 - 报纸栏目条 */
  .subtabs {
    display: flex; gap: 0; flex-wrap: wrap;
    border-bottom: 1px solid var(--ink);
    margin-bottom: 4px;
  }
  .subtab {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 13px; font-weight: 500; letter-spacing: .04em;
    padding: 9px 18px 8px; background: none; border: none;
    color: var(--ink-3); cursor: pointer;
    border-bottom: 2px solid transparent; margin-bottom: -1px;
    transition: color .15s;
  }
  .subtab:hover { color: var(--ink-2); }
  .subtab.on { color: var(--ink); border-bottom-color: var(--accent); }
  .subtab .num {
    font-family: 'IBM Plex Mono', monospace; font-size: 10px;
    color: var(--ink-4); margin-left: 5px; vertical-align: super;
    padding-left: 2px;
  }
  .tagchips { display: flex; gap: 8px; flex-wrap: wrap; padding: 10px 0 2px; }
  .chip {
    font-family: 'IBM Plex Sans', sans-serif; font-size: 11.5px; font-weight: 500;
    padding: 4px 12px; border-radius: 999px; cursor: pointer;
    border: 1px solid var(--rule); background: var(--surface); color: var(--ink-2);
    transition: all .12s;
  }
  .chip:hover { color: var(--ink); border-color: var(--ink-4); }
  .chip.on { background: var(--accent); border-color: var(--accent); color: #fff; }

  .section-head {
    display: flex; align-items: baseline; justify-content: space-between;
    padding: 18px 0 8px;
  }
  .section-head h2 {
    font-family: 'Instrument Serif', serif;
    font-size: 26px; font-weight: 400; letter-spacing: -.005em;
  }
  .section-head h2 em { font-style: italic; color: var(--accent); }
  .section-meta {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px; color: var(--ink-3); letter-spacing: .04em;
  }

  /* 条目 */
  .entry {
    background: var(--surface);
    border: 1px solid var(--rule-soft);
    border-left: none; border-right: none;
    margin-bottom: 6px;
    animation: rise .28s ease;
  }
  @keyframes rise { from { transform: translateY(6px); opacity: .65; } to { transform: none; opacity: 1; } }
  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  .entry-main {
    display: grid; grid-template-columns: 44px 1fr auto auto;
    gap: 18px; padding: 15px 18px; align-items: start;
    cursor: pointer; transition: background .12s;
  }
  .entry-thumb { width: 132px; height: 84px; overflow: hidden; border-radius: 4px;
    border: 1px solid var(--rule); background: var(--surface-2); }
  .entry-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .entry-main:hover { background: var(--surface-2); }
  .entry.locked .entry-main { cursor: default; }
  .entry-num {
    font-family: 'IBM Plex Mono', monospace; font-size: 12px; font-weight: 500;
    color: var(--ink-4); padding-top: 3px; letter-spacing: .02em;
  }
  .entry-main:hover .entry-num { color: var(--accent); }
  .entry-body { min-width: 0; }
  .entry-tags { display: flex; align-items: center; gap: 8px; margin-bottom: 5px; flex-wrap: wrap; }
  .cat {
    font-family: 'IBM Plex Mono', monospace; font-size: 10px; font-weight: 500;
    text-transform: uppercase; letter-spacing: .08em; color: var(--ink-2);
  }
  .cat::before { content: '●'; margin-right: 4px; font-size: 7px; vertical-align: middle; color: var(--accent); }
  .platform { font-family: 'IBM Plex Sans', sans-serif; font-size: 11px; color: var(--ink-3); font-weight: 500; }
  .platform::before { content: '/ '; color: var(--ink-4); }
  .origin {
    font-family: 'IBM Plex Mono', monospace; font-size: 10px;
    padding: 1px 7px; border: 1px solid var(--rule); color: var(--ink-3); letter-spacing: .03em;
  }
  .origin.official { color: var(--moss); border-color: rgba(92,122,74,.3); background: rgba(92,122,74,.08); }
  .origin.ugc { color: var(--accent); border-color: rgba(200,85,61,.25); }
  .entry h3 {
    font-family: 'Instrument Serif', 'Noto Serif SC', 'Songti SC', SimSun, serif;
    font-size: 20px; font-weight: 400;
    line-height: 1.5; color: var(--ink); margin: 0 0 8px; letter-spacing: -.005em;
  }
  .limited-mark {
    font-family: 'IBM Plex Mono', monospace; font-size: 10px; color: var(--amber);
    vertical-align: middle; margin-left: 8px; letter-spacing: .06em; font-weight: 500;
    padding: 1px 6px; border: 1px solid rgba(166,115,27,.3); background: rgba(166,115,27,.08);
  }
  .entry-summary { font-size: 13px; color: var(--ink-2); line-height: 1.5; }

  .entry-expand { display: none; }
  .benefit {
    font-family: 'Instrument Serif', serif; font-size: 17px; font-style: italic;
    color: var(--accent); text-align: right; white-space: nowrap; padding-top: 2px;
  }
  .benefit small {
    display: block; font-family: 'IBM Plex Mono', monospace; font-size: 9px;
    font-style: normal; color: var(--ink-4); text-transform: uppercase; letter-spacing: .1em; margin-top: 2px;
  }
  .entry.locked .benefit { opacity: .55; }
  .lock-tag {
    font-family: 'IBM Plex Mono', monospace; font-size: 10px; color: var(--amber);
    border: 1px solid var(--amber); padding: 1px 7px; letter-spacing: .08em;
    background: var(--surface); white-space: nowrap;
  }

  .empty { text-align: center; padding: 70px 20px; color: var(--ink-3); }
  .empty h3 {
    font-family: 'Instrument Serif', serif; font-size: 22px; font-style: italic;
    color: var(--ink-2); margin-bottom: 6px; font-weight: 400;
  }
  .empty p { font-size: 13px; color: var(--ink-4); }
  .loading { text-align: center; padding: 60px; color: var(--ink-3); font-family: 'IBM Plex Mono', monospace; font-size: 12px; letter-spacing: .1em; }
  .loading::after { content: '...'; animation: dots 1.4s infinite; }
  @keyframes dots { 0%,20%{content:'.  ';} 40%{content:'.. ';} 60%,100%{content:'...';} }

  /* Toast */
  .toast {
    position: fixed; bottom: 32px; left: 50%;
    transform: translateX(-50%) translateY(16px);
    background: var(--ink); color: var(--paper);
    padding: 10px 22px; font-size: 13px; font-weight: 500;
    opacity: 0; transition: all .3s cubic-bezier(.2,.7,.3,1);
    z-index: 999; pointer-events: none;
  }
  .toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

  /* 页脚 */
  footer { border-top: 1px solid var(--rule); padding: 20px 40px; text-align: center; background: var(--surface); }
  .colophon {
    max-width: 1160px; margin: 0 auto;
    font-family: 'IBM Plex Mono', monospace; font-size: 10px;
    color: var(--ink-4); letter-spacing: .08em; text-transform: uppercase; line-height: 1.8;
  }
  .colophon a { color: var(--ink-3); text-decoration: none; border-bottom: 1px solid var(--rule); }
  .colophon a:hover { color: var(--accent); border-color: var(--accent); }

  /* ============ 弹窗 ============ */
  .modal-mask {
    position: fixed; inset: 0; background: rgba(42,34,24,.5);
    backdrop-filter: blur(4px); z-index: 200;
    display: none; align-items: center; justify-content: center; padding: 20px;
  }
  .modal-mask.show { display: flex; animation: fadeIn .2s; }
  .modal {
    background: var(--surface); border: 1px solid var(--rule);
    max-width: 420px; width: 100%; padding: 32px 32px 28px;
    position: relative; box-shadow: 0 12px 48px rgba(42,34,24,.16);
    max-height: 88vh; overflow-y: auto;
  }
  .modal-close {
    position: absolute; top: 14px; right: 16px; background: none;
    border: none; font-size: 22px; color: var(--ink-3); cursor: pointer; line-height: 1;
  }
  .modal-close:hover { color: var(--ink); }
  .modal h3 { font-family: 'Instrument Serif', serif; font-size: 26px; font-weight: 400; margin-bottom: 4px; }
  .modal h3 em { font-style: italic; color: var(--accent); }
  .modal .modal-sub {
    font-family: 'IBM Plex Mono', monospace; font-size: 11px;
    color: var(--ink-3); margin-bottom: 20px; letter-spacing: .04em;
  }
  .field { margin-bottom: 14px; }
  .field label {
    display: block; font-family: 'IBM Plex Mono', monospace; font-size: 10px;
    color: var(--ink-3); text-transform: uppercase; letter-spacing: .08em; margin-bottom: 5px;
  }
  .field input, .field select, .field textarea {
    width: 100%; font-family: 'IBM Plex Sans', sans-serif; font-size: 14px;
    padding: 9px 12px; background: var(--surface-2);
    border: 1px solid var(--rule); color: var(--ink);
    border-radius: 0; outline: none; transition: border-color .15s;
  }
  .field input:focus, .field select:focus, .field textarea:focus { border-color: var(--accent); }
  .field textarea { resize: vertical; min-height: 60px; }
  .modal-btn {
    font-family: 'IBM Plex Sans', sans-serif; font-size: 13px; font-weight: 600;
    padding: 11px; width: 100%; background: var(--accent); color: var(--surface);
    border: none; cursor: pointer; margin-top: 4px; transition: background .15s;
  }
  .modal-btn:hover { background: #B04830; }
  .modal-btn:disabled { opacity: .5; cursor: not-allowed; }
  .modal-switch { text-align: center; margin-top: 14px; font-size: 12px; color: var(--ink-3); }
  .modal-switch a { color: var(--accent); cursor: pointer; text-decoration: none; border-bottom: 1px solid var(--accent); }
  .modal-err { color: var(--accent); font-size: 12px; margin-top: 8px; min-height: 16px; }
  .modal-row { display: flex; gap: 10px; }
  .modal-row .field { flex: 1; }

  /* Key 互享（内嵌 Token 交换页 + 弹窗复用） */
  .kp-tabs { display: flex; gap: 0; border-bottom: 1px solid var(--rule); margin: 4px 0 16px; }
  .kp-tab {
    flex: 1; padding: 9px 0; font-size: 12px; letter-spacing: .08em;
    color: var(--ink-3); background: none; border: none; cursor: pointer;
    border-bottom: 2px solid transparent; font-family: inherit;
  }
  .kp-tab.active { color: var(--ink); border-bottom-color: var(--accent); font-weight: 600; }
  .kp-bar {
    display: flex; align-items: center; justify-content: space-between;
    background: var(--surface); border: 1px solid var(--rule);
    padding: 10px 14px; margin-bottom: 14px;
  }
  .key-card { border: 1px solid var(--rule); padding: 12px 14px; margin-bottom: 10px; background: var(--surface); }
  .key-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
  .key-prov { font-size: 10px; letter-spacing: .1em; padding: 2px 8px; color: #fff; background: var(--ink-2); }
  .key-prov.claude { background: #b25c2a; }
  .key-prov.openai { background: #2a5c8c; }
  .key-model { font-family: 'IBM Plex Mono', monospace; font-size: 12px; color: var(--ink); }
  .key-remain { margin-left: auto; font-size: 11px; color: var(--ink-3); }
  .key-desc { font-size: 13px; color: var(--ink-2); line-height: 1.5; margin-bottom: 6px; }
  .key-meta { font-size: 11px; color: var(--ink-3); margin-bottom: 8px; }
  .key-actions { display: flex; gap: 8px; }
  .review-btn {
    font-family: 'IBM Plex Sans', sans-serif; font-size: 12px; font-weight: 500;
    padding: 7px 16px; cursor: pointer; border: 1px solid var(--rule);
    background: var(--surface); color: var(--ink);
  }
  .review-btn.approve { background: var(--moss); color: var(--surface); border-color: var(--moss); }
  .review-btn.reject { background: transparent; color: var(--ink-3); }

  @media (max-width: 860px) {
    .layout { grid-template-columns: 1fr; padding: 0 20px; }
    .sidebar {
      position: static; max-height: none; border-right: none;
      border-bottom: 1px solid var(--rule);
      padding: 14px 0 10px; display: flex; gap: 4px; flex-wrap: wrap; align-items: center;
    }
    .side-label, .side-note { display: none; }
    #navList { display: contents; }
    .nav-item { width: auto; font-size: 15px; padding: 6px 12px; border: 1px solid var(--rule); background: var(--surface); }
    .nav-item.on { background: var(--ink); color: var(--paper); }
    .nav-item.on .idx { color: var(--paper); }
    .content { padding: 16px 0 60px; }
    .mast-inner { padding: 12px 20px; flex-wrap: wrap; }
    .mast-brand { font-size: 24px; }
    .mast-info { display: none; }
    .entry-main { grid-template-columns: 28px 1fr; gap: 12px; padding: 13px 14px; }
    .benefit { grid-column: 2; text-align: left; padding-top: 4px; }
  }

  @media (max-width: 480px) {
    .layout { padding: 0 14px; }
    .mast-inner { padding: 10px 14px; gap: 8px; }
    .mast-brand { font-size: 20px; }
    .mast-brand .zh { display: none; }
    .content { padding: 12px 0 50px; }
    .subtab { font-size: 12px; padding: 8px 12px 7px; }
    .section-head { padding: 14px 0 6px; }
    .section-head h2 { font-size: 22px; }
    .entry-main { grid-template-columns: 1fr; gap: 0; padding: 12px 12px; }
    .entry-num { display: none; }
    .entry h3 { font-size: 18px; }
    .entry-summary { font-size: 12.5px; }
    .benefit { grid-column: 1; text-align: left; padding-top: 2px; }
    .empty { padding: 46px 12px; }
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
  }
</style>
</head>
<body>

<header class="masthead">
  <div class="mast-inner">
    <div class="mast-brand">RHINO<em>LOOT</em><span class="zh">洞犀</span></div>
    <div class="actions">
      <button class="btn" id="notifBtn" onclick="openNotifications()" style="display:none;position:relative">通知<span id="notifDot" style="display:none;position:absolute;top:-4px;right:-4px;min-width:14px;height:14px;border-radius:7px;background:var(--accent);color:var(--surface);font-size:9px;line-height:14px;padding:0 3px;font-family:IBM Plex Mono,monospace"></span></button>
      <button class="btn" id="submitBtn" onclick="location.href='/submit'">投稿</button>
      <button class="btn btn-primary" id="authBtn" onclick="openAuth()">登录</button>
    </div>
  </div>
</header>

<div class="layout">
  <nav class="sidebar" id="sidebar">
    <div class="side-label">Sections</div>
    <div id="navList"></div>
    <div class="side-note">
      洞犀 Rhinoloot<br>
      <a href="/api/health">系统状态</a><br>
      社区投稿 · 编辑审核
    </div>
  </nav>
  <main class="content">
    <div class="subtabs" id="subtabs"></div>
    <div class="section-head">
      <h2 id="secTitle">活动 <em>概览</em></h2>
      <span class="section-meta" id="secMeta">—</span>
    </div>
    <div id="list"><div class="loading">载入中</div></div>
  </main>
</div>

<footer>
  <div class="colophon">
    洞犀 Rhinoloot · 社区投稿 · 编辑审核 · 编辑部出品<br>
    <a href="/api/health">系统状态</a> · Powered by Cloudflare
  </div>
</footer>

<div class="toast" id="toast"></div>

<div class="modal-mask" id="modalMask" onclick="if(event.target===this)closeModal()">
  <div class="modal" id="modalBox">
    <button class="modal-close" onclick="closeModal()">×</button>
    <div id="modalBody"></div>
  </div>
</div>

<script>
  const API = window.location.origin;

  // ===== 类目体系（与后端 TAXONOMY 对应）=====
  const NAV = [
    { key:'events', idx:'Ⅰ', label:'活动概览', subs:[
      {v:'hackathon', label:'黑客松'},
      {v:'contest', label:'创赛'},
      {v:'algorithm', label:'算法赛事'},
      {v:'aigc', label:'AIGC 赛事'},
      {v:'other', label:'其他'}
    ]},
    { key:'products', idx:'Ⅱ', label:'产品推荐', subs:[
      {v:'featured', label:'精品推荐'},
      {v:'hot', label:'热门工具'}
    ]},
    { key:'api', idx:'Ⅲ', label:'API 福利', subs:[
      {v:'long', label:'长期福利'},
      {v:'short', label:'短期活动'},
      {v:'exchange', label:'Token 交换'}
    ]},
    { key:'news', idx:'Ⅳ', label:'AI 资讯', subs:[
      {v:'release', label:'模型发布'},
      {v:'industry', label:'行业动态'}
    ]},
    { key:'cases', idx:'Ⅴ', label:'AI 实践案例', subs:[
      {v:'practice', label:'实战案例'},
      {v:'tutorial', label:'教程指南'}
    ]}
  ];
  const MAIN_MAP = {}; NAV.forEach(n => MAIN_MAP[n.key] = n);
  const SUB_LABEL = {}; NAV.forEach(n => n.subs.forEach(s => { if (s.v!=='exchange') SUB_LABEL[s.v] = s.label; }));

  let currentMain = 'events';
  let currentSub = 'hackathon';
  let allMainRows = [];   // 当前主类下的全部条目（客户端按子类过滤）
  let tagFilter = '';     // API 板块福利筛选：''|送 Token|免费额度|无需绑卡|限时
  const TAG_LABEL_MAP = { '送 Token': '🎁 送 Token', '免费额度': '🆓 免费额度', '无需绑卡': '🚫 无需绑卡', '限时': '⏳ 短期活动' };
  let keyPoolTab = 'pool';

  // ===== 登录态 =====
  let currentUser = null;
  function getToken() { return localStorage.getItem('apifree_token'); }
  function authHeaders() {
    const t = getToken();
    return t ? { 'Authorization': 'Bearer ' + t, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
  }
  async function checkLogin() {
    const t = getToken();
    if (!t) { updateAuthUI(); return; }
    try {
      const r = await fetch(API + '/api/auth/me', { headers: authHeaders() }).then(r=>r.json());
      if (r.success) currentUser = r.user;
      else { localStorage.removeItem('apifree_token'); currentUser = null; }
    } catch(e) {}
    updateAuthUI();
  }
  function updateAuthUI() {
    const btn = document.getElementById('authBtn');
    const nb = document.getElementById('notifBtn');
    if (currentUser) { btn.textContent = currentUser.username; btn.onclick = openProfile; nb.style.display = ''; loadNotifBadge(); }
    else { btn.textContent = '登录'; btn.onclick = openAuth; nb.style.display = 'none'; document.getElementById('notifDot').style.display = 'none'; }
  }

  // ===== 站内通知 =====
  async function loadNotifBadge() {
    if (!getToken()) return;
    try {
      const r = await fetch(API + '/api/notifications', { headers: authHeaders() }).then(r=>r.json());
      let total = (r.success && r.unread) ? r.unread : 0;
      // 管理员：徽章合并待审投稿数
      if (currentUser && currentUser.is_admin) {
        try {
          const p = await fetch(API + '/api/admin/pending', { headers: authHeaders() }).then(r=>r.json());
          if (p.success) total += p.data.length;
        } catch(e) {}
      }
      const dot = document.getElementById('notifDot');
      if (total > 0) { dot.textContent = total > 99 ? '99+' : total; dot.style.display = ''; }
      else dot.style.display = 'none';
    } catch(e) {}
  }
  // ===== 通知面板内嵌审核信箱（管理员） =====
  let RV_DATA = {};  // id -> pending activity（供审核操作取分类）
  const RV_CAT = { events:'活动概览', products:'产品推荐', api:'API 福利', news:'AI 资讯', cases:'AI 实践案例' };
  function rvBoxHtml(list) {
    if (!list.length) {
      return '<div style="padding:10px 4px;border-bottom:2px solid var(--rule);font-size:12px;color:var(--ink-3)">审核信箱 · 暂无待审投稿</div>';
    }
    return '<div style="border:2px solid var(--rule);margin-bottom:14px">' +
      '<div style="padding:10px 12px;background:var(--surface-2);font-size:13px;font-weight:600;border-bottom:2px solid var(--rule)">审核信箱 · 待审 ' + list.length + ' 条</div>' +
      list.map(a => {
        RV_DATA[a.id] = a;
        return '<div style="padding:12px;border-bottom:1px solid var(--rule-soft)" id="rvItem' + a.id + '">' +
          '<div style="font-size:13px;font-weight:600">' + escapeHtml(a.title) + '</div>' +
          '<div style="font-size:11px;color:var(--ink-3);margin:3px 0 7px">@' + escapeHtml(a.submitter_name || '匿名') + ' · ' + (RV_CAT[a.main_cat] || a.main_cat || '未分类') + '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
            '<button class="btn" style="background:var(--moss);color:#fff;border-color:var(--moss);padding:4px 12px;font-size:12px" onclick="rvApprove(' + a.id + ')">录用</button>' +
            '<button class="btn" style="padding:4px 12px;font-size:12px" onclick="rvRejectToggle(' + a.id + ')">驳回</button>' +
            '<button class="btn" style="padding:4px 12px;font-size:12px;color:var(--accent);border-color:var(--accent)" onclick="rvDelete(' + a.id + ')">删除</button>' +
          '</div>' +
          '<div id="rvRej' + a.id + '" style="display:none;margin-top:8px">' +
            '<textarea id="rvReason' + a.id + '" placeholder="驳回原因（必填，将通知投稿者）" style="width:100%;min-height:44px;font-size:12px;padding:6px;border:1px solid var(--accent);background:var(--surface-2);color:var(--ink);resize:vertical"></textarea>' +
            '<button class="btn" style="margin-top:6px;padding:4px 12px;font-size:12px;background:var(--accent);color:var(--surface);border-color:var(--accent)" onclick="rvReject(' + a.id + ')">确认驳回并通知</button>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>';
  }
  function rvRemove(id) {
    const el = document.getElementById('rvItem' + id);
    if (el) { el.style.opacity = '.3'; setTimeout(() => el.remove(), 400); }
    const rest = document.querySelectorAll('#notifList [id^="rvItem"]');
    setTimeout(() => {
      if (rest.length === 0) {
        const head = document.querySelector('#notifList [style*="border:2px solid var(--rule)"]');
        if (head) head.innerHTML = '<div style="padding:10px 12px;background:var(--surface-2);font-size:13px;font-weight:600">审核信箱 · 暂无待审投稿</div>';
      }
    }, 500);
    loadNotifBadge();
  }
  async function rvApprove(id) {
    const a = RV_DATA[id] || {};
    try {
      const r = await fetch(API + '/api/admin/review', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ activity_id: id, action: 'approve', main_cat: a.main_cat || 'events', sub_cat: a.sub_cat || 'other' })
      }).then(r=>r.json());
      if (r.success) { toast(r.message); rvRemove(id); render(); }
      else { toast(r.error || '操作失败'); }
    } catch(e) { toast('网络错误'); }
  }
  function rvRejectToggle(id) {
    const box = document.getElementById('rvRej' + id);
    if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
  }
  async function rvReject(id) {
    const reason = (document.getElementById('rvReason' + id) || {}).value || '';
    if (!reason.trim()) { toast('驳回必须填写原因'); return; }
    try {
      const r = await fetch(API + '/api/admin/review', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ activity_id: id, action: 'reject', reason: reason.trim() })
      }).then(r=>r.json());
      if (r.success) { toast(r.message); rvRemove(id); }
      else { toast(r.error || '操作失败'); }
    } catch(e) { toast('网络错误'); }
  }
  async function rvDelete(id) {
    const a = RV_DATA[id] || {};
    if (!confirm('确认删除《' + (a.title || '') + '》？删除后不可恢复，将通知投稿者。')) return;
    try {
      const r = await fetch(API + '/api/admin/delete', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ activity_id: id })
      }).then(r=>r.json());
      if (r.success) { toast(r.message); rvRemove(id); }
      else { toast(r.error || '删除失败'); }
    } catch(e) { toast('网络错误'); }
  }

  async function openNotifications() {
    if (!currentUser) { openAuth(); return; }
    openModal('<h3>站内<em>通知</em></h3><div class="modal-sub">审核信箱与系统消息</div><div id="notifList"><div style="padding:20px;color:var(--ink-3);font-size:13px;text-align:center">载入中…</div></div>' +
      '<button class="modal-btn" style="background:var(--ink-3);margin-top:14px" onclick="markAllRead()">全部标记已读</button>');
    try {
      // 管理员：内嵌审核信箱（可直接录用/驳回/删除）
      let reviewBox = '';
      if (currentUser && currentUser.is_admin) {
        try {
          const p = await fetch(API + '/api/admin/pending', { headers: authHeaders() }).then(r=>r.json());
          if (p.success) reviewBox = rvBoxHtml(p.data || []);
        } catch(e) {}
      }
      const r = await fetch(API + '/api/notifications', { headers: authHeaders() }).then(r=>r.json());
      const box = document.getElementById('notifList');
      if (!r.success || r.data.length === 0) {
        box.innerHTML = reviewBox + '<div style="padding:20px;color:var(--ink-3);font-size:13px;text-align:center">暂无通知</div>';
        return;
      }
      box.innerHTML = reviewBox + r.data.map(n =>
        '<div style="padding:12px 4px;border-bottom:1px solid var(--rule-soft);' + (n.is_read ? 'opacity:.55;' : '') + '">' +
          '<div style="font-size:13px;font-weight:500">' + escapeHtml(n.title) + (n.is_read ? '' : ' <span style="color:var(--accent);font-size:10px">●</span>') + '</div>' +
          (n.body ? '<div style="font-size:12px;color:var(--ink-2);margin-top:3px">' + escapeHtml(n.body) + '</div>' : '') +
          '<div style="font-size:10px;color:var(--ink-4);margin-top:4px;font-family:IBM Plex Mono,monospace">' + new Date(n.created_at.replace(' ','T') + 'Z').toLocaleString('zh-CN') +
          (n.link ? ' · <a href="' + n.link + '" style="color:var(--accent)">查看 ↗</a>' : '') + '</div>' +
        '</div>'
      ).join('');
      loadNotifBadge();
    } catch(e) {
      document.getElementById('notifList').innerHTML = '<div style="padding:20px;color:var(--ink-3)">加载失败</div>';
    }
  }
  async function markAllRead() {
    try {
      await fetch(API + '/api/notifications/read', { method:'POST', headers: authHeaders(), body: JSON.stringify({}) });
      loadNotifBadge();
      closeModal();
      toast('已全部标记已读');
    } catch(e) { toast('网络错误'); }
  }

  // ===== 弹窗 =====
  function openModal(html) {
    document.getElementById('modalBody').innerHTML = html;
    document.getElementById('modalMask').classList.add('show');
  }
  function closeModal() { document.getElementById('modalMask').classList.remove('show'); }

  function openAuth() {
    openModal('<h3>欢迎<em>回来</em></h3><div class="modal-sub">登录后可查看短期活动、投稿</div>' +
      '<div class="field"><label>邮箱</label><input type="email" id="loginEmail" placeholder="you@example.com"></div>' +
      '<div class="field"><label>密码</label><input type="password" id="loginPw" placeholder="至少 6 位"></div>' +
      '<div class="modal-err" id="loginErr"></div>' +
      '<button class="modal-btn" onclick="doLogin()">登录</button>' +
      '<div class="modal-switch">还没有账号？<a onclick="openRegister()">注册</a></div>');
  }
  function openRegister() {
    openModal('<h3>加入<em>洞犀</em></h3><div class="modal-sub">注册即可查看短期活动、投稿福利</div>' +
      '<div class="field"><label>用户名</label><input id="regName" placeholder="你的昵称"></div>' +
      '<div class="field"><label>邮箱</label><input type="email" id="regEmail" placeholder="you@example.com"></div>' +
      '<div class="field"><label>密码</label><input type="password" id="regPw" placeholder="至少 6 位"></div>' +
      '<div class="modal-err" id="regErr"></div>' +
      '<button class="modal-btn" onclick="doRegister()">注册</button>' +
      '<div class="modal-switch">已有账号？<a onclick="openAuth()">登录</a></div>');
  }
  async function doLogin() {
    const email = document.getElementById('loginEmail').value.trim();
    const pw = document.getElementById('loginPw').value;
    const err = document.getElementById('loginErr');
    err.textContent = '';
    try {
      const r = await fetch(API + '/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pw })
      }).then(r=>r.json());
      if (r.success) {
        localStorage.setItem('apifree_token', r.token);
        currentUser = r.user;
        closeModal(); updateAuthUI(); render();
        toast('登录成功');
      } else { err.textContent = r.error || '登录失败'; }
    } catch(e) { err.textContent = '网络错误'; }
  }
  async function doRegister() {
    const username = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const pw = document.getElementById('regPw').value;
    const err = document.getElementById('regErr');
    err.textContent = '';
    try {
      const r = await fetch(API + '/api/auth/register', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password: pw })
      }).then(r=>r.json());
      if (r.success) {
        localStorage.setItem('apifree_token', r.token);
        currentUser = r.user;
        closeModal(); updateAuthUI(); render();
        toast(r.user.admin_level === 2 ? '注册成功，你是超级管理员' : '注册成功');
      } else { err.textContent = r.error || '注册失败'; }
    } catch(e) { err.textContent = '网络错误'; }
  }
  function roleLabel(u) {
    if (u.admin_level === 2) return '超级管理员';
    if (u.admin_level === 1 || u.is_admin) return '管理员';
    return '普通用户';
  }
  function openProfile() {
    const credits = currentUser.credits ?? 0;
    // 与后端一致：UTC 日期判断今日是否已签到
    const today = new Date().toISOString().slice(0, 10);
    const checkedIn = currentUser.last_checkin === today;
    const checkinBtn = checkedIn
      ? '<button class="modal-btn" style="padding:8px 16px;width:auto;background:var(--rule);color:var(--ink-4);cursor:not-allowed" disabled>今日已签到 ✓</button>'
      : '<button class="modal-btn" style="padding:8px 16px;width:auto" onclick="doCheckin()">每日签到 +10</button>';
    openModal('<h3>个人<em>中心</em></h3><div class="modal-sub">@' + escapeHtml(currentUser.username) + '</div>' +
      '<div style="font-size:13px;color:var(--ink-2);line-height:1.9;margin-bottom:8px">' +
        '邮箱：' + escapeHtml(currentUser.email) + '<br>' +
        '投稿数：' + (currentUser.submission_count||0) + '<br>' +
        '身份：' + roleLabel(currentUser) +
      '</div>' +
      '<div class="kp-bar">' +
        '<div><div style="font-size:11px;color:var(--ink-3);letter-spacing:.1em">我的积分</div>' +
        '<div style="font-size:26px;font-weight:700;color:var(--moss);font-family:IBM Plex Mono,monospace">' + credits + '</div></div>' +
        checkinBtn +
      '</div>' +
      '<div style="font-size:11px;color:var(--ink-3);line-height:1.7;margin-bottom:14px">' +
        '积分获取：注册送 100 · 签到 +10/天 · 投稿录用 +50 · 分享有效 Key +20<br>' +
        '积分用途：在「API 福利 → Token 交换」领取他人分享的 Key' +
      '</div>' +
      ((currentUser.is_admin) ? '<a href="/admin" target="_blank" style="display:block;text-align:center;font-size:13px;color:var(--accent);margin-bottom:10px;border:1px solid var(--accent);padding:10px">进入管理后台</a>' : '') +
      '<button class="modal-btn" style="background:var(--ink-3)" onclick="doLogout()">退出登录</button>');
  }
  async function doCheckin() {
    try {
      const r = await fetch(API + '/api/auth/checkin', { method: 'POST', headers: authHeaders() }).then(r=>r.json());
      if (r.ok) { currentUser.credits = r.credits; currentUser.last_checkin = new Date().toISOString().slice(0, 10); toast(r.message); openProfile(); }
      else { currentUser.last_checkin = new Date().toISOString().slice(0, 10); toast(r.message || '签到失败'); openProfile(); }
    } catch(e) { toast('网络错误'); }
  }
  function doLogout() {
    localStorage.removeItem('apifree_token');
    currentUser = null;
    closeModal(); updateAuthUI(); render();
    toast('已退出');
  }

  // ===== 导航渲染 =====
  function renderNav() {
    document.getElementById('navList').innerHTML = NAV.map(n =>
      '<button class="nav-item' + (currentMain===n.key?' on':'') + '" onclick="switchMain(&#39;' + n.key + '&#39;)">' +
        '<span class="idx">' + n.idx + '</span>' + n.label + '<span class="cnt" id="navcnt-' + n.key + '"></span>' +
      '</button>'
    ).join('');
  }
  function renderSubtabs() {
    const n = MAIN_MAP[currentMain];
    document.getElementById('subtabs').innerHTML = n.subs.map(s =>
      '<button class="subtab' + (currentSub===s.v?' on':'') + '" onclick="switchSub(&#39;' + s.v + '&#39;)">' +
        s.label + '<span class="num" id="subcnt-' + s.v + '"></span>' +
      '</button>'
    ).join('');
    // API 板块：福利筛选 chips（token / 免费额度 / 无需绑卡 / 短期限时）
    if (currentMain === 'api' && currentSub !== 'exchange') {
      const chips = [
        { k:'送 Token', label:'🎁 送 Token' },
        { k:'免费额度', label:'🆓 免费额度' },
        { k:'无需绑卡', label:'🚫 无需绑卡' },
        { k:'限时', label:'⏳ 短期活动' },
      ];
      document.getElementById('subtabs').innerHTML +=
        '<div class="tagchips">' + chips.map(c =>
          '<button class="chip' + (tagFilter===c.k?' on':'') + '" onclick="setTagFilter(&#39;' + c.k + '&#39;)">' + c.label + '</button>'
        ).join('') + (tagFilter ? '<button class="chip" onclick="setTagFilter(&#39;&#39;)">✕ 清除</button>' : '') + '</div>';
    }
    document.getElementById('secTitle').innerHTML = n.label.replace(/^(活动)(概览)$/, '$1 <em>$2</em>') || n.label;
  }
  function setTagFilter(k) {
    tagFilter = (tagFilter === k) ? '' : k;
    renderSubtabs();
    renderEntries();
  }
  function switchMain(key) {
    currentMain = key;
    currentSub = MAIN_MAP[key].subs[0].v;
    renderNav(); renderSubtabs(); loadMain();
  }
  function switchSub(v) {
    currentSub = v;
    tagFilter = '';
    renderSubtabs();
    if (v === 'exchange') renderExchange();
    else renderEntries();
  }

  // ===== 数据加载 =====
  async function loadMain() {
    if (currentSub === 'exchange') { renderExchange(); return; }
    document.getElementById('list').innerHTML = '<div class="loading">载入中</div>';
    try {
      // 分页拉全：单次 limit 上限 100，超过 100 条的板块此前会被静默截断
      allMainRows = [];
      for (let page = 0; page < 10; page++) {
        const params = new URLSearchParams({ main_cat: currentMain, limit: '100', offset: String(page * 100) });
        const r = await fetch(API + '/api/activities?' + params, { headers: authHeaders() }).then(r=>r.json());
        const batch = r.success ? r.data : [];
        allMainRows = allMainRows.concat(batch);
        if (batch.length < 100) break;
      }
      updateCounts();
      renderEntries();
    } catch(e) {
      document.getElementById('list').innerHTML = '<div class="empty"><h3>载入失败</h3><p>请检查网络后重试</p></div>';
    }
  }
  function updateCounts() {
    const n = MAIN_MAP[currentMain];
    n.subs.forEach(s => {
      if (s.v === 'exchange') return;
      const el = document.getElementById('subcnt-' + s.v);
      if (!el) return;
      // 只统计当前用户可见的条目（非 locked 的）
      const visible = allMainRows.filter(a => a.sub_cat === s.v && a.tier_code !== 'X').length;
      el.textContent = visible || '';
    });
  }
  function renderEntries() {
    let rows = allMainRows.filter(a => a.sub_cat === currentSub && a.tier_code !== 'X');
    // API 福利筛选 chips
    if (currentMain === 'api' && tagFilter) {
      rows = rows.filter(a => tagFilter === '限时'
        ? a.is_time_limited == 1
        : (a.tags || '').includes(tagFilter));
    }
    // 赛事/短期福利：按报名截止(deadline)升序，最近到期在前；已过期的 tier_code=X 已在上一步过滤
    // 资讯/产品/长期福利：按收录时间降序
    const timed = currentMain === 'events' || (currentMain === 'api' && currentSub === 'short');
    const dlOf = a => a.deadline || a.end_date || a.start_date || '';
    rows.sort((x, y) => {
      if (timed) {
        const dl = dlOf(x), dr = dlOf(y);
        if (dl && dr && dl !== dr) return dl < dr ? -1 : 1;
        if (dl && !dr) return -1;
        if (!dl && dr) return 1;
      }
      return (y.collected_at || '').localeCompare(x.collected_at || '');
    });
    const subLabel = SUB_LABEL[currentSub] || '';
    if (rows.length === 0) {
      const emptyHtml = tagFilter
        ? '<div class="empty"><h3>没有符合条件的条目</h3><p>当前筛选「' + escapeHtml(TAG_LABEL_MAP[tagFilter] || tagFilter) + '」，点上方「✕ 清除」回到全部</p></div>'
        : '<div class="empty"><h3>暂无条目</h3><p>「' + subLabel + '」还没有收录，点右上角「投稿」分享第一条吧</p></div>';
      document.getElementById('list').innerHTML = emptyHtml;
      document.getElementById('secMeta').textContent = '0 条';
      return;
    }
    document.getElementById('list').innerHTML = rows.map((a,i) => renderEntry(a,i)).join('');
    document.getElementById('secMeta').textContent = '共 ' + rows.length + ' 条 · ' + subLabel;
  }
  function renderEntry(a, i) {
    const subLabel = SUB_LABEL[a.sub_cat] || a.sub_cat;
    const locked = a.locked === true;
    const num = String(i + 1).padStart(3, '0');
    const delay = Math.min(i * 0.025, 0.25);
    let originHtml = '';
    if (a.source === 'ugc') originHtml = '<span class="origin ugc">投稿 @' + escapeHtml(a.submitter_name || '匿名') + '</span>';
    else originHtml = '<span class="origin official">官方收录</span>';

    // 卡片简介：只取第一段，截断 90 字，详情点进去看
    const rawIntro = a.description || a.ai_summary || '';
    let firstPara = rawIntro.split('\\n').map(s=>s.trim()).filter(Boolean)[0] || '';
    if (firstPara.length > 90) firstPara = firstPara.slice(0, 90) + '…';

    // 官网封面截图（/media/ 同域相对路径或外链），加载失败整块隐藏降级为无图样式
    const cover = a.cover_image || '';
    const thumbHtml = cover
      ? '<div class="entry-thumb"><img src="' + escapeHtml(cover) + '" loading="lazy" alt="" onerror="this.parentElement.style.display=&#39;none&#39;"></div>'
      : '';

    const tierBadge = (a.source_tier && a.source_tier !== '—')
      ? '<span style="font-size:10px;border:1px solid var(--rule);border-radius:3px;padding:1px 5px;color:var(--ink-3)">' +
        escapeHtml(a.source_tier) + (a.value_level ? '·' + escapeHtml(a.value_level) : '') + '</span>'
      : '';
    const dlTxt = a.deadline ? '截止 ' + String(a.deadline).slice(5, 10) : '';

    return '<article class="entry' + (locked?' locked':'') + '" data-id="' + a.id + '" style="animation-delay:' + delay + 's">' +
      '<div class="entry-main" onclick="openContent(' + a.id + ', ' + locked + ')">' +
        '<div class="entry-num">№' + num + '</div>' +
        '<div class="entry-body">' +
          '<div class="entry-tags">' +
            '<span class="cat">' + subLabel + '</span>' +
            '<span class="platform">' + escapeHtml(a.platform) + '</span>' +
            originHtml +
            tierBadge +
            (dlTxt ? '<span style="font-size:10px;color:var(--ink-4)">' + dlTxt + '</span>' : '') +
            (locked ? '<span class="lock-tag">登录领取</span>' : '') +
          '</div>' +
          '<h3>' + escapeHtml(a.title) +
            (a.is_time_limited==1 ? '<span class="limited-mark">限时</span>' : '') +
          '</h3>' +
          (firstPara ? '<p class="entry-summary">' + escapeHtml(firstPara) + '</p>' : '') +
        '</div>' +
        '<div class="benefit">' + escapeHtml(a.benefit_amount || '免费') +
          '<small>' + (a.benefit_type||'free').toUpperCase() + '</small>' +
        '</div>' +
        thumbHtml +
      '</div>' +
    '</article>';
  }
  // 点击卡片 → 跳转文章详情页（知乎/CSDN 式），不再原地展开
  function openContent(id, locked) {
    if (locked) { toast('登录后可查看领取入口'); openAuth(); return; }
    location.href = '/content/' + id;
  }
  async function loadStats() {
    // 统计横幅已移除，保留空实现供初始化调用兼容
  }

  // ===== Token 交换（内嵌 Key 互享池）=====
  function renderExchange() {
    if (!currentUser) {
      document.getElementById('list').innerHTML = '<div class="empty"><h3>需要登录</h3><p>Token 交换需要登录后使用，积分领取他人分享的 API Key</p>' +
        '<button class="btn btn-primary" style="margin-top:14px" onclick="openAuth()">立即登录</button></div>';
      document.getElementById('secMeta').textContent = '—';
      return;
    }
    const credits = currentUser.credits ?? 0;
    document.getElementById('list').innerHTML =
      '<div class="kp-bar">' +
        '<div style="font-size:12px;color:var(--ink-3)">我的积分 <b style="color:var(--moss);font-size:16px;font-family:IBM Plex Mono,monospace">' + credits + '</b></div>' +
        '<button class="modal-btn" style="padding:7px 16px;width:auto" onclick="openKeySubmit()">+ 分享我的 Key</button>' +
      '</div>' +
      '<div class="kp-tabs">' +
        '<button class="kp-tab ' + (keyPoolTab==='pool'?'active':'') + '" onclick="switchKeyTab(&#39;pool&#39;)">互享池</button>' +
        '<button class="kp-tab ' + (keyPoolTab==='claims'?'active':'') + '" onclick="switchKeyTab(&#39;claims&#39;)">我的领取</button>' +
        '<button class="kp-tab ' + (keyPoolTab==='shares'?'active':'') + '" onclick="switchKeyTab(&#39;shares&#39;)">我的分享</button>' +
      '</div>' +
      '<div id="keyPoolList"><div class="loading">载入中</div></div>';
    document.getElementById('secMeta').textContent = '最长存留 7 天 · 每 Key 最多 5 人领取';
    if (keyPoolTab === 'pool') loadKeyPool();
    else if (keyPoolTab === 'claims') loadMyClaims();
    else loadMyShares();
  }
  function switchKeyTab(tab) {
    keyPoolTab = tab;
    renderExchange();
  }
  function kpBox() { return document.getElementById('keyPoolList'); }
  async function refreshMyCredits() {
    try {
      const r = await fetch(API + '/api/auth/credits', { headers: authHeaders() }).then(r=>r.json());
      if (r.success) currentUser.credits = r.credits;
    } catch(e) {}
  }
  async function loadKeyPool() {
    const box = kpBox(); if (!box) return;
    box.innerHTML = '<div class="loading">载入中</div>';
    try {
      const r = await fetch(API + '/api/keys', { headers: authHeaders() }).then(r=>r.json());
      await refreshMyCredits();
      const b2 = kpBox(); if (!b2) return;
      if (!r.success || r.data.length === 0) {
        b2.innerHTML = '<div style="text-align:center;padding:24px;color:var(--ink-3);font-size:13px">池中暂无可用 Key<br>成为第一个分享者</div>';
        return;
      }
      b2.innerHTML = r.data.map(k => renderPoolCard(k)).join('');
    } catch(e) { const eb = kpBox(); if (eb) eb.innerHTML = '<div style="text-align:center;padding:24px;color:var(--ink-3)">加载失败</div>'; }
  }
  function renderPoolCard(k) {
    const prov = k.provider === 'claude' ? 'Claude' : 'OpenAI';
    const remainText = k.remain_days > 0 ? '剩 ' + k.remain_days + ' 天' : '即将过期';
    const slotsText = '名额 ' + k.remain_slots + '/' + k.max_claimers;
    const costText = k.required_credits > 0 ? (k.required_credits + ' 积分') : '免费';
    let action = '';
    if (k.is_owner) {
      action = '<button class="review-btn approve" onclick="viewKey(' + k.id + ')">查看</button>' +
               '<button class="review-btn reject" onclick="deleteKey(' + k.id + ')">撤回</button>';
    } else if (k.claimed_by_me) {
      action = '<button class="review-btn approve" onclick="viewKey(' + k.id + ')">查看 Key</button>';
    } else if (k.remain_slots <= 0) {
      action = '<button class="review-btn" disabled style="opacity:.5;cursor:not-allowed">名额已满</button>';
    } else {
      action = '<button class="review-btn approve" onclick="claimKey(' + k.id + ')">领取 (' + costText + ')</button>';
    }
    return '<div class="key-card">' +
      '<div class="key-top">' +
        '<span class="key-prov ' + k.provider + '">' + prov + '</span>' +
        '<span class="key-model">' + escapeHtml(k.model) + '</span>' +
        '<span class="key-remain">' + remainText + ' · ' + slotsText + '</span>' +
      '</div>' +
      '<div class="key-desc">' + (k.description ? escapeHtml(k.description) : '—') + '</div>' +
      '<div class="key-meta">@' + escapeHtml(k.owner_name) + ' · ' + costText + ' · ' + escapeHtml(k.base_url) + '</div>' +
      '<div class="key-actions">' + action + '</div>' +
    '</div>';
  }
  function openKeySubmit() {
    openModal('<h3>分享 <em>Key</em></h3><div class="modal-sub">提交后后端会真实调用测试，通过才入库；分享成功奖励 20 积分</div>' +
      '<div class="field"><label>格式</label><select id="ksProv">' +
        '<option value="openai">OpenAI 兼容（gpt 系列 / 中转站）</option>' +
        '<option value="claude">Claude 兼容（anthropic 系列）</option>' +
      '</select></div>' +
      '<div class="field"><label>API 网址 (base_url)</label><input id="ksUrl" placeholder="https://api.openai.com"></div>' +
      '<div class="field"><label>API Key</label><input id="ksKey" placeholder="sk-..." style="font-family:IBM Plex Mono,monospace;font-size:12px"></div>' +
      '<div class="field"><label>模型名</label><input id="ksModel" placeholder="gpt-4o / claude-3-haiku-20240307"></div>' +
      '<div class="field"><label>简介（可选）</label><input id="ksDesc" placeholder="如：免费额度中转，支持 GPT-4o"></div>' +
      '<div class="modal-row" style="gap:8px">' +
        '<div class="field" style="flex:1"><label>领取所需积分（0=免费）</label><input type="number" id="ksCredits" value="10" min="0" max="1000"></div>' +
        '<div class="field" style="flex:1"><label>可领取人数（1-5）</label><input type="number" id="ksMax" value="5" min="1" max="5"></div>' +
      '</div>' +
      '<div class="field"><label>存留天数（1-7 天）</label><input type="number" id="ksDays" value="7" min="1" max="7"></div>' +
      '<div class="modal-err" id="ksErr"></div>' +
      '<div class="modal-row" style="gap:8px">' +
        '<button class="modal-btn" style="background:var(--ink-3);flex:1" onclick="doKeyTest()">测试</button>' +
        '<button class="modal-btn" style="flex:1" onclick="doKeySubmit()">提交</button>' +
      '</div>');
  }
  async function doKeyTest() {
    const provider = document.getElementById('ksProv').value;
    const base_url = document.getElementById('ksUrl').value.trim();
    const api_key = document.getElementById('ksKey').value.trim();
    const model = document.getElementById('ksModel').value.trim();
    const err = document.getElementById('ksErr');
    err.style.color = 'var(--ink-3)'; err.textContent = '测试中…';
    try {
      const r = await fetch(API + '/api/keys/test', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ provider, base_url, api_key, model })
      }).then(r=>r.json());
      if (r.pass) { err.style.color = 'var(--moss)'; err.textContent = '✓ ' + r.message; }
      else { err.style.color = 'var(--accent)'; err.textContent = '✗ ' + r.message; }
    } catch(e) { err.style.color = 'var(--accent)'; err.textContent = '网络错误'; }
  }
  async function doKeySubmit() {
    const provider = document.getElementById('ksProv').value;
    const base_url = document.getElementById('ksUrl').value.trim();
    const api_key = document.getElementById('ksKey').value.trim();
    const model = document.getElementById('ksModel').value.trim();
    const description = document.getElementById('ksDesc').value.trim();
    const days = Number(document.getElementById('ksDays').value) > 0 ? Number(document.getElementById('ksDays').value) : 7;
    const required_credits = Number(document.getElementById('ksCredits').value) || 0;
    const max_claimers = Number(document.getElementById('ksMax').value) || 5;
    const err = document.getElementById('ksErr');
    err.style.color = 'var(--ink-3)'; err.textContent = '提交并测试中…';
    try {
      const r = await fetch(API + '/api/keys/submit', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ provider, base_url, api_key, model, description, days, required_credits, max_claimers })
      }).then(r=>r.json());
      if (r.success) {
        await refreshMyCredits();
        toast(r.message || 'Key 测试通过，已加入互享池');
        closeModal();
        keyPoolTab = 'shares';
        renderExchange();
      } else { err.style.color = 'var(--accent)'; err.textContent = r.error || '提交失败'; }
    } catch(e) { err.style.color = 'var(--accent)'; err.textContent = '网络错误'; }
  }
  async function claimKey(id) {
    if (!confirm('确认领取？将扣除对应积分，领取后可在「我的领取」查看完整 Key')) return;
    try {
      const r = await fetch(API + '/api/keys/' + id + '/claim', { method: 'POST', headers: authHeaders() }).then(r=>r.json());
      if (r.success) { currentUser.credits = r.remaining_credits; toast(r.message); loadKeyPool(); renderExchange(); }
      else { toast(r.error || '领取失败'); }
    } catch(e) { toast('网络错误'); }
  }
  async function viewKey(id) {
    try {
      const r = await fetch(API + '/api/keys/' + id + '/view', { headers: authHeaders() }).then(r=>r.json());
      if (r.success) {
        const d = r.data;
        openModal('<h3>Key <em>详情</em></h3><div class="modal-sub">@' + escapeHtml(d.owner_name) + ' 分享 · ' + (d.provider==='claude'?'Claude':'OpenAI') + ' 格式</div>' +
          '<div class="field"><label>Base URL</label><input value="' + escapeHtml(d.base_url) + '" readonly onclick="this.select()" style="font-family:IBM Plex Mono,monospace;font-size:12px"></div>' +
          '<div class="field"><label>API Key</label><input value="' + escapeHtml(d.api_key) + '" readonly onclick="this.select()" style="font-family:IBM Plex Mono,monospace;font-size:12px"></div>' +
          '<div class="field"><label>模型</label><input value="' + escapeHtml(d.model) + '" readonly></div>' +
          (d.description ? '<div class="field"><label>简介</label><input value="' + escapeHtml(d.description) + '" readonly></div>' : '') +
          '<div style="font-size:11px;color:var(--amber);text-align:center;margin-top:8px">点击输入框可复制，请勿滥用</div>' +
          '<button class="modal-btn" style="background:var(--ink-3);margin-top:14px" onclick="closeModal();renderExchange()">返回列表</button>');
      } else { toast(r.error || '查看失败'); }
    } catch(e) { toast('网络错误'); }
  }
  async function deleteKey(id) {
    if (!confirm('确认撤回这个 Key？撤回后其他人将无法领取')) return;
    try {
      const r = await fetch(API + '/api/keys/' + id + '/delete', { method: 'POST', headers: authHeaders() }).then(r=>r.json());
      if (r.success) { toast('已撤回'); renderExchange(); }
      else { toast(r.error || '操作失败'); }
    } catch(e) { toast('网络错误'); }
  }
  async function loadMyClaims() {
    const box = kpBox(); if (!box) return;
    box.innerHTML = '<div class="loading">载入中</div>';
    try {
      const r = await fetch(API + '/api/keys/my-claims', { headers: authHeaders() }).then(r=>r.json());
      if (!r.success || r.data.length === 0) {
        box.innerHTML = '<div style="text-align:center;padding:24px;color:var(--ink-3);font-size:13px">还没有领取过任何 Key</div>';
        return;
      }
      box.innerHTML = r.data.map(k => {
        const prov = k.provider === 'claude' ? 'Claude' : 'OpenAI';
        const expired = k.key_status !== 'active' && k.key_status !== 'claimed_out';
        const remain = Math.max(0, Math.ceil((new Date(k.expires_at).getTime() - Date.now()) / (1000*60*60*24)));
        return '<div class="key-card">' +
          '<div class="key-top">' +
            '<span class="key-prov ' + k.provider + '">' + prov + '</span>' +
            '<span class="key-model">' + escapeHtml(k.model) + '</span>' +
            '<span class="key-remain">' + (expired ? '已失效' : '剩 ' + remain + ' 天') + ' · 花 ' + k.cost_credits + ' 积分</span>' +
          '</div>' +
          '<div class="key-desc">' + (k.description ? escapeHtml(k.description) : '—') + '</div>' +
          '<div class="key-meta">@' + escapeHtml(k.owner_name) + ' · ' + escapeHtml(k.base_url) + '</div>' +
          '<div class="key-actions">' +
            (expired ? '<button class="review-btn" disabled style="opacity:.5">已失效</button>' : '<button class="review-btn approve" onclick="viewKey(' + k.key_id + ')">查看 Key</button>') +
          '</div>' +
        '</div>';
      }).join('');
    } catch(e) { box.innerHTML = '<div style="text-align:center;padding:24px;color:var(--ink-3)">加载失败</div>'; }
  }
  async function loadMyShares() {
    const box = kpBox(); if (!box) return;
    box.innerHTML = '<div class="loading">载入中</div>';
    try {
      const r = await fetch(API + '/api/keys/my-shares', { headers: authHeaders() }).then(r=>r.json());
      if (!r.success || r.data.length === 0) {
        box.innerHTML = '<div style="text-align:center;padding:24px;color:var(--ink-3);font-size:13px">还没有分享过 Key</div>';
        return;
      }
      box.innerHTML = r.data.map(k => {
        const prov = k.provider === 'claude' ? 'Claude' : 'OpenAI';
        const remain = Math.max(0, Math.ceil((new Date(k.expires_at).getTime() - Date.now()) / (1000*60*60*24)));
        const statusText = k.status === 'active' ? '进行中' : (k.status === 'claimed_out' ? '已领满' : (k.status === 'expired' ? '已过期' : '已撤回'));
        return '<div class="key-card">' +
          '<div class="key-top">' +
            '<span class="key-prov ' + k.provider + '">' + prov + '</span>' +
            '<span class="key-model">' + escapeHtml(k.model) + '</span>' +
            '<span class="key-remain">' + statusText + ' · 剩 ' + remain + ' 天</span>' +
          '</div>' +
          '<div class="key-desc">' + (k.description ? escapeHtml(k.description) : '—') + '</div>' +
          '<div class="key-meta">领取 ' + k.claimed_count + '/' + k.max_claimers + ' · ' + k.required_credits + ' 积分/人 · ' + escapeHtml(k.base_url) + '</div>' +
          '<div class="key-actions">' +
            '<button class="review-btn approve" onclick="viewKey(' + k.id + ')">查看</button>' +
            (k.status === 'active' ? '<button class="review-btn reject" onclick="deleteKey(' + k.id + ')">撤回</button>' : '') +
          '</div>' +
        '</div>';
      }).join('');
    } catch(e) { box.innerHTML = '<div style="text-align:center;padding:24px;color:var(--ink-3)">加载失败</div>'; }
  }

  // ===== 投稿已迁移至 /submit 独立页面 =====

  // ===== 工具 =====
  function escapeHtml(s) {
    return String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2200);
  }
  function render() { renderNav(); renderSubtabs(); loadMain(); loadStats(); }

  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  async function boot() {
    await checkLogin();
    // 首次进入：默认板块没内容时，自动落到第一个有内容的板块，避免首屏「暂无条目」
    try {
      const probe = await fetch(API + '/api/activities?main_cat=' + currentMain + '&limit=1').then(r=>r.json());
      if (!(probe.success && probe.data && probe.data.length)) {
        for (const m of ['api','products','news','cases']) {
          const r = await fetch(API + '/api/activities?main_cat=' + m + '&limit=1').then(r=>r.json());
          if (r.success && r.data && r.data.length) {
            currentMain = m;
            const sub = r.data[0].sub_cat;
            currentSub = MAIN_MAP[m].subs.some(s => s.v === sub) ? sub : MAIN_MAP[m].subs[0].v;
            break;
          }
        }
      }
    } catch(e) {}
    render();
  }
  boot();
</script>
</body>
</html>`;
}
