const API = 'http://127.0.0.1:8000';
const $ = selector => document.querySelector(selector);

let token = sessionStorage.getItem('portal-token');
let me = null;
let snow = null;

const icon = {
  search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/></svg>',
  file: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/></svg>',
  sun: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/></svg>',
  moon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z"/></svg>'
};

const titles = {
  home: 'Лента', people: 'Сотрудники', leave: 'Отпуска',
  docs: 'Документы', wiki: 'База знаний', profile: 'Профиль'
};

async function api(path, options = {}) {
  const headers = { ...(options.headers ?? {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  let body = options.body;
  if (body && !(body instanceof FormData) && !(body instanceof URLSearchParams)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(API + path, { ...options, headers, body });
  } catch {
    throw new Error('Сервер недоступен. Запустите backend: fastapi dev backend/main.py');
  }

  const data = await response.json().catch(() => null);
  if (response.status === 401 && token) {
    signOut();
    throw new Error('Сессия закончилась, войдите снова');
  }
  if (!response.ok) throw new Error(errorText(data));
  return data;
}

function errorText(data) {
  const detail = data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map(item => item.msg).join('; ');
  return 'Что-то пошло не так';
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function fullName(item) {
  return [item?.name, item?.two_name].filter(Boolean).join(' ') || 'Сотрудник';
}

function initials(name, twoName) {
  return ((name?.[0] ?? '') + (twoName?.[0] ?? '')).toUpperCase() || '?';
}

function avatar(name, twoName, size = '') {
  return `<span class="avatar ${size}" aria-hidden="true">${esc(initials(name, twoName))}</span>`;
}

function dateRu(value) {
  return new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

function shortDate(value) {
  return new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

function timeAgo(value) {
  const minutes = Math.round((Date.now() - new Date(value)) / 60000);
  if (minutes < 1) return 'только что';
  if (minutes < 60) return `${minutes} мин назад`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ч назад`;
  return dateRu(value);
}

function localDate(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function plural(n, one, few, many) {
  const last = n % 10, lastTwo = n % 100;
  if (last === 1 && lastTwo !== 11) return one;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return few;
  return many;
}

const daysWord = n => plural(n, 'день', 'дня', 'дней');

function modal(title, body) {
  $('#detail').innerHTML = `<h2 id="dialog-title">${esc(title)}</h2>${body}`;
  if (!$('#dialog').open) $('#dialog').showModal();
}

function empty(text) {
  return `<div class="glass empty">${esc(text)}</div>`;
}

function pageHead(title) {
  return `<header class="page-head"><h1>${esc(title)}</h1></header>`;
}

function postCard(post) {
  return `
    <article class="glass post enter">
      <header class="post-author">
        ${avatar(post.author_name, post.author_two_name)}
        <div>
          <strong>${esc(fullName({ name: post.author_name, two_name: post.author_two_name }))}</strong>
          <time datetime="${esc(post.created_at)}">${esc(timeAgo(post.created_at))}</time>
        </div>
      </header>
      <h3>${esc(post.name)}</h3>
      <p class="body-text">${esc(post.description)}</p>
      ${post.image ? `<img class="post-image" src="${esc(post.image)}" alt="">` : ''}
    </article>`;
}

async function homePage(page) {
  const today = localDate();
  const [posts, birthdays, away] = await Promise.all([
    api('/posts'),
    api('/birthdays?days=30'),
    api(`/vacations?date_from=${today}&date_to=${today}`)
  ]);

  page.innerHTML = `
    <div class="home-layout">
      <section class="feed">
        ${pageHead('Лента')}

        <form id="post-form" class="glass composer">
          <div class="composer-top">
            ${avatar(me.name, me.two_name)}
            <div class="inputForm">
              <input name="name" placeholder="Заголовок" minlength="5" maxlength="45" required>
            </div>
          </div>
          <textarea name="description" placeholder="Текст" maxlength="2000" required></textarea>
          <div class="composer-bottom">
            <label class="file-button">
              <input name="avatar" type="file" accept="image/*">
              <span>${icon.clip} Фото</span>
            </label>
            <span id="file-name" class="muted"></span>
            <button class="button-submit" type="submit">Опубликовать</button>
          </div>
          <p id="post-error" class="error" role="alert"></p>
        </form>

        <div class="post-list">
          ${posts.length ? posts.map(postCard).join('') : empty('Постов пока нет')}
        </div>
      </section>

      <aside class="rail">
        <section class="glass rail-card">
          <h2>Дни рождения</h2>
          ${birthdays.length ? `<ul class="rail-list">${birthdays.map(b => `
            <li>
              ${avatar(b.name, b.two_name, 'small')}
              <div>
                <strong>${esc(fullName(b))}</strong>
                <small>${b.days_left === 0 ? 'сегодня' : `${esc(shortDate(b.next_birthday))}, через ${b.days_left} ${daysWord(b.days_left)}`}</small>
              </div>
            </li>`).join('')}</ul>` : '<p class="muted">В ближайший месяц нет</p>'}
        </section>

        <section class="glass rail-card">
          <h2>В отпуске сегодня</h2>
          ${away.length ? `<ul class="rail-list">${away.map(v => `
            <li>
              ${avatar(v.name, v.two_name, 'small')}
              <div>
                <strong>${esc(fullName(v))}</strong>
                <small>до ${esc(shortDate(v.end_date))}</small>
              </div>
            </li>`).join('')}</ul>` : '<p class="muted">Никого</p>'}
        </section>
      </aside>
    </div>`;

  const form = $('#post-form');
  form.avatar.onchange = () => {
    $('#file-name').textContent = form.avatar.files[0]?.name ?? '';
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const data = new FormData();
    data.append('name', form.name.value.trim());
    data.append('description', form.description.value.trim());
    if (form.avatar.files[0]) data.append('avatar', form.avatar.files[0]);

    form.inert = true;
    try {
      await api('/posts', { method: 'POST', body: data });
      render();
    } catch (error) {
      $('#post-error').textContent = error.message;
      form.inert = false;
    }
  };
}

async function peoplePage(page) {
  const departments = await api('/departments');
  page.innerHTML = `
    ${pageHead('Сотрудники')}
    <div class="glass filters">
      <div class="inputForm">${icon.search}
        <input id="people-search" type="search" placeholder="Имя или фамилия"></div>
      <select id="people-job" aria-label="Подразделение">
        <option value="">Все подразделения</option>
        ${departments.map(d => `<option value="${esc(d.value)}">${esc(d.label)}</option>`).join('')}
      </select>
    </div>
    <div id="people-list" class="card-grid"></div>`;

  const load = async () => {
    const params = new URLSearchParams();
    if ($('#people-search').value.trim()) params.set('search', $('#people-search').value.trim());
    if ($('#people-job').value) params.set('job', $('#people-job').value);
    const people = await api(`/users?${params}`);
    const label = Object.fromEntries(departments.map(d => [d.value, d.label]));
    $('#people-list').innerHTML = people.length ? people.map(p => `
      <button class="glass person-card enter" data-person="${p.id}">
        ${avatar(p.name, p.two_name, 'large')}
        <strong>${esc(fullName(p))}</strong>
        <small>${esc(label[p.job] ?? '')}</small>
      </button>`).join('') : empty('Никого не нашли');
  };

  let timer;
  $('#people-search').oninput = () => { clearTimeout(timer); timer = setTimeout(load, 250); };
  $('#people-job').onchange = load;
  await load();
}

async function showPerson(id) {
  const p = await api(`/users/${id}`);
  modal(fullName(p), `
    <div class="person-detail">
      ${avatar(p.name, p.two_name, 'large')}
      <p><span class="badge">${esc(p.role_name)}</span></p>
      <p>${esc(p.job_name)}</p>
      <dl class="info">
        <dt>Телефон</dt><dd><a href="tel:${esc(p.phone_number)}">${esc(p.phone_number)}</a></dd>
        <dt>Почта</dt><dd><a href="mailto:${esc(p.email)}">${esc(p.email)}</a></dd>
        <dt>День рождения</dt><dd>${esc(dateRu(p.birth_day))}</dd>
      </dl>
    </div>`);
}

async function leavePage(page) {
  const [vacations, departments] = await Promise.all([api('/vacations'), api('/departments')]);
  page.innerHTML = `
    ${pageHead('Отпуска')}
    <div class="glass filters">
      <select id="leave-job" aria-label="Подразделение">
        <option value="">Все подразделения</option>
        ${departments.map(d => `<option value="${esc(d.value)}">${esc(d.label)}</option>`).join('')}
      </select>
    </div>
    <div id="leave-list" class="row-list"></div>`;

  const draw = job => {
    const list = job ? vacations.filter(v => v.job === job) : vacations;
    $('#leave-list').innerHTML = list.length ? list.map(v => `
      <div class="glass row enter">
        ${avatar(v.name, v.two_name)}
        <div class="row-main"><strong>${esc(fullName(v))}</strong><small>${esc(v.job_name)}</small></div>
        <div class="row-side"><strong>${esc(shortDate(v.start_date))} — ${esc(shortDate(v.end_date))}</strong>
          <small>${v.days} ${daysWord(v.days)}</small></div>
      </div>`).join('') : empty('Отпусков нет');
  };
  $('#leave-job').onchange = event => draw(event.target.value);
  draw('');
}

async function docsPage(page) {
  page.innerHTML = `
    ${pageHead('Документы')}
    <div class="glass filters">
      <div class="inputForm">${icon.search}
        <input id="docs-search" type="search" placeholder="Название или текст документа"></div>
    </div>
    <div id="docs-list" class="row-list"></div>`;

  const load = async () => {
    const text = $('#docs-search').value.trim();
    const docs = await api(`/documents${text ? `?search=${encodeURIComponent(text)}` : ''}`);
    $('#docs-list').innerHTML = docs.length ? docs.map(d => `
      <button class="glass row enter" data-doc="${d.id}">
        <span class="avatar doc-icon">${icon.file}</span>
        <div class="row-main"><strong>${esc(d.name)}</strong>
          <small>${esc(fullName({ name: d.author_name, two_name: d.author_two_name }))}</small></div>
      </button>`).join('') : empty('Документов не нашли');
  };

  let timer;
  $('#docs-search').oninput = () => { clearTimeout(timer); timer = setTimeout(load, 250); };
  await load();
}

async function wikiPage(page) {
  const [categories, articles] = await Promise.all([api('/wiki/categories'), api('/wiki/articles')]);
  page.innerHTML = `
    ${pageHead('База знаний')}
    <div class="chips" id="wiki-chips">
      <button class="chip" aria-pressed="true" data-category="">Все</button>
      ${categories.map(c => `<button class="chip" aria-pressed="false" data-category="${c.id}">
        ${esc(c.name)} <small>${c.articles_count}</small></button>`).join('')}
    </div>
    <div id="wiki-list" class="card-grid wide"></div>`;

  const draw = category => {
    const list = category ? articles.filter(a => String(a.category_id) === category) : articles;
    $('#wiki-list').innerHTML = list.length ? list.map(a => `
      <button class="glass article-card enter" data-article="${a.id}">
        <span class="badge">${esc(a.category_name)}</span>
        <strong>${esc(a.title)}</strong>
        <small>${esc(a.content.slice(0, 110))}${a.content.length > 110 ? '…' : ''}</small>
      </button>`).join('') : empty('В этой категории пока нет статей');
  };

  $('#wiki-chips').onclick = event => {
    const chip = event.target.closest('.chip');
    if (!chip) return;
    document.querySelectorAll('#wiki-chips .chip').forEach(c => c.setAttribute('aria-pressed', c === chip));
    draw(chip.dataset.category);
  };
  draw('');
}

async function profilePage(page) {
  const [card, vacations, posts] = await Promise.all([
    api(`/users/${me.id}`),
    api(`/vacations?user_id=${me.id}`),
    api('/posts')
  ]);
  const myPosts = posts.filter(p => p.author_id === me.id);

  page.innerHTML = `
    <section class="glass profile-hero enter">
      ${avatar(card.name, card.two_name, 'huge')}
      <div class="profile-title">
        <h1>${esc(fullName(card))}</h1>
        <p><span class="badge">${esc(card.role_name)}</span> ${esc(card.job_name)}</p>
      </div>
</section>

    <div class="profile-grid">
      <section class="glass panel">
        <h2>Контакты</h2>
        <dl class="info">
          <dt>Почта</dt><dd>${esc(card.email)}</dd>
          <dt>Телефон</dt><dd>${esc(card.phone_number)}</dd>
          <dt>День рождения</dt><dd>${esc(dateRu(card.birth_day))}</dd>
          <dt>Подразделение</dt><dd>${esc(card.job_name)}</dd>
        </dl>
      </section>

      <section class="glass panel">
        <h2>Мои отпуска</h2>
        <ul class="rail-list">
          ${vacations.length ? vacations.map(v => `
            <li>
              <div class="row-main"><strong>${esc(shortDate(v.start_date))} — ${esc(shortDate(v.end_date))}</strong>
                <small>${v.days} ${daysWord(v.days)}</small></div>
              <button class="icon-button danger" data-delete-vacation="${v.id}" aria-label="Удалить отпуск" title="Удалить">×</button>
            </li>`).join('') : '<li class="muted">Отпусков пока нет</li>'}
        </ul>
        <form id="vacation-form" class="vacation-form">
          <label>С <input name="start_date" type="date" required></label>
          <label>По <input name="end_date" type="date" required></label>
          <button class="button-submit" type="submit">Добавить отпуск</button>
          <p id="vacation-error" class="error" role="alert"></p>
        </form>
      </section>
    </div>

    <section class="feed">
      <h2 class="section-title">Мои посты</h2>
      ${myPosts.length ? myPosts.map(postCard).join('') : empty('Вы ещё ничего не публиковали')}
    </section>`;

  $('#vacation-form').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api('/vacations', {
        method: 'POST',
        body: { start_date: form.start_date.value, end_date: form.end_date.value }
      });
      render();
    } catch (error) {
      $('#vacation-error').textContent = error.message;
    }
  };
}

const pages = {
  home: homePage, people: peoplePage, leave: leavePage,
  docs: docsPage, wiki: wikiPage, profile: profilePage
};

async function openItem(target) {
  try {
    if (target.dataset.person) await showPerson(target.dataset.person);

    if (target.dataset.doc) {
      const doc = await api(`/documents/${target.dataset.doc}`);
      modal(doc.name, `<small>Автор: ${esc(fullName({ name: doc.author_name, two_name: doc.author_two_name }))}</small>
        <p class="body-text">${esc(doc.content)}</p>`);
    }

    if (target.dataset.article) {
      const a = await api(`/wiki/articles/${target.dataset.article}`);
      modal(a.title, `<p><span class="badge">${esc(a.category_name)}</span></p>
        <p class="body-text">${esc(a.content)}</p>
        <small>Версия ${a.version} · изменил(а) ${esc(fullName({ name: a.editor_name, two_name: a.editor_two_name }))}</small>`);
    }

    if (target.dataset.deleteVacation) {
      await api(`/vacations/${target.dataset.deleteVacation}`, { method: 'DELETE' });
      render();
    }
  } catch (error) {
    modal('Ошибка', `<p>${esc(error.message)}</p>`);
  }
}

const clickable = '[data-person], [data-doc], [data-article], [data-delete-vacation]';

$('#page').addEventListener('click', event => {
  const target = event.target.closest(clickable);
  if (target) openItem(target);
});

$('#detail').addEventListener('click', event => {
  const target = event.target.closest(clickable);
  if (target) openItem(target);
});

$('#search-form').onsubmit = async event => {
  event.preventDefault();
  const q = $('#search').value.trim();
  if (q.length < 2) return;

  try {
    const result = await api(`/search?q=${encodeURIComponent(q)}`);
    const section = (title, items, draw) => items.length
      ? `<h3>${title}</h3><div class="search-results">${items.map(draw).join('')}</div>` : '';

    modal(`Поиск: «${q}»`, result.total ? `
      ${section('Сотрудники', result.users, u => `
        <button class="row" data-person="${u.id}">${avatar(u.name, u.two_name, 'small')}
          <div class="row-main"><strong>${esc(fullName(u))}</strong><small>${esc(u.job_name)}</small></div></button>`)}
      ${section('Документы', result.documents, d => `
        <button class="row" data-doc="${d.id}"><div class="row-main"><strong>${esc(d.name)}</strong>
          <small>${esc(d.snippet)}</small></div></button>`)}
      ${section('Статьи', result.articles, a => `
        <button class="row" data-article="${a.id}"><div class="row-main"><strong>${esc(a.title)}</strong>
          <small>${esc(a.snippet)}</small></div></button>`)}` : '<p>Ничего не нашли</p>');
  } catch (error) {
    modal('Ошибка', `<p>${esc(error.message)}</p>`);
  }
};

function currentRoute() {
  const route = location.hash.slice(1);
  return Object.hasOwn(titles, route) ? route : 'home';
}

function snowOptions() {
  return document.documentElement.dataset.theme === 'dark'
    ? { color: '#ffffff', lightMode: false, opacity: 0.9 }
    : { color: '#5f8f68', lightMode: true, opacity: 0.8 };
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('wampus-theme', theme);
  $('#theme').innerHTML = theme === 'dark' ? icon.sun : icon.moon;
  $('#theme').title = theme === 'dark' ? 'Светлая тема' : 'Тёмная тема';
  $('#theme').setAttribute('aria-label', $('#theme').title);
  snow?.set(snowOptions());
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
  const loading = $('#login-loading');
  const error = $('#login-error');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  submit.disabled = true;
  error.textContent = '';
  form.inert = true;
  loading.classList.remove('fading');
  loading.hidden = false;

  try {
    if (!reducedMotion) await wait(700);
    const data = await api('/login', {
      method: 'POST',
      body: new URLSearchParams({
        username: values.get('email').trim().toLowerCase(),
        password: values.get('password')
      })
    });
    token = data.access_token;
    sessionStorage.setItem('portal-token', token);
    me = await api('/me');
    location.hash = 'home';
    form.reset();
    await render();
  } catch (problem) {
    error.textContent = problem.message;
  } finally {
    loading.classList.add('fading');
    if (!reducedMotion) await wait(320);

    loading.hidden = true;
    form.inert = false;
    submit.disabled = false;

    if (!me) {
      form.elements.password.focus();
      form.elements.password.select();
    }
  }
};

function signOut() {
  token = null;
  me = null;
  sessionStorage.removeItem('portal-token');
  snow?.destroy();
  snow = null;
  $('#search').value = '';
  if ($('#dialog').open) $('#dialog').close();
  render();
}

$('#logout').onclick = async () => {
  await api('/logout', { method: 'POST' }).catch(() => {});
  signOut();
  $('#login-email').focus();
};

async function render() {
  if (!me) {
    $('#workspace').hidden = true;
    $('#login-screen').hidden = false;
    return;
  }

  $('#login-screen').hidden = true;
  $('#workspace').hidden = false;
  if (!snow && window.PixelSnow) snow = window.PixelSnow($('#snow'), { density: 0.35, ...snowOptions() });

  $('#identity').innerHTML = `${avatar(me.name, me.two_name, 'small')}<span>${esc(me.name)}</span>`;

  const route = currentRoute();
  document.title = `${titles[route]} · Портал сотрудников`;
  document.querySelectorAll('#nav a').forEach(link => {
    if (link.hash === `#${route}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const nav = $('#nav');
  const active = nav.querySelector('[aria-current="page"]');
  const left = active.offsetLeft - nav.offsetLeft;
  if (left < nav.scrollLeft || left + active.offsetWidth > nav.scrollLeft + nav.clientWidth) {
    nav.scrollLeft = left - 12;
  }

  const page = $('#page');
  page.innerHTML = '<div class="glass empty">Загрузка…</div>';
  try {
    await pages[route](page);
  } catch (error) {
    if (me) page.innerHTML = empty(error.message);
  }
}

window.addEventListener('hashchange', render);

(async () => {
  if (token) {
    try {
      me = await api('/me');
    } catch {
      token = null;
      sessionStorage.removeItem('portal-token');
    }
  }
  render();
})();
