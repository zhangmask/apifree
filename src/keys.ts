// ===== API Key 互享池模块（积分领取版）=====
// 用户分享大模型 key（兼容 OpenAI / Claude 格式），后端真实测试有效性
// 其他用户用积分领取，每个 key 最多 5 人领取，分享者自定所需积分

import { getUserFromRequest, type Env, corsHeaders, getCredits, deductCredits, addCredits } from './auth';

type KeyContext = { owner_id: number; provider: string; base_url: string; model: string; expires_at: string };

function decode(value: string) {
  return Uint8Array.from(atob(value), c => c.charCodeAt(0));
}

async function poolKey(env: Env) {
  const raw = decode(env.KEY_POOL_SECRET || '');
  if (raw.length !== 32) throw new Error('Missing key pool secret');
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function context(row: KeyContext) {
  return new TextEncoder().encode(JSON.stringify(['key_pool:v1', row.owner_id, row.provider, row.base_url, row.model, row.expires_at]));
}

async function encryptKey(env: Env, row: KeyContext, plaintext: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: context(row) },
    await poolKey(env), new TextEncoder().encode(plaintext));
  return 'v1.' + btoa(String.fromCharCode(...iv)) + '.' + btoa(String.fromCharCode(...new Uint8Array(ciphertext)));
}

async function decryptKey(env: Env, row: KeyContext & { api_key: string }) {
  const parts = row.api_key.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') throw new Error('Invalid key envelope');
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(parts[1]), additionalData: context(row) },
    await poolKey(env), decode(parts[2]));
  return new TextDecoder().decode(plaintext);
}

// ===== Key 真实测试（后端调用，绕过 CORS）=====
export async function testApiKey(
  provider: string,
  baseUrl: string,
  apiKey: string,
  model: string
): Promise<{ pass: boolean; message: string }> {
  const base = baseUrl.replace(/\/+$/, '');
  try {
    const url = new URL(base);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
        !url.hostname.includes('.') || /^(?:\[|[\d.]+$)/.test(url.hostname) || url.hostname.endsWith('.localhost')) {
      return { pass: false, message: '请使用不含凭据和查询参数的 HTTPS 服务域名' };
    }
    if (apiKey.length > 4096 || /\s/.test(apiKey)) return { pass: false, message: 'Key 格式错误' };
    if (provider === 'claude') {
      return await testClaudeKey(base, apiKey, model);
    } else {
      return await testOpenAIKey(base, apiKey, model);
    }
  } catch {
    return { pass: false, message: '服务地址无效或请求失败' };
  }
}

