// ===== 投稿页（洞犀 Rhinoloot）=====
// 大类 → 子类 → 分类专属结构化表单（赛事时间/标签/奖金、产品 MD、API 福利参数）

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

  main { max-width:820px; margin:0 auto; padding:30px 24px 90px; }
  .page-head { margin-bottom:22px; }
  .page-head h1 { font-family:'Instrument Serif',serif; font-size:34px; font-weight:400; }
  .page-head h1 em { font-style:italic; color:var(--accent); }
  .page-head p { font-size:13px; color:var(--ink-3); margin-top:4px; }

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
  textarea.md { min-height:200px; font-family:'IBM Plex Mono',monospace; font-size:12.5px; line-height:1.7; overflow-y:hidden; }
  #fMd:fullscreen { width:100vw; height:100vh; max-height:none; max-width:none; border:none; border-radius:0; padding:24px 6vw; font-size:14px; }
  .draft-bar { display:flex; align-items:center; gap:10px; flex-wrap:wrap; padding:9px 14px; margin-bottom:14px; border:1px dashed var(--accent); background:rgba(200,85,61,.05); font-size:12.5px; color:var(--ink-2); }
  .draft-bar button { font-size:11px; padding:4px 12px; border:1px solid var(--rule); background:var(--surface-2); cursor:pointer; }
  .row { display:flex; gap:12px; } .row .field { flex:1; }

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

  @media (max-width:640px){ .row{flex-direction:column;gap:0} .period-row{grid-template-columns:1fr 1fr;} }
</style>
</head>
<body>

<header>
  <div class="title">RHINO<em>LOOT</em> · 投稿</div>
  <a class="back" href="/">← 返回首页</a>
</header>

