/* UX34：共用运行时。文案来自 Markdown；依据行始终复用服务器节点。 */
(() => {
  'use strict';
  const registry = new Map();
  let selectNumber = 0;
  let activeSelect = null;
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function channels(value) {
    const text = value.trim();
    if (text.startsWith('#')) {
      let hex = text.slice(1);
      if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
      return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
    }
    const [red, green, blue] = text.slice(text.indexOf('(') + 1, -1).trim().split(/[\s,\/]+/);
    return [red, green, blue].map(part => part.endsWith('%') ? Math.round(parseFloat(part) * 255 / 100) : Number(part));
  }
  function luminance([r, g, b]) {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  const color = {
    token: name => channels(getComputedStyle(document.documentElement).getPropertyValue(name)),
    of: (node, prop) => channels(getComputedStyle(node)[prop]),
    mix: (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)),
    ratio(a, b) {
      const la = luminance(a), lb = luminance(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    },
    fmt: x => x.toFixed(2) + ':1'
  };
  const button = (className, text) => {
    const node = el('button', className, text); node.type = 'button'; return node;
  };
  document.addEventListener('pointerdown', event => {
    if (activeSelect && !activeSelect.element.contains(event.target)) activeSelect.close(false);
  });
  function select({label, placeholder = '请选择', options, value = '', onChange = () => {}}) {
    const root = el('div', 'rx-select');
    const trigger = button('rx-select-button');
    const text = el('span', 'rx-select-value');
    const arrow = el('span', 'rx-select-arrow'); arrow.setAttribute('aria-hidden', 'true');
    trigger.append(text, arrow);
    trigger.setAttribute('aria-label', label);
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    const list = el('ul', 'rx-select-list');
    // 仅交互时的 ARIA 关系使用唯一运行时 ID；不占用文章 sN 锚点。
    list.id = `rx-select-list-${++selectNumber}`;
    list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', label);
    list.tabIndex = -1; list.hidden = true;
    trigger.setAttribute('aria-controls', list.id);
    let picked = options.findIndex(option => option.value === value), active = -1;
    const items = options.map((option, index) => {
      const item = el('li', 'rx-select-option', option.label);
      item.id = `${list.id}-${index}`;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(index === picked));
      item.addEventListener('mouseenter', () => highlight(index));
      item.addEventListener('mousedown', event => event.preventDefault());
      item.addEventListener('click', () => choose(index));
      list.append(item); return item;
    });
    function highlight(index) {
      active = index;
      items.forEach((item, i) => item.classList.toggle('is-active', i === index));
      if (index >= 0) list.setAttribute('aria-activedescendant', items[index].id);
      else list.removeAttribute('aria-activedescendant');
    }
    function sync() {
      text.textContent = picked < 0 ? placeholder : options[picked].label;
      trigger.classList.toggle('is-placeholder', picked < 0);
      items.forEach((item, index) => item.setAttribute('aria-selected', String(index === picked)));
    }
    function close(focus) {
      list.hidden = true; trigger.setAttribute('aria-expanded', 'false');
      highlight(-1);
      if (activeSelect === control) activeSelect = null;
      if (focus) trigger.focus();
    }
    function open(last = false) {
      if (activeSelect && activeSelect !== control) activeSelect.close(false);
      activeSelect = control; list.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      highlight(picked >= 0 ? picked : last ? options.length - 1 : 0);
      list.focus({preventScroll: true});
    }
    function choose(index) {
      picked = index; sync(); onChange(options[index].value); close(true);
    }
    function keydown(event) {
      const openNow = !list.hidden;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!openNow) open(event.key === 'ArrowUp');
        else highlight((active + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (openNow) choose(active < 0 ? 0 : active); else open();
      } else if (event.key === 'Escape' && openNow) {
        event.preventDefault(); event.stopPropagation(); close(true);
      } else if (event.key === 'Tab' && openNow) close(true);
    }
    trigger.addEventListener('click', () => list.hidden ? open() : close(true));
    trigger.addEventListener('keydown', keydown); list.addEventListener('keydown', keydown);
    root.addEventListener('focusout', event => {
      if (!root.contains(event.relatedTarget)) close(false);
    });
    root.append(trigger, list);
    const control = {element: root, close, destroy: () => close(false)};
    sync(); return control;
  }
  window.RUXLab = {register: (name, component) => registry.set(name, component), select};
  document.addEventListener('DOMContentLoaded', () => {
    const lab = document.querySelector('[data-lab]');
    const dataNode = document.getElementById('lab-data');
    if (!lab || !dataNode || !registry.has(lab.dataset.lab)) return;
    const data = JSON.parse(dataNode.textContent);
    const component = registry.get(lab.dataset.lab);
    const side = lab.querySelector('.lab-side');
    const host = lab.querySelector('.lab-host');
    const bank = lab.querySelector('[data-lab-labels]');
    const takeLabel = (target, selector) => {
      const source = bank.querySelector(selector);
      target.append(...source.childNodes);
    };
    let state = {...data.initial}, cleanups = [];
    const groups = data.controls.map(control => {
      const field = el('fieldset', 'lab-control');
      const legend = el('legend'); takeLabel(legend, `[data-control-label="${control.key}"]`);
      const group = el('div', 'rx-chips'); group.setAttribute('role', 'radiogroup');
      group.setAttribute('aria-label', legend.textContent);
      const radios = control.options.map(option => {
        const radio = button('rx-chip'); takeLabel(radio, `[data-option-label="${control.key}:${option.value}"]`);
        radio.setAttribute('role', 'radio'); radio.dataset.value = option.value;
        radio.addEventListener('click', () => { state[control.key] = option.value; sync(); });
        group.append(radio); return radio;
      });
      group.addEventListener('keydown', event => {
        const index = radios.indexOf(event.target);
        if (index < 0) return;
        let next;
        if (['ArrowRight', 'ArrowDown'].includes(event.key)) next = (index + 1) % radios.length;
        else if (['ArrowLeft', 'ArrowUp'].includes(event.key)) next = (index - 1 + radios.length) % radios.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = radios.length - 1;
        else return;
        event.preventDefault(); state[control.key] = radios[next].dataset.value; sync(); radios[next].focus();
      });
      field.append(legend, group); side.append(field); return {control, radios};
    });
    bank.remove();
    const adopt = button('lab-adopt', '采用推荐做法');
    const reset = button('lab-reset', '还原为“不推荐”的起点');
    const score = el('p', 'lab-score'); score.setAttribute('aria-live', 'polite'); score.setAttribute('aria-atomic', 'true');
    side.append(adopt, reset, score);
    if (component.tip) side.append(el('p', 'lab-tip', component.tip));
    const rows = data.recommendations.map(pick => {
      const row = lab.querySelector(`[data-pick="${pick.key}"]`);
      const badge = el('span', 'lab-badge'); row.prepend(badge); return {pick, row, badge};
    });
    adopt.addEventListener('click', () => { state = Object.fromEntries(data.recommendations.map(r => [r.key, r.value])); sync(); });
    reset.addEventListener('click', () => { state = {...data.initial}; sync(); });
    function sync() {
      groups.forEach(({control, radios}) => radios.forEach(radio => {
        const checked = state[control.key] === radio.dataset.value;
        radio.setAttribute('aria-checked', String(checked)); radio.tabIndex = checked ? 0 : -1;
      }));
      let hits = 0;
      rows.forEach(({pick, row, badge}) => {
        const applied = state[pick.key] === pick.value; if (applied) hits++;
        row.dataset.applied = String(applied); badge.textContent = applied ? '已采用' : '未采用';
      });
      const count = rows.length, numerals = ['零', '一', '两', '三', '四'];
      score.textContent = hits === count ? `${numerals[count] || count}项都已是推荐做法。往下看每一项为什么。` : `现在 ${hits}/${count} 项是推荐做法。往下看没采用的那几项差在哪。`;
      score.classList.toggle('is-complete', hits === count);
      cleanups.forEach(cleanup => cleanup()); cleanups = []; host.replaceChildren();
      component.render({...state}, host, {el, button, select, color, onCleanup: cleanup => cleanups.push(cleanup)});
    }
    // 首次绘制也需要从可见的舞台读取实际尺寸。
    lab.querySelector('.lab-grid').hidden = false;
    sync(); lab.setAttribute('data-ready', '');
  });
})();
