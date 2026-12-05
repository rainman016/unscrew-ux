/* UX34：本站构造的课程预约表单，无网络提交、无存储。 */
RUXLab.register('form-booking', {
  tip: '试试：在右边邮箱里输入 ab，再点到别的框，看三种时机各自什么时候出红字。',
  render(state, host, api) {
    const {el, button} = api;
    const outside = state.label === 'out';
    const fields = [
      {key: 'name', label: '姓名', required: true},
      {key: 'email', label: '邮箱', required: true, hint: '用来接收预约结果，例：name@example.com'},
      {key: 'course', label: '课程', required: true},
      {key: 'date', label: '课程日期', required: true, hint: '按年-月-日填写，可约 11-20 至 12-20'},
      {key: 'address', label: '住址'}, {key: 'job', label: '职业'},
      {key: 'interest', label: '兴趣描述'}, {key: 'note', label: '备注', optional: true}
    ];
    host.append(el('h3', 'lab-form-title', '预约一门课程'));
    let email, emailError, touched = false, submitted = false;
    function validate() {
      const invalid = email.value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value);
      const show = Boolean(invalid && (state.time === 'live' || (state.time === 'blur' && touched) || (state.time === 'submit' && submitted)));
      emailError.textContent = show ? '邮箱格式不对' : '';
      email.setAttribute('aria-invalid', String(show));
    }
    (state.fields === 'lean' ? fields.slice(0, 4) : fields).forEach(field => {
      const wrap = el('div', 'lab-field'); wrap.dataset.field = field.key;
      const label = el('label', 'lab-field-wrap');
      if (outside) {
        const title = el('span', 'lab-field-label', field.label);
        if (field.required) title.append(el('span', 'lab-required', ' *必填'));
        if (field.optional) title.append(el('span', 'lab-optional', ' 选填'));
        label.append(title);
        if (field.hint) label.append(el('span', 'lab-field-hint', field.hint));
      }
      let input;
      if (field.key === 'course') {
        const select = api.select({label: '课程', placeholder: outside ? '请选择' : '课程', options: [
          {value: 'intro', label: '入门班'}, {value: 'advanced', label: '进阶班'}
        ]});
        // 浮层不放进 label，避免点击选项触发 label 的默认转发。
        wrap.append(label, select.element); api.onCleanup(select.destroy);
      } else {
        input = el('input', 'lab-input'); input.type = 'text'; input.autocomplete = 'off';
        input.setAttribute('aria-label', field.label);
        input.placeholder = outside ? '' : field.label + (field.hint ? `（${field.hint.split('，')[0]}）` : '');
        if (outside && field.hint) input.setAttribute('aria-description', field.hint);
        if (field.key === 'email') input.inputMode = 'email';
        label.append(input); wrap.append(label);
      }
      const error = el('div', 'lab-error'); error.setAttribute('aria-live', 'polite');
      wrap.append(error); host.append(wrap);
      if (field.key === 'email') {
        email = input; emailError = error;
        input.addEventListener('input', validate);
        input.addEventListener('blur', () => { touched = true; validate(); });
      }
    });
    const submit = button('lab-submit', '提交预约');
    submit.addEventListener('click', () => { submitted = true; validate(); });
    host.append(submit);
  }
});
