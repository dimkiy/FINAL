const $ = selector => document.querySelector(selector);
const storageKey = 'wampus-final-v1';
const db = JSON.parse(localStorage.getItem(storageKey)) ?? structuredClone(seed);

for (const p of db.people) p.avatar ??= seed.people.find(s => s.id === p.id)?.avatar;

let user = accounts.find(a => a.personId === sessionStorage.getItem('wampus-user'));
db.posts ??= [
  {id:'n1', title:'Новая памятка по передаче проб', body:'Лаборатория собрала порядок маркировки и передачи проб в разделе «Документы». Откройте папку «Регламенты» перед следующим выездом.',date:'2026-12-10',author:'Лаборатория'},
  {id:'n2', title:'Проверьте график отпусков отдела',body:'В календаре опубликованы декабрьские отпуска. Выберите подразделение и дату, чтобы узнать, кто будет отсутствовать.',date:'2026-12-09',author:'Отдел кадров'}
];
let month = '2026-12';
let department = '';
let category = '';

const titles = {
  home: 'Главная', people: 'Сотрудники', leave: 'Отпуска',
  docs: 'Документы', wiki: 'База знаний', favorites: 'Избранное', profile: 'Мой кабинет'
};

function dashboard() { //рабочее пространство после входа сотрудника.
  const today = localDate(new Date());


  const dateLabel = new Date().toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long'
  });

  return `
    <header class="desk-heading">
      <h1>Рабочий стол</h1>
      <time datetime="${today}">${dateLabel}</time>
    </header>
    <section class="team-section"><h2>Лучшие сотрудники</h2><div id="team-cards"></div></section>
    ${newsFeed()}`;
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

const snow = window.PixelSnow($('#snow'), {density: 0.3, flakeSize: 0.9, glow: 0.6, fade: 0.1});
const loginButton = window.StarBorder($('#login-form .button-submit'), {
  radius: 10, thickness: 1.5, duration: 4, glow: 0.8, sparkle: true, stars: 2
});

function themedTools(theme) {
  const dark = theme === 'dark';
  snow.set(dark ? {color: '#ffffff', lightMode: false} : {color: '#5f8f68', lightMode: true});
  loginButton.set({
    theme,
    color: dark ? '#9dff8a' : '#2f6b3d',
    trailColor: dark ? '#5abf4a' : '#5f8f68',
    backgroundColor: dark ? '#13201a' : '#ffffff',
    textColor: dark ? '#f1f2ec' : '#202720',
    borderColor: dark ? 'rgba(157, 255, 138, 0.18)' : 'rgba(47, 107, 61, 0.22)'
  });
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('wampus-theme', theme);
  $('#theme').textContent = theme === 'dark' ? 'Светлая тема' : 'Тёмная тема';
  themedTools(theme);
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

function buildMenu() {
  const groups = [
    ['Команда', ['people','leave']],
    ['Материалы', ['docs','wiki']],
    ['Личное', ['favorites','profile']]
  ];
  const icons = {
  "home": "M3 11l9-8 9 8v10h-6v-7H9v7H3z",
  "people": "M15 20v-2a5 5 0 00-10 0v2 M14 8a4 4 0 11-8 0 4 4 0 018 0 M17 5a3 3 0 010 6 M18 15q3 0 3 5",
  "leave": "M3 6h18v15H3z M7 3v6 M17 3v6 M3 11h18",
  "docs": "M3 6h7l2 3h9v11H3z",
  "wiki": "M12 6q-4-4-10-2v15q6-2 10 2 4-4 10-2V4q-6-2-10 2v15",
  "favorites": "M12 3l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3L2.8 9.7l6.4-.9z",
  "profile": "M16 8a4 4 0 11-8 0 4 4 0 018 0 M4 21a8 8 0 0116 0"
};
  const link = key => `<a href="#${key}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"/></svg>${titles[key]}</a>`;
  return link('home') + groups.map(([label,keys],i) => `
    <div class="nav-branch">
      <button type="button" aria-expanded="true" aria-controls="branch-${i}">${label}</button>
      <div id="branch-${i}" class="branch-fold"><div>${keys.map(link).join('')}</div></div>
    </div>`).join('');
}

$('#nav').addEventListener('click', event => {
  const toggle = event.target.closest('button[aria-controls]');
  if (!toggle) return;
  const open = toggle.getAttribute('aria-expanded') !== 'true';
  toggle.setAttribute('aria-expanded', String(open));
  document.getElementById(toggle.getAttribute('aria-controls')).inert = !open;
});

function render() {
  window.portalWidgets?.unmount();
  if (!user) {
    $('#workspace').hidden = true;
    $('#login-screen').hidden = false;
    return;
  }

  const employee = person(user.personId);
  const words = employee.name.trim().split(/\s+/);
  $('#identity').dataset.initials = words[0][0] + (words.length > 1 ? words.at(-1)[0] : '');
  $('#identity').innerHTML = '<b>'+esc(employee.name)+'</b><small>'+(user.admin?'Администратор':'Сотрудник')+'</small>';
  const route=currentRoute();
  const query=$('#search').value.trim().toLowerCase();
  if(!$('#nav').children.length) $('#nav').innerHTML=buildMenu();
  for(const link of $('#nav').querySelectorAll('a')){
    if(!query && link.hash==='#'+route) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  $('#page').innerHTML = '<div class="section-view">'+(query?results(query):portalSection(route))+'</div>';

  $('#login-screen').hidden = true;
  $('#workspace').hidden = false;
  window.portalWidgets?.mount({
    people: ['p1','p2','p3'].map(person).filter(Boolean),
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

window.addEventListener('hashchange',()=>{ $('#search').value=''; render(); });
$('#search').addEventListener('input',render);
$('#nav').addEventListener('click',event=>{
  const link=event.target.closest('a');
  if(link && $('#search').value){ $('#search').value=''; if(location.hash===link.hash) render(); }
});
const menuToggle = $('#menu-toggle');
menuToggle.onclick = () => {
  menuToggle.setAttribute('aria-expanded', String(menuToggle.getAttribute('aria-expanded') !== 'true'));
};
$('#nav').addEventListener('click', event => {
  if (event.target.closest('a') && matchMedia('(max-width:760px)').matches) {
    menuToggle.setAttribute('aria-expanded','false');
    menuToggle.focus();
  }
});
