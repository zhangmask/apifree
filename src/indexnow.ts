const siteOrigin = 'https://rhinoloot.pages.dev';
// Public ownership key, served verbatim at /<key>.txt.
export const indexKey = '2da8819bc27911e776180db9d6771610';
export const bingCode = '2ADB568E8D0F385D02D31981226EF498';

export async function submitChanges(ids: number[]) {
  const urls = [...new Set(ids)].filter(id => Number.isSafeInteger(id) && id > 0)
    .map(id => siteOrigin + '/content/' + id);
  if (!urls.length) return;
  urls.push(siteOrigin + '/', siteOrigin + '/browse');
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(siteOrigin).hostname, key: indexKey, urlList: urls }),
    signal: AbortSignal.timeout(10000),
  });
  if (![200, 202].includes(response.status)) throw new Error('IndexNow HTTP ' + response.status);
  console.log('IndexNow', response.status, urls.length, 'URLs');
}

export function notifyIndex(ctx: ExecutionContext, request: Request, ...ids: number[]) {
  if (new URL(request.url).origin !== siteOrigin) return;
  ctx.waitUntil(submitChanges(ids).catch(error => console.error('IndexNow', ids, error)));
}
