/* UX44 知识库总览“静水镜面”：仅 library.html 内联，排在 library.js 之后，无外部依赖。
   静态画面全是 CSS 背景；画布只画涟漪和进度行，画布不可用时进度与计数改用 DOM。颜色、尺寸与动效参数一律取自 tokens.css；
   只读统计挂在 window.ruxBackdrop，供验收读取。 */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const field = $('#ux44-water'), stage = $('#stage'), dock = $('#dock'), numberEl = $('.ux44-number'), domain = $('.ux44-domain');
const meterCanvas = $('canvas.ux44-meter'), fallback = $('.ux44-meter-fallback'), countEl = $('.ux44-count');
const trackEl = fallback.firstElementChild, fillEl = trackEl.firstElementChild;
let meter = meterCanvas; // 当前在用的进度行：画布，或画布失效时的 DOM 保底
const all = [...stage.querySelectorAll('li.card')];
if (!field || !all.length) return;
const startedAt = performance.now();
const stats = window.ruxBackdrop = { status: '', degraded: false, draws: 0, rings: 0, emitted: 0, frames: 0, fps: 0, p95: 0, lastCost: 0, startup: 0, running: false, mode: '', floor: 0, numberSize: 0 };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)'), coarse = matchMedia('(pointer: coarse)'), narrow = matchMedia('(max-width: 767px)');
const token = (name, el = document.documentElement) => getComputedStyle(el).getPropertyValue(name).trim();
// 尺寸与动效参数启动时读好缓存，滑动中不读样式。
const rootStyle = getComputedStyle(document.documentElement);
const num = name => parseFloat(rootStyle.getPropertyValue('--ux44-lib-' + name));
const K = Object.fromEntries(['floor-ratio', 'glow-lift', 'strip-anchor', 'number-gap', 'count-size', 'count-height', 'count-rise', 'count-pad',
  'meter-height', 'meter-y', 'label-offset', 'meter-gap', 'meter-inset', 'meter-min-span', 'meter-min-ratio', 'track-height', 'fill-min',
  'shine-inset', 'shine-lift', 'shine-trim', 'shine-height', 'knob-rx', 'knob-stretch-max', 'knob-stretch', 'knob-ry', 'knob-spot-offset',
  'knob-spot-rx', 'knob-spot-ry', 'tick-drop', 'tick-width', 'tick-height', 'count-queue-drop', 'count-lift', 'drop-count', 'drop-speed',
  'drop-speed-step', 'drop-rise', 'drop-rise-step', 'drop-spread', 'drop-arc', 'drop-life', 'drop-size', 'drop-size-min', 'drop-ry',
  'ripple-radius', 'ripple-flatten', 'ripple-y', 'ripple-speed', 'ripple-half-life', 'ripple-cutoff', 'ripple-area', 'ripple-card',
  'ripple-gap', 'ripple-max', 'ripple-light-width', 'ripple-light-alpha', 'ripple-tint-width', 'ripple-tint-alpha', 'ripple-tint-offset',
  'spring-freq', 'spring-damping', 'spring-kick'].map(name => [name.replace(/-(\w)/g, (_, c) => c.toUpperCase()), num(name)]));
const color = {
  white: token('--surface'), klein: token('--klein'), text: token('--ink-2'),
  track: token('--ux44-lib-meter-track'), shine: token('--ux44-lib-meter-shine'), tick: token('--ux44-lib-meter-tick'),
  hues: Array.from({ length: 8 }, (_, i) => token(`--ux44-lib-hue-${i}`)),
};
const mono = token('--font-mono');

// 领域起点与每张卡对应的篇序（扭结演示卡不计篇数）。
const codeOf = c => Number(c.className.match(/\ba-(\d\d)\b/)[1]);
const labelOf = i => String(i).padStart(2, '0');
const starts = [], articles = [];
let total = 0;
for (const c of all) {
  const area = codeOf(c);
  if (starts[area] === undefined) starts[area] = total;
  if (!c.classList.contains('knot')) total++;
  articles.push(total);
}

