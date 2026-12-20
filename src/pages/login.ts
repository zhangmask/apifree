import { getLocale, wording } from '../catalog';
import { escapeHtml as esc, renderSitePage, siteHref } from './site';

/**
 * 登录页的 ASCII + 像素抖色主视觉。
 * 源图是运行时画出来的行星地平线（和首页主视觉同一套），再交给两条通道采样：
 *   ASCII  —— 按格子亮度挑字符，字符大小 = size，字符间距 = gap
 *   Dither —— 有序抖色（Bayer 4×4），点的大小跟着亮度走
 * 四个参数都可用 URL 覆盖，方便现场调：?ascii=遮罩,暗部强度,大小,间距&dither=遮罩,采样长度,大小,间距
 */
export const authArtScript = String.raw`
  (function authArt() {
    const cv = document.getElementById('authArt');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    /* 默认参数按需求给定：ASCII 90/100/37/0，Dither 88/100/15/0 */
    const DEFAULTS = { ascii: [90, 100, 37, 0], dither: [88, 100, 15, 0] };
    const parse = (raw, fallback) => {
      if (!raw) return fallback;
      const nums = raw.split(',').map(Number);
      if (nums.length !== 4 || nums.some(n => !Number.isFinite(n))) return fallback;
      return nums;
    };
    const q = new URLSearchParams(location.search);
    const A = parse(q.get('ascii'), DEFAULTS.ascii);
    const D = parse(q.get('dither'), DEFAULTS.dither);
    const ASCII = { mask: A[0], dark: A[1], size: A[2], gap: A[3] };
    const DITHER = { mask: D[0], sample: D[1], size: D[2], gap: D[3] };

    const RAMP = ' .:-=+*#%@';
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* 源图：行星地平线。弧线压在左侧 1/3，避开右边的表单卡。
       t（秒）驱动整幅画面：星空漂移、流星、行星自转（地表光点横移）、晨光呼吸 */
    const STARS = [];
    for (let i = 0; i < 90; i++) STARS.push({
      x: (i * 0.6180339887) % 1, y: ((i * 0.7548776662) % 1) * 0.62,
      s: 0.7 + ((i * 0.37) % 1) * 1.9, p: (i * 1.7) % 6.283, v: 0.5 + ((i * 0.29) % 1)
    });
    const LIGHTS = [];
    for (let i = 0; i < 46; i++) LIGHTS.push({
      lat: 0.04 + ((i * 0.618) % 1) * 0.24, sp: 0.035 + ((i * 0.37) % 1) * 0.06,
      s: 2 + ((i * 0.53) % 1) * 4.5, a: 0.35 + 0.45 * ((i * 0.71) % 1)
    });
    function buildSource(w, h, t) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#02061A'); sky.addColorStop(0.35, '#081B48'); sky.addColorStop(0.72, '#1E4E96'); sky.addColorStop(1, '#3B82CC');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);

      /* 星空：整体缓慢漂移 + 各自闪烁 */
      for (const s of STARS) {
        const tw = 0.5 + 0.5 * Math.sin(t * 1.3 + s.p);
        const x = ((s.x + t * 0.006 * s.v) % 1) * w;
        g.fillStyle = 'rgba(214,230,255,' + (0.2 + 0.65 * tw) + ')';
        g.fillRect(x, s.y * h, s.s, s.s);
      }

      /* 流星：两条错开的周期线 */
      for (let k = 0; k < 2; k++) {
        const ph = (t * 0.21 + k * 0.5) % 1;
        if (ph > 0.34) continue;
        const p = ph / 0.34;
        const sx = w * (0.1 + k * 0.48) + p * w * 0.55, sy = h * (0.04 + k * 0.11) + p * h * 0.24;
        const len = 110 * (1 - p * 0.35);
        const sg = g.createLinearGradient(sx - len, sy - len * 0.45, sx, sy);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(255,255,255,.95)');
        g.strokeStyle = sg; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(sx - len, sy - len * 0.45); g.lineTo(sx, sy); g.stroke();
      }

      const R = w * 0.56;
      const cx = w * (0.3 + 0.05 * Math.sin(t * 0.16)) ;
      const cy = h * 0.74 + R + h * 0.012 * Math.sin(t * 0.23);
      const breathe = 1 + 0.055 * Math.sin(t * 0.5);
      const glow = g.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.12 * breathe);
      glow.addColorStop(0, 'rgba(255,255,255,0)');
      glow.addColorStop(0.36, 'rgba(255,196,140,1)');
      glow.addColorStop(0.56, 'rgba(255,255,255,1)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, R * 1.12 * breathe, 0, Math.PI * 2); g.fill();
      const body = g.createRadialGradient(cx, cy, R * 0.5, cx, cy, R);
      body.addColorStop(0, '#050C24'); body.addColorStop(0.9, '#081636'); body.addColorStop(1, '#16325E');
      g.fillStyle = body; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();

      /* 自转：地表光点贴着弧面横向流过，只画在行星圆盘里 */
      g.save();
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
      for (const L of LIGHTS) {
        const y = cy - R + R * L.lat;
        const x = ((L.sp * t + L.lat * 7.3) % 1) * w * 1.7 - w * 0.35;
        g.fillStyle = 'rgba(255,212,168,' + L.a + ')';
        g.fillRect(x, y, L.s, L.s);
      }
      /* 一条贴着弧顶的云带，跟着自转方向走 */
      for (let i = 0; i < 3; i++) {
        const bx = ((t * 0.02 + i * 0.37) % 1) * w * 1.8 - w * 0.4;
        g.fillStyle = 'rgba(150,190,255,' + (0.10 + 0.04 * i) + ')';
        g.fillRect(bx, cy - R + R * (0.1 + i * 0.07), w * 0.32, 4 + i * 2);
      }
      g.restore();
      return c;
    }

    /* 区域平均亮度，0..1 */
    function lum(data, sw, x0, y0, x1, y1, step) {
      let sum = 0, n = 0;
      for (let y = y0; y < y1; y += step) {
        for (let x = x0; x < x1; x += step) {
          const i = (y * sw + x) * 4;
          sum += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
          n++;
        }
      }
      return n ? sum / n / 255 : 0;
    }

    let W = 0, H = 0, dpr = 1, src = null, data = null;

    function build() {
      const box = cv.parentElement.getBoundingClientRect();
      W = Math.max(320, Math.round(box.width));
      H = Math.max(320, Math.round(box.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      src = buildSource(W, H, 0);
      data = src.getContext('2d').getImageData(0, 0, W, H).data;
    }

    function render(t) {
      const sec = (t || 0) / 1000;
      /* 源图也用量化后的时间：整幅画面一起一格一格地跳，而不是底图平滑漂移 */
      const tq = Math.floor(sec * 8) / 8;
      src = buildSource(W, H, tq);
      data = src.getContext('2d').getImageData(0, 0, W, H).data;
      ctx.fillStyle = '#060D22';
      ctx.fillRect(0, 0, W, H);

      /* ---- Dither 层：有序抖色 ----
         粒子严格钉在格点上、居中、边长不超过格子 → 永远不会互相重叠。
         边长只取 4 档，时间量化到 8 步/秒 → 整片像素像逐帧动画一样一格一格地跳，
         而不是连续蠕动。 */
      const ds = DITHER.size + DITHER.gap;
      const half = Math.max(1, Math.round(ds * (DITHER.sample / 100) / 2));
      const LEVELS = 6;
      for (let y = 0; y < H; y += ds) {
        for (let x = 0; x < W; x += ds) {
          const v = lum(data, W, Math.max(0, x - half), Math.max(0, y - half), Math.min(W, x + half), Math.min(H, y + half), 2);
          const gx = (x / ds) | 0, gy = (y / ds) | 0;
          const hsh = (Math.imul(gx, 73856093) ^ Math.imul(gy, 19349663)) >>> 0;
          const rnd = (hsh % 1000) / 1000;
          const th = (BAYER[(gy & 3) * 4 + (gx & 3)] + 0.5) / 16;
          const q = Math.max(0, Math.min(LEVELS, Math.floor(v * LEVELS + th))) / LEVELS;
          /* 每颗粒子自己的闪烁 + 一道斜向扫过整片的波，都用量化后的时间 */
          const tw = 0.5 + 0.5 * Math.sin(tq * (1.1 + rnd * 2.4) + (hsh % 628) / 100);
          const wave = 0.5 + 0.5 * Math.sin(gx * 0.17 + gy * 0.29 - tq * 1.9);
          const qq = Math.min(1, q * (0.62 + 0.5 * tw + 0.38 * wave) + 0.07);
          /* 边长量化成 4 档，封顶一个格子 */
          const side = Math.min(ds, Math.max(2, Math.round(ds * 0.25 * Math.ceil(qq * 4))));
          ctx.fillStyle = 'rgba(108,140,255,' + (DITHER.mask / 100 * (0.2 + 0.62 * qq)) + ')';
          ctx.fillRect(x + (ds - side) / 2, y + (ds - side) / 2, side, side);
        }
      }

      /* ---- ASCII 层 ---- */
      const as = ASCII.size + ASCII.gap;
      ctx.font = '600 ' + ASCII.size + 'px ui-monospace, "IBM Plex Mono", Menlo, Consolas, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let y = 0; y < H; y += as) {
        for (let x = 0; x < W; x += as) {
          const raw = lum(data, W, x, y, Math.min(W, x + as), Math.min(H, y + as), 3);
          /* 暗部采样强度：把亮度曲线往暗部压，暗的地方更黑、亮的地方更跳 */
          const v = Math.pow(raw, 1 + ASCII.dark / 100 * 0.9);
          const ch = RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
          if (ch === ' ') continue;
          ctx.fillStyle = 'rgba(214,228,255,' + (ASCII.mask / 100) + ')';
          ctx.fillText(ch, x + as / 2, y + as / 2);
        }
      }

      /* 扫描线 + 暗角：把两块像素压进同一个"显示器"里 */
      ctx.fillStyle = 'rgba(4,8,22,.3)';
      for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
      const vg = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.45, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(4,8,22,0)'); vg.addColorStop(1, 'rgba(4,8,22,.78)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

      /* 刷新光带已按要求去掉：动效全部交给粒子层 */
    }

    build(); render(0);
    let ro = null;
    if ('ResizeObserver' in window) {
      let pending = 0;
      ro = new ResizeObserver(() => { clearTimeout(pending); pending = setTimeout(() => { build(); render(0); }, 120); });
      ro.observe(cv.parentElement);
    }
    /* 背景一律动起来，不看 prefers-reduced-motion：这层是纯装饰的字符画，
       运动只有行星缓慢横移、星点闪烁和一条慢光带，没有快速闪烁和大位移。
       帧率自适应：一次重绘超过 9ms 就降帧，低于 4ms 就升帧，范围 8~24fps。 */
    {
      let fps = 16, acc = 1e9, last = 0;
      const loop = ts => {
        acc += ts - last; last = ts;
        if (acc >= 1000 / fps) {
          acc = 0;
          const t0 = performance.now();
          render(ts);
          const cost = performance.now() - t0;
          if (cost > 9) fps = Math.max(8, fps - 2);
          else if (cost < 4) fps = Math.min(24, fps + 1);
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
  })();
`;

