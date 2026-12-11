// Демо-backend для GitHub Pages: там нет Python, поэтому запросы портала обрабатываются
// прямо в браузере по тем же правилам, что и в backend/main.py.
// Стартовые данные — demo-data.json (собирается командой python backend/export_demo.py).
// Изменения каждого посетителя хранятся только в его браузере (localStorage).

(() => {

const STORE = 'wampus-demo-db';
const VERSION = 1;

let state = null;

class Fail extends Error {
  constructor(status, detail) {
    super(typeof detail === 'string' ? detail : 'Ошибка');
    this.status = status;
    this.detail = detail;
  }
}

const iso = d => d.toISOString().slice(0, 19);
const today = () => new Date().toLocaleDateString('sv-SE');

async function load() {
  if (state) return state;
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved?.version === VERSION) return (state = saved);
  } catch {}
  const seed = await (await fetch('demo-data.json')).json();
  const now = Date.now();
  const stamp = iso(new Date(now));
  state = {
    version: VERSION,
    ...seed,
    posts: seed.posts.map(({hours_ago, ...p}) => ({...p, created_at: iso(new Date(now - hours_ago * 3600e3))})),
    wiki_articles: seed.wiki_articles.map(a => ({...a, created_at: stamp, updated_at: stamp})),
    passwords: {},
    tokens: {}
  };
  persist();
  return state;
}

function persist() {
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch {
    // Переполнено хранилище (большие картинки) — данные останутся до перезагрузки страницы.
  }
}

// ---- Помощники, повторяющие backend ----

const nextId = list => Math.max(0, ...list.map(i => i.id)) + 1;
const userById = id => state.users.find(u => u.id === id) ?? null;
const label = (list, value) => list.find(i => i.value === value)?.label ?? value;
const withoutPassword = u => ({...u});

function find(list, id, what) {
  const item = list.find(i => i.id === id);
  if (!item) throw new Fail(404, what);
  return item;
}

function withAuthor(item) {
  const a = userById(item.author_id);
  return {...item, author_name: a?.name ?? null, author_two_name: a?.two_name ?? null};
}

function ownerOrCeo(item, me, what) {
  if (item.author_id !== me.id && me.role !== 'CEO') {
    throw new Fail(403, `Изменять и удалять чужие ${what} может только автор или CEO`);
  }
}

function vacationWithUser(v) {
  const u = userById(v.user_id);
  const days = Math.round((new Date(v.end_date) - new Date(v.start_date)) / 864e5) + 1;
  return {
    ...v, days, name: u?.name ?? null, two_name: u?.two_name ?? null,
    job: u?.job ?? null, job_name: u ? label(state.departments, u.job) : null
  };
}

function articleDetails(a) {
  const category = state.wiki_categories.find(c => c.id === a.category_id);
  const editor = userById(a.editor_id);
  return {
    ...withAuthor(a), category_name: category?.name ?? null,
    editor_name: editor?.name ?? null, editor_two_name: editor?.two_name ?? null
  };
}

function articleHistory(id) {
  return state.wiki_history.filter(h => h.article_id === id).map(h => {
    const editor = userById(h.editor_id);
    return {...h, editor_name: editor?.name ?? null, editor_two_name: editor?.two_name ?? null};
  }).sort((a, b) => b.version - a.version);
}

// Ошибки проверки полей в том же формате, что у FastAPI, — их понимает errorText() в api.js.
function check(body, rules) {
  const errors = [];
  for (const [field, rule] of Object.entries(rules)) {
    const value = body?.[field];
    const loc = ['body', field];
    if (value === undefined || value === null || value === '') {
      if (rule.required) errors.push({loc, type: 'missing', msg: 'Field required'});
      continue;
    }
    const text = String(value);
    if (rule.min && text.length < rule.min) errors.push({loc, type: 'string_too_short', ctx: {min_length: rule.min}});
    else if (rule.max && text.length > rule.max) errors.push({loc, type: 'string_too_long', ctx: {max_length: rule.max}});
    else if (rule.pattern && !rule.pattern.test(text)) errors.push({loc, type: 'string_pattern_mismatch'});
    else if (rule.date && Number.isNaN(Date.parse(text))) errors.push({loc, type: 'date_from_datetime_parsing'});
    else if (rule.oneOf && !rule.oneOf.includes(text)) errors.push({loc, type: 'enum', msg: 'неверное значение'});
  }
  if (errors.length) throw new Fail(422, errors);
}

const readFile = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

async function readImage(file) {
  if (!(file instanceof File) || !file.name) return null;
  if (!file.type.startsWith('image/')) throw new Fail(400, 'Можно прикрепить только картинку');
  if (file.size > 2 * 1024 * 1024) throw new Fail(400, 'Картинка должна быть не больше 2 МБ');
  return readFile(file);
}

