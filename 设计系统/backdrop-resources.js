/* RUX 资源页背景 · 左侧水银滴阅读尺。
   轨是一条细长的块，水银画在一张 44px 宽的窄画布上，染色是垫在当前条目卡下面的一层；三样都跟着页面走，
   滚动时不用逐帧追位置。条目位置只在打开、改窗口大小、字体到位、返回页面时量，滚动和划动中不读页面布局。
   降级与帧循环见 backdrop-pages.js。 */
window.ux44Backdrop && document.getElementById('ux44-res') && window.ux44Backdrop('--ux44-drop-power', ctx => {
  'use strict';
  const { clamp, token, nums, spring, stats } = ctx;
  const $ = s => document.querySelector(s);
  const root = $('#ux44-res'), tint = root.querySelector('.ux44-tint'), clip = root.querySelector('.ux44-clip'), rail = root.querySelector('.ux44-rail'), canvas = root.querySelector('.ux44-drop');
  const CW = 44, PAD = 200, GAP = 4;
  let V = null, B = null, S = null, railW = 1;   // tokens.css 里的视觉与动效数值，打开与重测时读
  let g = null, dye = null, items = [], tops = null, bottoms = null, left = 0, width = 0, maxH = 0, corner = 0, navBottom = 0, footTop = 0, docH = 0, vh = 0, ratio = 1;
  let railX = 0, rad = 9, CH = 0, canvasTop = 0;
  let sy = 0, cy = 0, inside = false, keyMode = false, cur = 0;
  let shownTint = -1, clipTop = -1, drawnY = NaN, drawnTail = NaN, drawnTop = NaN, drawnBeads = 0;
  const drop = { x: 0, v: 0 };
  let beads = [], gloss = '', away = 0;
  const effect = { renderer: 'Canvas 2D', fields: { current: 0, beads: 0 } };
  const centre = i => (tops[i] + bottoms[i]) / 2;
  const fromHash = () => { let el = null; try { el = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) {} return el ? items.indexOf(el.closest('.res-item')) : -1; };

  effect.init = () => {
    try { g = canvas.getContext('2d'); } catch (e) {}
    items = [...document.querySelectorAll('.res-item')];
    if (!g || !items.length) throw Error('画布不可用');
    const start = fromHash(); if (start >= 0) { cur = start; keyMode = true; }
    stats.current = cur;
    canvas.addEventListener('contextlost', () => ctx.lose('画布上下文丢失 · 静帧'));
    canvas.addEventListener('contextrestored', () => { effect.measure(); ctx.restore(); });   // 重设尺寸、变换、渐变和绘制缓存
    effect.measure();
  };
  effect.measure = () => {
    if (!g) return;
    V = nums('--ux44-drop-', ['margin', 'offset', 'radius', 'radius-narrow', 'stretch', 'stretch-max', 'stretch-base', 'spring-speed', 'spring-damping']);
    B = nums('--ux44-bead-', ['spring-speed', 'spring-damping', 'count', 'size', 'size-step', 'size-min', 'tall', 'carry', 'lag', 'settle', 'merge', 'life']);
    S = nums('--ux44-', ['rail-width', 'tint-opacity', 'gloss-opacity', 'gloss-x', 'gloss-y', 'gloss-width', 'gloss-height']);
    railW = S['rail-width'];
    sy = scrollY; vh = innerHeight;
    const n = items.length; tops = new Float64Array(n); bottoms = new Float64Array(n); maxH = 0;
    items.forEach((el, i) => { const b = el.getBoundingClientRect(); if (!i) { left = b.left; width = b.width; } tops[i] = b.top + sy; bottoms[i] = b.bottom + sy; maxH = Math.max(maxH, b.height); });
    corner = parseFloat(getComputedStyle(items[0]).borderTopLeftRadius) || 0;
    navBottom = $('.topnav')?.offsetHeight || 0; docH = document.body.offsetHeight;
    footTop = $('.footer') ? $('.footer').getBoundingClientRect().top + sy : docH;
    const wide = left >= V.margin;
    railX = Math.round((wide ? left - V.offset : left / 2) - railW / 2); rad = wide ? V.radius : V['radius-narrow'];   /* 轨的中线在 railX + railW / 2 */
    ratio = ctx.dpr(); CH = vh + PAD * 2;
    tint.style.width = width + 'px'; tint.style.height = maxH + 'px';
    rail.style.left = railX + 'px'; rail.style.top = tops[0] + 'px'; rail.style.height = (bottoms[n - 1] - tops[0]) + 'px';
    canvas.width = Math.round(CW * ratio); canvas.height = Math.round(CH * ratio);
    canvas.style.width = CW + 'px'; canvas.style.height = CH + 'px'; canvas.style.left = (railX + railW / 2 - CW / 2) + 'px';
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    dye = g.createLinearGradient(CW / 2 - rad, 0, CW / 2 + rad, 0);
    dye.addColorStop(0, token('--klein-deep')); dye.addColorStop(.45, token('--klein-light')); dye.addColorStop(.75, token('--klein')); dye.addColorStop(1, token('--klein-deep'));
    gloss = token('--on-klein');
    shownTint = clipTop = -1; drawnY = NaN;
  };

  function locate(y) {
    let lo = 0, hi = tops.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (tops[mid] - GAP <= y) lo = mid; else hi = mid - 1; }
    return y >= tops[lo] - GAP && y <= bottoms[lo] + GAP ? lo : -1;
  }
  function setCurrent(i) {
    if (i === cur) return;
    const hops = Math.abs(i - cur); cur = i; stats.current = i; away = 0;
    if (!ctx.live()) return;
    if (hops >= 2) {
      const count = Math.min(B.count, hops - 1);
      beads = Array.from({ length: count }, (_, k) => ({ x: drop.x, v: drop.v * B.carry, lag: B.lag / 1000 * (k + 1), age: 0, r: Math.max(B['size-min'], rad * (B.size - B['size-step'] * k)) }));
    }
    ctx.wake();
  }
  function follow() { if (!tops || keyMode || !inside || cy < navBottom) return; const i = locate(cy + sy); if (i >= 0) setCurrent(i); }

  function paint() {
    const y = drop.x - canvasTop, cx = CW / 2, sign = Math.sign(drop.v) || 1;
    const stretch = Math.min(V['stretch-max'] * ctx.power / V['stretch-base'], Math.abs(drop.v) * V.stretch * ctx.power), tail = y - sign * stretch;
    if (y === drawnY && tail === drawnTail && canvasTop === drawnTop && !beads.length && !drawnBeads) return false;
    drawnY = y; drawnTail = tail; drawnTop = canvasTop; drawnBeads = beads.length;
    g.clearRect(0, 0, CW, CH); g.fillStyle = dye;
    for (const b of beads) { const by = b.x - canvasTop; if (Math.abs(b.x - drop.x) > rad * B.merge) { g.beginPath(); g.ellipse(cx, by, b.r, b.r * B.tall, 0, 0, 6.2832); g.fill(); } }
    g.beginPath(); g.moveTo(cx - rad, y); g.bezierCurveTo(cx - rad, y - sign * rad, cx - 1.4, tail, cx, tail - sign * rad * .45);
    g.bezierCurveTo(cx + 1.4, tail, cx + rad, y - sign * rad, cx + rad, y); g.closePath(); g.fill();
    g.beginPath(); g.arc(cx, y, rad, 0, 6.2832); g.fill();
    g.fillStyle = gloss; g.globalAlpha = S['gloss-opacity']; g.beginPath(); g.ellipse(cx - rad * S['gloss-x'], y - rad * S['gloss-y'], rad * S['gloss-width'], rad * S['gloss-height'], 0, 0, 6.2832); g.fill(); g.globalAlpha = 1;
    return true;
  }
  function render(dt) {
    let wrote = false;
    const top = sy + navBottom;
    if (top !== clipTop) { clipTop = top; clip.style.clipPath = 'inset(' + top + 'px 0 ' + Math.max(0, docH - footTop) + 'px 0)'; wrote = true; }
    if (shownTint !== cur) {
      shownTint = cur;
      tint.style.transform = 'translate(' + left + 'px,' + tops[cur] + 'px)';
      tint.style.clipPath = 'inset(0 0 ' + (maxH - (bottoms[cur] - tops[cur])) + 'px 0 round ' + corner + 'px)';
      tint.style.opacity = S['tint-opacity']; wrote = true;
    }
    const dest = centre(cur);
    let moving = false;
    away = dest < sy - PAD || dest > sy + vh + PAD ? away + 1 : 0;
    if (away > 2) beads = [];   // 当前条在视口外：直接落到位、停帧
    else if (away) moving = true;   // 锚点跳转时页面可能晚一两帧才滚到位，先等一下
    else {
      if (Math.abs(dest - drop.x) > vh * 1.5) drop.x = clamp(drop.x, sy - 300, sy + vh + 300);   // 隔得太远时从视口边上进来，不从几屏外飞
      spring(drop, dest, dt, V['spring-speed'], V['spring-damping']);
      for (const b of beads) { b.age += dt; if (b.age > b.lag) spring(b, drop.x, dt, B['spring-speed'], B['spring-damping']); }
      if (beads.length) beads = beads.filter(b => b.age < B.life / 1000 && !(b.age > b.lag + B.settle / 1000 && Math.abs(b.x - drop.x) < rad * B.merge));
      moving = Math.abs(dest - drop.x) > .3 || Math.abs(drop.v) > 3 || beads.length > 0;
    }
    if (!moving) { drop.x = dest; drop.v = 0; }
    let want = canvasTop;
    if (moving) { if (Math.abs(canvasTop - (sy - PAD)) > 150) want = sy - PAD; }
    else if (drop.x < canvasTop + 60 || drop.x > canvasTop + CH - 60) want = Math.round(drop.x - CH / 2);
    if (want !== canvasTop || Number.isNaN(drawnY)) { canvasTop = want; canvas.style.transform = 'translateY(' + canvasTop + 'px)'; wrote = true; }
    if (paint()) wrote = true;
    if (wrote) stats.draws++;
    stats.current = cur; stats.beads = beads.length;
    return moving;
  }

  effect.setMode = mode => {
    const on = mode === 'live' && !!g;
    root.hidden = !on; stats.beads = 0; stats.current = cur;
    if (mode === 'live' && !g) throw Error('画布不可用');
    if (!on) return;
    sy = scrollY; drop.x = centre(cur); drop.v = 0; beads = [];
    canvasTop = Math.round(drop.x - CH / 2); shownTint = clipTop = -1; drawnY = NaN;
    render(0);
  };
  effect.frame = dt => render(dt);

  const opts = { passive: true };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; cy = e.clientY; inside = true; keyMode = false; follow(); if (ctx.live()) ctx.input(); }, opts);
  const leave = () => { inside = false; };
  document.documentElement.addEventListener('pointerleave', leave, opts); addEventListener('blur', leave);
  addEventListener('scroll', () => { sy = scrollY; follow(); if (ctx.live()) ctx.input(); }, { capture: true, passive: true });
  document.addEventListener('focusin', e => {
    const item = e.target.closest?.('.res-item');
    if (!item || !e.target.matches(':focus-visible')) return;
    const i = items.indexOf(item); if (i >= 0) { keyMode = true; setCurrent(i); }
  });
  addEventListener('hashchange', () => { const i = fromHash(); if (i >= 0) { keyMode = true; setCurrent(i); } });
  return effect;
});
