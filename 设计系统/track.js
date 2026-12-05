/* 按钮级埋点（E1–E9）：只监听，不改任何现有行为。
   不读输入框的值，不带网址参数和锚点，不写 Cookie 和本地存储；统计脚本没加载时静默。 */
(function () {
  'use strict';
  try {
    const send = (name, data) => { try { window.umami?.track?.(name, data); } catch (e) {} };
    const safe = fn => event => { try { fn(event); } catch (e) {} };
    const on = (type, fn) => document.addEventListener(type, safe(fn), { capture: true, passive: true });
    const hit = (event, selector) => event.target instanceof Element ? event.target.closest(selector) : null;
    const file = path => (path.split('/').pop() || 'index.html').replace(/\.html$/, '');
    const page = file(location.pathname);
    const isArticle = !!window.RUX_PAGE;
    const topic = link => {
      const own = /\/library\/(\d\d-\d\d)\.html$/.exec(link.pathname);
      if (own) return own[1];
      const pending = /\/area-\d\d\.html$/.test(link.pathname) && /^#p-(\d\d-\d\d)$/.exec(link.hash);
      return pending ? pending[1] : null;
    };
    const demo = (control, action, extra) => send('e8-demo', { demo: page + '/' + control, action, ...extra });

    /* E2 展开：每张领域卡每次打开页面只记一次。键盘、触屏点正面立即记；
       鼠标移入就翻面且正面点不到，改看翻面状态停留满 1 秒，划过不记。 */
    const openedCards = new Set();
    const openArea = card => {
      if (openedCards.has(card)) return;
      openedCards.add(card);
      send('e2-home-area', { area: card.querySelector('[data-area-card]')?.dataset.areaCard, action: 'open' });
    };
    document.querySelectorAll('[data-wall-card]').forEach(card => {
      let flipped = card.classList.contains('is-flipped'), timer = 0;
      new MutationObserver(() => {
        const now = card.classList.contains('is-flipped');
        if (now === flipped) return;
        flipped = now; clearTimeout(timer);
        if (now) timer = setTimeout(() => { try { openArea(card); } catch (e) {} }, 1000);
      }).observe(card, { attributes: true, attributeFilter: ['class'] });
    });

    const click = event => {
      let el;
      /* E1 首页入口（点小旋钮打开演示时走的是 .mini-open 的 click） */
      for (const [selector, item] of [['.door-cta', 'start'], ['.scroll-cue', 'scroll-cue'], ['.mini-open', 'demo-card'], ['#capLink', 'cap-link']]) {
        if (hit(event, selector)) send('e1-home-entry', { item });
      }
      /* E2 首页领域卡 */
      const card = hit(event, '[data-wall-card]');
      if (card) {
        const area = card.querySelector('[data-area-card]')?.dataset.areaCard;
        if (hit(event, '[data-wall-front]')) openArea(card);
        else if (hit(event, '.wall-close')) send('e2-home-area', { area, action: 'close' });
        else if (hit(event, '[id^="enter-area-"]')) send('e2-home-area', { area, action: 'enter' });
        else if ((el = hit(event, '.wall-back ol a'))) send('e2-home-area', { area, action: 'preview', id: el.id.replace('preview-', '') });
      }
      /* E3 领域页文章 */
      if ((el = hit(event, 'a.area-article'))) send('e3-area-article', { area: page.replace('area-', ''), id: file(el.pathname) });
      /* E4 翻页、E5 站内跳转 */
      if (isArticle && (el = hit(event, 'a'))) {
        if (el.closest('.pager')) send('e4-pager', { from: page, dir: el.classList.contains('pager-back') ? 'prev' : 'next', to: file(el.pathname) });
        else if (el.closest('article') && !el.closest('[data-journey-back]')) {
          const to = topic(el);
          if (to && to !== page) send('e5-inner-link', { from: page, to });
        }
      }
      /* E6 参考依据展开（外链见 outbound） */
      if ((el = hit(event, '[data-references-toggle]')) && el.getAttribute('aria-expanded') !== 'true') send('e6-outbound', { action: 'references', page });
      /* E7 点开搜索结果 */
      if ((el = hit(event, 'a.cmdk-item'))) send('e7-search', { action: 'result', to: el.pathname });
      /* E8 演示按钮 */
      if (hit(event, '[data-f-start]')) demo('fitts', 'start');
      if (hit(event, '[data-f-target]')) demo('fitts', 'target');
      const lab = hit(event, '#lab[data-lab]');
      if (lab) {
        if (hit(event, '.rx-chip, .rx-select-option')) demo(lab.dataset.lab, 'choose');
        if (hit(event, '.lab-adopt')) demo(lab.dataset.lab, 'adopt');
        if (hit(event, '.lab-reset')) demo(lab.dataset.lab, 'reset');
      }
      if ((el = hit(event, '#play')) && !el.textContent.includes('停止')) demo('play', 'play');
      if (hit(event, '#dplay')) demo('spin', 'spin');
      if (hit(event, '[data-continue]')) demo('continue', 'continue');
      if (hit(event, '[data-reset-progress]')) demo('reset', 'reset');
      if (page === 'lab' && (el = hit(event, 'a.demo-card'))) demo(file(el.pathname), 'open');
    };
    on('click', click);

    const outbound = event => {
      const link = hit(event, 'a[href^="http"]');
      /* 站内脚本会把部分链接改成完整网址（如学习路径的“继续学习”），同域不算外链 */
      if (link && link.host !== location.host) send('e6-outbound', { host: link.hostname, page });
    };
    on('click', outbound);
    on('auxclick', event => { if (event.button === 1) outbound(event); });

    /* E8 键盘改选项（不经过 click 的两种） */
    on('keydown', event => {
      const lab = hit(event, '#lab[data-lab]');
      if (!lab) return;
      if ((hit(event, '.rx-chip') && /^(Arrow|Home$|End$)/.test(event.key)) || (hit(event, '.rx-select-list') && (event.key === 'Enter' || event.key === ' '))) demo(lab.dataset.lab, 'choose');
    });

    /* E8 旋钮与滑杆：组件自己也会派发 input，所以要先有用户的按下／滚轮／按键 */
    const CONTROL = '[data-knob], input[type="range"]';
    const touched = new WeakSet(), counted = new Set();
    const arm = event => { const el = hit(event, CONTROL); if (el) touched.add(el); };
    ['pointerdown', 'wheel', 'keydown'].forEach(type => on(type, arm));
    const adjust = event => {
      const el = hit(event, CONTROL);
      if (!el || !touched.has(el)) return;
      const name = el.id || el.dataset.h || el.dataset.g || el.dataset.f || el.closest('[data-mini-demo]')?.dataset.miniDemo || 'control';
      if (counted.has(name)) return;
      counted.add(name);
      demo(name, 'adjust');
    };
    on('input', adjust);
    on('change', adjust);

    /* E7 搜索面板打开（按钮、/、Ctrl+K 都算） */
    const search = document.querySelector('.cmdk-backdrop');
    if (search) {
      let open = search.classList.contains('open');
      new MutationObserver(() => {
        const now = search.classList.contains('open');
        if (now && !open) send('e7-search', { action: 'open' });
        open = now;
      }).observe(search, { attributes: true, attributeFilter: ['class'] });
    }

    /* E8 扭结演示打开（自动播放打开的不算） */
    const knot = document.getElementById('knotSvg') && document.getElementById('demo');
    if (knot) {
      new MutationObserver(records => {
        if (knot.hidden || !records.some(r => r.oldValue !== null)) return;
        if (!document.getElementById('play')?.textContent.includes('停止')) demo('knot', 'open');
      }).observe(knot, { attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });
    }

    /* E8 星图选中节点（脚本加载前 ?focus= 的自动聚焦观察不到） */
    const stars = document.getElementById('sky') && document.getElementById('list');
    if (stars) {
      new MutationObserver(records => records.forEach(r => {
        if (r.oldValue === null && r.target.hasAttribute('aria-current')) demo('node', 'node', { id: r.target.dataset.k });
      })).observe(stars, { subtree: true, attributes: true, attributeFilter: ['aria-current'], attributeOldValue: true });
    }

    /* E9 读到文末：翻页区进入视口且用户滚动过，每次打开最多一次 */
    const pager = isArticle && document.querySelector('.pager');
    if (pager) {
      let acted = false, scrolled = false, seen = false, done = false;
      const check = () => {
        if (done || !scrolled || !seen) return;
        done = true;
        const fold = document.querySelector('[data-fold-toggle]');
        send('e9-read-end', { id: page, body: !fold ? 'plain' : fold.getAttribute('aria-expanded') === 'true' ? 'open' : 'folded' });
      };
      ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(type => on(type, () => { acted = true; }));
      on('scroll', () => { if (acted) { scrolled = true; check(); } });
      new IntersectionObserver(entries => { try { seen = entries[entries.length - 1].isIntersecting; check(); } catch (e) {} }).observe(pager);
    }
  } catch (e) {}
})();
