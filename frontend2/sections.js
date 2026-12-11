const recordFields = {
  people: {role:'Должность', dept:'Подразделение'},
  docs: {title:'Название', category:'Категория', body:'Текст документа'},
  wiki: {title:'Название', category:'Категория', body:'Текст статьи'},
  posts: {title:'Заголовок', body:'Текст публикации'}
};

const kinds = {posts:'Пост', docs:'Документ', wiki:'База знаний', people:'Сотрудник', leave:'Отпуск'};
const backLinks = {posts:['posts','Новости'], docs:['docs','Документы'], wiki:['wiki','База знаний'], people:['people','Сотрудники'], leave:['leave','Отпуска']};
const uploads = {posts:'image/*', docs:''};

let reflectiveCards = [];

const leafIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z"/><path d="M5 19 13 11"/></svg>';

function postDate(iso, withYear = true) {
  const options = withYear ? {day: 'numeric', month: 'long', year: 'numeric'} : {day: 'numeric', month: 'long'};
  return new Date(iso + 'T12:00:00').toLocaleDateString('ru-RU', options).replace(' г.', '');
}

function excerpt(text, length = 150) {
  const plain = String(text ?? '').replace(/\s+/g, ' ').trim();
  return plain.length > length ? plain.slice(0, length).replace(/\s+\S*$/, '') + '…' : plain;
}

function postCover(p) {
  return isImage(p.file)
    ? `<img src="${esc(p.file.data)}" alt="" draggable="false">`
    : `<span class="news-cover-empty">${leafIcon}</span>`;
}

function newsCard(p) {
  return `<a class="news-card" href="#posts/${esc(p.id)}">
    <span class="news-card__cover">${postCover(p)}</span>
    <b class="news-card__title">${esc(p.title)}</b>
    <span class="news-card__text">${esc(excerpt(p.body))}</span>
    <time datetime="${esc(p.date)}">${esc(postDate(p.date))}</time>
  </a>`;
}

function newsList(rows, title) {
  return `<div class="news-list" role="complementary"><h2>${esc(title)}</h2>
    ${rows.map(p => `<a href="#posts/${esc(p.id)}"><time datetime="${esc(p.date)}">${esc(postDate(p.date, false))}</time><span>${esc(p.title)}</span></a>`).join('') || '<p>Других новостей пока нет.</p>'}
  </div>`;
}

function newsFeed() {
  const rows = db.posts;
  const body = rows.length
    ? `<div class="news-layout">
        <div class="news-grid">${rows.slice(0, 2).map(newsCard).join('')}</div>
        ${newsList(rows.slice(2, 7), 'Ещё новости')}
      </div>`
    : emptyState('Новостей пока нет', 'Расскажите коллегам о чём-нибудь первым.');
  return `<section class="news-feed">
    <header class="news-head"><h2>Свежие новости</h2>
      <div class="news-head__tools">${rows.length > 2 ? '<a class="link-button" href="#posts">Все новости</a>' : ''}${management('posts')}</div>
    </header>
    ${body}
  </section>`;
}

function newsPage() {
  const n = db.posts.length;
  return pageHead('Новости', `${n} ${plural(n, 'публикация', 'публикации', 'публикаций')}`, management('posts')) +
    (n ? `<div class="news-grid news-grid--page">${db.posts.map(newsCard).join('')}</div>` : emptyState('Новостей пока нет', 'Добавьте первую публикацию.'));
}

function postPage(p) {
  const others = db.posts.filter(x => x.id !== p.id).slice(0, 6);
  return crumbs('posts') + `<div class="detail-layout">
      <article class="card detail post-detail">
        <span class="kicker">Новости</span>
        <h1>${esc(p.title)}</h1>
        <div class="post-meta">
          <span class="avatar-chip">${esc(initialsOf(p.author || '?'))}</span>
          <div><b>${esc(p.author)}</b><small>${esc(postDate(p.date))}</small></div>
        </div>
        <div class="detail-toolbar">${star('posts', p.id)}${management('posts', p.id, p)}</div>
        ${attachment(p.file)}
        <p class="body-text detail-text">${esc(p.body)}</p>
      </article>
      ${newsList(others, 'Свежие новости')}
    </div>`;
}