function surface(canvas) {
  let ctx = null;
  try { ctx = canvas.getContext('2d'); } catch (_) { ctx = null; }
  let W = 0, H = 0, D = 0;
  return { ctx, reset() { W = H = D = 0; }, resize(w, h) {
    const d = Math.min(devicePixelRatio || 1, 2);
    if (!ctx || (w === W && h === H && d === D)) return false;
    W = w; H = h; D = d;
    // 尺寸与变换抛错和绘制抛错同样处理；breakCanvas 会要求重测，draw() 在同一帧内补测。
    try {
      canvas.width = Math.max(1, Math.round(w * d)); canvas.height = Math.max(1, Math.round(h * d));
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    } catch (_) { breakCanvas(); return false; }
    return true;
  } };
}
const canvas = field.querySelector('canvas'), water = surface(canvas), wg = water.ctx;
const meterSurface = surface(meterCanvas), mg = meterSurface.ctx;

const numberLayers = [...numberEl.children];
let numberOn = 0;
// 大编号两层叠放：换领域时原地交叉淡化；instant 时直接换字。
function setNumber(text, instant) {
  numberEl.classList.toggle('is-instant', instant);
  if (!instant) { numberLayers[numberOn].classList.remove('is-on'); numberOn = 1 - numberOn; numberLayers[numberOn].classList.add('is-on'); }
  numberLayers[numberOn].textContent = text;
}

let fault = wg ? '' : '画布不可用 · 静帧';
let raf = 0, last = 0, samples = [], blockMs = 0, badMs = 0;
let broken = false, waterLost = false, meterLost = false, offscreen = false;
// 绘制抛过错后不再碰任何画布；进度画布缺失或丢失时只换进度行。
const domMeter = () => broken || !mg || meterLost;
const domCount = () => domMeter() || !stamp.ctx;
let focused = null, index = 0, area = 0, dir = 1;
let rings = [], droplets = [], splash = false, step = false, ringAt = -Infinity, originX = 0, painted = false;
const fill = { x: 0, v: 0 };
let w = 0, h = 0, floor = 0, floorInPage = null, waterH = 1, meterWidth = 1, labelWidth = 0, countWidth = 0, inline = false;
let requested = true, focusDirty = true, meterDirty = true;
const still = () => !!fault || waterLost || offscreen || document.hidden || reduced.matches || coarse.matches || narrow.matches;
const layoutName = () => stage.classList.contains('is-grid') ? 'grid' : stage.classList.contains('is-strip-clip') ? 'strip' : 'queue';

function note() {
  stats.degraded = still();
  stats.status = fault || (waterLost ? '画布上下文丢失 · 静帧' : offscreen ? '舞台离屏 · 静帧' : document.hidden ? '页面隐藏 · 静帧' : reduced.matches ? '减少动态效果 · 静帧' : coarse.matches ? '触屏 · 静帧' : narrow.matches ? '窄屏 · 静帧' : 'Canvas 2D');
}

function focus(initial) {
  const card = stage.querySelector('.card.is-current') || all[0];
  focusDirty = false;
  if (card === focused) return;
  const i = all.indexOf(card), next = codeOf(card), animated = !initial && !still();
  if (initial || next !== area) {
    dir = Math.sign(i - index) || 1;
    area = next;
    const button = dock.querySelectorAll('button')[area];
    const name = [...(button?.childNodes || [])].find(n => n.nodeType === Node.TEXT_NODE)?.textContent.trim() || '';
    domain.textContent = `${labelOf(area)} — ${name}`;
    setNumber(labelOf(area), !animated);
    if (animated) {
      droplets = Array.from({ length: K.dropCount }, (_, k) => ({ v: K.dropSpeed + k * K.dropSpeedStep, y: K.dropRise + k * K.dropRiseStep, t: 0, dir: dir * (k - 1) * K.dropSpread }));
      fill.v += dir * K.springKick;
      splash = true;
    }
  }
  if (animated) step = true;
  index = i; focused = card; meterDirty = true;
}

// 地板线：队列跟当前卡底边（只移背景，不移卡片），卡带、网格用默认的 68%。
function placeFloor() {
  floor = floorInPage === null ? h * K.floorRatio : Math.max(0, floorInPage - scrollY);
  for (const el of [field, numberEl]) {
    if (floorInPage === null) el.style.removeProperty('--ux44-lib-floor');
    else el.style.setProperty('--ux44-lib-floor', floor.toFixed(1) + 'px');
  }
  field.style.setProperty('--ux44-glow-y', (floor - K.glowLift).toFixed(1) + 'px');
  stats.floor = floor;
}

