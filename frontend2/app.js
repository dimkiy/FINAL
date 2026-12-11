const $ = selector => document.querySelector(selector);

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
  if (type === 'posts') return `${dateRu(row.date)} · ${row.author}`;
  return row.category;
}

const routes = new Set([...Object.keys(titles), 'posts']);

function currentPath() {
  const [route = '', id = '', action = ''] = location.hash.slice(1).split('/').map(part => decodeURIComponent(part));
  return routes.has(route) ? {route, id, action} : {route: 'home', id: '', action: ''};
}

function currentRoute() {
  const route = currentPath().route;
  return route === 'posts' ? 'home' : route;
}

const snow = window.PixelSnow($('#snow'), {density: 0.3, flakeSize: 0.9, glow: 0.6, fade: 0.1});
window.perfMode?.onChange(eco => snow.set(eco ? {maxFps: 30, dpr: 1} : {maxFps: 0, dpr: undefined}));
const starButtons = ['#login-form .button-submit', '#register-form .button-submit'].map(selector =>
  window.StarBorder($(selector), {radius: 10, thickness: 1.5, duration: 4, glow: 0.8, sparkle: true, stars: 2})
);

function themedTools(theme) {
  const dark = theme === 'dark';
  snow.set(dark ? {color: '#ffffff', lightMode: false} : {color: '#6b7075', lightMode: true});
  for (const button of starButtons) button.set({
    theme,
    color: dark ? '#ffffff' : '#121314',
    trailColor: dark ? '#9a9fa2' : '#5d6266',
    backgroundColor: dark ? '#141516' : '#ffffff',
    textColor: dark ? '#f2f3f3' : '#121314',
    borderColor: dark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.14)'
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
  if (user) mountReflective();
};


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
    await Promise.all([login(email, password), reducedMotion ? null : wait(600)]);
    location.hash = 'home';
    render();
    form.reset();
  } catch (problem) {
    dropSession();
    if (problem.status === 403) error.textContent = 'Заявка ещё на рассмотрении. Войти можно после одобрения администратором.';
    else if (problem.status === 401) error.textContent = 'Не удалось войти. Проверьте почту и пароль.';
    else error.textContent = problem.message;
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
  const words = employee.name.trim().split(/\s+/);
  $('#identity').dataset.initials = words[0][0] + (words.length > 1 ? words.at(-1)[0] : '');
  $('#identity').innerHTML = '<b>'+esc(employee.name)+'</b><small>'+(user.admin?'Администратор':'Сотрудник')+'</small>';
  const path=currentPath();
  const route=currentRoute();
  const query=$('#search').value.trim().toLowerCase();
  $('#page').innerHTML = '<div class="section-view">'+(query?results(query):portalSection(path))+'</div>';

  $('#login-screen').hidden = true;
  $('#workspace').hidden = false;
  updateMenu(query ? '' : route);
  mountReflective();
  fitGanttBars();
  scrollGanttToToday();
  setMenuCount('profile', user.admin ? db.applications.filter(a => a.status === 'pending').length : 0);
  const top = db.people.filter(p => p.avatar).slice(0, 3);
  if (a11yOn()) {
    // В версии для слабовидящих — простые карточки вместо 3D-виджета.
    const host = $('#team-cards');
    if (host) host.innerHTML = top.map(p => `<a class="person-tile" href="#people/${esc(p.id)}">
      ${photoOf(p, 'person-tile__photo')}<b>${esc(p.name)}</b><small>${esc(p.job)}</small>
      <span class="person-tile__dept">${esc(p.department)}</span></a>`).join('');
    return;
  }
  window.portalWidgets?.mount({
    people: top,
    onContact(employee) {
      location.hash = 'people/' + employee.id;
    }
  });
}

window.onA11yChange = () => {
  snow.set({paused: a11yOn()});
  if (user) render();
};
snow.set({paused: a11yOn()});

$('#logout').onclick = async () => {
  await logout();
  $('#search').value = '';
  render();
  $('#login-email').focus();
};

window.addEventListener('wampus-logout', () => render());

async function boot() {
  if (token) {
    $('#login-screen').hidden = true;
    try { await refresh(); }
    catch { dropSession(); }
  }
  render();
}

boot();

window.addEventListener('hashchange',()=>{
  $('#search').value='';
  render();
  const focus=document.querySelector('[data-scroll-focus]');
  if(focus) focus.scrollIntoView({block:'nearest',behavior:'smooth'});
  else scrollTo(0,0);
});
// Поиск перерисовывает страницу после короткой паузы в наборе, а не на каждую букву.
let searchTimer=0;
$('#search').addEventListener('input',()=>{ clearTimeout(searchTimer); searchTimer=setTimeout(render,120); });
$('#nav').addEventListener('click',event=>{
  const link=event.target.closest('a');
  if(link && $('#search').value){ $('#search').value=''; if(location.hash===link.hash) render(); }
});
const menuToggle = $('#menu-toggle');
menuToggle.onclick = () => {
  menuToggle.setAttribute('aria-expanded', String(menuToggle.getAttribute('aria-expanded') !== 'true'));
  placeMarker();
};
$('#nav').addEventListener('click', event => {
  if (event.target.closest('a') && matchMedia('(max-width:760px)').matches) {
    menuToggle.setAttribute('aria-expanded','false');
    menuToggle.focus();
  }
});
