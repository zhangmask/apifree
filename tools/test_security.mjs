/** npm run build first. Isolated D1, no external accounts or provider traffic. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { Miniflare } from 'miniflare';
import worker from '../dist/_worker.js';
import { fingerprint } from '../src/auth.ts';
import { quotaStatus } from '../src/quota.ts';
import { makePuzzle } from '../src/registration-puzzle.ts';
import { decode } from 'fast-png';

const mf = new Miniflare({ workers: [{ config: {
  name: 'security-tests', compatibilityDate: '2025-12-01',
  manifest: { mainModule: 'test.mjs', modules: { 'test.mjs': {type:'esm',contents:'export default {}'} } },
  env: { DB: {type:'d1',id:'isolated'} }
} }] });
const originalFetch = globalThis.fetch;
const realNow = Date.now;
try {
  const DB = await mf.getD1Database('DB');
  const schema = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');
  await DB.batch(schema.replace(/--.*$/gm, '').split(';').filter(s => s.trim()).map(s => DB.prepare(s)));
  for (const file of ['add_bot_declarations_20261219','add_bot_login_gate_20261219','add_bot_status_20261223']) {
    const sql = readFileSync(new URL('../migrations/' + file + '.sql', import.meta.url),'utf8');
    await DB.batch(sql.replace(/--.*$/gm, '').split(';').filter(s => s.trim()).map(s => DB.prepare(s)));
  }
  const env = { DB, JWT_SECRET: crypto.randomUUID(), KEY_POOL_SECRET: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64') };
  const origin = 'https://example.org';
  let now = realNow();
  Date.now = () => now;
  async function call(path, cookie = '', body, headers = {}, settings = env, cf = {}) {
    const tasks = [];
    const reqHeaders = { Origin: origin, 'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1', ...headers };
    // 匿名请求不带 Cookie 头（空字符串的 Cookie 头也会被当成「带登录态」）
    if (cookie) reqHeaders.Cookie = cookie; else delete reqHeaders.Cookie;
    const req = new Request(origin + path, {
      method: body ? 'POST' : 'GET', body: JSON.stringify(body), headers: reqHeaders
    });
    Object.defineProperty(req,'cf',{value:cf});
    const response = await worker.fetch(req, settings, {waitUntil(task) { tasks.push(task); }});
    await Promise.all(tasks);
    // 匿名公开的单条内容 JSON 允许 public, max-age=300 缓存（带 ETag）；其余 /api/ 和登录态一律 no-store
    const cacheControl = response.headers.get('cache-control') || '';
    if (path.startsWith('/api/') && !(!cookie && path.startsWith('/api/content/') && cacheControl === 'public, max-age=300')) {
      assert.match(cacheControl, /no-store/);
    }
    return response;
  }
  const password = crypto.randomUUID();
  async function auth(username, mode = 'login', admin = 0) {
    const r = await call('/api/auth/' + mode, '', { username, email: username + '@example.org', password });
    assert.equal(r.status, 200);
    const data = await r.json();
    assert.equal(data.user.admin_level, admin);
    assert(!('token' in data) && !('password_hash' in data.user));
    const raw = r.headers.get('set-cookie');
    assert.match(raw, /HttpOnly; SameSite=Lax; Secure/);
    assert(raw.includes('Max-Age=' + (admin ? 28800 : 604800)));
    return raw.split(';')[0];
  }
  const me = '/api/auth/me';
  const logs = '/api/admin/logs';
  const first = await auth('first', 'register');
  assert.equal((await call(me, first)).status, 200);
  assert.equal((await call(logs, first)).status, 403);
  assert.equal((await call(me, '', undefined, {Authorization: 'Bearer ' + first.split('=')[1]})).status, 401);
  assert.equal((await call('/api/auth/logout', first, {}, {Origin:'https://other.example'})).status, 403);
  assert.equal((await call('/api/auth/logout', first, {}, {'Sec-Fetch-Site':'cross-site'})).status, 403);
  assert.equal((await call(me, first)).status, 200);
  assert.match((await call('/api/auth/logout', first, {})).headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await call(me, first)).status, 401);
  await DB.prepare('UPDATE users SET is_admin=1,admin_level=2 WHERE id=1').run();
  const owner = await auth('first','login',2);
  const member = await auth('member','register');
  assert.equal((await call('/api/admin/promote', owner, {identifier:'member'})).status, 200);
  assert.equal((await call(me, member)).status, 401);
  const admin = await auth('member','login',1);
  assert.equal((await call(logs, admin)).status, 200);
  assert.equal((await call('/api/admin/admins', admin)).status, 403);
  assert.equal((await call('/api/admin/demote', owner, {user_id:2})).status, 200);
  assert.equal((await call(logs, admin)).status, 401);
  const user = await auth('member');
  now += 300000;
  const other = await auth('other','register');
  const record = {provider:'openai', model:'demo', base_url:'https://provider.example.org', api_key:crypto.randomUUID(), max_claimers:1};
  globalThis.fetch = async (url, opts) => {
    assert.equal(url, record.base_url + '/v1/models');
    assert.equal(opts.redirect, 'error');
    return new Response('{}');
  };
  const submit = '/api/keys/submit';
  const view = '/api/keys/1/view';
  assert.equal((await call(submit, user, {...record,base_url:'http://provider.example.org'})).status, 400);
  assert.equal((await call(submit, user, record)).status, 200);
  assert.equal((await call(submit, user, record)).status, 200);
  const rows = (await DB.prepare('SELECT * FROM key_pool ORDER BY id').all()).results;
  assert(!JSON.stringify(rows).includes(record.api_key));
  assert.match(rows[0].api_key, /^v1\./);
  assert.notEqual(rows[0].api_key, rows[1].api_key);
  assert.equal((await call(view, other)).status, 403);
  assert.equal((await call(view, owner)).status, 403);
  assert.equal((await (await call(view, user)).json()).data.api_key, record.api_key);
  assert.equal((await call('/api/keys/1/claim', other, {})).status, 200);
  assert.equal((await (await call(view, other)).json()).data.api_key, record.api_key);
  assert(!(await (await call('/api/keys', other)).text()).includes(record.api_key));
  assert.equal((await call('/api/keys/1/delete', user, {})).status, 200);
  assert.equal((await call(view, other)).status, 410);
  await DB.prepare("UPDATE key_pool SET model='changed' WHERE id=2").run();
  const failed = await call('/api/keys/2/view', user);
  assert.equal(failed.status,500);
  assert(!(await failed.text()).includes(record.api_key));
  assert.equal((await call(submit, user, record, {}, {...env,KEY_POOL_SECRET:undefined})).status,500);
  globalThis.fetch = originalFetch;

  now += 300000;
  const attempt = (n, ip) => call('/api/auth/login','',{email:n+'@example.org',password},{'CF-Connecting-IP':ip});
  const hits = await Promise.all(Array.from({length:11},(_,i) => attempt('missing','192.0.2.'+(i+2))));
  assert.equal(hits.filter(r => r.status === 401).length,10);
  assert(+hits.find(r => r.status === 429).headers.get('retry-after') > 0);
  for (let i=0; i<21; i++) assert.equal((await attempt(i,'192.0.2.30')).status,i<20?401:429);
  const registration = {email:'other@example.org',password,username:'other'};
  const register = (captcha, data = registration) => call('/api/auth/register','',{...data,captcha});
  for (let i=0; i<2; i++) assert.equal((await register()).status,409);
  const gate = await register();
  assert.equal(gate.status,403);
  const issued = (await gate.json()).captcha;
  assert.match(issued.image,/^data:image\/png;base64,/);
  assert(!('position' in issued));
  const refreshed = await register(undefined, { email:registration.email, refresh_captcha:true });
  assert.notEqual((await refreshed.json()).captcha.id,issued.id);
  // Sign a test fixture using only the ephemeral local test secret.
  const fixture = async (email, time = now) => {
    const id = time + '.' + crypto.randomUUID();
    const position = 7;
    const proof = await fingerprint(env, JSON.stringify(['register',id,'192.0.2.1',email,position]));
    return {id, position, proof};
  };
  const guest = {username:'guest',email:'guest@example.org',password};
  const valid = await fixture(guest.email);
  const concurrent = await Promise.all([register(valid, guest), register(valid, guest)]);
  assert.deepEqual(concurrent.map(r => r.status).sort(), [200,403]);
  assert.equal((await register(await fixture(registration.email))).status,409);
  assert.equal((await register()).status,429);
  const stats = (await (await call(logs,owner)).json()).security;
  assert.equal(stats.throttled,3);
  assert.equal(stats.login_failed,30);
  assert(stats.admin_denied >= 3 && stats.key_denied >= 2 && stats.origin_blocked === 2);
  const counters = JSON.stringify((await DB.prepare('SELECT * FROM security_counts').all()).results);
  assert(!/192\.0\.2\.|example\.org/.test(counters) && !counters.includes(password));
  now += 300000;
  assert.equal((await attempt('missing','192.0.2.30')).status,401);
  await register();
  await register();
  const wrong = await register(await fixture(guest.email));
  assert.equal((await wrong.json()).error, 'captcha_invalid');
  const expired = await register(await fixture(registration.email,now - 300001));
  assert.equal((await expired.json()).error, 'captcha_invalid');

  for (let i = 0; i < 30; i++) {
    const { position, puzzle } = makePuzzle();
    const png = decode(Buffer.from(puzzle.image.split(',')[1], 'base64'));
    assert.equal(png.width, (puzzle.visible + puzzle.steps) * 72);
    assert.equal(png.height,132);
    assert(position > 0 && position <= puzzle.steps && puzzle.rings > 0 && puzzle.stars > 0);
  }
  const feeds = [];
  globalThis.fetch = async url => {
    feeds.push(String(url));
    return Response.json({prefixes:[{ipv4Prefix:'198.51.100.0/24'},{ipv6Prefix:'2001:db8::/32'}]});
  };
  const bot = (agent, path = '/BingSiteAuth.xml',cookie = '', ip = '192.0.2.80') =>
    call(path,cookie,undefined,{'User-Agent':agent,'CF-Connecting-IP':ip});
  for (let i = 0; i < 30; i++) assert.equal((await bot('SampleCrawler')).status,200);
  assert.equal((await bot('OtherBot')).status,429);
  assert.equal((await bot('SampleCrawler','/BingSiteAuth.xml','','192.0.2.81')).status,200);
  assert.equal((await bot('Mozilla/5.0')).status,200);
  for (let i = 31; i < 91; i++) assert.equal((await bot('SampleCrawler')).status,429);
  now += 60000;
  const ban = await bot('SampleCrawler');
  assert.equal(ban.status,429);
  assert(+ban.headers.get('retry-after') > 60);
  assert.equal((await bot('SampleCrawler','/robots.txt')).status,200);
  const gpt = 'Mozilla/5.0 (compatible; GPTBot/1.4)';
  for (let i=0; i<60; i++) assert.equal((await bot(gpt,'/BingSiteAuth.xml','','192.0.2.'+(i+1))).status,200);
  const locked = await bot(gpt,'/api/catalog');
  assert.equal(locked.status,401);
  assert.equal((await locked.json()).error,'need_login');
  assert.equal(locked.headers.get('Location'),null);
  assert.equal((await bot(gpt,'/login')).status,429);
  assert.equal((await bot(gpt,'/robots.txt')).status,200);
  assert.equal((await bot(gpt,'/BingSiteAuth.xml',user)).status,200);
  assert.equal((await bot(gpt,'/BingSiteAuth.xml','rl_session=bad')).status,401);
  assert.equal((await bot('OAI-SearchBot','/BingSiteAuth.xml','','192.0.2.82')).status,200);
  assert.equal((await bot('bingbot','/account','','2001:db8::9')).status,302);
  // bot_visits 记录 HTTP 状态码；/api/admin/bots 返回连续日期趋势与状态码分布
  const oaiRow = await DB.prepare("SELECT status, blocked FROM bot_visits WHERE bot_name = 'OAI-SearchBot' ORDER BY id DESC LIMIT 1").first();
  assert.equal(oaiRow.status,200);
  assert.equal(oaiRow.blocked,0);
  const wallRow = await DB.prepare("SELECT status, blocked FROM bot_visits WHERE bot_name = 'Bingbot' ORDER BY id DESC LIMIT 1").first();
  assert.equal(wallRow.status,302);
  assert.equal(wallRow.blocked,1);
  const botsReport = await (await call('/api/admin/bots?days=7',owner)).json();
  assert.equal(botsReport.success,true);
  assert.equal(botsReport.data.daily.length,7);
  assert(botsReport.data.daily.reduce((a,x) => a + x.visits, 0) > 0);
  assert(botsReport.data.statuses.some(x => x.status === 200 && x.visits > 0));
  assert(botsReport.data.statuses.some(x => x.status === 302 && x.visits > 0));
  assert(botsReport.data.recent.some(x => x.status === 200));
  const triggered = (await (await call(logs,owner)).json()).security;
  assert.equal(triggered.crawler_limit,1);
  assert.equal(triggered.crawler_ban,1);
  assert.equal(triggered.gpt_gate,1);
  assert(triggered.captcha_issued >= 4);
  now += 16*60000;
  assert.equal((await bot('SampleCrawler')).status,200);
  assert.equal((await bot(gpt)).status,200);
  now += 60000;
  const security = '/api/admin/security';
  assert.equal((await call(security)).status,401);
  assert.equal((await call(security,user)).status,403);
  const file = '/BingSiteAuth.xml';
  for (let i=0;i<62;i++) {
    assert.equal((await bot('Googlebot',file,'','198.51.100.9')).status,200);
    assert.equal((await bot('bingbot',file,'','2001:db8::1')).status,200);
    assert.equal((await call(file,'',undefined,{'User-Agent':'SampleBot'},env,{botManagement:{verifiedBot:true}})).status,200);
  }
  assert.equal((await bot('Google-InspectionTool',file,'','198.51.100.4')).status,200);
  assert(feeds.includes('https://developers.google.com/static/crawling/ipranges/common-crawlers.json'));
  assert.equal(feeds.length,3);
  assert.equal((await bot('Googlebot',security,'','198.51.100.9')).status,401);
  for (let i=0;i<31;i++) assert.equal((await bot('Googlebot',file,'','192.0.2.91')).status,i===30?429:200);
  globalThis.fetch = originalFetch;
  const browser = {'CF-Connecting-IP':'192.0.2.90','CF-IPCountry':'GB'};
  const visit = (path,cookie='',headers={}) => call(path,cookie,undefined,{...browser,...headers});
  for (let i=0;i<60;i++) assert.equal((await visit(file)).status,200);
  const burst = await visit(file,'rl_verified=bad');
  assert.equal(burst.status,429);
  assert.equal((await burst.json()).error,'verification_required');
  assert.equal((await visit(file,user)).status,200);
  assert.equal((await visit(file,'',{'User-Agent':'Mozilla/5.0 Mobile'})).status,200);
  const redirect = await visit('/browse?lang=en','',{Accept:'text/html'});
  assert.equal(redirect.status,302);
  assert.match(redirect.headers.get('Location'),/^\/verify\?lang=en&next=/);
  assert.equal((await visit('/login')).status,200);
  const verify = captcha=>call('/api/auth/verify','',{captcha},browser);
  assert.equal((await verify()).status,403);
  assert.equal((await verify(await fixture(guest.email))).status,403);
  const source = (await fingerprint(env,JSON.stringify(['security',browser['CF-Connecting-IP'],'Mozilla/5.0']))).slice(0,22);
  const id = now + '.' + crypto.randomUUID();
  const proof = await fingerprint(env,JSON.stringify(['browse',id,browser['CF-Connecting-IP'],source,7]));
  const answer = {id,proof,position:7};
  const solved = await verify(answer);
  assert.equal(solved.status,200);
  const pass = solved.headers.get('set-cookie').split(';')[0];
  assert.equal((await verify(answer)).status,403);
  assert.equal((await visit(file,pass)).status,200);
  assert.equal((await visit(me,pass)).status,401);
  assert.equal((await visit(file,pass+'x')).status,429);
  now += 60000;
  await DB.batch(Array.from({length:25},(_,i)=>DB.prepare(
    "INSERT INTO activities(id,title,source,source_url,platform,category,description,benefit_type,collected_at,status,main_cat) VALUES (?,'Local','official','https://example.org','demo','api','demo','credit',datetime('now'),'approved','api')"
  ).bind(i+1)));
  let candidateReads = 0;
  const instrumented = {...env,DB:new Proxy(DB,{get(target,property) {
    if (property === 'prepare') return sql => {
      if (sql.includes('SELECT id,title,sub_cat,platform')) candidateReads++;
      return target.prepare(sql);
    };
    return typeof target[property]==='function' ? target[property].bind(target) : target[property];
  }})};
  for (const item of [1,2]) {
    const rendered = await call('/content/'+item,user,undefined,{},instrumented);
    assert.equal(rendered.status,200);
    assert.match(await rendered.text(),/相关档案/);
  }
  assert.equal(candidateReads,1);
  assert.equal((await visit('/content/1')).status,200);
  for (let i=1;i<=24;i++) assert.equal((await visit('/api/content/'+i)).status,200);
  assert.equal((await visit('/api/content/25',pass)).status,401);
  assert.equal((await visit('/api/content/25',user)).status,200);
  assert.equal((await visit('/content/25','',{Accept:'text/html'})).status,302);
  assert.equal((await visit('/content/1')).status,401);
  assert.equal((await visit(file)).status,200); // no detail login wall on unrelated pages
  const packed = await DB.prepare('SELECT hits,total FROM browse_windows WHERE bucket=? AND source=?')
    .bind(now-now%60000,source).first();
  assert.equal(packed.total,25);
  assert.equal(packed.hits,29);
  assert.equal(await DB.prepare("SELECT COUNT(*) n FROM security_counts WHERE event GLOB 'detail:*'").first('n'),0);
  await DB.prepare('UPDATE browse_windows SET hits=180 WHERE bucket=? AND source=?').bind(now-now%60000,source).run();
  assert.equal((await visit(file,pass)).status,429);
  assert.equal((await visit(file)).status,429);
  assert.equal((await visit(file,user)).status,200);
  now += 60000;
  assert.equal((await visit('/content/1')).status,200);
  for (let i=0;i<15;i++) assert.equal((await visit('/local-missing?test='+i)).status,404);
  for (let i=0;i<15;i++) assert.equal((await visit('/missing-'+i+'.css')).status,404);
  assert.equal((await visit(file)).status,200);
  for (let i=1;i<12;i++) assert.equal((await visit('/local-missing-'+i)).status,404);
  assert.equal((await visit(file)).status,429);
  now += 2*60000;
  assert.equal((await visit(file)).status,200);
  for (let i=0;i<3;i++) assert.equal((await visit('/admin/.env?omit-this-value',pass)).status,i<2?404:429);
  const blocked = await visit(file);
  assert.equal(blocked.status,429);
  assert.equal(+blocked.headers.get('retry-after'),1800);
  assert.equal((await visit('/robots.txt')).status,200);
  assert.equal((await visit(file,user)).status,200);
  assert.equal((await visit(file,'',{'User-Agent':'Mozilla/5.0 Mobile'})).status,200);
  const stale = path => call(path,'rl_session=expired',undefined,{'CF-Connecting-IP':'192.0.2.92'});
  for(let i=0;i<5;i++) assert.equal((await stale(logs)).status,401);
  assert.equal((await stale(file)).status,200);
  for(const path of [security,'/api/admin/content','/api/admin/pending']) assert.equal((await stale(path)).status,401);
  assert.equal((await stale(file)).status,429);
  const report = await (await call(security+'?risk=3&hours=1',owner)).json();
  assert.equal(report.summary.active,2);
  assert(report.events.every(e=>e.risk===3 && e.source.length===10));
  assert(report.events.some(e=>e.reason==='sensitive_probe' && e.country==='GB' && e.peak===3));
  assert(report.events.some(e=>e.reason==='admin_sweep' && e.peak===4));
  assert.equal(await DB.prepare("SELECT SUM(hits) n FROM security_events WHERE action='verify' AND reason='burst' AND source=?").bind(source).first('n'),1);
  const raw = JSON.stringify((await DB.prepare('SELECT * FROM security_events').all()).results);
  for(const value of ['omit-this-value','192.0.2.','Mozilla','@example.org',pass]) assert(!raw.includes(value));
  now += 30*60000;
  assert.equal((await visit(file)).status,200);
  assert.equal((await (await call(security+'?risk=3',owner)).json()).summary.active,0);
  console.log('PASS: search identity, burst verification, shared networks, detail limits, cooldowns, admin events and privacy');
  const quotaPath = '/api/admin/quota';
  assert.equal((await call(quotaPath)).status,401);
  assert.equal((await call(quotaPath,user)).status,403);
  const readQuota = async () => (await call(quotaPath,owner)).json();
  assert.equal((await readQuota()).stale,true);
  const setQuota = async (requests,reads,writes) => {
    await DB.prepare('INSERT OR REPLACE INTO quota_usage VALUES(1,?,?,?,?,10,10,10,12345,123)')
      .bind(now,requests,reads,writes).run();
    return readQuota();
  };
  assert.equal((await setQuota(70000,1,1)).level,70);
  assert.equal((await setQuota(1,4250000,1)).level,85);
  assert.match(await (await call('/')).text(),/name="metrics-mode" content="clicks"/);
  assert.equal((await (await call('/api/metrics','',{event:'pv',path:'/'})).json()).counted,false);
  const critical = await setQuota(1,1,95000);
  assert.equal(critical.level,95);
  assert.equal(critical.stale,false);
  const noon = Date.UTC(2026, 11, 19, 12);
  const old = {...critical.current,observed:noon};
  assert.equal(quotaStatus(old,noon+16*60000).stale,true);
  assert.equal(quotaStatus(old,noon+16*60000).level,95);
  assert.equal(quotaStatus(old,noon+12*3600000).level,0);
  assert.equal(quotaStatus(old,noon+12*3600000).current,null);
  assert.match(await (await call('/content/10')).text(),/name="metrics-mode" content="feedback"/);
  assert.equal((await call('/api/content/10')).status,200);
  const publicContent = await call('/api/content/10');
  assert.equal(publicContent.headers.get('cache-control'), 'public, max-age=300');
  assert.match(publicContent.headers.get('etag'), /^"[0-9a-f]{32}"$/);
  assert.equal((await call('/api/content/10','',undefined,{'If-None-Match':publicContent.headers.get('etag')})).status,304);
  assert.equal((await call('/api/content/10','',undefined,{'If-None-Match':'"stale"'})).status,200);
  assert.match((await call('/api/content/10',user)).headers.get('cache-control'), /no-store/);
  assert.equal((await call('/api/content/10',user)).headers.get('etag'),null);
  assert.equal((await call('/browse?page=2')).status,302);
  assert.equal((await call('/browse?page=2',user)).status,200);
  // 已验证搜索爬虫：/browse 第 2 页起放行（200，页面仍是 noindex,follow），匿名与未验证 UA 照旧 302
  const googleVerified = {botManagement:{verifiedBot:true}};
  const pagedBot = await call('/browse?page=2','',undefined,{'User-Agent':'Googlebot'},env,googleVerified);
  assert.equal(pagedBot.status,200);
  assert.match(await pagedBot.text(),/<meta name="robots" content="noindex,follow">/);
  assert.equal((await call('/browse?kind=api&page=2','',undefined,{'User-Agent':'bingbot'},env,googleVerified)).status,200);
  assert.equal((await call('/browse?page=2','',undefined,{'User-Agent':'OAI-SearchBot'},env,googleVerified)).status,200);
  // GPTBot 不算已验证搜索爬虫（即使 CF 标了 verifiedBot），照旧走登录墙
  assert.equal((await call('/browse?page=2','',undefined,{'User-Agent':'GPTBot'},env,googleVerified)).status,302);
  // Google 三家整站放开：已验证的 Googlebot / GoogleOther / Google-InspectionTool 进入登录墙页面不再 302，
  // 给 200 页面壳 + X-Robots-Tag: noindex（账号类页面不收录）
  for (const ua of ['Googlebot','GoogleOther','Google-InspectionTool']) {
    for (const path of ['/account','/notifications','/submit','/exchange','/admin']) {
      const r = await call(path,'',undefined,{'User-Agent':ua},env,googleVerified);
      assert.equal(r.status,200,ua+' '+path);
      assert.match(r.headers.get('x-robots-tag') || '',/noindex/,ua+' '+path);
    }
  }
  // Bing / OAI 只放行分页，其余登录墙路径照旧 302；伪造 Google UA（未验证）也照旧 302
  assert.equal((await call('/account','',undefined,{'User-Agent':'bingbot'},env,googleVerified)).status,302);
  assert.equal((await call('/account','',undefined,{'User-Agent':'Googlebot'})).status,302);
  assert.equal((await call('/sitemap.xml')).status,200);
  assert.equal((await call('/robots.txt')).status,200);
  assert.equal((await call('/api/content/10','',undefined,{'User-Agent':'Googlebot'},env,{botManagement:{verifiedBot:true}})).status,200);
  assert.equal((await (await call('/api/metrics','',{event:'click',target:'nav',path:'/'})).json()).counted,false);
  assert.equal((await call(quotaPath,user)).status,403);
  await setQuota(1,1,1);
  assert.doesNotMatch(await (await call('/')).text(),/<meta name="metrics-mode"/);
  console.log('PASS: compact counters, quota boundaries, anonymous and protected content, search and recovery');
  now += 8*3600000;
  assert.equal((await call(logs,owner)).status,401);
  assert.equal((await call(me,user)).status,200);
  now += 7*86400000;
  assert.equal((await call(me,user)).status,401);

  const fresh = await auth('first','login',2);
  assert.equal((await call('/admin')).status,302);
  assert.equal((await call('/admin',await auth('member'))).status,403);
  for (const path of ['/login','/verify?lang=en','/login?mode=register','/admin','/account','/submit','/exchange']) {
    const page = await call(path, path === '/login' ? '' : fresh);
    assert.equal(page.status,200,path);
    const html = await page.text();
    if (path === '/verify?lang=en') assert(html.includes('data-mode="verify"') && !html.split('id="authForm"')[1].split('</form>')[0].includes('type="password"'));
    if (path === '/admin') {
      const script = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]).find(x=>x.includes('function loadSecurity'));
      assert(script.includes('安全事件'));
      const body = {};
      const render = new Script(script.replace(/init\(\);\s*$/, 'loadSecurity(1,3);'));
      await render.runInNewContext({URLSearchParams,window:{addEventListener(){}},document:{getElementById:()=>body},fetch:async url=>{
        assert.equal(url,'/api/admin/security?hours=1&risk=3&offset=0');
        return Response.json(report);
      }});
      assert.match(body.innerHTML,/敏感文件探测/);
      assert.match(body.innerHTML,/临时封禁/);
      const renderQuota = new Script(script.replace(/init\(\);\s*$/, 'loadQuota();'));
      await renderQuota.runInNewContext({window:{addEventListener(){}},document:{getElementById:()=>body},fetch:async url=>{
        assert.equal(url,quotaPath);
        return Response.json(critical);
      }});
      assert.match(body.innerHTML,/95.00%/);
      assert.match(body.innerHTML,/优先保障浏览/);
    }
    if (path === '/login?mode=register') assert(html.includes('id="puzzleSlider"'));
    assert(!/Bearer |(?:get|set)Item\(['"]apifree_token/.test(html),path);
    for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(script[1]);
  }
  console.log('PASS: local D1 slider verification, crawler limits, GPTBot sessions, logout, role changes, key encryption and access, limits, monitoring, page scripts');
} finally {
  Date.now = realNow;
  globalThis.fetch = originalFetch;
  await mf.dispose();
}
// The bundled site also starts long-lived timers in Node.
process.exit(0);