// OpenAI 兼容格式测试：先试 /v1/models，失败再试最小 chat completion
async function testOpenAIKey(base: string, apiKey: string, model: string): Promise<{ pass: boolean; message: string }> {
  // 方法 1: GET /v1/models（省 token）
  try {
    const res = await fetch(`${base}/v1/models`, {
      headers: { 'Authorization': `Bearer ${apiKey}` },
      redirect: 'error',
      signal: AbortSignal.timeout(10000)
    });
    if (res.ok) {
      return { pass: true, message: 'Key 有效（/v1/models 验证通过）' };
    }
    if (res.status === 401) {
      return { pass: false, message: 'Key 无效（401 未授权）' };
    }
    // 404 等其他错误，回退到 chat 测试
  } catch (e) {
    // 网络错误继续尝试 chat
  }

  // 方法 2: 最小 chat completion
  try {
    const res = await fetch(`${base}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: model || 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: 'hi' }],
        max_tokens: 1
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    });
    if (res.ok) {
      return { pass: true, message: 'Key 有效（chat completion 测试通过）' };
    }
    if (res.status === 401) {
      return { pass: false, message: 'Key 无效（401 未授权）' };
    }
    return { pass: false, message: `测试失败（HTTP ${res.status}）` };
  } catch {
    return { pass: false, message: '服务地址无效或请求失败' };
  }
}

// Claude 格式测试
async function testClaudeKey(base: string, apiKey: string, model: string): Promise<{ pass: boolean; message: string }> {
  try {
    const res = await fetch(`${base}/v1/messages`, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: model || 'claude-3-haiku-20240307',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'hi' }]
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    });
    if (res.ok) {
      return { pass: true, message: 'Key 有效（Claude messages 测试通过）' };
    }
    if (res.status === 401) {
      return { pass: false, message: 'Key 无效（401 未授权）' };
    }
    return { pass: false, message: `测试失败（HTTP ${res.status}）` };
  } catch {
    return { pass: false, message: '服务地址无效或请求失败' };
  }
}

// ===== Handler：提交 key =====
// 分享者设定 required_credits（领取所需积分，0-1000）和 max_claimers（1-5，默认5）
export async function handleKeySubmit(request: Request, env: any): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '请先登录' }, 401, request);

  const body: any = await request.json();
  const provider = String(body.provider || '').trim();
  const baseUrl = String(body.base_url || '').trim();
  const apiKey = String(body.api_key || '').trim();
  const model = String(body.model || '').trim();
  const description = String(body.description || '').trim();
  const days = Number(body.days) > 0 ? Number(body.days) : 7;
  const requiredCredits = Math.max(0, Math.min(1000, Number(body.required_credits) || 0));
  const maxClaimers = Math.max(1, Math.min(5, Number(body.max_claimers) || 5));

  if (!['openai', 'claude'].includes(provider)) {
    return json({ error: '格式仅支持 openai 或 claude' }, 400, request);
  }
  if (!baseUrl || !apiKey || !model) {
    return json({ error: '网址、Key、模型名必填' }, 400, request);
  }
  if (days < 1 || days > 7) {
    return json({ error: '存留天数 1-7 天' }, 400, request);
  }

  if (apiKey.length > 4096 || [baseUrl, model, description].some(value => value.includes(apiKey))) {
    return json({ error: '请勿在公开信息中填入 Key' }, 400, request);
  }
  const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
  const encrypted = await encryptKey(env, {
    owner_id: user.id, provider, base_url: baseUrl, model, expires_at: expiresAt
  }, apiKey);

  // 真实测试 key
  const test = await testApiKey(provider, baseUrl, apiKey, model);
  if (!test.pass) {
    return json({ error: 'Key 测试未通过：' + test.message }, 400, request);
  }

  const result = await env.DB.prepare(`
    INSERT INTO key_pool (provider, base_url, api_key, model, description, owner_id, owner_name, days, expires_at, status, test_status, test_message, required_credits, max_claimers, claimed_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 'pass', ?, ?, ?, 0)
  `).bind(provider, baseUrl, encrypted, model, description, user.id, user.username, days, expiresAt, test.message, requiredCredits, maxClaimers).run();

  // 分享奖励：成功分享一个有效 key +20 积分（鼓励分享）
  await addCredits(env, user.id, 20);

  return json({ success: true, id: result.meta.last_row_id, message: 'Key 测试通过，已加入互享池，奖励 20 积分' }, 200, request);
}

// ===== Handler：列表（遮罩 key，附剩余名额与是否已领）=====
export async function handleKeyList(request: Request, env: any): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '请先登录' }, 401, request);

  // 标记过期
  await env.DB.prepare(
    "UPDATE key_pool SET status = 'expired' WHERE status = 'active' AND datetime(expires_at) <= datetime('now')"
  ).run();

  const { results } = await env.DB.prepare(`
    SELECT id, provider, base_url, model, description, owner_id, owner_name, days, expires_at,
           status, test_status, usage_count, required_credits, max_claimers, claimed_count, created_at
    FROM key_pool
    WHERE status = 'active'
    ORDER BY created_at DESC
    LIMIT 50
  `).all();

  // 查询当前用户已领取的 key id 集合
  const claimed = await env.DB.prepare(
    'SELECT key_id FROM key_claims WHERE user_id = ?'
  ).bind(user.id).all();
  const claimedSet = new Set((claimed.results || []).map((c: any) => c.key_id));

  const data = results.map((k: any) => {
    const remain = Math.max(0, Math.ceil((new Date(k.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
    return {
      ...k,
      remain_days: remain,
      remain_slots: Math.max(0, k.max_claimers - k.claimed_count),
      is_owner: k.owner_id === user.id,
      claimed_by_me: claimedSet.has(k.id)
    };
  });

  return json({ success: true, data, count: data.length, my_credits: await getCredits(env, user.id) });
}

// ===== Handler：领取 key（扣积分、检查名额、记录、给分享者加积分）=====
export async function handleKeyClaim(request: Request, env: any, id: string): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '请先登录' }, 401, request);

  const keyId = parseInt(id);
  if (isNaN(keyId)) return json({ error: '参数错误' }, 400);
  const row = await env.DB.prepare(
    "SELECT * FROM key_pool WHERE id = ? AND status = 'active'"
  ).bind(keyId).first() as any;

  if (!row) return json({ error: 'Key 不存在或已失效' }, 404);

  // 过期检查
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await env.DB.prepare("UPDATE key_pool SET status = 'expired' WHERE id = ?").bind(row.id).run();
    return json({ error: 'Key 已过期' }, 410);
  }

  // 不能领自己的
  if (row.owner_id === user.id) {
    return json({ error: '不能领取自己分享的 Key' }, 400);
  }

  // 名额预检（快速失败；真正的并发保护靠下方原子占位）
  if (row.claimed_count >= row.max_claimers) {
    return json({ error: '领取名额已满' }, 410);
  }

  // 重复领取检查（UNIQUE(user_id, key_id) 索引兜底并发）
  const existing = await env.DB.prepare(
    'SELECT id FROM key_claims WHERE user_id = ? AND key_id = ?'
  ).bind(user.id, keyId).first();
  if (existing) {
    return json({ error: '你已经领取过这个 Key，请在"我的领取"中查看' }, 400);
  }

  // 原子占位：仅当仍有名额时 claimed_count + 1（防并发超领，丢失更新）
  const slot = await env.DB.prepare(`
    UPDATE key_pool
    SET claimed_count = claimed_count + 1,
        status = CASE WHEN claimed_count + 1 >= max_claimers THEN 'claimed_out' ELSE status END,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND status = 'active' AND claimed_count < max_claimers
  `).bind(keyId).run();
  if ((slot.meta.changes ?? 0) !== 1) {
    return json({ error: '领取名额已满或已失效' }, 410);
  }

  // 占位回滚（积分不足或重复插入时释放名额）
  const releaseSlot = (kid: number) => env.DB.prepare(`
    UPDATE key_pool
    SET claimed_count = MAX(claimed_count - 1, 0),
        status = CASE WHEN claimed_count >= max_claimers THEN 'claimed_out' ELSE 'active' END,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(kid).run();

  // 积分检查 + 扣减（原子）；失败回滚占位
  const cost = row.required_credits;
  if (cost > 0) {
    const ok = await deductCredits(env, user.id, cost);
    if (!ok) {
      await releaseSlot(keyId);
      return json({ error: `积分不足，需要 ${cost} 积分` }, 402, request);
    }
  }

  // 记录领取（UNIQUE 索引兜底：并发重复领取时插入失败，回滚占位并退款）
  try {
    await env.DB.prepare(
      'INSERT INTO key_claims (user_id, key_id, cost_credits) VALUES (?, ?, ?)'
    ).bind(user.id, keyId, cost).run();
  } catch (e) {
    await releaseSlot(keyId);
    if (cost > 0) await addCredits(env, user.id, cost);
    return json({ error: '你已经领取过这个 Key，请在"我的领取"中查看' }, 400, request);
  }

  // 给分享者加积分
  if (cost > 0) {
    await addCredits(env, row.owner_id, cost);
  }

  const fresh = await env.DB.prepare('SELECT claimed_count, max_claimers FROM key_pool WHERE id = ?').bind(keyId).first() as any;
  return json({
    success: true,
    message: `领取成功，消耗 ${cost} 积分`,
    cost,
    remaining_credits: await getCredits(env, user.id),
    // fresh.claimed_count 已包含本次领取，直接用；fallback 用 row 值减 1（回退时未加）
    remain_slots: Math.max(0, (fresh?.max_claimers ?? row.max_claimers) - (fresh?.claimed_count ?? row.claimed_count))
  });
}

// ===== Handler：查看完整 key =====
// 仅 owner 或已领取用户可看完整 key；其他人只能看遮罩
export async function handleKeyView(request: Request, env: any, id: string): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '请先登录' }, 401, request);

  const keyId = parseInt(id);
  if (isNaN(keyId)) return json({ error: '参数错误' }, 400);
  const row = await env.DB.prepare(
    'SELECT * FROM key_pool WHERE id = ?'
  ).bind(keyId).first() as any;

  if (!row) return json({ error: 'Key 不存在' }, 404);

  const isOwner = row.owner_id === user.id;
  const claim = await env.DB.prepare(
    'SELECT id FROM key_claims WHERE user_id = ? AND key_id = ?'
  ).bind(user.id, row.id).first();

  if (isOwner || claim) {
    if (!['active', 'claimed_out'].includes(row.status) || !(Date.parse(row.expires_at) > Date.now())) {
      return json({ error: 'Key 已过期或撤回' }, 410, request);
    }
    return json({
      success: true,
      data: {
        id: row.id,
        provider: row.provider,
        base_url: row.base_url,
        api_key: await decryptKey(env, row),
        model: row.model,
        description: row.description,
        owner_name: row.owner_name,
        expires_at: row.expires_at,
        required_credits: row.required_credits,
        max_claimers: row.max_claimers,
        claimed_count: row.claimed_count
      }
    });
  }

  // 未领取：返回遮罩 + 提示
  return json({
    success: false,
    error: '请先领取后再查看完整 Key',
    masked_key: '••••',
    required_credits: row.required_credits
  }, 403);
}