// 大编号不得被当前卡压住：右缘不超过当前卡左缘，放不下就等比缩小。
function widestNumber(css, size) {
  const labels = starts.map((_, i) => labelOf(i));
  if (mg && !broken && !meterLost) {
    try {
      mg.save();
      mg.font = `${css.fontWeight} ${size}px ${css.fontFamily}`;
      const widest = Math.max(...labels.map(t => mg.measureText(t).width));
      mg.restore();
      return widest;
    } catch (_) { breakCanvas(); }
  }
  const probe = numberEl.appendChild(document.createElement('i'));
  probe.style.cssText = 'position:absolute;visibility:hidden;font-style:normal';
  const widest = Math.max(...labels.map(t => { probe.textContent = t; return probe.getBoundingClientRect().width; }));
  probe.remove();
  return widest;
}
function fitNumber(cardLeft) {
  numberEl.style.fontSize = '';
  const css = getComputedStyle(numberEl);
  let size = parseFloat(css.fontSize);
  const room = cardLeft - parseFloat(css.left) - K.numberGap;
  const widest = widestNumber(css, size);
  if (widest > room) {
    size = Math.max(1, Math.floor(size * room / widest));
    numberEl.style.fontSize = size + 'px';
  }
  stats.numberSize = size;
}

function measure() {
  requested = false;
  const layout = layoutName(), body = document.body;
  const stageBox = stage.getBoundingClientRect();
  const base = parseFloat(token('--ux29-card-w', body));
  const queueWidth = parseFloat(stage.style.getPropertyValue('--qw')) || stageBox.width;
  const stageHeight = parseFloat(stage.style.height);
  w = field.clientWidth || document.documentElement.clientWidth; h = field.clientHeight || innerHeight;
  // 与 library.js 的 qPose 同一口径：卡底在舞台高度 × 地板线比例处。
  floorInPage = layout === 'queue' && stageHeight ? stageBox.top + scrollY + Math.round(stageHeight * K.floorRatio) : null;
  // 白光与涟漪的横向位置：卡片停靠处（网格没有停靠位，取窗口正中）。
  if (layout === 'grid') originX = w / 2;
  else if (layout === 'strip') originX = stageBox.left + (narrow.matches ? queueWidth / 2 : queueWidth * K.stripAnchor + parseFloat(token('--ux29-strip-inset', body)));
  else originX = stageBox.left + queueWidth / 2;
  field.style.setProperty('--ux44-glow-x', originX.toFixed(1) + 'px');
  placeFloor();
  if (layout === 'queue') fitNumber(stageBox.left + queueWidth / 2 - base / 2);
  waterH = Math.max(1, canvas.clientHeight);
  if (!broken && !waterLost && water.resize(w, waterH)) painted = false;
  inline = getComputedStyle(meter).position === 'fixed';
  meter.style.left = inline ? stageBox.left + 'px' : '';
  meter.style.width = inline ? queueWidth + 'px' : '';
  labelWidth = domain.offsetWidth;
  meterWidth = Math.max(1, meter.clientWidth);
  if (!domMeter()) meterSurface.resize(meterWidth, meter.clientHeight || K.meterHeight);
  stamp.key = '';
  if (!domCount()) {
    try { stamp.ctx.font = K.countSize + 'px ' + mono; countWidth = Math.ceil(stamp.ctx.measureText(`00 / ${total}`).width); }
    catch (_) { breakCanvas(); }
  }
  if (domCount()) { countEl.textContent = `00 / ${total}`; countWidth = countEl.offsetWidth; }
  positionDomain();
  stats.mode = layout;
  meterDirty = true;
}

// 领域小字对齐进度行；先读完再写，避免强制同步布局。
function positionDomain() {
  const ruler = meter.getBoundingClientRect();
  if (!ruler.width) return;
  const page = inline ? null : document.body.getBoundingClientRect(), height = inline ? domain.offsetHeight : 0;
  domain.style.left = (inline ? ruler.left : ruler.left - page.left) + 'px';
  domain.style.top = (inline ? ruler.top + K.meterY - height / 2 : ruler.top - page.top + K.labelOffset) + 'px';
  if (!domCount()) return;
  // DOM 计数：右缘与基线对齐画布版的位置。
  const x = inline ? ruler.width - 1 : ruler.width - K.meterInset;
  const baseline = inline ? K.meterY + K.countQueueDrop : K.meterY - K.countLift;
  countEl.style.left = (inline ? ruler.left : ruler.left - page.left) + x + 'px';
  countEl.style.top = (inline ? ruler.top : ruler.top - page.top) + baseline - K.countRise + 'px';
}
// 进度轨两端留白。
function meterX() {
  const inset = K.meterInset;
  return { inset, left: inline ? labelWidth + K.meterGap : inset, right: inline ? countWidth + K.meterGap : inset };
}

