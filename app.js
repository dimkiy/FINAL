const $ = selector => document.querySelector(selector);
const storageKey = 'wampus-final-v1';
const db = JSON.parse(localStorage.getItem(storageKey)) ?? structuredClone(seed);

let user = accounts.find(a => a.personId === sessionStorage.getItem('wampus-user'));
let month = '2026-12';
let department = '';
let category = '';

const titles = {
  home: 'Главная', people: 'Сотрудники', leave: 'Отпуска',
  docs: 'Документы', wiki: 'База знаний', profile: 'Мой кабинет'
};

function dashboard() { //рабочее пространство после входа сотрудника.
  const today = localDate(new Date());


  const nextLeave = db.leave
    .filter(item => item.end >= today)
    .sort((a, b) => a.start.localeCompare(b.start))[0];

  const document = db.docs[0];
  const article = db.wiki[0];

  function tile(title, content, link, extraClass = '') {
    return `
      <article class="card desk-card ${extraClass}">
        <h2>${title}</h2>
        <div class="desk-content">${content}</div>
        <div class="desk-link">${link}</div>
      </article>`;
  }

  const saved = favorites();
  const lastSaved = saved.at(-1);
  const [savedType, savedId] = lastSaved?.split('/') ?? [];
  const savedItem = db[savedType]?.find(item => item.id === savedId);

  const cards = [
    tile(
      'Отпуска',
      nextLeave
        ? `<strong>${esc(titleOf('leave', nextLeave))}</strong>
           <p>${dateRu(nextLeave.start)} — ${dateRu(nextLeave.end)}</p>`
        : '<p>Предстоящих отпусков пока нет.</p>',
      '<a href="#leave">Открыть календарь</a>'
    ),

    tile(
      'Документы',
      document
        ? `<strong>${esc(document.title)}</strong><p>${esc(document.category)}</p>`
        : '<p>Каталог пока пуст.</p>',
      document
        ? button('Открыть документ', 'open', 'docs', document.id)
        : '<a href="#docs">Перейти в каталог</a>'
    ),

    tile(
      'База знаний',
      article
        ? `<strong>${esc(article.title)}</strong><p>${esc(article.category)}</p>`
        : '<p>Здесь появятся инструкции для сотрудников.</p>',
      article
        ? button('Читать статью', 'open', 'wiki', article.id)
        : '<a href="#wiki">Все статьи</a>'
    ),

    tile(
      'Избранное',
      savedItem
        ? `<strong>${esc(titleOf(savedType, savedItem))}</strong>
           <p>Сохранено записей: ${saved.length}</p>`
        : '<p>Откройте нужную запись и нажмите «В избранное».</p>',
      savedItem
        ? button('Открыть запись', 'open', savedType, savedId)
        : '<a href="#docs">Выбрать документ</a>'
    ),

    tile(
      'Мой кабинет',
      `<strong>${esc(person(user.personId).name)}</strong>
       <p>${esc(person(user.personId).department)}</p>`,
      '<a href="#profile">Посмотреть уведомления</a>'
    )
  ];

  const dateLabel = new Date().toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long'
  });

  return `
    <header class="desk-heading">
      <h1>Рабочий стол</h1>
      <time datetime="${today}">${dateLabel}</time>
    </header>
    <section class="team-section"><h2>Сотрудники</h2><div id="team-cards"></div></section>
    <div class="desk-grid">${cards.join('')}</div>`;
}

function save() {
  localStorage.setItem(storageKey, JSON.stringify(db));
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function person(id) {
  return db.people.find(p => p.id === id);
}

function dateRu(date) {
  return date.split('-').reverse().join('.');
}

function titleOf(type, row) {
  if (type === 'people') return row.name;
  if (type === 'leave') return person(row.personId)?.name ?? 'Сотрудник';
  return row.title;
}

function subtitle(type, row) {
  if (type === 'people') return `${row.job} · ${row.department}`;
  if (type === 'leave') return `${dateRu(row.start)} — ${dateRu(row.end)}`;
  return row.category;
}

function button(text, action, type = '', id = '') {
  return `<button type="button" data-action="${action}"
    data-type="${esc(type)}" data-id="${esc(id)}">${esc(text)}</button>`;
}

function modal(title, body) {
  $('#detail').innerHTML = `<h2 id="dialog-title">${esc(title)}</h2>${body}`;
  if (!$('#dialog').open) $('#dialog').showModal();
}

function currentRoute() {
  const route = location.hash.slice(1);
  return Object.hasOwn(titles, route) ? route : 'home';
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('wampus-theme', theme);
  $('#theme').textContent = theme === 'dark' ? 'Светлая тема' : 'Тёмная тема';
}

applyTheme(localStorage.getItem('wampus-theme') ?? 'dark');

$('#theme').onclick = () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
};

$('#close').onclick = () => $('#dialog').close();

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

$('#login-form').onsubmit = async event => {
  event.preventDefault();

  const form = event.currentTarget;
  const submit = form.querySelector('[type="submit"]');
  if (submit.disabled) return;

  const values = new FormData(form);
  const email = values.get('email').trim().toLowerCase();
  const password = values.get('password');
  const loading = $('#login-loading');
  const error = $('#login-error');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  submit.disabled = true;
  error.textContent = '';
  form.inert = true;
  loading.classList.remove('fading');
  loading.hidden = false;

  try {
    // В демо проверка локальная: короткая пауза даёт увидеть анимацию.
    if (!reducedMotion) await wait(900);

    const account = accounts.find(item =>
      item.email === email && item.password === password
    );

    if (account) {
      user = account;
      sessionStorage.setItem('wampus-user', user.personId);
      location.hash = 'home';
      render();
      form.reset();
    } else {
      error.textContent = 'Не удалось войти. Проверьте почту и пароль.';
    }
  } finally {
    loading.classList.add('fading');
    if (!reducedMotion) await wait(320);

    loading.hidden = true;
    form.inert = false;
    submit.disabled = false;

    if (user) {
      $('#search').focus();
    } else {
      form.elements.password.focus();
      form.elements.password.select();
    }
  }
};
function localDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function favorites() {
  return db.favorites[user.personId] ?? [];
}

function render() {
  window.portalWidgets?.unmount();
  if (!user) {
    $('#workspace').hidden = true;
    $('#login-screen').hidden = false;
    return;
  }

  const employee = person(user.personId);
  $('#identity').textContent = employee.name;
  $('#page').innerHTML = dashboard();

  $('#login-screen').hidden = true;
  $('#workspace').hidden = false;
  window.portalWidgets?.mount({
    people: db.people,
    onContact(employee) {
      modal(employee.name, `<p>${esc(employee.job)} · ${esc(employee.department)}</p>
        <p>${esc(employee.phone)}</p><a href="mailto:${esc(employee.email)}">${esc(employee.email)}</a>`);
    }
  });
}

$('#logout').onclick = () => {
  sessionStorage.removeItem('wampus-user');
  user = null;
  $('#search').value = '';
  render();
  $('#login-email').focus();
};

render();