// Public account, notifications, and the existing community key exchange.
export const sessionScript = `
  const API = location.origin;
  const siteText = (zh, en) => document.documentElement.lang === 'en' ? en : zh;
  // ===== 按压反馈：异步操作期间按钮变成"处理中"，防连点也防"点了没反应" =====
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) {
      btn.setAttribute('aria-busy', 'true');
      btn.dataset.label = btn.textContent;
      btn.textContent = label || siteText('处理中…', 'Working…');
    } else {
      btn.removeAttribute('aria-busy');
      if (btn.dataset.label) btn.textContent = btn.dataset.label;
    }
  }
  let keyPoolTab = 'pool';
  // ===== 登录态 =====
  let currentUser = null;
  function getToken() { return localStorage.getItem('apifree_token'); }
  function authHeaders() {
    const t = getToken();
    return t ? { 'Authorization': 'Bearer ' + t, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
  }
  async function checkLogin() {
    /* 页面门禁靠 HttpOnly cookie，localStorage 里没 token 也可能已经登录，
       所以这里无条件问一次 /api/auth/me（同源请求会带上 cookie，authHeaders 为空也没关系） */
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
    const lang = document.documentElement.lang === 'en' ? '?lang=en' : '';
    if (currentUser) {
      btn.textContent = currentUser.username; btn.href = '/account' + lang;
      nb.hidden = false; loadNotifBadge();
    } else {
      btn.textContent = siteText('登录', 'Sign in'); btn.href = authUrl('login');
      nb.hidden = true; document.getElementById('notifDot').style.display = 'none';
    }
  }

  // ===== 站内通知 =====
  async function loadNotifBadge() {
    if (!getToken() && !currentUser) return;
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
  /* 通知是独立页面 /notifications：顶栏那个按钮现在本身就是真链接，这里只留一个跳转兜底 */
  function openNotifications() {
    location.href = '/notifications' + (document.documentElement.lang === 'en' ? '?lang=en' : '');
  }
  // ===== 弹窗 =====
  function openModal(html) {
    document.getElementById('modalBody').innerHTML = html;
    const dialog = document.getElementById('modalMask');
    if (!dialog.open) dialog.showModal();
  }
  function closeModal() { document.getElementById('modalMask').close(); }


  /* 登录走独立页面 /login（ASCII + 抖色主视觉），不在弹窗里塞表单 */
  function authNext() {
    const u = new URL(location.href);
    u.searchParams.delete('signin');
    return u.pathname + u.search;
  }
  function authUrl(mode) {
    const lang = document.documentElement.lang === 'en' ? '&lang=en' : '';
    return '/login?next=' + encodeURIComponent(authNext()) + (mode === 'register' ? '&mode=register' : '') + lang;
  }
  function openAuth() { location.href = authUrl('login'); }
  function openRegister() { location.href = authUrl('register'); }
  /* 个人中心是独立页面 /account（签到、退出都在那一页里做） */
  function openProfile() {
    location.href = '/account' + (document.documentElement.lang === 'en' ? '?lang=en' : '');
  }
  // ===== 导航渲染 =====
  // ===== Token 交换（内嵌 Key 互享池）=====
  function renderExchange() {
    if (!document.getElementById('list')) return;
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
        '<button class="modal-btn" style="padding:7px 16px;width:auto" data-track="exchange">+ 分享我的 Key（内测未开放）</button>' +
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
        '<button class="modal-btn" style="background:var(--ink-3);flex:1" onclick="doKeyTest(this)">测试</button>' +
        '<button class="modal-btn" style="flex:1" onclick="doKeySubmit(this)">提交</button>' +
      '</div>');
  }
  async function doKeyTest(btn) {
    if (btn && btn.getAttribute('aria-busy') === 'true') return;
    const provider = document.getElementById('ksProv').value;
    const base_url = document.getElementById('ksUrl').value.trim();
    const api_key = document.getElementById('ksKey').value.trim();
    const model = document.getElementById('ksModel').value.trim();
    const err = document.getElementById('ksErr');
    err.style.color = 'var(--ink-3)'; err.textContent = '测试中…';
    busy(btn, true, '测试中…');
    try {
      const r = await fetch(API + '/api/keys/test', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ provider, base_url, api_key, model })
      }).then(r=>r.json());
      if (r.pass) { err.style.color = 'var(--moss)'; err.textContent = '✓ ' + r.message; }
      else { err.style.color = 'var(--accent)'; err.textContent = '✗ ' + r.message; }
    } catch(e) { err.style.color = 'var(--accent)'; err.textContent = '网络错误'; }
    finally { busy(btn, false); }
  }
  async function doKeySubmit(btn) {
    if (btn && btn.getAttribute('aria-busy') === 'true') return;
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
    busy(btn, true, '提交中…');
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
    finally { busy(btn, false); }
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

  function syncSession() {
    updateAuthUI();
    renderExchange();
    window.dispatchEvent(new Event('rhinoloot:session'));
  }

  checkLogin().then(() => {
    renderExchange();
    window.dispatchEvent(new Event('rhinoloot:session'));
    if (!currentUser && new URLSearchParams(location.search).get('signin') === '1') openAuth();
  });
`;
