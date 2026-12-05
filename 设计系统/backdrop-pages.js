/* RUX Lab 与资源页背景 · 公共部分：降级判断与帧循环（UX44）。
   降级照首页背景现行口径：减少动态效果、主输入为触摸（只看 pointer: coarse）、画布不可用、
   连续 2 秒低于 40fps（稳定限帧不算慢）→ 静帧；切走标签页停帧。只读统计挂在 window.ruxBackdrop。 */
/* 等页面首帧画出来再初始化：不拖慢首屏，也不用在页面排版之前读布局。 */
window.ux44Backdrop = function (powerToken, makeEffect) {
  'use strict';
  requestAnimationFrame(() => setTimeout(() => window.ux44Start(powerToken, makeEffect), 0));
};
window.ux44Start = function (powerToken, makeEffect) {
  'use strict';
  const T0 = performance.now();
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');
  const stats = window.ruxBackdrop = { status: '', mode: '', degraded: false, draws: 0, p95: 0, fps: 0, startup: 0, running: false, strikes: 0 };
  const COOLDOWN = [10000, 30000];   // 帧率不足的静帧可恢复：切回标签页时重试，第 3 次后保持到刷新
  const HOLD = 150;                  // 最后一次输入后帧循环再跑这么久，划动期间才量得到帧率
  let effect = null, fault = '', lost = '', perfFault = false, retryAt = 0;   // lost：图形上下文丢失，和帧率降级分开记
  let raf = 0, last = 0, lastInput = -Infinity, frames = [], gaps = [], elapsed = 0, bad = 0, measureRaf = 0, stale = false;

  function spring(s, target, dt, omega, damping) {
    for (let i = 0; i < 2; i++) { s.v += ((target - s.x) * omega * omega - 2 * damping * omega * s.v) * dt / 2; s.x += s.v * dt / 2; }
  }
  const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const nums = (prefix, names) => Object.fromEntries(names.map(name => [name, parseFloat(token(prefix + name))]));
  let power = parseFloat(token(powerToken));
  const mode = () => (fault || lost || reduced.matches || coarse.matches) ? 'still' : 'live';
  const live = () => mode() === 'live' && !document.hidden;

  function reset() { last = elapsed = bad = 0; frames = []; gaps = []; }
  function pause() { cancelAnimationFrame(raf); raf = 0; reset(); stats.running = false; }
  function wake() {
    if (raf || document.hidden || mode() !== 'live') return;
    raf = requestAnimationFrame(frame); stats.running = true;
  }
  function input() { lastInput = performance.now(); wake(); }
  // 屏幕或系统把帧率稳定限在 30 帧左右不算机器慢：平均不低于 28 帧，且九成帧间隔落在中位数 ±4ms 内。
  function capped() {
    const mid = gaps.slice().sort((a, b) => a - b)[gaps.length >> 1];
    return stats.fps >= 28 && gaps.filter(v => Math.abs(v - mid) <= 4).length >= .9 * gaps.length;
  }
  function percentile() {
    if (!frames.length) return;
    const sorted = frames.slice().sort((a, b) => a - b);
    stats.p95 = sorted[Math.ceil(.95 * sorted.length) - 1];
  }
  function frame(t) {
    raf = 0;
    const begin = performance.now(), gap = last ? t - last : 0, dt = clamp(gap / 1000, 0, .034);
    last = t;
    let again = false;
    try { again = effect.frame(dt, power); } catch (e) { fail('绘制失败 · 静帧'); return; }
    const end = performance.now();
    if (gap) {
      frames.push(end - begin); gaps.push(gap); elapsed += gap;
      if (elapsed >= 1000) {
        stats.fps = 1000 * frames.length / elapsed; percentile();
        bad = stats.fps < 40 && !capped() ? bad + elapsed : 0; frames = []; gaps = []; elapsed = 0;
        if (bad >= 2000) { fail('连续两秒低于 40 fps · 静帧', true); return; }
      }
    }
    if (again || end - lastInput < HOLD) wake();
    else { percentile(); stats.running = false; reset(); }
  }
  function fail(message, perf) {
    fault = message; perfFault = !!perf;
    if (perf) { stats.strikes++; retryAt = stats.strikes > COOLDOWN.length ? Infinity : performance.now() + COOLDOWN[stats.strikes - 1]; }
    apply();
  }
  function lose(message) { lost = message; apply(); }
  function restore() { lost = ''; apply(); }
  function recover() {
    if (!perfFault || document.hidden || performance.now() < retryAt) return;
    fault = ''; perfFault = false;
  }
  function apply() {
    pause();
    let m = mode();
    try { effect.setMode(m); }
    catch (e) {
      if (m === 'live') { fault = (e.message || '背景不可用') + ' · 静帧'; m = 'still'; }
      try { effect.setMode(m); } catch (e2) { fault = '背景不可用'; m = 'off'; try { effect.setMode('off'); } catch (e3) {} }
    }
    stats.mode = m; stats.degraded = m !== 'live';
    stats.status = fault || lost || (reduced.matches ? '减少动态效果 · 静帧' : coarse.matches ? '触屏 · 静帧' : effect.renderer);
  }
  function measure() { stale = false; power = parseFloat(token(powerToken)); try { effect.measure(); } catch (e) {} apply(); }
  function remeasure() {
    if (measureRaf) return;
    measureRaf = requestAnimationFrame(() => { measureRaf = 0; if (document.hidden) stale = true; else measure(); });
  }

  effect = makeEffect({ clamp, token, nums, spring, stats, get power() { return power; }, wake, input, fail, lose, restore, refresh: apply, live, dpr: () => Math.min(devicePixelRatio || 1, 2) });
  Object.assign(stats, effect.fields);
  try { effect.init(); } catch (e) { fault = (e.message || '背景不可用') + ' · 静帧'; }
  apply();
  stats.startup = performance.now() - T0;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pause(); return; }
    recover();
    if (stale) measure(); else apply();
  });
  addEventListener('pagehide', pause); addEventListener('pageshow', remeasure);
  addEventListener('resize', remeasure); document.fonts?.addEventListener('loadingdone', remeasure);
  new ResizeObserver(remeasure).observe(document.querySelector('main'));
  for (const media of [coarse, reduced]) media.addEventListener('change', apply);
};
