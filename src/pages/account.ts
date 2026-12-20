// ===== 个人中心 / 站内通知（独立页面）=====
// 这两块原来是顶栏按钮弹出来的小窗：内容一多就挤在 580px 的对话框里，
// 而且它们靠 JS 绑定点击，脚本没接管时点了没反应。现在各自是一张独立页面：
// 未登录时显示门禁卡（真链接去登录），登录后由页面脚本把内容画出来。

import { getLocale, wording } from '../catalog';
import { escapeHtml as esc, renderSitePage, siteHref } from './site';

/* 页面级样式：只管排版，材质一律走 theme.ts 里那套玻璃（.acct-card / .notif-item / .rv-item 已加进玻璃名单） */
const styles = `<style>@layer theme, base, site, utilities; @layer site { @scope (.acct-reading) {
  :scope { max-width:880px; padding-bottom:var(--space-7); }
  .acct-card,.notif-item,.rv-item { padding:var(--space-5); border-radius:var(--radius-panel); }
  .acct-card { margin-bottom:var(--space-4); }
  .acct-card h2 { font-size:17px; }
  .acct-card > h2 + p { margin-top:var(--space-1); font-size:13px; color:var(--ink-3); }

  /* 身份卡：头像 + 名字 + 邮箱，退出按钮靠右 */
  .acct-id { display:flex; align-items:center; gap:var(--space-4); flex-wrap:wrap; }
  .acct-avatar { width:56px; height:56px; flex:none; border-radius:var(--radius-pill); display:grid; place-items:center;
    font:650 22px/1 var(--font); text-transform:uppercase; color:#fff; background:var(--glass-accent); box-shadow:var(--glass-accent-sh); }
  .acct-id-main { flex:1; min-width:200px; }
  .acct-id-main h2 { display:flex; align-items:center; gap:var(--space-2); flex-wrap:wrap; font-size:22px; }
  .acct-id-main p { margin-top:var(--space-1); color:var(--ink-3); font:500 12px/1.5 var(--mono); overflow-wrap:anywhere; }

  /* 积分：大号数字压过整张卡，签到按钮和它对齐底边 */
  .acct-credits { display:flex; align-items:flex-end; justify-content:space-between; gap:var(--space-4); flex-wrap:wrap; margin-block:var(--space-4); }
  .acct-credits-num { font:700 clamp(40px,6vw,64px)/1 var(--mono); font-variant-numeric:tabular-nums; letter-spacing:-.03em; color:var(--moss); }
  .acct-rules { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:var(--space-2) var(--space-4);
    margin-top:var(--space-4); padding-top:var(--space-4); border-top:1px solid var(--rule-soft); font-size:13px; color:var(--ink-2); }
  .acct-rules b { color:var(--ink); font-weight:650; }
  .acct-rules li { display:flex; align-items:center; gap:var(--space-2); flex-wrap:wrap; }
  /* 还没开放的功能：数值照写，但挂一块「内测未开放」的牌子，免得让人以为现在就能分享 Key */
  .acct-beta { font-style:normal; font-size:11px; font-weight:650; line-height:1.5; padding:2px 7px; border-radius:5px; color:var(--ink-3); background:var(--rule-soft); }
  .acct-links { display:flex; flex-wrap:wrap; gap:var(--space-2); margin-top:var(--space-5); }
  .acct-note { margin-top:var(--space-3); font-size:12px; color:var(--ink-4); }

  /* 通知：工具条 + 列表 */
  .notif-bar { display:flex; align-items:center; justify-content:space-between; gap:var(--space-3); flex-wrap:wrap; margin-bottom:var(--space-4); }
  .notif-bar p { font-size:13px; color:var(--ink-3); }
  .notif-section { margin-bottom:var(--space-6); }
  .notif-section h2 { font-size:20px; margin-bottom:var(--space-3); }
  .notif-list { display:grid; gap:var(--space-3); }
  .notif-item h3 { display:flex; align-items:center; gap:var(--space-2); flex-wrap:wrap; font-size:15px; }
  .notif-item p { margin-top:var(--space-1); font-size:13px; color:var(--ink-2); }
  .notif-item time { display:block; margin-top:var(--space-2); color:var(--ink-4); }
  .notif-item a { display:inline-block; margin-top:var(--space-2); font-size:13px; }
  .notif-item[data-read] { opacity:.62; }

  /* 审核信箱：每条投稿一张卡，驳回原因就地展开 */
  .rv-item + .rv-item { margin-top:var(--space-3); }
  .rv-item h3 { font-size:15px; overflow-wrap:anywhere; }
  .rv-meta { margin-block:var(--space-1) var(--space-3); font-size:12px; color:var(--ink-3); }
  .rv-actions { display:flex; flex-wrap:wrap; gap:var(--space-2); }
  .rv-reason { margin-top:var(--space-3); }
  .rv-empty { font-size:13px; color:var(--ink-3); }
  @media(max-width:560px) { .acct-card,.notif-item,.rv-item { padding:var(--space-4); } }
}}</style>`;