// ===== Handler：删除/撤回自己的 key =====
export async function handleKeyDelete(request: Request, env: any, id: string): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '请先登录' }, 401, request);

  const keyId = parseInt(id);
  if (isNaN(keyId)) return json({ error: '参数错误' }, 400);
  const row = await env.DB.prepare('SELECT owner_id FROM key_pool WHERE id = ?').bind(keyId).first() as any;
  if (!row) return json({ error: 'Key 不存在' }, 404);
  if (row.owner_id !== user.id && !user.is_admin) {
    return json({ error: '无权操作' }, 403);
  }

  await env.DB.prepare("UPDATE key_pool SET status = 'disabled' WHERE id = ?").bind(keyId).run();
  return json({ success: true, message: '已撤回' });
}

// ===== Handler：我的领取记录 =====
export async function handleKeyMyClaims(request: Request, env: any): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '请先登录' }, 401, request);

  const { results } = await env.DB.prepare(`
    SELECT c.id AS claim_id, c.cost_credits, c.created_at AS claimed_at,
           k.id AS key_id, k.provider, k.base_url, k.model, k.description,
           k.owner_name, k.expires_at, k.status AS key_status, k.required_credits,
           k.max_claimers, k.claimed_count
    FROM key_claims c
    JOIN key_pool k ON c.key_id = k.id
    WHERE c.user_id = ?
    ORDER BY c.created_at DESC
    LIMIT 50
  `).bind(user.id).all();

  return json({ success: true, data: results, count: results.length });
}

