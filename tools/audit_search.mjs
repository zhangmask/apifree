// Feed approved public rows as JSON on stdin. Never sends requests to the live site.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../dist/_worker.js';
const rows = JSON.parse(readFileSync(0,'utf8'));
const origin = 'https://rhinoloot.pages.dev';
const db = {async batch() {return [];}, prepare(sql) {
  let args;
  return {
    bind(...params) {args=params;return this;},
    async first() {return sql.includes('FROM activities a') ? rows.find(x=>x.id===args[0]) : null;},
    async all() {assert(sql.includes('FROM activities'),sql); return {results:rows};},
    async run() {}
  };
}};
const get = async path=>{
  const result=await worker.fetch(new Request(origin+path,{headers:{'User-Agent':'Mozilla/5.0'}}),{DB:db},{waitUntil(){}});
  assert.equal(result.status,200,path);
  return result.text();
};
const xml=await get('/sitemap.xml');
const paths=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1].replaceAll('&amp;','&').slice(origin.length));
assert.equal(paths.length,new Set(paths).size);
const directory=await get('/directory');
const details=rows.map(row=>'/content/'+row.id);
for(const path of details) {
  assert(paths.includes(path),path);
  assert(directory.includes('href="'+path+'"'),path);
}
const duplicates=new Map();
const issues=[];
for (const path of paths) {
  const html=await get(path);
  const canonical=html.match(/<link rel="canonical" href="([^"]+)"/)?.[1].replaceAll('&amp;','&');
  assert.equal(canonical,origin+path);
  assert(!/<meta name="robots" content="[^"]*noindex/.test(html),path);
  assert.equal([...html.matchAll(/<h1\b/g)].length,1,path);
  if (path.endsWith('?lang=en')) {
    assert(html.includes('hreflang="zh-CN"') && html.includes('hreflang="en"'),path);
    if(path.startsWith('/content/')) assert(!html.includes('"inLanguage":"zh-CN"'),path);
  }
  if (/^\/content\//.test(path)) {
    const row=rows.find(x=>x.id===Number(path.slice(9).split('?')[0]));
    if (['api','events'].includes(row.main_cat)) assert(html.includes('data-bot-gate'),path);
  }
  const title=html.match(/<title>(.+?)<\/title>/)?.[1];
  const description=html.match(/<meta name="description" content="(.+?)"/)?.[1];
  assert(title && description,path);
  if(duplicates.has(title)) issues.push([duplicates.get(title),path,'shared title']);
  duplicates.set(title,path);
  for (const m of html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/gs)) JSON.parse(m[1]);
  if(path.startsWith('/guides/') && !path.includes('?')) {
    console.log(path,[...html.matchAll(/<li><div><a href="\/content\/(\d+)"/g)].map(x=>x[1]).join(','));
  }
}
console.log('Audit',paths.length,'URLs,',details.length,'distinct records,',paths.filter(x=>/^\/content\/\d+\?lang=en$/.test(x)).length,'translations');
console.log('Missing source or summary',rows.filter(x=>!x.source_url || !(x.description?.trim()||x.ai_summary?.trim())).map(x=>x.id));
console.log('Duplicates',issues);
process.exit(0);