/* 两个页面共用的客户端外壳：登录门禁 + 读账号 */
const shared = String.raw`
  const acctRoot = () => document.getElementById('acct') || document.getElementById('notif');
  const acctText = (zh, en) => document.documentElement.lang === 'en' ? en : zh;
  const acctLoginHref = '/login?next=' + encodeURIComponent(location.pathname + location.search);
  function acctGate(root, what) {
    root.innerHTML = '<div class="empty"><h3>' + acctText('需要登录', 'Sign in required') + '</h3><p>' + what + '</p>' +
      '<a class="btn btn-primary" href="' + acctLoginHref + '">' + acctText('立即登录', 'Sign in') + '</a></div>';
  }
  async function acctMe() {
    /* 登录态现在是 HttpOnly cookie：localStorage 里没 token 也可能已经登录，
       所以无条件问一次 /api/auth/me，别再用 token 是否存在提前短路由。 */
    try {
      const r = await fetch('/api/auth/me', { headers: authHeaders() }).then(r => r.json());
      if (r.success) return r.user;
      if (localStorage.getItem('apifree_token')) localStorage.removeItem('apifree_token');
      return null;
    } catch (e) { return undefined; }
  }
  function acctRole(u) {
    if (u.admin_level === 2) return acctText('超级管理员', 'Owner');
    if (u.admin_level === 1 || u.is_admin) return acctText('管理员', 'Admin');
    return acctText('普通用户', 'Member');
  }
  const acctToday = () => new Date().toISOString().slice(0, 10);
`;

