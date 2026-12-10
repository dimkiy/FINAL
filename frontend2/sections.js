const recordFields = {
  people: {name:'ФИО', department:'Подразделение', job:'Должность', email:'Почта', phone:'Телефон', birthday:'День рождения (ММ-ДД)'},
  leave: {personId:'Сотрудник', start:'Начало', end:'Окончание'},
  docs: {title:'Название', category:'Категория', body:'Текст документа'},
  wiki: {title:'Название', category:'Категория', body:'Текст статьи'},
  posts: {title:'Заголовок', body:'Текст публикации'}
};

let postCarousel = null;

function postSlide(p, i) {
  const art = isImage(p.file)
    ? `<img src="${esc(p.file.data)}" alt="" draggable="false">`
    : '<span class="story-art" aria-hidden="true"><i></i><i></i><i></i></span>';
  return `<article class="post-slide" data-tone="${i % 3}">
    <div class="post-slide__art">${art}</div>
    <div class="post-slide__copy">
      <small>${esc(dateRu(p.date))} · ${esc(p.author)}</small>
      <strong>${esc(p.title)}</strong>
      <p>${esc(p.body)}</p>
      <button type="button" class="post-slide__open" data-record="posts/${esc(p.id)}">Читать полностью</button>
    </div>
  </article>`;
}

function newsFeed() {
  return `<section class="news-feed">
    <header class="news-head"><h2>Посты компании</h2>${management('posts')}</header>
    ${db.posts.length ? '<div id="post-carousel"></div>' : '<p>Публикаций пока нет.</p>'}
  </section>`;
}

function mountPosts() {
  postCarousel?.destroy();
  postCarousel = null;
  const host = $('#post-carousel');
  if (!host) return;
  const narrow = host.clientWidth < 640;
  postCarousel = window.Carousel(host, db.posts.map(postSlide), {
    baseWidth: 980, aspectRatio: narrow ? 0.78 : 2.2, gap: 18, radius: 16, effect: 'tilt',
    indicator: 'bars', arrows: true, autoplay: true, autoplayDelay: 6000, pauseOnHover: true,
    loop: true, label: 'Посты компании'
  });
}
const uploads = {posts:'image/*', docs:''};

function isImage(file) {
  return Boolean(file?.data && file.type?.startsWith('image/'));
}

function attachment(file) {
  if (!file?.data) return '';
  if (isImage(file)) return `<img class="attachment-image" src="${esc(file.data)}" alt="${esc(file.name)}">`;
  return `<a class="attachment-link" href="${esc(file.data)}" download="${esc(file.name)}">Скачать «${esc(file.name)}» · ${fileSize(file.size)}</a>`;
}

function management(type,id='') {
  if (!user.admin) return '';
  return `<div class="actions"><button data-edit="${type}" data-id="${esc(id)}">${id?'Изменить':'Добавить'}</button>
    ${id?`<button data-remove="${type}" data-id="${esc(id)}">Удалить</button>`:''}</div>`;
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

function emptyState(title, text) {
  return `<div class="empty-state"><b>${esc(title)}</b><p>${esc(text)}</p></div>`;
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
    for(const l of db.leave.filter(l=>l.start===iso)) items.push({iso,kind:'leave',text:'Начало отпуска — '+titleOf('leave',l)});
  }
  if(!items.length) return emptyState('Всё спокойно','На ближайшие семь дней событий нет.');
  return `<ul class="notice-list">${items.map(n=>`<li data-kind="${n.kind}">
    <time datetime="${n.iso}"><b>${Number(n.iso.slice(8))}</b>${new Date(n.iso+'T12:00:00').toLocaleDateString('ru-RU',{month:'short'})}</time>
    <span>${esc(n.text)}</span></li>`).join('')}</ul>`;
}

function peopleGrid() {
  const departments=[...new Set(db.people.map(p=>p.department))];
  return pageHead('Сотрудники',`${db.people.length} ${plural(db.people.length,'человек','человека','человек')} · ${departments.length} ${plural(departments.length,'подразделение','подразделения','подразделений')}`,management('people'))+
    `<div class="person-grid">${db.people.map(p=>`<button class="person-tile" data-record="people/${esc(p.id)}">
      ${photoOf(p,'person-tile__photo')}
      <b>${esc(p.name)}</b>
      <small>${esc(p.job)}</small>
      <span class="person-tile__dept">${esc(p.department)}</span>
    </button>`).join('')}</div>`;
}

