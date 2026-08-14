// ===== 管理后台页面 =====
// 官方审核投稿：录用（归入长期/短期）或忽略

export function getAdminPage(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>APIFREE · 管理后台</title>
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
  body {
    font-family:'IBM Plex Sans',sans-serif;
    background:var(--paper); color:var(--ink);
    line-height:1.55; min-height:100vh;
    -webkit-font-smoothing:antialiased;
  }
  header {
    background:var(--surface); border-bottom:1px solid var(--rule);
    padding:18px 40px; display:flex; align-items:center; justify-content:space-between;
  }
  .title {
    font-family:'Instrument Serif',serif; font-size:26px; font-weight:400;
  }
  .title em { font-style:italic; color:var(--accent); }
  .header-r { font-family:'IBM Plex Mono',monospace; font-size:11px; color:var(--ink-3); }
  .header-r a { color:var(--accent); text-decoration:none; margin-left:12px; }

  .auth-box {
    max-width:420px; margin:60px auto; background:var(--surface);
    border:1px solid var(--rule); padding:36px 32px; text-align:center;
  }
  .auth-box h2 {
    font-family:'Instrument Serif',serif; font-size:28px; font-weight:400; margin-bottom:6px;
  }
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
  .seg { display:flex; border:1px solid var(--rule); }
  .seg button {
    font-family:'IBM Plex Sans',sans-serif; font-size:11px; padding:6px 12px;
    background:var(--surface); color:var(--ink-3); border:none; border-right:1px solid var(--rule); cursor:pointer;
  }
  .seg button:last-child { border-right:none; }
  .seg button.on { background:var(--ink); color:var(--paper); }
  .review-btn {
    font-family:'IBM Plex Sans',sans-serif; font-size:12px; font-weight:500;
    padding:7px 16px; cursor:pointer; border:1px solid var(--rule); background:var(--surface); color:var(--ink);
  }
  .review-btn.approve { background:var(--moss); color:var(--surface); border-color:var(--moss); }
  .review-btn.reject { background:transparent; color:var(--ink-3); }
  .review-btn:disabled { opacity:.4; }
  .cat-select {
    font-family:'IBM Plex Sans',sans-serif; font-size:12px;
    padding:6px 10px; border:1px solid var(--rule); background:var(--surface); color:var(--ink); outline:none;
  }
  .toast {
    position:fixed; bottom:32px; left:50%; transform:translateX(-50%) translateY(16px);
    background:var(--ink); color:var(--paper); padding:10px 22px; font-size:13px;
    opacity:0; transition:all .3s; z-index:999; pointer-events:none;
  }
  .toast.show { opacity:1; transform:translateX(-50%) translateY(0); }
</style>
</head>
<body>

<header>
  <div class="title">API<em>FREE</em> · 管理后台</div>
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
  let reviewDuration = {}; // activityId -> 'long'|'short'
  let reviewCat = {};      // activityId -> category

  function authH() { return { 'Authorization':'Bearer '+token, 'Content-Type':'application/json' }; }

  async function init() {
    if (!token) { showLogin(); return; }
    try {
      const me = await fetch('/api/auth/me', { headers:authH() }).then(r=>r.json());
      if (!me.success) { localStorage.removeItem('apifree_token'); token=null; showLogin(); return; }
      if (!me.user.is_admin) { document.getElementById('content').innerHTML = '<div class="empty"><h3>无权限</h3><p>仅管理员可访问</p></div>'; return; }
      document.getElementById('adminName').textContent = '@' + me.user.username;
      await loadPending();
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
    localStorage.removeItem('apifree_token'); token=null; showLogin();
  }

  async function loadPending() {
    try {
      const r = await fetch('/api/admin/pending', { headers:authH() }).then(r=>r.json());
      if (!r.success) { document.getElementById('content').innerHTML = '<div class="empty"><h3>加载失败</h3></div>'; return; }
      if (r.data.length === 0) {
        document.getElementById('content').innerHTML = '<div class="empty"><h3>暂无待审核</h3><p>所有投稿已处理完毕</p></div>';
        return;
      }
      const cats = [['llm','大模型'],['image','图片'],['video','视频'],['voice','语音'],['infra','基础设施'],['database','数据库'],['auth','认证'],['sms','短信'],['search','搜索'],['map','地图'],['other','其他']];
      const catOpts = cats.map(c => '<option value="'+c[0]+'">'+c[1]+'</option>').join('');
      document.getElementById('content').innerHTML = r.data.map((a,i) =>
        '<div class="card" data-id="'+a.id+'">' +
          '<div class="card-top">' +
            '<span class="badge cat">№'+String(i+1).padStart(3,'0')+'</span>' +
            '<span class="badge">'+escapeHtml(a.platform)+'</span>' +
            '<span class="badge cat">'+escapeHtml(a.category)+'</span>' +
            (a.submitter_name ? '<span class="badge user">投稿 @'+escapeHtml(a.submitter_name)+'</span>' : '<span class="badge">采集</span>') +
          '</div>' +
          '<h3>'+escapeHtml(a.title)+'</h3>' +
          '<p>'+escapeHtml(a.description||'—')+'</p>' +
          '<div class="meta">' +
            (a.source_url ? '<a href="'+escapeHtml(a.source_url)+'" target="_blank">来源 ↗</a> · ' : '') +
            '福利：'+escapeHtml(a.benefit_amount||'—')+' · ' +
            '提交于 '+new Date(a.created_at).toLocaleString('zh-CN')+
          '</div>' +
          '<div class="actions">' +
            '<div class="seg">' +
              '<button class="on" onclick="pickDur('+a.id+',\\'long\\',this)">长期福利</button>' +
              '<button onclick="pickDur('+a.id+',\\'short\\',this)">短期快讯</button>' +
            '</div>' +
            '<select class="cat-select" onchange="pickCat('+a.id+',this.value)">' + catOpts + '</select>' +
            '<button class="review-btn approve" onclick="doReview('+a.id+',\\'approve\\')">录用</button>' +
            '<button class="review-btn reject" onclick="doReview('+a.id+',\\'reject\\')">忽略</button>' +
          '</div>' +
        '</div>'
      ).join('');
      r.data.forEach(a => { reviewDuration[a.id] = 'long'; reviewCat[a.id] = a.category; });
    } catch(e) {
      document.getElementById('content').innerHTML = '<div class="empty"><h3>加载失败</h3></div>';
    }
  }

  function pickDur(id, dur, btn) {
    reviewDuration[id] = dur;
    const seg = btn.parentElement;
    seg.querySelectorAll('button').forEach(b => b.classList.remove('on'));
    btn.classList.add('on');
  }
  function pickCat(id, cat) { reviewCat[id] = cat; }

  async function doReview(id, action) {
    const body = { activity_id:id, action };
    if (action === 'approve') {
      body.duration = reviewDuration[id] || 'long';
      body.category = reviewCat[id] || 'other';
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