const authFormScript = String.raw`
  (function authForm() {
    const form = document.getElementById('authForm');
    if (!form) return;
    const mode = form.dataset.mode;
    const verify = mode === 'verify';
    const next = form.dataset.next || '/';
    const err = document.getElementById('authErr');
    const btn = form.querySelector('.modal-btn');
    const t = (zh, en) => document.documentElement.lang === 'en' ? en : zh;
    const busy = on => {
      if (!btn) return;
      if (on) { btn.setAttribute('aria-busy', 'true'); btn.dataset.label = btn.textContent; btn.textContent = t('处理中…', 'Working…'); }
      else { btn.removeAttribute('aria-busy'); if (btn.dataset.label) btn.textContent = btn.dataset.label; }
    };
    /* 已经登录的人再来这一页：直接把当前身份摆出来，省得他以为登录没生效又填一遍 */
    const who = document.getElementById('authWho');
    try { localStorage.removeItem('apifree_token'); } catch {}
    if (who) {
      fetch('/api/auth/me').then(r => r.json()).then(r => {
        if (!r.success) return;
        who.textContent = '';
        who.appendChild(document.createTextNode(t('已登录为 ', 'Signed in as ')));
        const name = document.createElement('b');
        name.textContent = '@' + (r.user.username || '');
        who.appendChild(name);
        who.appendChild(document.createTextNode(' · '));
        const go = document.createElement('a');
        go.href = next; go.textContent = t('继续', 'Continue');
        who.appendChild(go);
        who.appendChild(document.createTextNode(' · '));
        const out = document.createElement('a');
        out.href = '#';
        out.textContent = t('换个账号', 'Switch account');
        out.addEventListener('click', async e => {
          e.preventDefault();
          const res = await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
          if (!res?.ok) { err.textContent = t('退出失败，请重试', 'Sign out failed. Try again.'); return; }
          who.hidden = true;
        });
        who.appendChild(out);
        who.hidden = false;
      }).catch(() => {});
    }
    const panel = document.getElementById('puzzle');
    const slider = document.getElementById('puzzleSlider');
    const refresh = document.getElementById('puzzleRefresh');
    const strip = document.getElementById('puzzleStrip');
    const name = document.getElementById('regName');
    const email = document.getElementById('regEmail');
    let puzzle;
    function resetPuzzle() {
      puzzle = null;
      if (panel) panel.hidden = true;
    }
    function showPuzzle(data) {
      puzzle = data;
      slider.max = String(data.steps);
      slider.value = '0';
      strip.style.width = ((data.visible + data.steps) * 100 / data.visible) + '%';
      strip.style.transform = 'translateX(0)';
      strip.src = data.image;
      const goal = document.getElementById('puzzleGoal');
      goal.textContent = t('拖动至框内恰好有 ' + data.stars + ' 颗星和 ' + data.rings + ' 个圆环',
        'Slide to show exactly ' + data.stars + (data.stars === 1 ? ' star and ' : ' stars and ') +
        data.rings + (data.rings === 1 ? ' ring' : ' rings'));
      panel.hidden = false;
      slider.focus();
    }
    if (panel) {
      email?.addEventListener('input', resetPuzzle);
      slider.addEventListener('input', () => {
        strip.style.transform = 'translateX(-' + (Number(slider.value) * 100 / (puzzle.steps + puzzle.visible)) + '%)';
      });
      async function refreshPuzzle() {
        if (btn.hasAttribute('aria-busy')) return;
        const address = email?.value.trim() || '';
        busy(true);
        err.textContent = '';
        try {
          const r = await fetch('/api/auth/' + mode, {
            method:'POST', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({ email:address, refresh_captcha:true })
          }).then(res => res.json());
          if (email && address !== email.value.trim()) return;
          if (r.captcha) showPuzzle(r.captcha);
          else err.textContent = r.error || t('请稍后重试', 'Try again later.');
        } catch { err.textContent = t('换图失败，请重试', 'Unable to refresh. Try again.'); }
        finally { busy(false); }
      }
      refresh.addEventListener('click', refreshPuzzle);
      if (verify) refreshPuzzle();
    }
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (btn && btn.getAttribute('aria-busy') === 'true') return;
      err.textContent = '';
      const body = verify ? {} : mode === 'register'
        ? { username: name.value.trim(), email: email.value.trim(), password: document.getElementById('regPw').value }
        : { email: document.getElementById('loginEmail').value.trim(), password: document.getElementById('loginPw').value };
      if (puzzle) {
        if (!Number(slider.value)) {
          err.textContent = t('请先拖动滑块', 'Move the slider first.');
          slider.focus();
          return;
        }
        body.captcha = { id:puzzle.id, proof:puzzle.proof, position:Number(slider.value) };
      }
      busy(true);
      try {
        const r = await fetch(location.origin + '/api/auth/' + mode, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        }).then(r => r.json());
        if (r.success) {
          location.href = next;
        } else if (r.captcha && (verify || (mode === 'register' && email.value.trim() === body.email))) {
          showPuzzle(r.captcha);
          if (r.error === 'captcha_invalid') err.textContent = t('验证未通过或已过期，请试试新图。', 'That did not match or expired. Try the new image.');
        } else {
          resetPuzzle();
          err.textContent = r.error || t('操作失败', 'Failed');
        }
      } catch (e) { err.textContent = t('网络错误', 'Network error'); }
      finally { busy(false); }
    });
  })();
`;