function leaveView() {
  const rows=db.leave.filter(l=>!department || person(l.personId)?.department===department)
    .sort((a,b)=>a.start.localeCompare(b.start));
  return pageHead('Отпуска','Кто и когда отсутствует',management('leave'))+
    `<div class="page-grid page-grid--leave">
      <section class="leave-widget" id="leave-widget">${vacationWidget()}</section>
      <section class="card"><h2>График по сотрудникам<span class="count">${rows.length}</span></h2>
        <div class="resource-list">${rows.map(l=>entry('leave',l)).join('') || '<p>Отпусков нет.</p>'}</div>
      </section>
    </div>`;
}

function profileView() {
  const me=person(user.personId);
  const myLeave=db.leave.filter(l=>l.personId===me.id).sort((a,b)=>a.start.localeCompare(b.start));
  const saved=favorites().length;
  const fact=(label,value)=>value?`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`:'';
  return `<section class="profile-hero">
      ${photoOf(me,'profile-hero__photo')}
      <div class="profile-hero__text">
        <span class="sheet-kicker">${user.admin?'Администратор':'Сотрудник'}</span>
        <h1>${esc(me.name)}</h1>
        <p>${esc(me.job)} · ${esc(me.department)}</p>
      </div>
      <dl class="sheet-facts">
        ${fact('Почта',me.email)}${fact('Телефон',me.phone)}${fact('День рождения',me.birthday?me.birthday.split('-').reverse().join('.'):'')}
      </dl>
    </section>
    <div class="page-grid">
      ${user.admin?applicationsPanel():''}
      <section class="card"><h2>Мои отпуска<span class="count">${myLeave.length}</span></h2>
        <div class="resource-list">${myLeave.map(l=>entry('leave',l)).join('') || '<p>Отпусков не запланировано.</p>'}</div>
      </section>
      <section class="card"><h2>Уведомления</h2>${notices()}</section>
      <a class="card stat-card" href="#favorites">
        <span class="stat-card__value">${saved}</span>
        <span>${plural(saved,'материал','материала','материалов')} в избранном</span>
        <small>Открыть избранное →</small>
      </a>
    </div>`;
}

