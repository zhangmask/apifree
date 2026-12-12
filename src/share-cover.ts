import { safeUrl, type CatalogRow } from './catalog';
import type { Env } from './index';

/* 卡片封面不落地、不截图：服务端只负责「解析这条链接自己声明的封面图地址」，
   然后把地址 302 给浏览器，图片由访客自己的网络去第三方加载。
   所以这里存的都是几百字节的 JSON，R2 里不再有图片本体。 */

// Several hosts (DoraHacks and friends) answer 405/403 to the default Workers user agent.
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const PAGE_TIMEOUT_MS = 6500;
/** 解析一个页面的总预算：只抓 HTML 头部，不下载图片，几秒足够 */
const RESOLVE_BUDGET_MS = 14000;
/** 直连原站那一步最多占这么久，剩下留给存档通道 */
const DIRECT_BUDGET_MS = 7000;
/** 读存档页最多占这么久 */
const ARCHIVE_BUDGET_MS = 7000;
/** 页面只读前 256KB，og:image 基本都在 <head> 里 */
const HTML_LIMIT = 256 * 1024;
/** 解析出来的图片地址缓存多久 */
const RESOLVE_TTL_SECONDS = 7 * 24 * 3600;
/** 解析不到时多久后重试 */
const NEGATIVE_TTL_SECONDS = 30 * 60;
/** 302 自身让浏览器/边缘缓存多久，减少回源 */
const REDIRECT_MAX_AGE_SECONDS = 1800;

/** JSON 接口这条通道最多占这么久 */
const ADAPTER_BUDGET_MS = 5000;

const META_KEYS = ['og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src'];
/* favicon/icon/sprite 这类一眼是站标，直接排掉；
   「logo」不再一刀切：有些站（competehub）把比赛封面就命名成 logo_<slug>，
   排掉就永远只剩斜纹。这类留着当末位候选，最后由前端的尺寸阈值兜底。 */
/* 文档站的两类图单独排掉：
   og/docs-xxx.png 是整站共用的文档缩略（opencode 这种），跟这条福利没关系；
   docs.<host>/images/xxx.png 是文档正文里的示例截图（OVHcloud 那张参数表），铺到卡上完全看不出是什么；
   _mintlify 的动态 OG 是带签名的临时地址，签名一过期就变成破图。 */
const SKIP_URL = /(?:^data:)|(icon|avatar|sprite|favicon|placeholder|spinner|loading|badge|banner-ad|qr|og-default|share-default|default-og|assets\/defaults|archive\.org\/_static|wayback-toolbar|_mintlify|og\/docs-|og\/documentation|docs\.[a-z0-9.-]+\/images\/|social-cards\.|components\/Nav\/assets\/)|\/default-\d{3,4}\.(?:png|jpe?g|webp|gif)/i;
/* 只把 logo_xxx / logo-xxx 这种「站标 + 具体条目」当成兜底封面；paddlelogo.xxx.png 这种纯站标不要 */
const LOGO_HINT = /logo[_-][a-z0-9]/i;
/** 文件名里带尺寸的（-200-200.png、_120x90.jpg）多半是角标/图标，链上直接排掉 */
const SMALL_DIMENSION = /[-_](0?\d{1,3})x(0?\d{1,3})(?=[.\-_])/;

function previewTarget(value: string | null, base?: string) {
  if (!value) return null;
  try {
    const url = new URL(value.trim(), base);
    const host = url.hostname.replace(/\.$/, '');
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.port || url.username || url.password ||
      !host.includes('.') || /^[\d.]+$/.test(host) || /\.(?:localhost|local|internal|home\.arpa)$/.test(host)) return null;
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

/* 地址上带解析版本号：算法一换，浏览器和边缘上缓存着的旧结果（尤其是那些 404）
   立刻跟新逻辑脱钩，不用等 TTL 过期。 */
const COVER_VERSION = '11';

export function previewCoverPath(row: Pick<CatalogRow, 'id' | 'source_url'>) {
  return previewTarget(row.source_url) ? `/media/preview/${row.id}?c=${COVER_VERSION}` : null;
}

/* 解析结果缓存的键带上版本号：解析策略一换，旧结论自动失效。 */
async function cacheKeyFor(url: URL) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url.href)));
  return 'cover-url/v11/' + Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readPrefix(response: Response, limit: number, signal: AbortSignal) {
  const reader = response.body?.getReader();
  const bytes = new Uint8Array(limit);
  let size = 0;
  if (!reader) return { bytes: bytes.subarray(0, 0), truncated: false };
  // A body read can outlive the abort signal and never settle, which hangs the whole request.
  const aborted = new Promise<never>((_, reject) => {
    if (signal.aborted) reject(new DOMException('aborted', 'AbortError'));
    else signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true });
  });
  aborted.catch(() => {});
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), aborted]);
      if (done) return { bytes: bytes.subarray(0, size), truncated: false };
      if (size + value.length > limit) {
        bytes.set(value.subarray(0, limit - size), size);
        return { bytes, truncated: true };
      }
      bytes.set(value, size);
      size += value.length;
    }
  } catch {
    return { bytes: bytes.subarray(0, size), truncated: true };
  } finally {
    // Never awaited: cancel() on an already-errored stream can hang the request too.
    reader.cancel().catch(() => {});
  }
}

