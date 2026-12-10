let selectedDay = new Date().toLocaleDateString('sv-SE');

function star(type, id) {
  const ref = type + '/' + id;
  return `<label class="star-choice"><input type="checkbox" data-star="${esc(ref)}" ${favorites().includes(ref) ? 'checked' : ''}><span><b>Избранное</b><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 2 3.1 6.4 7.1 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7.1-1Z"/></svg></span></label>`;
}

const rowIcons = {people:'people', leave:'leave', docs:'docs', wiki:'wiki', posts:'home'};

function entry(type, row) {
  return `<div class="resource-row">
    <button class="resource-open" data-record="${type}/${esc(row.id)}">
      <span class="resource-icon">${navIcon(rowIcons[type])}</span>
      <span class="resource-text"><b>${esc(titleOf(type,row))}</b><small>${esc(subtitle(type,row) ?? '')}</small></span>
    </button>
    ${star(type,row.id)}
  </div>`;
}

const typeNames = {docs:'Документы', wiki:'База знаний', posts:'Посты', people:'Сотрудники', leave:'Отпуска'};

function savedRows() {
  const groups = {};
  for (const ref of favorites()) {
    const [type,id] = ref.split('/');
    const row = db[type]?.find(item => item.id === id);
    if (row) (groups[type] ??= []).push(entry(type,row));
  }
  const cards = Object.entries(groups).map(([type,rows]) =>
    `<section class="card"><h2>${typeNames[type] ?? type}<span class="count">${rows.length}</span></h2><div class="resource-list">${rows.join('')}</div></section>`);
  return cards.length
    ? `<div class="page-grid">${cards.join('')}</div>`
    : emptyState('Здесь пока пусто', 'Нажмите «Избранное» в карточке документа, статьи или поста, и он появится здесь.');
}

function vacationWidget() {
  const active = new Date(selectedDay + 'T12:00:00');
  const monday = new Date(active);
  monday.setDate(active.getDate() - (active.getDay()+6)%7);
  const days = [];
  for (let i=0; i<7; i++) {
    const date = new Date(monday);
    date.setDate(monday.getDate()+i);
    const iso = localDate(date);
    days.push(`<button data-day="${iso}" aria-pressed="${iso===selectedDay}"><b>${date.getDate()}</b><small>${date.toLocaleDateString('ru',{weekday:'short'})}</small></button>`);
  }
  const departments = [...new Set(db.people.map(p => p.department))];
  const away = db.leave.filter(l => l.start <= selectedDay && selectedDay <= l.end &&
    (!department || person(l.personId)?.department === department));
  return `<header><h2>График отпусков</h2><input aria-label="Выбрать дату" type="date" id="leave-date" value="${selectedDay}"></header>
    <select aria-label="Подразделение" id="leave-unit"><option value="">Все подразделения</option>${departments.map(d => `<option ${department===d?'selected':''}>${esc(d)}</option>`).join('')}</select>
    <div class="week-strip">${days.join('')}</div><div class="week-track" aria-hidden="true">${days.map((_,i)=>`<i class="${i===(active.getDay()+6)%7?'current':''}"></i>`).join('')}</div>
    ${away.map(l=>`<p><strong>${esc(titleOf('leave',l))}</strong> · ${dateRu(l.start)} — ${dateRu(l.end)}</p>`).join('') || '<p>На выбранный день отпусков нет.</p>'}`;
}

function sectionContent(type) {
  if(type==='docs') {
    const groups = [...new Set(db.docs.map(d=>d.category))];
    return pageHead('Документы', `${db.docs.length} ${plural(db.docs.length,'документ','документа','документов')} в ${groups.length} ${plural(groups.length,'папке','папках','папках')}`, management('docs'))+
      `<section class="card"><h2>Папки</h2><div class="folders">${groups.map(g=>`<button class="folder-button" data-folder="${esc(g)}"><span class="folder-art" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>${esc(g)}<small>${db.docs.filter(d=>d.category===g).length}</small></button>`).join('') || '<p>Каталог пуст.</p>'}</div></section>`+
      `<section class="card"><h2>Все документы</h2><div class="resource-list">${db.docs.map(d=>entry('docs',d)).join('') || '<p>Документов нет.</p>'}</div></section>`;
  }
  if(type==='wiki') {
    const groups = [...new Set(db.wiki.map(w=>w.category))];
    return pageHead('База знаний', 'Инструкции и ответы на частые вопросы', management('wiki'))+
      `<div class="page-grid">${groups.map(c=>`<section class="card"><h2>${esc(c)}<span class="count">${db.wiki.filter(w=>w.category===c).length}</span></h2><div class="resource-list">${db.wiki.filter(w=>w.category===c).map(w=>entry('wiki',w)).join('')}</div></section>`).join('') || emptyState('Статей пока нет', 'Добавьте первую статью.')}</div>`;
  }
  if(type==='favorites') return pageHead('Избранное', 'Материалы, которые вы отметили звёздочкой')+`<div id="saved-rows">${savedRows()}</div>`;
}

document.addEventListener('click', event => {
  if (!user) return;
  const target = event.target.closest('[data-folder],[data-record],[data-day]');
  if (!target) return;
  if (target.hasAttribute('data-folder')) {
    const group = target.dataset.folder;
    modal(group, `<div class="resource-list">${db.docs.filter(d=>d.category===group).map(d=>entry('docs',d)).join('')}</div>`, 'Папка');
  } else if (target.dataset.record) {
    const [type,id] = target.dataset.record.split('/');
    const row = db[type].find(item=>item.id===id);
    showEntry(type,row);
  } else {
    selectedDay = target.dataset.day;
    $('#leave-widget').innerHTML = vacationWidget();
    $('#leave-widget [aria-pressed="true"]').focus();
  }
});

document.addEventListener('change', event => {
  if (!user) return;
  const field = event.target;
  if (field.id==='leave-date' || field.id==='leave-unit') {
    if (field.id==='leave-date') selectedDay=field.value || selectedDay;
    else department=field.value;
    if(field.id==='leave-unit') render();
    else $('#leave-widget').innerHTML=vacationWidget();
    $('#'+field.id).focus();
  }
  if (!field.dataset.star) return;
  const ref=field.dataset.star;
  const list=favorites().filter(item=>item!==ref);
  if (field.checked) list.push(ref);
  db.favorites[user.personId]=list;
  save();
  document.querySelectorAll('[data-star]').forEach(input=>{
    if(input.dataset.star===ref) input.checked=field.checked;
  });
  if ($('#saved-rows')) $('#saved-rows').innerHTML=savedRows();
});

