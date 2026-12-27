/** Run after npm run build. Uses an in-memory SQLite database, never production D1. */
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import worker from '../dist/_worker.js';
import { createSession } from '../src/auth.ts';

const sql = new DatabaseSync(':memory:');
for (const file of ['add_analytics_20261219','add_click_content_region_20261219','add_analytics_depth_20261223','add_bot_declarations_20261219','add_bot_login_gate_20261219','add_bot_status_20261223']) {
  sql.exec(readFileSync(new URL('../migrations/' + file + '.sql', import.meta.url),'utf8'));
}
sql.exec(readFileSync(new URL('../schema.sql', import.meta.url),'utf8'));
sql.exec(`INSERT INTO users(id,username,email,is_admin,admin_level) VALUES(1,'test','test@example.org',1,1);
  INSERT INTO activities(id,title,source,source_url,platform,category,description,benefit_type,collected_at,status,main_cat,sub_cat)
    VALUES (10,'Demo','official','https://example.org','demo','api','demo','credit',datetime('now'),'approved','api','long');
  INSERT INTO analytics_pv(visitor,path,ts) VALUES
  ('returning','/',datetime('now','-3 days')),('returning','/',datetime('now','-2 days'));`);
let catalogReads = 0;
const db = {
  batch: statements => Promise.all(statements.map(s => s.all())),
  prepare(query) {
    if (/SELECT id, title, platform, main_cat/.test(query)) {
      catalogReads++;
      return { all: async () => ({results:[{id:10,main_cat:'api',sub_cat:'long',title:'GPU',platform:'Demo',
        status:'approved',description:'GPU',source_url:'https://example.org/',created_at:'2023-01-01 12:00:00'},
        ...[0,1,null].map((card,i)=>({id:i+101,main_cat:'api',sub_cat:'long',title:'Trial '+i,platform:'Demo',tags:'免费额度',
         need_card:card,is_llm_api:1,status:'approved',description:'Example',source_url:'https://example.org/',created_at:'2023-01-02 12:00:00',
         extra_data:JSON.stringify({claim_steps:['private-instruction'],eligibility:'<script>bad</script>'})})),
        ...['approved','expired'].map((status,i)=>({id:201+i,title:'Contest '+i,main_cat:'events',sub_cat:'hackathon',
          status,source_url:'https://example.org/',benefit_amount:'$500',tags:'有奖金,线上举办',deadline:'2099-12-01',
          created_at:'2023-01-01 12:00:00',description:'AI event with XLM payout'}))]}) };
    }
    const stmt = sql.prepare(query.replaceAll('?1', ':days'));
    let args = [];
    return {
      bind(...values) { args = query.includes('?1') ? [{days:values[0]}] : values; return this; },
      async run() { return stmt.run(...args); },
      async first() { return stmt.get(...args); },
      async all() { return { results: stmt.all(...args) }; }
    };
  }
};
const env = {DB:db, JWT_SECRET:crypto.randomUUID()};
const cookie = await createSession({id:1,admin_level:1},new Request('https://rhinoloot.pages.dev'),env);
const auth = {Cookie:cookie.split(';')[0]};
const request = (path,init) => worker.fetch(new Request('https://rhinoloot.pages.dev'+path,{...init, headers:{'User-Agent':'Mozilla/5.0', ...init?.headers}}),env,{waitUntil(){}});
const event = async (data,headers={}) => (await request('/api/metrics',{method:'POST',headers,
  body:JSON.stringify({event:'pv',visitor:'sample-1',path:'/',...data})})).json();