// ===== Handler：我分享的 key =====
export async function handleKeyMyShares(request: Request, env: any): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '请先登录' }, 401, request);

  const { results } = await env.DB.prepare(`
    SELECT id, provider, base_url, model, description, days, expires_at, status,
           required_credits, max_claimers, claimed_count, usage_count, created_at
    FROM key_pool
    WHERE owner_id = ?
    ORDER BY created_at DESC
    LIMIT 50
  `).bind(user.id).all();

  // 列表里遮罩 key 不返回 api_key
  return json({ success: true, data: results, count: results.length });
}

// ===== Handler：测试 key（不入库，仅测试）=====
export async function handleKeyTest(request: Request, env: any): Promise<Response> {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: '请先登录' }, 401, request);

  const body: any = await request.json();
  const provider = String(body.provider || '').trim();
  const baseUrl = String(body.base_url || '').trim();
  const apiKey = String(body.api_key || '').trim();
  const model = String(body.model || '').trim();

  if (!provider || !baseUrl || !apiKey || !model) {
    return json({ error: '参数不完整' }, 400);
  }

  const test = await testApiKey(provider, baseUrl, apiKey, model);
  return json({ success: true, ...test });
}

function json(data: any, status = 200, request?: Request): Response {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders(request ? new URL(request.url).origin : undefined) });
}
