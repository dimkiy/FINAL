const MONTHS = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const LEAVE_STATUS = {
  approved: 'Отпуск согласован',
  pending: 'Ожидает согласования',
  rejected: 'Отклонён'
};

let leaveYear = new Date().getFullYear();
let leaveDept = '';

const leaveIcons = {
  people: '<path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19"/><circle cx="10" cy="7.5" r="3.5"/><path d="M20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.2a3.5 3.5 0 0 1 0 6.6"/>',
  palm: '<path d="M12 21V11"/><path d="M12 11c-1-3-4-4.5-7.5-4 1.5-2.5 5-3 7.5-1 2.5-2 6-1.5 7.5 1-3.5-.5-6.5 1-7.5 4Z"/><path d="M12 11c-2.5.5-4.5 2.5-5 5M12 11c2.5.5 4.5 2.5 5 5"/><path d="M8 21h8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17M8 14h2M14 14h2M8 17.5h2"/>'
};

function leaveIcon(key) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${leaveIcons[key]}</svg>`;
}

function shortName(name) {
  const words = String(name).trim().split(/\s+/);
  return words.length > 2 ? `${words[0]} ${words[2]}` : name;
}

function monthPoint(iso, year, end) {
  const [y, m, d] = iso.split('-').map(Number);
  if (y < year) return 0;
  if (y > year) return 12;
  const days = new Date(y, m, 0).getDate();
  return m - 1 + (end ? d : d - 1) / days;
}

function leaveDays(l) {
  return Math.round((new Date(l.end + 'T12:00:00') - new Date(l.start + 'T12:00:00')) / 86400000) + 1;
}

function shortDate(iso) {
  return iso.slice(8, 10) + '.' + iso.slice(5, 7);
}

function canManageLeave(l) {
  return user.admin || l.personId === user.personId;
}

function leaveStats(people) {
  const today = localDate(new Date());
  const ids = new Set(people.map(p => p.id));
  const rows = db.leave.filter(l => ids.has(l.personId));
  const away = rows.filter(l => l.status === 'approved' && l.start <= today && today <= l.end).length;
  const pending = rows.filter(l => l.status === 'pending').length;
  const next = rows.filter(l => l.status !== 'rejected' && l.start >= today).sort((a, b) => a.start.localeCompare(b.start))[0];
  const nextText = next
    ? new Date(next.start + 'T12:00:00').toLocaleDateString('ru-RU', {day: 'numeric', month: 'long'})
    : '—';
  const tile = (icon, label, value) => `<div class="leave-stat">${leaveIcon(icon)}<div><small>${label}</small><b>${value}</b></div></div>`;
  return `<div class="leave-stats">
    ${tile('people', 'Сотрудников', people.length)}
    ${tile('palm', 'В отпуске сейчас', away)}
    ${tile('clock', 'Ожидают согласования', pending)}
    ${tile('calendar', 'Ближайший отпуск', nextText)}
  </div>`;
}

function leaveForm() {
  const today = localDate(new Date());
  const who = user.admin
    ? `<label>Сотрудник<select name="personId">${db.people.map(p => `<option value="${esc(p.id)}" ${p.id === user.personId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>`
    : `<label>Сотрудник<input value="${esc(person(user.personId).name)}" disabled></label>`;
  return `<form id="leave-form" class="card leave-form">
    <h2>Новый отпуск</h2>
    <div class="leave-form__fields">
      ${who}
      <label>Начало<input type="date" name="start" min="${today}" required></label>
      <label>Окончание<input type="date" name="end" min="${today}" required></label>
    </div>
    <p role="alert"></p>
    <div class="form-actions">
      <a class="button-ghost" href="#leave">Отмена</a>
      <button class="button-primary">${user.admin ? 'Сохранить' : 'Отправить на согласование'}</button>
    </div>
  </form>`;
}

function leaveDetail(l) {
  const p = person(l.personId);
  const actions = [];
  if (user.admin && l.status === 'pending') {
    actions.push(`<button class="button-primary" data-leave-action="approve" data-id="${esc(l.id)}">Согласовать</button>`);
    actions.push(`<button class="button-ghost" data-leave-action="reject" data-id="${esc(l.id)}">Отклонить</button>`);
  }
  if (canManageLeave(l)) actions.push(`<button class="button-danger" data-leave-action="delete" data-id="${esc(l.id)}">Удалить</button>`);
  return `<section class="card leave-detail" data-status="${l.status}">
    <div class="leave-detail__who">
      <span class="avatar-chip">${esc(initialsOf(p?.name ?? '?'))}</span>
      <div><b>${esc(p?.name ?? 'Сотрудник')}</b><small>${esc(p?.department ?? '')}</small></div>
    </div>
    <dl class="leave-detail__facts">
      <div><dt>Период</dt><dd>${dateRu(l.start)} — ${dateRu(l.end)}</dd></div>
      <div><dt>Длительность</dt><dd>${leaveDays(l)} ${plural(leaveDays(l), 'день', 'дня', 'дней')}</dd></div>
      <div><dt>Статус</dt><dd><span class="status-dot" data-status="${l.status}"></span>${LEAVE_STATUS[l.status]}</dd></div>
    </dl>
    <div class="form-actions">${actions.join('')}<a class="button-ghost" href="#leave">Закрыть</a></div>
  </section>`;
}

function leaveView(selected = '') {
  const picked = db.leave.find(l => l.id === selected);
  if (picked) {
    const startYear = Number(picked.start.slice(0, 4));
    const endYear = Number(picked.end.slice(0, 4));
    if (leaveYear < startYear || leaveYear > endYear) leaveYear = startYear;
  }
  const departments = [...new Set(db.people.map(p => p.department))];
  const people = db.people.filter(p => !leaveDept || p.department === leaveDept);
  const years = new Set([new Date().getFullYear(), leaveYear]);
  for (const l of db.leave) years.add(Number(l.start.slice(0, 4)));
  const yearStart = `${leaveYear}-01-01`;
  const yearEnd = `${leaveYear}-12-31`;

  const rows = people.map(p => {
    const bars = db.leave
      .filter(l => l.personId === p.id && l.start <= yearEnd && l.end >= yearStart)
      .map(l => {
        const from = monthPoint(l.start, leaveYear, false);
        const to = monthPoint(l.end, leaveYear, true);
        return `<a class="gantt-bar" href="#leave/${esc(l.id)}" data-status="${l.status}" ${l.id === selected ? 'aria-current="true"' : ''}
          style="left:${(from / 12 * 100).toFixed(3)}%;width:${((to - from) / 12 * 100).toFixed(3)}%"
          title="${esc(p.name)}: ${dateRu(l.start)} — ${dateRu(l.end)}, ${LEAVE_STATUS[l.status]}">
          <span>${shortDate(l.start)} – ${shortDate(l.end)}</span></a>`;
      }).join('');
    return `<div class="gantt-row">
      <div class="gantt-person">
        <span class="avatar-chip">${esc(initialsOf(p.name))}</span>
        <div><b>${esc(shortName(p.name))}</b><small>${esc(p.department)}</small></div>
      </div>
      <div class="gantt-track">${bars}</div>
    </div>`;
  }).join('');

  return pageHead('График отпусков', 'Планирование отпусков сотрудников',
      `<a class="button-primary" href="#leave/new"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Запланировать отпуск</a>`) +
    (selected === 'new' ? leaveForm() : '') +
    leaveStats(people) +
    `<div class="gantt-tools">
      <select id="leave-year" aria-label="Год">${[...years].sort().map(y => `<option ${y === leaveYear ? 'selected' : ''}>${y}</option>`).join('')}</select>
      <div class="gantt-nav">
        <button type="button" class="icon-round" data-year-step="-1" aria-label="Предыдущий год"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button>
        <span>Январь — Декабрь ${leaveYear}</span>
        <button type="button" class="icon-round" data-year-step="1" aria-label="Следующий год"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>
      </div>
      <select id="leave-unit" aria-label="Подразделение"><option value="">Все подразделения</option>${departments.map(d => `<option ${leaveDept === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select>
    </div>
    <div class="gantt" role="table" aria-label="График отпусков на ${leaveYear} год">
      <div class="gantt-row gantt-row--head">
        <div class="gantt-person">Сотрудник / Отдел</div>
        <div class="gantt-months">${MONTHS.map(m => `<span>${m}</span>`).join('')}</div>
      </div>
      ${rows || '<p class="gantt-empty">В этом подразделении нет сотрудников.</p>'}
    </div>
    <footer class="gantt-legend">
      <span><i data-status="approved"></i>Отпуск согласован</span>
      <span><i data-status="pending"></i>Ожидает согласования</span>
      <span><i data-status="rejected"></i>Отклонён</span>
      <small>Нажмите на период, чтобы посмотреть подробности</small>
    </footer>` +
    (picked ? leaveDetail(picked) : '');
}

document.addEventListener('change', event => {
  if (!user) return;
  if (event.target.id === 'leave-year') {
    leaveYear = Number(event.target.value);
    render();
  }
  if (event.target.id === 'leave-unit') {
    leaveDept = event.target.value;
    render();
  }
});

document.addEventListener('click', async event => {
  if (!user) return;
  const step = event.target.closest('[data-year-step]');
  if (step) {
    leaveYear += Number(step.dataset.yearStep);
    render();
    return;
  }
  const button = event.target.closest('[data-leave-action]');
  if (!button) return;
  const l = db.leave.find(item => item.id === button.dataset.id);
  if (!l) return;
  const action = button.dataset.leaveAction;
  if (action === 'delete' && (!canManageLeave(l) || !confirm('Удалить этот отпуск?'))) return;
  if (action !== 'delete' && !user.admin) return;
  button.disabled = true;
  try {
    if (action === 'delete') {
      await removeRecord('leave', l.id);
      location.hash = 'leave';
      return;
    }
    await api(`/vacations/${l.id}/${action}`, {method: 'POST'});
    await refresh();
    render();
  } catch (error) {
    window.alert(error.message);
    button.disabled = false;
  }
});

document.addEventListener('submit', async event => {
  if (event.target.id !== 'leave-form') return;
  event.preventDefault();
  const form = event.target;
  const v = Object.fromEntries(new FormData(form));
  const alert = form.querySelector('[role=alert]');
  if (!v.start || !v.end || v.end < v.start) {
    alert.textContent = 'Дата окончания не может быть раньше начала.';
    return;
  }
  const personId = user.admin ? v.personId : user.personId;
  const overlap = db.leave.some(l => l.personId === personId && l.status !== 'rejected' && l.start <= v.end && v.start <= l.end);
  if (overlap) {
    alert.textContent = 'На эти даты у сотрудника уже есть отпуск.';
    return;
  }
  const button = form.querySelector('button.button-primary');
  button.disabled = true;
  try {
    const item = await api('/vacations', {method: 'POST', body: {start_date: v.start, end_date: v.end, user_id: Number(personId)}});
    await refresh();
    leaveYear = Number(v.start.slice(0, 4));
    location.hash = 'leave/' + item.id;
  } catch (error) {
    alert.textContent = error.message;
    button.disabled = false;
  }
});
