// 并发与 token互助（Key 互享池）E2E 测试脚本
// 用法:
//   node _loadtest.js setup          注册3个测试用户 + 同用户并发签到5次（幂等测试）
//   node _loadtest.js race <keyId>   两用户并发领取同一 Key（原子占位测试）+ view 权限验证
//   node _loadtest.js load           分级并发压测（20/50/100）页面与 API
const BASE = 'https://rhinoloot.pages.dev';
const fs = require('fs');

const rj = r => r.json();
const auth = tok => ({ Cookie: tok, 'Content-Type': 'application/json' });
const pct = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(arr.length * p))];

async function login(email) {
  return fetch(BASE + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: process.env.RHINO_TEST_PASSWORD })
  }).then(async res => {
    if (!res.ok) throw new Error('Login failed (' + res.status + ')');
    return { ...await res.json(), cookie: res.headers.get('set-cookie').split(';')[0] };
  });
}

async function main() {
  const phase = process.argv[2];
  if (phase !== 'load' && !process.env.RHINO_TEST_PASSWORD) throw new Error('RHINO_TEST_PASSWORD required');

  if (phase === 'setup') {
    const users = [];
    for (let i = 1; i <= 3; i++) {
      const email = `conc${Date.now()}+${i}@rhino.test`;
      const reg = await fetch(BASE + '/api/auth/register', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, username: '并发测试' + i, password: process.env.RHINO_TEST_PASSWORD })
      }).then(rj);
      const lg = await login(email);
      users.push({ email, cookie: lg.cookie, id: lg.user?.id });
      console.log(`用户${i}: 注册=${reg.success} 登录=${lg.success} id=${lg.user?.id} 积分=${lg.user?.credits}`);
    }
    fs.writeFileSync('_loadtest.users.json', JSON.stringify(users.map(({ email, id }) => ({ email, id }))));

    const u = users[0];
    const results = await Promise.all(Array.from({ length: 5 }, () =>
      fetch(BASE + '/api/auth/checkin', { method: 'POST', headers: auth(u.cookie) }).then(rj)));
    const gained = results.filter(r => r.ok).length;
    const denied = results.filter(r => !r.ok).length;
    console.log(`同一用户并发签到x5: 拿到积分=${gained} 被拒=${denied}（期望 1 成功 / 4 拒绝）`);
    const me = await fetch(BASE + '/api/auth/me', { headers: auth(u.cookie) }).then(rj);
    console.log('用户1当前积分（期望 110 = 100注册 + 10签到x1）:', me.user?.credits);
    return;
  }

  if (phase === 'checkin') {
    const users = JSON.parse(fs.readFileSync('_loadtest.users.json'));
    const lg = await login(users[0].email);
    const tok = lg.cookie;
    console.log(`登录 ${users[0].email}: ${lg.success} id=${lg.user?.id}`);
    const results = await Promise.all(Array.from({ length: 5 }, () =>
      fetch(BASE + '/api/auth/checkin', { method: 'POST', headers: auth(tok) }).then(rj)));
    const gained = results.filter(r => r.ok).length;
    const denied = results.filter(r => !r.ok).length;
    console.log(`同一用户并发签到x5: 拿到积分=${gained} 被拒=${denied}（期望 1 成功 / 4 拒绝）`);
    const me = await fetch(BASE + '/api/auth/me', { headers: auth(tok) }).then(rj);
    console.log('用户1当前积分:', me.user?.credits, '（首次签到后期望 = 原积分 + 10）');
    return;
  }

  if (phase === 'race') {
    const keyId = process.argv[3];
    const users = JSON.parse(fs.readFileSync('_loadtest.users.json'));
    const [lg1, lg2] = await Promise.all([login(users[1].email), login(users[2].email)]);
    users[1].cookie = lg1.cookie; users[2].cookie = lg2.cookie;
    console.log(`登录: ${users[1].email}=${lg1.success} ${users[2].email}=${lg2.success}`);
    const [r1, r2] = await Promise.all([
      fetch(`${BASE}/api/keys/${keyId}/claim`, { method: 'POST', headers: auth(users[1].cookie) }).then(rj),
      fetch(`${BASE}/api/keys/${keyId}/claim`, { method: 'POST', headers: auth(users[2].cookie) }).then(rj)
    ]);
    console.log('用户2并发领取 →', JSON.stringify(r1));
    console.log('用户3并发领取 →', JSON.stringify(r2));
    const win = r1.success ? users[1] : (r2.success ? users[2] : null);
    const lose = win === users[1] ? users[2] : users[1];
    if (win) {
      const [wv, lv] = await Promise.all([
        fetch(`${BASE}/api/keys/${keyId}/view`, { headers: auth(win.cookie) }),
        fetch(`${BASE}/api/keys/${keyId}/view`, { headers: auth(lose.cookie) })
      ]);
      const wj = await wv.json(), lj = await lv.json();
      console.log(`领取者看完整Key: HTTP ${wv.status} hasKey=${!!wj.data?.api_key}`);
      console.log(`未领取者看Key: HTTP ${lv.status} 遮罩=${lj.masked_key} 提示=${lj.error}`);
      const mc = await fetch(BASE + '/api/auth/me', { headers: auth(win.cookie) }).then(rj);
      console.log('领取者剩余积分（期望 95 = 100 - 5）:', mc.user?.credits);
    }
    return;
  }

  if (phase === 'load') {
    const list = await fetch(BASE + '/api/activities?page=1&page_size=5').then(rj);
    const cid = list.data?.[0]?.id;
    console.log(`压测目标: 首页 / 列表API / 内容页(id=${cid})`);
    const paths = ['/', '/api/activities?page=1', `/content/${cid}`, `/api/content/${cid}`];
    for (const concurrency of [20, 50, 100]) {
      for (const p of paths) {
        const t0 = Date.now();
        const lat = []; const codes = {};
        await Promise.all(Array.from({ length: concurrency }, () =>
          fetch(BASE + p + (p.includes('?') ? '&' : '?') + 'cb=' + t0 + Math.random().toString(36).slice(2, 8), { cache: 'no-store' })
            .then(r => { lat.push(Date.now() - t0); codes[r.status] = (codes[r.status] || 0) + 1; })
            .catch(e => { codes.network_err = (codes.network_err || 0) + 1; })
        ));
        lat.sort((a, b) => a - b);
        console.log(`并发${String(concurrency).padStart(3)} ${p.padEnd(26)} 状态=${JSON.stringify(codes)} p50=${pct(lat, .5)}ms p95=${pct(lat, .95)}ms max=${lat[lat.length - 1]}ms`);
      }
    }
    return;
  }

  console.log('未知 phase:', phase);
}
main().catch(e => { console.error('FATAL', e); process.exit(1); });