<main><div id="app"><div style="text-align:center;padding:60px;color:var(--ink-3)">载入中…</div></div></main>
<div class="toast" id="toast"></div>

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

  let token = localStorage.getItem('apifree_token');
  let currentUser = null;
  let selMain = null, selSub = null;
  let pickedTags = [];
  let periods = [];  // {name, start, end}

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

  // ===== 第一步：选大类 =====
  function renderStep1() {
    document.getElementById('app').innerHTML =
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
      '<div class="page-head"><h1>'+n.label+' <em>· 子类</em></h1><p>选择具体分类</p></div>' +
      '<div class="panel"><div class="subtabs">' +
        n.subs.map(s => '<button class="subtab" onclick="pickSub(\\''+s.v+'\\')">'+s.label+'</button>').join('') +
      '</div></div>' +
      '<div class="submit-bar"><button class="btn btn-ghost" onclick="renderStep1()">上一步</button></div>';
  }
  function pickSub(v) { selSub = v; pickedTags = []; periods = []; renderForm(); }

  // ===== 第三步：分类专属表单 =====
  function renderForm() {
    const isEvents = selMain === 'events';
    const isApi = selMain === 'api';
    const isShort = isApi && selSub === 'short';
    const isLong = isApi && selSub === 'long';
    const needMd = selMain === 'products' || selMain === 'news' || selMain === 'cases' || isEvents;

    let html =
      '<div class="page-head"><h1>填写<em>内容</em></h1><p>' + MAIN_MAP[selMain].label + ' · ' + subLabel(selSub) + ' · ' +
      (currentUser && currentUser.is_admin ? '管理员投稿：<b>直接发布</b>，自动带官方标签' : '提交后由管理员审核，结果站内通知') + '</p></div>';

    // 基础信息
    html += '<div class="panel"><h2>基础信息 / Basics</h2>' +
      '<div class="row">' +
        '<div class="field"><label>平台 / 名称 <span class="req">*</span></label><input id="fPlatform" placeholder="如 OpenAI、MLH、Kaggle"></div>' +
        '<div class="field"><label>官方来源链接 <span class="req">*</span> <span class="hint">所有信息必须有官方来源</span></label><input id="fUrl" type="url" placeholder="https://...（官网/官方公告页）"></div>' +
      '</div>' +
      '<div class="field"><label>标题 <span class="req">*</span></label><input id="fTitle" placeholder="一句话说清这条内容"></div>' +
      '<div class="field"><label>简介 <span class="req">*</span> <span class="hint">卡片只展示第一段，点进去看全文</span></label><textarea id="fDesc" style="min-height:70px" placeholder="100 字以内简介"></textarea></div>' +
      '<div class="row">' +
        '<div class="field"><label>福利 / 亮点</label><input id="fBenefit" placeholder="如 $5 额度、冠军 ¥10万"></div>' +
        '<div class="field"><label>截止日期</label><input id="fEnd" type="date"></div>' +
      '</div>' +
      '<p style="font-size:11px;color:var(--ink-4);margin-top:2px">投稿仅支持文字（Markdown）。外部视频 / 文章请直接贴社交媒体链接；图片会自动压缩到 1MB 以下。如有疑问联系管理员：18875233857@163.com</p></div>';

    // 赛事结构化信息
    if (isEvents) {
      html += '<div class="panel"><h2>时间信息 / Timeline</h2>' +
        '<div class="row">' +
          '<div class="field"><label>报名开始</label><input id="fRegStart" type="datetime-local"></div>' +
          '<div class="field"><label>报名截止</label><input id="fRegEnd" type="datetime-local"></div>' +
        '</div>' +
        '<div class="row">' +
          '<div class="field"><label>比赛开始</label><input id="fEventStart" type="datetime-local"></div>' +
          '<div class="field"><label>比赛结束</label><input id="fEventEnd" type="datetime-local"></div>' +
        '</div>' +
        '<button class="add-period" onclick="addPeriod()">+ 添加自定义时间段（线下赛 / 半决赛 / 决赛等）</button>' +
        '<div id="periodList"></div></div>';

      html += '<div class="panel"><h2>标签 / Tags</h2>' +
        '<div class="field"><label>官方标签 <span class="hint">可检索，建议选 3-5 个</span></label><div class="chip-box">' +
          TAG_POOLS[selMain].map(t => '<span class="chip" data-t="'+t+'" onclick="toggleTag(this)">'+t+'</span>').join('') +
        '</div></div>' +
        '<div class="field"><label>自定义标签 <span class="hint">不参与检索，最多 5 个，逗号分隔</span></label><input id="fCustomTags" placeholder="如：具身智能，自动驾驶"></div></div>';

      html += '<div class="panel"><h2>其他信息 / Details</h2>' +
        '<div class="row">' +
          '<div class="field"><label>主要主办方</label><input id="fOrganizer" placeholder="如 阿里云、MIT"></div>' +
          '<div class="field"><label>奖金规模</label><input id="fPrizePool" placeholder="如 ¥100 万"></div>' +
        '</div>' +
        '<div class="field"><label>奖金细则</label><textarea id="fPrizeDetail" style="min-height:70px" placeholder="各名次奖金分配、实物奖、就业机会等"></textarea></div>' +
        '<div class="field"><label>参赛要求</label><textarea id="fEligibility" style="min-height:60px" placeholder="学历 / 年龄 / 团队人数 / 地区限制等"></textarea></div>' +
        '<div class="field"><label>其他内容 <span class="hint">支持 Markdown 自由写作</span></label><textarea id="fMd" class="md" oninput="mdInput(this)" placeholder="# 赛程介绍\\n\\n支持 Markdown：**加粗**、[链接](https://...)、![图片](https://...)"></textarea></div></div>';
    }

    // 产品 / 资讯 / 案例：Markdown 为主
    if (!isEvents && !isApi) {
      html += '<div class="panel"><h2>正文 / Markdown</h2>' +
        '<div class="field"><label>正文 <span class="req">*</span> <span class="hint">以 Markdown 写作，图片与超链接请直接使用 URL 形式，减少服务器占用</span></label>' +
        '<textarea id="fMd" class="md" oninput="mdInput(this)" placeholder="# 标题\\n\\n介绍、使用体验、对比…\\n\\n- 亮点一\\n- 亮点二\\n\\n[官网](https://...)"></textarea></div></div>';
      html += '<div class="panel"><h2>标签 / Tags</h2>' +
        '<div class="field"><label>官方标签 <span class="hint">可检索</span></label><div class="chip-box">' +
          TAG_POOLS[selMain].map(t => '<span class="chip" data-t="'+t+'" onclick="toggleTag(this)">'+t+'</span>').join('') +
        '</div></div></div>';
    }

    // API 福利
    if (isApi) {
      html += '<div class="panel"><h2>API 信息 / API</h2>' +
        '<div class="field"><label class="check-row"><input type="checkbox" id="fIsLlm" checked> 这是大模型（LLM）API</label></div>';
      if (isShort) {
        html +=
        '<div class="field"><label>活动持续时间 <span class="req">*</span></label><input id="fDuration" placeholder="如 8月1日 - 8月31日"></div>' +
        '<div class="row">' +
          '<div class="field"><label>赠送 Token 数 <span class="req">*</span></label><input id="fToken" placeholder="如 2000 万"></div>' +
          '<div class="field"><label>模型 <span class="req">*</span></label><input id="fModel" placeholder="如 GLM-4 / GPT-4o"></div>' +
        '</div>' +
        '<div class="row">' +
          '<div class="field"><label>并发数 <span class="req">*</span></label><input id="fConc" type="number" min="1" placeholder="如 2"></div>' +
          '<div class="field"><label>每分钟请求限制 RPM <span class="req">*</span></label><input id="fRpm" type="number" min="1" placeholder="如 60"></div>' +
        '</div>';
      } else {
        html +=
        '<div class="field"><label>福利说明 <span class="req">*</span> <span class="hint">如果不是直接送 Token，请注明是什么形式的福利</span></label><textarea id="fBenefitNote" style="min-height:70px" placeholder="如 每月 100 万免费 Token / $5 月度额度 / 开源模型免费推理"></textarea></div>';
      }
      html += '<div class="field"><label>补充说明 <span class="hint">Markdown</span></label><textarea id="fMd" class="md" oninput="mdInput(this)" placeholder="领取方式、限制条款等"></textarea></div></div>';
      html += '<div class="panel"><h2>标签 / Tags</h2><div class="field"><label>官方标签</label><div class="chip-box">' +
        TAG_POOLS[selMain].map(t => '<span class="chip" data-t="'+t+'" onclick="toggleTag(this)">'+t+'</span>').join('') +
      '</div></div></div>';
    }

    const isAdminUser = !!(currentUser && currentUser.is_admin);
    html += '<div class="err" id="fErr"></div>' +
      '<div class="submit-bar">' +
        '<button class="btn btn-ghost" onclick="renderStep2()">上一步</button>' +
        '<button class="btn" onclick="doSubmit()">' + (isAdminUser ? '直接发布（官方）' : '提交投稿') + '</button>' +
      '</div>';

    document.getElementById('app').innerHTML = html;
    renderPeriods();
    injectMdToolbar();
    bindDraftEvents();
    subOfferDraft();
  }

  // ===== 长文编辑：自适应高度 + 字数 + 全屏 + 草稿 =====
  const SUB_DRAFT_KEY = 'rhino_submit_draft';
  let subDraftTimer = null;

  function mdInput(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight + 2, 900) + 'px';
    const n = el.value.length;
    const c = document.getElementById('mdCount');
    if (c) c.textContent = n + ' / 50000' + (n > 48000 ? ' ⚠ 接近上限' : '');
  }
  function fullscreenMd() {
    const md = document.getElementById('fMd');
    if (!md) return;
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (md.requestFullscreen) md.requestFullscreen();
  }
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
    return { t: Date.now(), main: selMain, sub: selSub, tags: pickedTags, periods: periods, fields: fields };
  }
  function subSaveDraft() {
    clearTimeout(subDraftTimer);
    subDraftTimer = setTimeout(function() {
      try {
        const d = subCollectDraft();
        const has = Object.values(d.fields).some(function(v) { return v; }) || d.tags.length || d.periods.length;
        if (has) localStorage.setItem(SUB_DRAFT_KEY, JSON.stringify(d));
      } catch (e) {}
    }, 800);
  }
  function subClearDraft() { try { localStorage.removeItem(SUB_DRAFT_KEY); } catch (e) {} }
  function subOfferDraft() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(SUB_DRAFT_KEY) || 'null'); } catch (e) {}
    if (!d || !d.fields || !d.main || !d.sub) return;
    const has = Object.values(d.fields).some(function(v) { return v; }) || (d.tags && d.tags.length) || (d.periods && d.periods.length);
    if (!has) return;
    const app = document.getElementById('app');
    const first = app && app.querySelector('.panel');
    if (!first) return;
    const bar = document.createElement('div');
    bar.className = 'draft-bar';
    bar.innerHTML = '📝 检测到未提交的草稿（' + new Date(d.t).toLocaleString('zh-CN') + '）' +
      '<button type="button" onclick="subRestoreDraft()">恢复草稿</button>' +
      '<button type="button" onclick="subDiscardDraft(this)">丢弃</button>';
    app.insertBefore(bar, first);
  }
  function subRestoreDraft() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(SUB_DRAFT_KEY) || 'null'); } catch (e) {}
    if (!d || !d.fields || !d.main || !d.sub) return;
    selMain = d.main; selSub = d.sub;
    pickedTags = d.tags || []; periods = d.periods || [];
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
    const md = document.getElementById('fMd'); if (md) mdInput(md);
    toast('草稿已恢复');
  }
  function subDiscardDraft(btn) { subClearDraft(); const bar = btn.parentNode; if (bar) bar.remove(); }
  window.addEventListener('beforeunload', function(e) {
    const anyVal = Array.prototype.some.call(document.querySelectorAll('#app input[id], #app textarea[id]'), function(el) {
      return el.type !== 'checkbox' && el.value && el.value.trim();
    });
    if (anyVal) { e.preventDefault(); e.returnValue = ''; }
  });

  // ===== MD 编辑器工具条：图片压缩上传（<1MB）=====
  function injectMdToolbar() {
    const md = document.getElementById('fMd');
    if (!md || document.getElementById('mdTools')) return;
    const bar = document.createElement('div');
    bar.id = 'mdTools';
    bar.style.cssText = 'display:flex;gap:8px;align-items:center;margin-bottom:6px';
    bar.innerHTML =
      '<button type="button" class="btn btn-ghost" style="padding:5px 14px;font-weight:400" onclick="pickImage()">插入图片（自动压缩至 1MB 内）</button>' +
      '<button type="button" class="btn btn-ghost" style="padding:5px 14px;font-weight:400" onclick="fullscreenMd()">⤢ 全屏编辑</button>' +
      '<span style="font-size:11px;color:var(--ink-4)">仅限文字 Markdown，外部视频/文章请贴链接</span>' +
      '<span id="mdCount" style="font-size:11px;color:var(--ink-4);margin-left:auto">0 / 50000</span>' +
      '<input type="file" id="imgFile" accept="image/*" style="display:none">';
    md.parentNode.insertBefore(bar, md);
    document.getElementById('imgFile').addEventListener('change', function() {
      if (this.files && this.files[0]) uploadImage(this.files[0]);
      this.value = '';
    });
  }
  function pickImage() { document.getElementById('imgFile').click(); }

  // Canvas 压缩：迭代降尺寸/质量直到 <1MB
  async function compressImage(file) {
    const MAX = 1024 * 1024;
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = URL.createObjectURL(file);
    });
    let w = img.naturalWidth, h = img.naturalHeight, q = 0.85;
    const type = 'image/webp';
    let blob;
    for (;;) {
      const c = document.createElement('canvas');
      // 限制最长边 2000px
      const scale = Math.min(1, 2000 / Math.max(w, h));
      c.width = Math.round(w * scale); c.height = Math.round(h * scale);
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, c.width, c.height);
      blob = await new Promise(r => c.toBlob(b => r(b), type, q));
      if (blob.size <= MAX || (q <= 0.5 && scale <= 0.3)) break;
      if (q > 0.5) q -= 0.15; else { w = Math.round(w * 0.7); h = Math.round(h * 0.7); }
    }
    return blob;
  }

  async function uploadImage(file) {
    toast('压缩上传中…');
    try {
      const blob = await compressImage(file);
      if (blob.size > 1024 * 1024) { toast('压缩后仍超过 1MB，请换更小的图片'); return; }
      const r = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': blob.type || 'image/webp' },
        body: blob
      }).then(r => r.json());
      if (!r.success) { toast(r.error || '上传失败'); return; }
      insertAtCursor('fMd', '\\n![图片](' + r.url + ')\\n');
      toast('图片已插入');
    } catch (e) { toast('上传失败'); }
  }

  function insertAtCursor(id, text) {
    const el = document.getElementById(id);
    if (!el) return;
    const s = el.selectionStart, e = el.selectionEnd;
    el.value = el.value.slice(0, s) + text + el.value.slice(e);
    el.selectionStart = el.selectionEnd = s + text.length;
    el.focus();
  }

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
      description: desc,
      benefit_type: selMain === 'api' ? (selSub === 'short' ? 'token' : 'credit') : 'free_tier',
      benefit_amount: val('fBenefit'),
      end_date: (val('fEnd') || '').trim().slice(0, 10) || null,
      content_md: val('fMd'),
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
      body.is_llm_api = document.getElementById('fIsLlm').checked;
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
        document.getElementById('app').innerHTML =
          '<div class="ok-box"><h2>' + (published ? '已<em>发布</em>' : '投稿<em>成功</em>') + '</h2>' +
          '<p>'+esc(r.message)+'</p>' +
          '<button class="btn" onclick="resetAll()">再投一篇</button> ' +
          '<a class="btn btn-ghost" style="display:inline-block;text-decoration:none;line-height:40px;padding:0 24px" href="/">返回首页</a></div>';
      } else err.textContent = r.error || '投稿失败';
    } catch(e) { err.textContent = '网络错误'; }
  }
  function resetAll() { selMain=null; selSub=null; pickedTags=[]; periods=[]; renderStep1(); }

  function toast(msg) { const t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove('show'),2200); }

  init();
</script>
</body>
</html>`;
}
