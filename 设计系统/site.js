/* RUX 原型交互 v0.1：搜索命令菜单、返回原阅读位置、学习进度、知识地图
   数据由生成脚本注入：window.RUX_INDEX（搜索索引）、window.RUX_BASE（相对根路径）、window.RUX_GRAPH（地图）、window.RUX_PAGE（当前页） */
(function () {
  const BASE = window.RUX_BASE || '';
  let INDEX = window.RUX_INDEX || null; // 知识页没有内联索引，第一次打开搜索时再加载
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    sget(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
    sset(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };

  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--toast-visible-duration')));
  }

  /* ---------- 搜索命令菜单 ---------- */
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => (s || '').toLowerCase().replace(/[\s'’·\-]/g, '');
  function mark(text, q) {
    if (!q) return esc(text);
    const i = norm(text).indexOf(norm(q));
    if (i < 0 || text.length !== norm(text).length) { // 有空格等字符时不做精确高亮，避免错位
      const j = text.toLowerCase().indexOf(q.toLowerCase());
      return j < 0 ? esc(text) : esc(text.slice(0, j)) + '<mark>' + esc(text.slice(j, j + q.length)) + '</mark>' + esc(text.slice(j + q.length));
    }
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }
  function score(item, q) {
    const nq = norm(q); if (!nq) return 0;
    const fields = [[item.title, 10], [item.en, 8], [item.id, 9], ...(item.aliases || []).map(a => [a, 7]), [item.page || '', 3], [item.desc || '', 2], [item.text || '', 1.5]];
    let best = 0;
    for (const [f, w] of fields) { const nf = norm(f); if (!nf) continue; if (nf === nq) best = Math.max(best, w * 3); else if (nf.startsWith(nq)) best = Math.max(best, w * 2); else if (nf.includes(nq)) best = Math.max(best, w); }
    // 正文里反复出现，说明这一节真的在讲它
    if (item.text && nq.length >= 2) { const hits = norm(item.text).split(nq).length - 1; if (hits) best = Math.max(best, 1.5 + Math.min(hits, 8) * .6); }
    if (item.status !== 'pub') best *= .8;
    if (item.kind === 'section') best *= .9;
    return best;
  }

  const backdrop = document.createElement('div');
  backdrop.className = 'cmdk-backdrop';
  backdrop.innerHTML = `<div class="cmdk" role="dialog" aria-modal="true" aria-label="搜索知识">
    <div class="cmdk-input"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input type="text" placeholder="搜索概念、英文名或别名，例如 层级、Fitts、按钮多大" aria-label="搜索" aria-controls="cmdk-list" aria-autocomplete="list" role="combobox" aria-expanded="true"><kbd>Esc</kbd></div>
    <ul class="cmdk-list" id="cmdk-list" role="listbox"></ul>
    <div class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd>选择</span><span><kbd>Enter</kbd>打开</span><span><kbd>Esc</kbd>关闭</span></div></div>`;
  document.body.appendChild(backdrop);
  const input = backdrop.querySelector('input');
  const list = backdrop.querySelector('.cmdk-list');
  let results = [], sel = 0, lastFocus = null;

  let loading = false;
  function loadIndex() {
    if (INDEX || loading) return;
    loading = true;
    const s = document.createElement('script');
    const done = () => {
      loading = false;
      INDEX = window.RUX_INDEX || null;
      if (!INDEX) s.remove(); // 下次打开再试
      if (backdrop.classList.contains('open')) render();
    };
    s.onload = s.onerror = done;
    s.src = BASE + 'search-index.js';
    document.head.appendChild(s);
  }

  function render() {
    const q = input.value.trim();
    if (!INDEX) {
      results = [];
      input.removeAttribute('aria-activedescendant');
      list.innerHTML = loading ? '<li class="cmdk-empty" role="status">正在加载搜索…</li>'
        : `<li class="cmdk-empty" role="status">搜索暂时用不了<br><a href="${BASE}library.html">浏览完整目录 →</a></li>`;
    } else if (!q) {
      results = INDEX.filter(i => i.kind === 'page' && i.status === 'pub');
      list.innerHTML = '<li class="cmdk-group">已发布的知识</li>' + results.map((r, i) => row(r, i, '')).join('') +
        `<li class="cmdk-group">也可以</li><li><a class="cmdk-item" href="${BASE}library.html"><span class="id">目录</span><span class="t"><b>浏览全部 46 篇</b><small>按八个领域排列</small></span></a></li>`;
    } else {
      results = INDEX.map(i => [i, score(i, q)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 12).map(x => x[0]);
      if (!results.length) {
        list.innerHTML = `<li class="cmdk-empty">没有找到"${esc(q)}"。<br>可以换个说法，或者 <a href="${BASE}library.html">浏览完整目录 →</a>
          <div class="try">${['层级', '按钮', 'Fitts', '对比度', '错误'].map(w => `<button type="button" data-try="${w}">${w}</button>`).join('')}</div></li>`;
      } else {
        const pages = results.filter(r => r.kind === 'page'), secs = results.filter(r => r.kind === 'section');
        results = [...pages, ...secs];
        list.innerHTML = (pages.length ? '<li class="cmdk-group">知识页</li>' + pages.map((r, i) => row(r, i, q)).join('') : '') +
          (secs.length ? '<li class="cmdk-group">页内章节</li>' + secs.map((r, i) => row(r, i + pages.length, q)).join('') : '');
      }
    }
    sel = 0; highlight();
  }
  function row(r, i, q) {
    let sub = r.kind === 'section' ? `${esc(r.page)} · 跳到这一节` : (r.en ? esc(r.en) : '') + (r.desc ? ' · ' + esc(r.desc) : '');
    // 标题没命中、正文命中时，显示命中处前后的原文，帮助判断
    if (q && r.text && !norm(r.title).includes(norm(q))) {
      const j = r.text.toLowerCase().indexOf(q.toLowerCase());
      if (j >= 0) { const a = Math.max(0, j - 16), snip = r.text.slice(a, j + q.length + 24); sub = `${esc(r.page)} · ${a ? '…' : ''}${mark(snip, q)}…`; }
    }
    const st = r.status === 'pub' ? '<span class="status pub">已发布</span>' : '<span class="status wip">编写中</span>';
    return `<li role="none"><a class="cmdk-item" role="option" id="cmdk-${i}" data-i="${i}" href="${BASE}${r.url}"><span class="id">${esc(r.id)}</span><span class="t"><b>${mark(r.title, q)}</b><small>${sub}</small></span>${r.kind === 'page' ? st : ''}</a></li>`;
  }
  function highlight() {
    const items = list.querySelectorAll('.cmdk-item[data-i]');
    items.forEach(a => a.setAttribute('aria-selected', +a.dataset.i === sel));
    const cur = list.querySelector(`[data-i="${sel}"]`);
    if (cur) { cur.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', cur.id); }
  }
  function open() { lastFocus = document.activeElement; backdrop.classList.add('open'); input.value = ''; loadIndex(); render(); setTimeout(() => input.focus(), 0); }
  function close() { backdrop.classList.remove('open'); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  input.addEventListener('input', render);
  input.addEventListener('keydown', e => {
    const n = list.querySelectorAll('.cmdk-item[data-i]').length;
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(n - 1, sel + 1); highlight(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); highlight(); }
    else if (e.key === 'Enter') { const a = list.querySelector(`[data-i="${sel}"]`); if (a) { e.preventDefault(); a.click(); } }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  list.addEventListener('click', e => {
    const t = e.target.closest('[data-try]'); if (t) { input.value = t.dataset.try; render(); input.focus(); return; }
    const a = e.target.closest('a'); if (a) close();
  });
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
  document.addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); open(); }
  });
  document.querySelectorAll('.search-key, [data-open-search]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); open(); }));

  /* ---------- 返回原阅读位置（路径 C） ---------- */
  document.querySelectorAll('[data-open-lab]').forEach(a => a.addEventListener('click', () => {
    store.sset('rux-return', { url: location.pathname.split('/').slice(-2).join('/'), title: [window.RUX_PAGE?.id, document.title.split(' · ')[0]].filter(Boolean).join(' '), y: Math.round(scrollY) });
  }));
  const back = document.querySelector('[data-back]');
  if (back) {
    const r = store.sget('rux-return');
    if (r) {
      back.href = BASE + r.url + '#restore';
      const label = back.querySelector('[data-back-label]') || back;
      label.textContent = (label === back ? '← ' : '') + '回到原文：' + r.title;
    }
  }
  if (location.hash === '#restore') {
    const r = store.sget('rux-return');
    if (r) {
      history.replaceState(null, '', location.pathname);
      const go = () => { scrollTo({ top: r.y, behavior: 'instant' }); toast('已回到你离开时的阅读位置'); };
      if (document.readyState === 'complete') go(); else addEventListener('load', go);
    }
  }

  /* ---------- 学习进度（路径 A） ---------- */
  const PAGE = window.RUX_PAGE;
  const markVisited = () => { if (PAGE && PAGE.id) { const v = store.get('rux-visited', []); if (!v.includes(PAGE.id)) { v.push(PAGE.id); store.set('rux-visited', v); } } };
  if (document.prerendering) document.addEventListener('prerenderingchange', markVisited, { once: true }); else markVisited();

  const days = document.querySelector('[data-path]');
  if (days) {
    const v = store.get('rux-visited', []);
    const items = [...days.querySelectorAll('li[data-id]')];
    const pub = items.filter(li => li.dataset.status === 'pub');
    items.forEach(li => li.classList.toggle('done', v.includes(li.dataset.id)));
    const requiredIds = [...new Set(items.map(li => li.dataset.id))];
    const done = requiredIds.filter(id => v.includes(id)).length;
    const bar = document.querySelector('[data-progress-bar]'), label = document.querySelector('[data-progress-label]');
    if (bar) bar.style.width = (requiredIds.length ? done / requiredIds.length * 100 : 0) + '%';
    if (label) label.textContent = `${done} / ${requiredIds.length}`;
    const next = pub.find(li => !v.includes(li.dataset.id));
    const cont = document.querySelector('[data-continue]');
    if (cont) {
      if (next) { cont.href = next.querySelector('a').href; cont.textContent = (done ? '继续学习：' : '从第一篇开始：') + next.querySelector('a').textContent + ' →'; }
      else { cont.textContent = '已发布的都读完了，去 Lab 玩玩 →'; cont.href = BASE + 'lab.html'; }
    }
    const reset = document.querySelector('[data-reset-progress]');
    if (reset) reset.addEventListener('click', () => { store.set('rux-visited', []); location.reload(); });
  }

  /* ---------- 目录：从搜索跳来时闪一下目标行 ---------- */
  if (location.hash && location.hash !== '#restore') {
    const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (el && el.classList.contains('lib-row')) el.classList.add('flash');
  }

})();
