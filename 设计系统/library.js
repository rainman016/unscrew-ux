/* UX29 空间卡片知识库：仅 library.html 内联，无外部依赖。 */
(() => {
  const SITE = window.RUX_BASE || '';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const qs = new URLSearchParams(location.search);
  const reduceQ = matchMedia('(prefers-reduced-motion: reduce)');
  const RM = () => reduceQ.matches;
  const narrowQ = matchMedia('(max-width: 767px)');
  const metrics = new Map();
  const cssMs = n => {
    if (!metrics.has(n)) metrics.set(n, parseFloat(getComputedStyle(document.body).getPropertyValue(n)) || 0);
    return metrics.get(n);
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => 1 - Math.pow(1 - t, 3);
  const lerp = (a, b, t) => a + (b - a) * t;

  // 已上线卡片及 02 区末尾的扭结卡，由生成器统一输出。
  const C = window.RUX_LIBRARY.cards, SRC = C.filter(c => !c.knot), n = C.length;
  const DEMOS = Object.fromEntries(SRC.filter(c => c.demo).map(c => [c.id, c.demo]));
  const RELATED = [['02-09', '转速'], ['01-06', '分布半径'], ['01-01', '发光强度']].filter(([id]) => C.some(c => c.id === id));
  const AREAS = window.RUX_LIBRARY.areas, WIP = window.RUX_LIBRARY.wip;
  let visited = new Set();
  function readVisited() {
    try { const value = JSON.parse(localStorage.getItem('rux-visited')); visited = new Set(Array.isArray(value) ? value : []); }
    catch (_) { visited = new Set(); }
  }
  readVisited();
  const isRead = id => visited.has(id);
  const cardLabel = c => `${c.title}，${c.knot ? '演示' : c.id}，${c.area}${!c.knot && isRead(c.id) ? '，已读' : ''}`;
  const areaTotals = new Map(), areaPositions = new Map();
  SRC.forEach(c => areaTotals.set(c.code, (areaTotals.get(c.code) || 0) + 1));
  const cardInfo = C.map(c => {
    if (c.knot) return '演示';
    const at = (areaPositions.get(c.code) || 0) + 1;
    areaPositions.set(c.code, at);
    return `${c.area} · ${at}/${areaTotals.get(c.code)}`;
  });

  // 面板进度只数知识篇目，与底部进度尺一致；扭结演示卡沿用前一篇的序号。
  const articleNo = C.reduce((list, c) => list.concat((list[list.length - 1] || 0) + (c.knot ? 0 : 1)), []);

  const main = $('#main'), stage = $('#stage'), panel = $('#panel'), pbody = $('.body', panel), sr = $('#sr'), dock = $('#dock'), track = $('.track', dock), hl = $('.hl', dock);
  $('#gtitle').textContent = `${SRC.length} 篇知识，一次摊开`;
  $('#gnote').hidden = WIP === 0;
  $('#gnote').textContent = WIP > 0 ? `另有 ${WIP} 篇编写中` : '';

  // ---- 卡片 DOM ----
  const knotPath = (() => { // 三叶结的二维投影（占位）
    let d = ''; for (let i = 0; i <= 240; i++) { const t = i / 240 * Math.PI * 2, x = Math.sin(t) + 2 * Math.sin(2 * t), y = Math.cos(t) - 2 * Math.cos(2 * t); d += (i ? 'L' : 'M') + (x * 34).toFixed(1) + ',' + (y * 34).toFixed(1); }
    return d + 'Z';
  })();
  const thumb = `<svg class="knot-thumb" viewBox="-130 -130 260 260" aria-hidden="true"><path d="${knotPath}" fill="none" stroke="var(--klein)" stroke-width="16" stroke-linejoin="round"/><path d="${knotPath}" fill="none" stroke="var(--klein-light)" stroke-width="5" stroke-linejoin="round" opacity=".7" transform="translate(-2,-2)"/></svg>`;
  stage.innerHTML = C.map((c, i) => `<li class="card a-${c.code}${c.knot ? ' knot' : ''}${c.knot || DEMOS[c.id] ? ' is-demo' : ''}" data-i="${i}" tabindex="-1" aria-setsize="${n}" aria-posinset="${i + 1}" aria-label="${esc(cardLabel(c))}">
    <div class="in"><div class="pv">${(DEMOS[c.id] || c.knot) ? '<span class="tag">可操作</span>' : ''}${c.knot ? thumb : ''}
      <span class="num">${esc(c.num)}</span><span class="en">${esc(c.en)}</span></div>
      <div class="tx"><div class="ux29-card-meta">${esc(c.area)}</div><h3 class="ti">${esc(c.title)}</h3><p class="q"><span>${esc(c.q)}</span></p><div class="ux29-card-info">${esc(cardInfo[i])}</div></div>
      <div class="ux29-ghost" aria-hidden="true"><b>${esc(c.title)}</b><i>${esc(cardInfo[i])}</i></div></div></li>`).join('');
  const EL = [...stage.children];
  const HID = EL.map(() => '');
  function refreshVisited() {
    readVisited();
    EL.forEach((el, i) => {
      const dot = $('.dot', el), read = !C[i].knot && isRead(C[i].id);
      el.setAttribute('aria-label', cardLabel(C[i]));
      if (read && !dot) $('.pv', el).insertAdjacentHTML('beforeend', '<span class="dot" title="已读" aria-hidden="true"></span>');
      else if (!read && dot) dot.remove();
    });
  }
  refreshVisited();
  addEventListener('pageshow', refreshVisited);
  addEventListener('storage', e => { if (e.key === 'rux-visited' || e.key === null) refreshVisited(); });

  // ---- 几何 ----
  let BASE = 280, W = 280, PW = 320, CW = 1360, QW = 1008, SH = 736, AX = 403, AY = 353, cols = 7, GW = 180, GH = 176, GAP = 16, GTOP = 122;
  function measure() {
    metrics.clear();
    // 滑动中的首次面板切换和停稳计时也直接使用缓存。
    cssMs('--ux29-panel-out'); cssMs('--ux29-motion-settle');
    Q_TOKENS.forEach(cssMs); cssMs('--ux29-card-ratio'); cssMs('--ux29-preview-ratio');
    const vw = innerWidth, nar = narrowQ.matches;
    BASE = cssMs('--ux29-card-w'); W = BASE;
    PW = cssMs('--ux29-panel-w');
    const pad = cssMs('--ux29-page-pad');
    CW = document.documentElement.clientWidth - pad * 2;
    QW = nar ? CW : CW - PW - cssMs('--s-6');
    SH = nar ? Math.ceil(W * cssMs('--ux29-card-ratio') + cssMs('--ux29-stage-mobile-pad')) : Math.max(cssMs('--ux29-stage-min'), innerHeight - (main.getBoundingClientRect().top + scrollY) - cssMs('--ux29-stage-bottom'));
    // 宽屏按可用空间放大卡片（视觉宽度），队列形状按 W 等比，DOM 仍按 BASE 排版
    if (!nar) W = Math.round(clamp(Math.min(QW * .27, SH * cssMs('--ux29-card-fill')), BASE, cssMs('--ux29-card-max')));
    AX = nar ? CW / 2 : QW * .4;
    // 以整张竖卡居中，预览区中心仍作为队列与卡带的旋转锚点。
    AY = (SH - W * cssMs('--ux29-card-ratio')) / 2 + W * cssMs('--ux29-preview-ratio') / 2;
    cols = nar ? 2 : vw >= 1280 ? 7 : vw >= 1024 ? 6 : 4;
    GAP = cssMs('--ux29-grid-gap'); GW = (CW - GAP * (cols - 1)) / cols; GH = cssMs('--ux29-grid-card-h');
    GTOP = cssMs('--ux29-grid-top');
    stage.style.setProperty('--gw', GW + 'px'); stage.style.setProperty('--qw', QW + 'px');
    // UX55：详情面板最高到底栏上方（面板顶距、底栏高与下距、留缝都取变量），放不下时简介在原处滚动
    panel.style.setProperty('--lib-panel-max', innerHeight - (main.getBoundingClientRect().top + scrollY) - cssMs('--s-6') - cssMs('--s-5') - cssMs('--nav-link-height') - cssMs('--s-1') * 2 - cssMs('--s-3') + 'px');
    if (nar && mode === 'queue') { mode = 'strip'; B = 1; }
  }
  const gridH = () => GTOP + Math.ceil(n / cols) * (GH + GAP) - GAP;
  function sizeStage() {
    const g = mode === 'grid';
    stage.style.height = (g ? gridH() + 120 : SH) + 'px';
    $('#gnote').style.top = (GTOP + Math.ceil(n / cols) * (GH + GAP) + 8) + 'px';
    main.style.minHeight = narrowQ.matches || g ? '' : SH + 'px';
  }

  // ---- 状态与补间 ----
  let mode = qs.get('layout') === 'strip' ? 'strip' : qs.get('layout') === 'grid' ? 'grid' : 'queue', prevMode = mode === 'grid' ? 'queue' : mode;
  let B = mode === 'strip' ? 1 : 0;          // 0 = 队列，1 = 卡带
  let p = Math.max(0, C.findIndex(c => c.id === qs.get('card')));
  let PT = null, BT = null, GT = null, hoverI = -1, dimArea = null, dragging = false, wheeling = false;
  const now = () => performance.now();
  const progNow = t => { if (!PT) return p; const f = PT.dur ? clamp((t - PT.t0) / PT.dur, 0, 1) : 1; return lerp(PT.from, PT.to, ease(f)); };
  const focusI = () => Math.round(PT ? PT.to : p);
  function pAt(i, t) {
    if (!PT) return p;
    const f = PT.dur ? clamp((t - PT.t0 - Math.min(Math.abs(i - PT.to), 6) * PT.stg) / PT.dur, 0, 1) : 1;
    return lerp(PT.from, PT.to, ease(f));
  }
  function bAt(i, t) {
    if (!BT) return B;
    const f = BT.dur ? clamp((t - BT.t0 - Math.min(Math.abs(i - focusI()), 6) * BT.stg) / BT.dur, 0, 1) : 1;
    return lerp(BT.from, BT.to, ease(f));
  }
  // UX44 队列横排：同一条卡底线（舞台高度 × 地板线比例），锚点仍在预览区中心，再换算回站点使用的坐标和缩放。
  const Q_TOKENS = ['--ux44-lib-floor-ratio', '--ux44-lib-q-scale-min', '--ux44-lib-q-scale-step', '--ux44-lib-q-offset-1', '--ux44-lib-q-offset-2', '--ux44-lib-q-offset-3', '--ux44-lib-q-offset-rest', '--ux44-lib-q-opacity-min', '--ux44-lib-q-opacity-step'];
  function qPose(k) {
    const distance = Math.abs(k), scale = Math.max(cssMs('--ux44-lib-q-scale-min'), 1 - cssMs('--ux44-lib-q-scale-step') * distance);
    // 相邻中心距按卡片基准宽计：0→1、1→2、2→3 各一段，之后每步固定。
    const offset = cssMs('--ux44-lib-q-offset-1') * Math.min(distance, 1) + cssMs('--ux44-lib-q-offset-2') * clamp(distance - 1, 0, 1) + cssMs('--ux44-lib-q-offset-3') * clamp(distance - 2, 0, 1) + cssMs('--ux44-lib-q-offset-rest') * Math.max(distance - 3, 0);
    const center = QW / 2 + Math.sign(k) * BASE * offset;
    const floor = Math.round(SH * cssMs('--ux44-lib-floor-ratio'));
    const belowAnchor = BASE * (cssMs('--ux29-card-ratio') - cssMs('--ux29-preview-ratio') / 2);
    const visible = center + BASE * scale / 2 > 0 && center - BASE * scale / 2 < QW;
    return { x: center - AX, y: floor - AY - scale * belowAnchor, vs: scale * BASE / W, r: 0, o: visible ? Math.max(cssMs('--ux44-lib-q-opacity-min'), 1 - cssMs('--ux44-lib-q-opacity-step') * distance) : 0 };
  }
  function sPose(k) {
    const a = Math.abs(k), sg = Math.sign(k), nar = narrowQ.matches, s1 = nar ? 242 : 293 * W / 280, s2 = nar ? 242 : 282 * W / 280;
    const x = a <= 1 ? k * s1 : sg * (s1 + (a - 1) * s2), m = Math.min(a, 1);
    const vis = AX + x + W > -W && AX + x - W < (nar ? CW : QW) + W;
    // 卡带沿右下斜线排开、沿斜线滑动（约 12°）；手机保持水平
    return { x: x + (nar ? 0 : cssMs('--ux29-strip-inset')), y: -6 * (1 - m) + (nar ? 0 : x * cssMs('--ux29-strip-slope')), vs: 1 - .08 * m, r: 0, o: vis ? 1 : 0, ry: nar ? 0 : sg * m * cssMs('--ux29-strip-angle') };
  }
  function flowPose(i, t) {
    const k = i - pAt(i, t), q = qPose(k), s = sPose(k), b = bAt(i, t);
    return { x: AX + lerp(q.x, s.x, b), y: AY + lerp(q.y, s.y, b), vs: lerp(q.vs, s.vs, b), r: lerp(q.r, s.r, b), o: lerp(q.o, s.o, b), k, ry: s.ry * b };
  }
  function gridPose(i) {
    const row = Math.floor(i / cols), col = i % cols;
    return { x: col * (GW + GAP) + GW / 2, y: GTOP + row * (GH + GAP) + 48, vs: GW / W, r: 0, o: dimArea && C[i].code !== dimArea ? cssMs('--ux29-ink-opacity-min') : 1, k: 0, row };
  }
  const lerpPose = (a, b, f) => ({ x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), vs: lerp(a.vs, b.vs, f), r: lerp(a.r, b.r, f), o: lerp(a.o, b.o, f), k: f < .5 ? a.k : b.k });

  function apply(i, ps) {
    const el = EL[i], grid = stage.classList.contains('is-grid'), hf = HF[i];
    if (hf > .001 && ps.o > .05) {   // 悬停自动放大：焦点卡与网格卡 +6%，非焦点卡 +14% 并提到最前
      ps = { ...ps, vs: ps.vs * (1 + hf * cssMs(grid || i === focusI() ? '--ux29-hover-focus' : '--ux29-hover-other')), o: lerp(ps.o, 1, hf) };
    }
    const lifted = lift?.i === i;
    if (lifted) ps = { ...ps, x: ps.x + lift.x, y: ps.y + lift.y, vs: ps.vs * lerp(1, cssMs('--ux29-lift-scale'), lift.amount), r: ps.r * (1 - lift.amount) + (RM() ? 0 : lift.angle), o: 1 };
    const cw = grid ? GW : BASE, pvh = grid ? cssMs('--ux29-grid-preview-h') : BASE * cssMs('--ux29-preview-ratio'), sc = ps.vs * W / cw, rad = ps.r * Math.PI / 180;
    const cx = cw / 2 * sc, cy = pvh / 2 * sc;
    let tx = ps.x - (cx * Math.cos(rad) - cy * Math.sin(rad)), ty = ps.y - (cx * Math.sin(rad) + cy * Math.cos(rad));
    const rest = Math.abs(sc - 1) < .001 && Math.abs(ps.r) < .01;
    if (rest) { tx = Math.round(tx); ty = Math.round(ty); }
    // 网格静止时用真实位置排版，取消 transform，保留清晰字形。
    if (grid && !GT && hf === 0) {
      el.style.left = Math.round(tx) + 'px'; el.style.top = Math.round(ty) + 'px'; el.style.transform = '';
    } else {
      el.style.left = '0'; el.style.top = '0';
      el.style.transform = rest ? `translate(${tx}px, ${ty}px)` : `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) rotate(${ps.r.toFixed(3)}deg) scale(${sc.toFixed(4)})`;
    }
    const ry = (grid ? 0 : ps.ry || 0) * (1 - hf) * (lifted ? 1 - lift.amount : 1); el.style.setProperty('--ry', ry.toFixed(2) + 'deg'); el.classList.toggle('is-ry', Math.abs(ry) > .01);
    let o = ps.o;
    // 空间布局保持卡底不透明，以浅色蒙层代替整卡透明；网格的领域变暗保持原样。
    el.style.opacity = grid ? o.toFixed(3) : '1';
    // 裁切完全不可见的卡片，保留键盘跨远距离跳转时的可聚焦状态。
    el.classList.toggle('is-flow-hidden', !grid && o <= 0);
    el.style.setProperty('--ux29-depth-opacity', grid || lifted ? '0' : (1 - o).toFixed(3));
    el.style.pointerEvents = o < .05 ? 'none' : '';
    el.style.zIndex = lifted ? cssMs('--ux29-lift-card-z') : (grid ? 1 : 1000 - Math.round(Math.abs(ps.k)) * 20 + (ps.k > 0 ? 1 : 0)) + (hf > .01 ? 200 : 0);
    // 文字显示规则（视觉规格 2.2）：仍按原远近透明度与换算字号判定。
    let h = '';
    if (!grid) {
      const v = ps.vs * W / BASE + 1e-3, a = o + 1e-3;
      if (!(v * cssMs('--fs-lg') >= cssMs('--fs-xs') && a >= cssMs('--ux29-ink-opacity-min'))) h += ' h-num';
      if (!(v * cssMs('--fs-lg') >= cssMs('--fs-xs') && a >= cssMs('--ux29-ink-opacity-min'))) h += ' h-ti';
      if (!(v * cssMs('--fs-sm') >= cssMs('--fs-xs') && a >= .86)) h += ' h-q';
      if (!(v >= 1 && a >= .866)) h += ' h-en';
      if (!(v >= 1 && a >= cssMs('--ux29-tag-opacity-min'))) h += ' h-meta';
    }
    if (o < cssMs('--ux29-tag-opacity-min') || (!grid && ps.vs * W / BASE < 1)) h += ' h-tag';
    if (h !== HID[i]) { ['h-num', 'h-ti', 'h-q', 'h-en', 'h-meta', 'h-tag'].forEach(c => el.classList.toggle(c, h.includes(c))); HID[i] = h; }
  }

  let raf = 0, settleT = 0;
  function frame() {
    raf = 0; clearTimeout(fb);
    const t = now(), dt = Math.min(t - (lastF || t), cssMs('--ux29-frame-cap')) / 1000; lastF = t; let active = false;
    if (lift?.returning) {
      const f = RM() ? 1 : clamp((t - lift.t0) / cssMs('--ux29-swap'), 0, 1), v = 1 - ease(f);
      lift.x = lift.from.x * v; lift.y = lift.from.y * v; lift.angle = lift.from.angle * v; lift.amount = v;
      if (f === 1) clearLift(); else active = true;
    }
    let hfActive = false;
    HF.forEach((v, i) => { const tg = i === hoverI && !dragging && !lift ? 1 : 0; let nv = RM() ? tg : v + (tg - v) * Math.min(1, dt * cssMs('--ux29-hover-follow')); if (Math.abs(nv - tg) < .004) nv = tg; HF[i] = nv; if (nv !== tg) hfActive = true; });
    // 边缘自动滑动：光标停在舞台左右边缘区 200ms 后，卡片朝那边滑，越靠边越快
    if (edge.v && !canEdge(edge.v, t)) haltEdge();
    if (edge.v && mode !== 'grid' && !GT && !dragging && !demoOpen && t - edge.t0 > cssMs('--ux29-edge-dwell')) {
      const np = clamp(progNow(t) + edge.v * dt, 0, n - 1); PT = null; p = np; edge.moved = true;
      if (canEdge(edge.v, t)) active = true;
      else { haltEdge(); settled(); }
    }
    if (GT) {
      let done = true;
      EL.forEach((el, i) => { const f = GT.dur ? clamp((t - GT.t0 - GT.delay[i]) / GT.dur, 0, 1) : 1; if (f < 1) done = false; apply(i, lerpPose(GT.from[i], GT.to[i], ease(f))); });
      if (done) GT = null;
      active = true; // 插值结束后再排一帧，清除静止网格的 transform。
    } else if (mode === 'grid') {
      EL.forEach((el, i) => apply(i, gridPose(i)));
    } else {
      EL.forEach((el, i) => apply(i, flowPose(i, t)));
      if (PT && t - PT.t0 > PT.dur + 6 * PT.stg) { p = PT.to; PT = null; settled(); }
      if (BT && t - BT.t0 > BT.dur + 6 * BT.stg) { B = BT.to; BT = null; }
      active = active || !!(PT || BT);
    }
    const ui = focusI(); if (ui !== lastUI) syncUI(ui);
    if (active || dragging || wheeling) { stage.classList.add('moving'); clearTimeout(settleT); settleT = setTimeout(() => stage.classList.remove('moving'), cssMs('--ux29-motion-settle')); }
    if (active || hfActive || edge.v) kick();
  }
  let fb = 0, lastF = 0;
  const HF = EL.map(() => 0), edge = { v: 0, t0: 0, moved: false, dir: 0, x: null, blocked: false };
  const kick = () => {   // 逐帧回调；窗口被遮挡时 rAF 可能停摆，100ms 没到就用定时器补一帧
    if (raf) return;
    raf = requestAnimationFrame(frame);
    clearTimeout(fb); fb = setTimeout(() => { if (raf) { cancelAnimationFrame(raf); frame(); } }, cssMs('--ux29-frame-fallback'));
  };

  function goTo(target, { dur } = {}) {
    target = clamp(Math.round(target), 0, n - 1);
    if (mode === 'grid') { p = target; PT = null; settled(); kick(); return; }
    const t = now(), from = progNow(t);
    const d = RM() ? 0 : dur ?? (Math.abs(target - from) > 3 ? cssMs('--ux29-jump') : cssMs('--ux29-step'));
    PT = { from, to: target, t0: t, dur: d, stg: RM() ? 0 : cssMs('--ux29-stagger') };
    if (!d) { p = target; PT = null; settled(); }
    kick();
  }

  function setMode(m, { focusAfter } = {}) {
    if (m === 'queue' && narrowQ.matches) m = 'strip';
    if (m === mode || demoOpen) return;
    cancelPointer();
    edgeAt(null); hoverI = -1;
    const t = now(), d = RM() ? 0 : cssMs('--ux29-grid');
    if (m === 'grid') {
      p = focusI(); PT = null;
      const from = EL.map((el, i) => flowPose(i, t));
      prevMode = mode; mode = 'grid'; BT = null;
      stage.classList.add('is-grid'); stage.classList.remove('is-strip-clip'); document.body.classList.add('is-grid');
      sizeStage(); scrollTo({ top: 0 });
      const to = EL.map((el, i) => gridPose(i));
      GT = { t0: t, dur: d, from, to, delay: to.map(g => RM() ? 0 : Math.min(g.row * cssMs('--ux29-grid-stagger'), cssMs('--ux29-stagger-cap'))) };
    } else if (mode === 'grid') {
      const from = EL.map((el, i) => gridPose(i));
      mode = m; B = m === 'strip' ? 1 : 0; dimArea = null;
      stage.classList.remove('is-grid'); document.body.classList.remove('is-grid'); stage.classList.toggle('is-strip-clip', m === 'strip');
      sizeStage();
      const to = EL.map((el, i) => flowPose(i, t));
      GT = { t0: t, dur: d, from, to, delay: from.map(g => RM() ? 0 : Math.min(g.row * cssMs('--ux29-grid-stagger'), cssMs('--ux29-stagger-cap'))) };
      if (focusAfter) EL[focusI()].focus({ preventScroll: true });
    } else {
      const dd = RM() ? 0 : cssMs('--ux29-swap');
      BT = { from: bAt(focusI(), t), to: m === 'strip' ? 1 : 0, t0: t, dur: dd, stg: RM() ? 0 : cssMs('--ux29-stagger') };
      if (!dd) { B = BT.to; BT = null; }
      mode = m; stage.classList.toggle('is-strip-clip', m === 'strip');
    }
    EL.forEach(el => el.classList.toggle('in-strip', m === 'strip'));
    panel.inert = m === 'grid'; syncSeg(); syncURL(); kick();
  }

  // ---- 界面同步：详情面板、底栏、读屏 ----
  let lastUI = -1, lastArea = null, panelT = 0;
  function syncUI(i) {
    lastUI = i;
    EL.forEach((el, j) => { el.classList.toggle('is-current', j === i); el.tabIndex = j === i ? 0 : -1; if (j === i) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current'); });
    const c = C[i];
    // 面板：旧内容 120ms 淡出，新内容 240ms 淡入
    clearTimeout(panelT);
    const fill = () => { pbody.innerHTML = panelHTML(i); pbody.classList.remove('out'); };
    if (RM() || !pbody.innerHTML) fill(); else { pbody.classList.add('out'); panelT = setTimeout(fill, cssMs('--ux29-panel-out')); }
    if (c.code !== lastArea) {
      lastArea = c.code;
      syncDock();
    } else syncDock(true);
  }
  function panelHTML(i) {
    const c = C[i], prog = `<div class="prog">${String(articleNo[i]).padStart(2, '0')} / ${SRC.length}</div>`;
    if (c.knot) return `${prog}<div class="pmeta">演示 · ${esc(c.area)}</div><h2>${esc(c.title)}</h2><p class="pen">${esc(c.en)}</p><p class="lead">${esc(c.lead)}</p>
      <div class="acts"><button type="button" class="nav-link" data-act="open">展开演示<span class="arrow" aria-hidden="true">→</span></button></div>
      <ul class="rel">${RELATED.map(([id, w]) => `<li><button type="button" data-go="${id}">${id} ${esc(C.find(x => x.id === id).title)}</button><span>${w}</span></li>`).join('')}</ul>`;
    return `${prog}<div class="pmeta">${c.id} · ${esc(c.area)}</div><h2>${esc(c.title)}</h2><p class="pen">${esc(c.en)}</p><p class="lead">${esc(c.lead || c.q)}</p>
      <div class="acts"><a class="nav-link" href="${SITE + c.url}">阅读全文<span class="arrow" aria-hidden="true">→</span></a>${DEMOS[c.id] ? `<a class="nav-link" href="${SITE + DEMOS[c.id]}">打开演示<span class="arrow" aria-hidden="true">→</span></a>` : ''}</div>`;
  }
  function settled() {
    const i = focusI(), c = C[i];
    sr.textContent = `第 ${i + 1} / ${n} 张，${c.title}`;
    syncURL(); paintCursor();
  }
  function syncURL() { const u = new URL(location.href); u.searchParams.set('layout', mode); u.searchParams.set('card', C[focusI()].id); history.replaceState(null, '', u); }

  // 底栏
  const cards = code => C.map((c, i) => [c, i]).filter(([c]) => c.code === code);
  track.insertAdjacentHTML('beforeend', AREAS.map(([code, name]) => cards(code).length
    ? `<button type="button" data-code="${code}"><span class="c">${code}</span>${esc(name)}<span class="n"></span></button>`
    : `<button type="button" data-code="${code}" disabled><span class="c">${code}</span>${esc(name)} · 即将上线</button>`).join(''));
  const DB = [...track.querySelectorAll('button')];
  let dockButton, centerDock = false;
  function syncDock(countOnly) {
    const i = focusI(), code = C[i].code, list = cards(code), total = areaTotals.get(code), at = list.filter(([c, j]) => j <= i && !c.knot).length;
    DB.forEach(b => { const on = b.dataset.code === code; b.classList.toggle('is-current', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      const nEl = $('.n', b); if (nEl) nEl.textContent = on ? `${at} / ${total}` : ''; });
    dockButton = DB.find(x => x.dataset.code === code);
    centerDock ||= !countOnly;
  }
  function positionDock(recenter = centerDock) {
    if (!dockButton) return;
    const width = dockButton.offsetWidth, left = dockButton.offsetLeft;
    if (recenter) {
      dock.scrollTo({ left: left - dock.clientWidth / 2 + width / 2, behavior: RM() ? 'auto' : 'smooth' });
      centerDock = false;
    }
    hl.style.width = width + 'px'; hl.style.transform = `translateX(${left}px)`;
  }
  // 布局完成后再按实际按钮位置和宽度更新胶囊，计数或字体变化也由同一观察器处理。
  const dockObserver = new ResizeObserver(() => positionDock());
  for (const el of [dock, ...DB]) dockObserver.observe(el, { box: 'border-box' });
  dock.addEventListener('click', e => {
    const b = e.target.closest('button[data-code]'); if (!b || b.disabled) return;
    if (demoOpen) { closeDemo(() => b.click()); return; }
    const first = cards(b.dataset.code)[0][1];
    if (mode === 'grid') {
      dimArea = dimArea === b.dataset.code ? null : b.dataset.code; p = first; PT = null; syncUI(first); syncURL(); kick();
      const row = Math.floor(first / cols), y = stage.getBoundingClientRect().top + scrollY + GTOP + row * (GH + GAP) - 120;
      scrollTo({ top: Math.max(0, y), behavior: RM() ? 'auto' : 'smooth' });
    } else goTo(first);
  });

  // 布局切换
  const SEG = [...document.querySelectorAll('.seg button')], blk = $('.seg .blk');
  function syncSeg() {
    SEG.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    const b = SEG.find(x => x.dataset.mode === mode); blk.style.width = b.offsetWidth + 'px'; blk.style.transform = `translateX(${b.offsetLeft}px)`;
  }
  SEG.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

  // ---- 输入：滚轮、拖动、点击 ----
  let wheelT = 0, vel = 0, lastWheel = 0;
  stage.addEventListener('wheel', e => {
    if (down?.lifted || lift) { e.preventDefault(); return; }
    if (mode === 'grid' || demoOpen || (narrowQ.matches && Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return;
    e.preventDefault();
    const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 40 : 1), t = now();
    p = clamp(progNow(t) + d / 120, 0, n - 1); PT = null; wheeling = true;
    vel = (d / 120) / Math.max(t - lastWheel, cssMs('--ux29-input-sample')); lastWheel = t;
    kick(); clearTimeout(wheelT);
    wheelT = setTimeout(() => { wheeling = false; snap(0); }, cssMs('--ux29-wheel-settle'));   // 滚轮每格已是一张，只就近停靠；速度外推只给拖动
  }, { passive: false });
  function snap(v) {
    const base = Math.round(p), tgt = clamp(Math.round(p + clamp(v * cssMs('--ux29-inertia'), -3, 3)), base - 3, base + 3);
    goTo(tgt, { dur: RM() ? 0 : cssMs('--ux29-step') });
  }
  let down = null, lift = null, liftTimer = 0;
  function clearLift() {
    if (lift) EL[lift.i].classList.remove('is-lifted');
    lift = null; stage.classList.remove('is-lifting');
  }
  function returnLift(immediate = false) {
    clearTimeout(liftTimer);
    if (!lift) return;
    if (immediate || RM()) clearLift();
    else if (!lift.returning) { lift.from = { x: lift.x, y: lift.y, angle: lift.angle }; lift.t0 = now(); lift.returning = true; }
    hoverI = -1; haltEdge(); kick();
  }
  function cancelPointer() {
    clearTimeout(liftTimer); returnLift(true);
    const d = down; down = null; dragging = false;
    if (d?.moved && !d.lifted) snap(0);
    if (d && stage.hasPointerCapture(d.pointerId)) stage.releasePointerCapture(d.pointerId);
  }
  function beginLift(d) {
    if (down !== d || d.moved || !d.liftEligible || narrowQ.matches || mode === 'grid' || demoOpen) return;
    p = progNow(now()); PT = null; clearTimeout(wheelT); wheeling = false;
    d.lifted = true; hoverI = -1; HF.fill(0); haltEdge();
    EL.forEach(el => $('.in', el).style.transform = '');
    lift = { i: +d.card.dataset.i, x: 0, y: 0, angle: 0, amount: 1, returning: false };
    d.card.classList.add('is-lifted'); stage.classList.add('is-lifting'); kick();
  }
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 || demoOpen) return;
    cancelPointer();
    edgeAt(null); hoverI = -1;
    const card = e.target.closest('.card');
    down = { x: e.clientX, y: e.clientY, t: now(), p0: progNow(now()), card, pointerId: e.pointerId, moved: false, lifted: false, vx: 0, lx: e.clientX, lt: now(),
      liftEligible: !!card && e.pointerType === 'mouse' && matchMedia('(pointer: fine)').matches && !narrowQ.matches && mode !== 'grid' };
    if (down.liftEligible) { const d = down; liftTimer = setTimeout(() => beginLift(d), cssMs('--ux29-lift-delay')); }
    if (mode !== 'grid') try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    kick();
  });
  stage.addEventListener('pointermove', e => {
    if (!down) {
      if (lift) return;
      if (e.pointerType !== 'mouse') return;
      const c = e.target.closest('.card'), i = c ? +c.dataset.i : -1;
      if (i !== hoverI) { hoverI = i; kick(); }
      tilt(e, c);
      if (e.pointerType === 'mouse') edgeAt(e.clientX - stage.getBoundingClientRect().left);
      return;
    }
    if (e.pointerId !== down.pointerId) return;
    if (mode === 'grid') return;
    const dx = e.clientX - down.x;
    if (down.lifted) {
      if (lift && !lift.returning) {
        lift.x = dx; lift.y = e.clientY - down.y;
        lift.angle = RM() ? 0 : clamp(dx / cssMs('--ux29-lift-tilt-distance'), -1, 1) * cssMs('--ux29-lift-tilt'); kick();
      }
      return;
    }
    if (Math.hypot(dx, e.clientY - down.y) > cssMs('--ux29-lift-slop')) { clearTimeout(liftTimer); down.liftEligible = false; }
    if (!down.moved && Math.abs(dx) > cssMs('--ux29-lift-slop')) { down.moved = true; dragging = true; PT = null; }
    if (down.moved) {
      const t = now(); p = clamp(down.p0 - dx / (.75 * W), 0, n - 1);
      down.vx = -(e.clientX - down.lx) / (.75 * W) / Math.max(t - down.lt, cssMs('--ux29-input-sample')); down.lx = e.clientX; down.lt = t; kick();
    }
  });
  const up = e => {
    if (!down || e.pointerId !== down.pointerId) return;
    clearTimeout(liftTimer); const d = down; down = null; dragging = false;
    if (d.lifted) { returnLift(); return; }
    if (d.moved) { snap(now() - d.lt > cssMs('--ux29-drag-stop') ? 0 : d.vx); return; }
    if (d.card) cardClick(+d.card.dataset.i);
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', cancelPointer);
  stage.addEventListener('lostpointercapture', () => { if (down) cancelPointer(); });
  addEventListener('blur', cancelPointer);
  addEventListener('keydown', e => { if (e.key === 'Escape' && (lift || down?.liftEligible)) { clearTimeout(liftTimer); if (down) { down.liftEligible = false; down.lifted = true; } returnLift(true); e.preventDefault(); e.stopPropagation(); } }, { capture: true });
  stage.addEventListener('pointerleave', () => { if (!down && hoverI !== -1) { hoverI = -1; kick(); } edgeAt(null); EL.forEach(el => $('.in', el).style.transform = ''); });
  function edgeAt(x) {
    edge.x = x;
    const R0 = QW * (1 - cssMs('--ux29-edge-right')), L0 = QW * cssMs('--ux29-edge-left');
    let v = 0, dir = 0;
    if (x != null && mode !== 'grid' && !demoOpen && !down && !lift && !RM()) {
      if (x > R0 && x <= QW) { dir = 1; v = cssMs('--ux29-edge-min') + (cssMs('--ux29-edge-max') - cssMs('--ux29-edge-min')) * clamp((x - R0) / (QW - R0), 0, 1); }
      else if (x < L0 && x >= 0) { dir = -1; v = -(cssMs('--ux29-edge-min') + (cssMs('--ux29-edge-max') - cssMs('--ux29-edge-min')) * clamp((L0 - x) / L0, 0, 1)); }
    }
    edge.blocked = !!v && !canEdge(v);
    if (edge.blocked) v = dir = 0;
    if (dir !== edge.dir) { if (edge.dir && edge.moved) snap(0); edge.t0 = now(); edge.moved = false; edge.dir = dir; }
    edge.v = v; cursorEdge(dir); if (v) kick();
  }
  function canEdge(v, t = now()) { return !RM() && (v < 0 ? progNow(t) > 0 : progNow(t) < n - 1); }
  function haltEdge() { edge.v = 0; edge.dir = 0; edge.moved = false; edge.blocked = !RM(); cursorEdge(0); }
  function tilt(e, c) { // 焦点卡跟手倾斜（复用 UX26 --tilt-*）
    EL.forEach(el => { if (el !== c) $('.in', el).style.transform = ''; });
    if (!c || !c.classList.contains('is-current') || mode === 'grid' || RM()) return;
    const r = c.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width - .5, fy = (e.clientY - r.top) / r.height - .5;
    const angle = cssMs('--tilt-max') * 2;
    $('.in', c).style.transform = Math.abs(fx) + Math.abs(fy) < .001 ? '' : `perspective(${cssMs('--tilt-perspective')}px) rotateY(${(fx * angle).toFixed(2)}deg) rotateX(${(-fy * angle).toFixed(2)}deg)`;
  }
  function cardClick(i) {
    if (mode === 'grid') { p = i; PT = null; setMode(prevMode, { focusAfter: true }); scrollTo({ top: 0 }); return; }
    if (i === focusI()) primary(i); else goTo(i);
  }
  function primary(i) { const c = C[i]; if (c.knot) openDemo(); else location.href = SITE + c.url; }
  panel.addEventListener('click', e => {
    if (e.target.closest('[data-act="open"]')) openDemo();
    const g = e.target.closest('[data-go]'); if (g) { const to = C.findIndex(c => c.id === g.dataset.go); goTo(to); EL[to].focus({ preventScroll: true }); }
  });

  // ---- 光标 ----
  const cdot = $('#cdot'), cdotT = $('span', cdot); let edgeDir = 0, lastTarget = null;
  function cursorEdge(dir) { edgeDir = dir; paintCursor(); }
  function paintCursor() {
    const t = lastTarget, c = t?.closest?.('.card'), ctl = t?.closest?.('a, button, input, summary');
    let st = '', label = '';
    if (edgeDir) { st = 'edge'; label = edgeDir > 0 ? '→' : '←'; }
    else if (edge.blocked) { /* 边界处保持普通圆点。 */ }
    else if (c && mode !== 'grid' && !demoOpen) { const i = +c.dataset.i; st = 'card'; label = i === focusI() ? (C[i].knot ? '展开' : '阅读') : '查看'; }
    else if (c) { st = 'card'; label = '查看'; }
    else if (ctl && !(ctl.type === 'range')) st = 'ctl';
    cdot.className = 'cdot show' + (st ? ' ' + st : ''); if (label) cdotT.textContent = label;
  }
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; cdot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; if (e.target !== lastTarget || edgeDir) { lastTarget = e.target; paintCursor(); } }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => cdot.classList.remove('show'));

  // ---- 键盘：只在卡片区生效 ----
  stage.addEventListener('keydown', e => {
    if (down?.lifted) { e.preventDefault(); return; }
    const i = mode === 'grid' ? +(document.activeElement.dataset.i ?? focusI()) : focusI(), A = C[i].code;
    let to = null;
    const firstOf = code => cards(code)[0]?.[1];
    const codes = AREAS.map(a => a[0]).filter(c => cards(c).length);
    switch (e.key) {
      case 'ArrowRight': to = i + 1; break;
      case 'ArrowLeft': to = i - 1; break;
      case 'ArrowDown': if (mode === 'grid') to = i + cols; break;
      case 'ArrowUp': if (mode === 'grid') to = i - cols; break;
      case 'Home': to = 0; break;
      case 'End': to = n - 1; break;
      case 'PageDown': to = codes.indexOf(A) + 1 < codes.length ? firstOf(codes[codes.indexOf(A) + 1]) : i; break;
      case 'PageUp': to = codes.indexOf(A) > 0 ? firstOf(codes[codes.indexOf(A) - 1]) : i; break;
      case 'Enter': e.preventDefault(); if (mode === 'grid') { p = i; PT = null; setMode(prevMode, { focusAfter: true }); scrollTo({ top: 0 }); } else primary(i); return;
      default: return;
    }
    if (to == null) return;
    e.preventDefault(); to = clamp(to, 0, n - 1);
    if (mode === 'grid') { p = to; PT = null; syncUI(to); syncURL(); kick(); EL[to].focus(); sr.textContent = `第 ${to + 1} / ${n} 张，${C[to].title}`; return; }
    goTo(to, Math.abs(to - i) === 1 ? { dur: RM() ? 0 : cssMs('--ux29-step') } : {});
    EL[to].focus({ preventScroll: true });
  });
  stage.addEventListener('focusin', e => { if (mode === 'grid') return; const c = e.target.closest('.card'); if (c && c.matches(':focus-visible') && +c.dataset.i !== focusI()) goTo(+c.dataset.i); });

  // ---- 扭结演示：原地展开（二维占位） ----
  const demo = $('#demo'), dstage = $('#dstage'), svg = $('#knotSvg');
  const ctl = { speed: $('#c-speed'), rad: $('#c-rad'), glow: $('#c-glow') };
  let demoOpen = false, ang = 0, lastT = 0, spin = !RM(), knotRaf = 0;
  $('#minis').innerHTML = RELATED.map(([id, w]) => { const c = C.find(x => x.id === id); return `<button type="button" class="mini" data-go="${id}"><span class="mpv">${id}</span><span class="mt">${esc(c.title)}</span><span class="mw">对应：${w}</span></button>`; }).join('');
  svg.innerHTML = `<defs><radialGradient id="shadow"><stop offset="0" stop-color="var(--ink)" stop-opacity=".18"/><stop offset="1" stop-color="var(--ink)" stop-opacity="0"/></radialGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="var(--klein-light)" stop-opacity=".55"/><stop offset="1" stop-color="var(--klein-light)" stop-opacity="0"/></radialGradient>
      <filter id="kglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter></defs>
    <ellipse cx="300" cy="372" rx="190" ry="34" fill="url(#shadow)"/>
    <ellipse cx="300" cy="360" rx="170" ry="30" fill="var(--surface)" stroke="var(--line)"/>
    <g id="orbBack"></g>
    <ellipse id="halo" cx="300" cy="200" rx="160" ry="150" fill="url(#glow)"/>
    <g transform="translate(300,200)"><g id="knot"><path d="${knotPath}" fill="none" stroke="var(--klein)" stroke-width="22" stroke-linejoin="round" id="kblur" filter="url(#kglow)" opacity=".3"/>
      <path d="${knotPath}" fill="none" stroke="var(--klein-deep)" stroke-width="22" stroke-linejoin="round"/><path d="${knotPath}" fill="none" stroke="var(--klein)" stroke-width="17" stroke-linejoin="round"/>
      <path d="${knotPath}" fill="none" stroke="var(--klein-light)" stroke-width="5" stroke-linejoin="round" opacity=".8" transform="translate(-3,-3)"/></g></g>
    <g id="orbFront"></g>`;
  const ORB = Array.from({ length: 12 }, (_, i) => ({ a: i / 12 * Math.PI * 2, sq: i % 2 === 1, fill: ['var(--surface)', 'var(--surface-2)', 'var(--klein-soft)'][i % 3] }));
  function drawKnot() {
    const R = +ctl.rad.value, g = +ctl.glow.value / 100;
    $('#knot', svg).setAttribute('transform', `rotate(${ang.toFixed(2)})`);
    $('#halo', svg).setAttribute('opacity', (g * .9).toFixed(2));
    $('#kblur', svg).setAttribute('opacity', (.1 + g * .8).toFixed(2));
    let back = '', front = '';
    ORB.forEach(o => {
      const a = o.a + ang * Math.PI / 180 * .6, x = 300 + Math.cos(a) * R * 105, y = 230 + Math.sin(a) * R * 34, s = 12 + Math.sin(a) * 3;
      const shp = o.sq ? `<rect x="${(x - s / 2).toFixed(1)}" y="${(y - s / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" rx="2" fill="${o.fill}" stroke="var(--line)"/>`
        : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(s / 2).toFixed(1)}" fill="${o.fill}" stroke="var(--line)"/>`;
      if (Math.sin(a) < 0) back += shp; else front += shp;
    });
    $('#orbBack', svg).innerHTML = back; $('#orbFront', svg).innerHTML = front;
  }
  function syncCtl() {
    const s = (+ctl.speed.value).toFixed(2), r = (+ctl.rad.value).toFixed(1), g = +ctl.glow.value;
    $('#o-speed').textContent = `${s} 圈/秒`; $('#o-rad').textContent = r; $('#o-glow').textContent = `${g}%`;
    $('#code').innerHTML = `knot.speed    = <b>${s}</b>;  <i>// 圈/秒</i>\norbit.radius  = <b>${r}</b>;   <i>// 扭结半径 = 1</i>\nglow.strength = <b>${(g / 100).toFixed(2)}</b>;`;
    drawKnot();
  }
  Object.values(ctl).forEach(el => el.addEventListener('input', syncCtl));
  function loop(t) {
    knotRaf = 0; if (!demoOpen) return;
    const dt = lastT ? Math.min(t - lastT, cssMs('--ux29-frame-cap')) : 0; lastT = t;
    if (spin && !document.hidden) { ang = (ang + (+ctl.speed.value) * 360 * dt / 1000) % 360; drawKnot(); }
    knotRaf = requestAnimationFrame(loop);
  }
  $('#dplay').addEventListener('click', () => { spin = !spin; $('#dplay').textContent = spin ? '■ 停止旋转' : '▶ 播放旋转'; });
  const rectIn = (el, box) => { const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return { left: a.left - b.left, top: a.top - b.top, width: a.width, height: a.height }; };
  const setRect = r => Object.entries(r).forEach(([k, v]) => dstage.style[k] = v + 'px');
  function openDemo({ moveFocus = !autoOn } = {}) {
    if (demoOpen) return;
    const ki = C.findIndex(c => c.knot);
    if (focusI() !== ki) { goTo(ki); setTimeout(() => openDemo({ moveFocus }), RM() ? 0 : cssMs('--ux29-step') + cssMs('--ux29-open-buffer')); return; }
    edgeAt(null); hoverI = -1;
    demoOpen = true; stage.inert = true; panel.inert = true; spin = !RM(); $('#dplay').hidden = !RM(); $('#dplay').textContent = '▶ 播放旋转';
    demo.hidden = false; demo.classList.remove('closing');
    const nar = narrowQ.matches, slot = $('.slot', demo);
    demo.style.height = nar ? '' : (SH - 48) + 'px';
    if (!nar) {
      const pv = $('.pv', EL[ki]);
      dstage.classList.remove('anim'); setRect(rectIn(pv, demo)); dstage.style.borderRadius = getComputedStyle(document.body).getPropertyValue('--r-md').trim();
      dstage.getBoundingClientRect();
      if (!RM()) dstage.classList.add('anim');
      setRect(rectIn(slot, demo)); dstage.style.borderRadius = '';
    }
    document.body.classList.add('demo-open');
    requestAnimationFrame(() => demo.classList.add('open'));
    syncCtl(); lastT = 0; knotRaf = requestAnimationFrame(loop);
    if (moveFocus) $('#demoTitle').focus({ preventScroll: true });
    if (nar) scrollTo({ top: 0 });
    sr.textContent = '已展开扭结演示';
  }
  function closeDemo(then, { moveFocus = !autoOn } = {}) {
    if (!demoOpen) return;
    const ki = C.findIndex(c => c.knot), nar = narrowQ.matches;
    demo.classList.add('closing'); demo.classList.remove('open');
    const finish = () => { demo.hidden = true; demo.classList.remove('closing'); dstage.classList.remove('anim', 'closing'); demoOpen = false; stage.inert = false; panel.inert = mode === 'grid'; cancelAnimationFrame(knotRaf); knotRaf = 0;
      if (!then && moveFocus) EL[ki].focus({ preventScroll: true }); then?.();
      if (!moveFocus && !autoOn) restoreAutoFocus(); };
    if (nar || RM()) { document.body.classList.remove('demo-open'); finish(); return; }
    setTimeout(() => {
      dstage.classList.add('anim', 'closing'); setRect(rectIn($('.pv', EL[ki]), demo)); dstage.style.borderRadius = getComputedStyle(document.body).getPropertyValue('--r-md').trim();
      setTimeout(() => { document.body.classList.remove('demo-open'); finish(); }, cssMs('--ux29-demo-close'));
    }, cssMs('--dur-1'));
  }
  $('#dclose').addEventListener('click', () => closeDemo());
  $('#minis').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { const to = C.findIndex(c => c.id === b.dataset.go); closeDemo(() => { goTo(to); EL[to].focus({ preventScroll: true }); }); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && demoOpen) closeDemo(); });

  // ---- 自动演示：按钮触发，任何真实操作即停 ----
  const play = $('#play'), bar = $('.bar', play);
  let auto = [], autoOn = false;
  function restoreAutoFocus() {
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement || el.closest('[hidden], [inert]') || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') play.focus({ preventScroll: true });
  }
  function stopAuto() { const wasOn = autoOn; auto.forEach(clearTimeout); auto = []; autoOn = false; $('.lbl', play).textContent = '▶ 自动翻看'; bar.style.transition = 'none'; bar.style.width = '0'; if (wasOn) restoreAutoFocus(); }
  function startAuto() {
    autoOn = true; $('.lbl', play).textContent = '■ 停止';
    const ki = C.findIndex(c => c.knot), at = (s, f) => auto.push(setTimeout(f, s * 1000));
    const total = cssMs('--ux29-auto-duration') / 1000;
    bar.style.transition = 'none'; bar.style.width = '0'; bar.getBoundingClientRect(); bar.style.transition = `width ${total}s linear`; bar.style.width = '100%';
    if (demoOpen) closeDemo();
    if (mode !== 'queue' && !narrowQ.matches) setMode('queue');
    goTo(0);
    [.6, 1.6, 2.6, 3.4].forEach((s, j) => at(s, () => goTo(j + 1)));
    at(4, () => setMode('strip')); [5, 6, 7].forEach((s, j) => at(s, () => goTo(5 + j)));
    at(7.6, () => goTo(ki)); at(8.3, () => openDemo());
    const ramp = (el, a, b, s0, s1) => { for (let s = s0; s <= s1 + 1e-6; s += cssMs('--ux29-auto-tick') / 1000) { const f = (s - s0) / (s1 - s0); at(s, () => { el.value = lerp(a, b, f); syncCtl(); }); } };
    ramp(ctl.speed, .2, .7, 9.4, 10.4); ramp(ctl.rad, 1.6, 2.3, 10.6, 11.6); ramp(ctl.glow, 30, 80, 11.8, 12.6);
    at(13, () => closeDemo(() => { if (!narrowQ.matches) setMode('queue'); }));
    [14, 15, 16, 17].forEach((s, j) => at(s, () => goTo(ki + j + 1)));
    at(17.4, () => setMode('grid'));
    at(total, stopAuto);
  }
  play.addEventListener('click', () => autoOn ? stopAuto() : startAuto());
  ['wheel', 'pointerdown', 'keydown'].forEach(ev => addEventListener(ev, e => {
    const playActivation = play.contains(e.target) && (ev === 'pointerdown' || (ev === 'keydown' && (e.key === 'Enter' || e.key === ' ')));
    if (autoOn && e.isTrusted && !playActivation) stopAuto();
  }, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.hidden && autoOn) stopAuto(); });

  addEventListener('pagehide', () => {
    cancelPointer();
    stopAuto(); edgeAt(null); cancelAnimationFrame(raf); cancelAnimationFrame(knotRaf);
    raf = knotRaf = 0; clearTimeout(fb); clearTimeout(wheelT); clearTimeout(panelT); clearTimeout(settleT);
  });
  addEventListener('pageshow', e => { if (e.persisted) { kick(); if (demoOpen) { lastT = 0; knotRaf = requestAnimationFrame(loop); } } });

  // ---- 启动 ----
  function layoutAll() {
    positionDock(true);
    cancelPointer();
    measure(); sizeStage();
    panel.inert = mode === 'grid' || demoOpen;
    stage.classList.toggle('is-grid', mode === 'grid'); document.body.classList.toggle('is-grid', mode === 'grid');
    stage.classList.toggle('is-strip-clip', mode === 'strip');
    EL.forEach(el => el.classList.toggle('in-strip', mode === 'strip'));
    lastUI = -1; frame(); syncSeg(); syncURL();
    if (demoOpen && !narrowQ.matches) { dstage.classList.remove('anim'); setRect(rectIn($('.slot', demo), demo)); }
  }
  // 容器宽度为 0（如预览面板隐藏时首次加载）先不排，等 ResizeObserver 回调再排
  let rz, ready = false, lastSize = '';
  const relayout = () => { if (main.clientWidth < 200 || innerWidth < 200) return; const k = innerWidth + 'x' + innerHeight + ':' + document.documentElement.clientWidth; if (k === lastSize) return; lastSize = k; layoutAll(); ready = true; };
  new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(relayout, ready ? cssMs('--ux29-resize-delay') : 0); }).observe(main);
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(relayout, ready ? cssMs('--ux29-resize-delay') : 0); });
  relayout(); syncCtl();
  (document.fonts?.ready || Promise.resolve()).then(function after() { if (!ready) return setTimeout(after, cssMs('--ux29-ready-poll')); syncSeg(); syncDock(true); });
  reduceQ.addEventListener?.('change', () => {
    if (RM() && lift?.returning) returnLift(true);
    edgeAt(edge.x);
    spin = !RM(); $('#dplay').hidden = !RM();
    if (RM()) {
      if (PT) { p = PT.to; PT = null; settled(); }
      if (BT) { B = BT.to; BT = null; }
      GT = null; EL.forEach(el => $('.in', el).style.transform = '');
    }
    kick();
  });
})();
