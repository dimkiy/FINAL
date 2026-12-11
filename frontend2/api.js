// Связь с backend (FastAPI). Обычно страницу отдаёт сам backend, и запросы идут
// на тот же адрес. Если открыть её через Live Server или как файл — на порт 8000.
const devServer = location.protocol === 'file:' || ['5500', '5501', '5508'].includes(location.port);
const API = localStorage.getItem('wampus-api') ?? (devServer ? 'http://127.0.0.1:8000' : '');

// Демо-режим: на GitHub Pages сервера нет, запросы обрабатывает demo.js прямо в браузере.
// Включить локально можно, добавив ?demo к адресу (выключить — ?demo=off).
const demoFlag = new URLSearchParams(location.search).get('demo');
if (demoFlag !== null) {
  if (demoFlag === 'off') localStorage.removeItem('wampus-demo');
  else localStorage.setItem('wampus-demo', '1');
}
const DEMO = location.hostname.endsWith('github.io') || localStorage.getItem('wampus-demo') === '1';
let demoModule = null;

// demo.js подключается обычным скриптом только в демо-режиме.
function loadDemo() {
  demoModule ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'demo.js';
    script.onload = () => resolve(window.WampusDemo);
    script.onerror = reject;
    document.head.append(script);
  });
  return demoModule;
}

async function send(path, method, headers, payload, body, form) {
  if (!DEMO) {
    const response = await fetch(API + path, {method, headers, body: payload});
    return {ok: response.ok, status: response.status, data: await response.json().catch(() => null)};
  }
  const {demoRequest} = await loadDemo();
  const result = await demoRequest(path, {method, token, body, form});
  return {ok: result.status < 400, ...result};
}

let token = sessionStorage.getItem('wampus-token');
let user = null;

const db = {
  people: [], leave: [], docs: [], wiki: [], posts: [], applications: [],
  positions: [], departments: [], wikiCategories: [],
  favorites: JSON.parse(localStorage.getItem('wampus-favorites') ?? '{}')
};

// Избранное — личная настройка, хранится в браузере.
function save() {
  localStorage.setItem('wampus-favorites', JSON.stringify(db.favorites));
}

const fieldNames = {
  name: 'Имя', two_name: 'Фамилия', phone_number: 'Телефон', email: 'Почта', password: 'Пароль',
  birth_day: 'Дата рождения', description: 'Текст', content: 'Текст', title: 'Название',
  category: 'Категория', start_date: 'Начало', end_date: 'Окончание', avatar: 'Картинка', file: 'Файл'
};

function errorText(detail, names = {}) {
  if (typeof detail === 'string') return detail;
  if (!Array.isArray(detail)) return null;
  return detail.map(item => {
    const key = item.loc?.at(-1);
    const field = names[key] ?? fieldNames[key] ?? key ?? '';
    const ctx = item.ctx ?? {};
    let text = item.msg;
    if (item.type === 'string_too_short') text = `не короче ${ctx.min_length} символов`;
    else if (item.type === 'string_too_long') text = `не длиннее ${ctx.max_length} символов`;
    else if (item.type === 'missing') text = 'обязательное поле';
    else if (item.type === 'string_pattern_mismatch') text = 'неверный формат';
    else if (item.type === 'value_error') text = 'неверное значение';
    else if (String(item.type).startsWith('date')) text = 'неверная дата';
    return field ? `${field}: ${text}` : text;
  }).join('. ');
}

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function api(path, {method = 'GET', body, form, names} = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  let payload = form;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let response;
  try {
    response = await send(path, method, headers, payload, body, form);
  } catch {
    throw new ApiError(DEMO ? 'Не удалось загрузить демо-данные' : 'Сервер недоступен. Запустите backend: fastapi dev backend/main.py', 0);
  }
  const data = response.data;
  if (!response.ok) {
    if (response.status === 401 && token && path !== '/login') {
      dropSession();
      window.dispatchEvent(new Event('wampus-logout'));
    }
    throw new ApiError(errorText(data?.detail, names) ?? 'Ошибка сервера', response.status);
  }
  return data;
}

function dropSession() {
  token = null;
  user = null;
  sessionStorage.removeItem('wampus-token');
}

async function login(email, password) {
  const data = await api('/login', {method: 'POST', form: new URLSearchParams({username: email, password})});
  token = data.access_token;
  sessionStorage.setItem('wampus-token', token);
  await refresh();
}

async function logout() {
  try { await api('/logout', {method: 'POST'}); } catch {}
  dropSession();
}

// ---- Перевод ответов backend в формат, с которым работают страницы ----

const avatars = {1: 'photos/wampus.webp', 2: 'photos/p3.jpg', 3: 'photos/p2.jpg', 4: 'photos/p1.jpg'};
const shortLabel = label => String(label ?? '').replace(/\s*\(.*\)$/, '');
const labelOf = (list, value) => shortLabel(list.find(item => item.value === value)?.label ?? value);
const fullName = (first, last) => [last, first].filter(Boolean).join(' ');

function toPerson(u) {
  return {
    id: String(u.id), name: fullName(u.name, u.two_name),
    role: u.role, dept: u.job,
    job: labelOf(db.positions, u.role), department: labelOf(db.departments, u.job),
    email: u.email, phone: u.phone_number,
    birthday: String(u.birth_day).slice(5), birthDate: u.birth_day,
    avatar: avatars[u.id] ?? ''
  };
}