function portalSection(type) {
  if(type==='home') return dashboard();
  if(type==='people') return peopleGrid();
  if(type==='leave') return leaveView();
  if(type==='profile') return profileView();
  return sectionContent(type);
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

const kinds = {posts:'Пост', docs:'Документ', wiki:'База знаний', people:'Сотрудник', leave:'Отпуск'};

function initialsOf(name) {
  const words = String(name).trim().split(/\s+/);
  return words[0][0] + (words.length > 1 ? words[1][0] : '');
}

function personSheet(p) {
  const photo = p.avatar
    ? `<img src="${esc(p.avatar)}" alt="">`
    : `<span>${esc(initialsOf(p.name))}</span>`;
  const contact = (label, value, href) => value
    ? `<div><dt>${label}</dt><dd>${href ? `<a href="${href}">${esc(value)}</a>` : esc(value)}</dd></div>` : '';
  return `<div class="sheet-person">
      <div class="sheet-person__photo">${photo}</div>
      <div><strong>${esc(p.job)}</strong><small>${esc(p.department)}</small></div>
    </div>
    <dl class="sheet-facts">
      ${contact('Почта', p.email, 'mailto:' + p.email)}
      ${contact('Телефон', p.phone, 'tel:' + String(p.phone).replace(/[^\d+]/g, ''))}
      ${p.birthday ? contact('День рождения', p.birthday.split('-').reverse().join('.')) : ''}
    </dl>`;
}

function showEntry(type,row){
  let content='';
  if(type==='people') content=personSheet(row);
  else if(type==='leave') content=`<dl class="sheet-facts"><div><dt>Период</dt><dd>${esc(subtitle(type,row))}</dd></div><div><dt>Подразделение</dt><dd>${esc(person(row.personId)?.department)}</dd></div></dl>`;
  else content=`${attachment(row.file)}<p class="body-text sheet-text">${esc(row.body)}</p>`;
  if(type==='wiki' && row.history?.length) content+=`<details class="sheet-history"><summary>История изменений · ${row.history.length}</summary>${row.history.map(v=>`<article><small>${esc(v.at)} · ${esc(v.author)}</small><h3>${esc(v.title)}</h3><p class="body-text">${esc(v.body)}</p></article>`).join('')}</details>`;
  const kicker=type==='people'||type==='leave' ? kinds[type] : [kinds[type],subtitle(type,row)].filter(Boolean).join(' · ');
  modal(titleOf(type,row),`${content}<footer class="sheet-actions">${star(type,row.id)}${management(type,row.id)}</footer>`,kicker);
}

function editEntry(type,id){
  if(!user?.admin || !Object.hasOwn(recordFields,type)) return;
  const old=db[type].find(r=>r.id===id);
  const inputs=Object.entries(recordFields[type]).map(([key,label])=>{
    const value=esc(old?.[key]);
    let field;
    if(key==='personId') field=`<select name="personId">${db.people.map(p=>`<option value="${esc(p.id)}" ${old?.personId===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>`;
    else if(key==='body') field=`<textarea required name="body">${value}</textarea>`;
    else field=`<input required name="${key}" type="${['start','end'].includes(key)?'date':key==='email'?'email':'text'}" value="${value}">`;
    return `<label>${label}${field}</label>`;
  });
  if(Object.hasOwn(uploads,type)) inputs.push(`<div class="upload-field"><span>${type==='posts'?'Картинка к посту':'Файл документа'}</span>${fileUpload('file',uploads[type],old?.file)}</div>`);
  modal(old?'Редактирование':'Новая запись',`<form id="record-form">${inputs.join('')}<p role="alert"></p><button>Сохранить</button></form>`);
  $('#record-form').onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget;
    const alert=form.querySelector('[role=alert]');
    const v=Object.fromEntries([...new FormData(form)].filter(([,s])=>typeof s==='string').map(([k,s])=>[k,s.trim()]));
    let file=null;
    try { file=await readUpload(form.querySelector('.file-upload__input')); }
    catch(error){ alert.textContent=error.message; return; }
    const birthday=new Date('2000-'+v.birthday+'T12:00:00Z');
    if(Object.values(v).includes('') || (type==='leave' && v.end<v.start) ||
       (type==='people' && (!Number.isFinite(+birthday)||birthday.toISOString().slice(5,10)!==v.birthday))){
      alert.textContent='Проверьте поля и даты.';return;
    }
    if(file) v.file=file;
    if(old){
      if(type==='wiki'){
        old.history??=[];
        old.history.unshift({title:old.title,body:old.body,category:old.category,at:new Date().toLocaleString('ru'),author:person(user.personId).name});
      }
      Object.assign(old,v);
    }else{
      if(type==='posts') Object.assign(v,{date:localDate(new Date()),author:person(user.personId).name});
      db[type].unshift({id:crypto.randomUUID(),...v});
    }
    try { save(); }
    catch { alert.textContent='Не хватает места в браузере. Выберите файл поменьше.'; return; }
    $('#dialog').close(); render();
  };
}

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-edit],[data-remove]');
  if(!b || !user?.admin) return;
  const id=b.dataset.id;
  if(b.dataset.edit) return editEntry(b.dataset.edit,id);
  const type=b.dataset.remove;
  if(type==='people' && (accounts.some(a=>a.personId===id)||db.leave.some(l=>l.personId===id))){
    modal('Удаление недоступно','<p>Сотрудник связан с аккаунтом или отпуском.</p>');return;
  }
  if(!confirm('Удалить выбранную запись?')) return;
  db[type]=db[type].filter(r=>r.id!==id);
  for(const k of Object.keys(db.favorites)) db.favorites[k]=db.favorites[k].filter(ref=>ref!==type+'/'+id);
  save();$('#dialog').close();render();
});
