export const themeTokens = `
:root {
  color-scheme: dark;
  --paper: #060D22;
  --surface: #0B1433;
  --surface-2: #101C42;
  --ink: #F3F6FB;
  --ink-2: #C5D0E8;
  --ink-3: #8E9CBD;
  --ink-4: #66749A;
  --rule: rgba(150,180,255,.22);
  --rule-soft: rgba(150,180,255,.10);
  --accent: #6C8CFF;
  --accent-strong: #A9BEFF;
  --accent-bg: #2F5BFF;
  --accent-bg-h: #1E3FCC;
  --moss: #34D399;
  --amber: #F59E0B;
  --danger: #F2788A;
  --danger-bg: #C22A45;
  --panel-blue: rgba(108,140,255,.16);
  --font: 'Inter', 'Microsoft YaHei UI', 'PingFang SC', system-ui, sans-serif;
  --mono: ui-monospace, 'IBM Plex Mono', Consolas, monospace;
  --site-mono: var(--mono);
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-7: 48px;
  --space-8: 72px;
  --radius-control: 8px;
  --radius-panel: 22px;
  --radius-dialog: 32px;
  /* 圆角标尺：外层 32px。往里每一层都遵守「内圆角 = 外圆角 − 间距」，内外共用一个圆心，
     所以同心圆角之间不会出折痕。32 − 10 = 22（面板）、32 − 20 = 12（媒体槽）、32 − 24 = 8（控件）。 */
  --radius-card: 32px;
  --radius-media: 12px;
  --radius-pill: 999px;
  /* 连续曲率：普通圆角和直边相接处有折痕，超椭圆把它抹平，接近 iOS 的圆角。
     实测 CSS 的 superellipse(n) 里 n=1 是菱形、n=2 是椭圆、越大越接近矩形，
     1.25 落在菱形和椭圆之间、比普通圆角更尖，不是 iOS 观感；squircle 才是。 */
  --corner-shape: squircle;
  --shadow-dialog: 0 24px 80px rgba(0,4,20,.7), 0 2px 5px rgba(0,4,20,.5);
  --control: 44px;
  --max-width: 1280px;
  --gutter: clamp(16px, 3.8vw, 48px);
  --ease: cubic-bezier(.2,.72,.3,1);
  /* 动效：全站只用这三条曲线 + 三档时长 */
  --ease-out: cubic-bezier(.16,1,.3,1);
  --ease-drawer: cubic-bezier(.32,.72,0,1);
  --t-fast: 150ms;
  --t-base: 240ms;
  --t-slow: 620ms;
  /* 液态玻璃：轻模糊 + 提饱和提亮（更通透），白色着色 6%~22%，
     边缘光三道（左上、右下、向内收）+ 投影控制体积感 */
  --glass: linear-gradient(180deg, rgba(255,255,255,.2), rgba(255,255,255,.115) 44%, rgba(255,255,255,.06));
  --glass-line: rgba(255,255,255,.13);
  --glass-hi: rgba(255,255,255,.3);
  --glass-glow: rgba(110,150,255,.26);
  --glass-blur: blur(2px) saturate(180%) brightness(1.06);
  /* 边缘只留一条线：inset 1px 1px 0 / inset -1px -1px 0 会在 border 往里 1px 再画一条平行线，
     和 border 叠起来就是"双线"。方向光改由卡片自己的渐变描边环提供，见 components.css。 */
  --glass-sh: inset 0 0 30px -22px rgba(255,255,255,.2), inset 0 -26px 46px -30px var(--glass-glow), 0 30px 62px -32px rgba(0,6,30,.92);
  --glass-sh-h: inset 0 0 30px -20px rgba(255,255,255,.28), inset 0 -26px 46px -24px var(--glass-glow), 0 40px 78px -30px rgba(0,6,30,.96);
  --glass-soft: linear-gradient(180deg, rgba(255,255,255,.14), rgba(255,255,255,.05));
  /* 描边环：全站玻璃面共用这一条 1px 渐变线（左上亮、右下暗），不再各写各的 */
  --glass-ring: linear-gradient(135deg, rgba(255,255,255,.5) 0%, rgba(255,255,255,.16) 38%, rgba(255,255,255,.1) 62%, rgba(255,255,255,.26) 100%);
  /* 小控件用的小号投影：卡片那套 30px 模糊对按钮 / chip 来说太大 */
  --glass-sh-s: inset 0 1px 0 rgba(255,255,255,.26), 0 10px 24px -16px rgba(0,6,30,.9);
  /* 强调色玻璃：主按钮 / 选中态。同一层玻璃换着色，不是实心色块。
     着色要贴近品牌蓝（--accent-bg #2F5BFF），太浅会糊成一块淡紫，按钮就丢了主次。 */
  --glass-accent: linear-gradient(180deg, rgba(92,134,255,.95), rgba(47,91,255,.9));
  --glass-accent-sh: inset 0 1px 0 rgba(255,255,255,.44), 0 12px 28px -14px rgba(40,70,200,.72);
  --chip: rgba(255,255,255,.06);
  --chip-line: rgba(255,255,255,.09);
}
`;

