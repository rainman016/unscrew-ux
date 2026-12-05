/* UX34：正文每次进页默认收起；目录、深链接与查找自动展开。 */
(() => {
  'use strict';
  const toggle = document.querySelector('[data-fold-toggle]');
  const body = document.querySelector('[data-fold-body]');
  if (!toggle || !body) return;
  const label = toggle.querySelector('[data-fold-label]');
  const hint = toggle.querySelector('[data-fold-hint]');
  const collapsedLabel = label.textContent;
  const collapsedHint = hint.textContent;
  const untilFound = 'onbeforematch' in document.documentElement;
  if (!untilFound) body.setAttribute('hidden', '');
  function expand(open) {
    if (open) body.removeAttribute('hidden');
    else body.setAttribute('hidden', untilFound ? 'until-found' : '');
    toggle.setAttribute('aria-expanded', String(open));
    label.textContent = open ? '收起完整正文' : collapsedLabel;
    hint.textContent = open ? '点击收起' : collapsedHint;
  }
  toggle.addEventListener('click', () => expand(body.hasAttribute('hidden')));
  document.querySelectorAll('.toc a[href^="#s"]').forEach(link => {
    link.addEventListener('click', () => {
      const target = document.getElementById(link.hash.slice(1));
      if (target && body.contains(target)) expand(true);
    }, true);
  });
  function revealHash() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
    const target = document.getElementById(id);
    if (target && body.contains(target)) {
      expand(true);
      requestAnimationFrame(() => target.scrollIntoView({block: 'start', behavior: 'instant'}));
    }
  }
  body.addEventListener('beforematch', () => expand(true));
  window.addEventListener('hashchange', revealHash);
  document.addEventListener('DOMContentLoaded', revealHash);
})();
