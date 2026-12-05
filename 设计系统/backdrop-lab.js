/* RUX Lab 页背景 · 按压热力点阵（WebGL 画点，位移与发热在脚本里算；静帧一次画完）。
   点阵跟着页面走（画布铺满整页），滚动不用重画。降级与帧循环见 backdrop-pages.js。 */
window.ux44Backdrop && document.getElementById('ux44-field') && window.ux44Backdrop('--ux44-field-power', ctx => {
  'use strict';
  const { clamp, token, nums, spring, stats } = ctx;
  const $ = s => document.querySelector(s);
  const field = $('#ux44-field');
  const CELL = 4;
  const NAMES = ['grid', 'dot-size', 'dot-grow', 'dot-alpha', 'still-radius', 'pit', 'pit-push', 'hover', 'hover-core', 'hover-push', 'hover-heat', 'spring-speed', 'spring-damping', 'band', 'wave-time', 'wave-decay', 'wave-max', 'wave-push', 'wave-heat'];
  let V = null;   // tokens.css 里的视觉与动效数值，打开与重测时读
  const FROZEN = 1, HIDDEN = 2, NOFLY = 4;
  const SOLID = 'a,button,input,select,textarea,label,summary,[role="button"],[role="dialog"],.demo-card,.topnav,.footer,.cmdk-backdrop';
  let gl = null, lost = false, loc = null, vbo = null, flat = null, g2 = null, flatLost = false, colors = null;
  let W = 0, H = 0, ratio = 1, N = 0, home = null, frozen = null, out = null, mask = null, MW = 0, MH = 0, navBottom = 0, diag = 1;
  let sy = 0, mx = 0, my = 0, inside = false, down = false, press = null, waves = [];
  const heat = { x: 0, v: 0 };
  const effect = { renderer: '', fields: { waves: 0, heat: 0 } };

  function context(canvas, kind) {
    try { return canvas.getContext(kind, kind === '2d' ? undefined : { alpha: true, antialias: false, depth: false, stencil: false }); } catch (e) { return null; }
  }
  const rgb = name => { const hex = token(name).replace('#', ''); return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); };
  function setup() {
    const f = v => v.toFixed(4);
    const vertex = `attribute vec2 pos;attribute vec2 fx;uniform vec2 size;uniform float ratio;uniform vec3 c0,c1,c2,c3;varying vec4 tint;
      void main(){float hot=fx.x;
        vec3 c=mix(c0,c1,smoothstep(0.,.22,hot));c=mix(c,c2,smoothstep(.22,.6,hot));c=mix(c,c3,smoothstep(.6,.98,hot));
        float a=(${f(V['dot-alpha'])}+${f(1 - V['dot-alpha'])}*smoothstep(0.,.35,hot))*fx.y;tint=vec4(c*a,a);
        gl_Position=vec4(pos/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);gl_PointSize=(${f(V['dot-size'])}+${f(V['dot-grow'])}*hot)*ratio;}`;
    const fragment = 'precision mediump float;varying vec4 tint;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=tint*(1.-smoothstep(.31,.5,r));}';
    const prog = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(prog, shader); gl.deleteShader(shader);
    }
    gl.bindAttribLocation(prog, 0, 'pos'); gl.bindAttribLocation(prog, 1, 'fx'); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error('WebGL 不可用');
    gl.useProgram(prog);
    loc = {}; for (const key of ['size', 'ratio', 'c0', 'c1', 'c2', 'c3']) loc[key] = gl.getUniformLocation(prog, key);
    gl.uniform3fv(loc.c0, colors[0]); gl.uniform3fv(loc.c1, colors[1]); gl.uniform3fv(loc.c2, colors[2]); gl.uniform3fv(loc.c3, colors[3]);
    vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (out) gl.bufferData(gl.ARRAY_BUFFER, out, gl.DYNAMIC_DRAW);
  }

  effect.init = () => {
    colors = ['--ink-3', '--klein-light', '--klein', '--klein-deep'].map(rgb);
    gl = context(field, 'webgl') || context(field, 'webgl2');
    effect.measure();
    if (!gl) throw Error('WebGL 不可用');
    try { setup(); } catch (e) { gl = null; throw e; }
    effect.renderer = 'WebGL';
    field.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; ctx.lose('WebGL 上下文丢失 · 静帧'); });
    field.addEventListener('webglcontextrestored', () => { lost = false; try { setup(); ctx.restore(); } catch (e) {} });
  };

  /* 量一次：哪些点不画（字底下、卡片底下）、哪些点不动（字周围 24px）、哪里不许别的点飞进去。之后每帧不再读页面布局。 */
  effect.measure = () => {
    V = nums('--ux44-field-', NAMES);
    const GRID = V.grid;
    sy = scrollY; W = document.documentElement.clientWidth; H = Math.max(document.body.offsetHeight, innerHeight);
    ratio = Math.min(ctx.dpr(), 4096 / W, 4096 / H); diag = Math.hypot(innerWidth, innerHeight);
    navBottom = $('.topnav')?.offsetHeight || 0;
    MW = Math.ceil(W / CELL) + 1; MH = Math.ceil(H / CELL) + 1; mask = new Uint8Array(MW * MH);
    const mark = (l, t, r, b, bit) => {
      const x0 = clamp(Math.floor(l / CELL), 0, MW - 1), x1 = clamp(Math.floor(r / CELL), 0, MW - 1), y0 = clamp(Math.floor(t / CELL), 0, MH - 1), y1 = clamp(Math.floor(b / CELL), 0, MH - 1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) mask[y * MW + x] |= bit;
    };
    const range = document.createRange();
    for (const el of document.querySelectorAll('.page-head, .journey-back, .footer')) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        if (!walker.currentNode.nodeValue.trim()) continue;
        range.selectNodeContents(walker.currentNode);
        for (const b of range.getClientRects()) {
          if (!b.width) continue;
          mark(b.left - 24, b.top + sy - 24, b.right + 24, b.bottom + sy + 24, FROZEN | NOFLY);
          mark(b.left - 3, b.top + sy - 3, b.right + 3, b.bottom + sy + 3, HIDDEN);
        }
      }
    }
    for (const el of document.querySelectorAll('.demo-card')) {
      const b = el.getBoundingClientRect();
      mark(b.left - 6, b.top + sy - 6, b.right + 6, b.bottom + sy + 6, HIDDEN | NOFLY);
    }
    const xs = [], fz = [];
    for (let y = GRID / 2; y < H; y += GRID) for (let x = GRID / 2; x < W; x += GRID) {
      const m = mask[(y >> 2) * MW + (x >> 2)];
      if (m & HIDDEN) continue;
      xs.push(x, y); fz.push(m & FROZEN);
    }
    home = Float32Array.from(xs); frozen = Uint8Array.from(fz); N = frozen.length; out = new Float32Array(N * 4);
    rest();
    for (const canvas of [field, flat]) if (canvas) { canvas.width = Math.max(1, Math.round(W * ratio)); canvas.height = Math.max(1, Math.round(H * ratio)); }
    if (gl && vbo && !lost) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, out, gl.DYNAMIC_DRAW); }
  };
  function rest() { for (let i = 0, o = 0; i < N; i++, o += 4) { out[o] = home[2 * i]; out[o + 1] = home[2 * i + 1]; out[o + 2] = 0; out[o + 3] = 1; } }
  const smooth = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

  function compute(power) {
    const PIT = V.pit, HOVER = V.hover, BAND = V.band;
    const px = inside ? mx : -9999, py = inside ? my + sy : -9999, h = heat.x, top = sy + navBottom + 4, count = waves.length;
    for (let i = 0, o = 0; i < N; i++, o += 4) {
      const x0 = home[2 * i], y0 = home[2 * i + 1];
      out[o] = x0; out[o + 1] = y0; out[o + 2] = 0; out[o + 3] = 1;
      if (frozen[i] || y0 < top) continue;
      let sx = 0, sY = 0, hot = 0, dx = x0 - px, dy = y0 - py, r2 = dx * dx + dy * dy;
      if (r2 < PIT * PIT) {
        const r = Math.sqrt(r2), inv = 1 / Math.max(1, r), pit = 1 - smooth(0, PIT, r), hover = 1 - smooth(V['hover-core'], HOVER, r), push = V['hover-push'] * hover + h * pit * (1 - pit) * V['pit-push'];
        sx = dx * inv * push; sY = dy * inv * push; hot = pit * h + V['hover-heat'] * hover;
      }
      for (let k = 0; k < count; k++) {
        const w = waves[k], hi = w.r + BAND, lo = w.r - BAND;
        dx = x0 - w.x; dy = y0 - w.y; r2 = dx * dx + dy * dy;
        if (r2 > hi * hi || (lo > 0 && r2 < lo * lo)) continue;
        const r = Math.sqrt(r2), wave = (1 - smooth(1, BAND, Math.abs(r - w.r))) * w.gain, inv = 1 / Math.max(1, r);
        sx += dx * inv * wave * V['wave-push']; sY += dy * inv * wave * V['wave-push']; hot += wave * V['wave-heat'];
      }
      if (sx === 0 && sY === 0 && hot <= 0) continue;
      const x = x0 + sx * power, y = y0 + sY * power;
      out[o] = x; out[o + 1] = y; out[o + 2] = clamp(hot * power, 0, 1);
      if (y < top || (x >= 0 && y >= 0 && x < W && y < H && (mask[(y >> 2) * MW + (x >> 2)] & NOFLY))) out[o + 3] = 0;
    }
  }
  function drawGL() {
    gl.viewport(0, 0, field.width, field.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, out);
    gl.uniform2f(loc.size, W, H); gl.uniform1f(loc.ratio, ratio); gl.drawArrays(gl.POINTS, 0, N); stats.draws++;
  }
  function drawFlat() {
    if (!flat) {
      flat = document.createElement('canvas'); flat.className = 'ux44-field'; flat.setAttribute('aria-hidden', 'true');
      g2 = context(flat, '2d'); if (!g2) { flat = null; throw Error('画布不可用'); }
      flat.addEventListener('contextlost', () => { flatLost = true; });
      flat.addEventListener('contextrestored', () => { flatLost = false; flat.width = Math.max(1, Math.round(W * ratio)); flat.height = Math.max(1, Math.round(H * ratio)); ctx.refresh(); });
      field.after(flat); flat.width = Math.max(1, Math.round(W * ratio)); flat.height = Math.max(1, Math.round(H * ratio));
    }
    if (flatLost) return;
    g2.setTransform(ratio, 0, 0, ratio, 0, 0); g2.clearRect(0, 0, W, H);
    g2.globalAlpha = V['dot-alpha'];
    const dot = V['still-radius']; g2.fillStyle = token('--ink-3'); g2.beginPath();
    for (let i = 0; i < N; i++) { const x = home[2 * i], y = home[2 * i + 1]; g2.moveTo(x + dot, y); g2.arc(x, y, dot, 0, 6.2832); }
    g2.fill(); stats.draws++;
  }

  effect.setMode = mode => {
    heat.x = heat.v = 0; waves = []; down = false; press = null; stats.waves = stats.heat = 0;
    const useGL = gl && !lost && mode !== 'off';
    field.hidden = !useGL; if (flat) flat.hidden = useGL || mode === 'off';
    if (mode === 'off') return;
    if (mode === 'live' && !useGL) throw Error('WebGL 不可用');
    rest();
    if (useGL) { if (mode === 'live') compute(ctx.power); drawGL(); gl.finish(); } else { drawFlat(); flat.hidden = false; }
  };
  effect.frame = (dt, power) => {
    const target = down ? 1 : 0;
    spring(heat, target, dt, V['spring-speed'], V['spring-damping']);
    if (Math.abs(heat.x - target) < .002 && Math.abs(heat.v) < .02) { heat.x = target; heat.v = 0; }
    if (waves.length) {
      const speed = diag / (V['wave-time'] / 1000);
      for (const w of waves) { w.r += dt * speed; w.gain = 1 - V['wave-decay'] * clamp(w.r / diag, 0, 1); }
      waves = waves.filter(w => w.r < w.reach + V.band);
    }
    compute(power); drawGL(); stats.waves = waves.length; stats.heat = heat.x;
    return heat.x !== target || heat.v !== 0 || waves.length > 0;
  };
  /* 输入：只听，不拦默认行为；触摸不触发。 */
  const blank = t => !(t instanceof Element) || !t.closest(SOLID);
  const opts = { passive: true };
  /* press：谁按着（指针号、起点、时间、能否起波），只认这个指针；pending：合格松手后等紧随的那一次点击。 */
  let pending = null;
  const own = e => press && e.pointerId === press.id;
  const strayed = e => Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6 || e.clientX < 0 || e.clientY < 0 || e.clientX >= innerWidth || e.clientY >= innerHeight;
  const drop = () => { press = null; if (down) { down = false; ctx.wake(); } };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || (press && !own(e))) return;
    if (press && strayed(e)) press.ok = false;   // 只取消起波资格，坑照旧跟着
    mx = e.clientX; my = e.clientY; inside = true; if (ctx.live()) ctx.input();
  }, opts);
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button !== 0 || !ctx.live() || !blank(e.target)) { if (own(e)) drop(); return; }
    mx = e.clientX; my = e.clientY; inside = true; down = true; press = { id: e.pointerId, x: mx, y: my, at: performance.now(), ok: true }; ctx.input();
  }, opts);
  addEventListener('pointerup', e => {
    if (!own(e)) return;
    if (press.ok && !strayed(e)) { const mine = pending = press; setTimeout(() => { if (pending === mine) pending = null; }, 0); }
    drop();
  }, opts);
  addEventListener('pointercancel', e => { if (own(e)) drop(); }, opts);
  const quit = () => { pending = null; drop(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) quit(); });
  document.documentElement.addEventListener('pointerleave', e => {
    if (press && !own(e)) return;
    inside = false; down = false; press = null; if (ctx.live()) ctx.wake();
  }, opts);
  addEventListener('blur', () => { inside = false; quit(); if (ctx.live()) ctx.wake(); });
  addEventListener('click', e => {
    if (!pending || (e.pointerId !== undefined && e.pointerId !== pending.id)) return;   // 没有匹配的松手；别的指针不消费记录
    const from = pending; pending = null;
    if (e.pointerType === 'touch' || e.button !== 0 || e.detail === 0 || !ctx.live() || !blank(e.target)) return;
    /* 按住超过 0.4 秒算“按住”，松手不放波 */
    if (performance.now() - from.at > 400 || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6) return;
    const vy = e.clientY, reach = Math.hypot(Math.max(e.clientX, innerWidth - e.clientX), Math.max(vy, innerHeight - vy));
    waves.push({ x: e.clientX, y: vy + sy, r: 0, gain: 1, reach });
    if (waves.length > V['wave-max']) waves.shift();
    ctx.input();
  }, opts);
  /* 纯滚动不重画（点阵随页面走）：只有变形要跟着光标，或还按着、没回平、有波时才唤醒帧。 */
  addEventListener('scroll', () => { sy = scrollY; if (ctx.live() && (inside || down || heat.x || heat.v || waves.length)) ctx.input(); }, { capture: true, passive: true });
  return effect;
});
