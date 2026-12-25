/* 访客指引：页签蓝线、“第一次来？”、清空进度显隐、一次性提示与“？”叫回、参考资料分组跳转。
   页面数据 window.RUX_GUIDE = {page, order}。记录只存访客浏览器，读写失败时只在本次访问内记住；不发任何统计。 */
(function () {
  'use strict';
  const GUIDE = window.RUX_GUIDE;
  if (!GUIDE) return;
  const PAGE = GUIDE.page, ORDER = GUIDE.order || [];
  const memory = {};
  const get = key => { try { return localStorage.getItem(key); } catch (e) { return memory[key] || null; } };
  const set = (key, value) => {
    memory[key] = value;
    try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch (e) {}
  };
  const visited = () => { try { const v = JSON.parse(get('rux-visited')); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s);
  const ms = name => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;

  /* 页签蓝线：从上一页的位置滑到当前项；进出星图直接到位 */
  function tabs() {
    const bar = $('.kn-tabs');
    if (!bar) return;
    const mark = bar.querySelector('.kn-mark'), current = bar.querySelector('[aria-current]');
    const put = el => { mark.style.width = el.offsetWidth + 'px'; mark.style.transform = 'translateX(' + el.offsetLeft + 'px)'; };
    let from = null;
    try { from = sessionStorage.getItem('unscrew-tab'); sessionStorage.removeItem('unscrew-tab'); } catch (e) {}
    bar.addEventListener('click', e => { if (e.target.closest('a')) try { sessionStorage.setItem('unscrew-tab', PAGE); } catch (err) {} });
    const prev = !still && from && from !== PAGE && from !== 'atlas' && PAGE !== 'atlas' && bar.querySelector('[data-tab="' + from + '"]');
    mark.style.transition = 'none'; put(prev || current); void mark.offsetWidth; mark.style.transition = '';
    if (prev) requestAnimationFrame(() => requestAnimationFrame(() => put(current)));
    document.fonts.ready.then(() => put(current));
    addEventListener('resize', () => put(current));
    addEventListener('pageshow', () => put(current));
  }

  /* “第一次来？”三态：没读过、读过、读完 */
  function firstTime() {
    const link = $('.kn-first');
    if (!link) return;
    const seen = visited(), next = ORDER.find(id => !seen.includes(id));
    link.hidden = !next;
    if (!next) return;
    const started = ORDER.some(id => seen.includes(id));
    link.querySelector('[data-first-label]').textContent = started ? '接着读' : '第一次来？从头开始读';
    link.setAttribute('href', started ? 'library/' + next + '.html' : 'path.html');
  }

  /* 清空进度：一篇没读时藏起来 */
  function resetButton() {
    const reset = $('[data-reset-progress]');
    if (reset) reset.hidden = !visited().length;
  }

  /* 一次性提示 + “？”叫回 */
  const TIPS = { library: '拖动翻看，点卡片读简介', path: '从第一篇开始', atlas: '拖动旋转，点一颗星', resources: '点文章名，回到引用处' };
  const VERSION = '1';   // 改提示文字时加一，看过的访客会再看到一次
  function tips() {
    const help = $('.help-key'), text = TIPS[PAGE];
    if (!help || !text) return;
    const key = 'unscrew-tip-' + PAGE;
    const live = document.createElement('p');
    live.className = 'sr-only'; live.setAttribute('aria-live', 'polite'); document.body.append(live);
    let tip = null, timer = 0;
    const flash = el => { if (still) return; el.classList.remove('is-flash'); void el.offsetWidth; el.classList.add('is-flash'); };

    function show() {
      tip = document.createElement('div');
      tip.className = 'guide-tip'; tip.setAttribute('role', 'note');
      tip.innerHTML = '<i aria-hidden="true"></i><span></span><button type="button" aria-label="关闭提示">×</button>';
      tip.querySelector('span').textContent = text;
      const head = $('.page-head'), slot = $('.kn-tipslot');
      if (head) { tip.classList.add('in-head'); head.append(tip); }
      else if (PAGE === 'library' && slot && matchMedia('(max-width: 640px)').matches) slot.append(tip);
      else { tip.classList.add('at-bottom'); document.body.append(tip); }
      tip.querySelector('button').addEventListener('click', dismiss);
      void tip.offsetWidth; tip.classList.add('is-on');
      help.setAttribute('aria-pressed', 'true');
    }
    function dismiss() {
      if (!tip) return;
      const old = tip; tip = null;
      set(key, VERSION);
      old.classList.remove('is-on'); old.classList.add('is-off');
      help.setAttribute('aria-pressed', 'false');
      flash(help);
      setTimeout(() => old.remove(), still ? 0 : ms('--dur-2'));
    }
    help.addEventListener('click', () => {
      clearTimeout(timer); set(key, null);
      if (tip) flash(tip); else show();
      live.textContent = ''; setTimeout(() => { live.textContent = '已显示本页提示：' + text; }, 50);
    });
    if (get(key) !== VERSION) timer = setTimeout(show, still ? 0 : ms('--tip-delay'));

    /* 做完对应动作即收起 */
    const done = e => {
      const t = e.target;
      if (!tip || !(t instanceof Element) || tip.contains(t) || t.closest('.help-key,.topnav,.kn-tabs')) return;
      if (PAGE === 'library' && e.type === 'pointerdown' && t.closest('#stage .card')) dismiss();
      if (PAGE === 'path' && e.type === 'click' && t.closest('.path-reading a,[data-continue]')) dismiss();
      if (PAGE === 'atlas' && e.type === 'pointerdown' && t.closest('#sky')) dismiss();
      if (PAGE === 'resources' && e.type === 'click' && t.closest('.res-item .used a')) dismiss();
    };
    for (const type of ['pointerdown', 'click', 'input']) document.addEventListener(type, done, { capture: true, passive: true });
  }

  /* 分组跳转：滚到分组标题，到位后用四角对焦框框住 */
  function jumps() {
    document.querySelectorAll('.jump-chip').forEach(chip => chip.addEventListener('click', e => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const group = document.querySelector(chip.hash);
      if (!group) return;
      e.preventDefault();
      history.replaceState(history.state, '', chip.hash);
      group.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
      if (still) return;
      const title = group.querySelector('h2'), margin = parseFloat(getComputedStyle(group).scrollMarginTop) || 0;
      const start = performance.now();
      let last = null, rest = 0;
      const wait = now => {
        const top = group.getBoundingClientRect().top;
        rest = last !== null && Math.abs(top - last) < 0.5 ? rest + 1 : 0; last = top;
        if ((rest < 4 || (Math.abs(top - margin) > 2 && rest < 20)) && now - start < 3000) { requestAnimationFrame(wait); return; }
        title.classList.remove('is-focused'); void title.offsetWidth; title.classList.add('is-focused');
        title.addEventListener('animationend', () => title.classList.remove('is-focused'), { once: true });
      };
      requestAnimationFrame(wait);
    }));
  }

  function start() {
    tabs(); firstTime(); resetButton(); tips(); jumps();
    addEventListener('pageshow', e => { if (e.persisted) { firstTime(); resetButton(); } });
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', start, { once: true }); else start();
})();