const toLeave = v => ({
  id: String(v.id), personId: String(v.user_id), start: v.start_date, end: v.end_date, status: v.status
});

// Файлы с сервера приходят ссылкой /media/... — её открывает браузер, поэтому токен идёт в адресе.
const mediaLink = url => API + url + (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token ?? '');

const toDoc = d => ({
  id: String(d.id), title: d.name, body: d.content, category: d.category,
  file: d.file && String(d.file.data).startsWith('/media/') ? {...d.file, data: mediaLink(d.file.data)} : d.file,
  authorId: String(d.author_id), author: fullName(d.author_name, d.author_two_name)
});

const stamp = iso => new Date(iso).toLocaleString('ru-RU', {dateStyle: 'short', timeStyle: 'short'});

const toWiki = (a, history) => ({
  id: String(a.id), title: a.title, body: a.content, category: a.category_name, categoryId: a.category_id,
  authorId: String(a.author_id), author: fullName(a.author_name, a.author_two_name),
  history: history.map(h => ({
    title: h.title, body: h.content, at: stamp(h.edited_at), author: fullName(h.editor_name, h.editor_two_name)
  }))
});

function toPost(p) {
  const ext = {svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif'};
  const media = p.image?.startsWith('/media/');
  const type = media ? 'image/upload' : p.image?.match(/^data:([^;]+)/)?.[1] ?? ext[p.image?.split('.').pop()?.toLowerCase()] ?? '';
  return {
    id: String(p.id), title: p.name, body: p.description, date: String(p.created_at).slice(0, 10),
    author: fullName(p.author_name, p.author_two_name), authorId: String(p.author_id),
    file: p.image ? {name: 'Картинка', type, size: 0, data: media ? API + p.image : p.image} : null
  };
}

const toApplication = a => ({
  id: String(a.id), name: fullName(a.name, a.two_name), email: a.email,
  phone: a.phone_number, birthDate: a.birth_day, status: 'pending'
});

// Загружает всё, что нужно страницам, одним заходом.
// Справочники должностей и подразделений не меняются — их грузим один раз.
async function refresh() {
  // Роль уже известна после первого входа, поэтому заявки можно запросить параллельно со всем остальным.
  const knownAdmin = user?.admin;
  const [me, people, leave, docs, articles, posts, positions, departments, categories, early] = await Promise.all([
    api('/me'), api('/users'), api('/vacations'), api('/documents'), api('/wiki/articles?with_history=true'), api('/posts'),
    db.positions.length ? db.positions : api('/positions'),
    db.departments.length ? db.departments : api('/departments'),
    api('/wiki/categories'),
    knownAdmin ? api('/ceo/applications').catch(() => null) : null
  ]);
  const applications = early ?? (me.role === 'CEO' ? await api('/ceo/applications') : []);
  Object.assign(db, {positions, departments, wikiCategories: categories});
  db.people = people.map(toPerson);
  db.leave = leave.map(toLeave);
  db.docs = docs.map(toDoc);
  db.wiki = articles.map(a => toWiki(a, a.history ?? []));
  db.posts = posts.map(toPost);
  db.applications = applications.map(toApplication);
  user = {personId: String(me.id), admin: me.role === 'CEO', email: me.email};
}

// ---- Изменения ----

async function wikiCategoryId(name) {
  const found = db.wikiCategories.find(c => c.name.toLowerCase() === name.toLowerCase());
  if (found) return found.id;
  return (await api('/wiki/categories', {method: 'POST', body: {name}})).id;
}

// Сохраняет запись из формы редактирования и возвращает её id.
async function saveRecord(type, id, v, file, rawFile) {
  const method = id ? 'PATCH' : 'POST';
  let saved;
  if (type === 'posts') {
    const form = new FormData();
    form.append('name', v.title);
    form.append('description', v.body);
    if (rawFile) form.append('avatar', rawFile);
    saved = await api('/posts' + (id ? '/' + id : ''), {method, form, names: {name: 'Заголовок'}});
  } else if (type === 'docs') {
    const body = {name: v.title, content: v.body, category: v.category};
    if (file) body.file = file;
    saved = await api('/documents' + (id ? '/' + id : ''), {method, body, names: {name: 'Название'}});
  } else if (type === 'wiki') {
    const body = {title: v.title, content: v.body, category_id: await wikiCategoryId(v.category)};
    saved = await api('/wiki/articles' + (id ? '/' + id : ''), {method, body});
  } else if (type === 'people') {
    await api(`/ceo/users/${id}/role`, {method: 'PATCH', body: {role: v.role, job: v.dept}});
    saved = {id};
  }
  await refresh();
  return String(saved.id);
}

const removePaths = {posts: '/posts/', docs: '/documents/', wiki: '/wiki/articles/', leave: '/vacations/'};

async function removeRecord(type, id) {
  await api(removePaths[type] + id, {method: 'DELETE'});
  await refresh();
}

// В демо-версии показываем пометку и кнопку сброса данных к исходным.
if (DEMO) {
  const note = document.querySelector('#demo-note');
  if (note) note.hidden = false;
  document.querySelector('#demo-reset')?.addEventListener('click', async () => {
    (await loadDemo()).resetDemo();
    dropSession();
    location.reload();
  });
}