const accountScript = String.raw`
  (function accountPage() {
    ${shared}
    const root = document.getElementById('acct');
    if (!root) return;

    function render(user) {
      const initial = (user.username || '?').slice(0, 1);
      const checkedIn = user.last_checkin === acctToday();
      const admin = user.is_admin ? '<a class="btn" href="/admin" target="_blank" rel="noopener">' + acctText('进入管理后台', 'Open admin console') + '</a>' : '';
      root.innerHTML =
        '<section class="acct-card acct-id">' +
          '<div class="acct-avatar" aria-hidden="true">' + escapeHtml(initial) + '</div>' +
          '<div class="acct-id-main"><h2>@' + escapeHtml(user.username) + '<span class="badge">' + acctRole(user) + '</span></h2>' +
            '<p>' + escapeHtml(user.email) + '</p></div>' +
          '<button class="btn" type="button" data-act="logout">' + acctText('退出登录', 'Sign out') + '</button>' +
        '</section>' +
        '<section class="acct-card"><h2>' + acctText('我的积分', 'My credits') + '</h2>' +
          '<div class="acct-credits"><strong class="acct-credits-num">' + (user.credits ?? 0) + '</strong>' +
            (checkedIn
              ? '<button class="btn" type="button" disabled>' + acctText('今日已签到 ✓', 'Checked in today ✓') + '</button>'
              : '<button class="btn btn-primary" type="button" data-act="checkin">' + acctText('每日签到 +10', 'Daily check-in +10') + '</button>') +
          '</div>' +
          '<ul class="acct-rules">' +
            '<li><b>' + acctText('注册', 'Sign up') + '</b><span>+100</span></li>' +
            '<li><b>' + acctText('签到', 'Check in') + '</b><span>+10 / ' + acctText('天', 'day') + '</span></li>' +
            '<li><b>' + acctText('投稿录用', 'Approved listing') + '</b><span>+50</span></li>' +
            '<li><b>' + acctText('分享有效 Key', 'Share a working key') + '</b><span>+20</span><em class="acct-beta">' + acctText('内测未开放', 'Closed beta') + '</em></li>' +
          '</ul>' +
          '<p class="acct-note">' + acctText('积分用途：在「Token 交换」领取社区分享的 Key。', 'Credits are spent in Token exchange to claim keys shared by the community.') + '</p>' +
          '<p class="acct-note">' + acctText('Token 交换与「分享 Key」都还在内测，暂未开放；开放后站内会通知。', 'Token exchange and key sharing are still in closed beta; you will get an inbox notice when they open.') + '</p>' +
        '</section>' +
        '<section class="acct-card"><h2>' + acctText('我的投稿', 'My listings') + '</h2>' +
          '<p>' + acctText('已提交 ', 'Submitted ') + '<b>' + (user.submission_count || 0) + '</b>' + acctText(' 条，录用后站内通知会告诉你。', ' listings. You will get an inbox notice once reviewed.') + '</p>' +
        '</section>' +
        '<nav class="acct-links">' +
          '<a class="btn" href="/notifications">' + acctText('站内通知', 'Inbox') + '</a>' +
          '<a class="btn" href="/submit">' + acctText('去投稿', 'Submit a listing') + '</a>' +
          '<a class="btn" href="/browse">' + acctText('浏览档案', 'Browse the archive') + '</a>' + admin +
        '</nav>';
    }

    root.addEventListener('click', async event => {
      const btn = event.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'logout') {
        // 页面门禁靠 cookie，必须一并清掉；只删 localStorage 刷新后仍然是登录态
        localStorage.removeItem('apifree_token');
        try { await fetch('/api/auth/logout', { method: 'POST' }); } catch (e) {}
        location.href = '/login';
        return;
      }
      if (act !== 'checkin' || btn.getAttribute('aria-busy') === 'true') return;
      busy(btn, true, acctText('签到中…', 'Checking in…'));
      try {
        const r = await fetch('/api/auth/checkin', { method: 'POST', headers: authHeaders() }).then(r => r.json());
        toast(r.ok ? r.message : (r.message || r.error || acctText('签到失败', 'Check-in failed')));
      } catch (e) { toast(acctText('网络错误', 'Network error')); }
      finally { busy(btn, false); }
      const user = await acctMe();
      if (user) render(user);
    });

    (async () => {
      const user = await acctMe();
      if (user === null) return acctGate(root, acctText('个人中心要登录后才能查看。', 'Sign in to view your account.'));
      if (user === undefined) { root.innerHTML = '<p class="loading">' + acctText('网络错误', 'Network error') + '</p>'; return; }
      render(user);
    })();
  })();
`;