function idNumber(id) {
  let hash = 0;
  for (const ch of String(id)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const digits = String(hash).padStart(10, '7') + String(hash * 7 % 99).padStart(2, '0');
  return digits.slice(0, 4) + ' ' + digits.slice(4, 8) + ' ' + digits.slice(8, 12);
}

function onLeaveNow(p) {
  const today = localDate(new Date());
  return db.leave.some(l => l.personId === p.id && l.status === 'approved' && l.start <= today && today <= l.end);
}

function reflectiveHost(p) {
  return `<div class="reflective-host" data-reflective="${esc(p.id)}"></div>`;
}

function mountReflective() {
  for (const card of reflectiveCards) card.destroy();
  reflectiveCards = [];
  for (const host of document.querySelectorAll('[data-reflective]')) {
    const p = person(host.dataset.reflective);
    if (!p) continue;
    if (a11yOn()) {
      host.innerHTML = `<div class="a11y-person">${photoOf(p, 'person-tile__photo')}<b>${esc(p.name)}</b>
        <small>${esc(p.job)} · ${esc(p.department)}</small><small>${onLeaveNow(p) ? 'В отпуске' : 'На работе'}</small></div>`;
      continue;
    }
    const away = onLeaveNow(p);
    reflectiveCards.push(window.ReflectiveCard(host, {
      name: p.name,
      role: `${p.job} · ${p.department}`,
      badge: p.role === 'CEO' ? 'Администратор' : 'Сотрудник',
      status: away ? 'В отпуске' : 'На работе',
      statusColor: away ? '#f2b84b' : '#4ade80',
      idValue: idNumber(p.id),
      photo: p.avatar || '',
      initials: initialsOf(p.name),
      theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
    }));
  }
}

function isImage(file) {
  return Boolean(file?.data && file.type?.startsWith('image/'));
}

function attachment(file) {
  if (!file?.data) return '';
  if (isImage(file)) return `<figure class="media-frame">
    <img class="media-frame__bg" src="${esc(file.data)}" alt="" aria-hidden="true">
    <img class="media-frame__img" src="${esc(file.data)}" alt="${esc(file.name)}">
  </figure>`;
  return `<a class="attachment-file" href="${esc(file.data)}" download="${esc(file.name)}">
    <span class="resource-icon">${navIcon('docs')}</span>
    <span class="resource-text"><b>${esc(file.name)}</b><small>${fileSize(file.size)} · скачать</small></span>
  </a>`;
}

// Права совпадают с backend: должности меняет только CEO, статьи вики правят все,
// остальное изменяет и удаляет автор или CEO.
function canEdit(type, row) {
  if (type === 'people') return user.admin;
  if (type === 'wiki') return true;
  return user.admin || row?.authorId === user.personId;
}

function canRemove(type, row) {
  return type !== 'people' && (user.admin || row?.authorId === user.personId);
}

function management(type, id = '', row = null) {
  if (!id) return type === 'people' ? '' : `<div class="actions"><a class="button-primary" href="#${type}/new">Добавить</a></div>`;
  const edit = canEdit(type, row) ? `<a class="button-ghost" href="#${type}/${encodeURIComponent(id)}/edit">${type === 'people' ? 'Сменить должность' : 'Изменить'}</a>` : '';
  const remove = canRemove(type, row) ? `<button type="button" class="button-danger" data-remove="${type}" data-id="${esc(id)}">Удалить</button>` : '';
  return edit || remove ? `<div class="actions">${edit}${remove}</div>` : '';
}

function plural(n, one, few, many) {
  const tail = n % 10, tens = n % 100;
  if (tail === 1 && tens !== 11) return one;
  if (tail >= 2 && tail <= 4 && (tens < 12 || tens > 14)) return few;
  return many;
}

function pageHead(title, text = '', actions = '') {
  return `<header class="page-head">
    <div><h1>${esc(title)}</h1>${text ? `<p>${esc(text)}</p>` : ''}</div>
    ${actions}
  </header>`;
}

function crumbs(type) {
  const [href, label] = backLinks[type];
  return `<a class="crumbs" href="#${href}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>${label}</a>`;
}

function emptyState(title, text) {
  return `<div class="empty-state"><b>${esc(title)}</b><p>${esc(text)}</p></div>`;
}

function initialsOf(name) {
  const words = String(name).trim().split(/\s+/);
  return words[0][0] + (words.length > 1 ? words[words.length > 2 ? 2 : 1][0] : '');
}

function photoOf(p, className) {
  return `<span class="${className}">${p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : esc(initialsOf(p.name))}</span>`;
}

function notices() {
  const items=[];
  for(let offset=0;offset<=7;offset++){
    const date=new Date();
    date.setDate(date.getDate()+offset);
    const iso=localDate(date);
    for(const p of db.people.filter(p=>p.birthday===iso.slice(5))) items.push({iso,kind:'birthday',text:'День рождения — '+p.name});
    for(const l of db.leave.filter(l=>l.start===iso && l.status==='approved')) items.push({iso,kind:'leave',text:'Начало отпуска — '+titleOf('leave',l)});
  }
  if(!items.length) return emptyState('Всё спокойно','На ближайшие семь дней событий нет.');
  return `<ul class="notice-list">${items.map(n=>`<li data-kind="${n.kind}">
    <time datetime="${n.iso}"><b>${Number(n.iso.slice(8))}</b>${new Date(n.iso+'T12:00:00').toLocaleDateString('ru-RU',{month:'short'})}</time>
    <span>${esc(n.text)}</span></li>`).join('')}</ul>`;
}

function peopleGrid() {
  const departments=[...new Set(db.people.map(p=>p.department))];
  return pageHead('Сотрудники',`${db.people.length} ${plural(db.people.length,'человек','человека','человек')} · ${departments.length} ${plural(departments.length,'подразделение','подразделения','подразделений')}`,management('people'))+
    `<div class="person-grid">${db.people.map(p=>`<a class="person-tile" href="#people/${esc(p.id)}">
      ${photoOf(p,'person-tile__photo')}
      <b>${esc(p.name)}</b>
      <small>${esc(p.job)}</small>
      <span class="person-tile__dept">${esc(p.department)}</span>
    </a>`).join('')}</div>`;
}

function leaveList(rows, empty) {
  return rows.length
    ? `<div class="resource-list">${rows.map(l=>`<a class="leave-row" href="#leave/${esc(l.id)}">
        <span class="status-dot" data-status="${l.status}"></span>
        <span class="resource-text"><b>${dateRu(l.start)} — ${dateRu(l.end)}</b><small>${LEAVE_STATUS[l.status]} · ${leaveDays(l)} ${plural(leaveDays(l),'день','дня','дней')}</small></span>
      </a>`).join('')}</div>`
    : `<p>${empty}</p>`;
}

function contactsCard(p) {
  const fact=(label,value,href)=>value?`<div><dt>${label}</dt><dd>${href?`<a href="${href}">${esc(value)}</a>`:esc(value)}</dd></div>`:'';
  return `<section class="card"><h2>Контакты</h2><dl class="sheet-facts">
    ${fact('Почта',p.email,'mailto:'+p.email)}
    ${fact('Телефон',p.phone,'tel:'+String(p.phone).replace(/[^\d+]/g,''))}
    ${fact('Подразделение',p.department)}
    ${fact('День рождения',p.birthday?p.birthday.split('-').reverse().join('.'):'')}
  </dl></section>`;
}

function personPage(p) {
  const rows=db.leave.filter(l=>l.personId===p.id).sort((a,b)=>a.start.localeCompare(b.start));
  return crumbs('people')+`<div class="person-layout">
      ${reflectiveHost(p)}
      <div class="person-layout__main">
        <header class="page-head"><div><span class="kicker">${esc(p.department)}</span><h1>${esc(p.name)}</h1><p>${esc(p.job)}</p></div>${management('people',p.id,p)}</header>
        ${contactsCard(p)}
        <section class="card"><h2>Отпуска<span class="count">${rows.length}</span></h2>${leaveList(rows,'Отпусков не запланировано.')}</section>
      </div>
    </div>`;
}

function profileView() {
  const me=person(user.personId);
  const myLeave=db.leave.filter(l=>l.personId===me.id).sort((a,b)=>a.start.localeCompare(b.start));
  const saved=favorites().length;
  return `<div class="person-layout">
      ${reflectiveHost(me)}
      <div class="person-layout__main">
        <header class="page-head"><div><span class="kicker">Мой кабинет</span><h1>${esc(me.name)}</h1><p>${esc(me.job)} · ${esc(me.department)}</p></div></header>
        ${user.admin?applicationsPanel():''}
        <div class="page-grid">
          <section class="card"><h2>Мои отпуска<span class="count">${myLeave.length}</span></h2>
            ${leaveList(myLeave,'Отпусков не запланировано.')}
            <a class="button-ghost" href="#leave/new">Запланировать отпуск</a>
          </section>
          <section class="card"><h2>Уведомления</h2>${notices()}</section>
        </div>
        <div class="page-grid">
          ${contactsCard(me)}
          <a class="card stat-card" href="#favorites">
            <span class="stat-card__value">${saved}</span>
            <span>${plural(saved,'материал','материала','материалов')} в избранном</span>
            <small>Открыть избранное →</small>
          </a>
        </div>
      </div>
    </div>`;
}

function related(type,row) {
  let rows=[];
  if(type==='docs') rows=db.docs.filter(d=>d.category===row.category && d.id!==row.id);
  if(type==='wiki') rows=db.wiki.filter(w=>w.category===row.category && w.id!==row.id);
  if(type==='posts') rows=db.posts.filter(p=>p.id!==row.id).slice(0,5);
  const title={docs:'Ещё в папке',wiki:'Ещё в категории',posts:'Другие посты'}[type];
  return `<div class="card detail-aside" role="complementary"><h2>${title}</h2>${rows.length?`<div class="resource-list">${rows.map(r=>entry(type,r)).join('')}</div>`:'<p>Больше ничего нет.</p>'}</div>`;
}

function detailPage(type,row) {
  if(!row) return crumbs(type)+emptyState('Не найдено','Возможно, запись удалили.');
  if(type==='people') return personPage(row);
  if(type==='posts') return postPage(row);
  const kicker=[kinds[type],subtitle(type,row)].filter(Boolean).join(' · ');
  const history=type==='wiki'&&row.history?.length
    ? `<details class="detail-history"><summary>История изменений · ${row.history.length}</summary>${row.history.map(v=>`<article><small>${esc(v.at)} · ${esc(v.author)}</small><h3>${esc(v.title)}</h3><p class="body-text">${esc(v.body)}</p></article>`).join('')}</details>` : '';
  return crumbs(type)+`<div class="detail-layout">
      <article class="card detail">
        <span class="kicker">${esc(kicker)}</span>
        <h1>${esc(titleOf(type,row))}</h1>
        <div class="detail-toolbar">${star(type,row.id)}${management(type,row.id,row)}</div>
        ${attachment(row.file)}
        <p class="body-text detail-text">${esc(row.body)}</p>
        ${history}
      </article>
      ${related(type,row)}
    </div>`;
}

function editPage(type,id) {
  const old=id?db[type]?.find(r=>r.id===id):null;
  if(!Object.hasOwn(recordFields,type) || (id && !old)) return crumbs(type)+emptyState('Не найдено','Возможно, запись удалили.');
  if(id ? !canEdit(type,old) : type==='people') return crumbs(type)+emptyState('Нет доступа','Изменять эту запись может только автор или администратор.');
  const choices=(name,list)=>`<select name="${name}">${list.map(o=>`<option value="${esc(o.value)}" ${old?.[name]===o.value?'selected':''}>${esc(o.label)}</option>`).join('')}</select>`;
  const inputs=Object.entries(recordFields[type]).map(([key,label])=>{
    const value=esc(old?.[key]);
    let field;
    if(key==='role') field=choices('role',db.positions);
    else if(key==='dept') field=choices('dept',db.departments);
    else if(key==='body') field=`<textarea required name="body">${value}</textarea>`;
    else if(key==='category') field=`<input required name="category" list="category-list" value="${value}"><datalist id="category-list">${[...new Set(db[type].map(r=>r.category))].map(c=>`<option value="${esc(c)}">`).join('')}</datalist>`;
    else field=`<input required name="${key}" type="${['start','end'].includes(key)?'date':key==='email'?'email':'text'}" value="${value}">`;
    return `<label class="${key==='body'?'wide':''}">${label}${field}</label>`;
  });
  if(Object.hasOwn(uploads,type)) inputs.push(`<div class="upload-field wide"><span>${type==='posts'?'Картинка к посту':'Файл документа'}</span>${fileUpload('file',uploads[type],old?.file)}</div>`);
  const back=old?`#${type}/${encodeURIComponent(old.id)}`:`#${backLinks[type][0]}`;
  const heading=type==='people'?old.name:old?'Редактирование':'Новая запись';
  return crumbs(type)+pageHead(heading,type==='people'?'Должность и подразделение':kinds[type])+
    `<form id="record-form" class="card edit-form" data-type="${type}" data-id="${esc(old?.id ?? '')}">
      <div class="edit-form__fields">${inputs.join('')}</div>
      <p role="alert"></p>
      <div class="form-actions"><a class="button-ghost" href="${back}">Отмена</a><button class="button-primary">Сохранить</button></div>
    </form>`;
}

function portalSection(path) {
  const {route,id,action}=path;
  if(id==='new' || action==='edit') {
    if(route==='leave' && id==='new') return leaveView('new');
    return editPage(route,id==='new'?'':id);
  }
  if(route==='leave') return leaveView(id);
  if(id) return detailPage(route,db[route]?.find(r=>r.id===id));
  if(route==='home') return dashboard();
  if(route==='people') return peopleGrid();
  if(route==='profile') return profileView();
  if(route==='posts') return newsPage();
  return sectionContent(route);
}

function results(query) {
  const groups={};
  for(const type of ['people','docs','wiki','leave','posts']){
    for(const r of db[type]){
      const text=[titleOf(type,r),subtitle(type,r),r.email,r.phone,r.body].join(' ').toLowerCase();
      if(text.includes(query)) (groups[type]??=[]).push(entry(type,r));
    }
  }
  const total=Object.values(groups).reduce((n,rows)=>n+rows.length,0);
  return pageHead('Результаты поиска',`«${query}» · ${total} ${plural(total,'совпадение','совпадения','совпадений')}`)+
    (total ? `<div class="page-grid">${Object.entries(groups).map(([type,rows])=>`<section class="card"><h2>${typeNames[type]}<span class="count">${rows.length}</span></h2><div class="resource-list">${rows.join('')}</div></section>`).join('')}</div>`
      : emptyState('Ничего не нашлось','Попробуйте другое слово или часть фамилии.'));
}

document.addEventListener('submit', async e => {
  if(e.target.id!=='record-form') return;
  e.preventDefault();
  const form=e.target;
  const type=form.dataset.type;
  const alert=form.querySelector('[role=alert]');
  const button=form.querySelector('button.button-primary');
  const v=Object.fromEntries([...new FormData(form)].filter(([,s])=>typeof s==='string').map(([k,s])=>[k,s.trim()]));
  if(Object.values(v).includes('')){ alert.textContent='Заполните все поля.'; return; }
  const input=form.querySelector('.file-upload__input');
  let file=null;
  try { file=await readUpload(input); }
  catch(error){ alert.textContent=error.message; return; }
  alert.textContent='';
  button.disabled=true;
  try {
    const id=await saveRecord(type,form.dataset.id,v,file,input?.files?.[0]);
    location.hash=type+'/'+encodeURIComponent(id);
  } catch(error) {
    alert.textContent=error.message;
    button.disabled=false;
  }
});

document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-remove]');
  if(!b || !user) return;
  const id=b.dataset.id;
  const type=b.dataset.remove;
  if(!confirm('Удалить выбранную запись?')) return;
  try { await removeRecord(type,id); }
  catch(error){ window.alert(error.message); return; }
  for(const k of Object.keys(db.favorites)) db.favorites[k]=db.favorites[k].filter(ref=>ref!==type+'/'+id);
  save();
  location.hash=backLinks[type][0];
});
