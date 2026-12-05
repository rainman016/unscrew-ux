/* UX40：视觉层级的两个离散选项。 */
RUXLab.register('hierarchy-guide', {
  render(state, host, {el, color}) {
    const card = el('div', 'h-preview lab-hierarchy');
    card.setAttribute('aria-hidden', 'true');
    const fade = state.contrast === 'ok' ? 0.40 : 0.75;
    const secondary = color.mix(color.token('--demo-ink'), color.token('--demo-bg'), fade * 0.85);
    card.style.setProperty('--h-secondary', `rgb(${secondary.join(', ')})`);
    card.style.setProperty('--h-gap', state.gap === 'wide' ? 'var(--s-5)' : '0px');

    const subtitle = el('p', 'ev-sub', '学习如何让页面主次分明');
    const time = el('p', 'ev-group', '周六 14:00—15:00');
    time.append(el('span', '', '活动时间'));
    const place = el('p', 'ev-group', '线上');
    place.append(el('span', '', '活动地点'));
    card.append(el('p', 'ev-title', '设计入门分享会'), subtitle, time, place,
      el('span', 'ev-cta', '报名参加'), el('p', 'ev-note', '报名后可取消'));
    host.append(card);

    const ratio = color.ratio(color.of(subtitle, 'color'), color.of(card, 'backgroundColor'));
    const gap = Math.round(place.getBoundingClientRect().top - time.getBoundingClientRect().bottom);
    const meter = el('ul', 'lab-meter');
    meter.append(el('li', '', `次要文字对比度：${color.fmt(ratio)}，${ratio >= 4.5 ? '达到' : '低于'} 4.5:1`),
      el('li', '', `信息组间距：${gap} px`));
    host.append(meter);
  }
});