const notificationsScript = String.raw`
  (function notificationsPage() {
    ${shared}
    const root = document.getElementById('notif');
    if (!root) return;
    const RV_CAT = { events: '赛事', products: '产品推荐', api: 'API 福利', news: '科技资讯' };
    let pending = {};
    let isAdmin = false;

    const fmt = value => {
      const d = new Date(String(value || '').replace(' ', 'T') + 'Z');
      return isNaN(d.getTime()) ? String(value || '') : d.toLocaleString(document.documentElement.lang === 'en' ? 'en-GB' : 'zh-CN');
    };

    function reviewHtml(list) {
      if (!list.length) return '<p class="rv-empty">' + acctText('暂无待审投稿。', 'Nothing waiting for review.') + '</p>';
      pending = {};
      return list.map(a => {
        pending[a.id] = a;
        const cat = RV_CAT[a.main_cat] || a.main_cat || acctText('未分类', 'Uncategorised');
        let contact = '';
        try { contact = JSON.parse(a.extra_data || '{}').contact || ''; } catch(e) {}
        return '<article class="rv-item" data-rv="' + a.id + '">' +
          '<h3>' + escapeHtml(a.title) + '</h3>' +
          '<p class="rv-meta">@' + escapeHtml(a.submitter_name || acctText('匿名', 'Anonymous')) + ' · ' + escapeHtml(cat) + ' · ' + fmt(a.created_at) + '</p>' +
          (contact ? '<p class="rv-meta">' + acctText('联系方式：', 'Contact: ') + escapeHtml(contact) + '</p>' : '') +
          '<div class="rv-actions">' +
            '<button class="review-btn approve" type="button" data-act="approve" data-id="' + a.id + '">' + acctText('录用', 'Approve') + '</button>' +
            '<button class="review-btn" type="button" data-act="reason" data-id="' + a.id + '">' + acctText('驳回', 'Reject') + '</button>' +
            '<button class="review-btn reject" type="button" data-act="delete" data-id="' + a.id + '">' + acctText('删除', 'Delete') + '</button>' +
          '</div>' +
          '<div class="rv-reason" hidden><div class="field"><textarea data-reason="' + a.id + '" placeholder="' +
            acctText('驳回原因（必填，将通知投稿者）', 'Reason (required, sent to the submitter)') + '"></textarea></div>' +
            '<button class="review-btn reject" type="button" data-act="reject" data-id="' + a.id + '">' + acctText('确认驳回并通知', 'Confirm rejection') + '</button></div>' +
        '</article>';
      }).join('');
    }

    function itemHtml(n) {
      return '<article class="notif-item"' + (n.is_read ? ' data-read' : '') + ' data-notif="' + n.id + '">' +
        '<h3>' + escapeHtml(n.title) + (n.is_read ? '' : '<span class="badge">' + acctText('新', 'New') + '</span>') + '</h3>' +
        (n.body ? '<p>' + escapeHtml(n.body) + '</p>' : '') +
        '<time>' + fmt(n.created_at) + '</time>' +
        (n.link ? '<a class="link" href="' + escapeHtml(n.link) + '" data-act="open" data-id="' + n.id + '">' + acctText('查看', 'View') + ' ↗</a>' : '') +
      '</article>';
    }

    async function load() {
      const user = await acctMe();
      if (user === null) return acctGate(root, acctText('通知要登录后才能查看。', 'Sign in to read your inbox.'));
      if (user === undefined) { root.innerHTML = '<p class="loading">' + acctText('网络错误', 'Network error') + '</p>'; return; }
      isAdmin = !!user.is_admin;
      const [notif, review] = await Promise.all([
        fetch('/api/notifications', { headers: authHeaders() }).then(r => r.json()).catch(() => null),
        isAdmin ? fetch('/api/admin/pending', { headers: authHeaders() }).then(r => r.json()).catch(() => null) : Promise.resolve(null)
      ]);
      const list = notif && notif.success ? notif.data : [];
      const unread = notif && notif.success ? (notif.unread || 0) : 0;
      const reviews = review && review.success ? (review.data || []) : [];
      root.innerHTML =
        '<div class="notif-bar"><p>' + (unread ? acctText('有 ', '') + unread + acctText(' 条未读通知。', ' unread notifications.') : acctText('全部已读。', 'All caught up.')) + '</p>' +
          (unread ? '<button class="btn" type="button" data-act="read-all">' + acctText('全部标记已读', 'Mark all read') + '</button>' : '') + '</div>' +
        (isAdmin ? '<section class="notif-section"><h2>' + acctText('审核信箱', 'Review inbox') + '</h2>' + reviewHtml(reviews) + '</section>' : '') +
        '<section class="notif-section"><h2>' + acctText('系统消息', 'Messages') + '</h2>' +
          (list.length ? '<div class="notif-list">' + list.map(itemHtml).join('') + '</div>'
            : '<p class="rv-empty">' + acctText('还没有通知。', 'No notifications yet.') + '</p>') +
        '</section>';
      if (typeof loadNotifBadge === 'function') loadNotifBadge();
    }

    async function reviewAction(btn, url, body, okText) {
      if (btn.getAttribute('aria-busy') === 'true') return;
      busy(btn, true, acctText('处理中…', 'Working…'));
      try {
        const r = await fetch(url, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body) }).then(r => r.json());
        toast(r.success ? (r.message || okText) : (r.error || acctText('操作失败', 'Failed')));
        if (r.success) await load();
      } catch (e) { toast(acctText('网络错误', 'Network error')); }
      finally { busy(btn, false); }
    }

    root.addEventListener('click', async event => {
      const btn = event.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      const id = Number(btn.dataset.id);
      if (act === 'read-all') {
        await fetch('/api/notifications/read', { method: 'POST', headers: authHeaders(), body: JSON.stringify({}) }).catch(() => {});
        toast(acctText('已全部标记已读', 'Marked all as read'));
        return load();
      }
      if (act === 'open') {
        // 不拦跳转：链接照常打开，只是顺手把这条标成已读
        fetch('/api/notifications/read', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ id }) }).catch(() => {});
        return;
      }
      if (act === 'reason') {
        const box = btn.closest('.rv-item').querySelector('.rv-reason');
        box.hidden = !box.hidden;
        if (!box.hidden) box.querySelector('textarea').focus();
        return;
      }
      if (act === 'approve') {
        const a = pending[id] || {};
        return reviewAction(btn, '/api/admin/review', { activity_id: id, action: 'approve', main_cat: a.main_cat || 'events', sub_cat: a.sub_cat || 'other' }, acctText('已录用', 'Approved'));
      }
      if (act === 'reject') {
        const input = btn.closest('.rv-item').querySelector('textarea');
        const reason = (input.value || '').trim();
        if (!reason) { toast(acctText('驳回必须填写原因', 'A rejection reason is required')); input.focus(); return; }
        return reviewAction(btn, '/api/admin/review', { activity_id: id, action: 'reject', reason }, acctText('已驳回', 'Rejected'));
      }
      if (act === 'delete') {
        const a = pending[id] || {};
        if (!confirm(acctText('确认删除《', 'Delete “') + (a.title || '') + acctText('》？删除后不可恢复，将通知投稿者。', '”? This cannot be undone and the submitter will be notified.'))) return;
        return reviewAction(btn, '/api/admin/delete', { activity_id: id }, acctText('已删除', 'Deleted'));
      }
    });

    load();
  })();
`;

