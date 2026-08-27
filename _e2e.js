const BASE = 'https://rhinoloot.pages.dev';
const TOKEN = process.argv[2];

async function main() {
  // 1. 投稿一篇赛事
  const sub = await fetch(BASE + '/api/activities/submit', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      main_cat: 'events', sub_cat: 'hackathon',
      platform: '测试黑客松', title: '端到端测试·测试黑客松 2026',
      description: '用于验证投稿审核通知链路的测试条目',
      source_url: 'https://example.com',
      content_md: '# 测试正文\n\n这是 **Markdown** 测试。',
      tags: ['黑客松', '有奖金', '线上'],
      extra_data: {
        reg_start: '2026-09-01T00:00', reg_end: '2026-09-15T23:59',
        event_start: '2026-10-01T09:00', event_end: '2026-10-03T18:00',
        custom_periods: [{ name: '决赛', start: '2026-10-03T09:00', end: '2026-10-03T18:00' }],
        organizer: '洞犀测试组', prize_pool: '¥10 万',
        prize_detail: '冠军 5 万', eligibility: '不限',
        custom_tags: ['测试标签']
      }
    })
  }).then(r => r.json());
  console.log('投稿:', sub.success, sub.message || sub.error);

  // 2. 管理员审核：先驳回（无原因应失败）
  const pending = await fetch(BASE + '/api/admin/pending', {
    headers: { 'Authorization': 'Bearer ' + TOKEN }
  }).then(r => r.json());
  if (!pending.success || pending.data.length === 0) { console.log('无待审数据'); return; }
  const id = pending.data[pending.data.length - 1].id;

  const rejNoReason = await fetch(BASE + '/api/admin/review', {
    method: 'POST', headers: { 'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ activity_id: id, action: 'reject' })
  }).then(r => r.json());
  console.log('无原因驳回(应失败):', rejNoReason.error || '意外成功');

  const rej = await fetch(BASE + '/api/admin/review', {
    method: 'POST', headers: { 'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ activity_id: id, action: 'reject', reason: '测试驳回：内容不完整' })
  }).then(r => r.json());
  console.log('驳回(带原因):', rej.success, rej.message || rej.error);

  // 3. 重新投稿并通过
  const sub2 = await fetch(BASE + '/api/activities/submit', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      main_cat: 'api', sub_cat: 'short', platform: '测试API', title: '端到端测试·短期 API 活动',
      description: '测试短期活动必填字段校验', is_llm_api: true,
      tags: ['大模型', '免费'],
      extra_data: { duration_note: '9月整月', token_amount: '100万', model: 'GLM-4', concurrency: '2', rpm: '60' },
      content_md: '领取方式见官网'
    })
  }).then(r => r.json());
  console.log('投稿2:', sub2.success, sub2.message || sub2.error);

  const pending2 = await fetch(BASE + '/api/admin/pending', {
    headers: { 'Authorization': 'Bearer ' + TOKEN }
  }).then(r => r.json());
  const id2 = pending2.data[pending2.data.length - 1].id;

  const app = await fetch(BASE + '/api/admin/review', {
    method: 'POST', headers: { 'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ activity_id: id2, action: 'approve', main_cat: 'api', sub_cat: 'short' })
  }).then(r => r.json());
  console.log('录用:', app.success, app.message || app.error);

  // 4. 通知
  const notif = await fetch(BASE + '/api/notifications', {
    headers: { 'Authorization': 'Bearer ' + TOKEN }
  }).then(r => r.json());
  console.log('通知数:', notif.data.length, '未读:', notif.unread);
  notif.data.slice(0, 3).forEach(n => console.log('  -', n.title, '|', (n.body||'').slice(0, 30)));

  // 5. 内容页 + JSON + llms.txt
  const page = await fetch(BASE + '/content/' + id2);
  const html = await page.text();
  console.log('内容页:', page.status, '含JSON-LD:', html.includes('application/ld+json'), '含hidden-AI区块:', html.includes('data-for="ai-crawlers"'));
  const cj = await fetch(BASE + '/api/content/' + id2).then(r => r.json());
  console.log('内容JSON:', cj.success, JSON.stringify(cj.data && cj.data.extra));
  const llms = await fetch(BASE + '/llms.txt').then(r => r.text());
  console.log('llms.txt 含该条目:', llms.includes('端到端测试·短期 API 活动'));

  // 6. 清理测试数据
  const del = await fetch(BASE + '/api/admin/review', {
    method: 'POST', headers: { 'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ activity_id: id2, action: 'reject', reason: '清理测试数据' })
  }).then(r => r.json());
  console.log('清理(驳回测试数据):', del.success);
}
main().catch(e => console.error(e));