export const siteStyles = `${themeTokens}
*, *::before, *::after { box-sizing:border-box; }
html { scroll-padding-top:calc(var(--head-h, 64px) + 18px); }
/* 整页是纵向 flex：内容短的时候 main 自己撑开，页脚贴到视口底部。
   否则短页面（比如通知页）页脚会浮在半空，下面露出一整条平色带。 */
body { margin:0; min-width:0; min-height:100vh; display:flex; flex-direction:column; color:var(--ink); background:var(--paper); font:15px/1.55 var(--font); }
h1,h2,h3,p,ul,ol,dl,dd,figure { margin:0; }
h1,h2,h3 { line-height:1.15; letter-spacing:-.035em; font-weight:680; }
a { color:inherit; text-decoration:none; }
button,input,select,textarea { font:inherit; color:inherit; }
button,summary,select { cursor:pointer; }
button:disabled { cursor:default; opacity:.6; }
button { border:0; background:transparent; }
img { max-width:100%; display:block; }
:focus-visible { outline:2px solid var(--accent); outline-offset:3px; }
/* 连续曲率（超椭圆）：只在支持的浏览器上生效，不支持时静默退回普通圆角 */
@supports (corner-shape: squircle) {
  .listing-card,.radar-group,.changes-list a,.auth-card,.site-dialog,.hz-card,.listing-media,.listing-value,.listing-tile,
  .changes-thumb,.field :is(input,select,textarea),.btn,.modal-btn,.hero-search,.hero-go,.catalog-tabs-links,.empty,.key-card,
  .acct-card,.notif-item,.rv-item {
    corner-shape:var(--corner-shape);
  }
}
/* 液态玻璃折射：越靠近边缘背景偏移越多、中间保持平整；红光比蓝光偏折少，边缘形成 ±15% 色散。
   每个元素都要跑一遍 8 步 SVG 滤镜，挂在 18 个元素上会把首屏拖卡，
   所以只留给登录页那一张大卡；列表卡片走下面这条便宜的普通玻璃。 */
@supports (backdrop-filter:url(#rl-refract)) {
  .auth-card {
    -webkit-backdrop-filter:url(#rl-refract) blur(2px) saturate(180%) brightness(1.06);
    backdrop-filter:url(#rl-refract) blur(2px) saturate(180%) brightness(1.06);
  }
}
/* 交互元素默认过渡：按钮 / 链接 / 输入框不会再"瞬切"。各组件自己写的 transition 选择器更具体，会覆盖这一条。 */
button,a,input,select,textarea { transition:color var(--t-fast) var(--ease-out),background-color var(--t-fast) var(--ease-out),border-color var(--t-fast) var(--ease-out),box-shadow var(--t-base) var(--ease-out),opacity var(--t-fast) var(--ease-out),transform var(--t-fast) var(--ease-out); }
[hidden] { display:none !important; }
.wrap { width:min(100%, var(--max-width)); margin-inline:auto; padding-inline:var(--gutter); }
.muted { color:var(--ink-3); }
.mono, time { font:500 12px/1.45 var(--mono); font-variant-numeric:tabular-nums; }
.skip { position:absolute; z-index:3; left:var(--space-4); top:var(--space-4); transform:translateY(-160%); }
.skip:focus { transform:none; }
.sr-only { position:absolute; width:1px; height:1px; margin:-1px; padding:0; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
.link { color:var(--accent); font-weight:650; }
.link:hover { text-decoration:underline; text-underline-offset:4px; }
.btn, .modal-btn { display:inline-flex; align-items:center; justify-content:center; gap:var(--space-2); min-height:var(--control); padding:0 var(--space-4); border:1px solid var(--rule); border-radius:var(--radius-control); background:var(--surface); font-size:13px; font-weight:650; white-space:nowrap;
  transition:background-color var(--t-fast) var(--ease-out),border-color var(--t-fast) var(--ease-out),color var(--t-fast) var(--ease-out),box-shadow var(--t-base) var(--ease-out),transform var(--t-fast) var(--ease-out),filter var(--t-fast) var(--ease-out); }
.btn:hover { border-color:rgba(150,180,255,.38); background:var(--surface-2); }
.btn-primary,.modal-btn { color:#fff; background:var(--accent-bg); border-color:var(--accent-bg); }
.btn-primary:hover,.modal-btn:hover { color:#fff; background:var(--accent-bg-h); border-color:var(--accent-bg-h); }
/* ===== 按压反馈：按下必须"沉下去"，只变色等于没反馈 ===== */
.btn:active,.modal-btn:active,.hz-chip:active,.kp-tab:active,.review-btn:active,.catalog-tabs-links a:active,.hero-go:active,.modal-switch button:active {
  transform:translateY(1.5px) scale(.972); transition-duration:70ms; }
/* 主按钮按下时同时压暗：位移幅度小，单靠位移不够明显 */
.btn-primary:active,.modal-btn:active,.hero-go:active { filter:brightness(.88); }
.btn:focus-visible,.modal-btn:focus-visible,.hz-chip:focus-visible,.kp-tab:focus-visible,.review-btn:focus-visible,.hero-go:focus-visible {
  outline:2px solid var(--accent); outline-offset:3px; }
/* 提交中：按钮自己变成"处理中"，防连点 */
.btn[aria-busy="true"],.modal-btn[aria-busy="true"] { cursor:progress; opacity:.78; pointer-events:none; }
.icon-btn { width:var(--control); padding:0; }
.site-head { position:sticky; top:0; z-index:60; border-bottom:1px solid var(--rule); background:rgba(6,13,34,.74);
  -webkit-backdrop-filter:blur(22px) saturate(180%); backdrop-filter:blur(22px) saturate(180%);
  transition:background .3s var(--ease-out),color .3s var(--ease-out),border-color .3s var(--ease-out); }
.site-head-inner { min-height:64px; display:flex; align-items:center; gap:var(--space-5); }
/* 顶栏浮在主视觉上时更透一点，滚过去之后回到常规深色玻璃 */
.site-head.over-hero { background:rgba(6,13,34,.3); border-bottom-color:rgba(255,255,255,.1); }
.site-head.over-hero.is-light { background:rgba(6,13,34,.74); border-bottom-color:var(--rule); }
.site-head.over-hero:not(.is-light) {
  --ink:#F3F6FB; --ink-2:rgba(243,246,251,.86); --ink-3:rgba(243,246,251,.7); --ink-4:rgba(243,246,251,.55);
  --rule:rgba(255,255,255,.18); --rule-soft:rgba(255,255,255,.1);
  --surface:rgba(255,255,255,.08); --surface-2:rgba(255,255,255,.12); --paper:rgba(6,12,32,.4);
  --foreground:#F3F6FB; --muted-foreground:rgba(243,246,251,.72); --muted-bg:rgba(255,255,255,.1);
  --border:rgba(255,255,255,.18); --border-strong:rgba(255,255,255,.32); --card:rgba(255,255,255,.08);
}
.site-head.over-hero:not(.is-light) :is(.site-nav a,.locale-link,.head-link):hover,
.site-head.over-hero:not(.is-light) .site-nav a[aria-current] { color:#fff; }
.brand { display:inline-flex; align-items:center; gap:var(--space-3); flex-shrink:0; font-weight:780; font-size:19px; letter-spacing:-.04em; white-space:nowrap; }
.brand-mark { width:34px; height:34px; border-radius:9px; display:grid; place-items:center; color:white; background:var(--accent-bg); }
.brand-mark::before { width:15px; height:15px; content:''; border:1px solid currentColor; border-radius:3px; box-shadow:4px 4px 0 -1px var(--accent-bg), 4px 4px 0 currentColor; transform:rotate(-12deg) translate(-1px,-1px); }
.site-nav,.head-actions { display:flex; align-items:center; }
.site-nav { gap:var(--space-4); flex:1; }
.site-nav a,.locale-link,.head-link { color:var(--ink-2); display:inline-flex; align-items:center; min-height:var(--control); font-size:13px; white-space:nowrap; }
.site-nav a:is(:hover,[aria-current]),.locale-link:hover,.head-link:hover { color:var(--accent); }
.site-nav a[aria-current] { font-weight:700; text-decoration:underline; text-underline-offset:7px; }
.head-actions { gap:var(--space-2); margin-inline-start:auto; }
.locale-link { padding-inline:var(--space-2); font:600 12px var(--mono); }
.head-actions button, .head-actions a { position:relative; }
.notification-count { position:absolute; top:-4px; right:-4px; border-radius:10px; background:var(--accent-bg); color:white; font-size:10px; padding:0 4px; }
.site-footer { border-top:1px solid var(--rule); margin-top:0; background:var(--surface); }
.foot-inner { display:flex; justify-content:space-between; flex-wrap:wrap; gap:var(--space-4); align-items:center; padding-block:var(--space-5); }
.foot-links { display:flex; flex-wrap:wrap; gap:var(--space-5); font-size:13px; }
/* ===== 主视觉：行星地平线 ===== */
.hero { position:relative; color:#F3F6FB; background:#0A1630; margin-top:calc(var(--head-h,64px) * -1); }
.hero-cover { position:relative; overflow:hidden; isolation:isolate; height:min(100vh,960px); min-height:max(820px,52vw);
  display:flex; flex-direction:column; align-items:center; justify-content:center;
  padding:calc(var(--head-h,64px) + 20px) 0 min(30vh,300px); text-align:center;
  background:
    radial-gradient(50% 44% at 8% 74%, rgba(198,112,172,.32), transparent 72%),
    radial-gradient(46% 40% at 94% 60%, rgba(98,160,255,.36), transparent 72%),
    linear-gradient(180deg,#061033 0%,#0B2253 22%,#143A7A 48%,#1F5399 70%,#2E6DB8 88%,#3B82CC 100%); }
/* 胶片颗粒：让渐变不发"塑料光" */
.hero-cover::before { content:''; position:absolute; inset:0; z-index:1; pointer-events:none; opacity:.32; mix-blend-mode:overlay;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)'/%3E%3C/svg%3E"); }
.hero-inner { position:relative; z-index:2; display:flex; flex-direction:column; align-items:center; width:min(100%,var(--max-width)); padding-inline:var(--gutter); }
.hero-title { font-size:clamp(40px,8.4vw,160px); line-height:1.06; font-weight:700; letter-spacing:.01em; color:#fff; }
.hero-title .grad { display:block; color:#fff; }
.hero-sub { margin-top:clamp(16px,1.9vw,28px); font-size:clamp(16px,2.05vw,31px); line-height:1.45; color:rgba(255,255,255,.84); }
/* 搜索框 */
.hero-search { position:relative; display:flex; align-items:center; gap:clamp(10px,1.1vw,16px); width:min(100%,840px); height:clamp(56px,4.9vw,78px); margin-top:clamp(28px,3.6vw,52px); padding:0 8px 0 clamp(18px,2vw,30px); border-radius:clamp(16px,1.4vw,22px); background:#fff;
  box-shadow:0 40px 90px -40px rgba(0,8,30,.75), 0 0 0 1px rgba(255,255,255,.5);
  transition:box-shadow .3s var(--ease-out),transform .3s var(--ease-out); }
.hero-search:focus-within { box-shadow:0 40px 90px -40px rgba(0,8,30,.75), 0 0 0 4px rgba(150,190,255,.45); }
.hero-search svg { width:clamp(19px,1.6vw,25px); height:clamp(19px,1.6vw,25px); flex:none; color:#0D1B3E; opacity:.8; }
.hero-search input { flex:1; min-width:0; height:100%; border:0; outline:0; background:none; font-size:clamp(15px,1.5vw,23px); color:#0D1B3E; }
.hero-search input::placeholder { color:#64748B; }
.hero-search input::-webkit-search-cancel-button { -webkit-appearance:none; }
.hero-go { flex:none; height:clamp(42px,3.7vw,60px); padding:0 clamp(20px,2.4vw,38px); border-radius:calc(clamp(16px,1.4vw,22px) - 8px); font-size:clamp(14px,1.3vw,20px); font-weight:600; color:#0B1B40;
  background:linear-gradient(180deg,#D2E2FC,#A9C6F6); transition:filter .2s,transform .2s var(--ease-out); }
.hero-go:hover { filter:brightness(1.06); }
.hero-go:active { transform:scale(.97); }
/* 三项统计 */
.hero-stats { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:10px clamp(16px,2.2vw,32px); margin-top:clamp(26px,3.2vw,46px);
  font-size:clamp(14px,1.42vw,22px); color:rgba(255,255,255,.86); }
.hero-stats span { display:inline-flex; align-items:baseline; gap:8px; }
.hero-stats b { font-weight:700; color:#fff; font-variant-numeric:tabular-nums; }
.hero-stats i { width:1px; height:clamp(14px,1.25vw,20px); background:rgba(255,255,255,.3); }
/* 行星地平线：大气辉光 + 彩色边缘光 + 星体 */
.hero-sky { position:absolute; inset:0; z-index:0; pointer-events:none; }
.hero-limb { position:absolute; left:50%; top:74%; width:170vw; height:170vw; margin-left:-85vw; border-radius:50%; will-change:transform;
  transform:translate3d(calc(var(--px,0) * -18px), calc(var(--py,0) * -10px), 0); transition:transform .9s var(--ease-out); }
.hero-limb > i { position:absolute; border-radius:50%; }
.hero-glow { inset:-16%;
  background:conic-gradient(from -45deg at 50% 50%,#FF4D1A 0deg,#FF7A33 12deg,#FFB26B 26deg,#FFE9D0 38deg,#FFFFFF 45deg,#E3EEFF 52deg,#A9C9FF 62deg,#6B9DFF 75deg,#3F7DFF 90deg,#3F7DFF 360deg);
  -webkit-mask:radial-gradient(circle closest-side,transparent 0 80%,#000 86%,#000 86.6%,rgba(0,0,0,.88) 88.5%,rgba(0,0,0,.52) 91%,rgba(0,0,0,.25) 94%,rgba(0,0,0,.09) 97%,transparent 100%);
  mask:radial-gradient(circle closest-side,transparent 0 80%,#000 86%,#000 86.6%,rgba(0,0,0,.88) 88.5%,rgba(0,0,0,.52) 91%,rgba(0,0,0,.25) 94%,rgba(0,0,0,.09) 97%,transparent 100%); }
.hero-rim { inset:0; background:conic-gradient(from -45deg at 50% 50%,#FF5A22 0deg,#FF8340 12deg,#FFBA78 26deg,#FFEFDD 38deg,#FFFFFF 45deg,#E8F1FF 52deg,#B3D0FF 62deg,#76A5FF 75deg,#4A86FF 90deg,#4A86FF 360deg); }
.hero-glint { inset:auto; left:50%; top:0; width:560px; height:92px; margin:-46px 0 0 -280px; border-radius:50%;
  background:radial-gradient(closest-side,rgba(255,255,255,.9),rgba(255,255,255,0)); filter:blur(14px); opacity:.85;
  transform-origin:50% 85vw; animation:hero-glint 18s var(--ease-out) infinite; }
@keyframes hero-glint { 0%,100% { transform:rotate(-24deg); } 50% { transform:rotate(24deg); } }
.hero-body { inset:3.5px; background:radial-gradient(circle closest-side,#0A1630 0 88%,#11264C 96%,#1D3F73 100%); }
/* 滚动驱动：往下滑时主视觉"沉入地平线"（只动 transform / opacity，合成器可处理） */
@supports (animation-timeline: scroll()) {
  .hero-inner { animation:hero-out linear both; animation-timeline:scroll(root block); animation-range:0 85vh; }
  .hero-sky { animation:hero-sink linear both; animation-timeline:scroll(root block); animation-range:0 100vh; }
  .hero-cover::after { content:''; position:absolute; inset:0; z-index:1; pointer-events:none; background:#050B1E; opacity:0;
    animation:hero-dim linear both; animation-timeline:scroll(root block); animation-range:0 85vh; }
}
@keyframes hero-out { 0% { transform:none; opacity:1; } 50% { transform:translateY(-2.5vh) scale(.965); opacity:.82; } 100% { transform:translateY(-10vh) scale(.86); opacity:0; } }
@keyframes hero-sink { to { transform:translateY(18vh) scale(1.06); } }
@keyframes hero-dim { to { opacity:.62; } }
/* 标题逐字入场：模糊 + 上移，38ms 错峰 */
.hero-char { display:inline-block; opacity:0; filter:blur(14px); transform:translateY(20px); animation:hero-char-in .95s var(--ease-out) forwards; animation-delay:calc(var(--i,0) * 38ms + 140ms); }
@keyframes hero-char-in { to { opacity:1; filter:blur(0); transform:none; } }
.hero-title .grad { opacity:0; filter:blur(14px); transform:translateY(20px); animation:hero-char-in .95s var(--ease-out) .55s forwards; }
/* 截止地平线：接在主视觉之后，把「还剩多少时间」画成一条可拖动的时间轴 */
.hz { position:relative; padding-top:clamp(28px,3.4vw,48px); }
.hz-top { display:flex; align-items:center; justify-content:space-between; gap:14px 20px; flex-wrap:wrap; padding-inline:var(--gutter); }
.hz-cap { display:inline-flex; align-items:center; gap:10px; font:500 11.5px/1 var(--mono); letter-spacing:.06em; color:rgba(243,246,251,.46); }
.hz-cap b { font-weight:600; color:rgba(243,246,251,.82); }
.hz-cap i { width:1px; height:11px; background:rgba(255,255,255,.18); }
.hz-filters { display:flex; flex-wrap:wrap; gap:6px; }
.hz-chip { height:28px; padding:0 11px; border-radius:999px; font-size:12.5px; color:rgba(243,246,251,.6); border:1px solid rgba(255,255,255,.12); background:none; cursor:pointer;
  transition:color .2s,background .2s,border-color .2s,transform .2s var(--ease); }
.hz-chip:hover { color:#F3F6FB; border-color:rgba(255,255,255,.28); }
.hz-chip[aria-pressed="true"] { color:#04060C; background:#F3F6FB; border-color:#F3F6FB; font-weight:600; }
.hz-stage { position:relative; height:clamp(300px,30vw,400px); margin-top:8px; cursor:grab; touch-action:pan-y; user-select:none; -webkit-user-select:none; }
.hz-stage.drag { cursor:grabbing; }
#hz { position:absolute; inset:0; width:100%; height:100%; display:block; }
.hz-card { position:absolute; left:0; top:14px; z-index:2; width:min(300px,72vw); padding:13px 15px 14px; border-radius:20px; pointer-events:none;
  background:linear-gradient(180deg,rgba(255,255,255,.15),rgba(255,255,255,.05) 46%,rgba(255,255,255,.02)),rgba(10,16,38,.5);
  border:1px solid rgba(255,255,255,.18);
  backdrop-filter:blur(24px) saturate(170%); -webkit-backdrop-filter:blur(24px) saturate(170%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.34),inset 0 -20px 36px -26px rgba(110,150,255,.3),0 30px 60px -30px rgba(0,0,0,.95);
  opacity:0; transform:translateY(6px); transition:opacity .22s var(--ease),transform .22s var(--ease); }
.hz-card.on { opacity:1; transform:none; }
.hz-card-top { display:flex; align-items:center; justify-content:space-between; gap:8px; font:500 11px/1 var(--mono); letter-spacing:.04em; }
.hz-eta { display:inline-flex; align-items:center; gap:6px; color:#F3F6FB; }
.hz-eta i { width:6px; height:6px; border-radius:50%; background:#8FA8FF; box-shadow:0 0 10px #6C8CFF; }
.hz-eta.hot i { background:#FFD9A8; box-shadow:0 0 10px #FFB86B; }
.hz-kind { color:rgba(243,246,251,.45); }
.hz-card h3 { margin:10px 0 0; font-size:14.5px; font-weight:600; line-height:1.38; color:#F3F6FB; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.hz-card-meta { display:flex; align-items:baseline; justify-content:space-between; gap:10px; margin-top:10px; font-size:12px; color:rgba(243,246,251,.55); }
.hz-card-meta b { font:600 12.5px/1 var(--mono); color:#A9BEFF; white-space:nowrap; }
/* 底部实时跑马灯：一条细带，把主视觉和内容区隔开 */
.hero-tape { position:relative; display:flex; align-items:center; gap:14px; height:46px; border-top:1px solid rgba(255,255,255,.08); background:rgba(255,255,255,.02); }
.hero-live { flex:none; display:inline-flex; align-items:center; gap:8px; height:100%; padding-inline:var(--gutter) 16px; font:600 11px/1 var(--mono); letter-spacing:.08em; color:rgba(243,246,251,.7); border-right:1px solid rgba(255,255,255,.08); }
.hero-live i { width:6px; height:6px; border-radius:50%; background:#34D399; animation:hero-pulse 2s infinite; }
.hero-tape-track { flex:1; min-width:0; overflow:hidden; -webkit-mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent); mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent); }
.hero-tape ul { display:flex; width:max-content; margin:0; padding:0; list-style:none; animation:hero-slide 46s linear infinite; }
.hero-tape:hover ul { animation-play-state:paused; }
@keyframes hero-slide { to { transform:translateX(-50%); } }
@keyframes hero-pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:.4; transform:scale(.78); } }
.hero-tape li { display:inline-flex; align-items:center; gap:10px; padding-right:34px; font-size:12.5px; color:rgba(243,246,251,.72); white-space:nowrap; }
.hero-tape li time { font:500 11px/1 var(--mono); color:rgba(243,246,251,.42); }
.hero-tape li em { font-style:normal; font:600 11px/1 var(--mono); color:#A9BEFF; }
.hero-tape li::after { content:''; width:3px; height:3px; border-radius:50%; background:rgba(255,255,255,.22); margin-left:14px; }
kbd { color:var(--ink-3); background:var(--paper); border:1px solid var(--rule-soft); border-radius:5px; padding:2px 5px; font:500 11px var(--mono); white-space:nowrap; }
.quick-links { display:flex; flex-wrap:wrap; gap:0 var(--space-4); margin-top:var(--space-2); font-size:13px; }
.quick-links a { display:inline-flex; align-items:center; min-height:34px; color:var(--ink-2); }
.quick-links a::after { content:'↗'; margin-inline-start:var(--space-1); color:var(--ink-4); }
.quick-links a:hover { color:var(--accent); text-decoration:underline; text-underline-offset:4px; }
.section-heading { display:flex; align-items:baseline; justify-content:space-between; flex-wrap:wrap; gap:var(--space-2); }
.section-heading h2 { font-size:19px; }
.section-heading :is(a,time) { font-size:12px; }
.section-heading time { color:var(--ink-3); }
/* ===== 最近有变化：唯一的变化流入口（封面缩略图 + 两列玻璃行） ===== */
.changes { margin-top:var(--space-7); padding-top:var(--space-5); border-top:1px solid var(--rule); }
.changes-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; list-style:none; padding:0; margin-top:var(--space-4); }
.changes-list a { display:grid; grid-template-columns:112px minmax(0,1fr); gap:14px; align-items:center; padding:10px; border:1px solid var(--glass-line);
  border-radius:var(--radius-card); background:var(--glass); -webkit-backdrop-filter:var(--glass-blur); backdrop-filter:var(--glass-blur); box-shadow:var(--glass-sh);
  transition:transform var(--t-base) var(--ease-out),box-shadow var(--t-base) var(--ease-out),border-color var(--t-fast) var(--ease-out); }
.changes-list a:hover { transform:translateY(-2px); border-color:rgba(255,255,255,.2); box-shadow:var(--glass-sh-h); }
/* 封面没抓到时，缩略图退化成带分类名的色块，永远不会是一个空洞。
   原来是一整块实心分类色（紫 / 蓝），比外面的玻璃卡片抢眼太多，读起来像贴上去的色块。
   压一层深色玻璃，让它回到"玻璃上的一块内容"。 */
.changes-thumb { position:relative; display:grid; place-items:center; aspect-ratio:14/9; border-radius:22px; overflow:hidden;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.4),inset 0 -12px 18px -12px rgba(0,0,0,.45); }
.changes-thumb::before { content:''; position:absolute; inset:0; pointer-events:none;
  background:linear-gradient(180deg, rgba(6,13,34,.22), rgba(6,13,34,.58)); }
.changes-thumb i { position:relative; font-style:normal; font-size:11px; font-weight:700; letter-spacing:.04em; color:rgba(255,255,255,.94); padding-inline:6px; text-align:center; }
.changes-thumb img { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; }
.changes-body { min-width:0; display:grid; gap:4px; }
.changes-meta { display:flex; align-items:center; gap:8px; font:500 11px/1 var(--mono); color:var(--ink-3); }
.changes-meta em { font-style:normal; padding:3px 7px; border-radius:999px; background:var(--chip); border:1px solid var(--chip-line); color:var(--ink-2); }
.changes-body strong { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; overflow-wrap:anywhere; font-size:14.5px; line-height:1.35;
  transition:color var(--t-fast) var(--ease-out); }
.changes-body small { color:var(--ink-3); font-size:12px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.changes-list a:hover strong { color:var(--accent-strong); }
/* ===== 截止雷达：按"多久之后截止"分组 ===== */
.radar { margin-top:var(--space-7); padding-top:var(--space-5); border-top:1px solid var(--rule); }
.radar-groups { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:16px; margin-top:var(--space-4); }
.radar-group { padding:16px; border:1px solid var(--glass-line); border-radius:var(--radius-card); background:var(--glass);
  -webkit-backdrop-filter:var(--glass-blur); backdrop-filter:var(--glass-blur); box-shadow:var(--glass-sh); }
.radar-group h3 { display:flex; align-items:baseline; justify-content:space-between; gap:8px; margin-bottom:10px; font-size:15px; }
.radar-group h3 small { font-size:11px; font-weight:500; color:var(--ink-3); }
.radar-group ul { display:grid; gap:2px; list-style:none; padding:0; margin:0; }
.radar-row a { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:2px 10px; padding:8px 10px; border-radius:16px;
  transition:background-color var(--t-fast) var(--ease-out),transform var(--t-fast) var(--ease-out); }
.radar-row a:hover { background:var(--chip); transform:translateX(3px); }
.radar-name { grid-column:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:13.5px; font-weight:600; }
.radar-meta { grid-column:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--ink-3); font-size:11.5px; }
.radar-left { grid-column:2; grid-row:1 / span 2; align-self:center; padding:2px 8px; border-radius:999px; white-space:nowrap;
  background:var(--chip); border:1px solid var(--chip-line); font-size:11px; font-weight:600; color:var(--ink-2); }
.radar-left.urgent { color:#fff; background:var(--danger-bg); border-color:transparent; }
.radar-left.soon { color:var(--amber); background:rgba(245,158,11,.14); border-color:rgba(245,158,11,.34); }
.sponsor-panel { margin-top:var(--space-4); }
.sponsor-panel a { display:grid; gap:var(--space-2); align-items:start; min-height:var(--control); padding:var(--space-3) var(--space-4); border:1px solid var(--rule); border-radius:var(--radius-control); background:var(--surface); overflow-wrap:anywhere; }
.sponsor-panel small { color:var(--ink-3); }
.browse { position:relative; padding-top:var(--space-7); }
/* 玻璃背后放一层冷色雾：玻璃要有东西可折射，纯色底上的玻璃等于没有。
   原来这层雾只在 .browse 里，而且是蓝 / 紫 / 绿三团 —— 被玻璃的 saturate(180%) 放大 1.8 倍之后，
   同一张卡片在不同位置就是三种颜色；雷达和「最近有变化」没有这层雾，又是另一种材质。
   现在收敛成同一色相、覆盖整个内容区，所有玻璃面采样同一片底。 */
main .wrap { position:relative; }
/* 雾必须铺满整个视口宽度，不能只铺 .wrap：.wrap 最宽 1280px，
   视口更宽（或者把页面缩小）时雾会在 1280px 处齐刷刷断掉，露出一条竖直的割裂边。 */
/* 原来页脚靠 margin-top 留白，那段空白在 main 之外，雾盖不到，会在页脚上方露出一条平色分界。
   现在把留白改成 main 的 padding-bottom：雾（inset:0）能一路铺到页脚上沿。 */
main { position:relative; flex:1 0 auto; padding-bottom:var(--space-8); }
main::before { content:''; position:absolute; inset:0; z-index:-1; pointer-events:none;
  background:
    radial-gradient(62% 44% at 12% 26%, rgba(108,140,255,.2), transparent 72%),
    radial-gradient(58% 42% at 88% 54%, rgba(120,150,255,.17), transparent 72%),
    radial-gradient(60% 46% at 46% 96%, rgba(132,158,255,.15), transparent 72%); }
.hero ~ .wrap .browse { padding-top:var(--space-6); }
.browse-head { display:flex; align-items:flex-end; justify-content:space-between; gap:var(--space-4); margin-bottom:var(--space-4); }
.browse-head :is(h1,h2),.page-title { font-size:clamp(32px, 4.1vw, 54px); }
.browse-head h2 { font-size:clamp(23px, 2.6vw, 34px); }
.browse-head p { margin-top:var(--space-2); }
.catalog-tabs-links { display:flex; width:max-content; max-width:100%; overflow-x:auto; gap:var(--space-1); padding:var(--space-1); background:var(--surface-2); border-radius:999px; }
.catalog-tabs-links a { flex:none; min-height:36px; padding-inline:var(--space-3); display:inline-flex; align-items:center; border-radius:999px; color:var(--ink-3); font-size:14px; white-space:nowrap; }
.catalog-tabs-links a:is(:hover,[aria-current]) { color:#fff; background:var(--accent-bg); }
.field label { display:grid; gap:var(--space-1); color:var(--ink-2); font-size:13px; font-weight:650; }
.field :is(input,select,textarea) { display:block; width:100%; min-width:0; min-height:var(--control); padding:0 var(--space-3); border:1px solid var(--rule); border-radius:var(--radius-control); background:var(--paper); }
.field textarea { padding-block:var(--space-2); }
.filter-warning { color:var(--danger); font-size:13px; }
.chip,.badge { display:inline-flex; align-items:center; width:max-content; max-width:100%; padding:3px 8px; border-radius:5px; font-size:11px; line-height:1.5; font-weight:650; background:var(--surface-2); color:var(--accent-strong); }
.chip { background:var(--surface); border:1px solid var(--rule); color:var(--ink-2); }
.badge-ended,.badge-unverified { color:var(--ink-3); background:var(--rule-soft); }
.badge-open { color:var(--moss); background:rgba(52,211,153,.16); }
.badge-sponsor { color:var(--amber); background:rgba(245,158,11,.16); }
.results-line { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-1) var(--space-3); padding-block:var(--space-3); color:var(--ink-3); font-size:13px; }
.results-actions { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-1); }
.results-actions a,.results-actions button { font-size:12px; color:var(--accent); }
.entry-meta { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-2); color:var(--ink-3); font-size:12px; }
.pagination { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:var(--space-4); padding-top:var(--space-4); }
.pager { justify-content:center; gap:6px; padding-top:var(--space-6); }
.pager a { display:inline-flex; align-items:center; justify-content:center; min-width:34px; height:34px; padding-inline:11px; border:1px solid var(--rule); border-radius:999px; background:var(--surface); color:var(--ink-2); font-size:13px; font-variant-numeric:tabular-nums; text-decoration:none; transition:background-color .15s ease,color .15s ease,border-color .15s ease,transform .15s ease; }
.pager a:hover { color:var(--ink); border-color:var(--accent); }
.pager a:active { transform:scale(.94); }
.pager .is-current { background:var(--accent); border-color:var(--accent); color:#fff; font-weight:600; }
.pager .is-current:hover { color:#fff; }
.pager-step { color:var(--ink-3); padding-inline:14px; }
.pager-gap { display:inline-flex; align-items:center; justify-content:center; min-width:22px; height:34px; color:var(--ink-3); font-size:13px; }
.empty { padding:var(--space-6); text-align:center; border:1px solid var(--rule); border-radius:var(--radius-panel); background:var(--surface); }
.empty p { color:var(--ink-3); margin-block:var(--space-2) var(--space-4); }
.empty h3 { margin-bottom:var(--space-2); }
.reading { padding-block:var(--space-7) 0; }
.breadcrumbs { display:flex; flex-wrap:wrap; gap:var(--space-2); margin-bottom:var(--space-5); font-size:13px; color:var(--ink-3); }
.listing-reading { max-width:960px; }
.detail-head { padding-block:var(--space-2) var(--space-5); border-bottom:1px solid var(--rule); margin-bottom:var(--space-5); }
.detail-head h1 { font-size:clamp(28px,3.6vw,54px); line-height:1.12; overflow-wrap:anywhere; }
.detail-head .entry-meta { margin-block:var(--space-2) var(--space-4); }
.deck { margin-top:var(--space-4); color:var(--ink-2); font-size:17px; }
.detail-cover { margin-top:var(--space-5); border-radius:var(--radius-panel); overflow:hidden; background:var(--surface-2); }
.detail-cover img { width:100%; max-height:400px; object-fit:contain; }
.facts { display:grid; }
.facts > div { display:grid; gap:var(--space-1); padding:var(--space-2) 0; border-top:1px solid var(--rule-soft); }
.facts dt { color:var(--ink-3); font-size:12px; }
.facts dd { font-size:14px; overflow-wrap:anywhere; }
.detail-section { margin-top:var(--space-5); }
.detail-section h2 { margin-bottom:var(--space-3); font-size:23px; }
.detail-section ol { padding-inline-start:var(--space-5); list-style:decimal; }
.detail-section li + li { margin-top:var(--space-2); }
.body-md { color:var(--ink-2); overflow-wrap:anywhere; }
.body-md > :is(p,ol,ul,blockquote,pre,.table-wrap) { margin-bottom:var(--space-4); }
.body-md ol,.body-md ul { padding-inline-start:var(--space-5); }
.body-md ul { list-style:disc; }
.body-md ol { list-style:decimal; }
.body-md :is(h1,h2,h3,h4) { color:var(--ink); margin:var(--space-5) 0 var(--space-3); }
.body-md img { margin-block:var(--space-2); border-radius:var(--radius-control); }
.body-md a { color:var(--accent); text-decoration:underline; text-underline-offset:3px; }
.body-md code { background:var(--surface-2); padding:2px 4px; border-radius:4px; font-family:var(--mono); }
.body-md pre { padding:var(--space-4); background:var(--surface-2); border-radius:var(--radius-control); overflow:auto; }
.body-md pre code { padding:0; }
.body-md blockquote { border-inline-start:2px solid var(--rule); padding-inline-start:var(--space-4); }
.body-md .table-wrap { overflow:auto; }
.body-md table { width:100%; border-collapse:collapse; }
.body-md :is(th,td) { padding:var(--space-2); border-bottom:1px solid var(--rule); text-align:start; }
.tag-list { display:flex; flex-wrap:wrap; gap:var(--space-2); margin-top:var(--space-4); }
.bot-reading { max-width:820px; }
.bot-handoff { display:grid; gap:var(--space-5); }
.bot-message { white-space:pre-wrap; overflow-wrap:anywhere; color:var(--ink-2); line-height:1.7; }
.bot-message-actions { gap:var(--space-3); flex-wrap:wrap; }
.bot-message-actions span { font-size:13px; }
.bot-copy-error { margin-top:var(--space-4); }
.bot-copy-error textarea { width:100%; margin-top:var(--space-2); padding:var(--space-3); border:1px solid var(--rule); border-radius:var(--radius-control); }
.bot-developer-links { display:flex; flex-wrap:wrap; gap:var(--space-2) var(--space-4); }
.bot-developer { display:grid; gap:var(--space-3); }
.bot-developer-note { margin:0; font-size:13px; color:var(--ink-3); }
.bot-developer-text { margin:0; padding:var(--space-3) var(--space-4); border:1px solid var(--rule); border-radius:var(--radius-control);
  background:var(--chip); color:var(--ink-2); font:500 12.5px/1.6 var(--mono); white-space:pre-wrap; overflow-wrap:anywhere; }
.bot-developer-actions { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-3) var(--space-4); }
dialog { color:var(--ink); }
dialog::backdrop { background:rgba(2,6,18,.62); }
.site-dialog { width:min(100% - 32px,580px); max-height:min(90dvh,760px); padding:var(--space-5); border:1px solid var(--rule); border-radius:var(--radius-dialog); background:var(--surface); box-shadow:var(--shadow-dialog); }
.site-dialog[open] { animation:dialog-in .2s var(--ease) both; }
@keyframes dialog-in { from { opacity:0; transform:translateY(8px) scale(.99); } }
.dialog-head { display:flex; justify-content:space-between; align-items:center; gap:var(--space-4); margin-bottom:var(--space-4); }
.dialog-head h2 { font-size:20px; }
.toast { position:fixed; z-index:4; inset:auto var(--gutter) var(--space-5) auto; padding:var(--space-3) var(--space-4); border-radius:var(--radius-control); color:var(--paper); background:var(--ink); opacity:0; transform:translateY(7px); pointer-events:none; transition:opacity .2s,transform .2s; }
.toast.show { opacity:1; transform:none; }
.modal h3 { font-size:26px; margin-bottom:var(--space-2); }
.modal h3 em { color:var(--accent); font-style:normal; }
.modal-sub,.modal-switch { color:var(--ink-3); font-size:13px; margin-block:var(--space-2) var(--space-4); }
.modal-switch button,.modal-switch a { color:var(--accent); cursor:pointer; }
/* 登录页的「暂不登录」：给不想注册的人一个明确的退路，不做视觉竞争 */
.auth-skip { margin-top:calc(var(--space-1) * -1); }
.auth-skip a { color:var(--ink-3); font-weight:500; }
.auth-skip a:hover { color:var(--ink); }
.modal-btn { width:100%; margin-top:var(--space-2); }
.modal-err { color:var(--danger); margin-top:var(--space-2); }
.modal-row,.key-top,.key-meta,.key-actions { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-2); }
.modal-row .field { flex:1; min-width:115px; }
.field { margin-block:var(--space-3); }
.field label { margin-bottom:var(--space-1); }
.loading { padding:var(--space-4); color:var(--ink-3); }
.kp-bar { display:flex; align-items:center; justify-content:space-between; gap:var(--space-3); margin:var(--space-4) 0; padding:var(--space-3); background:var(--surface-2); border-radius:var(--radius-control); }
.kp-tabs { display:flex; gap:var(--space-2); flex-wrap:wrap; }
.kp-tab,.review-btn { padding:var(--space-2) var(--space-3); background:var(--surface); border:1px solid var(--rule); border-radius:var(--radius-control); min-height:36px; }
.kp-tab.active,.review-btn.approve { background:var(--accent); color:white; border-color:var(--accent); }
.review-btn.reject { color:var(--danger); }
.key-card { border:1px solid var(--rule); background:var(--surface); border-radius:var(--radius-panel); padding:var(--space-4); margin-block:var(--space-3); }
.key-card :is(code,.key-model) { overflow-wrap:anywhere; }
.key-desc,.key-meta,.key-actions { margin-top:var(--space-2); }
.key-meta,.key-desc { color:var(--ink-3); }
.key-prov { color:var(--accent-strong); font-weight:650; }
.admin-detail-tools { display:flex; gap:var(--space-2); margin-top:var(--space-5); }
/* ===== 登录页：ASCII 字符画 + 像素抖色 ===== */
.auth { position:relative; min-height:calc(100vh - var(--head-h,64px)); display:grid; align-items:center; padding-block:var(--space-7); overflow:hidden; }
.auth-art { position:absolute; inset:0; z-index:0; }
.auth-art canvas { width:100%; height:100%; display:block; }
.auth-art-cap { position:absolute; left:var(--gutter); right:var(--gutter); bottom:var(--space-4); display:flex; flex-wrap:wrap; gap:6px 18px;
  font:500 11px/1.4 var(--mono); letter-spacing:.06em; color:rgba(243,246,251,.42); }
.auth-panel { position:relative; z-index:1; width:min(100%,var(--max-width)); margin-inline:auto; padding-inline:var(--gutter); display:flex; justify-content:flex-end; }
/* 间距 24px（不是 32px）：外圆角 32 − 间距 24 = 内圆角 8，正好等于 --radius-control，
   输入框和卡片才是同心的。间距若取 32，内圆角会被算成 0。 */
.auth-card { width:min(100%,420px); padding:var(--space-5); border:1px solid var(--glass-line); border-radius:var(--radius-card);
  background:linear-gradient(180deg,rgba(255,255,255,.13),rgba(255,255,255,.045) 44%,rgba(255,255,255,.025)),rgba(6,13,34,.62);
  -webkit-backdrop-filter:blur(30px) saturate(180%); backdrop-filter:blur(30px) saturate(180%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.3),inset 0 -24px 44px -30px var(--glass-glow),0 40px 90px -36px rgba(0,6,30,.95); }
.auth-card .page-title { font-size:clamp(26px,2.6vw,34px); }
.auth-card .modal-sub { margin-block:var(--space-2) var(--space-4); }
.auth-card .modal-btn { margin-top:var(--space-4); }
/* 已登录身份条：12px 上，藏起来时不占位 */
.auth-who { margin-block:0 var(--space-3); padding:9px 12px; font-size:12px; line-height:1.5; color:var(--ink-2); border:1px solid var(--glass-line); border-radius:var(--radius-control); background:rgba(255,255,255,.06); }
.auth-who b { color:var(--ink); font-weight:650; }
.auth-who a { color:var(--accent); }

/* ===== 液态玻璃：全站只有这一种材质 =====
   配方：白色 6%~22% 着色 + 模糊 2px / 饱和 180% / 亮度 1.06 + 1px 渐变描边环 + 体积投影。
   这段放在样式表最后，是为了盖掉各组件自己写的底色 —— 在这之前搜索框是实心白、
   对话框 / 空状态 / 按钮 / 输入框是实心 surface，全站其实是三四种材质。
   描边环统一用 ::after + mask-composite 画，不用 border：border 是一条死线，渐变环才有方向光。
   corner-shape 必须 inherit：超椭圆面上，普通圆的环会陷进轮廓 6px，角上出现两条同心弧。 */
.changes-list a, .radar-group, .site-dialog, .empty, .key-card, .hero-search, .acct-card, .notif-item, .rv-item {
  position:relative; border:0; background:var(--glass);
  -webkit-backdrop-filter:var(--glass-blur); backdrop-filter:var(--glass-blur); box-shadow:var(--glass-sh); }
.sponsor-panel a, .kp-bar, .catalog-tabs-links, .btn, .modal-btn, .hz-chip, .chip, .badge, .radar-left {
  position:relative; border:0; background:var(--glass);
  -webkit-backdrop-filter:var(--glass-blur); backdrop-filter:var(--glass-blur); box-shadow:var(--glass-sh-s); }
/* input / select / textarea 是替换元素，::after 画不出来，描边环退化成 border + 内高光 */
.field :is(input,select,textarea) {
  border:1px solid var(--glass-line); background:var(--glass);
  -webkit-backdrop-filter:var(--glass-blur); backdrop-filter:var(--glass-blur);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.22), 0 10px 24px -16px rgba(0,6,30,.9); }
.changes-list a::after, .radar-group::after, .site-dialog::after, .empty::after, .key-card::after, .hero-search::after,
.acct-card::after, .notif-item::after, .rv-item::after,
.sponsor-panel a::after, .kp-bar::after, .catalog-tabs-links::after, .btn::after, .modal-btn::after, .hz-chip::after,
.chip::after, .badge::after, .radar-left::after {
  content:''; position:absolute; inset:0; padding:1px; border-radius:inherit; corner-shape:inherit; pointer-events:none;
  background:var(--glass-ring);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0); -webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0); mask-composite:exclude; }
/* 悬停：只提亮着色和投影，不换材质 */
.btn:hover, .hz-chip:hover, .catalog-tabs-links a:hover { background:var(--glass-soft); }
.btn:hover { box-shadow:var(--glass-sh-s), 0 0 0 1px rgba(150,180,255,.32); }
/* 强调色玻璃：主按钮 / 选中态。同一层玻璃换着色，不是实心色块 */
.btn-primary, .modal-btn, .hero-go, .catalog-tabs-links a[aria-current], .hz-chip[aria-pressed="true"],
.kp-tab.active, .review-btn.approve {
  color:#fff; background:var(--glass-accent); box-shadow:var(--glass-accent-sh); }
.btn-primary::after, .modal-btn::after, .hero-go::after, .catalog-tabs-links a[aria-current]::after,
.hz-chip[aria-pressed="true"]::after, .kp-tab.active::after, .review-btn.approve::after {
  background:linear-gradient(135deg, rgba(255,255,255,.62) 0%, rgba(255,255,255,.2) 40%, rgba(255,255,255,.14) 62%, rgba(255,255,255,.34) 100%); }
.btn-primary:hover, .modal-btn:hover, .hero-go:hover { background:var(--glass-accent); filter:brightness(1.08); }
/* 跳转链接不是玻璃按钮。上面那条玻璃规则给 .btn 加了 position:relative，
   把 .skip 的 position:absolute 盖掉了 —— 于是「跳到正文」留在文档流里占 44px，
   把吸顶栏和主视觉整体往下顶出一条黑带。必须在这里把定位抢回来。 */
.skip, .skip.btn { position:absolute; }
/* 状态色 chip：玻璃底 + 着色描边，不再是实心红 / 实心橙 */
.radar-left.urgent, .listing-dl em.urgent { color:#FFD6D6; background:rgba(239,68,68,.2); border-color:rgba(248,113,113,.42); }
.radar-left.soon { color:var(--amber); background:rgba(245,158,11,.16); border-color:rgba(245,158,11,.36); }
.badge-open { color:var(--moss); background:rgba(52,211,153,.16); }
.badge-sponsor { color:var(--amber); background:rgba(245,158,11,.16); }
.badge-ended, .badge-unverified { color:var(--ink-3); background:var(--chip); }
/* 搜索框：实心白改成玻璃，文字翻成浅色。
   搜索框正好压在大气辉光最亮的那一段上，纯白着色的玻璃会被冲成一团白雾、字都看不清，
   所以底下垫一层深色（和登录卡同一配方），保证对比度。 */
.hero-search { color:#F3F6FB;
  background:linear-gradient(180deg,rgba(255,255,255,.15),rgba(255,255,255,.055) 44%,rgba(255,255,255,.03)),rgba(6,13,34,.58); }
.hero-search svg { color:rgba(243,246,251,.82); }
.hero-search input { color:#F3F6FB; }
.hero-search input::placeholder { color:rgba(243,246,251,.62); }
.hero-search:focus-within { box-shadow:var(--glass-sh), 0 0 0 4px rgba(150,190,255,.38); }
.hero-go { height:clamp(42px,3.7vw,60px); padding:0 clamp(20px,2.4vw,38px); border-radius:calc(clamp(16px,1.4vw,22px) - 8px);
  font-size:clamp(14px,1.3vw,20px); font-weight:600; }
/* 页脚：整条带也是同一层玻璃 */
.site-footer { background:var(--glass-soft); }
/* Toast：实心浅色改成深色玻璃 */
.toast { color:#F3F6FB; background:rgba(6,13,34,.82); border:1px solid var(--glass-line);
  -webkit-backdrop-filter:var(--glass-blur); backdrop-filter:var(--glass-blur); box-shadow:var(--glass-sh); }
/* 详情页的领取抽屉是浮在内容上面的大面板，底下要有模糊才真的是玻璃 */
.claim-drawer, .claim-panel { -webkit-backdrop-filter:var(--glass-blur); backdrop-filter:var(--glass-blur); }
@media(max-width:960px) {
  :root { --head-h:104px; }
  .site-head-inner { flex-wrap:wrap; gap:0 var(--space-3); padding-block:var(--space-1); }
  .site-nav { order:3; flex:0 1 100%; gap:var(--space-4); overflow-x:auto; scrollbar-width:none; }
  .site-nav a { min-height:40px; }
  .radar-groups { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@media(max-width:720px) {
  .hero-cover { height:auto; min-height:0; padding-block:calc(var(--head-h,104px) + 40px) 220px; }
  .hero-limb { top:80%; }
  .hero-tape { height:42px; }
  /* 窄屏：卡片从舞台上挪到舞台下面，柱群不再被盖住 */
  .hz-stage { height:300px; }
  .hz-card { position:relative; left:auto; top:auto; width:auto; margin:12px var(--gutter) 0; opacity:1; transform:none; }
  .auth-panel { justify-content:center; }
  .auth-card { padding:var(--space-5); }
  .auth-art-cap { font-size:10px; }
  .radar-groups { grid-template-columns:minmax(0,1fr); }
  .changes-list { grid-template-columns:minmax(0,1fr); }
  .browse { padding-top:var(--space-6); }
  .detail-head { margin-bottom:var(--space-4); }
  .reading { padding-top:var(--space-5); }
  main { padding-bottom:var(--space-7); }
}
@media(max-width:450px) {
  .head-actions { gap:var(--space-1); }
  .head-actions .btn { padding-inline:var(--space-2); }
  .head-submit,.head-search kbd { display:none; }
  .brand { font-size:16px; gap:var(--space-2); }
  .brand-mark { width:28px; height:28px; }
  .site-nav { gap:var(--space-3); }
  .browse-head { align-items:flex-start; flex-direction:column; gap:var(--space-2); }
}
@media(prefers-reduced-motion:reduce) {
  /* 降级只针对会引发前庭不适的那一类（循环动画、缩放、大幅滑入）。
     淡入淡出、颜色、边框、阴影和小幅位移照常过渡——
     早先这里把 transition 全压成 .01ms，整站变成瞬切，比动效本身更难受。 */
  .site-dialog[open] { animation:none !important; }
  .toast, .toast.show { transform:none !important; }
  .hero-char, .hero-title .grad { opacity:1 !important; filter:none !important; transform:none !important; animation:none !important; }
  .hero-inner, .hero-sky, .hero-cover::after { animation:none !important; }
  .hero-limb { transform:none !important; transition:none !important; }
  .hero-tape ul, .hero-glint, .hero-live i { animation:none !important; }
  .hero-reveal { transform:none !important; }
}
/* 详情页 CTA 旁的次级提示：不挡官方入口，只说明登录能多拿什么 */
.detail-cta-login { align-self:center; font-size:13px; white-space:nowrap; }

.directory { max-width:1060px; overflow-wrap:anywhere; }
.directory h1 { margin:24px 0 12px; font-size:clamp(28px,4vw,46px); line-height:1.18; letter-spacing:-.035em; }
.directory h2 { margin:36px 0 12px; font-size:21px; }
.directory p,.directory aside { max-width:72ch; color:var(--ink-2); line-height:1.75; }
.directory aside { margin-top:20px; padding-left:16px; border-left:2px solid var(--accent); }
.guide-links { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(275px,100%),1fr)); gap:10px; margin-top:24px; }
.guide-links a,.directory-list li { display:flex; justify-content:space-between; align-items:baseline; gap:16px; }
.guide-links a { padding:18px; border:1px solid var(--rule); background:var(--surface); border-radius:14px; }
.directory a:hover,.directory a:focus-visible { color:var(--accent-strong); text-decoration:underline; }
.directory-jump { display:flex; flex-wrap:wrap; gap:16px; margin-top:28px; }
.directory section { scroll-margin-top:100px; }
.directory-list { list-style:none; margin:0; padding:0; }
.directory-list li { border-bottom:1px solid var(--rule-soft); padding:14px 0; line-height:1.55; }
.directory small { color:var(--ink-3); display:block; flex-shrink:0; font-size:13px; }
.compare-list small { margin-top:4px; }
.compare-list li div:last-child { text-align:right; max-width:40%; }
.compare-list strong { color:var(--accent-strong); font-weight:600; }
@media(max-width:640px){
  .compare-list li { display:grid; gap:6px; }
  .compare-list li div:last-child { text-align:left; max-width:none; }
}
`;
