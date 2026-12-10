let docFolder = '';

function star(type, id) {
  const ref = type + '/' + id;
  return `<label class="star-choice"><input type="checkbox" data-star="${esc(ref)}" ${favorites().includes(ref) ? 'checked' : ''}><span><b>Избранное</b><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 2 3.1 6.4 7.1 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7.1-1Z"/></svg></span></label>`;
}

const rowIcons = {people:'people', leave:'leave', docs:'docs', wiki:'wiki', posts:'home'};

function entry(type, row) {
  return `<div class="resource-row">
    <a class="resource-open" href="#${type}/${encodeURIComponent(row.id)}">
      <span class="resource-icon">${navIcon(rowIcons[type])}</span>
      <span class="resource-text"><b>${esc(titleOf(type,row))}</b><small>${esc(subtitle(type,row) ?? '')}</small></span>
    </a>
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
    : emptyState('Здесь пока пусто', 'Нажмите на звёздочку у документа, статьи или поста, и он появится здесь.');
}

function sectionContent(type) {
  if(type==='docs') {
    const groups = [...new Set(db.docs.map(d=>d.category))];
    if (docFolder && !groups.includes(docFolder)) docFolder = '';
    const shown = db.docs.filter(d=>!docFolder || d.category===docFolder);
    return pageHead('Документы', `${db.docs.length} ${plural(db.docs.length,'документ','документа','документов')} в ${groups.length} ${plural(groups.length,'папке','папках','папках')}`, management('docs'))+
      `<section class="card"><h2>Папки</h2><div class="folders">${groups.map(g=>`<button type="button" class="folder-button" data-folder="${esc(g)}" aria-pressed="${g===docFolder}"><span class="folder-art" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>${esc(g)}<small>${db.docs.filter(d=>d.category===g).length}</small></button>`).join('') || '<p>Каталог пуст.</p>'}</div></section>`+
      `<section class="card"><h2>${docFolder ? `Папка «${esc(docFolder)}»` : 'Все документы'}<span class="count">${shown.length}</span>${docFolder ? '<button type="button" class="link-button" data-folder="">Показать все</button>' : ''}</h2>
        <div class="resource-list">${shown.map(d=>entry('docs',d)).join('') || '<p>Документов нет.</p>'}</div></section>`;
  }
  if(type==='wiki') {
    const groups = [...new Set(db.wiki.map(w=>w.category))];
    return pageHead('База знаний', 'Инструкции и ответы на частые вопросы', management('wiki'))+
      (groups.length ? `<div class="page-grid">${groups.map(c=>`<section class="card"><h2>${esc(c)}<span class="count">${db.wiki.filter(w=>w.category===c).length}</span></h2><div class="resource-list">${db.wiki.filter(w=>w.category===c).map(w=>entry('wiki',w)).join('')}</div></section>`).join('')}</div>` : emptyState('Статей пока нет', 'Добавьте первую статью.'));
  }
  if(type==='favorites') return pageHead('Избранное', 'Материалы, которые вы отметили звёздочкой')+`<div id="saved-rows">${savedRows()}</div>`;
}

document.addEventListener('click', event => {
  if (!user) return;
  const folder = event.target.closest('[data-folder]');
  if (!folder) return;
  const name = folder.dataset.folder;
  docFolder = docFolder === name ? '' : name;
  render();
});

document.addEventListener('change', event => {
  if (!user) return;
  const field = event.target;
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
