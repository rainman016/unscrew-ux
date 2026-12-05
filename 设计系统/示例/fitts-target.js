/* UX40：目标和起点按真实 CSS 像素绘制。 */
RUXLab.register('fitts-target', {
  render(state, host, {el, onCleanup}) {
    const stage = el('div', 'lab-fitts-stage');
    stage.setAttribute('aria-hidden', 'true');
    stage.style.setProperty('--target-width', state.w === 'ok' ? 'var(--lab-target-max)' : '20px');
    stage.style.setProperty('--center-distance', state.d === 'near' ? '80px' : '200px');
    const start = el('div', 'lab-fitts-start');
    const target = el('div', 'lab-fitts-target');
    start.append(el('span', 'lab-fitts-label', '起点'));
    target.append(el('span', 'lab-fitts-label', '目标'));
    stage.append(start, el('div', 'lab-fitts-line'), target);
    host.append(stage);

    const meter = el('ul', 'lab-meter');
    const sizeLine = el('li'), distanceLine = el('li');
    meter.append(sizeLine, distanceLine);
    host.append(meter);
    const tenth = n => Math.round(n * 10) / 10;
    function measure() {
      const a = start.getBoundingClientRect(), b = target.getBoundingClientRect();
      const distance = Math.hypot((b.left + b.width / 2) - (a.left + a.width / 2),
        (b.top + b.height / 2) - (a.top + a.height / 2));
      const status = Math.min(b.width, b.height) + 0.5 >= 24 ? '达到' : '低于';
      sizeLine.textContent = `目标实际渲染：${tenth(b.width)}×${tenth(b.height)} px，${status} 24×24 px 下限`;
      distanceLine.textContent = `起点到目标：${tenth(distance)} px`;
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    onCleanup(() => observer.disconnect());
  }
});
