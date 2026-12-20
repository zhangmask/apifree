// 洞犀 Rhinoloot · 过期状态定时任务
// 每小时把「有效时间已过」的 approved 卡片写成 expired。
// 判定口径与站点列表接口一致：deadline > valid_until > end_date；
// 只有日期按当天 23:59:59，带时分按中国时区精确到分钟。

const EFFECTIVE_END = `COALESCE(NULLIF(deadline,''), NULLIF(valid_until,''), NULLIF(end_date,''))`;
const EFFECTIVE_END_RAW = `CASE
        WHEN instr(${EFFECTIVE_END}, ' ') = 0 AND instr(${EFFECTIVE_END}, 'T') = 0
          THEN ${EFFECTIVE_END} || ' 23:59:59'
        ELSE replace(${EFFECTIVE_END}, 'T', ' ')
      END`;

// 统一换算成「北京时间、无时区的裸时间」再和 datetime('now','+8 hours') 比较。
// 带 +08:00 / Z / 其他偏移的 ISO 时间戳会被 SQLite 先转成 UTC，必须再 +8 小时还原成北京时间；
// 否则这类条目会提前 8 小时被判过期。
const EXPIRE_SQL = `
  UPDATE activities
  SET status = 'expired',
      updated_at = CURRENT_TIMESTAMP
  WHERE status = 'approved'
    AND ${EFFECTIVE_END} IS NOT NULL
    AND datetime(
      CASE
        WHEN ${EFFECTIVE_END_RAW} LIKE '%+08:00'
          THEN datetime(${EFFECTIVE_END_RAW}, '+8 hours')
        WHEN ${EFFECTIVE_END_RAW} LIKE '%Z'
          THEN datetime(${EFFECTIVE_END_RAW}, '+8 hours')
        WHEN ${EFFECTIVE_END_RAW} GLOB '*[+-][0-9][0-9]:[0-9][0-9]'
          THEN datetime(${EFFECTIVE_END_RAW}, '+8 hours')
        ELSE ${EFFECTIVE_END_RAW}
      END
    ) < datetime('now','+8 hours')
`;

export { EXPIRE_SQL };

async function runExpire(env) {
  const result = await env.DB.prepare(EXPIRE_SQL).run();
  const changed = result?.meta?.changes ?? 0;

  // 留一条运行记录，便于确认定时任务确实在跑
  await env.DB.prepare(
    `INSERT INTO cron_runs (job, ran_at, changed) VALUES ('expire', datetime('now','+8 hours'), ?)`
  ).bind(changed).run();

  console.log(JSON.stringify({ event: 'expire_run', changed, at: new Date().toISOString() }));
  return changed;
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runExpire(env));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'rhinoloot-cron' });
    }
    return new Response('rhinoloot-cron: scheduled worker, see /health\n', {
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  },
};