/* 有些站按 UA/IP 分门禁：普通浏览器 UA 被机房 IP 挡掉时，换个身份往往能拿到同一份 HTML。
   三种身份依次试，任一拿到 2xx 就停。 */
const FETCH_PROFILES: Record<string, string>[] = [
  {
    Accept: 'text/html, application/xhtml+xml',
    'User-Agent': BROWSER_UA,
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  },
  {
    Accept: 'text/html, application/xhtml+xml',
    'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  },
  {
    Accept: 'text/html, application/xhtml+xml',
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
    'Accept-Language': 'en-US,en;q=0.9',
  },
];

/** 手动跟最多两跳重定向；拿不到页面时返回 null（拿去当「解析失败」） */
async function fetchPage(url: URL, signal: AbortSignal) {
  for (const headers of FETCH_PROFILES) {
    let target = url;
    for (let remaining = 2; remaining >= 0; remaining--) {
      const response = await fetch(target, { redirect: 'manual', headers, signal }).catch(() => null);
      if (!response) break;
      if (response.ok) {
        const contentType = response.headers.get('Content-Type') || '';
        if (!/^(text\/html|application\/xhtml\+xml)(;|$)/i.test(contentType)) {
          response.body?.cancel().catch(() => {});
          return null;
        }
        return { response, url: target.href };
      }
      const status = response.status;
      await response.body?.cancel().catch(() => {});
      if (![301, 302, 303, 307, 308].includes(status)) break;
      const next = previewTarget(response.headers.get('Location'), target.href);
      if (!next) break;
      target = next;
    }
  }
  return null;
}

/** 路径里写死的小尺寸就当作图标：任一边小于 400 像素的不要 */
function isTinyPath(raw: string) {
  const match = raw.match(SMALL_DIMENSION);
  if (!match) return false;
  return Number(match[1]) < 400 || Number(match[2]) < 400;
}

function firstSrcset(value: string | null) {
  if (!value) return null;
  const first = value.split(',')[0]?.trim().split(/\s+/)[0];
  return first || null;
}

/** JSON-LD 里的 image 可能是字符串、数组或 { url } 对象，统一摊平成地址列表 */
function structuredImages(source: string) {
  const found: string[] = [];
  for (const match of source.matchAll(/"image"\s*:\s*("([^"]+)"|\[([^\]]*)\]|\{\s*"url"\s*:\s*"([^"]+)")/g)) {
    if (match[2]) found.push(match[2]);
    if (match[3]) for (const inner of match[3].matchAll(/"([^"]+)"/g)) found.push(inner[1]);
    if (match[4]) found.push(match[4]);
  }
  return found;
}

/* 解析顺序：页面自己声明的分享图（og / twitter / image_src）→ 正文里第一张像样的图。
   后者是给文档站、活动页那种不写 og 的站兜底：至少能露出页面里真正的内容图，
   而不是留一块斜纹。logo、头像、图标、1px 追踪图一律跳过。 */
async function extractCover(page: URL, budgetMs: number) {
  const signal = AbortSignal.timeout(Math.max(2000, Math.min(PAGE_TIMEOUT_MS, budgetMs)));
  const fetched = await fetchPage(page, signal).catch(() => null);
  if (!fetched) return null;
  const html = await readPrefix(fetched.response, HTML_LIMIT, signal);

  const metas = new Map<string, string>();
  const inline: string[] = [];
  let structured = '';
  await new HTMLRewriter()
    .on('head meta', {
      element(meta) {
        const key = (meta.getAttribute('property') || meta.getAttribute('name') || meta.getAttribute('itemprop') || '')
          .trim()
          .toLowerCase();
        const content = meta.getAttribute('content');
        if (!key || !content) return;
        if (META_KEYS.includes(key) && !metas.has(key)) metas.set(key, content);
        // schema.org 的 itemprop / thumbnailUrl 也是页面自己声明的图
        if ((key === 'image' || key === 'thumbnailurl') && !metas.has('itemprop:image')) metas.set('itemprop:image', content);
      },
    })
    .on('head link', {
      element(link) {
        if ((link.getAttribute('rel') || '').toLowerCase() !== 'image_src') return;
        const href = link.getAttribute('href');
        if (href && !metas.has('image_src')) metas.set('image_src', href);
      },
    })
    .on('script[type="application/ld+json"]', {
      text(chunk) {
        if (structured.length < 16000) structured += chunk.text;
      },
    })
    .on('video', {
      element(video) {
        const poster = video.getAttribute('poster');
        if (poster && inline.length < 24) inline.unshift(poster);
      },
    })
    .on('img', {
      element(img) {
        if (inline.length >= 24) return;
        const marker = `${img.getAttribute('class') || ''} ${img.getAttribute('id') || ''}`;
        if (/logo|avatar|icon|emoji|qr/i.test(marker)) return;
        const src = img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-original') ||
          firstSrcset(img.getAttribute('srcset') || img.getAttribute('data-srcset'));
        if (!src) return;
        const width = Number(img.getAttribute('width'));
        const height = Number(img.getAttribute('height'));
        if ((width && width < 240) || (height && height < 140)) return;
        inline.push(src);
      },
    })
    .transform(new Response(html.bytes, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
    .arrayBuffer();

  /* 候选分两档：图名不像站标的优先；像 logo 的（logo_<slug> 这种活动封面命名）排后面兜底；
     纯站标（paddlelogo、Cha_Logo）直接丢掉——宁可留斜纹，也不把站标当封面。 */
  const ranked: URL[] = [];
  const logos: URL[] = [];
  const consider = (raw: string) => {
    if (!raw || SKIP_URL.test(raw) || /\.svg(?:$|[?#])/i.test(raw) || isTinyPath(raw)) return;
    if (/logo|wordmark/i.test(raw) && !LOGO_HINT.test(raw)) return;
    const candidate = cleanTarget(raw, fetched.url);
    if (!candidate) return;
    /* 页面里的图常写成相对路径（/images/xxx.png），上面只测得到「/images」，测不到域名。
       拼成绝对地址后再判一次，否则 docs.<站>/images/ 这类文档配图会漏过去。 */
    if (SKIP_URL.test(candidate.href)) return;
    (LOGO_HINT.test(raw) ? logos : ranked).push(candidate);
  };
  for (const key of [...META_KEYS, 'image_src', 'itemprop:image']) consider(metas.get(key) || '');
  // JSON-LD（schema.org/Event 之类）里常带活动海报，比正文首图更贴题
  for (const raw of structuredImages(structured)) consider(raw);
  for (const raw of inline) consider(raw);
  return ranked[0] ?? logos[0] ?? null;
}

/* 只解析原页面。原站把机房 IP 挡掉（unstop 直接 403、devpost 走人机校验）时，
   再退一步去 Wayback 的存档页上找同一批标签 —— 存档里 og:image 仍然是原站的图，
   所以图还是访客浏览器直接从原站取，我们只多读了一份 HTML。 */

/** Wayback 的地址是 /web/<时间戳>/<原始地址>，取图时要把它拆回原始地址 */
const WAYBACK_PREFIX = /^https?:\/\/(?:web\.)?archive\.org\/web\/[^/]+\//i;

function cleanTarget(raw: string, base: string) {
  let value = raw.trim();
  const prefix = value.match(WAYBACK_PREFIX);
  if (prefix) {
    const rest = value.slice(prefix[0].length);
    value = /^https?:\/\//i.test(rest) ? rest : 'https://' + rest;
  }
  return previewTarget(value, base);
}

async function waybackSnapshot(page: URL) {
  const signal = AbortSignal.timeout(4500);
  const endpoint = 'https://archive.org/wayback/available?url=' + encodeURIComponent(page.href);
  const response = await fetch(endpoint, { headers: { Accept: 'application/json' }, signal }).catch(() => null);
  if (!response?.ok) {
    response?.body?.cancel().catch(() => {});
    return null;
  }
  const payload = (await response.json().catch(() => null)) as
    | { archived_snapshots?: { closest?: { available?: boolean; url?: string } } }
    | null;
  const closest = payload?.archived_snapshots?.closest;
  if (!closest?.available || !closest.url) return null;
  return previewTarget(closest.url);
}

/* 有些站点的活动页是个空壳：HTML 只有壳、一条 og 都不写，机房 IP 还会被 CloudFront 挡掉，
   但它们自己的 JSON 接口里带分享图。这类站点单独承认知，从接口里取到的仍然是原站图，
   浏览器照样直接从原站 CDN 取图，我们只多读了几百字节 JSON。 */
const UNSTOP_CDN = 'https://d8it4huxumps7.cloudfront.net/';

function unstopCover(page: URL, budgetMs: number, trace: string[]) {
  // 详情页地址末尾带数字 id：...-1800395 或 /1800395
  const id = page.pathname.match(/(?:^|\/)(?:[a-z0-9][a-z0-9-]*-)?(\d{5,})\/?$/i)?.[1];
  if (!id) {
    trace.push('unstop:no-id');
    return Promise.resolve(null);
  }
  const signal = AbortSignal.timeout(Math.max(2000, Math.min(ADAPTER_BUDGET_MS, budgetMs)));
  return (async () => {
    for (const host of ['https://unstop.com', 'https://api.unstop.com']) {
      const response = await fetch(`${host}/api/public/competition/${id}`, {
        headers: { Accept: 'application/json', 'User-Agent': BROWSER_UA },
        signal,
      }).catch(() => null);
      trace.push(`unstop:${new URL(host).hostname}:${response?.status ?? 'ERR'}`);
      if (!response?.ok) {
        response?.body?.cancel().catch(() => {});
        continue;
      }
      const payload = (await response.json().catch(() => null)) as
        | { data?: { competition?: Record<string, any> } }
        | null;
      const competition = payload?.data?.competition;
      if (!competition) continue;
      for (const raw of [
        competition?.meta_info?.sharable_image_url,
        competition?.banner?.image_url,
        competition?.banner?.path,
        competition?.banner_mobile?.image_url,
      ]) {
        if (typeof raw !== 'string' || !raw.trim()) continue;
        const absolute = /^https?:\/\//i.test(raw);
        const candidate = previewTarget(raw, absolute ? undefined : UNSTOP_CDN);
        if (candidate && !SKIP_URL.test(candidate.href)) return candidate;
        trace.push(`unstop:skip:${raw.slice(0, 60)}`);
      }
      return null;
    }
    return null;
  })();
}

/* devpost 每场比赛都是独立子域，页面被人机校验挡在门外，存档也未必有；
   但它的公开搜索接口能按子域前缀找到同一场，并给出官方缩略图。
   接口给的是 medium_square（200×200），换成 large 变成 300×300，正好能进卡片槽位。 */
async function devpostCover(page: URL, budgetMs: number, trace: string[]) {
  const slug = page.hostname.match(/^([a-z0-9-]+)\.devpost\.com$/i)?.[1];
  if (!slug || slug === 'www') return null;
  const signal = AbortSignal.timeout(Math.max(2500, Math.min(ADAPTER_BUDGET_MS, budgetMs)));
  const host = page.hostname.toLowerCase();
  // 带连字符的 slug 直接搜常常搜不到，换成空格再搜一次更稳
  const queries = [...new Set([slug.replace(/-/g, ' '), slug])];
  for (const query of queries) {
    const endpoint = 'https://devpost.com/api/hackathons?search=' + encodeURIComponent(query);
    const response = await fetch(endpoint, {
      headers: { Accept: 'application/json', 'User-Agent': BROWSER_UA },
      signal,
    }).catch(() => null);
    trace.push(`devpost:${query}:${response?.status ?? 'ERR'}`);
    if (!response?.ok) {
      response?.body?.cancel().catch(() => {});
      continue;
    }
    const payload = (await response.json().catch(() => null)) as { hackathons?: Record<string, any>[] } | null;
    const match = (payload?.hackathons || []).find((item) => {
      try {
        return new URL(String(item.url)).hostname.toLowerCase() === host;
      } catch {
        return false;
      }
    });
    const thumb = String(match?.thumbnail_url || '').replace(/^\/\//, 'https://');
    // 接口对没设封面的比赛会给站内兜底占位图，宁可不给
    if (!thumb || SKIP_URL.test(thumb)) continue;
    const large = thumb.replace(/medium_square(\.\w+)$/i, 'large$1');
    if (large !== thumb) {
      const probe = await fetch(large, { method: 'HEAD', signal }).catch(() => null);
      probe?.body?.cancel().catch(() => {});
      if (probe?.ok) return previewTarget(large);
    }
    return previewTarget(thumb);
  }
  return null;
}

/** 认识的站点走接口；没登记的走通用解析 */
const SITE_ADAPTERS: {
  host: RegExp;
  cover: (page: URL, budgetMs: number, trace: string[]) => Promise<URL | null>;
}[] = [
  { host: /(?:^|\.)unstop\.com$/i, cover: unstopCover },
  { host: /(?:^|\.)devpost\.com$/i, cover: devpostCover },
];

async function resolveCover(page: URL, budgetMs: number, trace: string[]) {
  const adapter = SITE_ADAPTERS.find(entry => entry.host.test(page.hostname));
  if (adapter) {
    const fromApi = await adapter.cover(page, budgetMs, trace).catch(() => null);
    if (fromApi) return fromApi;
  }
  const direct = await extractCover(page, Math.min(budgetMs, DIRECT_BUDGET_MS)).catch(() => null);
  trace.push(`direct:${direct ? 'hit' : 'miss'}`);
  if (direct) return direct;
  const snapshot = await waybackSnapshot(page).catch(() => null);
  trace.push(`wayback:${snapshot ? 'hit' : 'miss'}`);
  if (!snapshot) return null;
  const archived = await extractCover(snapshot, Math.min(budgetMs, ARCHIVE_BUDGET_MS)).catch(() => null);
  trace.push(`archive:${archived ? 'hit' : 'miss'}`);
  return archived;
}

async function readCached(env: Pick<Env, 'MEDIA'>, key: string) {
  const object = await env.MEDIA.get(key);
  if (!object) return null;
  const age = Math.round((Date.now() - object.uploaded.getTime()) / 1000);
  const text = await object.text();
  let image: string | null = null;
  try {
    image = (JSON.parse(text) as { image?: string | null }).image ?? null;
  } catch {
    image = null;
  }
  return { image, age };
}

function redirectTo(image: URL) {
  return new Response(null, {
    status: 302,
    headers: { Location: image.href, 'Cache-Control': `public, max-age=${REDIRECT_MAX_AGE_SECONDS}` },
  });
}

function missing(cacheSeconds: number) {
  return new Response(null, { status: 404, headers: { 'Cache-Control': `public, max-age=${cacheSeconds}` } });
}

export async function servePreviewCover(env: Pick<Env, 'DB' | 'MEDIA'>, id: number) {
  const row = await env.DB.prepare(`SELECT source_url, cover_image FROM activities
    WHERE id = ? AND status IN ('approved', 'expired')`).bind(id).first<Pick<CatalogRow, 'source_url' | 'cover_image'>>();
  // 有自己上传的封面时页面会直接用它，这里不必再解析
  if (!row || safeUrl(row.cover_image, true)) return missing(60);
  const page = previewTarget(row.source_url);
  if (!page) return missing(60);

  const key = await cacheKeyFor(page);
  const cached = await readCached(env, key);
  if (cached) {
    if (cached.image) {
      const target = previewTarget(cached.image);
      if (target && cached.age < RESOLVE_TTL_SECONDS) return redirectTo(target);
    } else if (cached.age < NEGATIVE_TTL_SECONDS) {
      return missing(Math.min(NEGATIVE_TTL_SECONDS - cached.age, 300));
    }
  }

  const trace: string[] = [];
  const resolved = await resolveCover(page, RESOLVE_BUDGET_MS, trace).catch(() => null);
  const payload = JSON.stringify({ image: resolved?.href ?? null, page: page.href, at: Date.now(), trace });
  await env.MEDIA.put(key, payload, { httpMetadata: { contentType: 'application/json' } });
  if (resolved) return redirectTo(resolved);
  return missing(300);
}
