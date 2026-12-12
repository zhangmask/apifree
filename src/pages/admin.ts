// ===== 管理后台页面（洞犀 Rhinoloot）=====
// 三级权限：超管(admin_level=2) 管理员(1) 用户(0)
// 超管可任免管理员；管理员与超管均可审核投稿、直接发布内容

import { TAG_POOLS } from '../tag_pools';
import { categoryLabel, kinds, subcategories } from '../catalog';
import { themeTokens } from './theme';

export function getAdminPage(): string {
  const mains = kinds.map(kind => [kind, categoryLabel(kind, 'zh')]);
  const tax = Object.fromEntries(kinds.map(kind => [kind, subcategories(kind).map(([sub, label]) => [sub, label[0]])]));
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>洞犀 Rhinoloot · 管理后台</title>
<style>
  *,*::before,*::after { margin:0; padding:0; box-sizing:border-box; }
  ${themeTokens}
  body {
    font-family:'IBM Plex Sans',sans-serif;
    background:var(--paper); color:var(--ink);
    line-height:1.55; min-height:100vh;
    -webkit-font-smoothing:antialiased;
  }
  header {
    background:var(--surface); border-bottom:2px solid var(--ink);
    padding:16px 40px; display:flex; align-items:center; justify-content:space-between;
  }
  .title {
    font-family:'Instrument Serif',serif; font-size:26px; font-weight:400;
    display:flex; align-items:baseline; gap:10px;
  }
  .title em { font-style:italic; color:var(--accent); }
  .title .zh { font-family:'IBM Plex Sans',sans-serif; font-size:11px; font-weight:500; color:var(--ink-3); letter-spacing:.3em; border-left:1px solid var(--rule); padding-left:10px; }
  .header-r { font-family:'IBM Plex Mono',monospace; font-size:11px; color:var(--ink-3); }
  .header-r a { color:var(--accent); text-decoration:none; margin-left:12px; }
  .lvl-badge { font-size:10px; padding:2px 7px; border:1px solid var(--rule); margin-right:8px; color:var(--moss); }

  .auth-box {
    max-width:420px; margin:60px auto; background:var(--surface);
    border:1px solid var(--rule); padding:36px 32px; text-align:center;
  }
  .auth-box h2 { font-family:'Instrument Serif',serif; font-size:28px; font-weight:400; margin-bottom:6px; }
  .auth-box h2 em { font-style:italic; color:var(--accent); }
  .auth-box p { font-size:13px; color:var(--ink-3); margin-bottom:20px; }
  .auth-box input {
    width:100%; font-family:'IBM Plex Sans',sans-serif; font-size:14px;
    padding:10px 12px; margin-bottom:12px; background:var(--surface-2);
    border:1px solid var(--rule); color:var(--ink); outline:none;
  }
  .auth-box input:focus { border-color:var(--accent); }
  .auth-box button {
    width:100%; font-family:'IBM Plex Sans',sans-serif; font-size:13px; font-weight:600;
    padding:11px; background:var(--accent); color:var(--surface); border:none; cursor:pointer;
  }
  .auth-box button:hover { background:#B04830; }
  .auth-err { color:var(--accent); font-size:12px; min-height:16px; margin-bottom:8px; }

  main { max-width:900px; margin:0 auto; padding:24px 40px 80px; }
  .empty { text-align:center; padding:60px; color:var(--ink-3); }
  .empty h3 { font-family:'Instrument Serif',serif; font-size:22px; font-style:italic; color:var(--ink-2); font-weight:400; margin-bottom:6px; }

  .card {
    background:var(--surface); border:1px solid var(--rule-soft);
    padding:18px 20px; margin-bottom:10px;
  }
  .card-top { display:flex; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap; }
  .badge { font-family:'IBM Plex Mono',monospace; font-size:10px; padding:2px 7px; border:1px solid var(--rule); color:var(--ink-3); letter-spacing:.04em; }
  .badge.cat { color:var(--accent); }
  .badge.user { color:var(--moss); border-color:rgba(92,122,74,.3); }
  .card h3 { font-family:'Instrument Serif',serif; font-size:19px; font-weight:400; margin-bottom:4px; }
  .card p { font-size:13px; color:var(--ink-2); margin-bottom:6px; line-height:1.5; }
  .card .meta { font-family:'IBM Plex Mono',monospace; font-size:11px; color:var(--ink-3); margin-bottom:12px; }
  .card .meta a { color:var(--accent); }
  .actions { display:flex; gap:8px; align-items:center; flex-wrap:wrap; border-top:1px solid var(--rule-soft); padding-top:12px; }
  .reject-box { display:none; border-top:1px dashed var(--rule); margin-top:10px; padding-top:10px; }
  .cat-select {
    font-family:'IBM Plex Sans',sans-serif; font-size:12px;
    padding:6px 10px; border:1px solid var(--rule); background:var(--surface); color:var(--ink); outline:none;
  }
  .review-btn {
    font-family:'IBM Plex Sans',sans-serif; font-size:12px; font-weight:500;
    padding:7px 16px; cursor:pointer; border:1px solid var(--rule); background:var(--surface); color:var(--ink);
  }
  .review-btn.approve { background:var(--moss); color:var(--surface); border-color:var(--moss); }
  .review-btn.reject { background:transparent; color:var(--ink-3); }
  .review-btn:disabled { opacity:.4; }
  .toast {
    position:fixed; bottom:32px; left:50%; transform:translateX(-50%) translateY(16px);
    background:var(--ink); color:var(--paper); padding:10px 22px; font-size:13px;
    opacity:0; transition:all .3s; z-index:999; pointer-events:none;
  }
  .toast.show { opacity:1; transform:translateX(-50%) translateY(0); }

  /* Tab 导航 */
  .tabs { display:flex; border-bottom:1px solid var(--rule); margin-bottom:20px; }
  .tab {
    font-family:'IBM Plex Sans',sans-serif; font-size:13px; letter-spacing:.06em;
    padding:12px 22px; background:none; border:none; border-bottom:2px solid transparent;
    color:var(--ink-3); cursor:pointer; font-weight:500;
  }
  .tab.active { color:var(--ink); border-bottom-color:var(--accent); }
  .tab .cnt { font-family:'IBM Plex Mono',monospace; font-size:11px; color:var(--ink-4); margin-left:6px; }

  /* 添加表单 */
  .add-form { background:var(--surface); border:1px solid var(--rule-soft); padding:20px 22px; }
  .add-form .field { margin-bottom:12px; }
  .add-form label { display:block; font-size:11px; letter-spacing:.08em; color:var(--ink-3); margin-bottom:4px; text-transform:uppercase; }
  .add-form input, .add-form select, .add-form textarea {
    width:100%; font-family:'IBM Plex Sans',sans-serif; font-size:13px;
    padding:8px 10px; background:var(--surface-2); border:1px solid var(--rule); color:var(--ink); outline:none;
  }
  .add-form input:focus, .add-form select:focus, .add-form textarea:focus { border-color:var(--accent); }
  .add-form textarea { resize:vertical; min-height:60px; }
  .add-form .row { display:flex; gap:10px; }
  .add-form .row .field { flex:1; }
  .add-submit { margin-top:6px; font-weight:600; padding:10px 24px; background:var(--accent); color:var(--surface); border:none; cursor:pointer; font-size:13px; }
  .add-submit:hover { background:#B04830; }

  /* 发布内容 · 结构化表单 */
  .sec-title { font-family:'IBM Plex Mono',monospace; font-size:10px; letter-spacing:.15em; text-transform:uppercase; color:var(--ink-4); border-bottom:1px solid var(--rule-soft); padding-bottom:6px; margin:18px 0 12px; }
  .add-form textarea.md { font-family:'IBM Plex Mono',monospace; font-size:12.5px; line-height:1.7; min-height:200px; overflow-y:hidden; }
  #adMd:fullscreen { width:100vw; height:100vh; max-height:none; max-width:none; border:none; border-radius:0; padding:24px 6vw; font-size:14px; background:var(--surface-2); }
  .draft-bar { display:flex; align-items:center; gap:10px; flex-wrap:wrap; padding:9px 14px; margin-bottom:14px; border:1px dashed var(--amber); background:rgba(166,115,27,.06); font-size:12.5px; color:var(--ink-2); }
  .md-tools { display:flex; gap:8px; align-items:center; margin-bottom:8px; flex-wrap:wrap; }
  .md-tools .mini-btn { font-family:'IBM Plex Sans',sans-serif; font-size:11px; padding:5px 12px; border:1px solid var(--rule); background:var(--surface-2); cursor:pointer; color:var(--ink-2); }
  .md-tools .mini-btn:hover { border-color:var(--accent); color:var(--accent); }
  .chip-box { display:flex; flex-wrap:wrap; gap:7px; margin-bottom:6px; }
  .chip { font-size:12px; padding:5px 12px; border:1px solid var(--rule); background:var(--surface-2); cursor:pointer; color:var(--ink-2); user-select:none; }
  .chip.on { background:var(--moss); color:var(--surface); border-color:var(--moss); }
  .period-row { display:grid; grid-template-columns:1.2fr 1fr 1fr 34px; gap:8px; margin-bottom:8px; align-items:center; }
  .period-row button { height:36px; border:1px solid var(--rule); background:transparent; color:var(--ink-3); cursor:pointer; }
  .period-row button:hover { color:var(--accent); border-color:var(--accent); }
  .add-period { font-size:12px; color:var(--accent); background:none; border:none; cursor:pointer; padding:4px 0; }
  .add-period:hover { text-decoration:underline; }
  .check-row { display:flex; align-items:center; gap:8px; font-size:13px; color:var(--ink-2); }
  .check-row input { width:auto; }

  /* 管理员管理 */
  .admin-row { display:flex; align-items:center; gap:10px; padding:12px 16px; border-bottom:1px solid var(--rule-soft); }
  .admin-row:last-child { border-bottom:none; }
  .admin-name { font-weight:600; font-size:14px; }
  .admin-email { font-family:'IBM Plex Mono',monospace; font-size:11px; color:var(--ink-3); }
  .admin-lvl { font-family:'IBM Plex Mono',monospace; font-size:10px; padding:2px 7px; letter-spacing:.04em; }
  .admin-lvl.l2 { color:var(--accent); border:1px solid rgba(200,85,61,.4); }
  .admin-lvl.l1 { color:var(--moss); border:1px solid rgba(92,122,74,.4); }
  .admin-meta { flex:1; }
  .demote-btn {
    font-family:'IBM Plex Sans',sans-serif; font-size:11px; padding:5px 12px; cursor:pointer;
    border:1px solid var(--rule); background:transparent; color:var(--ink-3);
  }
  .demote-btn:hover { color:var(--accent); border-color:var(--accent); }
  .promote-box { background:var(--surface); border:1px solid var(--rule-soft); padding:18px 20px; margin-bottom:14px; }
  .promote-box .row { display:flex; gap:8px; }
  .promote-box input {
    flex:1; font-family:'IBM Plex Sans',sans-serif; font-size:13px;
    padding:8px 10px; background:var(--surface-2); border:1px solid var(--rule); color:var(--ink); outline:none;
  }
  .promote-box input:focus { border-color:var(--accent); }
  .promote-box button {
    font-family:'IBM Plex Sans',sans-serif; font-size:12px; font-weight:600;
    padding:8px 18px; background:var(--moss); color:var(--surface); border:none; cursor:pointer;
  }
  .promote-box button:hover { background:#4C683C; }

  /* 日志列表 */
  .log-item { padding:10px 16px; border-bottom:1px solid var(--rule-soft); font-size:12px; }
  .log-item:last-child { border-bottom:none; }
  .log-action { font-family:'IBM Plex Mono',monospace; font-size:10px; padding:2px 7px; margin-right:8px; letter-spacing:.04em; }
  .log-action.approve { color:var(--moss); background:rgba(92,122,74,.1); }
  .log-action.reject { color:var(--accent); background:rgba(200,85,61,.1); }
  .log-action.publish { color:#2a5c8c; background:rgba(42,92,140,.1); }
  .log-action.promote { color:var(--moss); background:rgba(92,122,74,.1); }
  .log-action.demote { color:var(--amber); background:rgba(166,115,27,.1); }
  .log-title { color:var(--ink); font-weight:500; }
  .log-meta { color:var(--ink-3); font-family:'IBM Plex Mono',monospace; font-size:11px; margin-top:3px; }
  body,button,input,select,textarea,.title,.auth-box h2 { font-family:var(--font); }
  header { border-bottom:1px solid var(--rule); padding-inline:var(--gutter); }
  .title { font-weight:760; }
  .title em { font-style:normal; }
  .card,.auth-box,.add-form { border-radius:var(--radius-panel); }
  input,select,textarea,.review-btn { border-radius:var(--radius-control); }
  :focus-visible { outline:2px solid var(--accent); outline-offset:3px; }
</style>
</head>
<body>

<header>
  <div class="title">Rhinoloot <em>Admin</em><span class="zh">洞犀管理后台</span></div>
  <div class="header-r">
    <span id="adminName">—</span>
    <a href="/">返回首页</a>
    <a href="javascript:doLogout()">退出</a>
  </div>
</header>

<main>
  <div id="content"><div class="empty"><h3>载入中</h3></div></div>
</main>

<div class="toast" id="toast"></div>

<script>
  let token = localStorage.getItem('apifree_token');
  let myLevel = 0;   // 0=用户 1=管理员 2=超级管理员
  let reviewMain = {};  // activityId -> main_cat
  let reviewSub = {};   // activityId -> sub_cat
  let pendingCount = 0;

  // 类目体系（与后端 TAXONOMY 一致）
  const MAINS = ${JSON.stringify(mains)};
  const TAX = ${JSON.stringify(tax)};
  function subOpts(main, sel) {
    return (TAX[main]||[]).map(c => '<option value="'+c[0]+'"'+(c[0]===sel?' selected':'')+'>'+c[1]+'</option>').join('');
  }
  function mainOpts(sel) {
    return MAINS.map(c => '<option value="'+c[0]+'"'+(c[0]===sel?' selected':'')+'>'+c[1]+'</option>').join('');
  }

  function authH() { return { 'Authorization':'Bearer '+token, 'Content-Type':'application/json' }; }

  async function init() {
    if (!token) { showLogin(); return; }
    try {
      const me = await fetch('/api/auth/me', { headers:authH() }).then(r=>r.json());
      if (!me.success) { localStorage.removeItem('apifree_token'); token=null; showLogin(); return; }
      if (!me.user.is_admin) { document.getElementById('content').innerHTML = '<div class="empty"><h3>无权限</h3><p>仅管理员可访问</p></div>'; return; }
      myLevel = me.user.admin_level || 1;
      document.getElementById('adminName').innerHTML =
        '<span class="lvl-badge">'+(myLevel===2?'超级管理员':'管理员')+'</span>@' + escapeHtml(me.user.username);
      try {
        const p = await fetch('/api/admin/pending', { headers:authH() }).then(r=>r.json());
        if (p.success) pendingCount = p.data.length;
      } catch(e) {}
      switchTab('pending');
    } catch(e) { showLogin(); }
  }

  function showLogin() {
    document.getElementById('content').innerHTML =
      '<div class="auth-box"><h2>管理员<em>登录</em></h2><p>登录管理后台审核投稿</p>' +
      '<input id="liEmail" type="email" placeholder="邮箱">' +
      '<input id="liPw" type="password" placeholder="密码">' +
      '<div class="auth-err" id="liErr"></div>' +
      '<button onclick="doLogin()">登录</button></div>';
  }

  async function doLogin() {
    const email = document.getElementById('liEmail').value.trim();
    const pw = document.getElementById('liPw').value;
    try {
      const r = await fetch('/api/auth/login', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({ email, password:pw })
      }).then(r=>r.json());
      if (r.success) {
        token = r.token; localStorage.setItem('apifree_token', token);
        init();
      } else { document.getElementById('liErr').textContent = r.error||'登录失败'; }
    } catch(e) { document.getElementById('liErr').textContent = '网络错误'; }
  }

  function doLogout() {
    localStorage.removeItem('apifree_token'); token=null; myLevel=0; showLogin();
  }

  function switchTab(tab) {
    const cnt = pendingCount > 0 ? '<span class="cnt">'+pendingCount+'</span>' : '';
    const adminTab = myLevel === 2
      ? '<button class="tab '+(tab==='admins'?'active':'')+'" onclick="switchTab(&#39;admins&#39;)">管理员</button>'
      : '';
    document.getElementById('content').innerHTML =
      '<div class="tabs">' +
        '<button class="tab '+(tab==='pending'?'active':'')+'" onclick="switchTab(&#39;pending&#39;)">待审核 '+cnt+'</button>' +
        '<button class="tab '+(tab==='content'?'active':'')+'" onclick="switchTab(&#39;content&#39;)">内容管理</button>' +
        '<button class="tab '+(tab==='add'?'active':'')+'" onclick="switchTab(&#39;add&#39;)">发布内容</button>' +
        adminTab +
        '<button class="tab '+(tab==='logs'?'active':'')+'" onclick="switchTab(&#39;logs&#39;)">操作日志</button>' +
      '</div>' +
      '<div id="tabBody"></div>';
    if (tab === 'pending') loadPending();
    else if (tab === 'content') loadContentMgmt();
    else if (tab === 'add') renderAddForm();
    else if (tab === 'admins') loadAdmins();
    else loadLogs();
  }

  // ===== 待审核 =====
  async function loadPending() {
    const body = document.getElementById('tabBody');
    if (!body) return;
    body.innerHTML = '<div class="empty"><h3>载入中</h3></div>';
    try {
      const r = await fetch('/api/admin/pending', { headers:authH() }).then(r=>r.json());
      if (!r.success) { body.innerHTML = '<div class="empty"><h3>加载失败</h3></div>'; return; }
      pendingCount = r.data.length;
      const tabBtn = document.querySelector('.tab');
      if (tabBtn) {
        const oldCnt = tabBtn.querySelector('.cnt');
        if (oldCnt) oldCnt.remove();
        if (pendingCount > 0) tabBtn.insertAdjacentHTML('beforeend', '<span class="cnt">'+pendingCount+'</span>');
      }
      if (r.data.length === 0) {
        body.innerHTML = '<div class="empty"><h3>暂无待审核</h3><p>所有投稿已处理完毕</p></div>';
        return;
      }
      body.innerHTML = r.data.map((a,i) => {
        const m = TAX[a.main_cat] ? a.main_cat : MAINS[0][0];
        const s = (TAX[m]||[]).some(c => c[0]===a.sub_cat) ? a.sub_cat : TAX[m][0][0];
        reviewMain[a.id] = m; reviewSub[a.id] = s;
        return '<div class="card" data-id="'+a.id+'">' +
          '<div class="card-top">' +
            '<span class="badge">№'+String(i+1).padStart(3,'0')+'</span>' +
            '<span class="badge">'+escapeHtml(a.platform||'—')+'</span>' +
            (a.collect_group ? '<span class="badge">组 '+escapeHtml(a.collect_group)+'</span>' : '') +
            (a.submitter_name ? '<span class="badge user">投稿 @'+escapeHtml(a.submitter_name)+'</span>' : '') +
          '</div>' +
          '<h3>'+escapeHtml(a.title)+'</h3>' +
          '<p>'+escapeHtml(a.description||'—')+'</p>' +
          (a.content_md ? '<p style="color:var(--ink-3);font-size:12px;border-left:2px solid var(--rule);padding-left:8px;max-height:72px;overflow:hidden">'+escapeHtml(a.content_md.slice(0,300))+(a.content_md.length>300?'…':'')+'</p>' : '') +
          (a.tags ? '<p style="font-size:11px;color:var(--moss)">标签：'+escapeHtml(a.tags)+'</p>' : '') +
          '<div class="meta">' +
            (a.source_url ? '<a href="'+escapeHtml(a.source_url)+'" target="_blank">来源 ↗</a> · ' : '') +
            (a.benefit_amount ? '福利：'+escapeHtml(a.benefit_amount)+' · ' : '') +
            '提交于 '+new Date(a.created_at).toLocaleString('zh-CN')+
          '</div>' +
          '<div class="actions">' +
            '<select class="cat-select" onchange="pickMain('+a.id+',this.value)">' + mainOpts(m) + '</select>' +
            '<select class="cat-select" id="subSel'+a.id+'" onchange="pickSub('+a.id+',this.value)">' + subOpts(m, s) + '</select>' +
            '<button class="review-btn approve" onclick="doReview('+a.id+',&#39;approve&#39;)">录用</button>' +
            '<button class="review-btn reject" onclick="showReject('+a.id+')">驳回</button>' +
            '<button class="review-btn reject" style="border-color:var(--accent);color:var(--accent)" onclick="doDelete('+a.id+',&#39;pending&#39;)">删除</button>' +
          '</div>' +
          '<div class="reject-box" id="rejBox'+a.id+'">' +
            '<textarea id="rejReason'+a.id+'" placeholder="驳回原因（必填，将站内通知投稿者）" style="width:100%;min-height:52px;font-family:IBM Plex Sans,sans-serif;font-size:12px;padding:7px 9px;border:1px solid var(--accent);background:var(--surface-2);color:var(--ink);outline:none;resize:vertical"></textarea>' +
            '<div style="display:flex;gap:8px;margin-top:8px">' +
              '<button class="review-btn reject" style="border-color:var(--accent);color:var(--accent)" onclick="doReject('+a.id+')">确认驳回并通知</button>' +
              '<button class="review-btn" onclick="document.getElementById(&#39;rejBox'+a.id+'&#39;).style.display=&#39;none&#39;">取消</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');
    } catch(e) {
      body.innerHTML = '<div class="empty"><h3>加载失败</h3></div>';
    }
  }

  function pickMain(id, main) {
    reviewMain[id] = main;
    reviewSub[id] = TAX[main][0][0];
    const sel = document.getElementById('subSel'+id);
    if (sel) sel.innerHTML = subOpts(main, TAX[main][0][0]);
  }
  function pickSub(id, sub) { reviewSub[id] = sub; }

  function showReject(id) {
    const box = document.getElementById('rejBox'+id);
    if (box) { box.style.display = 'block'; const ta = document.getElementById('rejReason'+id); if (ta) ta.focus(); }
  }
  async function doReject(id) {
    const reason = (document.getElementById('rejReason'+id) || {}).value || '';
    if (!reason.trim()) { toast('驳回必须填写原因'); return; }
    try {
      const r = await fetch('/api/admin/review', {
        method:'POST', headers:authH(), body:JSON.stringify({ activity_id:id, action:'reject', reason:reason.trim() })
      }).then(r=>r.json());
      if (r.success) {
        toast(r.message);
        const card = document.querySelector('.card[data-id="'+id+'"]');
        if (card) card.style.opacity = '.3';
        setTimeout(() => loadPending(), 600);
      } else { toast(r.error||'操作失败'); }
    } catch(e) { toast('网络错误'); }
  }

  async function doReview(id, action) {
    const body = { activity_id:id, action };
    if (action === 'approve') {
      body.main_cat = reviewMain[id];
      body.sub_cat = reviewSub[id];
    }
    try {
      const r = await fetch('/api/admin/review', {
        method:'POST', headers:authH(), body:JSON.stringify(body)
      }).then(r=>r.json());
      if (r.success) {
        toast(r.message);
        const card = document.querySelector('.card[data-id="'+id+'"]');
        if (card) card.style.opacity = '.3';
        setTimeout(() => loadPending(), 600);
      } else { toast(r.error||'操作失败'); }
    } catch(e) { toast('网络错误'); }
  }

  // ===== 删除内容（待审核/已发布均可） =====
  async function doDelete(id, fromTab) {
    const card = document.querySelector('.card[data-id="'+id+'"]');
    const tEl = card && (card.querySelector('h3') || card.querySelector('.t'));
    const title = tEl ? tEl.textContent.trim() : '';
    if (!confirm('确认删除《' + title + '》？\\n删除后不可恢复，将通知投稿者。')) return;
    try {
      const r = await fetch('/api/admin/delete', {
        method:'POST', headers:authH(), body:JSON.stringify({ activity_id:id })
      }).then(r=>r.json());
      if (r.success) {
        toast(r.message);
        if (card) card.style.opacity = '.3';
        setTimeout(() => { if (fromTab==='content') loadContentMgmt(); else loadPending(); }, 600);
      } else { toast(r.error||'删除失败'); }
    } catch(e) { toast('网络错误'); }
  }

  // ===== 内容管理（已发布列表） =====
  const MAIN_LABEL = {}; MAINS.forEach(m => MAIN_LABEL[m[0]] = m[1]);
  async function loadContentMgmt() {
    const body = document.getElementById('tabBody');
    if (!body) return;
    body.innerHTML = '<div class="empty"><h3>载入中</h3></div>';
    try {
      const r = await fetch('/api/admin/content', { headers:authH() }).then(r=>r.json());
      if (!r.success) { body.innerHTML = '<div class="empty"><h3>加载失败</h3></div>'; return; }
      if (r.data.length === 0) {
        body.innerHTML = '<div class="empty"><h3>暂无已发布内容</h3><p>发布的投稿会出现在这里</p></div>';
        return;
      }
      body.innerHTML = r.data.map((a,i) => {
        const mLabel = MAIN_LABEL[a.main_cat] || a.main_cat || '—';
        const sGroup = TAX[a.main_cat] || [];
        const sItem = sGroup.find(c => c[0]===a.sub_cat);
        const sLabel = sItem ? sItem[1] : (a.sub_cat || '—');
        return '<div class="card" data-id="'+a.id+'">' +
          '<div class="card-top">' +
            '<span class="badge">№'+String(i+1).padStart(3,'0')+'</span>' +
            '<span class="badge">'+escapeHtml(mLabel+' / '+sLabel)+'</span>' +
            (a.source==='official' ? '<span class="badge" style="color:var(--moss)">官方</span>' : '') +
            (a.submitter_name ? '<span class="badge user">@'+escapeHtml(a.submitter_name)+'</span>' : '') +
          '</div>' +
          '<h3>'+escapeHtml(a.title)+'</h3>' +
          '<p>'+escapeHtml(a.description||'—')+'</p>' +
          '<div class="meta">' +
            (a.platform ? escapeHtml(a.platform) + ' · ' : '') +
            '发布于 '+new Date(a.created_at).toLocaleString('zh-CN')+
          '</div>' +
          '<div class="actions">' +
            '<a class="review-btn" href="/content/'+a.id+'" target="_blank">查看 ↗</a>' +
            '<button class="review-btn reject" style="border-color:var(--accent);color:var(--accent)" onclick="doDelete('+a.id+',&#39;content&#39;)">删除</button>' +
          '</div>' +
        '</div>';
      }).join('');
    } catch(e) {
      body.innerHTML = '<div class="empty"><h3>加载失败</h3></div>';
    }
  }

  // ===== 发布内容（结构化表单，与投稿页同构；管理员发布即上线，带官方标识）=====
  const TAG_POOLS = ${JSON.stringify(TAG_POOLS)};
  let adTags = [];
  let adPeriods = [];
  let adMainV = 'events', adSubV = 'hackathon';

  function renderAddForm() {
    adTags = []; adPeriods = []; adMainV = 'events'; adSubV = 'hackathon';
    document.getElementById('tabBody').innerHTML =
      '<div class="add-form">' +
        '<div class="sec-title">分类 / Category</div>' +
        '<div class="row">' +
          '<div class="field"><label>主类 *</label><select id="adMain" onchange="onAddMain()">' + mainOpts(adMainV) + '</select></div>' +
          '<div class="field"><label>子类 *</label><select id="adSub" onchange="onAddSub()">' + subOpts(adMainV, adSubV) + '</select></div>' +
        '</div>' +
        '<div class="sec-title">基础信息 / Basics</div>' +
        '<div class="row">' +
          '<div class="field"><label>平台 / 名称 *</label><input id="adPlatform" placeholder="如 OpenAI、MLH、Kaggle"></div>' +
          '<div class="field"><label>官方来源链接 *</label><input id="adUrl" type="url" placeholder="https://...（官网/官方公告页）"></div>' +
        '</div>' +
        '<div class="field"><label>标题 *</label><input id="adTitle" placeholder="一句话说清这条内容"></div>' +
        '<div class="field"><label>简介 *（卡片只展示第一段，点进去看全文）</label><textarea id="adDesc" style="min-height:64px" placeholder="100 字以内简介"></textarea></div>' +
        '<div class="row">' +
          '<div class="field"><label>福利 / 亮点</label><input id="adAmount" placeholder="如 $5 额度、冠军 ¥10万"></div>' +
          '<div class="field"><label>截止日期</label><input id="adEnd" type="date"></div>' +
        '</div>' +
        '<div id="adExtra"></div>' +
        '<div class="sec-title">参与与使用</div>' +
        '<div class="field"><label for="adRegions">已核实的适用地区</label><input id="adRegions" placeholder="GLOBAL（全球）或 CN, US 等地区代码"></div>' +
        '<div class="field"><label for="adClaimSteps">领取或报名步骤（每行一步）</label><textarea id="adClaimSteps" rows="3"></textarea></div>' +
        '<div class="field"><label for="adUsage">怎么用</label><textarea id="adUsage" rows="2"></textarea></div>' +
        '<div class="field"><label for="adSponsor">赞助方（仅合作内容填写）</label><input id="adSponsor" maxlength="120"></div>' +
        '<div class="sec-title">正文 / Markdown</div>' +
        '<div class="md-tools">' +
          '<button type="button" class="mini-btn" onclick="adPickImage()">插入图片（自动压缩至 1MB 内）</button>' +
          '<button type="button" class="mini-btn" onclick="adFullscreen()">⤢ 全屏编辑</button>' +
          '<span id="adMdCount" style="font-size:11px;color:var(--ink-4);margin-left:auto">0 / 50000</span>' +
          '<input type="file" id="adImgFile" accept="image/*" style="display:none">' +
        '</div>' +
        '<div class="field"><textarea id="adMd" class="md" oninput="adMdInput(this)" placeholder="# 标题\\n\\n正文支持 Markdown：**加粗**、[链接](https://...)、![图片](https://...)"></textarea></div>' +
        '<div class="sec-title">官方标签 / Tags（按当前板块显示，可检索）</div>' +
        '<div class="chip-box" id="adTagBox">' + adTagChips() + '</div>' +
        (adMainV === 'events' ? '<div style="font-size:11px;color:var(--ink-4);margin-top:6px">「大额算力补贴」仅限 ≥ $20（约 ¥144）的算力额度，需在描述/额度里写明。</div>' : '') +
        '<div class="sec-title">官方推荐语 / Summary</div>' +
        '<div class="field"><textarea id="adSummary" style="min-height:52px" placeholder="官方推荐理由（可选），显示在详情页"></textarea></div>' +
        '<div class="auth-err" id="adErr"></div>' +
        '<button class="add-submit" onclick="doAdd()">直接发布（官方）</button>' +
      '</div>';
    document.getElementById('adImgFile').addEventListener('change', function() {
      if (this.files && this.files[0]) adUploadImage(this.files[0]);
      this.value = '';
    });
    buildAddExtra();
    adOfferDraft();
  }

  function buildAddExtra() {
    const box = document.getElementById('adExtra');
    if (!box) return;
    let html = '';
    if (adMainV === 'events') {
      html += '<div class="sec-title">时间信息 / Timeline</div>' +
        '<div class="row">' +
          '<div class="field"><label>报名开始</label><input id="adRegStart" type="datetime-local"></div>' +
          '<div class="field"><label>报名截止</label><input id="adRegEnd" type="datetime-local"></div>' +
        '</div>' +
        '<div class="row">' +
          '<div class="field"><label>比赛开始</label><input id="adEventStart" type="datetime-local"></div>' +
          '<div class="field"><label>比赛结束</label><input id="adEventEnd" type="datetime-local"></div>' +
        '</div>' +
        '<button class="add-period" onclick="adPeriods.push({name:&#39;&#39;,start:&#39;&#39;,end:&#39;&#39;});buildAddExtra()">+ 添加自定义时间段（线下赛 / 半决赛 / 决赛等）</button>' +
        '<div id="adPeriodList">' + adPeriodRows() + '</div>' +
        '<div class="sec-title">赛事详情 / Details</div>' +
        '<div class="row">' +
          '<div class="field"><label>主要主办方</label><input id="adOrganizer" placeholder="如 阿里云、MIT"></div>' +
          '<div class="field"><label>奖金规模</label><input id="adPrizePool" placeholder="如 ¥100 万"></div>' +
        '</div>' +
        '<div class="field"><label>奖金细则</label><textarea id="adPrizeDetail" style="min-height:60px" placeholder="各名次奖金分配、实物奖、就业机会等"></textarea></div>' +
        '<div class="field"><label>参赛要求</label><textarea id="adEligibility" style="min-height:52px" placeholder="学历 / 年龄 / 团队人数 / 地区限制等"></textarea></div>' +
        '<div class="field"><label>自定义标签（不参与检索，最多 5 个，逗号分隔）</label><input id="adCustomTags" placeholder="如：具身智能，自动驾驶"></div>';
    }
    if (adMainV === 'api') {
      html += '<div class="sec-title">API 信息 / API</div>' +
        '<div class="field"><label class="check-row"><input type="checkbox" id="adIsLlm" checked> 这是大模型（LLM）API</label></div>';
      if (adSubV === 'short') {
        html += '<div class="field"><label>活动持续时间 *</label><input id="adDuration" placeholder="如 8月1日 - 8月31日"></div>' +
        '<div class="row">' +
          '<div class="field"><label>赠送 Token 数 *</label><input id="adToken" placeholder="如 2000 万"></div>' +
          '<div class="field"><label>模型 *</label><input id="adModel" placeholder="如 GLM-4 / GPT-4o"></div>' +
        '</div>' +
        '<div class="row">' +
          '<div class="field"><label>并发数 *</label><input id="adConc" type="number" min="1" placeholder="如 2"></div>' +
          '<div class="field"><label>每分钟请求限制 RPM *</label><input id="adRpm" type="number" min="1" placeholder="如 60"></div>' +
        '</div>';
      } else {
        html += '<div class="field"><label>福利说明 *（不是直接送 Token 时注明福利形式）</label><textarea id="adBenefitNote" style="min-height:60px" placeholder="如 每月 100 万免费 Token / $5 月度额度 / 开源模型免费推理"></textarea></div>';
      }
    }
    box.innerHTML = html;
  }
  function adPeriodRows() {
    return adPeriods.map((p,i) =>
      '<div class="period-row">' +
        '<input placeholder="阶段名（如 决赛）" value="'+escapeHtml(p.name)+'" onchange="adPeriods['+i+'].name=this.value">' +
        '<input type="datetime-local" value="'+escapeHtml(p.start)+'" onchange="adPeriods['+i+'].start=this.value">' +
        '<input type="datetime-local" value="'+escapeHtml(p.end)+'" onchange="adPeriods['+i+'].end=this.value">' +
        '<button onclick="adPeriods.splice('+i+',1);buildAddExtra()">×</button>' +
      '</div>'
    ).join('');
  }
  function adTagChips() {
    return (TAG_POOLS[adMainV] || []).map(t =>
      '<span class="chip' + (adTags.includes(t) ? ' on' : '') + '" data-t="'+t+'" onclick="adToggleTag(this)">'+t+'</span>'
    ).join('');
  }
  function adRefreshTags() {
    const box = document.getElementById('adTagBox');
    if (box) box.innerHTML = adTagChips();
  }
  function onAddMain() {
    adMainV = document.getElementById('adMain').value;
    adSubV = TAX[adMainV][0][0];
    adTags = [];
    document.getElementById('adSub').innerHTML = subOpts(adMainV, adSubV);
    adRefreshTags();
    buildAddExtra();
  }
  function onAddSub() {
    adSubV = document.getElementById('adSub').value;
    buildAddExtra();
  }
  function adToggleTag(el) {
    const t = el.dataset.t;
    if (adTags.includes(t)) { adTags = adTags.filter(x => x!==t); el.classList.remove('on'); }
    else { adTags.push(t); el.classList.add('on'); }
  }
  function adVal(id) { const el = document.getElementById(id); return el ? el.value.trim() : ''; }

  // ===== 长文编辑：自适应高度 + 字数 + 全屏 + 草稿 =====
  const AD_DRAFT_KEY = 'rhino_admin_draft';
  let adDraftTimer = null;

  function adMdInput(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight + 2, 900) + 'px';
    const n = el.value.length;
    const c = document.getElementById('adMdCount');
    if (c) c.textContent = n + ' / 50000' + (n > 48000 ? ' ⚠ 接近上限' : '');
    adSaveDraft();
  }
  function adFullscreen() {
    const md = document.getElementById('adMd');
    if (!md) return;
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (md.requestFullscreen) md.requestFullscreen();
  }
  function adCollectDraft() {
    const fields = {};
    document.querySelectorAll('.add-form input[id], .add-form select[id], .add-form textarea[id]').forEach(function(el) { fields[el.id] = el.value; });
    return { t: Date.now(), main: adMainV, sub: adSubV, tags: adTags, periods: adPeriods, fields: fields };
  }
  function adSaveDraft() {
    clearTimeout(adDraftTimer);
    adDraftTimer = setTimeout(function() {
      try {
        const d = adCollectDraft();
        const has = Object.values(d.fields).some(function(v) { return v; }) || d.tags.length || d.periods.length;
        if (has) localStorage.setItem(AD_DRAFT_KEY, JSON.stringify(d));
      } catch (e) {}
    }, 800);
  }
  function adClearDraft() { try { localStorage.removeItem(AD_DRAFT_KEY); } catch (e) {} }
  function adHasContent() {
    const f = document.querySelector('.add-form');
    if (!f) return false;
    return Array.prototype.some.call(f.querySelectorAll('input[id], textarea[id], select[id]'), function(el) { return el.value && el.value.trim(); });
  }
  function adOfferDraft() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(AD_DRAFT_KEY) || 'null'); } catch (e) {}
    if (!d || !d.fields) return;
    const has = Object.values(d.fields).some(function(v) { return v; }) || (d.tags && d.tags.length) || (d.periods && d.periods.length);
    if (!has) return;
    const box = document.getElementById('tabBody');
    const form = box && box.querySelector('.add-form');
    if (!form) return;
    const bar = document.createElement('div');
    bar.className = 'draft-bar';
    bar.innerHTML = '📝 检测到未发布的草稿（' + new Date(d.t).toLocaleString('zh-CN') + '）' +
      '<button class="mini-btn" onclick="adRestoreDraft()">恢复草稿</button>' +
      '<button class="mini-btn" onclick="adDiscardDraft(this)">丢弃</button>';
    box.insertBefore(bar, form);
  }
  function adRestoreDraft() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(AD_DRAFT_KEY) || 'null'); } catch (e) {}
    if (!d || !d.fields) return;
    adMainV = d.main || 'events';
    adSubV = d.sub || 'hackathon';
    adTags = d.tags || [];
    adPeriods = d.periods || [];
    renderAddForm();
    const mainSel = document.getElementById('adMain'); if (mainSel) mainSel.value = adMainV;
    const subSel = document.getElementById('adSub'); if (subSel) subSel.value = adSubV;
    Object.keys(d.fields).forEach(function(id) {
      const el = document.getElementById(id);
      if (el) {
        el.value = d.fields[id];
        if (id === 'adIsLlm' || el.type === 'checkbox') el.checked = d.fields[id] === 'true' || el.checked;
      }
    });
    const pl = document.getElementById('adPeriodList'); if (pl) pl.innerHTML = adPeriodRows();
    adRefreshTags();
    (d.tags || []).forEach(function(t) {
      const chip = document.querySelector('#adTagBox .chip[data-t="' + t + '"]');
      if (chip) chip.classList.add('on');
    });
    const md = document.getElementById('adMd'); if (md) adMdInput(md);
    toast('草稿已恢复');
  }
  function adDiscardDraft(btn) { adClearDraft(); const bar = btn.parentNode; if (bar) bar.remove(); }
  window.addEventListener('beforeunload', function(e) {
    if (adHasContent()) { e.preventDefault(); e.returnValue = ''; }
  });

  async function doAdd() {
    const err = document.getElementById('adErr');
    err.textContent = '';
    const platform = adVal('adPlatform');
    const title = adVal('adTitle');
    const desc = adVal('adDesc');
    const url = adVal('adUrl');
    if (!platform || !title || !desc) { err.textContent = '平台、标题、简介必填'; return; }
    if (!url || !/^https?:\\/\\//.test(url)) { err.textContent = '必须填写官方来源链接（http/https）'; return; }
    const body = {
      platform, title,
      main_cat: adMainV, sub_cat: adSubV,
      source_url: url, description: desc,
      benefit_amount: adVal('adAmount'),
      end_date: adVal('adEnd') || null,
      content_md: adVal('adMd'),
      tags: adTags,
      ai_summary: adVal('adSummary'),
      is_llm_api: !!(document.getElementById('adIsLlm') && document.getElementById('adIsLlm').checked),
      benefit_type: adMainV === 'api' ? (adSubV === 'short' ? 'token' : 'credit') : 'free_tier',
      extra_data: {}
    };
    if (adMainV === 'events') {
      const ct = adVal('adCustomTags').split(/[,，]/).map(s=>s.trim()).filter(Boolean).slice(0,5);
      body.extra_data = {
        reg_start: adVal('adRegStart'), reg_end: adVal('adRegEnd'),
        event_start: adVal('adEventStart'), event_end: adVal('adEventEnd'),
        custom_periods: adPeriods.filter(p=>p.name||p.start||p.end),
        organizer: adVal('adOrganizer'), prize_pool: adVal('adPrizePool'),
        prize_detail: adVal('adPrizeDetail'), eligibility: adVal('adEligibility'),
        custom_tags: ct
      };
    }
    if (adMainV === 'api' && adSubV === 'short') {
      body.extra_data = {
        duration_note: adVal('adDuration'), token_amount: adVal('adToken'),
        model: adVal('adModel'), concurrency: adVal('adConc'), rpm: adVal('adRpm')
      };
      if (!body.extra_data.token_amount || !body.extra_data.model || !body.extra_data.concurrency || !body.extra_data.rpm) {
        err.textContent = '短期活动必须填写 Token 数、模型、并发数、RPM'; return;
      }
    }
    if (adMainV === 'api' && adSubV === 'long') {
      body.extra_data = { benefit_note: adVal('adBenefitNote') };
      if (!body.extra_data.benefit_note) { err.textContent = '请填写福利说明'; return; }
    }
    Object.assign(body.extra_data, {
      eligible_regions: adVal('adRegions'), claim_steps: adVal('adClaimSteps'),
      usage_note: adVal('adUsage'), sponsor: adVal('adSponsor')
    });
    try {
      const r = await fetch('/api/admin/add', { method:'POST', headers:authH(), body:JSON.stringify(body) }).then(r=>r.json());
      if (r.success) {
        adClearDraft();
        toast(r.message);
        document.getElementById('tabBody').innerHTML =
          '<div class="empty"><h3>已发布 <em style="color:var(--moss)">✓</em></h3>' +
          '<p>《'+escapeHtml(title)+'》已作为官方内容发布</p>' +
          '<p style="margin-top:16px;display:flex;gap:8px;justify-content:center">' +
            '<a class="review-btn approve" href="/content/'+r.id+'" target="_blank">查看文章 ↗</a>' +
            '<button class="review-btn" onclick="switchTab(&#39;content&#39;)">内容管理</button>' +
            '<button class="review-btn" onclick="renderAddForm()">继续发布</button>' +
          '</p></div>';
      } else { err.textContent = r.error||'发布失败'; }
    } catch(e) { err.textContent = '网络错误'; }
  }

  // ===== 发布图片（Canvas 压缩至 1MB 内 → R2）=====
  function adPickImage() { document.getElementById('adImgFile').click(); }
  async function adCompress(file) {
    const MAX = 1024 * 1024;
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = URL.createObjectURL(file);
    });
    let w = img.naturalWidth, h = img.naturalHeight, q = 0.85;
    let blob;
    for (;;) {
      const c = document.createElement('canvas');
      const scale = Math.min(1, 2000 / Math.max(w, h));
      c.width = Math.round(w * scale); c.height = Math.round(h * scale);
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, c.width, c.height);
      blob = await new Promise(r => c.toBlob(b => r(b), 'image/webp', q));
      if (blob.size <= MAX || (q <= 0.5 && scale <= 0.3)) break;
      if (q > 0.5) q -= 0.15; else { w = Math.round(w * 0.7); h = Math.round(h * 0.7); }
    }
    return blob;
  }
  async function adUploadImage(file) {
    toast('压缩上传中…');
    try {
      const blob = await adCompress(file);
      if (blob.size > 1024 * 1024) { toast('压缩后仍超过 1MB，请换更小的图片'); return; }
      const r = await fetch('/api/upload', {
        method:'POST',
        headers:{ 'Authorization':'Bearer '+token, 'Content-Type': blob.type || 'image/webp' },
        body: blob
      }).then(r=>r.json());
      if (!r.success) { toast(r.error || '上传失败'); return; }
      const md = document.getElementById('adMd');
      if (md) {
        const s = md.selectionStart, e = md.selectionEnd;
        const text = '\\n![图片](' + r.url + ')\\n';
        md.value = md.value.slice(0, s) + text + md.value.slice(e);
        md.selectionStart = md.selectionEnd = s + text.length;
        md.focus();
        adMdInput(md);
      }
      toast('图片已插入');
    } catch(e) { toast('上传失败'); }
  }

  // ===== 管理员管理（仅超级管理员）=====
  async function loadAdmins() {
    const body = document.getElementById('tabBody');
    if (!body) return;
    if (myLevel !== 2) { body.innerHTML = '<div class="empty"><h3>无权限</h3><p>仅超级管理员可管理管理员</p></div>'; return; }
    body.innerHTML = '<div class="empty"><h3>载入中</h3></div>';
    try {
      const r = await fetch('/api/admin/admins', { headers:authH() }).then(r=>r.json());
      if (!r.success) { body.innerHTML = '<div class="empty"><h3>加载失败</h3><p>'+escapeHtml(r.error||'')+'</p></div>'; return; }
      const rows = r.data.map(a =>
        '<div class="admin-row">' +
          '<div class="admin-meta">' +
            '<span class="admin-name">@'+escapeHtml(a.username)+'</span> ' +
            '<span class="admin-lvl l'+a.admin_level+'">'+(a.admin_level===2?'超级管理员':'管理员')+'</span>' +
            '<div class="admin-email">'+escapeHtml(a.email)+' · 注册于 '+new Date(a.created_at).toLocaleDateString('zh-CN')+'</div>' +
          '</div>' +
          (a.admin_level === 1
            ? '<button class="demote-btn" onclick="doDemote('+a.id+')">移除</button>'
            : '') +
        '</div>'
      ).join('');
      body.innerHTML =
        '<div class="promote-box">' +
          '<div class="row">' +
            '<input id="promoteId" placeholder="输入用户名或邮箱，添加为管理员">' +
            '<button onclick="doPromote()">设为管理员</button>' +
          '</div>' +
          '<div class="auth-err" id="pmErr" style="margin:8px 0 0"></div>' +
        '</div>' +
        '<div style="background:var(--surface);border:1px solid var(--rule-soft)">' + rows + '</div>';
    } catch(e) { body.innerHTML = '<div class="empty"><h3>加载失败</h3></div>'; }
  }

  async function doPromote() {
    const identifier = document.getElementById('promoteId').value.trim();
    const err = document.getElementById('pmErr');
    if (!identifier) { err.textContent = '请输入用户名或邮箱'; return; }
    err.textContent = '';
    try {
      const r = await fetch('/api/admin/promote', {
        method:'POST', headers:authH(), body:JSON.stringify({ identifier })
      }).then(r=>r.json());
      if (r.success) { toast(r.message); loadAdmins(); }
      else err.textContent = r.error||'操作失败';
    } catch(e) { err.textContent = '网络错误'; }
  }

  async function doDemote(id) {
    try {
      const r = await fetch('/api/admin/demote', {
        method:'POST', headers:authH(), body:JSON.stringify({ user_id:id })
      }).then(r=>r.json());
      if (r.success) { toast(r.message); loadAdmins(); }
      else toast(r.error||'操作失败');
    } catch(e) { toast('网络错误'); }
  }

  // ===== 操作日志 =====
  async function loadLogs() {
    const body = document.getElementById('tabBody');
    if (!body) return;
    body.innerHTML = '<div class="empty"><h3>载入中</h3></div>';
    try {
      const r = await fetch('/api/admin/logs', { headers:authH() }).then(r=>r.json());
      if (!r.success || r.data.length === 0) {
        body.innerHTML = '<div class="empty"><h3>暂无日志</h3><p>审核和发布操作会记录在这里</p></div>';
        return;
      }
      const labelMap = { approve:'录用', reject:'忽略', publish:'发布', promote:'任命', demote:'移除' };
      body.innerHTML = '<div style="background:var(--surface);border:1px solid var(--rule-soft)">' +
        r.data.map(l => {
          const label = labelMap[l.action] || l.action;
          return '<div class="log-item">' +
            '<span class="log-action '+l.action+'">'+label+'</span>' +
            '<span class="log-title">'+escapeHtml(l.target_title || '—')+'</span>' +
            '<div class="log-meta">@'+escapeHtml(l.admin_name||'—')+' · '+(l.target_id?'#'+l.target_id:'—')+' · '+new Date(l.created_at).toLocaleString('zh-CN')+'</div>' +
          '</div>';
        }).join('') + '</div>';
    } catch(e) { body.innerHTML = '<div class="empty"><h3>加载失败</h3></div>'; }
  }

  function escapeHtml(s) {
    return String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  init();
</script>
</body>
</html>`;
}