// 计数文字画在离屏画布上再贴过来：直接在页面画布上写字会在滑动中强制样式重算。
const stamp = { canvas: null, ctx: null, key: '', width: 0 };
if (typeof OffscreenCanvas === 'function' && mg) {
  try { stamp.canvas = new OffscreenCanvas(1, 1); stamp.ctx = stamp.canvas.getContext('2d'); } catch (_) { stamp.ctx = null; }
}
function drawCount(text, right, baseline) {
  const g = stamp.ctx, height = K.countHeight, rise = K.countRise;
  if (!g) { countEl.textContent = text; return; }
  if (stamp.key !== text) {
    const d = Math.min(devicePixelRatio || 1, 2);
    stamp.key = text; stamp.width = countWidth + K.countPad;
    stamp.canvas.width = Math.ceil(stamp.width * d); stamp.canvas.height = height * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.font = K.countSize + 'px ' + mono; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillStyle = color.text;
    g.fillText(text, stamp.width - 1, rise);
  }
  mg.drawImage(stamp.canvas, right + 1 - stamp.width, baseline - rise, stamp.canvas.width / Math.min(devicePixelRatio || 1, 2), height);
}
function pill(x, y, width, height, r, style) {
  mg.fillStyle = style; mg.beginPath(); mg.roundRect(x, y, width, height, Math.min(r, width / 2, height / 2)); mg.fill();
}
function dot(x, y, rx, ry, style) {
  mg.fillStyle = style; mg.beginPath(); mg.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), 0, 0, Math.PI * 2); mg.fill();
}
// DOM 保底：进度槽、领域色填充、计数；刻度、水滴、高光不画。
function showMeter(goal, count) {
  const { left, right } = meterX();
  trackEl.style.left = left + 'px'; trackEl.style.right = right + 'px';
  fillEl.style.width = clamp(goal / total, K.meterMinRatio, 1) * 100 + '%';
  fillEl.style.background = color.hues[area];
  countEl.textContent = count;
  return true;
}
function drawMeter(goal) {
  const count = `${labelOf(goal)} / ${total}`;
  if (domMeter()) return showMeter(goal, count);
  if (meterWidth <= K.meterMinSpan) return false;
  const { inset, left, right } = meterX();
  const hue = color.hues[area], span = meterWidth - left - right, to = left + span * clamp(fill.x / total, K.meterMinRatio, 1), y = K.meterY;
  const th = K.trackHeight;
  mg.clearRect(0, 0, meterWidth, K.meterHeight);
  if (!stamp.ctx) countEl.textContent = count;
  if (span <= K.meterMinSpan) return true;
  pill(left, y - th / 2, span, th, th / 2, color.track);
  pill(left, y - th / 2, Math.max(K.fillMin, to - left), th, th / 2, hue);
  mg.fillStyle = color.shine; mg.fillRect(left + K.shineInset, y - K.shineLift, Math.max(0, to - left - K.shineTrim), K.shineHeight);
  dot(to, y, K.knobRx + Math.min(K.knobStretchMax, Math.abs(fill.v) * K.knobStretch), K.knobRy, hue);
  dot(to - K.knobSpotOffset, y - K.knobSpotOffset, K.knobSpotRx, K.knobSpotRy, color.white);
  for (const start of starts) { mg.fillStyle = color.tick; mg.fillRect(Math.round(left + span * start / total), y + K.tickDrop, K.tickWidth, K.tickHeight); }
  // 队列：计数在进度线右侧、与线居中；其余布局在线的右上方。
  if (stamp.ctx) {
    if (inline) drawCount(count, meterWidth - 1, y + K.countQueueDrop);
    else drawCount(count, meterWidth - inset, y - K.countLift);
  }
  for (const p of droplets) if (p.t < K.dropLife) {
    const t = p.t / K.dropLife;
    dot(to + p.v * t * p.dir, y - K.dropArc * Math.sin(Math.PI * t) * p.y, K.dropSize * (1 - t) + K.dropSizeMin, K.dropRy, hue);
  }
  return true;
}

