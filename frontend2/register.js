function showAuth(mode) {
  const login = document.querySelector('#login-form');
  const register = document.querySelector('#register-form');
  login.hidden = mode !== 'login';
  register.hidden = mode !== 'register';
  const form = mode === 'login' ? login : register;
  form.querySelector('input').focus();
}

document.addEventListener('click', event => {
  const toggle = event.target.closest('[data-auth]');
  if (toggle) showAuth(toggle.dataset.auth);
});

document.querySelector('#register-form').addEventListener('focusin', () => {
  const list = document.querySelector('#register-departments');
  if (list.children.length) return;
  list.innerHTML = [...new Set(db.people.map(p => p.department))].map(d => `<option value="${esc(d)}">`).join('');
});

document.querySelector('#register-form').onsubmit = event => {
  event.preventDefault();
  const form = event.currentTarget;
  const message = form.querySelector('#register-message');
  const v = Object.fromEntries([...new FormData(form)].map(([k, s]) => [k, String(s).trim()]));
  v.email = v.email.toLowerCase();
  message.className = '';

  let problem = '';
  if (v.name.split(/\s+/).length < 2) problem = 'Укажите фамилию и имя.';
  else if (v.password.length < 6) problem = 'Пароль должен быть не короче 6 символов.';
  else if (v.password !== v.repeat) problem = 'Пароли не совпадают.';
  else if (allAccounts().some(a => a.email === v.email)) problem = 'Сотрудник с такой почтой уже зарегистрирован.';
  else if (db.applications.some(a => a.email === v.email && a.status === 'pending')) problem = 'Заявка с этой почтой уже ждёт проверки.';
  if (problem) {
    message.textContent = problem;
    message.className = 'is-error';
    return;
  }

  db.applications = db.applications.filter(a => a.email !== v.email);
  db.applications.unshift({
    id: crypto.randomUUID(),
    name: v.name, email: v.email, department: v.department, job: v.job, password: v.password,
    status: 'pending', created: new Date().toLocaleString('ru-RU')
  });
  save();
  form.reset();
  message.textContent = 'Заявка отправлена. Администратор проверит её, после этого можно будет войти.';
  message.className = 'is-done';
};

function applicationsPanel() {
  const pending = db.applications.filter(a => a.status === 'pending');
  return `<section class="card applications">
    <h2>Заявки на регистрацию</h2>
    ${pending.map(a => `<article class="application">
      <div>
        <strong>${esc(a.name)}</strong>
        <small>${esc(a.job)} · ${esc(a.department)}</small>
        <small>${esc(a.email)} · ${esc(a.created)}</small>
      </div>
      <div class="application__actions">
        <button type="button" class="primary" data-application="accept" data-id="${esc(a.id)}">Принять</button>
        <button type="button" data-application="reject" data-id="${esc(a.id)}">Отклонить</button>
      </div>
    </article>`).join('') || '<p>Новых заявок нет.</p>'}
  </section>`;
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-application]');
  if (!button || !user?.admin) return;
  const application = db.applications.find(a => a.id === button.dataset.id);
  if (!application) return;
  if (button.dataset.application === 'accept') {
    const id = crypto.randomUUID();
    db.people.push({
      id, name: application.name, department: application.department, job: application.job,
      email: application.email, phone: '', birthday: ''
    });
    db.accounts.push({email: application.email, password: application.password, personId: id, admin: false});
    application.status = 'accepted';
  } else {
    application.status = 'rejected';
  }
  delete application.password;
  save();
  render();
});
