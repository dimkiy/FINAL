let selectedDay = new Date().toLocaleDateString('sv-SE');

function star(type, id) {
  const ref = type + '/' + id;
  return `<label class="star-choice"><input type="checkbox" data-star="${esc(ref)}" ${favorites().includes(ref) ? 'checked' : ''}><span><b>Избранное</b><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 2 3.1 6.4 7.1 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7.1-1Z"/></svg></span></label>`;
}

function entry(type, row) {
  return `<div class="resource-row"><button data-record="${type}/${esc(row.id)}">${esc(titleOf(type,row))}</button>${star(type,row.id)}</div>`;
}

function savedRows() {
  return favorites().map(ref => {
    const [type,id] = ref.split('/');
    const row = db[type]?.find(item => item.id === id);
    return row ? entry(type,row) : '';
  }).join('') || '<p>Отметьте звёздочкой нужный материал.</p>';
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
  const groups = [...new Set(db.docs.map(d=>d.category))];
  if(type==='docs') return `<section class="card"><h2>Документы</h2><div class="folders">${groups.map(g=>`<button class="folder-button" data-folder="${esc(g)}"><span class="folder-art" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>${esc(g)}</button>`).join('') || '<p>Каталог пуст.</p>'}</div></section>`;
  if(type==='leave') return `<section class="leave-widget" id="leave-widget">${vacationWidget()}</section>`;
  if(type==='wiki') return `<section class="card"><h2>База знаний</h2>${[...new Set(db.wiki.map(w=>w.category))].map(c=>`<details><summary>${esc(c)}</summary>${db.wiki.filter(w=>w.category===c).map(w=>entry('wiki',w)).join('')}</details>`).join('')}</section>`;
  if(type==='favorites') return `<section class="card"><h2>Избранное</h2><div id="saved-rows">${savedRows()}</div></section>`;
  if(type==='profile') return `<section class="card"><h2>Мой кабинет</h2><strong>${esc(person(user.personId).name)}</strong><p>${esc(person(user.personId).department)}</p><p>${esc(person(user.personId).email)}</p></section>`;

}

document.addEventListener('click', event => {
  if (!user) return;
  const target = event.target.closest('[data-folder],[data-record],[data-day]');
  if (!target) return;
  if (target.hasAttribute('data-folder')) {
    const group = target.dataset.folder;
    modal(group, db.docs.filter(d=>d.category===group).map(d=>entry('docs',d)).join(''));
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