export function getAccountPage(url: URL) {
  const locale = getLocale(url);
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const body = `<div class="wrap reading acct-reading">
    <div class="detail-head"><h1 class="page-title">${t('个人中心', 'Your account')}</h1>
      <p class="deck">${t('账号、积分与投稿记录。', 'Your profile, credits and listings.')}</p></div>
    <div id="acct"><p class="loading" role="status">${t('正在读取账号状态…', 'Checking your session…')}</p></div>
  </div>`;
  return renderSitePage({
    url, title: t('个人中心', 'Account'), description: t('洞犀账号、积分与投稿记录。', 'Your Rhinoloot profile, credits and listings.'),
    head: styles, body, after: `<script>${accountScript}</script>`,
  });
}

export function getNotificationsPage(url: URL) {
  const locale = getLocale(url);
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const body = `<div class="wrap reading acct-reading">
    <div class="detail-head"><h1 class="page-title">${t('站内通知', 'Inbox')}</h1>
      <p class="deck">${t('审核信箱与系统消息。', 'Review inbox and system messages.')}</p></div>
    <div id="notif"><p class="loading" role="status">${t('正在读取通知…', 'Loading notifications…')}</p></div>
  </div>`;
  return renderSitePage({
    url, title: t('站内通知', 'Inbox'), description: t('洞犀站内通知与审核信箱。', 'Your Rhinoloot notifications and review inbox.'),
    head: styles, body, after: `<script>${notificationsScript}</script>`,
  });
}

/* 顶栏和页脚里用到的两个入口，保持一处定义 */
export function accountHref(locale: string) {
  return siteHref('/account', locale === 'en' ? 'en' : 'zh');
}
export function notificationsHref(locale: string) {
  return siteHref('/notifications', locale === 'en' ? 'en' : 'zh');
}
