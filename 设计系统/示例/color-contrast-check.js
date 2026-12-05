/* UX40：静态任务清单和未填完的邮箱。 */
RUXLab.register('color-contrast-check', {
  render(state, host, {el, color}) {
    const card = el('div', 'lab-checklist');
    card.setAttribute('aria-hidden', 'true');
    if (state.text === 'faint') {
      const faint = color.mix(color.token('--ink-3'), color.token('--surface'), 0.5);
      card.style.setProperty('--task-ink', `rgb(${faint.join(', ')})`);
    }
    card.style.setProperty('--checked-fill', state.mark === 'weak' ? 'var(--klein-soft)' : 'var(--ink-3)');
    card.append(el('h3', '', '今天的任务'));
    const mark = el('span', 'lab-check-mark');
    const tasks = el('div', 'lab-tasks');
    ['整理会议记录', '预约周四的体检', '回复王老师的邮件'].forEach((name, index) => {
      const row = el('div', 'lab-task');
      const box = el('span', 'lab-check-box');
      if (index === 0) {
        box.classList.add('is-checked');
        box.append(mark);
      }
      row.append(box, el('span', 'lab-task-name', name));
      tasks.append(row);
    });
    const field = el('div', 'lab-mail');
    field.append(el('span', 'lab-mail-label', '邮箱'), el('div', 'lab-mail-value', 'name@'));
    const clues = ['颜色'];
    if (state.state !== 'color') {
      const feedback = el('div', 'lab-mail-feedback');
      const icon = el('span', 'lab-mail-icon', '!');
      icon.setAttribute('aria-hidden', 'true');
      feedback.append(icon);
      clues.push('图标');
      if (state.state === 'both') {
        feedback.append(el('span', 'lab-mail-message', '邮箱格式不正确'));
        clues.push('文字');
      }
      field.append(feedback);
    }
    card.append(tasks, field);
    host.append(card);

    const textRatio = color.ratio(color.of(tasks.querySelector('.lab-task-name'), 'color'), color.of(card, 'backgroundColor'));
    const markRatio = color.ratio(color.of(mark, 'color'), color.of(mark.parentElement, 'backgroundColor'));
    const meter = el('ul', 'lab-meter');
    meter.append(el('li', '', `文字对比度：${color.fmt(textRatio)}，${textRatio >= 4.5 ? '达到' : '低于'} 4.5:1`),
      el('li', '', `勾与底色对比度：${color.fmt(markRatio)}，${markRatio >= 3 ? '达到' : '低于'} 3:1`),
      el('li', '', `错误线索：${clues.join('、')}`));
    host.append(meter);
  }
});
