import ipaddr from 'ipaddr.js';

// Match only against Cloudflare-supplied metadata and provider-owned IP ranges.
// Never make an allow decision based on a request header identifying a bot.
const google = 'https://developers.google.com/static/crawling/ipranges/';
const providers: [RegExp, string][] = [
  [/Googlebot|GoogleOther|Google-InspectionTool/i, google + 'common-crawlers.json'],
  [/Google-Site-Verification/i, google + 'user-triggered-fetchers-google.json'],
  [/bingbot/i, 'https://www.bing.com/toolbox/bingbot.json'],
  [/OAI-SearchBot/i, 'https://openai.com/searchbot.json'],
];
type Network = ReturnType<typeof ipaddr.parseCIDR>;
const lists = new Map<string, { expires: number; networks: Network[] }>();
const verified = new WeakSet<Request>();

export function verifiedCrawler(request: Request) {
  const signals = request.cf?.botManagement as { verifiedBot?: boolean } | undefined;
  return verified.has(request) || signals?.verifiedBot === true ||
    request.cf?.verifiedBotCategory === 'Search Engine Crawler';
}

export async function verifySearch(request: Request) {
  if (verifiedCrawler(request)) return true;
  const ua = request.headers.get('User-Agent') || '';
  const url = providers.find(([pattern]) => pattern.test(ua))?.[1];
  const ip = request.headers.get('CF-Connecting-IP');
  if (!url || !ip || !ipaddr.isValid(ip)) return false;
  let list = lists.get(url);
  if (!list || list.expires <= Date.now()) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000), cf: { cacheTtl: 3600, cacheEverything: true } });
      if (!r.ok) throw new Error('Provider list unavailable');
      const { prefixes } = await r.json<{prefixes: {ipv4Prefix?: string; ipv6Prefix?: string}[]}>();
      const networks = prefixes.map(p => ipaddr.parseCIDR(p.ipv4Prefix || p.ipv6Prefix || ''));
      if (!networks.length) throw new Error('Empty network list');
      list = { networks, expires: Date.now() + 3600_000 };
    } catch {
      // Negative cache bounds retries. Unverified requests remain subject to normal limits.
      list = { networks: [], expires: Date.now() + 60_000 };
    }
    lists.set(url, list);
  }
  const address = ipaddr.process(ip);
  if (!list.networks.some(([network, bits]) => network.kind() === address.kind() && address.match(network, bits))) return false;
  verified.add(request);
  return true;
}