const formObject = form => form ? Object.fromEntries(form.entries()) : {};

// ---- Маршруты ----

function me(token) {
  const user = userById(state.tokens[token]);
  if (!user) throw new Fail(401, 'Нужно войти в систему');
  return user;
}

function ceo(token) {
  const user = me(token);
  if (user.role !== 'CEO') throw new Fail(403, 'Доступно только для CEO');
  return user;
}

const roleRules = () => ({
  role: {required: true, oneOf: state.positions.map(p => p.value)},
  job: {required: true, oneOf: state.departments.map(d => d.value)}
});

const routes = [
  ['POST', /^\/login$/, ({form}) => {
    const {username = '', password = ''} = formObject(form);
    const email = username.toLowerCase();
    const user = state.users.find(u => u.email === email);
    if (user && password === (state.passwords[user.id] ?? state.password)) {
      const token = 'demo-' + crypto.getRandomValues(new Uint32Array(4)).join('');
      state.tokens[token] = user.id;
      return {access_token: token, token_type: 'bearer'};
    }
    const pending = state.applications.find(a => a.email === email && a.status === 'pending');
    if (pending && password === (pending.password ?? state.password)) {
      throw new Fail(403, 'Заявка ещё не одобрена CEO');
    }
    throw new Fail(401, 'Неверная почта или пароль');
  }],

  ['POST', /^\/logout$/, ({token}) => {
    delete state.tokens[token];
    return {message: 'Вы вышли из системы'};
  }],

  ['POST', /^\/register$/, ({body}) => {
    check(body, {
      name: {required: true}, two_name: {required: true},
      phone_number: {required: true, pattern: /^\+?\d{10,15}$/},
      email: {required: true, pattern: /^[^@\s]+@[^@\s]+\.[^@\s]+$/},
      password: {required: true, min: 4, max: 64},
      birth_day: {required: true, date: true}
    });
    if (body.birth_day < '1900-01-01' || body.birth_day > today()) throw new Fail(400, 'Неверная дата рождения');
    const email = body.email.toLowerCase();
    for (const p of [...state.users, ...state.applications.filter(a => a.status === 'pending')]) {
      if (p.email === email) throw new Fail(400, 'Пользователь с такой почтой уже зарегистрирован');
      if (p.phone_number === body.phone_number) throw new Fail(400, 'Этот номер телефона уже используется');
    }
    const application = {
      id: nextId(state.applications), name: body.name, two_name: body.two_name, birth_day: body.birth_day,
      phone_number: body.phone_number, email, password: body.password, status: 'pending'
    };
    state.applications.push(application);
    return {message: 'Заявка отправлена CEO на рассмотрение', application_id: application.id};
  }],

  ['GET', /^\/me$/, ({token}) => withoutPassword(me(token))],
  ['GET', /^\/positions$/, () => state.positions],
  ['GET', /^\/departments$/, () => state.departments],

  ['GET', /^\/ceo\/applications$/, ({token}) => {
    ceo(token);
    return state.applications.filter(a => a.status === 'pending').map(({password, status, ...a}) => a);
  }],

  ['POST', /^\/ceo\/applications\/(\d+)\/approve$/, ({token, body, id}) => {
    ceo(token);
    check(body, roleRules());
    const application = state.applications.find(a => a.id === id && a.status === 'pending');
    if (!application) throw new Fail(404, 'Заявка не найдена');
    application.status = 'approved';
    const user = {
      id: nextId(state.users), name: application.name, two_name: application.two_name,
      birth_day: application.birth_day, role: body.role, job: body.job,
      phone_number: application.phone_number, email: application.email
    };
    state.users.push(user);
    if (application.password) state.passwords[user.id] = application.password;
    return {message: 'Сотрудник зарегистрирован', id: user.id};
  }],

  ['POST', /^\/ceo\/applications\/(\d+)\/reject$/, ({token, id}) => {
    ceo(token);
    const application = state.applications.find(a => a.id === id && a.status === 'pending');
    if (!application) throw new Fail(404, 'Заявка не найдена');
    application.status = 'rejected';
    return {message: 'Заявка отклонена'};
  }],

  ['PATCH', /^\/ceo\/users\/(\d+)\/role$/, ({token, body, id}) => {
    const boss = ceo(token);
    check(body, roleRules());
    const user = find(state.users, id, 'Пользователь не найден');
    if (user.id === boss.id && body.role !== 'CEO') throw new Fail(400, 'CEO не может снять должность CEO с самого себя');
    user.role = body.role;
    user.job = body.job;
    return {message: 'Должность изменена'};
  }],

  ['GET', /^\/users$/, ({token}) => { me(token); return state.users.map(withoutPassword); }],
  ['GET', /^\/users\/(\d+)$/, ({token, id}) => { me(token); return withoutPassword(find(state.users, id, 'Пользователь не найден')); }],

  ['GET', /^\/vacations$/, ({token}) => {
    me(token);
    return state.vacations.map(vacationWithUser).sort((a, b) => a.start_date.localeCompare(b.start_date));
  }],

  ['POST', /^\/vacations$/, ({token, body}) => {
    const user = me(token);
    check(body, {start_date: {required: true, date: true}, end_date: {required: true, date: true}});
    const userId = body.user_id || user.id;
    if (userId !== user.id && user.role !== 'CEO') throw new Fail(403, 'Ставить отпуск другим может только CEO');
    find(state.users, userId, 'Пользователь не найден');
    if (body.end_date < body.start_date) throw new Fail(400, 'Дата окончания раньше даты начала');
    const busy = state.vacations.some(v => v.user_id === userId && v.status !== 'rejected'
      && v.start_date <= body.end_date && body.start_date <= v.end_date);
    if (busy) throw new Fail(400, 'Отпуск пересекается с уже существующим');
    const vacation = {
      id: nextId(state.vacations), user_id: userId, start_date: body.start_date, end_date: body.end_date,
      status: user.role === 'CEO' ? 'approved' : 'pending'
    };
    state.vacations.push(vacation);
    return vacationWithUser(vacation);
  }],

  ['POST', /^\/vacations\/(\d+)\/(approve|reject)$/, ({token, id, action}) => {
    ceo(token);
    const vacation = find(state.vacations, id, 'Отпуск не найден');
    vacation.status = action === 'approve' ? 'approved' : 'rejected';
    return vacationWithUser(vacation);
  }],

  ['DELETE', /^\/vacations\/(\d+)$/, ({token, id}) => {
    const user = me(token);
    const vacation = find(state.vacations, id, 'Отпуск не найден');
    if (vacation.user_id !== user.id && user.role !== 'CEO') throw new Fail(403, 'Удалять чужие отпуска может только CEO');
    state.vacations.splice(state.vacations.indexOf(vacation), 1);
    return {message: 'Отпуск удалён'};
  }],

  ['GET', /^\/posts$/, () => [...state.posts].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(withAuthor)],

  ['POST', /^\/posts$/, async ({token, form}) => {
    const user = me(token);
    const v = formObject(form);
    check(v, {name: {required: true, min: 5, max: 45}, description: {required: true, min: 1, max: 2000}});
    const post = {
      id: nextId(state.posts), name: v.name, description: v.description, image: await readImage(v.avatar),
      author_id: user.id, created_at: iso(new Date())
    };
    state.posts.push(post);
    return withAuthor(post);
  }],

  ['PATCH', /^\/posts\/(\d+)$/, async ({token, form, id}) => {
    const user = me(token);
    const post = find(state.posts, id, 'Пост не найден');
    ownerOrCeo(post, user, 'посты');
    const v = formObject(form);
    check(v, {name: {required: true, min: 5, max: 45}, description: {required: true, min: 1, max: 2000}});
    post.name = v.name;
    post.description = v.description;
    post.image = (await readImage(v.avatar)) ?? post.image;
    return withAuthor(post);
  }],

  ['DELETE', /^\/posts\/(\d+)$/, ({token, id}) => {
    const user = me(token);
    const post = find(state.posts, id, 'Пост не найден');
    ownerOrCeo(post, user, 'посты');
    state.posts.splice(state.posts.indexOf(post), 1);
    return {message: 'Пост удалён'};
  }],

  ['GET', /^\/documents$/, ({token}) => { me(token); return state.documents.map(withAuthor); }],
  ['GET', /^\/documents\/(\d+)$/, ({token, id}) => { me(token); return withAuthor(find(state.documents, id, 'Документ не найден')); }],

  ['POST', /^\/documents$/, ({token, body}) => {
    const user = me(token);
    check(body, {name: {required: true, min: 1, max: 150}, category: {min: 1, max: 60}});
    if (body.file && body.file.size > 2 * 1024 * 1024) throw new Fail(400, 'Файл должен быть не больше 2 МБ');
    const document = {
      id: nextId(state.documents), name: body.name, content: body.content ?? '',
      category: body.category || 'Общее', file: body.file ?? null, author_id: user.id
    };
    state.documents.push(document);
    return withAuthor(document);
  }],

  ['PATCH', /^\/documents\/(\d+)$/, ({token, body, id}) => {
    const user = me(token);
    const document = find(state.documents, id, 'Документ не найден');
    ownerOrCeo(document, user, 'документы');
    check(body, {name: {min: 1, max: 150}, category: {min: 1, max: 60}});
    if (body.file && body.file.size > 2 * 1024 * 1024) throw new Fail(400, 'Файл должен быть не больше 2 МБ');
    for (const key of ['name', 'content', 'category', 'file']) {
      if (body[key] !== undefined && body[key] !== null) document[key] = body[key];
    }
    return withAuthor(document);
  }],

  ['DELETE', /^\/documents\/(\d+)$/, ({token, id}) => {
    const user = me(token);
    const document = find(state.documents, id, 'Документ не найден');
    ownerOrCeo(document, user, 'документы');
    state.documents.splice(state.documents.indexOf(document), 1);
    return {message: 'Документ удалён'};
  }],

  ['GET', /^\/wiki\/categories$/, ({token}) => {
    me(token);
    return state.wiki_categories.map(c => ({
      ...c, articles_count: state.wiki_articles.filter(a => a.category_id === c.id).length
    }));
  }],

  ['POST', /^\/wiki\/categories$/, ({token, body}) => {
    me(token);
    check(body, {name: {required: true, min: 2, max: 60}});
    if (state.wiki_categories.some(c => c.name.toLowerCase() === body.name.toLowerCase())) {
      throw new Fail(400, 'Такая категория уже есть');
    }
    const category = {id: nextId(state.wiki_categories), name: body.name};
    state.wiki_categories.push(category);
    return category;
  }],

  ['GET', /^\/wiki\/articles$/, ({token, query}) => {
    me(token);
    const withHistory = query.get('with_history') === 'true';
    return state.wiki_articles.map(a => withHistory
      ? {...articleDetails(a), history: articleHistory(a.id)}
      : articleDetails(a));
  }],

  ['GET', /^\/wiki\/articles\/(\d+)$/, ({token, id}) => { me(token); return articleDetails(find(state.wiki_articles, id, 'Статья не найдена')); }],
  ['GET', /^\/wiki\/articles\/(\d+)\/history$/, ({token, id}) => {
    me(token);
    find(state.wiki_articles, id, 'Статья не найдена');
    return articleHistory(id);
  }],

  ['POST', /^\/wiki\/articles$/, ({token, body}) => {
    const user = me(token);
    check(body, {title: {required: true, min: 2, max: 150}, category_id: {required: true}});
    find(state.wiki_categories, Number(body.category_id), 'Категория не найдена');
    const stamp = iso(new Date());
    const article = {
      id: nextId(state.wiki_articles), title: body.title, content: body.content ?? '',
      category_id: Number(body.category_id), author_id: user.id, editor_id: user.id,
      version: 1, created_at: stamp, updated_at: stamp
    };
    state.wiki_articles.push(article);
    return articleDetails(article);
  }],

  ['PATCH', /^\/wiki\/articles\/(\d+)$/, ({token, body, id}) => {
    const user = me(token);
    const article = find(state.wiki_articles, id, 'Статья не найдена');
    check(body, {title: {min: 2, max: 150}});
    if (body.category_id != null) find(state.wiki_categories, Number(body.category_id), 'Категория не найдена');
    state.wiki_history.push({
      id: nextId(state.wiki_history), article_id: article.id, version: article.version,
      title: article.title, content: article.content, category_id: article.category_id,
      editor_id: article.editor_id, edited_at: article.updated_at
    });
    if (body.title != null) article.title = body.title;
    if (body.content != null) article.content = body.content;
    if (body.category_id != null) article.category_id = Number(body.category_id);
    article.version += 1;
    article.editor_id = user.id;
    article.updated_at = iso(new Date());
    return articleDetails(article);
  }],

  ['DELETE', /^\/wiki\/articles\/(\d+)$/, ({token, id}) => {
    const user = me(token);
    const article = find(state.wiki_articles, id, 'Статья не найдена');
    ownerOrCeo(article, user, 'статьи');
    state.wiki_articles.splice(state.wiki_articles.indexOf(article), 1);
    state.wiki_history = state.wiki_history.filter(h => h.article_id !== id);
    return {message: 'Статья удалена'};
  }]
];

// Возвращает ответ в виде {status, data}, как это сделал бы настоящий сервер.
async function demoRequest(path, {method = 'GET', token, body, form} = {}) {
  await load();
  const url = new URL(path, 'http://demo');
  for (const [verb, pattern, handler] of routes) {
    if (verb !== method) continue;
    const match = url.pathname.match(pattern);
    if (!match) continue;
    try {
      const data = await handler({
        token, body, form, query: url.searchParams,
        id: match[1] ? Number(match[1]) : undefined, action: match[2]
      });
      if (method !== 'GET') persist();
      return {status: 200, data: structuredClone(data)};
    } catch (error) {
      if (error instanceof Fail) return {status: error.status, data: {detail: error.detail}};
      throw error;
    }
  }
  return {status: 404, data: {detail: 'Not Found'}};
}

// Сбросить демо к исходным тестовым данным.
function resetDemo() {
  localStorage.removeItem(STORE);
  state = null;
}

window.WampusDemo = {demoRequest, resetDemo};
})();