assert.equal((await event({},auth)).counted,false);
await event({path:'/?utm_source=github&utm_campaign=awesome&token=secret'});
await event({path:'/browse?q=missing',empty:true});
await event({path:'/browse?q=person@example.org'});
await event({path:'/content/10'});
await event({event:'click',path:'/content/10',target:'official',href:'https://example.org/?access_token=abc'});
await event({event:'click',path:'/content/10',target:'success'});
await event({visitor:'sample-2',path:'/content/10'});
await event({visitor:'sample-2',event:'click',target:'official',path:'/content/11'});
await event({event:'click',target:'nav'},{'user-agent':'Googlebot'});
// 行为深度：设备/系统/浏览器由服务端从 UA 粗分类；列表内筛选标 view_type=filter；exit 记录停留与滚动
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
assert.equal((await event({path:'/content/10'},{'user-agent':iphone})).counted,true);
let depthRow = sql.prepare('SELECT device, os, browser, view_type FROM analytics_pv ORDER BY id DESC LIMIT 1').get();
assert.deepEqual({...depthRow},{device:'mobile',os:'iOS',browser:'Safari',view_type:'load'});
assert.equal((await event({path:'/content/10',view_type:'filter'},{'user-agent':iphone})).counted,true);
assert.equal(sql.prepare('SELECT view_type FROM analytics_pv ORDER BY id DESC LIMIT 1').get().view_type,'filter');
assert.equal((await event({event:'exit',path:'/content/10',dwell_ms:9000,scroll:80},{'user-agent':iphone})).counted,true);
const exitRow = sql.prepare('SELECT path, dwell_ms, scroll, device, content_id, is_bot FROM analytics_engagement ORDER BY id DESC LIMIT 1').get();
assert.deepEqual({...exitRow},{path:'/content/10',dwell_ms:9000,scroll:80,device:'mobile',content_id:10,is_bot:0});
const admin = '/api/admin/analytics?days=7';
assert.equal((await request(admin)).status,401);
const report = await (await request(admin,{headers:auth})).json();
assert(report.success,JSON.stringify(report));
assert.equal(report.data.totals.uv,3);
assert.equal(report.data.totals.clicks,3);
const g = report.data.growth;
assert.equal(g.details,2);
assert.equal(g.official,1);
assert.equal(g.returning,1);
assert.equal(g.retention[0].retained,1);
assert.equal(g.reports.find(r=>r.content_id===10).confirmed,1);
assert.equal(g.sources.find(x=>x.name==='github / awesome').converted,1);
assert.deepEqual(g.searches,[{name:'missing',n:1,converted:1}]);
// 新客/回访、时段、设备、语言、会话、停留
assert.equal(report.data.daily.every(x => x.new_uv >= 0 && x.returning_uv >= 0 && x.new_uv + x.returning_uv === x.uv),true);
assert.equal(report.data.daily.reduce((a,x) => a + x.new_uv, 0), 3);
assert.equal(report.data.hourly.length, 24);
assert.equal(report.data.hourly.reduce((a,x) => a + x.pv, 0), report.data.totals.pv);
assert(report.data.devices.some(x => x.device === 'mobile' && x.pv === 2));
assert(report.data.browsers.some(x => x.browser === 'Safari' && x.pv === 2));
assert(report.data.locales.some(x => x.locale === '未知' && x.pv > 0));
assert.equal(report.data.engagement.samples, 1);
assert.equal(report.data.engagement.avg_dwell_ms, 9000);
assert.equal(report.data.engagement.avg_scroll, 80);
assert.equal(report.data.engagement.filter_views, 1);
assert(report.data.engagement.sessions >= 3);
assert.equal(report.data.engagement.pages_per_session !== null, true);
assert.equal(report.data.engagement.pages[0].path, '/content/10');
assert(!/secret|person|access_token/.test(JSON.stringify(report)));
// Bot 4xx/5xx 清单：status 列能变成可行动明细
{
  const nowIso = new Date().toISOString();
  const bjDay = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  sql.prepare(`INSERT INTO bot_visits(day,ts,bot_name,kind,declared,path,method,country,visitor,blocked,status)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(bjDay, nowIso.slice(0, 19).replace('T', ' '), 'GPTBot', 'ai', 0, '/login&next=%2Fcontent%2F10%3Flang%3Den', 'GET', 'US', 'vprobe', 0, 404);
  const row = sql.prepare('INSERT INTO bot_visits(day,bot_name,kind,path,method,visitor,status) VALUES(?,?,?,?,?,?,?)');
  for (const [i,path] of ['/content/10','/content/10?lang=en','/sitemap.xml','/directory','/content/11'].entries()) {
    row.run(bjDay,'Googlebot',i===4?'search':'search:verified',path,'GET','visitor'+i,200);
  }
  const bots = await (await request('/api/admin/bots?days=7', { headers: auth })).json();
  assert(bots.success, JSON.stringify(bots));
  const google = bots.data.crawlers.find(x=>x.bot_name==='Googlebot');
  assert.equal(google.details,1);
  assert.equal(google.guides,1);
  assert(google.sitemap_ok);
  assert(bots.data.errors.some(e => e.status === 404 && String(e.path).includes('/login&next=')));
  assert.equal((await request('/api/admin/bots?days=7')).status, 401);
}
assert.equal((await request(admin)).status,401);
for (const path of ['/','/browse?kind=api&q=GPU','/sitemap.xml','/feed.xml','/llms-full.txt']) {
  const r=await request(path);
  assert.equal(r.status,200,path);
  assert((await r.text()).includes('/content/10'),path);
}
// 首页「热门专题」只是筛选参数组合：不参与收录（noindex,follow + canonical 归到分类页），也不进 sitemap
const topicHtml = await (await request('/browse?kind=api&q=GPU')).text();
assert(topicHtml.includes('<meta name="robots" content="noindex,follow">'),'topic filter page should be noindex,follow');
assert(topicHtml.includes('<link rel="canonical" href="https://rhinoloot.pages.dev/browse?kind=api">'),'topic filter page canonical should point to kind page');
const homeHtml = await (await request('/')).text();
assert(!homeHtml.includes('class="tag-list"') && !homeHtml.includes('热门专题') && !homeHtml.includes('今日新增'),'home page should not render bottom chip rows');
assert(!(await (await request('/browse?kind=api')).text()).includes('name="robots"'),'kind page stays indexable');
const mapResult = await request('/sitemap.xml');
const sitemapText = await mapResult.text();
assert(mapResult.headers.get('etag'));
assert.equal((await request('/sitemap.xml',{headers:{'If-None-Match':mapResult.headers.get('etag')}})).status,304);
assert.equal(await (await request('/sitemap.xml',{method:'HEAD'})).text(),'');
assert(sitemapText.includes('/directory?lang=en') && !sitemapText.includes('/content/202'));
assert(!sitemapText.includes('/guides/online-coding-prizes'));
assert(homeHtml.includes('href="/directory"'));
const guide='/guides/free-ai-apis-no-credit-card';
const doc=await (await request(guide)).text();
assert(doc.includes('/content/101') && !doc.includes('/content/102') && !doc.includes('/content/103'));
assert(!doc.includes('private-instruction') && !doc.includes('<script>bad</script>'));
const enGuide=await (await request(guide+'?lang=en')).text();
assert(enGuide.includes('hreflang="zh-CN"') && enGuide.includes('rel="canonical" href="https://rhinoloot.pages.dev'+guide+'?lang=en"'));
assert((await (await request('/guides/online-coding-prizes')).text()).includes('noindex,follow'));
const directory=await (await request('/directory')).text();
assert(directory.includes('/content/201') && !directory.includes('/content/202') && !directory.includes('private-instruction'));
assert(!sitemapText.includes('q=GPU') && !sitemapText.includes('audience=student'),'sitemap excludes topic filter URLs');
// llms.txt 是精简索引（<5 KB，指向 llms-full.txt），不再逐条铺开
const llms = await request('/llms.txt');
const llmsText = await llms.text();
assert.equal(llms.status,200);
assert(llmsText.length < 5000,'llms.txt size '+llmsText.length);
assert(llmsText.includes('/llms-full.txt'));
assert(!llmsText.includes('/content/10'));
// 匿名 /api/content/<id> 公开缓存 5 分钟 + ETag；命中 If-None-Match 回 304；登录态仍 no-store
const anon = await request('/api/content/10');
assert.equal(anon.status,200);
assert.match(anon.headers.get('cache-control'),/public, max-age=300/);
const etag = anon.headers.get('etag');
assert(etag);
assert.equal((await request('/api/content/10',{headers:{'If-None-Match':etag}})).status,304);
const signed = await request('/api/content/10',{headers:auth});
assert.match(signed.headers.get('cache-control'),/no-store/);
assert.equal(signed.headers.get('etag'),null);
// 参数组合爬虫陷阱、登录墙路径写进 robots.txt，口径和实际限速一致
const robots = await (await request('/robots.txt')).text();
for (const rule of ['Disallow: /bot?','Disallow: /feed.xml?','Disallow: /api/catalog?','Disallow: /browse?*state=','Disallow: /browse?*page=','Disallow: /admin','/llms-full.txt']) assert(robots.includes(rule),rule);
assert(!robots.includes('抓取前请先登录'));
assert(/30 次\/分钟/.test(robots));
// 已验证搜索爬虫单独成组：Google 三家整站放开（只有 Allow: /，没有任何 Disallow）；
// Bing / OAI 放行 /browse?*page=，陷阱与登录墙规则写全；* 组照旧禁 page=
const starGroup = robots.split('User-agent: *\n')[1].split('\n\n')[0];
assert(starGroup.includes('Disallow: /browse?*page='));
for (const ua of ['Googlebot','GoogleOther','Google-InspectionTool']) {
  const group = robots.split('User-agent: '+ua+'\n')[1]?.split('\n\n')[0] || '';
  assert.equal(group.trim(), 'Allow: /', ua + ' group: ' + JSON.stringify(group));
}
for (const ua of ['bingbot','OAI-SearchBot']) {
  const group = robots.split('User-agent: '+ua+'\n')[1]?.split('\n\n')[0] || '';
  assert(group.includes('Allow: /browse?*page='),ua);
  assert(!group.includes('Disallow: /browse?*page='),ua);
  assert(group.includes('Disallow: /browse?*state='),ua);
  assert(group.includes('Disallow: /admin'),ua);
}
// 结构化数据按类型给：api 条目是 SoftwareApplication + Offer，不再是 Article
const detailHtml = await (await request('/content/10')).text();
assert(detailHtml.includes('"@type":"SoftwareApplication"'));
assert(detailHtml.includes('"@type":"Offer"'));
assert(!detailHtml.includes('"@type":"Article"'));
assert.equal(catalogReads,1);
sql.prepare('INSERT INTO quota_usage VALUES(1,?,95000,0,0,1,1,1,1,1)').run(Date.now());
assert.equal((await (await request('/api/admin/quota',{headers:auth})).json()).level,95);
assert.equal((await event({event:'click',target:'success',path:'/content/10'})).counted,true);
assert.equal((await event({event:'click',target:'nav',path:'/content/10'})).counted,false);
assert.equal((await event({path:'/'})).counted,false);
const page = await (await request('/admin',{headers:auth})).text();
assert(page.includes('转化路径'));
const csv = new Script(page.slice(page.indexOf('function indexSeries'),page.indexOf('function mountSearchReport'))+';indexSeries').runInNewContext();
assert.equal(JSON.stringify(csv('日期,未编入索引,已编入索引,展示次数\n2026-12-21,4,3,9')),'[["2026-12-21","3","4"]]');
assert.throws(()=>csv('Date,Clicks,Impressions'));
for (const doc of [page,await (await request('/')).text()]) {
  for (const script of doc.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(script[1]);
}
console.log('PASS: access control, attribution, feedback, retention, search, privacy, shared catalog cache');
sql.close();
process.exit(0);
