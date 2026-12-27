// Runs inside the admin page. Only validated daily counts stay in this browser.
export const searchReportScript = String.raw`
  function searchPanel(crawlers) {
    const consoleUrl = 'https://search.google.com/search-console/';
    const property = '?resource_id=' + encodeURIComponent('https://rhinoloot.pages.dev/');
    const links = [['sitemaps','站点地图'],['index','网页索引'],['performance/search-analytics','搜索效果']]
      .map(([path,title]) => '<a class="link" target="_blank" rel="noopener noreferrer" href="'+consoleUrl+path+property+'">'+title+' ↗</a>').join(' · ');
    const google = crawlers.find(row => row.bot_name === 'Googlebot');
    const note = !google?.details ? '本期未记录到 Googlebot 成功读取详情页。' : '';
    return '<section style="margin:16px 0;padding:16px;border:1px solid var(--rule);border-radius:12px;overflow:auto">' +
      '<h3>搜索抓取与收录</h3><p class="muted">近 '+analyticsDays+' 天 · 仅统计已验证的来源，按日、来源和路径去重。抓取成功不代表收录。额度保护期间部分记录会省略。</p>' +
      analyticsTable(['来源','记录','成功读取详情页数','目录与专题网址','拒绝或出错','最近成功读取地图','最近访问'],crawlers.map(x => [
        escapeHtml(x.bot_name),x.requests,x.details,x.guides,x.failures,escapeHtml(botTime(x.sitemap_ok)),escapeHtml(botTime(x.latest))
      ])) + '<p>'+note+' <span id="mapHealth">检查站点地图中…</span></p>' +
      '<p>Google Search Console · '+links+'</p><p id="indexCounts"></p>' +
      '<label>导入「网页索引」导出包中的图表 CSV <input id="indexFile" type="file" accept=".csv,text/csv"></label>' +
      '<p class="muted">仅在当前浏览器保存每日汇总，重新导入即可更新。</p></section>';
  }

  function indexSeries(text) {
    const [header,...rows] = text.trim().replace(/"/g,'').split(/\r?\n/);
    const columns = header.split(',').map(x=>x.trim().toLowerCase());
    const indexed = columns.findIndex(x=>/^(indexed|已编入索引|已编入索引的网页|已收录)$/.test(x));
    const excluded = columns.findIndex(x=>/^(not indexed|未编入索引|未编入索引的网页|未收录)$/.test(x));
    if (!/^(date|日期)$/.test(columns[0]) || indexed < 1 || excluded < 1) throw Error();
    const series = rows.map(line=>{
      const cells = line.split(',');
      return [cells[0],cells[indexed],cells[excluded]];
    }).filter(([day,a,b])=>/^\d{4}-\d\d-\d\d$/.test(day) && /^\d{1,9}$/.test(a) && /^\d{1,9}$/.test(b));
    if (!series.length) throw Error();
    return series.sort((a,b)=>a[0].localeCompare(b[0])).slice(-120);
  }

  function mountSearchReport(host) {
    const map = host.querySelector('#mapHealth');
    const counts = host.querySelector('#indexCounts');
    const key = 'rl_search_index_v1';
    function display(series) {
      const [day,a,b] = series.at(-1);
      const old = series.find(r => Date.parse(day)-Date.parse(r[0])===7*86400000);
      counts.textContent = 'Google 报表截至 '+day+' · 已收录 '+a+' · 未收录 '+b+
        (old ? ' · 与七天前相比 '+(a-old[1] >= 0 ? '+' : '')+(a-old[1]) : '')+
        (Date.now()-Date.parse(day)>8*86400000 ? ' · 报表待更新' : '');
    }
    counts.textContent = '尚未导入收录报告，实时数据请打开「网页索引」。';
    try { display(JSON.parse(localStorage.getItem(key))); } catch {}
    host.querySelector('#indexFile').onchange = async function() {
      const file = this.files[0];
      if (!file) return;
      try {
        if (file.size>500000) throw Error();
        const series = indexSeries(await file.text());
        localStorage.setItem(key, JSON.stringify(series));
        display(series);
      } catch { toast('请检查网页索引图表 CSV 格式和本地存储权限'); }
      this.value = '';
    };
    fetch('/sitemap.xml',{credentials:'omit'}).then(async r=>{
      if (!r.ok) throw Error();
      const xml = new DOMParser().parseFromString(await r.text(),'application/xml');
      const urls = Array.from(xml.querySelectorAll('url > loc'),e=>new URL(e.textContent));
      if (!urls.length || xml.querySelector('parsererror') || urls.some(x=>x.origin!==location.origin)) throw Error();
      const details = new Set(urls.filter(x=>x.pathname.startsWith('/content/')).map(x=>x.pathname));
      map.textContent = '本站地图可读 · '+urls.length+' 个网址 · '+details.size+' 条独立内容。';
    }).catch(()=>{map.textContent = '本站地图读取异常，请检查 /sitemap.xml。';});
  }
`;