// 画布与保底之间切换；位置由随后的重测写入。
function showFallback() {
  const dom = domMeter();
  meterCanvas.hidden = dom; fallback.hidden = !dom;
  meter = dom ? fallback : meterCanvas;
  countEl.hidden = !domCount();
  canvas.hidden = broken;
  requested = meterDirty = true;
}
// 绘制抛错：只处理一次，之后不再调用任何画布绘制。
function breakCanvas() {
  if (broken) return;
  broken = true; fault = '绘制失败 · 静帧';
  pause(); rings = []; droplets = []; splash = step = false;
  showFallback();
}

// 涟漪固定中档：换领域一圈（不受间隔限制），换卡一小圈（距上一圈有最短间隔），同屏有上限。参数见 tokens.css。
function ripple(dt, t) {
  if (still() || layoutName() === 'grid') { rings = []; splash = step = false; }
  else {
    const add = splash ? K.rippleArea : step && t - ringAt >= K.rippleGap ? K.rippleCard : 0;
    splash = step = false;
    if (add) { rings.push({ r: K.rippleRadius, a: add }); ringAt = t; stats.emitted++; if (rings.length > K.rippleMax) rings.splice(0, rings.length - K.rippleMax); }
    if (dt && rings.length) {
      const decay = Math.pow(.5, dt / K.rippleHalfLife);
      for (const o of rings) { o.r += K.rippleSpeed * dt; o.a *= decay; }
      rings = rings.filter(o => o.a >= K.rippleCutoff);
    }
  }
  stats.rings = rings.length;
  if (!wg || broken || waterLost || (!rings.length && !painted)) return false;
  wg.clearRect(0, 0, w, waterH);
  painted = rings.length > 0;
  for (const o of rings) {
    const outer = o.r + K.rippleTintOffset;
    wg.globalAlpha = K.rippleLightAlpha * o.a; wg.strokeStyle = color.white; wg.lineWidth = K.rippleLightWidth;
    wg.beginPath(); wg.ellipse(originX, K.rippleY, o.r, o.r * K.rippleFlatten, 0, 0, Math.PI * 2); wg.stroke();
    wg.globalAlpha = K.rippleTintAlpha * o.a; wg.strokeStyle = color.klein; wg.lineWidth = K.rippleTintWidth;
    wg.beginPath(); wg.ellipse(originX, K.rippleY, outer, outer * K.rippleFlatten, 0, 0, Math.PI * 2); wg.stroke();
  }
  wg.globalAlpha = 1;
  return true;
}

function draw(dt, t) {
  if (focusDirty) focus(false);
  if (requested) measure();
  let drew = false;
  try { drew = ripple(dt, t); } catch (_) { breakCanvas(); }
  const goal = articles[index], before = fill.x;
  const freq = K.springFreq;
  if (still() || domMeter()) { fill.x = goal; fill.v = 0; droplets = []; }
  else for (let i = 0; i < 2; i++) { fill.v += ((goal - fill.x) * freq * freq - 2 * K.springDamping * freq * fill.v) * dt / 2; fill.x += fill.v * dt / 2; }
  if (Math.abs(fill.x - goal) + Math.abs(fill.v) < .002) { fill.x = goal; fill.v = 0; }
  for (const p of droplets) p.t += dt;
  if (requested) measure();
  if (meterDirty || fill.x !== before || droplets.length) {
    try { drew = drawMeter(goal) || drew; }
    catch (_) { breakCanvas(); fill.x = goal; fill.v = 0; measure(); drawMeter(goal); }
    meterDirty = false;
  }
  if (droplets.every(p => p.t >= K.dropLife)) droplets = [];
  if (drew) stats.draws++;
  note();
  return rings.length > 0 || fill.x !== goal || droplets.length > 0;
}

