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

document.querySelector('#register-birthday').max = new Date().toISOString().slice(0, 10);

document.querySelector('#register-form').onsubmit = async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const message = form.querySelector('#register-message');
  const button = form.querySelector('[type="submit"]');
  const v = Object.fromEntries([...new FormData(form)].map(([k, s]) => [k, String(s).trim()]));
  const [twoName, ...rest] = v.name.split(/\s+/);
  message.className = '';

  let problem = '';
  if (!rest.length) problem = 'Укажите фамилию и имя.';
  else if (v.password.length < 6) problem = 'Пароль должен быть не короче 6 символов.';
  else if (v.password !== v.repeat) problem = 'Пароли не совпадают.';
  if (problem) {
    message.textContent = problem;
    message.className = 'is-error';
    return;
  }

  button.disabled = true;
  try {
    const result = await api('/register', {method: 'POST', body: {
      name: rest.join(' '), two_name: twoName,
      phone_number: v.phone.replace(/[^\d+]/g, ''),
      email: v.email.toLowerCase(), password: v.password, birth_day: v.birthday
    }});
    form.reset();
    message.textContent = result.application_id
      ? 'Заявка отправлена. Администратор проверит её, после этого можно будет войти.'
      : result.message;
    message.className = 'is-done';
  } catch (error) {
    message.textContent = error.message;
    message.className = 'is-error';
  } finally {
    button.disabled = false;
  }
};

function applicationsPanel() {
  const options = list => list.map(o => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
  return `<section class="card applications">
    <h2>Заявки на регистрацию</h2>
    ${db.applications.map(a => `<article class="application" data-application-id="${esc(a.id)}">
      <div>
        <strong>${esc(a.name)}</strong>
        <small>${esc(a.email)} · ${esc(a.phone)}</small>
        <small>Дата рождения: ${esc(dateRu(a.birthDate))}</small>
        <div class="application__roles">
          <select name="role" aria-label="Должность">${options(db.positions.filter(p => p.value !== 'CEO'))}</select>
          <select name="job" aria-label="Подразделение">${options(db.departments)}</select>
        </div>
      </div>
      <div class="application__actions">
        <button type="button" class="primary" data-application="approve" data-id="${esc(a.id)}">Принять</button>
        <button type="button" data-application="reject" data-id="${esc(a.id)}">Отклонить</button>
      </div>
    </article>`).join('') || '<p>Новых заявок нет.</p>'}
  </section>`;
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-application]');
  if (!button || !user?.admin) return;
  const id = button.dataset.id;
  const card = button.closest('.application');
  const action = button.dataset.application;
  const body = action === 'approve'
    ? {role: card.querySelector('[name=role]').value, job: card.querySelector('[name=job]').value}
    : undefined;
  card.querySelectorAll('button').forEach(b => { b.disabled = true; });
  try {
    await api(`/ceo/applications/${id}/${action}`, {method: 'POST', body});
    await refresh();
    render();
  } catch (error) {
    window.alert(error.message);
    card.querySelectorAll('button').forEach(b => { b.disabled = false; });
  }
});
