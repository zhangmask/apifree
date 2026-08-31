// ===== 投稿页（洞犀 Rhinoloot）=====
// 大类 → 子类 → 分类专属结构化表单
// 编辑器：左侧 Markdown 源 / 右侧实时预览 + 工具栏 + 封面图选择

export function getSubmitPage(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>投稿 · 洞犀 Rhinoloot</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=IBM+Plex+Sans:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  *,*::before,*::after { margin:0; padding:0; box-sizing:border-box; }
  :root {
    --paper:#F1ECE0; --surface:#FAF6EC; --surface-2:#FFFFFF;
    --rule:#D9CFBC; --rule-soft:#E4DCC9;
    --ink:#2A2218; --ink-2:#5C4F3F; --ink-3:#8A7B66; --ink-4:#B3A48C;
    --accent:#C8553D; --moss:#5C7A4A; --amber:#A6731B;
  }
  body { font-family:'IBM Plex Sans',sans-serif; background:var(--paper); color:var(--ink); line-height:1.55; min-height:100vh; -webkit-font-smoothing:antialiased; }
  header { background:var(--surface); border-bottom:2px solid var(--ink); padding:14px 40px; display:flex; align-items:center; justify-content:space-between; }
  .title { font-family:'Instrument Serif',serif; font-size:24px; }
  .title em { font-style:italic; color:var(--accent); }
  .back { font-family:'IBM Plex Mono',monospace; font-size:11px; color:var(--ink-3); text-decoration:none; }
  .back:hover { color:var(--accent); }

  main { max-width:960px; margin:0 auto; padding:30px 24px 90px; }
  .page-head { margin-bottom:22px; }
  .page-head h1 { font-family:'Instrument Serif',serif; font-size:34px; font-weight:400; }
  .page-head h1 em { font-style:italic; color:var(--accent); }
  .page-head p { font-size:13px; color:var(--ink-3); margin-top:4px; }

  /* ===== 步骤指示 ===== */
  .step-bar { display:flex; align-items:center; gap:0; margin-bottom:24px; }
  .step-item { display:flex; align-items:center; gap:0; flex:1; }
  .step-num { width:26px; height:26px; border-radius:13px; display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:700; font-family:IBM Plex Mono,monospace; flex-shrink:0; transition:all .2s; }
  .step-label { font-size:12px; margin-left:7px; white-space:nowrap; transition:color .2s; }
  .step-line { flex:1; height:2px; background:var(--rule); margin:0 10px; }
  .step-item.done .step-num { background:var(--accent); color:#fff; }
  .step-item.done .step-label { color:var(--ink-2); }
  .step-item.active .step-num { background:var(--accent); color:#fff; }
  .step-item.active .step-label { color:var(--ink); font-weight:600; }
  .step-item.upcoming .step-num { background:var(--rule); color:var(--ink-4); }
  .step-item.upcoming .step-label { color:var(--ink-4); }

  .panel { background:var(--surface); border:1px solid var(--rule-soft); padding:22px 24px; margin-bottom:16px; }
  .panel h2 { font-family:'IBM Plex Mono',monospace; font-size:11px; letter-spacing:.2em; text-transform:uppercase; color:var(--ink-4); border-bottom:1px solid var(--rule-soft); padding-bottom:8px; margin-bottom:16px; }
  .field { margin-bottom:14px; }
  .field label { display:block; font-size:12px; color:var(--ink-2); font-weight:500; margin-bottom:5px; }
  .field label .req { color:var(--accent); }
  .field label .hint { font-weight:400; font-size:11px; color:var(--ink-4); margin-left:6px; }
  input, select, textarea {
    width:100%; font-family:'IBM Plex Sans',sans-serif; font-size:13px;
    padding:9px 11px; background:var(--surface-2); border:1px solid var(--rule); color:var(--ink); outline:none;
  }
  input:focus, select:focus, textarea:focus { border-color:var(--accent); }
  textarea { resize:vertical; }

  /* ===== 类目卡片 ===== */
  .cat-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:10px; }
  .cat-card { border:1px solid var(--rule); background:var(--surface-2); padding:14px 12px; cursor:pointer; text-align:center; transition:all .15s; }
  .cat-card .cn { font-family:'Instrument Serif',serif; font-size:18px; display:block; }
  .cat-card .en { font-family:'IBM Plex Mono',monospace; font-size:9px; color:var(--ink-4); letter-spacing:.15em; }
  .cat-card.on { border-color:var(--accent); background:#FBF1EC; }
  .cat-card.on .cn { color:var(--accent); }

  .subtabs { display:flex; flex-wrap:wrap; gap:8px; }
  .subtab { font-family:'IBM Plex Sans',sans-serif; font-size:13px; padding:8px 18px; border:1px solid var(--rule); background:var(--surface-2); cursor:pointer; color:var(--ink-2); }
  .subtab.on { background:var(--ink); color:var(--paper); border-color:var(--ink); }

  .chip-box { display:flex; flex-wrap:wrap; gap:7px; }
  .chip { font-size:12px; padding:5px 12px; border:1px solid var(--rule); background:var(--surface-2); cursor:pointer; color:var(--ink-2); user-select:none; }
  .chip.on { background:var(--moss); color:var(--surface); border-color:var(--moss); }

  .period-row { display:grid; grid-template-columns:1.2fr 1fr 1fr 34px; gap:8px; margin-bottom:8px; align-items:center; }
  .period-row button { height:36px; border:1px solid var(--rule); background:transparent; color:var(--ink-3); cursor:pointer; }
  .period-row button:hover { color:var(--accent); border-color:var(--accent); }
  .add-period { font-size:12px; color:var(--accent); background:none; border:none; cursor:pointer; padding:4px 0; }
  .add-period:hover { text-decoration:underline; }

  .check-row { display:flex; align-items:center; gap:8px; font-size:13px; color:var(--ink-2); }
  .check-row input { width:auto; }

  /* ===== 编辑器分栏 ===== */
  .editor-wrap { display:grid; grid-template-columns:1fr 1fr; gap:0; border:1px solid var(--rule); background:var(--surface-2); overflow:hidden; }
  .editor-left { display:flex; flex-direction:column; border-right:1px solid var(--rule); }
  .editor-toolbar { display:flex; gap:2px; padding:6px 8px; border-bottom:1px solid var(--rule-soft); background:var(--surface); flex-wrap:wrap; align-items:center; }
  .tb-btn { font-size:11px; padding:4px 9px; border:1px solid transparent; background:transparent; color:var(--ink-2); cursor:pointer; border-radius:3px; font-family:inherit; white-space:nowrap; }
  .tb-btn:hover { background:var(--rule-soft); color:var(--ink); }
  .tb-btn:active { background:var(--accent); color:#fff; }
  .tb-sep { width:1px; background:var(--rule); margin:2px 4px; }
  .tb-hint { font-size:10px; color:var(--ink-4); margin-left:auto; }
  #fMd { flex:1; min-height:320px; max-height:600px; overflow-y:auto; font-family:'IBM Plex Mono',monospace; font-size:13px; line-height:1.7; padding:14px 16px; resize:none; border:none; outline:none; background:var(--surface-2); color:var(--ink); tab-size:2; }
  #fMd:focus { background:#fff; }
  #fMd:fullscreen { width:100vw; height:100vh; max-height:none; max-width:none; border:none; border-radius:0; padding:24px 6vw; font-size:14px; }
  .editor-right { display:flex; flex-direction:column; }
  .preview-header { font-family:'IBM Plex Mono',monospace; font-size:10px; letter-spacing:.2em; text-transform:uppercase; color:var(--ink-4); padding:8px 14px; border-bottom:1px solid var(--rule-soft); background:var(--surface); }
  #preview { flex:1; padding:16px 18px; overflow-y:auto; font-size:14px; line-height:1.7; min-height:320px; max-height:600px; }
  #preview h1, #preview h2, #preview h3 { font-family:'Instrument Serif',serif; font-weight:400; margin:1.2em 0 .4em; line-height:1.3; }
  #preview h1 { font-size:24px; } #preview h2 { font-size:20px; } #preview h3 { font-size:17px; }
  #preview p { margin:.6em 0; }
  #preview a { color:var(--accent); }
  #preview img { max-width:100%; border:1px solid var(--rule); margin:.5em 0; }
  #preview ul, #preview ol { padding-left:1.5em; margin:.5em 0; }
  #preview blockquote { border-left:3px solid var(--rule); padding-left:14px; color:var(--ink-2); margin:1em 0; }
  #preview pre { background:var(--ink); color:var(--paper); padding:12px; overflow-x:auto; font-size:12px; font-family:'IBM Plex Mono',monospace; margin:1em 0; }
  #preview code { font-family:'IBM Plex Mono',monospace; font-size:.88em; background:var(--rule-soft); padding:1px 4px; }
  #preview pre code { background:none; padding:0; }
  #preview hr { border:none; border-top:1px solid var(--rule); margin:1.4em 0; }
  #preview del { color:var(--ink-3); }
  #preview table.md-table { width:100%; border-collapse:collapse; margin:1em 0; font-size:13px; }
  #preview table.md-table th, #preview table.md-table td { border:1px solid var(--rule-soft); padding:6px 10px; text-align:left; vertical-align:top; }
  #preview table.md-table th { background:var(--surface); font-weight:600; font-size:12px; white-space:nowrap; }
  #preview table.md-table tr:nth-child(even) td { background:rgba(255,255,255,.45); }

  /* ===== 封面图 ===== */
  .cover-section { margin-top:4px; }
  .cover-drop { border:2px dashed var(--rule); border-radius:8px; padding:24px; text-align:center; cursor:pointer; transition:all .15s; color:var(--ink-3); font-size:13px; }
  .cover-drop:hover, .cover-drop.dragover { border-color:var(--accent); background:rgba(200,85,61,.04); color:var(--ink-2); }
  .cover-drop svg { width:28px; height:28px; margin-bottom:6px; opacity:.5; }
  .cover-thumbs { display:flex; gap:10px; flex-wrap:wrap; margin-top:12px; }
  .cover-thumb { width:90px; height:60px; border-radius:6px; overflow:hidden; border:2px solid var(--rule); cursor:pointer; position:relative; flex-shrink:0; }
  .cover-thumb.selected { border-color:var(--accent); box-shadow:0 0 0 2px rgba(200,85,61,.25); }
  .cover-thumb img { width:100%; height:100%; object-fit:cover; display:block; }
  .cover-thumb .cover-check { position:absolute; top:3px; right:3px; width:18px; height:18px; background:var(--accent); border-radius:50%; display:none; align-items:center; justify-content:center; }
  .cover-thumb.selected .cover-check { display:flex; }
  .cover-thumb .cover-remove { position:absolute; top:2px; left:2px; width:18px; height:18px; background:rgba(0,0,0,.6); border-radius:50%; color:#fff; font-size:10px; display:none; align-items:center; justify-content:center; cursor:pointer; }
  .cover-thumb:hover .cover-remove { display:flex; }
  .cover-hint { font-size:11px; color:var(--ink-4); margin-top:6px; }
  .cover-preview-row { display:flex; align-items:center; gap:12px; margin-top:10px; padding:10px 12px; background:var(--surface-2); border:1px solid var(--rule-soft); border-radius:6px; }
  .cover-preview-img { width:80px; height:54px; border-radius:4px; object-fit:cover; border:1px solid var(--rule); }
  .cover-preview-info { flex:1; font-size:12px; color:var(--ink-2); }
  .cover-preview-info b { color:var(--ink); }

  .submit-bar { display:flex; justify-content:flex-end; gap:10px; margin-top:6px; }
  .btn { font-family:'IBM Plex Sans',sans-serif; font-size:13px; font-weight:600; padding:11px 34px; border:none; cursor:pointer; background:var(--accent); color:var(--surface); }
  .btn:hover { background:#B04830; }
  .btn-ghost { background:transparent; border:1px solid var(--rule); color:var(--ink-3); font-weight:400; }
  .err { color:var(--accent); font-size:12px; min-height:16px; margin-top:8px; text-align:right; }
  .ok-box { text-align:center; padding:70px 20px; }
  .ok-box h2 { font-family:'Instrument Serif',serif; font-size:30px; font-weight:400; }
  .ok-box h2 em { font-style:italic; color:var(--moss); }
  .ok-box p { font-size:13px; color:var(--ink-3); margin:10px 0 24px; }

  .auth-box { max-width:420px; margin:60px auto; background:var(--surface); border:1px solid var(--rule); padding:36px 32px; text-align:center; }
  .auth-box h2 { font-family:'Instrument Serif',serif; font-size:28px; font-weight:400; margin-bottom:6px; }
  .auth-box h2 em { font-style:italic; color:var(--accent); }
  .auth-box p { font-size:13px; color:var(--ink-3); margin-bottom:20px; }
  .auth-box input { width:100%; font-size:14px; padding:10px 12px; margin-bottom:12px; background:var(--surface-2); border:1px solid var(--rule); color:var(--ink); outline:none; }
  .auth-box input:focus { border-color:var(--accent); }
  .auth-box button { width:100%; font-size:13px; font-weight:600; padding:11px; background:var(--accent); color:var(--surface); border:none; cursor:pointer; }

  .toast { position:fixed; bottom:32px; left:50%; transform:translateX(-50%) translateY(16px); background:var(--ink); color:var(--paper); padding:10px 22px; font-size:13px; opacity:0; transition:all .3s; z-index:999; pointer-events:none; }
  .toast.show { opacity:1; transform:translateX(-50%) translateY(0); }

  /* ===== AI 帮忙浮动按钮 ===== */
  .ai-fab {
    position:fixed; bottom:24px; right:24px; z-index:998;
    width:52px; height:52px; border-radius:26px;
    background:var(--accent); color:#fff; border:none; cursor:pointer;
    font-size:22px; display:flex; align-items:center; justify-content:center;
    box-shadow:0 4px 12px rgba(200,85,61,.4); transition:all .2s;
  }
  .ai-fab:hover { transform:scale(1.1); box-shadow:0 6px 16px rgba(200,85,61,.5); }
  .ai-fab .badge {
    position:absolute; top:-4px; right:-4px; width:18px; height:18px;
    background:var(--moss); border-radius:9px; font-size:10px;
    display:flex; align-items:center; justify-content:center; font-weight:700;
  }

  /* ===== AI 帮忙弹窗 ===== */
  .ai-modal-overlay {
    position:fixed; inset:0; background:rgba(42,34,24,.5); z-index:1000;
    display:none; align-items:center; justify-content:center; padding:20px;
  }
  .ai-modal-overlay.show { display:flex; }
  .ai-modal {
    background:var(--surface); border:2px solid var(--ink); border-radius:12px;
    max-width:560px; width:100%; max-height:90vh; overflow-y:auto;
    box-shadow:0 20px 60px rgba(0,0,0,.3);
  }
  .ai-modal-header {
    padding:18px 20px; border-bottom:1px solid var(--rule);
    display:flex; align-items:center; justify-content:space-between;
  }
  .ai-modal-header h3 {
    font-family:'Instrument Serif',serif; font-size:20px; font-weight:400;
  }
  .ai-modal-header h3 em { color:var(--accent); font-style:italic; }
  .ai-modal-close {
    width:32px; height:32px; border:1px solid var(--rule); background:var(--surface-2);
    cursor:pointer; border-radius:6px; font-size:16px; color:var(--ink-3);
    display:flex; align-items:center; justify-content:center;
  }
  .ai-modal-close:hover { background:var(--accent); color:#fff; border-color:var(--accent); }
  .ai-modal-body { padding:20px; }
  .ai-modal-body p { font-size:13px; color:var(--ink-2); line-height:1.7; margin-bottom:12px; }
  .ai-modal-body .hint-box {
    background:var(--surface-2); border:1px solid var(--rule-soft); border-radius:8px;
    padding:14px 16px; margin-bottom:16px;
  }
  .ai-modal-body .hint-box h4 {
    font-family:'IBM Plex Mono',monospace; font-size:10px; letter-spacing:.15em;
    text-transform:uppercase; color:var(--ink-4); margin-bottom:8px;
  }
  .ai-modal-body .hint-box code {
    font-family:'IBM Plex Mono',monospace; font-size:12px; color:var(--accent);
    background:rgba(200,85,61,.08); padding:2px 6px; border-radius:4px;
  }
  .ai-modal-body .github-link {
    display:inline-flex; align-items:center; gap:6px;
    font-size:12px; color:var(--ink-2); text-decoration:none;
    border:1px solid var(--rule); padding:6px 12px; border-radius:6px;
    margin-top:8px; transition:all .15s;
  }
  .ai-modal-body .github-link:hover { border-color:var(--accent); color:var(--accent); }
  .ai-modal-footer {
    padding:16px 20px; border-top:1px solid var(--rule-soft);
    display:flex; gap:10px; justify-content:flex-end;
  }

  @media (max-width:768px) {
    .editor-wrap { grid-template-columns:1fr; }
    .editor-left { border-right:none; border-bottom:1px solid var(--rule); }
    .editor-right { min-height:280px; }
    #preview { max-height:400px; }
  }
</style>
</head>
<body>

<header>
  <div class="title">RHINO<em>LOOT</em> · 投稿</div>
  <a class="back" href="/">← 返回首页</a>
</header>

<main><div id="app"><div style="text-align:center;padding:60px;color:var(--ink-3)">载入中…</div></div></main>
<div class="toast" id="toast"></div>

<!-- AI 帮忙浮动按钮 -->
<button class="ai-fab" onclick="openAiModal()" title="AI 帮忙写投稿">
  ✦
  <span class="badge">?</span>
</button>

<!-- AI 帮忙弹窗 -->
<div class="ai-modal-overlay" id="aiModal" onclick="if(event.target===this)closeAiModal()">
  <div class="ai-modal">
    <div class="ai-modal-header">
      <h3>AI <em>帮忙</em>写投稿</h3>
      <button class="ai-modal-close" onclick="closeAiModal()">×</button>
    </div>
    <div class="ai-modal-body">
      <p>把内容交给 AI 处理，自动提炼成结构化投稿。</p>

      <div class="hint-box">
        <h4>使用方法</h4>
        <p style="margin:0;font-size:13px;color:var(--ink-2)">
          1. 把小红书/知乎/任意链接或文字粘贴到下方<br>
          2. 点击「AI 提炼」生成投稿草稿<br>
          3. 确认信息后手动发布
        </p>
      </div>

      <div class="field" style="margin-bottom:12px">
        <label>粘贴内容 <span class="hint">支持链接或文字</span></label>
        <textarea id="aiInput" style="min-height:100px;font-size:13px;padding:10px;border:1px solid var(--rule);background:var(--surface-2);color:var(--ink);resize:vertical;font-family:inherit" placeholder="粘贴小红书/知乎链接，或直接粘贴文字内容…"></textarea>
      </div>

      <div id="aiResult" style="display:none;margin-bottom:12px">
        <div class="hint-box" style="background:rgba(92,122,74,.06);border-color:rgba(92,122,74,.2)">
          <h4 style="color:var(--moss)">✨ AI 已提炼</h4>
          <div id="aiResultContent" style="font-size:13px;color:var(--ink-2);line-height:1.7"></div>
        </div>
      </div>

      <p style="font-size:12px;color:var(--ink-4)">
        💡 想体验完整 AI 投稿流程？下载我们的 Skill：
        <a class="github-link" href="https://github.com/zhangmask/rhinoloot_skills" target="_blank" rel="noopener">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>
          github.com/zhangmask/rhinoloot_skills
        </a>
      </p>
    </div>
    <div class="ai-modal-footer">
      <button class="btn btn-ghost" onclick="closeAiModal()">关闭</button>
      <button class="btn" onclick="aiExtract()">✦ AI 提炼</button>
    </div>
  </div>
</div>

<script>
  // ===== 类目体系（与后端 TAXONOMY 一致）=====
  const NAV = [
    { key:'events', label:'活动概览', subs:[
      {v:'hackathon', label:'黑客松'},{v:'contest', label:'创赛'},{v:'algorithm', label:'算法赛事'},{v:'aigc', label:'AIGC 赛事'},{v:'other', label:'其他'}
    ]},
    { key:'products', label:'产品推荐', subs:[
      {v:'hot', label:'热门工具'},{v:'featured', label:'精品推荐'}
    ]},
    { key:'api', label:'API 福利', subs:[
      {v:'long', label:'长期福利'},{v:'short', label:'短期活动'}
    ]},
    { key:'news', label:'AI 资讯', subs:[
      {v:'release', label:'模型发布'},{v:'industry', label:'行业动态'}
    ]},
    { key:'cases', label:'AI 实践案例', subs:[
      {v:'practice', label:'实战案例'},{v:'tutorial', label:'教程指南'}
    ]}
  ];
  const MAIN_MAP = {}; NAV.forEach(n => MAIN_MAP[n.key] = n);
  const TAG_POOLS = {
    events: ['有奖金','免费参赛','学生可参赛','团队参赛','线上举办','线下举办','国际赛事','国内赛事','提供算力','新手友好','就业机会'],
    products: ['免费','开源','图像生成','视频生成','语音合成','多模态','Agent','RAG','微调','代码助手','浏览器插件','桌面应用','移动端','国产'],
    api: ['送 Token','免费额度','无需绑卡','新用户专享','学生认证','开源模型','国产模型','国际模型'],
    news: ['开源发布','技术突破','融资动态','政策监管','模型评测','行业分析','AI 安全'],
    cases: ['入门级','进阶','完整项目','提示词','工作流','本地部署','避坑指南','效率提升']
  };
  const BT = String.fromCharCode(96); // backtick character
  const MD_TOOLBAR = [
    { label:'H1', action:() => insertMd('# ') },
    { label:'H2', action:() => insertMd('## ') },
    { label:'H3', action:() => insertMd('### ') },
    'sep',
    { label:'粗体', action:() => wrapMd('**','**') },
    { label:'斜体', action:() => wrapMd('*','*') },
    { label:'删除线', action:() => wrapMd('~~','~~') },
    'sep',
    { label:'链接', action:() => wrapMd('[','](url)') },
    { label:'图片', action:() => insertMd('![图片](url)') },
    { label:'代码行', action:() => wrapMd(BT,BT) },
    'sep',
    { label:'代码块', action:() => insertMd(BT+BT+BT+'\n\n'+BT+BT+BT) },
    { label:'引用', action:() => insertMd('> ') },
    { label:'分割线', action:() => insertMd('\n---\n') },
    { label:'表格', action:() => insertMd('\n| 列1 | 列2 |\n| --- | --- |\n| 内容 | 内容 |\n') },
  ];

  let token = localStorage.getItem('apifree_token');
  let currentUser = null;
  let selMain = null, selSub = null;
  let pickedTags = [];
  let periods = [];
  let coverImages = [];   // [{url, file}]
  let selectedCover = null;

  function authH() { return { 'Authorization':'Bearer '+token, 'Content-Type':'application/json' }; }
  function esc(s) { return String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

  async function init() {
    if (!token) { renderLogin(); return; }
    try {
      const me = await fetch('/api/auth/me', { headers:authH() }).then(r=>r.json());
      if (!me.success) { localStorage.removeItem('apifree_token'); token=null; renderLogin(); return; }
      currentUser = me.user;
      renderStep1();
    } catch(e) { renderLogin(); }
  }

  function renderLogin() {
    document.getElementById('app').innerHTML =
      '<div class="auth-box"><h2>登录后<em>投稿</em></h2><p>投稿需登录，审核结果将通过站内通知告知</p>' +
      '<input id="liEmail" type="email" placeholder="邮箱">' +
      '<input id="liPw" type="password" placeholder="密码">' +
      '<div class="err" id="liErr" style="text-align:center"></div>' +
      '<button onclick="doLogin()">登录</button>' +
      '<p style="margin-top:14px;font-size:12px">没有账号？<a href="/" style="color:var(--accent)">回首页注册</a></p></div>';
  }
  async function doLogin() {
    const email = document.getElementById('liEmail').value.trim();
    const pw = document.getElementById('liPw').value;
    try {
      const r = await fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ email, password:pw }) }).then(r=>r.json());
      if (r.success) { token = r.token; localStorage.setItem('apifree_token', token); currentUser = r.user; renderStep1(); }
      else document.getElementById('liErr').textContent = r.error||'登录失败';
    } catch(e) { document.getElementById('liErr').textContent = '网络错误'; }
  }

  // ===== 步骤指示 =====
  const STEPS = ['选择分类', '填写内容'];
  function renderStepIndicator(step) {
    return '<div class="step-bar">' +
      STEPS.map((s, i) =>
        '<div class="step-item ' + (i < step ? 'done' : (i === step ? 'active' : 'upcoming')) + '">' +
          '<div class="step-num">' + (i + 1) + '</div>' +
          '<div class="step-label">' + s + '</div>' +
          (i < STEPS.length - 1 ? '<div class="step-line"></div>' : '') +
        '</div>'
      ).join('') +
    '</div>';
  }

  // ===== 第一步：选大类 =====
  function renderStep1() {
    document.getElementById('app').innerHTML =
      renderStepIndicator(0) +
      '<div class="page-head"><h1>选择<em>大类</em></h1><p>我要投稿的内容属于哪个板块</p></div>' +
      '<div class="panel"><div class="cat-grid">' +
        NAV.map(n => '<div class="cat-card" onclick="pickMain(\\''+n.key+'\\')"><span class="cn">'+n.label+'</span><span class="en">'+n.key.toUpperCase()+'</span></div>').join('') +
      '</div></div>';
  }
  function pickMain(k) { selMain = k; selSub = null; renderStep2(); }

  // ===== 第二步：选子类 =====
  function renderStep2() {
    const n = MAIN_MAP[selMain];
    document.getElementById('app').innerHTML =
      renderStepIndicator(1) +
      '<div class="page-head"><h1>'+n.label+' <em>· 子类</em></h1><p>选择具体分类</p></div>' +
      '<div class="panel"><div class="subtabs">' +
        n.subs.map(s => '<button class="subtab" onclick="pickSub(\\''+s.v+'\\')">'+s.label+'</button>').join('') +
      '</div></div>' +
      '<div class="submit-bar"><button class="btn btn-ghost" onclick="renderStep1()">上一步</button></div>';
  }
  function pickSub(v) { selSub = v; pickedTags = []; periods = []; coverImages = []; selectedCover = null; renderForm(); }

  // ===== 第三步：分类专属表单 =====
  function renderForm() {
    const isEvents = selMain === 'events';
    const isApi = selMain === 'api';
    const isShort = isApi && selSub === 'short';
    const isLong = isApi && selSub === 'long';
    const hasMd = selMain === 'products' || selMain === 'news' || selMain === 'cases' || isEvents;
    const isAdminUser = !!(currentUser && currentUser.is_admin);

    let html =
      renderStepIndicator(2) +
      '<div class="page-head"><h1>填写<em>内容</em></h1><p>' + MAIN_MAP[selMain].label + ' · ' + subLabel(selSub) + ' · ' +
      (isAdminUser ? '管理员投稿：<b>直接发布</b>，自动带官方标签' : '提交后由管理员审核，结果站内通知') + '</p></div>';

    // ===== 封面图上传区（始终显示）=====
    html += '<div class="panel cover-section">' +
      '<h2>封面图 <span class="hint" style="font-weight:400;font-size:11px;color:var(--ink-4);margin-left:6px">（可选，影响列表卡片和社交分享预览）</span></h2>' +
      '<div class="cover-drop" id="coverDrop" onclick="document.getElementById(\\'coverFileInput\\').click()">' +
        '<div style="font-size:22px;margin-bottom:4px">🖼</div>' +
        '<div>点击或拖拽图片到此处上传</div>' +
        '<div style="font-size:11px;color:var(--ink-4);margin-top:4px">支持 PNG / JPG / WEBP，最大 1MB</div>' +
      '</div>' +
      '<input type="file" id="coverFileInput" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none" onchange="handleCoverFile(this.files[0])">' +
      '<div id="coverThumbs" class="cover-thumbs"></div>' +
      '<div class="cover-hint">已选封面：<span id="coverHintText">暂无</span></div>' +
    '</div>';

    // 基础信息
    html += '<div class="panel"><h2>基础信息 / Basics</h2>' +
      '<div class="row" style="display:flex;gap:12px">' +
        '<div class="field" style="flex:1"><label>平台 / 名称 <span class="req">*</span></label><input id="fPlatform" placeholder="如 OpenAI、MLH、Kaggle"></div>' +
        '<div class="field" style="flex:1"><label>官方来源链接 <span class="req">*</span> <span class="hint">所有信息必须有官方来源</span></label><input id="fUrl" type="url" placeholder="https://...（官网/官方公告页）"></div>' +
      '</div>' +
      '<div class="field"><label>信息初始来源 <span class="hint">非必填，如小红书/知乎/36氪等线索链接，方便追溯信息来源</span></label><input id="fInitialSource" type="url" placeholder="https://...（可选，留空即可）"></div>' +
      '<div class="field"><label>标题 <span class="req">*</span></label><input id="fTitle" placeholder="一句话说清这条内容"></div>' +
      '<div class="field"><label>简介 <span class="req">*</span> <span class="hint">卡片只展示第一段，点进去看全文</span></label><textarea id="fDesc" style="min-height:70px" placeholder="100 字以内简介"></textarea></div>' +
      '<div class="row" style="display:flex;gap:12px">' +
        '<div class="field" style="flex:1"><label>福利 / 亮点</label><input id="fBenefit" placeholder="如 $5 额度、冠军 ¥10万"></div>' +
        '<div class="field" style="flex:1"><label>截止日期</label><input id="fEnd" type="date"></div>' +
      '</div></div>';

    // 赛事结构化信息
    if (isEvents) {
      html += '<div class="panel"><h2>时间信息 / Timeline</h2>' +
        '<div class="row" style="display:flex;gap:12px">' +
          '<div class="field" style="flex:1"><label>报名开始</label><input id="fRegStart" type="datetime-local"></div>' +
          '<div class="field" style="flex:1"><label>报名截止</label><input id="fRegEnd" type="datetime-local"></div>' +
        '</div>' +
        '<div class="row" style="display:flex;gap:12px">' +
          '<div class="field" style="flex:1"><label>比赛开始</label><input id="fEventStart" type="datetime-local"></div>' +
          '<div class="field" style="flex:1"><label>比赛结束</label><input id="fEventEnd" type="datetime-local"></div>' +
        '</div>' +
        '<button class="add-period" onclick="addPeriod()">+ 添加自定义时间段（线下赛 / 半决赛 / 决赛等）</button>' +
        '<div id="periodList"></div></div>';

      html += '<div class="panel"><h2>标签 / Tags</h2>' +
        '<div class="field"><label>官方标签 <span class="hint">可检索，建议选 3-5 个</span></label><div class="chip-box">' +
          TAG_POOLS[selMain].map(t => '<span class="chip" data-t="'+t+'" onclick="toggleTag(this)">'+t+'</span>').join('') +
        '</div></div>' +
        '<div class="field"><label>自定义标签 <span class="hint">不参与检索，最多 5 个，逗号分隔</span></label><input id="fCustomTags" placeholder="如：具身智能，自动驾驶"></div></div>';

      html += '<div class="panel"><h2>其他信息 / Details</h2>' +
        '<div class="row" style="display:flex;gap:12px">' +
          '<div class="field" style="flex:1"><label>主要主办方</label><input id="fOrganizer" placeholder="如 阿里云、MIT"></div>' +
          '<div class="field" style="flex:1"><label>奖金规模</label><input id="fPrizePool" placeholder="如 ¥100 万"></div>' +
        '</div>' +
        '<div class="field"><label>奖金细则</label><textarea id="fPrizeDetail" style="min-height:70px" placeholder="各名次奖金分配、实物奖、就业机会等"></textarea></div>' +
        '<div class="field"><label>参赛要求</label><textarea id="fEligibility" style="min-height:60px" placeholder="学历 / 年龄 / 团队人数 / 地区限制等"></textarea></div></div>';
    }

    // Markdown 编辑器（产品/资讯/案例/赛事均有）
    if (hasMd) {
      const mdPlaceholder = isEvents
        ? '# 赛程介绍\n\n支持 Markdown：**加粗**、[链接](https://...)、![图片](https://...)\n\n## 报名方式\n\n...\n\n## 奖金设置\n\n...'
        : '# 标题\n\n介绍、使用体验、对比…\n\n- 亮点一\n- 亮点二\n\n[官网](https://...)';
      html += '<div class="panel"><h2>正文 / Markdown <span class="hint" style="font-weight:400;font-size:11px;color:var(--ink-4);margin-left:6px">左侧编辑，右侧实时预览</span></h2>' +
        '<div class="editor-wrap">' +
          '<div class="editor-left">' +
            '<div class="editor-toolbar" id="mdToolbar"></div>' +
            '<textarea id="fMd" placeholder="'+mdPlaceholder.replace(/</g,'&lt;').replace(/>/g,'&gt;')+'" oninput="onMdInput(this)" onclick="onMdClick()"></textarea>' +
          '</div>' +
          '<div class="editor-right">' +
            '<div class="preview-header">预览 / Preview</div>' +
            '<div id="preview"></div>' +
          '</div>' +
        '</div></div>';
    } else if (isApi) {
      // API 补充说明（简短）
      html += '<div class="panel"><h2>补充说明 <span class="hint" style="font-weight:400;font-size:11px;color:var(--ink-4);margin-left:6px">Markdown 支持</span></h2>' +
        '<div class="editor-wrap">' +
          '<div class="editor-left">' +
            '<div class="editor-toolbar" id="mdToolbar"></div>' +
            '<textarea id="fMd" placeholder="领取方式、限制条款等" oninput="onMdInput(this)" onclick="onMdClick()"></textarea>' +
          '</div>' +
          '<div class="editor-right">' +
            '<div class="preview-header">预览 / Preview</div>' +
            '<div id="preview"></div>' +
          '</div>' +
        '</div></div>';
    }

    // 标签
    html += '<div class="panel"><h2>标签 / Tags</h2>' +
      '<div class="field"><label>官方标签 <span class="hint">可检索</span></label><div class="chip-box">' +
        TAG_POOLS[selMain].map(t => '<span class="chip" data-t="'+t+'" onclick="toggleTag(this)">'+t+'</span>').join('') +
      '</div></div></div>';

    html += '<div class="err" id="fErr"></div>' +
      '<div class="submit-bar">' +
        '<button class="btn btn-ghost" onclick="renderStep2()">上一步</button>' +
        '<button class="btn" onclick="doSubmit()">' + (isAdminUser ? '直接发布（官方）' : '提交投稿') + '</button>' +
      '</div>';

    document.getElementById('app').innerHTML = html;
    buildMdToolbar();
    renderPeriods();
    bindDraftEvents();
    subOfferDraft();
    setupCoverDragDrop();
    updatePreview();
  }

  // ===== Markdown 工具栏 =====
  function buildMdToolbar() {
    const bar = document.getElementById('mdToolbar');
    if (!bar) return;
    bar.innerHTML = MD_TOOLBAR.map((item, i) => {
      if (item === 'sep') return '<div class="tb-sep"></div>';
      return '<button type="button" class="tb-btn" onclick="toolbarAction(' + i + ')">' + esc(item.label) + '</button>';
    }).join('') + '<span class="tb-hint">Markdown 语法 · 右侧实时预览</span>';
    // 保存工具栏动作引用
    window._mdActions = MD_TOOLBAR.filter(x => x !== 'sep').map(x => x.action);
  }
  function toolbarAction(i) {
    if (window._mdActions && window._mdActions[i]) window._mdActions[i]();
  }
  function insertMd(text) {
    const el = document.getElementById('fMd');
    if (!el) return;
    const s = el.selectionStart, e = el.selectionEnd;
    el.value = el.value.slice(0, s) + text + el.value.slice(e);
    el.selectionStart = el.selectionEnd = s + text.length;
    el.focus();
    onMdInput(el);
  }
  function wrapMd(before, after) {
    const el = document.getElementById('fMd');
    if (!el) return;
    const s = el.selectionStart, e = el.selectionEnd;
    const selected = el.value.slice(s, e);
    if (selected) {
      el.value = el.value.slice(0, s) + before + selected + after + el.value.slice(e);
      el.selectionStart = s + before.length;
      el.selectionEnd = s + before.length + selected.length;
    } else {
      el.value = el.value.slice(0, s) + before + after + el.value.slice(e);
      el.selectionStart = el.selectionEnd = s + before.length;
    }
    el.focus();
    onMdInput(el);
  }

  // ===== 实时预览 =====
  function onMdInput(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 600) + 'px';
    updatePreview();
  }
  function onMdClick() { /* keep focus */ }
  function updatePreview() {
    const md = document.getElementById('fMd');
    const pv = document.getElementById('preview');
    if (!md || !pv) return;
    pv.innerHTML = mdToHtml(md.value);
  }
  function mdToHtml(md) {
    if (!md) return '<p style="color:var(--ink-4);font-style:italic">开始输入 Markdown 后预览将在此处显示…</p>';
    const lines = String(md).split('\n');
    const out = [];
    let inCode = false, listType = null, para = [];
    const flushP = () => { if (para.length) { out.push('<p>' + inlineMd(para.join(' ')) + '</p>'); para = []; } };
    const closeList = () => { if (listType) { out.push('</' + listType + '>'); listType = null; } };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim().startsWith(BT+BT+BT)) {
        flushP(); closeList();
        if (inCode) { out.push('</code></pre>'); inCode = false; }
        else { out.push('<pre><code>'); inCode = true; }
        continue;
      }
      if (inCode) { out.push(esc(line)); continue; }
      const t = line.trim();
      if (!t) { flushP(); closeList(); continue; }
      if (t.includes('|') && i + 1 < lines.length && /^[|:\\s-]+$/.test(lines[i+1].trim()) && lines[i+1].trim().includes('-')) {
        flushP(); closeList();
        const header = t.replace(/^\\|/,'').replace(/\\|$/,'').split('|').map(c=>c.trim());
        let j = i + 2;
        const rows = [];
        while (j < lines.length && lines[j].includes('|') && lines[j].trim()) { rows.push(lines[j].trim().replace(/^\\|/,'').replace(/\\|$/,'').split('|').map(c=>c.trim())); j++; }
        out.push('<table class="md-table"><thead><tr>' + header.map(c=>'<th>'+inlineMd(c)+'</th>').join('') + '</tr></thead><tbody>' +
          rows.map(r=>'<tr>' + r.map(c=>'<td>'+inlineMd(c)+'</td>').join('') + '</tr>').join('') + '</tbody></table>');
        i = j - 1; continue;
      }
      const h = t.match(/^(#{1,4})\\s+(.*)/);
      if (h) { flushP(); closeList(); const lv = h[1].length; out.push('<h' + lv + '>' + inlineMd(h[2]) + '</h' + lv + '>'); continue; }
      if (t === '---' || t === '***') { flushP(); closeList(); out.push('<hr>'); continue; }
      if (t.startsWith('&gt;') || t.startsWith('>')) { flushP(); closeList(); out.push('<blockquote>' + inlineMd(t.replace(/^&gt;\\s?|^>\\s?/, '')) + '</blockquote>'); continue; }
      const ul = t.match(/^[-*+]\\s+(.*)/);
      const ol = t.match(/^\\d+\\.\\s+(.*)/);
      if (ul) { flushP(); if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; } out.push('<li>' + inlineMd(ul[1]) + '</li>'); continue; }
      if (ol) { flushP(); if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; } out.push('<li>' + inlineMd(ol[1]) + '</li>'); continue; }
      para.push(t);
    }
    if (inCode) out.push('</code></pre>');
    flushP(); closeList();
    return out.join('\\n');
  }
  function inlineMd(s) {
    let h = esc(s);
    h = h.replace(/\\!\\[([^\\]]*)\\]\\(([^)\\s]+)\\)/g, '<img src="$2" alt="$1" loading="lazy">');
    h = h.replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^)\\s]+)\\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    h = h.replace(/\\[([^\\]]+)\\]\\((\\/(?:content|media)\\/[^)\\s]*)\\)/g, '<a href="$2">$1</a>');
    h = h.replace(/\\*\\*([^*]+)\\*\\*/g, '<b>$1</b>');
    h = h.replace(/(?<!\\*)\\*([^*]+)\\*(?!\\*)/g, '<i>$1</i>');
    h = h.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    h = h.replace(new RegExp(BT + '([^' + BT + ']+)' + BT, 'g'), '<code>$1</code>');
    return h;
  }

  // ===== 封面图上传 =====
  function handleCoverFile(file) {
    if (!file || !file.type.startsWith('image/')) { toast('请选择图片文件'); return; }
    if (file.size > 1024 * 1024) { toast('图片需压缩到 1MB 以内'); return; }
    const reader = new FileReader();
    reader.onload = async function(e) {
      const dataUrl = e.target.result;
      // 压缩
      try {
        const blob = await compressImageFile(file);
        if (blob.size > 1024 * 1024) { toast('压缩后仍超过 1MB，请换更小的图片'); return; }
        toast('上传中…');
        const r = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': blob.type || 'image/webp' },
          body: blob
        }).then(r => r.json());
        if (!r.success) { toast(r.error || '上传失败'); return; }
        const url = r.url;
        coverImages.push({ url, thumb: dataUrl });
        if (coverImages.length === 1) selectedCover = url;
        renderCoverThumbs();
        toast('封面图已上传');
      } catch(err) { toast('处理图片失败'); }
    };
    reader.readAsDataURL(file);
  }
  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const MAX = 1024 * 1024;
        let w = img.naturalWidth, h = img.naturalHeight, q = 0.85;
        const type = file.type === 'image/png' ? 'image/webp' : file.type;
        let blob;
        for (;;) {
          const c = document.createElement('canvas');
          const scale = Math.min(1, 2000 / Math.max(w, h));
          c.width = Math.round(w * scale); c.height = Math.round(h * scale);
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          blob = new Promise(r => c.toBlob(b => r(b), type, q));
          blob.then(b => {
            if (b.size <= MAX || (q <= 0.5 && scale <= 0.3)) { resolve(b); return; }
            if (q > 0.5) q -= 0.15; else { w = Math.round(w * 0.7); h = Math.round(h * 0.7); }
          });
          return;
        }
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  function renderCoverThumbs() {
    const box = document.getElementById('coverThumbs');
    const hint = document.getElementById('coverHintText');
    if (!box) return;
    if (coverImages.length === 0) {
      box.innerHTML = '';
      if (hint) hint.textContent = '暂无';
      return;
    }
    box.innerHTML = coverImages.map((img, i) =>
      '<div class="cover-thumb' + (selectedCover === img.url ? ' selected' : '') + '" onclick="selectCover(' + i + ')">' +
        '<img src="' + esc(img.thumb) + '" alt="封面' + (i+1) + '">' +
        '<div class="cover-check">✓</div>' +
        '<div class="cover-remove" onclick="event.stopPropagation();removeCover(' + i + ')">×</div>' +
      '</div>'
    ).join('');
    if (hint) hint.textContent = selectedCover ? '已选封面图 #'+(coverImages.indexOf(coverImages.find(x=>x.url===selectedCover))+1) : '请选择一张作为封面';
  }
  function selectCover(i) {
    selectedCover = coverImages[i].url;
    renderCoverThumbs();
  }
  function removeCover(i) {
    coverImages.splice(i, 1);
    if (selectedCover === (coverImages[i] ? coverImages[i].url : null)) {
      selectedCover = coverImages.length ? coverImages[0].url : null;
    }
    renderCoverThumbs();
  }
  function setupCoverDragDrop() {
    const drop = document.getElementById('coverDrop');
    if (!drop) return;
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('dragover'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('dragover'));
    drop.addEventListener('drop', e => {
      e.preventDefault();
      drop.classList.remove('dragover');
      if (e.dataTransfer.files.length) handleCoverFile(e.dataTransfer.files[0]);
    });
  }

  // ===== 辅助函数 =====
  function subLabel(v) {
    let r = ''; NAV.forEach(n => n.subs.forEach(s => { if (s.v===v) r = s.label; }));
    return r;
  }
  function toggleTag(el) {
    const t = el.dataset.t;
    if (pickedTags.includes(t)) { pickedTags = pickedTags.filter(x => x!==t); el.classList.remove('on'); }
    else { pickedTags.push(t); el.classList.add('on'); }
  }
  function addPeriod() { periods.push({ name:'', start:'', end:'' }); renderPeriods(); }
  function renderPeriods() {
    const box = document.getElementById('periodList');
    if (!box) return;
    box.innerHTML = periods.map((p,i) =>
      '<div class="period-row">' +
        '<input placeholder="阶段名（如 决赛）" value="'+esc(p.name)+'" onchange="periods['+i+'].name=this.value">' +
        '<input type="datetime-local" value="'+esc(p.start)+'" onchange="periods['+i+'].start=this.value">' +
        '<input type="datetime-local" value="'+esc(p.end)+'" onchange="periods['+i+'].end=this.value">' +
        '<button onclick="periods.splice('+i+',1);renderPeriods()">×</button>' +
      '</div>'
    ).join('');
  }

  function val(id) { const el = document.getElementById(id); return el ? el.value.trim() : ''; }

  // ===== 草稿 =====
  const SUB_DRAFT_KEY = 'rhino_submit_draft';
  let subDraftTimer = null;
  function bindDraftEvents() {
    const app = document.getElementById('app');
    if (!app || app._draftBound) return;
    app._draftBound = true;
    app.addEventListener('input', subSaveDraft);
    app.addEventListener('change', subSaveDraft);
  }
  function subCollectDraft() {
    const fields = {};
    document.querySelectorAll('#app input[id], #app select[id], #app textarea[id]').forEach(function(el) {
      if (el.type === 'checkbox') fields[el.id] = el.checked ? '1' : '';
      else fields[el.id] = el.value;
    });
    return { t: Date.now(), main: selMain, sub: selSub, tags: pickedTags, periods: periods, coverImages: coverImages, selectedCover: selectedCover, fields: fields };
  }
  function subSaveDraft() {
    clearTimeout(subDraftTimer);
    subDraftTimer = setTimeout(function() {
      try {
        const d = subCollectDraft();
        const has = Object.values(d.fields).some(function(v) { return v; }) || d.tags.length || d.periods.length || d.coverImages.length;
        if (has) localStorage.setItem(SUB_DRAFT_KEY, JSON.stringify(d));
      } catch (e) {}
    }, 800);
  }
  function subClearDraft() { try { localStorage.removeItem(SUB_DRAFT_KEY); } catch (e) {} }
  function subOfferDraft() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(SUB_DRAFT_KEY) || 'null'); } catch (e) {}
    if (!d || !d.fields || !d.main || !d.sub) return;
    const has = Object.values(d.fields).some(function(v) { return v; }) || (d.tags && d.tags.length) || (d.periods && d.periods.length) || (d.coverImages && d.coverImages.length);
    if (!has) return;
    const app = document.getElementById('app');
    const first = app && app.querySelector('.panel');
    if (!first) return;
    const bar = document.createElement('div');
    bar.className = 'draft-bar';
    bar.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 14px;margin-bottom:14px;border:1px dashed var(--accent);background:rgba(200,85,61,.05);font-size:12.5px;color:var(--ink-2);';
    bar.innerHTML = '📝 检测到未提交的草稿（' + new Date(d.t).toLocaleString('zh-CN') + '）' +
      '<button type="button" onclick="subRestoreDraft()" style="font-size:11px;padding:4px 12px;border:1px solid var(--rule);background:var(--surface-2);cursor:pointer">恢复草稿</button>' +
      '<button type="button" onclick="subDiscardDraft(this)" style="font-size:11px;padding:4px 12px;border:1px solid var(--rule);background:var(--surface-2);cursor:pointer">丢弃</button>';
    app.insertBefore(bar, first);
  }
  function subRestoreDraft() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(SUB_DRAFT_KEY) || 'null'); } catch (e) {}
    if (!d || !d.fields || !d.main || !d.sub) return;
    selMain = d.main; selSub = d.sub;
    pickedTags = d.tags || []; periods = d.periods || [];
    coverImages = d.coverImages || []; selectedCover = d.selectedCover || null;
    renderForm();
    Object.keys(d.fields).forEach(function(id) {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = d.fields[id] === '1';
      else el.value = d.fields[id];
    });
    document.querySelectorAll('.chip-box .chip').forEach(function(ch) {
      if (pickedTags.indexOf(ch.dataset.t) >= 0) ch.classList.add('on');
    });
    const md = document.getElementById('fMd'); if (md) { mdInput(md); updatePreview(); }
    renderCoverThumbs();
    toast('草稿已恢复');
  }
  function subDiscardDraft(btn) { subClearDraft(); const bar = btn.parentNode; if (bar) bar.remove(); }
  function mdInput(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 600) + 'px';
  }
  window.addEventListener('beforeunload', function(e) {
    const anyVal = Array.prototype.some.call(document.querySelectorAll('#app input[id], #app textarea[id]'), function(el) {
      return el.type !== 'checkbox' && el.value && el.value.trim();
    });
    if (anyVal) { e.preventDefault(); e.returnValue = ''; }
  });

  // ===== 提交 =====
  async function doSubmit() {
    const err = document.getElementById('fErr');
    err.textContent = '';
    const platform = val('fPlatform');
    const title = val('fTitle');
    const desc = val('fDesc');
    const url = val('fUrl');
    if (!platform || !title || !desc) { err.textContent = '平台、标题、简介必填'; return; }
    if (!url || !/^https?:\\/\\//.test(url)) { err.textContent = '必须填写官方来源链接（http/https）'; return; }

    const body = {
      main_cat: selMain, sub_cat: selSub,
      platform, title,
      source_url: val('fUrl'),
      initial_source_url: val('fInitialSource') || null,
      description: desc,
      benefit_type: selMain === 'api' ? (selSub === 'short' ? 'token' : 'credit') : 'free_tier',
      benefit_amount: val('fBenefit'),
      end_date: (val('fEnd') || '').trim().slice(0, 10) || null,
      content_md: val('fMd'),
      cover_image: selectedCover,
      tags: pickedTags,
      extra_data: {}
    };

    if (selMain === 'events') {
      const ct = val('fCustomTags').split(/[,，]/).map(s=>s.trim()).filter(Boolean);
      body.extra_data = {
        reg_start: val('fRegStart'), reg_end: val('fRegEnd'),
        event_start: val('fEventStart'), event_end: val('fEventEnd'),
        custom_periods: periods.filter(p=>p.name||p.start||p.end),
        organizer: val('fOrganizer'), prize_pool: val('fPrizePool'),
        prize_detail: val('fPrizeDetail'), eligibility: val('fEligibility'),
        custom_tags: ct
      };
    }
    if (selMain === 'api') {
      body.is_llm_api = document.getElementById('fIsLlm') ? document.getElementById('fIsLlm').checked : false;
      if (selSub === 'short') {
        body.extra_data = {
          duration_note: val('fDuration'), token_amount: val('fToken'),
          model: val('fModel'), concurrency: val('fConc'), rpm: val('fRpm')
        };
        if (!body.extra_data.token_amount || !body.extra_data.model || !body.extra_data.concurrency || !body.extra_data.rpm) {
          err.textContent = '短期活动必须填写 Token 数、模型、并发数、RPM'; return;
        }
      } else {
        body.extra_data = { benefit_note: val('fBenefitNote') };
        if (!body.extra_data.benefit_note) { err.textContent = '请填写福利说明'; return; }
      }
    }

    try {
      const r = await fetch('/api/activities/submit', { method:'POST', headers:authH(), body:JSON.stringify(body) }).then(r=>r.json());
      if (r.success) {
        subClearDraft();
        const published = !!r.published;
        const successHtml = published
          ? '<div class="ok-box"><h2>已<em>发布</em></h2>' +
            '<p>'+esc(r.message)+'</p>' +
            '<p style="margin-top:12px;font-size:13px;color:var(--ink-3)">你的内容已作为官方收录发布</p>' +
            '<div style="margin-top:20px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">' +
              '<a class="btn" href="/" style="text-decoration:none;line-height:40px;padding:0 24px">返回首页</a>' +
              '<button class="btn btn-ghost" onclick="resetAll()">再投一篇</button>' +
            '</div></div>'
          : '<div class="ok-box"><h2>投稿<em>成功</em></h2>' +
            '<p>'+esc(r.message)+'</p>' +
            '<p style="margin-top:12px;font-size:13px;color:var(--ink-3)">管理员审核通过后将通过站内通知告知你</p>' +
            '<div style="margin-top:20px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">' +
              '<a class="btn" href="/" style="text-decoration:none;line-height:40px;padding:0 24px">返回首页</a>' +
              '<button class="btn btn-ghost" onclick="resetAll()">再投一篇</button>' +
            '</div></div>';
        document.getElementById('app').innerHTML = successHtml;
      } else err.textContent = r.error || '投稿失败';
    } catch(e) { err.textContent = '网络错误'; }
  }
  function resetAll() { selMain=null; selSub=null; pickedTags=[]; periods=[]; coverImages=[]; selectedCover=null; renderStep1(); }

  // ===== AI 帮忙弹窗 =====
  function openAiModal() {
    document.getElementById('aiModal').classList.add('show');
    document.getElementById('aiInput').focus();
  }
  function closeAiModal() {
    document.getElementById('aiModal').classList.remove('show');
    document.getElementById('aiResult').style.display = 'none';
  }
  async function aiExtract() {
    const input = document.getElementById('aiInput').value.trim();
    if (!input) { toast('请先粘贴内容'); return; }

    const isUrl = /^https?:\/\//.test(input);

    if (isUrl) {
      // 检测平台
      let platform = '网页';
      if (input.includes('xiaohongshu')) platform = '小红书';
      else if (input.includes('zhihu')) platform = '知乎';
      else if (input.includes('weixin')) platform = '微信公众号';
      else if (input.includes('csdn')) platform = 'CSDN';
      else if (input.includes('36kr')) platform = '36氪';

      // 尝试抓取页面提取图片
      toast('正在抓取页面…');
      let imgResults = [];
      try {
        const resp = await fetch(input, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
        });
        if (resp.ok) {
          const html = await resp.text();
          imgResults = extractImageUrls(html, input);
        }
      } catch(e) {
        console.log('Fetch error:', e);
      }

      let resultHtml = '<p><b>平台：</b>' + platform + '</p>' +
        '<p style="margin-top:8px"><b>链接：</b><a href="' + esc(input) + '" target="_blank" rel="noopener" style="color:var(--accent)">' + input + '</a></p>';

      if (imgResults.length > 0) {
        resultHtml += '<p style="margin-top:12px">🖼️ 检测到 <b>' + imgResults.length + '</b> 张图片，点击下方按钮上传并插入正文：</p>' +
          '<div style="margin:12px 0;display:flex;gap:8px;flex-wrap:wrap">' +
            '<button class="btn" onclick="aiUploadImages()" style="font-size:12px;padding:8px 16px">↑ 上传并插入图片</button>' +
            '<button class="btn btn-ghost" onclick="aiInsertCover(' + imgResults.length + ')" style="font-size:12px;padding:8px 16px">只设封面图</button>' +
          '</div>' +
          '<div style="max-height:200px;overflow-y:auto;display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">';
        imgResults.slice(0, 8).forEach((img, i) => {
          resultHtml += '<img src="' + esc(img.url) + '" style="width:80px;height:60px;object-fit:cover;border-radius:4px;border:1px solid var(--rule)" title="' + esc(img.url) + '">'
        });
        if (imgResults.length > 8) resultHtml += '<span style="font-size:12px;color:var(--ink-4);align-self:center">…还有 ' + (imgResults.length - 8) + ' 张</span>';
        resultHtml += '</div>' +
          '<p style="font-size:11px;color:var(--ink-4);margin-top:8px">上传后会压缩到 1MB 以内，最多处理 10 张</p>';
      }

      resultHtml += '<ul style="font-size:13px;color:var(--ink-2);margin:12px 0 8px 16px">' +
        '<li>打开链接，提取标题、描述</li>' +
        '<li>找到<strong>官方来源链接</strong>填入「官方来源」</li>' +
        '<li>原始链接填入「信息初始来源」</li>' +
      '</ul>' +
      '<p style="font-size:12px;color:var(--ink-4)">💡 第三方平台是线索来源，不是官方来源</p>';

      window._aiExtractedImages = imgResults;
    } else {
      const lines = input.split('\n').filter(l => l.trim());
      resultHtml = '<p><b>检测到文字内容</b>（' + lines.length + ' 行）</p>' +
        '<p style="margin-top:8px">📋 请根据以下内容填写投稿表单：</p>' +
        '<ul style="font-size:13px;color:var(--ink-2);margin:8px 0 8px 16px">' +
          '<li>提炼标题（≤50 字）</li>' +
          '<li>选择分类（活动/产品/API/资讯/案例）</li>' +
          '<li>撰写 100-160 字简介</li>' +
          '<li>找到官方来源链接</li>' +
        '</ul>';
      window._aiExtractedImages = [];
    }

    document.getElementById('aiResultContent').innerHTML = resultHtml;
    document.getElementById('aiResult').style.display = 'block';
    toast('分析完成');
  }

  // ===== AI 图片上传 =====
  window._aiExtractedImages = [];
  async function aiUploadImages() {
    const imgs = window._aiExtractedImages || [];
    if (!imgs.length) { toast('没有可上传的图片'); return; }
    if (!token) { toast('请先登录'); return; }

    toast('正在上传 ' + imgs.length + ' 张图片…');
    let uploaded = 0;
    const insertedUrls = [];

    for (let i = 0; i < Math.min(imgs.length, 10); i++) {
      try {
        const url = await downloadAndUploadImage(imgs[i].url);
        if (url) {
          insertedUrls.push(url);
          uploaded++;
          toast('已上传 ' + uploaded + '/' + Math.min(imgs.length, 10));
        }
      } catch(e) {
        console.log('Upload failed for', imgs[i].url, e);
      }
    }

    if (insertedUrls.length > 0) {
      // 插入到 Markdown 编辑器
      const mdEditor = document.getElementById('fMd');
      if (mdEditor) {
        const suffix = '\n\n' + insertedUrls.map(u => '![图片](' + u + ')').join('\n');
        mdEditor.value += suffix;
        mdInput(mdEditor);
        updatePreview();
      }
      // 同时设置第一张为封面
      if (insertedUrls.length > 0 && coverImages.length === 0) {
        coverImages.push({ url: insertedUrls[0], thumb: insertedUrls[0] });
        selectedCover = insertedUrls[0];
        renderCoverThumbs();
      }
      toast('✅ 已插入 ' + insertedUrls.length + ' 张图片到正文，封面图已自动设置');
    } else {
      toast('所有图片上传失败（可能是 CORS 限制）');
    }
  }

  async function aiInsertCover(count) {
    const imgs = window._aiExtractedImages || [];
    if (!imgs.length) { toast('没有图片'); return; }
    if (!token) { toast('请先登录'); return; }

    toast('正在上传封面图…');
    try {
      const url = await downloadAndUploadImage(imgs[0].url);
      if (url) {
        coverImages = [{ url, thumb: url }];
        selectedCover = url;
        // 如果当前在表单页，更新封面显示
        const thumbs = document.getElementById('coverThumbs');
        if (thumbs) renderCoverThumbs();
        toast('✅ 封面图已设置: ' + url.slice(0, 50) + '…');
      }
    } catch(e) {
      toast('封面图上传失败（可能是 CORS 限制）');
    }
  }

  async function downloadAndUploadImage(imgUrl) {
    try {
      // 尝试直接用 fetch 下载图片（如果服务器允许 CORS）
      const resp = await fetch(imgUrl, { mode: 'cors' });
      if (!resp.ok) return null;
      const blob = await resp.blob();
      if (!blob.type.startsWith('image/')) return null;
      if (blob.size > 1024 * 1024) {
        // 需要压缩
        const compressed = await compressBlob(blob);
        if (compressed.size > 1024 * 1024) return null;
        const uploadResp = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': compressed.type },
          body: compressed
        });
        const uploadResult = await uploadResp.json();
        return uploadResult.success ? uploadResult.url : null;
      }
      const uploadResp = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': blob.type },
        body: blob
      });
      const uploadResult = await uploadResp.json();
      return uploadResult.success ? uploadResult.url : null;
    } catch(e) {
      // CORS 限制，返回原 URL（用户手动复制）
      console.log('CORS blocked for:', imgUrl);
      return null;
    }
  }

  function compressBlob(blob) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const MAX = 1024 * 1024;
        let w = img.naturalWidth, h = img.naturalHeight, q = 0.85;
        const type = 'image/webp';
        const c = document.createElement('canvas');
        const scale = Math.min(1, 2000 / Math.max(w, h));
        c.width = Math.round(w * scale); c.height = Math.round(h * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => resolve(b || blob), type, q);
      };
      img.onerror = () => resolve(blob);
      img.src = URL.createObjectURL(blob);
    });
  }

  function extractImageUrls(html, baseUrl) {
    const urls = [];
    const seen = new Set();
    // og:image
    const ogMatch = html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i)
      || html.match(/content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
    if (ogMatch && !seen.has(ogMatch[1])) { seen.add(ogMatch[1]); urls.push({ url: resolveUrl(ogMatch[1], baseUrl), type: 'og' }); }
    // twitter:image
    const twMatch = html.match(/name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i);
    if (twMatch && !seen.has(twMatch[1])) { seen.add(twMatch[1]); urls.push({ url: resolveUrl(twMatch[1], baseUrl), type: 'twitter' }); }
    // <img> tags
    const imgRegex = /<img[^>]+src=["']([^"']+)["']/gi;
    let m;
    while ((m = imgRegex.exec(html)) !== null) {
      const src = m[1];
      if (src.startsWith('data:') || src.includes('icon') || src.length < 20) continue;
      const fullUrl = resolveUrl(src, baseUrl);
      if (!seen.has(fullUrl)) { seen.add(fullUrl); urls.push({ url: fullUrl, type: 'img' }); }
    }
    return urls.slice(0, 10);
  }

  function resolveUrl(src, base) {
    if (src.startsWith('http')) return src;
    try { return new URL(src, base).href; } catch { return src; }
  }

  function toast(msg) { const t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove('show'),2200); }

  init();
</script>
</body>
</html>`;
}
