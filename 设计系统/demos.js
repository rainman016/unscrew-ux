/* RUX 视觉方向设计稿 · 共享演示逻辑（一次性设计稿，非网站代码） */
(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 对比度计算（WCAG 相对亮度公式） ---------- */
  function hexToRgb(hex) {
    hex = hex.trim().replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance([r, g, b]) {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function contrast(a, b) {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  function mix(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)); }
  function rgbStr(c) { return `rgb(${c[0]},${c[1]},${c[2]})`; }

  /* ---------- 控件取值：兼容原生滑块与自定义旋钮 ---------- */
  function val(el) { return el.matches('input') ? (el.type === 'checkbox' ? el.checked : +el.value) : +el.dataset.value; }

  /* ---------- 旋钮：可拖拽、可键盘调节 ---------- */
  function initKnob(knob) {
    const theme = getComputedStyle(document.documentElement);
    const token = key => parseFloat(theme.getPropertyValue(key));
    const min = +knob.dataset.min, max = +knob.dataset.max, step = +(knob.dataset.step || 1);
    const initial = +knob.dataset.value;
    const labels = knob.dataset.labels?.split('|');
    knob.setAttribute('role', 'slider');
    knob.setAttribute('tabindex', '0');
    knob.setAttribute('aria-valuemin', min);
    knob.setAttribute('aria-valuemax', max);
    const out = knob.parentElement.querySelector('[data-knob-out]');
    function set(v, emit = true) {
      v = Math.min(max, Math.max(min, Math.round(v / step) * step));
      knob.dataset.value = v;
      knob.setAttribute('aria-valuenow', v);
      const readout = labels ? labels[Math.round((v - min) / step)] : v + (knob.dataset.unit || '');
      knob.setAttribute('aria-valuetext', readout);
      const angle = token('--knob-start') + ((v - min) / (max - min)) * token('--knob-sweep');
      knob.style.setProperty('--angle', angle + 'deg');
      if (out) out.textContent = readout;
      if (emit) knob.dispatchEvent(new Event('input', { bubbles: true }));
    }
    let startY = 0, startV = 0, dragging = false;
    knob.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      dragging = true; startY = e.clientY; startV = val(knob);
      knob.setPointerCapture(e.pointerId); knob.classList.add('is-active');
    });
    knob.addEventListener('pointermove', e => {
      if (!dragging) return;
      const range = max - min;
      set(startV + ((startY - e.clientY) / token('--knob-drag-distance')) * range);
    });
    const end = () => { dragging = false; knob.classList.remove('is-active'); };
    knob.addEventListener('pointerup', end);
    knob.addEventListener('pointercancel', end);
    knob.addEventListener('lostpointercapture', end);
    knob.addEventListener('wheel', e => {
      if (!e.deltaY) return;
      e.preventDefault(); set(val(knob) + (e.deltaY < 0 ? step : -step));
      knob.dispatchEvent(new Event('change', { bubbles: true }));
    }, { passive: false });
    knob.addEventListener('keydown', e => {
      const big = labels ? step : (max - min) / 10;
      const map = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: big, PageDown: -big };
      if (e.key in map) { e.preventDefault(); set(val(knob) + map[e.key]); }
      if (e.key === 'Home') { e.preventDefault(); set(min); }
      if (e.key === 'End') { e.preventDefault(); set(max); }
    });
    knob._reset = () => set(initial);
    set(initial, false);
  }

  /* ---------- 视觉层级演示 ---------- */
  function initHierarchy(root) {
    const preview = root.querySelector('[data-h-preview]');
    const ctl = name => root.querySelector(`[data-h="${name}"]`);
    const ratioOut = root.querySelector('[data-h-ratio]');
    const statusOut = root.querySelector('[data-h-status]');
    const style = getComputedStyle(root);
    const bg = hexToRgb(style.getPropertyValue('--demo-bg'));
    const ink = hexToRgb(style.getPropertyValue('--demo-ink'));

    function render() {
      const size = ctl('size') ? val(ctl('size')) : parseFloat(style.getPropertyValue('--fs-xl'));
      const weight = ctl('weight') ? val(ctl('weight')) : 700;
      const gap = ctl('gap') ? val(ctl('gap')) : parseFloat(style.getPropertyValue('--space-hint-span-margin-top'));
      const fade = ctl('contrast') ? val(ctl('contrast')) : 40; // 0 = 与正文同色，100 = 接近背景
      const blur = ctl('blur') ? val(ctl('blur')) : false;
      const secondary = mix(ink, bg, fade / 100 * 0.85);
      preview.style.setProperty('--h-size', size + 'px');
      preview.style.setProperty('--h-weight', weight);
      preview.style.setProperty('--h-gap', gap + 'px');
      preview.style.setProperty('--h-secondary', rgbStr(secondary));
      preview.classList.toggle('is-blurred', !!blur);
      const r = contrast(secondary, bg);
      if (ratioOut) ratioOut.textContent = r.toFixed(2) + ':1';
      if (statusOut) {
        const ok = r >= 4.5;
        statusOut.textContent = ok ? '达标（≥ 4.5:1）' : '不达标示例（< 4.5:1）';
        statusOut.dataset.state = ok ? 'pass' : 'fail';
      }
    }
    root.addEventListener('input', render);
    root.addEventListener('change', render);
    const reset = root.querySelector('[data-h-reset]');
    if (reset) reset.addEventListener('click', () => {
      root.querySelectorAll('input').forEach(i => {
        if (i.type === 'checkbox') i.checked = i.defaultChecked; else i.value = i.defaultValue;
      });
      root.querySelectorAll('[data-knob]').forEach(k => k._reset && k._reset());
      render();
    });
    render();
  }

  /* ---------- Gestalt：只改变所选线索，六个条目的文字保持不变 ---------- */
  function initGestalt(root) {
    const board = root.querySelector('[data-g-board]');
    const controls = [...root.querySelectorAll('[data-g]')];
    const modes = ['off', 'row', 'column'];
    function render() {
      controls.forEach(control => {
        const name = control.dataset.g, value = val(control);
        if (name === 'gap') {
          board.style.setProperty('--g-balance', value / 100);
          const text = `${value < 0 ? '行更近' : value > 0 ? '列更近' : '等距'} · ${value > 0 ? '+' : ''}${value}`;
          control.setAttribute('aria-valuetext', text);
          control.parentElement.querySelector('output').textContent = text;
        } else {
          board.dataset[name] = modes[value];
        }
      });
    }
    root.addEventListener('input', render);
    root.querySelector('[data-g-reset]').addEventListener('click', () => {
      controls.forEach(control => control._reset());
      render();
    });
    render();
  }

  /* ---------- Fitts 指向演示 ---------- */
  function initFitts(root) {
    const stage = root.querySelector('[data-f-stage]');
    const start = root.querySelector('[data-f-start]');
    const target = root.querySelector('[data-f-target]');
    const dIn = root.querySelector('[data-f="d"]');
    const wIn = root.querySelector('[data-f="w"]');
    const idOut = root.querySelectorAll('[data-f-id]');
    const dOut = root.querySelectorAll('[data-f-dval]');
    const wOut = root.querySelectorAll('[data-f-wval]');
    const lastOut = root.querySelector('[data-f-last]');
    const hint = root.querySelector('[data-f-hint]');
    const log = root.querySelector('[data-f-log]');
    const explain = root.querySelector('[data-f-explain]');
    const theme = getComputedStyle(root);
    const metric = name => parseFloat(theme.getPropertyValue(name));
    const PAD = metric('--s-7');
    let armed = false, t0 = 0, lastId = null;

    function layout() {
      const w = stage.clientWidth;
      const maxD = Math.max(metric('--cursor-lens-radius'), w - PAD * 2 - metric('--space-hint-span-margin-top'));
      if (dIn) { dIn.max = maxD; if (+dIn.value > maxD) dIn.value = maxD; }
      const D = val(dIn), W = val(wIn);
      start.style.left = PAD + 'px';
      target.style.left = (PAD + D - W / 2) + 'px';
      target.style.width = W + 'px';
      const id = Math.log2(D / W + 1);
      idOut.forEach(o => o.textContent = id.toFixed(2));
      dOut.forEach(o => o.textContent = D);
      wOut.forEach(o => o.textContent = W);
      root.style.setProperty('--f-d', D + 'px');
      if (lastId === null) lastId = id; // 拖动开始前的基准值
      if (explain) {
        const delta = id - lastId;
        if (Math.abs(delta) >= 0.01) {
          explain.textContent = delta > 0
            ? `难度从 ${lastId.toFixed(2)} 升到 ${id.toFixed(2)} 比特：目标变远或变窄，最后的精细瞄准会更费劲。`
            : `难度从 ${lastId.toFixed(2)} 降到 ${id.toFixed(2)} 比特：目标变近或变宽，允许落点偏离的余地更大。`;
        }
      }
      currentId = id;
    }
    let currentId = null;
    // 松手后，把当前值作为下一次比较的基准
    root.addEventListener('change', () => { lastId = currentId; });

    function addLog(text, ok) {
      if (!log) return;
      const li = document.createElement('li');
      li.innerHTML = text;
      li.dataset.state = ok ? 'hit' : 'miss';
      log.prepend(li);
      while (log.children.length > 6) log.lastChild.remove();
    }

    start.addEventListener('pointerup', () => {
      armed = true; t0 = performance.now();
      stage.classList.add('is-armed');
      if (hint) hint.textContent = '现在点击目标';
    });
    stage.addEventListener('pointerdown', e => {
      if (!armed || e.target === start) return;
      const dt = Math.round(performance.now() - t0);
      const hit = e.target === target;
      armed = false; stage.classList.remove('is-armed');
      const id = Math.log2(val(dIn) / val(wIn) + 1).toFixed(2);
      if (lastOut) lastOut.textContent = dt + ' ms';
      addLog(`<span>D ${val(dIn)} · W ${val(wIn)}</span><span>ID ${id}</span><span>${dt} ms</span><span>${hit ? '命中' : '未命中'}</span>`, hit);
      if (hit) { target.classList.remove('is-hit'); void target.offsetWidth; target.classList.add('is-hit'); }
      if (hint) hint.textContent = '回到起点，再试一次';
    });
    target.addEventListener('click', e => {
      if (e.detail === 0) addLog('<span>键盘操作</span><span>不计时</span><span></span><span>命中</span>', true);
    });

    root.addEventListener('input', layout);
    window.addEventListener('resize', layout);
    const reset = root.querySelector('[data-f-reset]');
    if (reset) reset.addEventListener('click', () => {
      dIn.value = dIn.defaultValue;
      if (wIn._reset) wIn._reset(); else wIn.value = wIn.defaultValue;
      if (log) log.innerHTML = '';
      if (lastOut) lastOut.textContent = '—';
      if (hint) hint.textContent = '先点击起点，再点击目标';
      if (explain) explain.textContent = '调节距离或宽度，看看难度怎样变化。';
      lastId = null; armed = false; stage.classList.remove('is-armed');
      layout();
    });
    layout();
  }

  /* ---------- 可拖拽的漂浮物件（方向 B 首页） ---------- */
  function initDraggable(el) {
    let sx = 0, sy = 0, ox = 0, oy = 0, drag = false;
    el.addEventListener('pointerdown', e => {
      drag = true; sx = e.clientX; sy = e.clientY;
      const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(el.style.transform || '');
      ox = m ? +m[1] : 0; oy = m ? +m[2] : 0;
      el.setPointerCapture(e.pointerId); el.classList.add('is-dragging');
    });
    el.addEventListener('pointermove', e => {
      if (!drag) return;
      el.style.transform = `translate(${ox + e.clientX - sx}px, ${oy + e.clientY - sy}px) rotate(${(e.clientX - sx) / 40}deg)`;
    });
    const end = () => {
      if (!drag) return;
      drag = false; el.classList.remove('is-dragging');
      const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(el.style.transform || '');
      if (m) el.style.transform = `translate(${m[1]}px, ${m[2]}px) rotate(0deg)`;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  /* ---------- 目录高亮 ---------- */
  function initToc(toc) {
    const links = [...toc.querySelectorAll('a[href^="#"]')];
    const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const obs = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          links.forEach(l => l.classList.remove('is-current'));
          const a = map.get(en.target.id); if (a) a.classList.add('is-current');
        }
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) obs.observe(s); });
  }

  /* ---------- UX21：来源预览、固定卡片与页底清单 ---------- */
  function initSourceCards() {
    const card = document.getElementById('source-card');
    if (!card) return;
    const body = card.querySelector('[data-source-body]');
    const label = card.querySelector('[data-source-label]');
    const triggers = [...document.querySelectorAll('[data-cite]')];
    const root = document.documentElement;
    const sheet = window.matchMedia('(width < 640px)');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let active = null, pending = null, blocked = null, pinned = false;
    let openTimer = null, closeTimer = null, frame = null;

    function token(name) { return getComputedStyle(card).getPropertyValue(name).trim(); }
    function pixels(name) { return parseFloat(token(name)) || 0; }
    function delay(name) {
      const value = token(name);
      return (parseFloat(value) || 0) * (value.endsWith('ms') ? 1 : 1000);
    }
    function clearTimers() {
      clearTimeout(openTimer); clearTimeout(closeTimer);
      openTimer = null; closeTimer = null; pending = null;
    }
    function held() {
      return active && (active.matches(':hover') || document.activeElement === active ||
        card.matches(':hover') || card.contains(document.activeElement));
    }
    function close(restoreFocus = false, dismiss = true) {
      const previous = active || pending;
      clearTimers();
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      if (previous) previous.setAttribute('aria-expanded', 'false');
      if (dismiss) blocked = previous;
      active = null; pinned = false; card.hidden = true;
      card.setAttribute('role', 'region'); card.removeAttribute('aria-modal');
      root.style.removeProperty('--source-sheet-space');
      if (restoreFocus && previous && previous.isConnected) previous.focus({ preventScroll: true });
    }
    function place(keepTriggerVisible = false) {
      if (!active || card.hidden) return;
      const gap = pixels('--source-gap'), edge = pixels('--source-edge');
      if (sheet.matches) {
        card.style.removeProperty('left'); card.style.removeProperty('top');
        card.style.removeProperty('--source-max-height');
        root.style.setProperty('--source-sheet-space', (card.getBoundingClientRect().height + gap) + 'px');
        if (keepTriggerVisible) {
          const overlap = active.getBoundingClientRect().bottom + gap - card.getBoundingClientRect().top;
          if (overlap > 0) document.scrollingElement.scrollTop += overlap;
        }
        return;
      }
      root.style.removeProperty('--source-sheet-space');
      const viewport = window.visualViewport;
      const width = viewport ? viewport.width : document.documentElement.clientWidth;
      const height = viewport ? viewport.height : window.innerHeight;
      const offsetLeft = viewport ? viewport.offsetLeft : 0;
      const offsetTop = viewport ? viewport.offsetTop : 0;
      const rect = active.getBoundingClientRect();
      card.style.setProperty('--source-max-height', Math.max(0, height - edge * 2) + 'px');
      const natural = card.getBoundingClientRect();
      const above = Math.max(0, rect.top - offsetTop - edge - gap);
      const below = Math.max(0, offsetTop + height - edge - rect.bottom - gap);
      const useAbove = above >= natural.height || (below < natural.height && above >= below);
      const available = Math.min(height - edge * 2, useAbove ? above : below);
      card.style.setProperty('--source-max-height', Math.max(0, available) + 'px');
      const box = card.getBoundingClientRect();
      const left = Math.min(offsetLeft + width - edge - box.width,
        Math.max(offsetLeft + edge, rect.left + (rect.width - box.width) / 2));
      const top = useAbove ? rect.top - gap - box.height : rect.bottom + gap;
      card.style.left = left + 'px';
      card.style.top = Math.min(offsetTop + height - edge - box.height, Math.max(offsetTop + edge, top)) + 'px';
    }
    function queuePlace() {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => { frame = null; place(); });
    }
    function show(trigger, fix) {
      if ((pinned && !fix) || (blocked === trigger && !fix)) return;
      if (!fix && active !== trigger && card.contains(document.activeElement)) return;
      clearTimers();
      if (active !== trigger) {
        if (active) active.setAttribute('aria-expanded', 'false');
        const ids = trigger.dataset.cite.trim().split(/\s+/);
        body.replaceChildren();
        ids.forEach(id => {
          const template = document.getElementById('source-template-' + id);
          if (template) body.append(template.content.cloneNode(true));
        });
        label.textContent = '来源 ' + ids.join('、');
        card.setAttribute('aria-label', label.textContent);
      }
      active = trigger; pinned = fix;
      active.setAttribute('aria-expanded', 'true');
      card.setAttribute('role', fix ? 'dialog' : 'region');
      if (fix) card.setAttribute('aria-modal', 'false');
      else card.removeAttribute('aria-modal');
      card.hidden = false;
      card.scrollTop = 0;
      place(true);
      if (fix) {
        const firstLink = card.querySelector('a[href]');
        (firstLink || card).focus({ preventScroll: true });
      }
    }
    function preview(trigger) {
      if (pinned || blocked === trigger) return;
      clearTimers();
      if (active === trigger && !card.hidden) return;
      pending = trigger;
      openTimer = setTimeout(() => {
        openTimer = null; pending = null;
        if (trigger.matches(':hover') || document.activeElement === trigger) show(trigger, false);
      }, motion.matches ? 0 : delay('--source-open-delay'));
    }
    function queueClose() {
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (!pinned && !held()) close(false, false);
      }, delay('--source-close-delay'));
    }
    triggers.forEach(trigger => {
      trigger.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') preview(trigger); });
      trigger.addEventListener('pointerleave', () => {
        if (blocked === trigger && document.activeElement !== trigger) blocked = null;
        queueClose();
      });
      trigger.addEventListener('focus', () => preview(trigger));
      trigger.addEventListener('blur', () => {
        if (blocked === trigger && !trigger.matches(':hover')) blocked = null;
        queueClose();
      });
      // Native buttons fire click for Enter and Space as well as touch.
      trigger.addEventListener('click', () => {
        if (active === trigger && pinned) close(true);
        else { blocked = null; show(trigger, true); }
      });
    });
    card.addEventListener('pointerenter', () => clearTimeout(closeTimer));
    card.addEventListener('pointerleave', queueClose);
    card.addEventListener('focusin', () => clearTimeout(closeTimer));
    card.addEventListener('focusout', queueClose);
    card.querySelector('[data-source-close]').addEventListener('click', () => close(true));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && (active || pending)) {
        e.preventDefault(); e.stopPropagation(); close(true);
      }
    }, true);
    document.addEventListener('pointerdown', e => {
      if (active && !card.contains(e.target) && !e.target.closest('[data-cite]')) {
        close(card.contains(document.activeElement));
      }
    });
    window.addEventListener('scroll', queuePlace, { passive: true });
    window.addEventListener('resize', () => place(true));
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => place(true));
      window.visualViewport.addEventListener('scroll', queuePlace, { passive: true });
    }
    window.addEventListener('pagehide', () => close(false, false));

    const toggle = document.querySelector('[data-references-toggle]');
    const list = document.getElementById('references-list');
    function expandReferences(expanded) {
      if (!toggle || !list) return;
      toggle.setAttribute('aria-expanded', String(expanded));
      list.hidden = !expanded;
    }
    if (toggle && list) {
      toggle.addEventListener('click', () => expandReferences(list.hidden));
      const revealHash = () => {
        let id;
        try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
        if (!/^src-S\d+$/.test(id)) return;
        const target = document.getElementById(id);
        if (target && list.contains(target)) {
          expandReferences(true);
          requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'instant' }));
        }
      };
      window.addEventListener('hashchange', revealHash);
      revealHash();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-knob]').forEach(initKnob);
    document.querySelectorAll('[data-demo="hierarchy"]').forEach(initHierarchy);
    document.querySelectorAll('[data-demo="gestalt"]').forEach(initGestalt);
    document.querySelectorAll('[data-demo="fitts"]').forEach(initFitts);
    if (!reduceMotion) document.querySelectorAll('[data-draggable]').forEach(initDraggable);
    document.querySelectorAll('[data-toc]').forEach(initToc);
    initSourceCards();
  });
})();
