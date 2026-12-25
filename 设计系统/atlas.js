/* UX28 知识星图：原生 Canvas 星系导航；数据由生成器注入。 */
(() => {
  const G = window.RUX_GRAPH, N = G.nodes, IDS = Object.keys(N).sort(), SITE = window.RUX_BASE || '';
  const hasNode = k => Object.hasOwn(N, k);
  const theme = getComputedStyle(document.documentElement), values = new Map(), metrics = new Map(), colors = new Map();
  const css = name => { if (!values.has(name)) values.set(name, theme.getPropertyValue(name).trim()); return values.get(name); };
  const metric = name => { if (!metrics.has(name)) metrics.set(name, parseFloat(css('--ux28-' + name))); return metrics.get(name); };
  const rgb = name => { if (!colors.has(name)) colors.set(name, css(name).match(/[a-f\d]{2}/gi).map(x => parseInt(x, 16))); return colors.get(name); };
  const color = (name, alpha = 1) => `rgba(${rgb(name).join(',')},${alpha})`;
  const font = (weight, size, family = '--font-sans') => `${weight} ${metric(size)}px ${css(family)}`;
  const WHITE = rgb('--surface');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let RM = reduce.matches || /nomotion/.test(location.search);
  const nb = {}; IDS.forEach(k => nb[k] = new Map());
  Object.entries(G.edges).forEach(([a, es]) => es.forEach(e => { if (!hasNode(e.to) || !hasNode(a)) return;
    if (!nb[a].has(e.to)) nb[a].set(e.to, { why: e.why, from: a }); if (!nb[e.to].has(a)) nb[e.to].set(a, { why: e.why, from: a }); }));
  const AREAS = {}; IDS.forEach(k => (AREAS[k.slice(0, 2)] ||= []).push(k));
  const CODES = Object.keys(AREAS).sort();
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const deg = k => nb[k].size, RAD = k => { const d = deg(k); return d >= 10 ? 4.6 : d >= 5 ? 3.6 : d >= 1 ? 2.8 : 2.2; };
  const mostConnected = ids => ids.slice().sort((a, b) => deg(b) - deg(a) || a.localeCompare(b))[0];

  // ---- 三维星位：8 个星团排在星系盘上，团内球状分布 ----
  const r = rng(9), S = {}, CEN = {};
  CODES.forEach((c, i) => {
    const th = i / CODES.length * Math.PI * 2 + .3, R = 330 + (i % 2) * 60;
    CEN[c] = [Math.cos(th) * R, Math.sin(th * 2) * 45 - 10, Math.sin(th) * R];
    const ids = AREAS[c], n = ids.length, rad = 46 + 9 * Math.sqrt(n);
    ids.forEach((k, j) => { const yy = 1 - 2 * (j + .5) / n, rr = Math.sqrt(1 - yy * yy), ph = j * 2.39996 + i, f = .55 + .45 * r();
      S[k] = [CEN[c][0] + Math.cos(ph) * rr * rad * f, CEN[c][1] + yy * rad * .8 * f, CEN[c][2] + Math.sin(ph) * rr * rad * f]; });
  });
  const PH = {}; IDS.forEach(k => PH[k] = r() * 6.28);
  const SPEC = Array.from({ length: 8 }, (_, i) => rgb('--star-spec-' + i));
  const TINT = { '00': 2, '01': 0, '02': 4, '03': 6, '04': 1, '05': 3, '06': 7, '07': 5 };
  const SC = {}; IDS.forEach(k => { const i = clamp(TINT[k.slice(0, 2)] + Math.round(r() * 2 - 1), 0, SPEC.length - 1); SC[k] = SPEC[i]; });
  const DUST = Array.from({ length: 1000 }, () => { const u = r() * 2 - 1, t = r() * Math.PI * 2, d = 1100 + r() * 1400, q = Math.sqrt(1 - u * u);
    return { p: [Math.cos(t) * q * d, u * d * .6, Math.sin(t) * q * d], s: .4 + r() * .9, a: .15 + r() * .55, ph: r() * 6.28, sp: .3 + r() * .9 }; });
  // 星系盘：两条对数旋臂 + 中心核球
  const DISK = Array.from({ length: 2200 }, (_, i) => { const arm = i % 2, R = 50 + Math.pow(r(), .85) * 620, t = arm * Math.PI + Math.log(R / 50) * 1.9 + (r() - .5) * (.5 + 120 / R);
    const thick = (1 - R / 720) * 34 + 6;
    return { p: [Math.cos(t) * R, (r() - .5) * thick, Math.sin(t) * R], R, s: .5 + r() * .8, a: (.1 + r() * .35) * (R < 160 ? 1.4 : 1), warm: R < 140 }; });

  // ---- 波动：从星系中心向外扩散的起伏，星、星尘、航线一起动 ----
  const WAVE = (x, z, t) => RM ? 0 : Math.sin(t * .9 - Math.hypot(x, z) * .011) * metric('wave-primary') + Math.sin(t * .37 + x * .004) * metric('wave-secondary');
  const SD = {};
  function moveStars(t) { IDS.forEach(k => { const p = S[k], ph = PH[k];
    SD[k] = [p[0] + (RM ? 0 : Math.sin(t * .5 + ph) * 3), p[1] + WAVE(p[0], p[2], t), p[2] + (RM ? 0 : Math.cos(t * .43 + ph) * 3)]; }); }

  const sky = document.getElementById('sky'), cv = sky.querySelector('canvas'), ctx = cv.getContext('2d'), dot = document.getElementById('dot'),
    panel = document.getElementById('card'), body = panel.querySelector('.ux28-body'), hudName = document.getElementById('hudName'), hudDot = document.getElementById('hudDot');
  let W = 0, H = 0, dpr = 1, F = 800, homeX = null;
  const DMIN = metric('distance-min'), DMAX = metric('distance-max'), HOME = { T: [0, 0, 0], dist: metric('distance-home'), pitch: .42 };
  const cam = { T: [0, 0, 0], yaw: .6, pitch: .42, dist: metric('distance-opening') };              // 开场从远处缓缓推近
  const tgt = { T: [0, 0, 0], yaw: .6, pitch: .42, dist: HOME.dist };
  let sel = null, hot = null, hotRel = null, hotT0 = 0, ptr = null, drag = null, spin = 0, last = performance.now(), simT = 0;

  function size() {
    const first = !W, wasFitted = homeX !== null, wasHome = !sel && tgt.dist >= HOME.dist;
    // 用文档中的实际位置填满首屏余量；手机仍由独立的画布高度规则控制。
    sky.style.setProperty('--ux28-header-clearance', `${sky.getBoundingClientRect().top + scrollY}px`);
    sky.style.setProperty('--ux28-topnav-height', `${document.querySelector('.topnav').getBoundingClientRect().height}px`);
    W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr; F = Math.min(W, H * 1.3) * .95;
    fitHome();
    if (first && homeX !== null) cam.dist = metric('distance-opening') * HOME.dist / metric('distance-home');
    if (wasHome && (wasFitted || homeX !== null)) Object.assign(tgt, { T: [...HOME.T], dist: HOME.dist, pitch: HOME.pitch });
    return W > 100;
  }
  const CX = () => homeX ?? (W < 860 ? W / 2 : W * .42);
  function fitHome() {
    HOME.dist = metric('distance-home'); homeX = null;
    // 断点按窗口判断，避免滚动条把 860px 的桌面画布误判成手机。
    if (innerWidth < 860 || innerWidth >= metric('home-fit-breakpoint')) return;
    const margin = metric('frame-margin'), right = panel.getBoundingClientRect().left - cv.getBoundingClientRect().left - margin;
    homeX = right / 2;
    const cp = Math.cos(HOME.pitch), sp = Math.sin(HOME.pitch);
    const fit = (p, width, height, drift = 0, wave = 0) => {
      const radius = Math.hypot(Math.abs(p[0]) + drift, Math.abs(p[2]) + drift);
      const hx = homeX - margin - width, hy = H / 2 - margin - height;
      // 对任意 yaw 解析求投影边界；同时包住星位漂移、波动和文字外框。
      for (const y of [p[1] - wave, p[1] + wave]) {
        HOME.dist = Math.max(HOME.dist, radius * Math.hypot(F / hx, cp) - y * sp);
        for (const sign of [-1, 1]) HOME.dist = Math.max(HOME.dist,
          sign * F * y * cp / hy - y * sp + radius * Math.abs(sign * F * sp / hy + cp));
      }
    };
    IDS.forEach(k => fit(S[k], 0, 0, metric('frame-drift'), metric('wave-primary') + metric('wave-secondary')));
    ctx.save(); ctx.font = font(500, 'name-size', '--font-mono'); ctx.textBaseline = 'middle';
    CODES.forEach(c => {
      const area = N[AREAS[c][0]].area, short = area.endsWith('基础') ? area.slice(0, -2) : area.indexOf('与') >= 4 ? area.slice(0, area.indexOf('与')) : area;
      const text = ctx.measureText(`${c}  ${W < 860 ? short : area}`), pad = metric('label-padding') + metric('label-stroke') / 2;
      fit([CEN[c][0], CEN[c][1] - 95, CEN[c][2]], text.width / 2 + pad,
        Math.max(metric('label-half-height'), text.actualBoundingBoxAscent + pad, text.actualBoundingBoxDescent + pad));
    });
    ctx.restore();
  }
  function proj(p, camera = cam) {
    const x = p[0] - camera.T[0], y = p[1] - camera.T[1], z = p[2] - camera.T[2], cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw), cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
    const x1 = x * cy - z * sy, z1 = x * sy + z * cy, y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp, zz = z2 + camera.dist;
    if (zz < 40) return null;
    const s = F / zz; return [CX() + x1 * s, H * .5 + y2 * s, s, zz];
  }
  const depthA = q => clamp(1.25 - (q[3] - cam.dist) / 900, .3, 1);
  const zoomF = () => clamp((1250 - cam.dist) / 850, 0, 1);   // 0 = 全星系，1 = 近景

  // ---- 卡片 ----
  let shown = '';
  function card() {
    const k = sel || hot, key = `${k}|${sel && hotRel ? hotRel : ''}|${sel}`;
    if (key === shown) return; shown = key;
    const fill = () => {
      if (!k) { body.innerHTML = `<div class="ux28-meta">${IDS.length} 颗星 · ${CODES.length} 个星团</div><h2>知识星图</h2>
        <p class="ux28-q">每个星团是一个领域，每颗星是一个概念，连线连起相关的概念。滚轮拉近能看到每颗星的名字；指到一颗星看它是什么；点它，就能看清它的每条连线。</p>
        <p class="ux28-hint">星越亮，连着的概念越多；空心星是编写中。</p>`; return; }
      const n = N[k], rel = [...nb[k].keys()].sort();
      let route = '';
      if (sel && hotRel) { const rr = nb[sel].get(hotRel), [a, b] = rr.from === sel ? [sel, hotRel] : [hotRel, sel];
        route = `<div class="ux28-route"><b>连线：${esc(N[a].title)} → ${esc(N[b].title)}</b>${esc(rr.why)}</div>`; }
      body.innerHTML = `<div class="ux28-meta">${k} · ${esc(n.area)} · ${n.status === 'pub' ? '已上线' : '编写中'}${sel === k ? ' · 已锁定' : ''}</div><h2>${esc(n.title)}</h2><p class="ux28-q">${esc(n.q)}</p>${route}
        <div class="ux28-rel">${rel.length ? `${rel.length} 条连线${sel === k ? '：指到亮起的星看原因' : ' · 点一下点开'}<ul>${rel.slice(0, 9).map(x => `<li>${esc(N[x].title)}</li>`).join('')}${rel.length > 9 ? `<li>…共 ${rel.length} 个</li>` : ''}</ul>` : '暂无连线'}</div>
        <a class="ux28-go" href="${SITE + n.url}">${n.status === 'pub' ? '阅读这篇' : '看领域提纲'}<span class="ux28-a" aria-hidden="true">→</span></a>${sel === k ? '<p class="ux28-hint">Esc 或点空白处返回星系</p>' : ''}`;
    };
    if (RM) return fill();
    body.classList.add('ux28-out'); clearTimeout(body._t); body._t = setTimeout(() => { fill(); setTimeout(() => body.classList.remove('ux28-out'), metric('card-reveal')); }, metric('card-delay'));
  }

  // ---- 跃迁：镜头飞向选中星与它的相关星 ----
  function fitFrame(grp) {
    const margin = metric('frame-margin'), bounds = [margin, margin, W - margin, H - margin];
    if (W >= 860) bounds[2] = Math.min(bounds[2], document.getElementById('card').getBoundingClientRect().left - cv.getBoundingClientRect().left - margin);
    // 为波动与漂移的全部范围预留空间，锁定后也不会随时间越过边缘。
    const drift = RM ? 0 : metric('frame-drift'), wave = RM ? 0 : metric('wave-primary') + metric('wave-secondary');
    const points = grp.flatMap(k => [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [S[k][0] + x * drift, S[k][1] + y * wave, S[k][2] + z * drift]))));
    const fits = () => points.every(p => { const q = proj(p, tgt); return q && q[0] >= bounds[0] && q[0] <= bounds[2] && q[1] >= bounds[1] && q[1] <= bounds[3]; });
    while (!fits() && tgt.dist < DMAX) tgt.dist = Math.min(DMAX, tgt.dist * metric('frame-distance-step'));
  }
  function jump(k) {
    if (k && !hasNode(k)) return;
    if (!W) size(); // ?focus= 在首帧之前也必须使用实际画布尺寸。
    if (k) { const grp = [k, k, ...nb[k].keys()], C3 = [0, 1, 2].map(i => grp.reduce((t, x) => t + S[x][i], 0) / grp.length);
      const dmax = Math.max(120, ...grp.map(x => Math.hypot(S[x][0] - C3[0], S[x][1] - C3[1], S[x][2] - C3[2])));
      const yawT = Math.atan2(-C3[0], -C3[2]); let dy = ((yawT - tgt.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      Object.assign(tgt, { T: C3, dist: clamp(dmax * 2.1, 420, 1300), yaw: tgt.yaw + dy * .35, pitch: .38 }); fitFrame(grp); }
    else Object.assign(tgt, { T: [...HOME.T], dist: HOME.dist, pitch: HOME.pitch });
    sel = k; hotRel = null; card(); if (typeof syncList === 'function') syncList();
  }

  function routePts(a, b) {
    const A = SD[a], B = SD[b], M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 40 - Math.hypot(A[0] - B[0], A[2] - B[2]) * .12, (A[2] + B[2]) / 2], out = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20, u = 1 - t; out.push(proj([u * u * A[0] + 2 * u * t * M[0] + t * t * B[0], u * u * A[1] + 2 * u * t * M[1] + t * t * B[1], u * u * A[2] + 2 * u * t * M[2] + t * t * B[2]])); }
    return out;
  }
  function stroke(pts) { ctx.beginPath(); let st = false; pts.forEach(q => { if (!q) { st = false; return; } if (!st) { ctx.moveTo(q[0], q[1]); st = true; } else ctx.lineTo(q[0], q[1]); }); ctx.stroke(); }
  // 锁定框：四个细角框从外向内收拢
  function reticle(x, y, rad, color, prog) {
    const e = 1 - Math.pow(1 - prog, 3), R = rad + 9 + 16 * (1 - e), L = 6, rot = (1 - e) * Math.PI / 4;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.strokeStyle = color; ctx.globalAlpha = .4 + .6 * e; ctx.lineWidth = 1.5;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.moveTo(sx * R, sy * (R - L)); ctx.lineTo(sx * R, sy * R); ctx.lineTo(sx * (R - L), sy * R); ctx.stroke(); });
    ctx.restore();
  }

  let P = {};
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = css('--space'); ctx.fillRect(0, 0, W, H);
    const nx = Math.sin(cam.yaw) * 120;
    [[W * .3 + nx, H * .35, W * .55, color('--klein', .13)], [W * .72 - nx, H * .7, W * .45, color('--klein-light', .08)], [W * .55, H * .2 + nx * .3, W * .3, color('--ux28-nebula-third', .05)]].forEach(([x, y, rr, c]) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, c); g.addColorStop(1, color('--space', 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); });
    DUST.forEach(d => { const q = proj(d.p); if (!q) return; const tw = RM ? 1 : .65 + .35 * Math.sin(simT * d.sp + d.ph);
      ctx.fillStyle = `rgba(${rgb('--console-ink').join(',')},${(d.a * tw).toFixed(3)})`; const ds = Math.min(d.s * Math.max(q[2] * 1.4, 1), 1.8); ctx.fillRect(q[0], q[1], ds, ds); });
    const core = proj([0, WAVE(0, 0, simT), 0]); if (core) { const rr = 230 * core[2]; const g = ctx.createRadialGradient(core[0], core[1], 0, core[0], core[1], rr);
      g.addColorStop(0, color('--ux28-core', .28)); g.addColorStop(.25, color('--ux28-core-halo', .12)); g.addColorStop(1, color('--space', 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(core[0], core[1], rr, rr * (.35 + Math.sin(cam.pitch) * .6), 0, 0, 7); ctx.fill(); }
    DISK.forEach(d => { const q = proj([d.p[0], d.p[1] + WAVE(d.p[0], d.p[2], simT) * .8, d.p[2]]); if (!q) return;
      ctx.fillStyle = d.warm ? `rgba(${rgb('--ux28-disk-warm').join(',')},${(d.a * depthA(q)).toFixed(3)})` : `rgba(${rgb('--ux28-disk-cool').join(',')},${(d.a * depthA(q)).toFixed(3)})`; const s = Math.min(d.s * q[2] * 1.5, 1.8); ctx.fillRect(q[0], q[1], s, s); });

    P = {}; IDS.forEach(k => P[k] = proj(SD[k]));
    const zf = zoomF(), focus = sel || hot, lit = focus ? new Set([focus, ...nb[focus].keys()]) : null;
    // 星团内淡连线：拉得越近越清楚
    ctx.lineWidth = 1;
    CODES.forEach(c => { const cq = proj([CEN[c][0], CEN[c][1] + WAVE(CEN[c][0], CEN[c][2], simT), CEN[c][2]]); if (!cq) return;
      AREAS[c].forEach(k => { const q = P[k]; if (!q) return; ctx.strokeStyle = `rgba(${rgb('--ux28-cluster-line').join(',')},${((lit && !lit.has(k) ? .02 : .05 + .1 * zf) * depthA(q)).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(cq[0], cq[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }); });
    // 航线
    if (focus) nb[focus].forEach((_, k) => { const on = sel && k === hotRel; ctx.strokeStyle = on ? color('--signal', .95) : sel ? color('--ux28-route', .5) : color('--ux28-route', .35); ctx.lineWidth = on ? 2 : 1.1; stroke(routePts(focus, k)); });
    // 星：恒星色（蓝白 → 白 → 淡黄 → 橙），亮核 + 彩色光晕；关系多的大星带星芒并闪烁
    const order = IDS.filter(k => P[k]).sort((a, b) => P[b][3] - P[a][3]);
    order.forEach(k => {
      const q = P[k], dA = depthA(q), pub = N[k].status === 'pub', isSel = k === sel, isHot = k === hot || k === hotRel, c = SC[k];
      const tw = RM ? 1 : 1 + .1 * Math.sin(simT * (1.1 + PH[k] % 1.3) + PH[k]);
      let rad = RAD(k) * clamp(q[2] * 1.15, .55, 3) * tw, a = dA;
      if (lit && !lit.has(k)) a *= .25;
      if (isSel) rad *= 1.7; else if (isHot) rad *= 1.35;
      const rgb = c.join(','), core = isSel ? WHITE.join(',') : c.map((v, i) => lerp(v, WHITE[i], .6) | 0).join(',');
      // 外层光晕（星色）
      const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], rad * (isSel ? 8 : 5.5));
      g.addColorStop(0, `rgba(${rgb},${(.55 * a).toFixed(3)})`); g.addColorStop(.35, `rgba(${rgb},${(.16 * a).toFixed(3)})`); g.addColorStop(1, color('--space', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], rad * (isSel ? 8 : 5.5), 0, 7); ctx.fill();
      // 星芒：关系 ≥ 5 的星，选中时拉长
      if ((deg(k) >= 5 || isSel || isHot) && a > .3) {
        const L = rad * (isSel ? 9 : deg(k) >= 10 ? 5.5 : 3.8) * (RM ? 1 : .85 + .15 * Math.sin(simT * 1.7 + PH[k])), rot = isSel && !RM ? simT * .15 : PH[k] % .6;
        ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(rot); ctx.globalCompositeOperation = 'lighter';
        [[1, 0], [0, 1]].forEach(([dx, dy]) => { const lg = ctx.createLinearGradient(-dx * L, -dy * L, dx * L, dy * L);
          lg.addColorStop(0, css('--ux28-transparent')); lg.addColorStop(.5, `rgba(${core},${(.75 * a).toFixed(3)})`); lg.addColorStop(1, css('--ux28-transparent'));
          ctx.strokeStyle = lg; ctx.lineWidth = isSel ? 1.6 : 1; ctx.beginPath(); ctx.moveTo(-dx * L, -dy * L); ctx.lineTo(dx * L, dy * L); ctx.stroke(); });
        ctx.restore();
      }
      // 亮核
      ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, 7);
      if (pub) { const cg = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], rad); cg.addColorStop(0, `rgba(${WHITE.join(',')},${a.toFixed(3)})`); cg.addColorStop(.55, `rgba(${core},${a.toFixed(3)})`); cg.addColorStop(1, `rgba(${rgb},${(a * .9).toFixed(3)})`);
        ctx.fillStyle = cg; ctx.fill(); }
      else { ctx.strokeStyle = `rgba(${core},${a.toFixed(3)})`; ctx.lineWidth = 1.3; ctx.stroke(); }
    });

    // ---- 文字 ----
    ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; const boxes = [];
    // 桌面卡片覆盖画布；文字沿用取景的安全边，每帧读取当前卡片位置。
    const edge = metric('label-edge'), right = innerWidth < 860 ? W - edge : Math.min(W - edge,
      panel.getBoundingClientRect().left - cv.getBoundingClientRect().left - metric('frame-margin'));
    const free = b => !boxes.some(o => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]));
    const put = (t, x, y, font, fill, force) => { ctx.font = font; ctx.textAlign = 'left'; const text = ctx.measureText(t), w = text.width;
      const pad = metric('label-padding'), step = metric('label-step');
      const above = Math.max(metric('label-half-height'), text.actualBoundingBoxAscent + pad), below = Math.max(metric('label-half-height'), text.actualBoundingBoxDescent + pad);
      const box = yy => [x - pad, yy - above, x + w + pad, yy + below];
      if (force) {
        x = clamp(x, edge + pad, right - w - pad); y = clamp(y, edge + above, H - edge - below);
        const origin = y; let found = false;
        for (let i = 0; i <= Math.ceil(H / step) && !found; i++) {
          for (const sign of i ? [-1, 1] : [1]) {
            const yy = clamp(origin + sign * i * step, edge + above, H - edge - below);
            if (free(box(yy))) { y = yy; found = true; break; }
          }
        }
        if (!found) return false;
      }
      const b = box(y);
      if (!free(b) || b[0] < edge || b[2] > right || b[1] < edge || b[3] > H - edge) return false; boxes.push(b);
      ctx.strokeStyle = color('--space', .85); ctx.lineWidth = metric('label-stroke'); ctx.strokeText(t, x, y); ctx.fillStyle = fill; ctx.fillText(t, x, y); return [x, y]; };
    const sideOf = q => q[0] >= CX() ? 1 : -1;
    // 引线标签：名字沿"离开星系中心"的方向拉出去
    const leader = (k, color, font) => { const q = P[k]; if (!q) return; let sx = sideOf(q); const rad = RAD(k) * clamp(q[2] * 1.15, .55, 3) * 1.35 + 14;
      ctx.font = font; const t = N[k].title, w = ctx.measureText(t).width;
      if (q[0] + sx * (rad + 40 + w) < edge || q[0] + sx * (rad + 40 + w) > right) sx = -sx;   // 放不下就换到另一侧
      const x1 = q[0] + sx * rad * .7, y1 = q[1] - rad * .7, x2 = x1 + sx * metric('leader-length'), y2 = y1 - metric('leader-length'), x3 = x2 + sx * 10;
      const label = put(t, sx > 0 ? x3 + 6 : x3 - 6 - w, y2, font, color, true); if (!label) return;
      ctx.strokeStyle = color; ctx.globalAlpha = .7; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, label[1]); ctx.lineTo(sx > 0 ? label[0] - 6 : label[0] + w + 6, label[1]); ctx.stroke(); ctx.globalAlpha = 1; };
    if (focus) {
      leader(focus, sel ? css('--signal') : css('--surface'), font(700, sel ? 'selected-size' : 'hover-size', '--font-display'));
      if (sel && hotRel) leader(hotRel, css('--signal'), font(600, 'relation-size'));
      if (sel && hotRel) { const pts = routePts(sel, hotRel), m = pts[10]; if (m) { const why = nb[sel].get(hotRel).why, t = why.length > 24 ? why.slice(0, 23) + '…' : why;
        ctx.font = font(500, 'reason-size'); const w = ctx.measureText(t).width;
        put(t, m[0] - w / 2, m[1] - metric('reason-offset'), ctx.font, css('--signal'), true); } }
      [...nb[focus].keys()].sort((a, b) => deg(b) - deg(a)).forEach(k => { const q = P[k]; if (!q || k === hotRel) return;
        if (!put(N[k].title, q[0] + 10, q[1], font(500, 'name-size'), color('--ux28-label', .85))) { ctx.font = font(500, 'name-size');
          if (!put(N[k].title, q[0] - 10 - ctx.measureText(N[k].title).width, q[1], ctx.font, color('--ux28-label', .85)) && sel && innerWidth < 860)
            leader(k, color('--ux28-label', .85), ctx.font); } });
    } else if (zf > .25) {
      // 拉近后逐步显示星名（大星优先，放不下的不显示）
      const la = clamp((zf - .25) / metric('name-fade-span'), 0, 1);
      order.slice().reverse().sort((a, b) => P[b][2] * RAD(b) - P[a][2] * RAD(a)).forEach(k => { const q = P[k];
        put(N[k].title, q[0] + 8 + RAD(k) * q[2], q[1], font(500, 'name-size'), `rgba(${rgb('--ux28-label').join(',')},${(la * Math.max(.85 * depthA(q), metric('name-alpha-min'))).toFixed(3)})`); });
    }
    const ca = lerp(.95, metric('cluster-alpha-min'), zf);
    CODES.forEach(c => { const q = proj([CEN[c][0], CEN[c][1] - 95, CEN[c][2]]); if (!q) return; ctx.font = font(500, 'name-size', '--font-mono');
      const area = N[AREAS[c][0]].area, short = area.endsWith('基础') ? area.slice(0, -2) : area.indexOf('与') >= 4 ? area.slice(0, area.indexOf('与')) : area;
      const t = `${c}  ${W < 860 ? short : area}`, w = ctx.measureText(t).width;
      put(t, q[0] - w / 2, q[1], ctx.font, `rgba(${rgb('--console-dim').join(',')},${Math.max(metric('cluster-alpha-min'), (focus && focus.slice(0, 2) !== c ? .4 : 1) * ca * depthA(q)).toFixed(3)})`, !sel && zf <= .25); });
    // 锁定框
    const now = performance.now(), prog = RM ? 1 : clamp((now - hotT0) / metric('reticle-duration'), 0, 1);
    if (sel && P[sel]) reticle(P[sel][0], P[sel][1], RAD(sel) * clamp(P[sel][2] * 1.15, .55, 3) * 1.35, css('--signal'), 1);
    const aim = sel ? hotRel || (hot && hot !== sel ? hot : null) : hot;
    if (aim && P[aim]) reticle(P[aim][0], P[aim][1], RAD(aim) * clamp(P[aim][2] * 1.15, .55, 3) * 1.35, sel && aim === hotRel ? css('--signal') : css('--surface'), prog);
    // 视野指示
    hudName.textContent = cam.dist > 1000 ? '全星系' : cam.dist > 500 ? '星团' : '近景';
    hudDot.style.left = (100 * (1 - (Math.log(cam.dist) - Math.log(DMIN)) / (Math.log(DMAX) - Math.log(DMIN)))).toFixed(1) + '%';
  }

  function pickAt(x, y) { let best = null, bd = 1e9; IDS.forEach(k => { const q = P[k]; if (!q) return; const d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = k; } }); return bd < metric('hit-radius') ? best : null; }
  function onHover() {
    if (!ptr || drag?.moved) return;
    const k = pickAt(ptr.x, ptr.y);
    if (k !== hot) { hot = k; hotT0 = performance.now(); }
    if (sel) { const nr = k && k !== sel && nb[sel].has(k) ? k : null; if (nr !== hotRel) { hotRel = nr; card(); } }
    else card();
    dot.classList.toggle('ux28-aim', !!k);
  }

  function tick(now) {
    const dt = Math.min(now - last, metric('frame-max')) / 1000; last = now; simT += dt;
    // 自转：没指到星、没拖动、没锁定时缓慢转动
    const want = !RM && !drag && !hot && !sel ? metric('spin-speed') : 0; spin += (want - spin) * Math.min(1, dt * metric('spin-follow')); tgt.yaw += spin * dt;
    // 镜头带惯性地跟随目标（滚轮、跃迁都走这里）
    const k = RM ? 1 : 1 - Math.exp(-dt * metric('camera-follow'));
    cam.T = cam.T.map((v, i) => lerp(v, tgt.T[i], k)); cam.dist = Math.exp(lerp(Math.log(cam.dist), Math.log(tgt.dist), k));
    cam.yaw = lerp(cam.yaw, tgt.yaw, RM ? 1 : 1 - Math.exp(-dt * metric('yaw-follow'))); cam.pitch = lerp(cam.pitch, tgt.pitch, k);
    moveStars(simT); draw(); onHover();
    loop();
  }
  function loop() {
    let done = false;
    const id = requestAnimationFrame(t => { done = true; clearTimeout(fallback); tick(t); });
    const fallback = setTimeout(() => { if (!done) { cancelAnimationFrame(id); tick(performance.now()); } }, metric('frame-fallback'));
  }

  // ---- 输入 ----
  sky.addEventListener('pointerdown', e => { if (e.target.closest('.ux28-card')) return; const b = sky.getBoundingClientRect(); drag = { x: e.clientX, y: e.clientY, yaw: tgt.yaw, pitch: tgt.pitch, moved: false, lx: e.clientX - b.left, ly: e.clientY - b.top }; try { sky.setPointerCapture(e.pointerId); } catch (_) {} });
  sky.addEventListener('pointermove', e => {
    const b = sky.getBoundingClientRect(); ptr = { x: e.clientX - b.left, y: e.clientY - b.top }; sky.classList.add('ux28-has-ptr');
    dot.style.transform = `translate(${ptr.x}px, ${ptr.y}px)`;
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > metric('drag-slop')) drag.moved = true;
      if (drag.moved) { tgt.yaw = drag.yaw + dx * metric('drag-yaw'); tgt.pitch = clamp(drag.pitch + dy * metric('drag-pitch'), .05, 1.2); dot.classList.add('ux28-drag'); } }
  });
  sky.addEventListener('pointerup', () => {
    const d = drag; drag = null; dot.classList.remove('ux28-drag'); if (!d || d.moved) return;
    const k = pickAt(d.lx, d.ly);
    if (!k) { if (sel) jump(null); return; }
    if (k === sel) { location.href = SITE + N[k].url; return; }
    jump(k);
  });
  sky.addEventListener('pointercancel', () => { drag = null; ptr = null; dot.classList.remove('ux28-drag'); sky.classList.remove('ux28-has-ptr'); });
  sky.addEventListener('pointerleave', () => { ptr = null; sky.classList.remove('ux28-has-ptr'); hot = null; if (hotRel) hotRel = null; card(); });
  // 滚轮：带惯性的远近拉伸；拉近时朝光标附近的星靠过去，拉远时回到星系中心
  sky.addEventListener('wheel', e => {
    if (e.target.closest('.ux28-card')) return; e.preventDefault();
    const d = (e.deltaMode === 1 ? e.deltaY * metric('wheel-line') : e.deltaY);
    tgt.dist = clamp(tgt.dist * Math.exp(d * metric('wheel-rate')), DMIN, DMAX);
    const sb = sky.getBoundingClientRect(), wx = e.clientX - sb.left, wy = e.clientY - sb.top;   // 用滚轮事件自带的位置
    if (d < 0) { let best = null, bd = 1e9; IDS.forEach(k => { const q = P[k]; if (!q) return; const dd = Math.hypot(q[0] - wx, q[1] - wy); if (dd < bd) { bd = dd; best = k; } });
      if (best && bd < metric('wheel-reach')) tgt.T = tgt.T.map((v, i) => lerp(v, S[best][i], metric('wheel-follow'))); }
    if (d > 0 && !sel && homeX !== null && tgt.dist >= HOME.dist) Object.assign(tgt, { T: [...HOME.T], dist: HOME.dist, pitch: HOME.pitch });
    else if (d > 0 && tgt.dist > 1250 && !sel) tgt.T = tgt.T.map(v => lerp(v, 0, .25));
  }, { passive: false });
  document.addEventListener('keydown', e => { if (!e.defaultPrevented && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.key === 'Escape' && sel) { kb = sel; jump(null); say('已返回全星系'); } });

  // ---- 键盘：锁定后左右键绕选中星轮转，其余方向键按屏幕方位移动；回车跃迁 / 打开，加减号拉近拉远 ----
  const sr = document.getElementById('sr');
  let sayTimer;
  const say = t => { clearTimeout(sayTimer); sr.textContent = ''; sayTimer = setTimeout(() => { sr.textContent = t; }, metric('say-delay')); };
  let kb = null;
  const DIRS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
  const describe = k => { const n = N[k], rr = sel && k !== sel && nb[sel].get(k);
    return `${n.title}，${n.area}，${n.status === 'pub' ? '已上线' : '编写中'}，${deg(k)} 条连线${k === sel ? '，已锁定，回车打开' : ''}${rr ? `。连线原因：${rr.why}` : ''}`; };
  sky.addEventListener('keydown', e => {
    if (e.target !== sky || e.defaultPrevented) return;
    ptr = null; sky.classList.remove('ux28-has-ptr');
    if (DIRS[e.key]) {
      e.preventDefault();
      if (sel && (!P[sel] || (kb && !P[kb]))) { const rel = hotRel; jump(sel); hotRel = rel; card(); say(`已回到 ${N[sel].title}`); return; }
      const pool = (sel ? [sel, ...nb[sel].keys()] : IDS).filter(k => P[k]);
      if (sel && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const q0 = P[sel], angle = k => (Math.atan2(P[k][0] - q0[0], q0[1] - P[k][1]) + Math.PI * 2) % (Math.PI * 2);
        const ring = [sel, ...pool.filter(k => k !== sel).sort((a, b) => angle(a) - angle(b) || a.localeCompare(b))];
        const i = Math.max(0, ring.indexOf(kb)), step = e.key === 'ArrowRight' ? 1 : -1;
        kb = ring[(i + step + ring.length) % ring.length];
      } else if (!kb || !pool.includes(kb)) kb = sel || mostConnected(pool);
      else { const [vx, vy] = DIRS[e.key], q0 = P[kb]; let best = null, bs = 1e9;
        pool.forEach(k => { if (k === kb) return; const dx = P[k][0] - q0[0], dy = P[k][1] - q0[1], al = dx * vx + dy * vy; if (al <= 3) return; const sc = al + 2.2 * Math.abs(dx * vy - dy * vx); if (sc < bs) { bs = sc; best = k; } });
        if (best) kb = best; }
      hot = kb; hotT0 = performance.now(); if (sel) hotRel = kb !== sel && nb[sel].has(kb) ? kb : null; card(); say(describe(kb));
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (!kb) return; e.preventDefault();
      if (kb === sel) location.href = SITE + N[kb].url; else { jump(kb); say(`已点开 ${N[kb].title}，${deg(kb)} 条连线。锁定后左右键依次切换相关星，回车打开`); }
    } else if (e.key === '+' || e.key === '=' || e.key === '-') {
      e.preventDefault(); tgt.dist = clamp(tgt.dist * (e.key === '-' ? 1.25 : .8), DMIN, DMAX);
    }
  });
  sky.addEventListener('focus', () => { if (!sky.matches(':focus-visible')) return; if (!kb) kb = sel || mostConnected(IDS); hot = kb; hotT0 = performance.now(); card(); say(describe(kb)); });
  const clearAim = e => { if (e.relatedTarget === sky || panel.contains(e.relatedTarget)) return; if (!ptr) { hot = null; hotRel = null; card(); } };
  sky.addEventListener('blur', clearAim);
  panel.addEventListener('focusout', clearAim);

  // ---- 文字版：读屏与手机用；点一项 = 跃迁过去 ----
  const list = document.getElementById('list');
  list.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b || !hasNode(b.dataset.k)) return; kb = b.dataset.k; ptr = null; hot = null; hotRel = null; sky.classList.remove('ux28-has-ptr'); jump(kb); sky.scrollIntoView({ block: 'start', behavior: RM ? 'auto' : 'smooth' }); sky.focus({ preventScroll: true }); say(`已点开 ${N[kb].title}`); });
  const syncList = () => list.querySelectorAll('[data-k]').forEach(b => b.toggleAttribute('aria-current', b.dataset.k === sel));
  if (matchMedia('(max-width: 859px)').matches) document.getElementById('all').open = true;

  function snapCamera() {
    cam.T = [...tgt.T]; cam.dist = tgt.dist; cam.yaw = tgt.yaw; cam.pitch = tgt.pitch;
  }
  reduce.addEventListener('change', () => {
    RM = reduce.matches || /nomotion/.test(location.search);
    if (RM) { spin = 0; snapCamera(); moveStars(0); draw(); }
  });
  // 从首页“拧开”过来：一次性标记，读完即清
  const arrive = () => {
    let flag = null;
    try { flag = sessionStorage.getItem('unscrew-dive'); sessionStorage.removeItem('unscrew-dive'); } catch (e) {}
    if (!flag) return;
    const root = document.documentElement;
    root.classList.add('un-arrive');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.classList.add('is-in');
      document.querySelector('.kn-tabs')?.focus({ preventScroll: true });
    }));
  };
  if (document.prerendering) document.addEventListener('prerenderingchange', arrive, { once: true }); else arrive();
  const focusId = new URLSearchParams(location.search).get('focus');
  if (focusId && hasNode(focusId)) { kb = focusId; jump(focusId); say(describe(focusId)); }

  let started = false;
  const start = () => { if (started || !size()) return; started = true; moveStars(0); if (RM) snapCamera(); draw(); card(); last = performance.now(); loop(); };
  new ResizeObserver(() => { if (!started) start(); else size(); }).observe(sky);
  addEventListener('resize', () => { if (started) size(); });
  start();
  document.fonts.ready.then(() => { if (started) size(); });
})();
