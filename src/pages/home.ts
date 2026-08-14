// ===== Web 首页 =====
// 设计方向：Editorial Guide - 免费资源指南
// 浅色暖调纸面 + 编辑设计 + 长期/短期双视图 + 下拉分组索引

export function getHomePage(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>APIFREE · 免费资源指南</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=IBM+Plex+Sans:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  *,*::before,*::after { margin:0; padding:0; box-sizing:border-box; }

  :root {
    /* 浅色暖调纸面 - 5 层色彩分层 */
    --paper: #F1ECE0;       /* 底纸 - 暖米白 */
    --surface: #FAF6EC;     /* 卡面 */
    --surface-2: #FFFFFF;   /* hover/浮层 */
    --rule: #D9CFBC;        /* 分割线 */
    --rule-soft: #E4DCC9;   /* 软分割 */
    --ink: #2A2218;         /* 主墨 - 深咖 */
    --ink-2: #5C4F3F;       /* 次墨 */
    --ink-3: #8A7B66;       /* 弱墨 */
    --ink-4: #B3A48C;       /* 最弱 */
    --accent: #C8553D;      /* 赤陶红 */
    --accent-soft: rgba(200,85,61,.1);
    --amber: #A6731B;       /* 深琥珀 - 限时 */
    --amber-soft: rgba(166,115,27,.12);
    --moss: #5C7A4A;        /* 苔绿 - 免费/官方 */
    --moss-soft: rgba(92,122,74,.12);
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

  /* ============ 刊头 ============ */
  .masthead {
    background: var(--surface);
    border-bottom: 1px solid var(--rule);
  }
  .mast-inner {
    max-width: 1100px;
    margin: 0 auto;
    padding: 22px 40px 0;
  }
  .mast-top {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 24px;
    padding-bottom: 14px;
  }
  .mast-left {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    color: var(--ink-3);
    letter-spacing: .04em;
    line-height: 1.7;
  }
  .mast-left b { color: var(--ink-2); font-weight: 500; }
  .mast-title {
    font-family: 'Instrument Serif', serif;
    font-size: 38px;
    font-weight: 400;
    letter-spacing: -.01em;
    line-height: 1;
    text-align: center;
  }
  .mast-title em { font-style: italic; color: var(--accent); }
  .mast-right {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    color: var(--ink-3);
    text-align: right;
    letter-spacing: .04em;
    line-height: 1.7;
  }
  .mast-right .stat { color: var(--ink); font-weight: 600; font-size: 13px; }

  /* 长期/短期 主切换 - 像杂志栏目 */
  .views {
    display: flex;
    justify-content: center;
    gap: 0;
    border-top: 1px solid var(--rule-soft);
  }
  .view-tab {
    font-family: 'Instrument Serif', serif;
    font-size: 17px;
    font-weight: 400;
    padding: 12px 32px;
    background: transparent;
    color: var(--ink-3);
    border: none;
    border-bottom: 2px solid transparent;
    cursor: pointer;
    transition: color .15s, border-color .15s;
    letter-spacing: .01em;
    position: relative;
  }
  .view-tab .num {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    color: var(--ink-4);
    margin-left: 6px;
    vertical-align: super;
  }
  .view-tab.on { color: var(--ink); border-bottom-color: var(--accent); }
  .view-tab:not(.on):hover { color: var(--ink-2); }
  .view-tab em { font-style: italic; }

  /* ============ 工具栏 ============ */
  .toolbar {
    background: var(--paper);
    border-bottom: 1px solid var(--rule);
    position: sticky;
    top: 0;
    z-index: 50;
  }
  .toolbar-inner {
    max-width: 1100px;
    margin: 0 auto;
    padding: 10px 40px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  /* 下拉菜单组 */
  .menus { display: flex; gap: 4px; flex-wrap: wrap; }
  .menu { position: relative; }
  .menu-btn {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 12px;
    font-weight: 500;
    padding: 7px 14px 7px 12px;
    background: var(--surface);
    color: var(--ink-2);
    border: 1px solid var(--rule);
    cursor: pointer;
    letter-spacing: .02em;
    transition: all .15s;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .menu-btn:hover { background: var(--surface-2); color: var(--ink); border-color: var(--ink-3); }
  .menu-btn.on { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .menu-btn .chev { font-size: 9px; transition: transform .2s; }
  .menu.open .menu-btn .chev { transform: rotate(180deg); }
  .menu-btn .active-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); display: none; }
  .menu-btn.has-filter .active-dot { display: inline-block; }

  .menu-list {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    min-width: 160px;
    background: var(--surface-2);
    border: 1px solid var(--rule);
    box-shadow: 0 6px 24px rgba(42,34,24,.08);
    opacity: 0;
    transform: translateY(-4px);
    pointer-events: none;
    transition: opacity .15s, transform .15s;
    z-index: 60;
    padding: 4px;
  }
  .menu.open .menu-list { opacity: 1; transform: translateY(0); pointer-events: auto; }
  .menu-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 12px;
    color: var(--ink-2);
    cursor: pointer;
    transition: background .12s, color .12s;
  }
  .menu-item:hover { background: var(--paper); color: var(--ink); }
  .menu-item.on { color: var(--accent); font-weight: 600; }
  .menu-item .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--cat-c, var(--ink-4)); flex-shrink: 0; }
  .menu-item .cnt { margin-left: auto; font-family: 'IBM Plex Mono', monospace; font-size: 10px; color: var(--ink-4); }
  .menu-item.all { border-bottom: 1px solid var(--rule-soft); margin-bottom: 2px; padding-bottom: 8px; }

  .actions { display: flex; gap: 6px; align-items: center; }
  .btn {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 12px;
    font-weight: 500;
    padding: 7px 14px;
    cursor: pointer;
    letter-spacing: .02em;
    transition: all .15s;
    border: 1px solid var(--rule);
    background: var(--surface);
    color: var(--ink);
  }
  .btn:hover { border-color: var(--ink-2); background: var(--surface-2); }
  .btn-primary { background: var(--accent); color: var(--surface); border-color: var(--accent); }
  .btn-primary:hover { background: #B04830; border-color: #B04830; }

  /* 来源切换 */
  .src-seg {
    display: flex;
    border: 1px solid var(--rule);
  }
  .src-seg button {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 11px;
    padding: 6px 12px;
    background: var(--surface);
    color: var(--ink-3);
    border: none;
    border-right: 1px solid var(--rule);
    cursor: pointer;
    transition: all .12s;
  }
  .src-seg button:last-child { border-right: none; }
  .src-seg button.on { background: var(--ink); color: var(--paper); }
  .src-seg button:not(.on):hover { color: var(--ink); }

  /* ============ 主体 ============ */
  main {
    max-width: 1100px;
    margin: 0 auto;
    padding: 24px 40px 80px;
  }

  .section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    border-bottom: 1px solid var(--rule);
    padding-bottom: 10px;
    margin-bottom: 6px;
  }
  .section-head h2 {
    font-family: 'Instrument Serif', serif;
    font-size: 24px;
    font-weight: 400;
    letter-spacing: -.005em;
  }
  .section-head h2 em { font-style: italic; color: var(--accent); }
  .section-meta {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    color: var(--ink-3);
    letter-spacing: .04em;
  }

  /* 条目卡片 */
  .entry {
    background: var(--surface);
    border: 1px solid var(--rule-soft);
    margin-bottom: 8px;
    opacity: 0;
    animation: fadeIn .3s ease forwards;
    transition: border-color .15s, background .15s;
  }
  .entry:hover { border-color: var(--rule); }
  @keyframes fadeIn { to { opacity: 1; } }

  .entry-main {
    display: grid;
    grid-template-columns: 44px 1fr auto;
    gap: 18px;
    padding: 16px 20px;
    align-items: start;
    cursor: pointer;
    transition: background .12s;
  }
  .entry-main:hover { background: var(--surface-2); }
  .entry.locked .entry-main { cursor: default; }

  .entry-num {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 12px;
    font-weight: 500;
    color: var(--ink-4);
    padding-top: 3px;
    letter-spacing: .02em;
  }
  .entry-main:hover .entry-num { color: var(--accent); }

  .entry-body { min-width: 0; }
  .entry-tags {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 5px;
    flex-wrap: wrap;
  }
  .cat {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: .08em;
    color: var(--cat-c, var(--ink-2));
  }
  .cat::before { content: '●'; margin-right: 4px; font-size: 7px; vertical-align: middle; }
  .platform {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 11px;
    color: var(--ink-3);
    font-weight: 500;
  }
  .platform::before { content: '/ '; color: var(--ink-4); }

  /* 来源标记 - 用户投稿显示用户名 */
  .origin {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    padding: 1px 7px;
    border: 1px solid var(--rule);
    color: var(--ink-3);
    letter-spacing: .03em;
  }
  .origin.official { color: var(--moss); border-color: rgba(92,122,74,.3); background: var(--moss-soft); }
  .origin.ugc { color: var(--accent); border-color: rgba(200,85,61,.25); }

  .entry h3 {
    font-family: 'Instrument Serif', serif;
    font-size: 20px;
    font-weight: 400;
    line-height: 1.3;
    color: var(--ink);
    margin-bottom: 3px;
    letter-spacing: -.005em;
  }
  .limited-mark {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    color: var(--amber);
    vertical-align: middle;
    margin-left: 8px;
    letter-spacing: .06em;
    font-weight: 500;
    padding: 1px 6px;
    border: 1px solid rgba(166,115,27,.3);
    background: var(--amber-soft);
  }
  .entry-summary {
    font-size: 13px;
    color: var(--ink-2);
    line-height: 1.5;
  }

  /* 展开区 - 推荐理由 */
  .entry-expand {
    max-height: 0;
    overflow: hidden;
    transition: max-height .3s ease;
    border-top: 1px solid transparent;
  }
  .entry.expanded .entry-expand {
    max-height: 200px;
    border-top: 1px solid var(--rule-soft);
  }
  .reason {
    padding: 14px 20px 16px 82px;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 20px;
    align-items: start;
  }
  .reason-label {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    color: var(--accent);
    text-transform: uppercase;
    letter-spacing: .1em;
    margin-bottom: 4px;
  }
  .reason-text {
    font-family: 'Instrument Serif', serif;
    font-style: italic;
    font-size: 15px;
    color: var(--ink-2);
    line-height: 1.55;
  }
  .reason-meta {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    color: var(--ink-4);
    text-align: right;
    line-height: 1.8;
    letter-spacing: .03em;
  }

  /* 福利金额 - 价格标签 */
  .benefit {
    font-family: 'Instrument Serif', serif;
    font-size: 17px;
    font-style: italic;
    color: var(--accent);
    text-align: right;
    white-space: nowrap;
    padding-top: 2px;
  }
  .benefit small {
    display: block;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 9px;
    font-style: normal;
    color: var(--ink-4);
    text-transform: uppercase;
    letter-spacing: .1em;
    margin-top: 2px;
  }

  /* VIP 锁定 */
  .entry.locked .entry-body,
  .entry.locked .benefit { filter: blur(3px); opacity: .3; pointer-events: none; user-select: none; }
  .lock-tag {
    position: absolute;
    right: 20px;
    top: 50%;
    transform: translateY(-50%);
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    color: var(--amber);
    border: 1px solid var(--amber);
    padding: 3px 10px;
    letter-spacing: .1em;
    background: var(--surface);
    text-transform: uppercase;
  }
  .entry { position: relative; }

  /* 空状态 */
  .empty {
    text-align: center;
    padding: 70px 20px;
    color: var(--ink-3);
  }
  .empty h3 {
    font-family: 'Instrument Serif', serif;
    font-size: 22px;
    font-style: italic;
    color: var(--ink-2);
    margin-bottom: 6px;
    font-weight: 400;
  }
  .empty p { font-size: 13px; color: var(--ink-4); }

  .loading { text-align: center; padding: 60px; color: var(--ink-3); font-family: 'IBM Plex Mono', monospace; font-size: 12px; letter-spacing: .1em; }
  .loading::after { content: '...'; animation: dots 1.4s infinite; }
  @keyframes dots { 0%,20%{content:'.  ';} 40%{content:'.. ';} 60%,100%{content:'...';} }

  /* Toast */
  .toast {
    position: fixed;
    bottom: 32px;
    left: 50%;
    transform: translateX(-50%) translateY(16px);
    background: var(--ink);
    color: var(--paper);
    padding: 10px 22px;
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 13px;
    font-weight: 500;
    opacity: 0;
    transition: all .3s cubic-bezier(.2,.7,.3,1);
    z-index: 999;
    pointer-events: none;
  }
  .toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

  /* 页脚 */
  footer {
    border-top: 1px solid var(--rule);
    padding: 22px 40px;
    text-align: center;
    background: var(--surface);
  }
  .colophon {
    max-width: 1100px;
    margin: 0 auto;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    color: var(--ink-4);
    letter-spacing: .08em;
    text-transform: uppercase;
    line-height: 1.8;
  }
  .colophon a { color: var(--ink-3); text-decoration: none; border-bottom: 1px solid var(--rule); }
  .colophon a:hover { color: var(--accent); border-color: var(--accent); }

  @media (max-width: 720px) {
    .mast-inner { padding: 16px 20px 0; }
    .mast-top { grid-template-columns: 1fr; gap: 6px; }
    .mast-left, .mast-right { text-align: center; font-size: 10px; }
    .mast-title { font-size: 30px; }
    .view-tab { padding: 10px 20px; font-size: 15px; }
    .toolbar-inner { padding: 8px 20px; }
    main { padding: 20px 20px 60px; }
    .entry-main { grid-template-columns: 28px 1fr; gap: 12px; padding: 14px 16px; }
    .benefit { grid-column: 2; text-align: left; padding-top: 4px; }
    .reason { padding: 12px 16px 14px 56px; grid-template-columns: 1fr; }
    .lock-tag { right: 16px; }
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
  }

  /* ============ 弹窗 ============ */
  .modal-mask {
    position: fixed; inset: 0;
    background: rgba(42,34,24,.5);
    backdrop-filter: blur(4px);
    z-index: 200;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }
  .modal-mask.show { display: flex; animation: fadeIn .2s; }
  .modal {
    background: var(--surface);
    border: 1px solid var(--rule);
    max-width: 420px;
    width: 100%;
    padding: 32px 32px 28px;
    position: relative;
    box-shadow: 0 12px 48px rgba(42,34,24,.16);
  }
  .modal-close {
    position: absolute;
    top: 14px; right: 16px;
    background: none;
    border: none;
    font-size: 22px;
    color: var(--ink-3);
    cursor: pointer;
    line-height: 1;
  }
  .modal-close:hover { color: var(--ink); }
  .modal h3 {
    font-family: 'Instrument Serif', serif;
    font-size: 26px;
    font-weight: 400;
    margin-bottom: 4px;
  }
  .modal h3 em { font-style: italic; color: var(--accent); }
  .modal .modal-sub {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    color: var(--ink-3);
    margin-bottom: 20px;
    letter-spacing: .04em;
  }
  .field { margin-bottom: 14px; }
  .field label {
    display: block;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    color: var(--ink-3);
    text-transform: uppercase;
    letter-spacing: .08em;
    margin-bottom: 5px;
  }
  .field input, .field select, .field textarea {
    width: 100%;
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 14px;
    padding: 9px 12px;
    background: var(--surface-2);
    border: 1px solid var(--rule);
    color: var(--ink);
    border-radius: 0;
    outline: none;
    transition: border-color .15s;
  }
  .field input:focus, .field select:focus, .field textarea:focus { border-color: var(--accent); }
  .field textarea { resize: vertical; min-height: 60px; }
  .modal-btn {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 13px;
    font-weight: 600;
    padding: 11px;
    width: 100%;
    background: var(--accent);
    color: var(--surface);
    border: none;
    cursor: pointer;
    margin-top: 4px;
    transition: background .15s;
  }
  .modal-btn:hover { background: #B04830; }
  .modal-btn:disabled { opacity: .5; cursor: not-allowed; }
  .modal-switch {
    text-align: center;
    margin-top: 14px;
    font-size: 12px;
    color: var(--ink-3);
  }
  .modal-switch a { color: var(--accent); cursor: pointer; text-decoration: none; border-bottom: 1px solid var(--accent); }
  .modal-err {
    color: var(--accent);
    font-size: 12px;
    margin-top: 8px;
    min-height: 16px;
  }
  .modal-row { display: flex; gap: 10px; }
  .modal-row .field { flex: 1; }
</style>
</head>
<body>

<header class="masthead">
  <div class="mast-inner">
    <div class="mast-top">
      <div class="mast-left">
        VOL. 01 · 2026<br>
        <b>免费资源</b> 指南
      </div>
      <h1 class="mast-title">API<em>FREE</em></h1>
      <div class="mast-right">
        <span class="stat" id="mastCount">—</span> 条收录<br>
        自动采集 · 每 6 小时
      </div>
    </div>
    <div class="views">
      <button class="view-tab on" data-dur="long" onclick="switchView('long')">长期 <em>福利</em><span class="num" id="cntLong">—</span></button>
      <button class="view-tab" data-dur="short" onclick="switchView('short')">短期 <em>快讯</em><span class="num" id="cntShort">—</span></button>
    </div>
  </div>
</header>

<div class="toolbar">
  <div class="toolbar-inner">
    <div class="menus" id="menus"></div>
    <div class="actions">
      <div class="src-seg">
        <button class="on" data-src="all" onclick="switchSrc('all')">全部</button>
        <button data-src="official" onclick="switchSrc('official')">官方</button>
        <button data-src="ugc" onclick="switchSrc('ugc')">读者</button>
      </div>
      <button class="btn" id="submitBtn" onclick="openSubmit()" style="display:none">投稿</button>
      <button class="btn btn-primary" onclick="triggerAgent()">采集</button>
      <button class="btn" id="authBtn" onclick="openAuth()">登录</button>
    </div>
  </div>
</div>

<main>
  <div class="section-head">
    <h2 id="secTitle">长期 <em>福利</em></h2>
    <span class="section-meta" id="secMeta">—</span>
  </div>
  <div id="list"><div class="loading">载入中</div></div>
</main>

<footer>
  <div class="colophon">
    APIFREE · 开源采集 · 闭源选品 · 编辑部出品<br>
    <a href="/api/health">系统状态</a> · <a href="/api/agent/logs">采集日志</a> · 本页由 Cloudflare Workers 驱动
  </div>
</footer>

<div class="toast" id="toast"></div>

<!-- 弹窗：登录/注册/投稿 -->
<div class="modal-mask" id="modalMask" onclick="if(event.target===this)closeModal()">
  <div class="modal" id="modalBox">
    <button class="modal-close" onclick="closeModal()">×</button>
    <div id="modalBody"></div>
  </div>
</div>

<script>
  const API = '';
  let currentView = 'long';   // long | short
  let currentSrc = 'all';     // all | official | ugc
  let currentCat = '';        // 当前选中的分类
  let expandedId = null;      // 当前展开的条目
  let isVip = false;

  // ===== 登录态管理 =====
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
      if (r.success) { currentUser = r.user; isVip = r.user.is_vip == 1; }
      else { localStorage.removeItem('apifree_token'); currentUser = null; }
    } catch(e) { localStorage.removeItem('apifree_token'); }
    updateAuthUI();
  }
  function updateAuthUI() {
    const btn = document.getElementById('authBtn');
    const sub = document.getElementById('submitBtn');
    if (currentUser) {
      btn.textContent = currentUser.username;
      btn.onclick = openProfile;
      sub.style.display = '';
    } else {
      btn.textContent = '登录';
      btn.onclick = openAuth;
      sub.style.display = 'none';
    }
  }

  // ===== 弹窗 =====
  function openModal(html) {
    document.getElementById('modalBody').innerHTML = html;
    document.getElementById('modalMask').classList.add('show');
  }
  function closeModal() {
    document.getElementById('modalMask').classList.remove('show');
  }

  function openAuth() {
    openModal('<h3>欢迎<em>回来</em></h3><div class="modal-sub">登录后可查看短期快讯、投稿</div>' +
      '<div class="field"><label>邮箱</label><input type="email" id="loginEmail" placeholder="you@example.com"></div>' +
      '<div class="field"><label>密码</label><input type="password" id="loginPw" placeholder="至少 6 位"></div>' +
      '<div class="modal-err" id="loginErr"></div>' +
      '<button class="modal-btn" onclick="doLogin()">登录</button>' +
      '<div class="modal-switch">还没有账号？<a onclick="openRegister()">注册</a></div>');
  }
  function openRegister() {
    openModal('<h3>加入<em>APIFREE</em></h3><div class="modal-sub">注册即可查看短期快讯、投稿福利</div>' +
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
        currentUser = r.user; isVip = r.user.is_vip == 1;
        closeModal(); updateAuthUI(); loadActivities();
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
        currentUser = r.user; isVip = r.user.is_vip == 1;
        closeModal(); updateAuthUI(); loadActivities();
        toast(r.user.is_admin ? '注册成功，你是管理员' : '注册成功');
      } else { err.textContent = r.error || '注册失败'; }
    } catch(e) { err.textContent = '网络错误'; }
  }
  function openProfile() {
    openModal('<h3>个人<em>中心</em></h3><div class="modal-sub">@' + escapeHtml(currentUser.username) + '</div>' +
      '<div style="font-size:13px;color:var(--ink-2);line-height:1.8;margin-bottom:16px">' +
        '邮箱：' + escapeHtml(currentUser.email) + '<br>' +
        '投稿数：' + (currentUser.submission_count||0) + '<br>' +
        '身份：' + (currentUser.is_admin?'管理员':'普通用户') + (isVip?' · VIP':'') +
      '</div>' +
      (currentUser.is_admin ? '<a href="/admin" target="_blank" style="display:block;text-align:center;font-size:13px;color:var(--accent);margin-bottom:10px;border:1px solid var(--accent);padding:10px">进入管理后台</a>' : '') +
      '<button class="modal-btn" style="background:var(--ink-3)" onclick="doLogout()">退出登录</button>');
  }
  function doLogout() {
    localStorage.removeItem('apifree_token');
    currentUser = null; isVip = false;
    closeModal(); updateAuthUI(); loadActivities();
    toast('已退出');
  }

  // ===== 投稿 =====
  function openSubmit() {
    if (!currentUser) { openAuth(); return; }
    const catOpts = ['llm:大模型','image:图片生成','video:视频生成','voice:语音合成','infra:基础设施','database:数据库','auth:认证服务','sms:短信通讯','search:搜索API','map:地图API','other:其他']
      .map(o => { const [v,l] = o.split(':'); return '<option value="' + v + '">' + l + '</option>'; }).join('');
    openModal('<h3>投稿<em>福利</em></h3><div class="modal-sub">提交后由官方审核，录用后展示</div>' +
      '<div class="field"><label>平台名称 *</label><input id="subPlatform" placeholder="如 OpenAI、Cloudflare"></div>' +
      '<div class="field"><label>福利标题 *</label><input id="subTitle" placeholder="如 新用户 $5 额度"></div>' +
      '<div class="modal-row"><div class="field"><label>分类</label><select id="subCat">' + catOpts + '</select></div>' +
      '<div class="field"><label>福利金额</label><input id="subBenefit" placeholder="如 $5 / 10万次"></div></div>' +
      '<div class="field"><label>来源链接</label><input id="subUrl" placeholder="https://..."></div>' +
      '<div class="field"><label>简介</label><textarea id="subDesc" placeholder="福利描述、领取方式等"></textarea></div>' +
      '<div class="field"><label><input type="checkbox" id="subLimited" style="width:auto;margin-right:6px">短期限时活动（勾选后归入短期快讯）</label></div>' +
      '<div class="modal-err" id="subErr"></div>' +
      '<button class="modal-btn" onclick="doSubmit()">提交投稿</button>');
  }
  async function doSubmit() {
    const platform = document.getElementById('subPlatform').value.trim();
    const title = document.getElementById('subTitle').value.trim();
    const category = document.getElementById('subCat').value;
    const source_url = document.getElementById('subUrl').value.trim();
    const description = document.getElementById('subDesc').value.trim();
    const benefit_amount = document.getElementById('subBenefit').value.trim();
    const is_time_limited = document.getElementById('subLimited').checked;
    const err = document.getElementById('subErr');
    err.textContent = '';
    if (!platform || !title) { err.textContent = '平台和标题必填'; return; }
    try {
      const r = await fetch(API + '/api/activities/submit', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ platform, title, category, source_url, description, benefit_amount, is_time_limited })
      }).then(r=>r.json());
      if (r.success) { closeModal(); toast('投稿成功，等待审核'); }
      else { err.textContent = r.error || '投稿失败'; }
    } catch(e) { err.textContent = '网络错误'; }
  }

  // 分类分组 - 下拉菜单结构
  const GROUPS = [
    { key:'ai', label:'AI 算力', cats:[
      {v:'llm', label:'大模型', color:'#C8553D'},
      {v:'image', label:'图片生成', color:'#A6731B'},
      {v:'video', label:'视频生成', color:'#B04830'},
      {v:'voice', label:'语音合成', color:'#5C7A4A'}
    ]},
    { key:'dev', label:'开发工具', cats:[
      {v:'infra', label:'基础设施', color:'#6B8E9E'},
      {v:'database', label:'数据库', color:'#D08C5E'},
      {v:'auth', label:'认证服务', color:'#A6731B'}
    ]},
    { key:'comm', label:'通讯搜索', cats:[
      {v:'sms', label:'短信通讯', color:'#C47A8A'},
      {v:'search', label:'搜索 API', color:'#5C7A4A'},
      {v:'map', label:'地图 API', color:'#7A9D6F'}
    ]},
    { key:'other', label:'其他', cats:[
      {v:'other', label:'其他福利', color:'#8A7B66'}
    ]}
  ];
  const CAT_MAP = {};
  GROUPS.forEach(g => g.cats.forEach(c => CAT_MAP[c.v] = c));

  function renderMenus() {
    const html = GROUPS.map(g => {
      const hasFilter = currentCat && g.cats.some(c => c.v === currentCat);
      const items = '<div class="menu-item all' + (!currentCat || !g.cats.some(c=>c.v===currentCat) ? '' : '') + '" onclick="pickCat(\\'\\')"><span class="dot" style="background:var(--ink-4)"></span>全部<span class="cnt">—</span></div>' +
        g.cats.map(c =>
          '<div class="menu-item' + (currentCat===c.v?' on':'') + '" onclick="pickCat(\\'' + c.v + '\\')"><span class="dot" style="background:' + c.color + '"></span>' + c.label + '<span class="cnt" id="cnt-' + c.v + '">—</span></div>'
        ).join('');
      return '<div class="menu" data-group="' + g.key + '">' +
        '<button class="menu-btn' + (hasFilter?' has-filter':'') + '" onclick="toggleMenu(\\'' + g.key + '\\')">' +
        '<span class="active-dot"></span>' + g.label + '<span class="chev">▾</span></button>' +
        '<div class="menu-list">' + items + '</div></div>';
    }).join('');
    document.getElementById('menus').innerHTML = html;
  }

  function toggleMenu(key) {
    const m = document.querySelector('.menu[data-group="' + key + '"]');
    const wasOpen = m.classList.contains('open');
    document.querySelectorAll('.menu').forEach(x => x.classList.remove('open'));
    if (!wasOpen) m.classList.add('open');
  }

  function pickCat(cat) {
    currentCat = cat;
    document.querySelectorAll('.menu').forEach(x => x.classList.remove('open'));
    renderMenus();
    loadActivities();
  }

  async function loadStats() {
    try {
      const r = await fetch(API + '/api/health').then(r=>r.json());
      if (r.success) {
        document.getElementById('mastCount').textContent = r.stats.total_activities;
      }
    } catch(e) {}
    // 长短期计数
    try {
      const [lo, sh] = await Promise.all([
        fetch(API + '/api/activities?duration=long&limit=1').then(r=>r.json()),
        fetch(API + '/api/activities?duration=short&limit=1').then(r=>r.json())
      ]);
      // 用总数近似（limit=1 仍返回全部 count）
    } catch(e) {}
  }

  async function loadActivities() {
    const params = new URLSearchParams({ limit: '60' });
    params.set('duration', currentView);
    if (currentSrc !== 'all') params.set('source', currentSrc);
    if (currentCat) params.set('category', currentCat);
    document.getElementById('list').innerHTML = '<div class="loading">载入中</div>';
    try {
      const r = await fetch(API + '/api/activities?' + params, { headers: authHeaders() }).then(r=>r.json());
      if (r.success && r.data.length > 0) {
        document.getElementById('list').innerHTML = r.data.map((a,i) => renderEntry(a, i)).join('');
        const catLabel = currentCat ? (CAT_MAP[currentCat]?.label || currentCat) : '全分类';
        const srcLabel = currentSrc === 'all' ? '全来源' : (currentSrc === 'official' ? '官方' : '读者');
        document.getElementById('secMeta').textContent = '共 ' + r.data.length + ' 条 · ' + catLabel + ' · ' + srcLabel;
      } else {
        document.getElementById('list').innerHTML = '<div class="empty"><h3>暂无条目</h3><p>Agent 正在采集中，稍后再来看看</p></div>';
        document.getElementById('secMeta').textContent = '0 条';
      }
    } catch(e) {
      document.getElementById('list').innerHTML = '<div class="empty"><h3>载入失败</h3><p>请检查网络后重试</p></div>';
    }
  }

  function renderEntry(a, i) {
    const cat = CAT_MAP[a.category] || {label:'其他', color:'#8A7B66'};
    const locked = a.locked === true;
    const num = String(i + 1).padStart(3, '0');
    const delay = Math.min(i * 0.025, 0.25);

    // 来源标记：UGC 显示用户名，official 显示官方，其他显示平台
    let originHtml = '';
    if (a.source === 'ugc') {
      const name = a.submitter_name || '匿名读者';
      originHtml = '<span class="origin ugc">投稿 @' + escapeHtml(name) + '</span>';
    } else if (a.source === 'official') {
      originHtml = '<span class="origin official">官方收录</span>';
    } else {
      const srcLabel = {x:'X', xiaohongshu:'小红书', community:'社区'}[a.source] || a.source;
      originHtml = '<span class="origin">' + srcLabel + '</span>';
    }

    return '<article class="entry' + (locked?' locked':'') + '" data-id="' + a.id + '" style="--cat-c:' + cat.color + ';animation-delay:' + delay + 's">' +
      '<div class="entry-main" onclick="toggleExpand(' + a.id + ', ' + locked + ')">' +
        '<div class="entry-num">№' + num + '</div>' +
        '<div class="entry-body">' +
          '<div class="entry-tags">' +
            '<span class="cat">' + cat.label + '</span>' +
            '<span class="platform">' + escapeHtml(a.platform) + '</span>' +
            originHtml +
          '</div>' +
          '<h3>' + escapeHtml(a.title) +
            (a.is_time_limited==1 ? '<span class="limited-mark">限时</span>' : '') +
          '</h3>' +
          (a.ai_summary ? '<p class="entry-summary">' + escapeHtml(a.ai_summary) + '</p>' : '') +
        '</div>' +
        '<div class="benefit">' + escapeHtml(a.benefit_amount || '免费') +
          '<small>' + (a.benefit_type||'free').toUpperCase() + '</small>' +
        '</div>' +
      '</div>' +
      '<div class="entry-expand">' +
        '<div class="reason">' +
          '<div><div class="reason-label">编辑部推荐理由</div>' +
          '<div class="reason-text">' + escapeHtml(a.description || a.ai_summary || '暂无说明') + '</div></div>' +
          '<div class="reason-meta">' +
            '置信度 ' + Math.round((a.confidence||0)*100) + '%<br>' +
            '<a href="' + (a.source_url||'#') + '" target="_blank" rel="noopener" style="color:var(--accent);text-decoration:none;border-bottom:1px solid var(--accent)">访问来源 ↗</a><br>' +
            '<button class="btn" style="margin-top:6px;padding:4px 10px" onclick="event.stopPropagation();upvote(' + a.id + ',this)">▲ ' + a.upvotes + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      (locked ? '<span class="lock-tag">登录</span>' : '') +
    '</article>';
  }

  function toggleExpand(id, locked) {
    if (locked) { toast('登录后查看短期快讯'); openAuth(); return; }
    const el = document.querySelector('.entry[data-id="' + id + '"]');
    if (!el) return;
    if (expandedId === id) {
      el.classList.remove('expanded');
      expandedId = null;
    } else {
      document.querySelectorAll('.entry.expanded').forEach(e => e.classList.remove('expanded'));
      el.classList.add('expanded');
      expandedId = id;
    }
  }

  function escapeHtml(s) {
    return String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  function switchView(dur) {
    currentView = dur;
    expandedId = null;
    document.querySelectorAll('.view-tab').forEach(t => t.classList.toggle('on', t.dataset.dur === dur));
    document.getElementById('secTitle').innerHTML = dur === 'long' ? '长期 <em>福利</em>' : '短期 <em>快讯</em>';
    loadActivities();
  }

  function switchSrc(src) {
    currentSrc = src;
    document.querySelectorAll('.src-seg button').forEach(t => t.classList.toggle('on', t.dataset.src === src));
    loadActivities();
  }

  async function upvote(id, btn) {
    try {
      const r = await fetch(API + '/api/activities/' + id + '/upvote', {method:'POST'}).then(r=>r.json());
      if (r.success) {
        btn.textContent = '▲ ' + (parseInt(btn.textContent.replace(/\\D/g,'')) + 1);
        toast('已点赞');
      } else { toast(r.error || '操作失败'); }
    } catch(e) { toast('网络错误'); }
  }

  async function triggerAgent() {
    toast('采集中…');
    try {
      const r = await fetch(API + '/api/agent/run', {method:'POST'}).then(r=>r.json());
      if (r.success) {
        toast('采集已启动，稍后刷新');
        setTimeout(() => { loadActivities(); loadStats(); }, 5000);
      }
    } catch(e) { toast('触发失败'); }
  }

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // 点击外部关闭下拉
  document.addEventListener('click', e => {
    if (!e.target.closest('.menu')) document.querySelectorAll('.menu').forEach(x => x.classList.remove('open'));
  });

  // ESC 关闭弹窗
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  renderMenus();
  loadStats();
  checkLogin().then(() => loadActivities());
</script>
</body>
</html>`;
}
