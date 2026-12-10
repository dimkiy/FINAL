const recordFields = {
  people: {name:'ФИО', department:'Подразделение', job:'Должность', email:'Почта', phone:'Телефон', birthday:'День рождения (ММ-ДД)'},
  leave: {personId:'Сотрудник', start:'Начало', end:'Окончание'},
  docs: {title:'Название', category:'Категория', body:'Текст документа'},
  wiki: {title:'Название', category:'Категория', body:'Текст статьи'},
  posts: {title:'Заголовок', body:'Текст публикации'}
};

function newsFeed() {
  return `<section class="news-feed"><h2>Посты компании</h2>${management('posts')}
    <div class="story-grid">${db.posts.map((p,i)=>`
      <article class="story-card" data-tone="${i%3}">
        <button class="story-open" data-record="posts/${esc(p.id)}">
          ${isImage(p.file)
            ? `<span class="story-art story-photo"><img src="${esc(p.file.data)}" alt=""></span>`
            : '<span class="story-art" aria-hidden="true"><i></i><i></i><i></i></span>'}
          <span class="story-copy"><small>${esc(dateRu(p.date))} · ${esc(p.author)}</small>
          <strong>${esc(p.title)}</strong><span>${esc(p.body)}</span></span>
        </button>${management('posts',p.id)}
      </article>`).join('') || '<p>Публикаций пока нет.</p>'}</div></section>`;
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

function listRows(type, rows) {
  return rows.map(r=>entry(type,r)).join('') || '<p>Записей нет.</p>';
}

function notices() {
  const messages=[];
  for(let offset=0;offset<=7;offset++){
    const date=new Date();
    date.setDate(date.getDate()+offset);
    const iso=localDate(date);
    for(const p of db.people.filter(p=>p.birthday===iso.slice(5))) messages.push(dateRu(iso)+' · День рождения — '+p.name);
    for(const l of db.leave.filter(l=>l.start===iso)) messages.push(dateRu(iso)+' · Начало отпуска — '+titleOf('leave',l));
  }
  return messages.map(m=>`<p>${esc(m)}</p>`).join('') || '<p>На ближайшие семь дней событий нет.</p>';
}

function portalSection(type) {
  if(type==='home') return dashboard();
  if(type==='people') return '<h1>Сотрудники</h1>'+management(type)+listRows(type,db.people);
  return sectionContent(type)+ (recordFields[type]?management(type):'')+
    (type==='leave'?`<h2>График по сотрудникам</h2>${listRows(type,db.leave.filter(l=>!department || person(l.personId)?.department===department))}`:'')+
    (type==='profile'?`<h2>Уведомления</h2>${notices()}`:'');
}

function results(query) {
  const rows=[];
  for(const type of ['people','docs','wiki','leave','posts']){
    for(const r of db[type]){
      const text=[titleOf(type,r),subtitle(type,r),r.email,r.phone,r.body].join(' ').toLowerCase();
      if(text.includes(query)) rows.push(entry(type,r));
    }
  }
  return '<h1>Результаты поиска</h1>'+(rows.join('') || '<p>Совпадений нет.</p>');
}

function showEntry(type,row){
  let content=`<p>${esc(subtitle(type,row))}</p>${attachment(row.file)}<p class="body-text">${esc(row.body)}</p>`;
  if(type==='people') content+=`<p>${esc(row.phone)}</p><a href="mailto:${esc(row.email)}">${esc(row.email)}</a>`;
  if(type==='wiki' && row.history?.length) content+=`<details><summary>История изменений</summary>${row.history.map(v=>`<article><small>${esc(v.at)} · ${esc(v.author)}</small><h3>${esc(v.title)}</h3><p>${esc(v.category)}</p><p class="body-text">${esc(v.body)}</p></article>`).join('')}</details>`;
  modal(titleOf(type,row),content+star(type,row.id)+management(type,row.id));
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