function pause() { cancelAnimationFrame(raf); raf = last = blockMs = badMs = 0; samples = []; stats.running = false; }
function fail(why) { fault = why; pause(); rings = []; draw(0, performance.now()); }
// 降级与页面隐藏时不进动画循环：直接画一次，让进度行、领域小字、编号到位。
function wake() {
  if (fault || document.hidden) { draw(0, performance.now()); return; }
  // 舞台离屏时只排一帧更新静态进度，不算在运行、不续帧。
  if (!raf) { raf = requestAnimationFrame(frame); stats.running = !offscreen; }
}
function frame(t) {
  raf = 0;
  if (fault || document.hidden) return;
  if (offscreen) { try { draw(0, t); } catch (_) { fail('绘制失败 · 静帧'); } stats.running = false; return; }
  const begin = performance.now(), gap = last ? t - last : 0;
  let again;
  try { again = draw(clamp(gap / 1000, 0, .034), t); }
  catch (_) { fail('绘制失败 · 静帧'); return; }
  if (broken) return;
  const cost = performance.now() - begin;
  stats.lastCost = cost; stats.frames++; last = t;
  if (gap) {
    samples.push(cost); blockMs += gap;
    if (blockMs >= 1000) {
      stats.fps = samples.length * 1000 / blockMs;
      samples.sort((a, b) => a - b); stats.p95 = samples[Math.ceil(.95 * samples.length) - 1];
      badMs = stats.fps < 40 ? badMs + blockMs : 0;
      samples = []; blockMs = 0;
      if (badMs >= 2000) { fail('连续两秒低于 40 fps · 静帧'); return; }
    }
  }
  if (again) wake(); else pause();
}
const remeasure = () => { requested = true; wake(); };
// 离开视口或水面画布丢失：取消动画帧，清掉在途涟漪与水滴，画一次静态状态。
function halt() { pause(); rings = []; droplets = []; splash = step = false; draw(0, performance.now()); }

// 舞台滚出视口就停画；回来后重测恢复，离开期间的圈不补放。
new IntersectionObserver(entries => {
  const away = !entries[entries.length - 1].isIntersecting;
  if (away === offscreen) return;
  if (away) { offscreen = true; setNumber(labelOf(area), true); halt(); }
  else { if (focusDirty) focus(false); offscreen = false; remeasure(); }
}).observe(stage);

// 画布上下文丢失与恢复。2D 画布不调用 preventDefault，否则不会恢复。
canvas.addEventListener('contextlost', () => { waterLost = true; setNumber(labelOf(area), true); halt(); });
canvas.addEventListener('contextrestored', () => { waterLost = false; water.reset(); painted = false; remeasure(); });
meterCanvas.addEventListener('contextlost', () => { meterLost = true; showFallback(); wake(); });
meterCanvas.addEventListener('contextrestored', () => { meterLost = false; meterSurface.reset(); showFallback(); wake(); });
stamp.canvas?.addEventListener('contextrestored', () => { stamp.key = ''; meterDirty = true; wake(); });

new MutationObserver(() => { focusDirty = true; wake(); }).observe(stage, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
new MutationObserver(remeasure).observe($('.seg'), { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
const boxes = new ResizeObserver(remeasure);
for (const el of [stage, $('.ux29-head')]) boxes.observe(el);
// 领域名长短变化只影响进度线起点：宽度取观察器给的值，滑动中不读布局。
new ResizeObserver(([entry]) => {
  const width = Math.round(entry.borderBoxSize[0].inlineSize);
  if (width !== labelWidth) { labelWidth = width; meterDirty = true; wake(); }
}).observe(domain);
const places = new ResizeObserver(() => positionDomain());
for (const el of [meterCanvas, fallback, stage, document.body]) places.observe(el);
addEventListener('resize', remeasure);
addEventListener('scroll', () => { if (floorInPage !== null) { placeFloor(); if (rings.length) wake(); } }, { passive: true });
// 只等编号与计数用到的字形；正文字库按需分片加载，会在滑动中触发，不跟着重测。
if (document.fonts) {
  const face = el => { const css = getComputedStyle(el); return `${css.fontWeight} ${K.countSize}px ${css.fontFamily}`; };
  Promise.allSettled([document.fonts.load(face(numberEl), '0123456789'), document.fonts.load(K.countSize + 'px ' + mono, '0123456789 /')]).then(remeasure);
  document.fonts.ready.then(remeasure);
}
for (const media of [reduced, coarse, narrow]) media.addEventListener('change', () => { setNumber(labelOf(area), true); remeasure(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pause(); setNumber(labelOf(area), true); draw(0, performance.now()); }
  else remeasure();
});
addEventListener('pagehide', pause);
addEventListener('pageshow', e => { if (e.persisted) remeasure(); });

document.body.dataset.background = 'library';
field.hidden = false;
showFallback();
focus(true);
fill.x = articles[index];
draw(0, performance.now());
stats.startup = performance.now() - startedAt;
})();
