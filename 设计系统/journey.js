/* UX01：已确认的 A/B/C/E 样板。作为 head 中的普通脚本注册 pagereveal，
   其余 DOM 初始化在 DOMContentLoaded；不拦截跨页导航，不依赖第三方库。 */
(function () {
  'use strict';
  const root = document.documentElement;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const read = key => { try { return JSON.parse(sessionStorage.getItem(key)); } catch (_) { return null; } };
  const write = (key, value) => { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
  const path = url => new URL(url, location.href).pathname;
  const samePage = (a, b) => a && b && path(a) === path(b);
  let entry = history.state?.ruxJourney || null;
  let clicked = null;

  /* 开场与知识页配图共用元素及相对位置。这里的坐标是演示数据，非页面样式。 */
  const defs = [
    { id: 'img', cls: 'block', text: '', g: 'media' },
    { id: 'title', cls: 'title', text: '设计入门分享会', g: 'head' },
    { id: 'sub', cls: 'sub', text: '学习如何让页面主次分明', g: 'head' },
    { id: 't1', cls: 'meta', text: '周六 14:00—15:00', g: 'time' },
    { id: 'l1', cls: 'label', text: '活动时间', g: 'time' },
    { id: 't2', cls: 'meta', text: '线上 · 腾讯会议', g: 'place' },
    { id: 'l2', cls: 'label', text: '活动地点', g: 'place' },
    { id: 'tag1', cls: 'tag-p', text: '零基础', g: 'tags' },
    { id: 'tag2', cls: 'tag-p', text: '视觉设计', g: 'tags' },
    { id: 'tag3', cls: 'tag-p', text: '免费', g: 'tags' },
    { id: 'a1', cls: 'dot', text: '', g: 'people' },
    { id: 'a2', cls: 'dot', text: '', g: 'people' },
    { id: 'a3', cls: 'dot', text: '', g: 'people' },
    { id: 'cta', cls: 'cta', text: '报名参加', g: 'action' },
    { id: 'note', cls: 'note', text: '报名后可随时取消', g: 'action' },
  ];
  function elements(container) {
    return defs.map(d => {
      const el = document.createElement('div');
      el.className = 'piece ' + d.cls;
      el.textContent = d.text;
      el.dataset.fragment = d.id;
      el.setAttribute('aria-hidden', 'true');
      container.appendChild(el);
      return { ...d, el };
    });
  }
  function positions(width, height, measure) {
    const theme = getComputedStyle(root);
    const metric = name => parseFloat(theme.getPropertyValue(name));
    const pad = metric('--s-6'), gap = metric('--s-2'), col2 = width * .52;
    return {
      img: [width - pad - metric('--cursor-lens-radius'), pad], title: [pad, pad + metric('--space-pillnav-a-padding')], sub: [pad, pad + metric('--scene-subtitle-y')],
      tag1: [pad, pad + metric('--wall-watermark-size')], tag2: [pad + measure('tag1') + gap, pad + metric('--wall-watermark-size')],
      tag3: [pad + measure('tag1') + measure('tag2') + metric('--s-4'), pad + metric('--wall-watermark-size')],
      t1: [pad, pad + metric('--knob-drag-distance')], l1: [pad, pad + metric('--scene-meta-label-y')], t2: [col2, pad + metric('--knob-drag-distance')], l2: [col2, pad + metric('--scene-meta-label-y')],
      a1: [pad, pad + metric('--scene-people-y')], a2: [pad + measure('a1') + gap, pad + metric('--scene-people-y')],
      a3: [pad + (measure('a1') + gap) * 2, pad + metric('--scene-people-y')],
      cta: [pad, height - pad - metric('--scene-action-bottom')], note: [pad, height - pad - metric('--space-caption-padding')],
    };
  }
  window.RUXFragments = { elements, positions };

  function mountFigure() {
    const canvas = document.querySelector('[data-fragment-scene]');
    if (!canvas || canvas.childElementCount) return;
    const items = elements(canvas);
    const style = getComputedStyle(root);
    const width = parseFloat(style.getPropertyValue('--journey-figure-width'));
    const height = parseFloat(style.getPropertyValue('--journey-figure-height'));
    const layout = positions(width, height, id => items.find(p => p.id === id).el.offsetWidth);
    items.forEach(p => { const [x, y] = layout[p.id]; p.el.style.transform = `translate(${x}px, ${y}px)`; });
    const resize = () => canvas.style.setProperty('--figure-scale', Math.min(1, canvas.parentElement.clientWidth / width));
    resize();
    new ResizeObserver(resize).observe(canvas.parentElement);
    document.fonts.ready.then(() => {
      const pos = positions(width, height, id => items.find(p => p.id === id).el.offsetWidth);
      items.forEach(p => { const [x, y] = pos[p.id]; p.el.style.transform = `translate(${x}px, ${y}px)`; });
    });
  }

  function route(url) {
    const u = new URL(url, location.href), file = u.pathname.split('/').pop();
    const area = /^area-(\d\d)\.html$/.exec(file), article = /^(\d\d-\d\d)\.html$/.exec(file);
    if (area) return { kind: 'area', area: area[1], branch: 0, rank: +area[1], depth: 1 };
    if (article) return { kind: 'article', id: article[1], area: article[1].slice(0,2), branch: 0, depth: 2 };
    // 顺序照眼前的顶栏与页签：首页｜总览 星图 学习路径 参考资料｜动手试；领域页、知识页算在总览名下
    const order = ['library.html', 'atlas.html', 'path.html', 'resources.html', 'lab.html'], branch = order.indexOf(file);
    return { kind: file === 'index.html' ? 'home' : file === 'fitts.html' ? 'demo' : 'root', branch: file === 'index.html' ? -1 : branch < 0 ? (file === 'fitts.html' ? order.indexOf('lab.html') : 0) : branch, depth: file === 'fitts.html' ? 2 : 0 };
  }
  function classify(to, link) {
    const from = location.href, a = route(from), b = route(to);
    const tx = { from, to, mode: 'drill', area: b.area || a.area, id: b.id || a.id, sourceScroll: scrollY };
    if (link?.id === 'capLink' && b.kind === 'article') return { ...tx, mode: 'hero' };
    if (link?.closest('.pillnav') || (a.kind === 'area' && b.kind === 'area')) return { ...tx, mode: 'peer', slide: Math.sign(a.kind === 'area' && b.kind === 'area' ? b.rank-a.rank : b.branch-a.branch) || 1 };
    if (b.kind === 'home' || b.depth < a.depth) return { ...tx, mode: 'back', back: true };
    if (b.kind === 'article') return { ...tx, mode: a.kind === 'area' && a.area === b.area ? 'article' : 'cross' };
    if (b.kind === 'area') return { ...tx, mode: 'area' };
    return { ...tx, mode: 'peer', slide: Math.sign(b.branch-a.branch) || 1 };
  }
  function infer(to, activation) {
    if (clicked && samePage(clicked.to, to)) return clicked;
    if (entry && samePage(entry.from, to)) return { ...entry, from: location.href, to, back: true, slide: -(entry.slide || 1) };
    const tx = classify(to);
    if (activation?.navigationType === 'traverse' && activation.entry.index < activation.from.index) tx.back = true;
    return tx;
  }
  const quiet = t => { if (t) [t.ready, t.finished, t.updateCallbackDone, t.committed].forEach(p => p?.catch(() => {})); return t; };
  function prepare(tx, transition, outgoing) {
    if (!quiet(transition)) return;
    if (!tx || reduced() || !/^https?:$/.test(location.protocol)) { transition.skipTransition(); return; }
    const libraryTrip = [tx.from, tx.to].some(url => /\/library\.html$/.test(path(url)));
    if (libraryTrip && !matchMedia('(hover: hover) and (pointer: fine)').matches) { transition.skipTransition(); return; }
    root.dataset.journeyMode = tx.mode;
    root.dataset.journeyDirection = tx.back ? 'back' : 'forward';
    root.dataset.journeyPhase = 'running';
    root.style.setProperty('--journey-slide', tx.slide || 1);
    const named = [];
    const assign = (el, value) => { if (el) { el.style.viewTransitionName = value; named.push(el); } };
    const name = (selector, value) => {
      assign(document.querySelector(selector), value);
    };
    if (tx.mode === 'area' || (tx.mode === 'back' && tx.area)) {
      if (tx.sourceFocus === 'capLink' && document.getElementById('capLink')) {
        name('.caption', 'rux-area-card'); name('#step', 'rux-area-number'); name('#capTitle', 'rux-area-title');
      } else {
        let card = document.querySelector(`[data-area-card="${tx.area}"]`) || document.querySelector(`a[href="area-${tx.area}.html"]`);
        card = card?.closest('[data-wall-card]')?.querySelector('[data-wall-back]:not([inert])') || card;
        assign(card, 'rux-area-card');
        assign(card?.querySelector(`[data-area-number], .num`), 'rux-area-number');
        assign(card?.querySelector(`[data-area-title], .name`), 'rux-area-title');
        name(`[data-area-pin="${tx.area}"]`, 'rux-area-pin');
        // 只有知识库总览与领域页之间拆解刻度；跳过编写中的文章。
        if (libraryTrip) {
          const rows = card?.matches('.area-board') ? card.querySelectorAll('.area-article:not(.pending-article)') : card?.querySelectorAll('.ticks i');
          [...(rows || [])].slice(0, 12).forEach((el, k) => assign(el, 'rux-area-row-' + (k + 1)));
        }
      }
    } else if (tx.mode === 'article' || tx.mode === 'cross') {
      name(outgoing && document.querySelector('[data-journey-origin]') ? '[data-journey-origin]' : `[data-article-title="${tx.id}"]`, 'rux-article-title');
    } else if (tx.mode === 'hero') {
      root.dataset.journeyFreeze = 'true';
      document.querySelectorAll('[data-fragment]').forEach(el => assign(el, 'rux-fragment-' + el.dataset.fragment));
    } else if (tx.mode === 'peer') name('.area-number', 'rux-counter');
    // 顶栏与导航标记由 CSS 永久命名；内容共享名是临时的，防止 BFCache 重复名。
    const clear = () => {
      named.forEach(el => { el.style.viewTransitionName = ''; });
      document.querySelectorAll('[data-journey-proxy]').forEach(el => el.remove());
      document.querySelectorAll('[data-journey-origin]').forEach(el => el.removeAttribute('data-journey-origin'));
      delete root.dataset.journeyFreeze;
    };
    (outgoing ? transition.finished : transition.ready).then(clear, clear).catch(() => {});
    transition.finished.then(() => {
      root.dataset.journeyPhase = 'finished';
      if (!outgoing && tx.back && tx.sourceFocus) document.getElementById(tx.sourceFocus)?.focus({ preventScroll: true });
    }, () => { clear(); root.dataset.journeyPhase = 'skipped'; }).catch(() => {});
  }
  addEventListener('pageswap', e => {
    // 首页“拧开”落星图：自己铺深色过渡，不做页间滑动
    if (read('unscrew-dive')) { quiet(e.viewTransition)?.skipTransition(); write('rux:transition', null); return; }
    const to = e.activation?.entry?.url, tx = to ? infer(to, e.activation) : null;
    write('rux:transition', tx);
    if (tx && !tx.back) write('rux:arrival', tx);
    prepare(tx, e.viewTransition, true);
  });
  addEventListener('pagereveal', e => {
    const tx = read('rux:transition');
    if (!tx || !samePage(tx.to, location.href)) { quiet(e.viewTransition)?.skipTransition(); return; }
    mountFigure();
    // 从首页盖子走的那一趟，回不回原位置由盖子脚本决定（点“首页”要落在页顶）
    const byLid = tx.sourceFocus === 'un-knob' || window.ruxLidBack; window.ruxLidBack = false;
    if (!byLid && tx.back && Number.isFinite(tx.sourceScroll)) scrollTo({ top: tx.sourceScroll, behavior: 'instant' });
    prepare(tx, e.viewTransition, false);
    write('rux:transition', null);
  });

  function init() {
    mountFigure();
    const arrival = read('rux:arrival');
    if (arrival && samePage(arrival.to, location.href)) {
      entry = arrival;
      history.replaceState({ ...history.state, ruxJourney: entry }, '');
      write('rux:arrival', null);
    }
    const back = document.querySelector('[data-journey-back]');
    if (back && entry && new URL(entry.from).origin === location.origin) {
      back.href = entry.from;
      const label = back.querySelector('[data-back-label]') || back;
      const text = entry.mode === 'hero' || entry.sourceFocus === 'capLink' ? '返回首页开场' : /library\.html$/.test(path(entry.from)) ? '返回知识库总览' : /area-/.test(path(entry.from)) ? '返回所属领域' : '返回来源页';
      label.textContent = (label === back ? '← ' : '') + text;
    }
    document.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download')) return;
      if (new URL(a.href).origin !== location.origin || samePage(a.href, location.href)) return;
      if (a.hasAttribute('data-journey-back') && entry && samePage(a.href, entry.from) && entry.sourceKey && window.navigation?.entries().some(n => n.key === entry.sourceKey)) {
        e.preventDefault(); quiet(navigation.traverseTo(entry.sourceKey)); return;
      }
      const tx = classify(a.href, a);
      clicked = tx.back && entry && samePage(entry.from, a.href) ? { ...entry, from:location.href, to:a.href, back:true, slide:-(entry.slide||1) } : { ...tx, sourceFocus: a.id || null, sourceKey: window.navigation?.currentEntry?.key || null };
      if (clicked.mode === 'cross' || clicked.mode === 'article') {
        const title = a.querySelector('[data-article-title], .t b, b') || (a.closest('.atlas-panel')?.querySelector('h3')) || a;
        if (a.closest('.cmdk')) {
          const box = title.getBoundingClientRect(), cs = getComputedStyle(title), proxy = document.createElement('span');
          proxy.textContent = title.textContent; proxy.className = 'journey-origin-proxy'; proxy.dataset.journeyProxy = '';
          Object.assign(proxy.style, {left:box.left+'px',top:box.top+'px',width:box.width+'px',font:cs.font,color:cs.color});
          proxy.dataset.journeyOrigin = ''; document.body.append(proxy);
        } else title.dataset.journeyOrigin = '';
      }
      write('rux:arrival', clicked);
    }, { capture: true });
    // BFCache 中保留的 clicked 不能污染浏览器后退/前进。
    addEventListener('pageshow', () => { clicked = null; });
    sectionNavigation();
    navigationMarker();
    if (HTMLScriptElement.supports?.('speculationrules') && /^https?:$/.test(location.protocol)) {
      const hint = document.createElement('script'); hint.type = 'speculationrules';
      hint.textContent = JSON.stringify({prerender:[{where:{and:[{href_matches:'/*'},{selector_matches:'a[href$=".html"]:not([target]):not([download])'}]},eagerness:'moderate'}]});
      document.head.append(hint);
    }
  }

  function navigationMarker() {
    const nav = document.querySelector('.pillnav');
    if (!nav) return;
    [...nav.querySelectorAll('a')].forEach((a,i)=>a.style.viewTransitionName='rux-nav-link-'+i);
    const marker = document.createElement('span'); marker.className = 'nav-marker'; marker.setAttribute('aria-hidden', 'true'); nav.prepend(marker);
    // 首次落位（含字体到位后的宽度修正）不带过渡，免得滑块从左上角长出来；放好之前当前项保留自身深色底。
    let settled = false;
    const update = () => {
      const link = nav.querySelector('[aria-current]'); marker.classList.toggle('is-idle', !link);
      if (!link || !link.offsetWidth) return;
      if (!settled) marker.style.transition = 'none';
      marker.style.setProperty('--nav-x',link.offsetLeft+'px'); marker.style.setProperty('--nav-y',link.offsetTop+'px'); marker.style.setProperty('--nav-w',link.offsetWidth+'px'); marker.style.setProperty('--nav-h',link.offsetHeight+'px');
      if (!settled) { marker.getBoundingClientRect(); marker.style.transition = ''; }
      nav.classList.add('has-marker');
    };
    update(); new ResizeObserver(update).observe(nav); document.fonts.ready.then(() => { update(); settled = true; });
  }
  /* 同页移动只属于首页进度条和知识页目录，顶栏始终是普通跨页导航。 */
  function sectionNavigation() {
    const nav = document.querySelector('[data-progress-nav]') || document.querySelector('[data-toc]');
    if (!nav) return;
    const links = [...nav.querySelectorAll('a[href^="#"]')], sections = links.map(a => document.querySelector(a.hash));
    const progress = nav.matches('[data-progress-nav]');
    let pending = null, frame = 0, measuring = progress;
    const offset = () => parseFloat(getComputedStyle(root).getPropertyValue('--journey-nav-offset'));
    const update = () => {
      frame = 0;
      if (!measuring) return;
      const navOffset = offset();
      let current = 0;
      sections.forEach((s,i) => { if (s.getBoundingClientRect().top <= navOffset+1) current=i; });
      if (innerHeight+scrollY >= root.scrollHeight-1) current=sections.length-1;
      links.forEach((a,i) => i===current ? a.setAttribute('aria-current','location') : a.removeAttribute('aria-current'));
      if (progress) {
        const end=Math.max(1,root.scrollHeight-innerHeight);
        nav.style.setProperty('--ruler-progress',Math.max(0,Math.min(1,scrollY/end))*100+'%');
        links.forEach((a,i)=>a.style.setProperty('--ruler-stop',Math.max(0,Math.min(end,sections[i].getBoundingClientRect().top+scrollY-navOffset))/end*100+'%'));
      }
      if (pending && Math.abs(scrollY-pending.top)<2) {
        const title = pending.section.matches('h1,h2,h3') ? pending.section : pending.section.querySelector('h1,h2,.hint b');
        if (title && !reduced()) { title.classList.remove('is-focused'); void title.offsetWidth; title.classList.add('is-focused'); title.addEventListener('animationend',()=>title.classList.remove('is-focused'),{once:true}); }
        pending=null;
      }
    };
    links.forEach((a,i) => a.addEventListener('click',e => {
      if(e.button!==0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)return;
      e.preventDefault(); const top=Math.max(0,Math.min(sections[i].getBoundingClientRect().top+scrollY-(sections[i].hasAttribute('data-flush')?0:offset()),root.scrollHeight-innerHeight));
      pending={top,section:sections[i]}; history.replaceState(history.state,'',a.hash); scrollTo({top,behavior:reduced()?'instant':'smooth'}); update();
    }));
    addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(update);},{passive:true});
    addEventListener('wheel',()=>pending=null,{passive:true}); addEventListener('touchstart',()=>pending=null,{passive:true});
    addEventListener('resize',update);document.fonts.ready.then(update);
    if (progress) { update(); return; }
    links[0]?.setAttribute('aria-current','location');
    // 跨页转场可能延后绘制，等知识页真的画出首帧再读取布局。
    const start = () => { measuring = true; update(); };
    if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('paint')) {
      const observer = new PerformanceObserver(entries => {
        if (!entries.getEntriesByName('first-paint').length) return;
        observer.disconnect();
        start();
      });
      observer.observe({type:'paint',buffered:true});
    } else requestAnimationFrame(() => requestAnimationFrame(start));
  }
  document.addEventListener('DOMContentLoaded', () => {
    if (document.prerendering) document.addEventListener('prerenderingchange', init, {once:true}); else init();
  }, {once:true});
})();