export function getLoginPage(url: URL) {
  const locale = getLocale(url);
  const t = (zh: string, en: string) => wording(locale, zh, en);
  const verify = url.pathname === '/verify';
  const register = !verify && url.searchParams.get('mode') === 'register';
  const rawNext = url.searchParams.get('next') || '';
  /* next 只允许站内相对路径，防止被拿去当开放重定向跳板 */
  const next = /^\/(?!\/)/.test(rawNext) && !/[\\\x00-\x1f]/.test(rawNext) ? rawNext : siteHref('/', locale);
  const switchHref = verify ? siteHref('/login?next=' + encodeURIComponent(next),locale) : siteHref(register ? '/login' : '/login?mode=register', locale) + (rawNext ? '&next=' + encodeURIComponent(rawNext) : '');
  const fields = verify ? '' : register
    ? `<div class="field"><label for="regName">${t('用户名', 'Username')}</label><input id="regName" autocomplete="username" required></div>
       <div class="field"><label for="regEmail">${t('邮箱', 'Email')}</label><input type="email" id="regEmail" autocomplete="email" required></div>
       <div class="field"><label for="regPw">${t('密码', 'Password')}</label><input type="password" id="regPw" autocomplete="new-password" minlength="8" required placeholder="${t('至少 8 位', '8 characters or more')}"></div>`
    : `<div class="field"><label for="loginEmail">${t('邮箱', 'Email')}</label><input type="email" id="loginEmail" autocomplete="username" required autofocus></div>
       <div class="field"><label for="loginPw">${t('密码', 'Password')}</label><input type="password" id="loginPw" autocomplete="current-password" required></div>`;
  const debug = url.searchParams.get('debug') === '1';
  const body = `<section class="auth">
    <style>
      /* 这一页本身就在做登录：顶栏的搜索框和「登录」按钮是多余的 */
      body:has(.auth) [data-widget="search"], body:has(.auth) #authBtn { display:none; }
      .auth-panel, .auth-card, #puzzle { min-width:0; }
      #puzzle { margin-top:14px; font-size:13px; }
      .puzzle-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }
      #puzzleRefresh { border:0; background:none; color:#93cdff; padding:5px 0 5px 4px; cursor:pointer; white-space:nowrap; }
      .puzzle-frame { overflow:hidden; border-radius:10px; border:1px solid var(--glass-line); background:#0c1931; }
      #puzzleStrip { display:block; max-width:none; height:auto; transition:transform 100ms ease-out; }
      #puzzleSlider { display:block; width:100%; margin:0; height:40px; accent-color:#ffae56; cursor:ew-resize; }
      #puzzleHelp { font-size:12px; color:var(--ink-2); }
      @media (prefers-reduced-motion: reduce) { #puzzleStrip { transition:none; } }
    </style>
    <div class="auth-art" aria-hidden="true"><canvas id="authArt"></canvas>
      ${debug ? `<div class="auth-art-cap"><span>ASCII ${t('遮罩', 'mask')} 90 · ${t('暗部', 'dark')} 100 · ${t('大小', 'size')} 37 · ${t('间距', 'gap')} 0</span>
        <span>DITHER ${t('遮罩', 'mask')} 88 · ${t('采样', 'sample')} 100 · ${t('大小', 'size')} 15 · ${t('间距', 'gap')} 0</span></div>` : ''}
    </div>
    <div class="auth-panel"><div class="auth-card">
      <h1 class="page-title">${verify ? t('确认访问','Quick check') : register ? t('加入洞犀', 'Create a Rhinoloot account') : t('登录洞犀', 'Sign in to Rhinoloot')}</h1>
      <p class="modal-sub">${verify ? t('短时间内打开的页面较多。完成验证后继续，或稍等一分钟再试。','Many pages opened in a short time. Complete the check or try again in a minute.') : register ? t('注册送 100 积分，投稿录用再 +50。', 'Get 100 credits on sign-up, plus 50 for each approved submission.') : t('第 1 页可以免费浏览。登录后翻页不受限，并能看到领取步骤与 Bot 核对指令。', 'The first page is free to browse. Sign in for unlimited pages plus claim steps and the bot checklist.')}</p>
      <div class="auth-who" id="authWho" hidden></div>
      <form id="authForm" data-mode="${verify ? 'verify' : register ? 'register' : 'login'}" data-next="${esc(next)}">
        ${fields}
        ${register || verify ? `<div id="puzzle" hidden>
          <div class="puzzle-head"><label id="puzzleGoal" for="puzzleSlider" aria-live="polite"></label>
            <button type="button" id="puzzleRefresh">${t('换图','Refresh')}</button></div>
          <div class="puzzle-frame"><img id="puzzleStrip" alt="" draggable="false"></div>
          <input id="puzzleSlider" type="range" min="0" step="1" value="0" aria-describedby="puzzleHelp">
          <span id="puzzleHelp">${verify ? t('拖动或用方向键调整，完成后点继续。','Drag or use arrow keys, then select Continue.') : t('拖动或用方向键调整，完成后点注册。', 'Drag or use arrow keys, then select Register.')}</span>
        </div>` : ''}
        <div class="modal-err" role="status" id="authErr"></div>
        <button class="modal-btn" type="submit">${verify ? t('继续','Continue') : register ? t('注册', 'Register') : t('登录', 'Sign in')}</button>
      </form>
      <div class="modal-switch"><a href="${esc(switchHref)}">${verify ? t('使用账号登录','Sign in instead') : register ? t('已有账号？返回登录', 'Already have an account? Sign in') : t('注册新账号', 'Create an account')}</a></div>
    </div></div>
  </section>`;
  return renderSitePage({
    url, title: verify ? t('确认访问','Quick check') : register ? t('注册', 'Sign up') : t('登录', 'Sign in'),
    description: t('登录洞犀，领取限时福利、参与投稿和 Token 交换。', 'Sign in to Rhinoloot to claim gated benefits, submit listings and trade tokens.'),
    body, overHero: true,
    after: `<script>${authArtScript}</script><script>${authFormScript}</script>`,
  });
}
