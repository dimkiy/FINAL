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

function personChip(p) {
  if (p?.avatar) return `<span class="avatar-chip"><img src="${esc(p.avatar)}" alt=""></span>`;
  return `<span class="avatar-chip">${esc(initialsOf(p?.name ?? '?'))}</span>`;
}

// Сколько дней отпуска попадает в выбранный год.
function daysInYear(l, year) {
  const from = l.start > `${year}-01-01` ? l.start : `${year}-01-01`;
  const to = l.end < `${year}-12-31` ? l.end : `${year}-12-31`;
  return from > to ? 0 : leaveDays({start: from, end: to});
}

function leaveDetail(l) {
  const p = person(l.personId);
  const actions = [];
  if (user.admin && l.status === 'pending') {
    actions.push(`<button class="button-primary" data-leave-action="approve" data-id="${esc(l.id)}">Согласовать</button>`);
    actions.push(`<button class="button-ghost" data-leave-action="reject" data-id="${esc(l.id)}">Отклонить</button>`);
  }
  if (canManageLeave(l)) actions.push(`<button class="button-danger" data-leave-action="delete" data-id="${esc(l.id)}">Удалить</button>`);
  return `<section class="card leave-detail" data-status="${l.status}" data-scroll-focus>
    <div class="leave-detail__who">
      ${personChip(p)}
      <div><b>${esc(p?.name ?? 'Сотрудник')}</b><small>${esc(p?.job ?? '')} · ${esc(p?.department ?? '')}</small></div>
      <span class="status-pill" data-status="${l.status}">${LEAVE_STATUS[l.status]}</span>
    </div>
    <dl class="leave-detail__facts">
      <div><dt>Начало</dt><dd>${esc(postDate(l.start))}</dd></div>
      <div><dt>Окончание</dt><dd>${esc(postDate(l.end))}</dd></div>
      <div><dt>Длительность</dt><dd>${leaveDays(l)} ${plural(leaveDays(l), 'день', 'дня', 'дней')}</dd></div>
    </dl>
    <div class="form-actions">${actions.join('')}<a class="button-ghost" href="#leave">Закрыть</a></div>
  </section>`;
}

function upcomingLeave(people) {
  const today = localDate(new Date());
  const ids = new Set(people.map(p => p.id));
  const rows = db.leave
    .filter(l => ids.has(l.personId) && l.status !== 'rejected' && l.end >= today)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 6);
  if (!rows.length) return '';
  return `<section class="card upcoming"><h2>Ближайшие отпуска</h2><div class="upcoming-grid">
    ${rows.map(l => {
      const p = person(l.personId);
      const start = new Date(l.start + 'T12:00:00');
      const now = l.start <= today;
      return `<a class="upcoming-item" href="#leave/${esc(l.id)}" data-status="${l.status}">
        <span class="upcoming-date"><b>${start.getDate()}</b><small>${start.toLocaleDateString('ru-RU', {month: 'short'}).replace('.', '')}</small></span>
        <span class="upcoming-text">
          <b>${esc(shortName(p?.name ?? 'Сотрудник'))}</b>
          <small>${shortDate(l.start)} — ${shortDate(l.end)} · ${leaveDays(l)} ${plural(leaveDays(l), 'день', 'дня', 'дней')}</small>
          <small class="upcoming-status"><i class="status-dot"></i>${now ? 'Сейчас в отпуске' : LEAVE_STATUS[l.status]}</small>
        </span>
      </a>`;
    }).join('')}
  </div></section>`;
}

let leaveFocus = '';

function leaveView(selected = '') {
  const picked = db.leave.find(l => l.id === selected);
  // Год подстраиваем под выбранный отпуск только один раз — когда его открыли.
  // Иначе переключатель года «отскакивал» обратно при каждой перерисовке.
  if (picked && picked.id !== leaveFocus) {
    const startYear = Number(picked.start.slice(0, 4));
    const endYear = Number(picked.end.slice(0, 4));
    if (leaveYear < startYear || leaveYear > endYear) leaveYear = startYear;
  }
  leaveFocus = picked?.id ?? '';

  const thisYear = new Date().getFullYear();
  const today = localDate(new Date());
  const departments = [...new Set(db.people.map(p => p.department))].sort();
  const people = db.people.filter(p => !leaveDept || p.department === leaveDept);
  const yearStart = `${leaveYear}-01-01`;
  const yearEnd = `${leaveYear}-12-31`;
  const todayLeft = leaveYear === thisYear ? (monthPoint(today, leaveYear, false) / 12 * 100).toFixed(3) : null;
  const todayLine = todayLeft === null ? '' : `<i class="gantt-today-line" style="left:${todayLeft}%"></i>`;

  const rows = people.map(p => {
    const own = db.leave.filter(l => l.personId === p.id && l.start <= yearEnd && l.end >= yearStart);
    const total = own.filter(l => l.status === 'approved').reduce((n, l) => n + daysInYear(l, leaveYear), 0);
    const spans = own.map(l => ({l, from: monthPoint(l.start, leaveYear, false), to: monthPoint(l.end, leaveYear, true)}))
      .sort((a, b) => a.from - b.from);
    const bars = spans.map(({l, from, to}, i) => {
      const cut = (l.start < yearStart ? ' is-cut-start' : '') + (l.end > yearEnd ? ' is-cut-end' : '');
      const days = leaveDays(l);
      const left = from / 12 * 100;
      const width = (to - from) / 12 * 100;
      // Короткий отпуск не вмещает даты — подпись ставим рядом с полосой, если есть место.
      let label = '';
      if (width < 10) {
        const text = `${shortDate(l.start)} – ${shortDate(l.end)}`;
        const next = spans[i + 1]?.from ?? 13;
        const prev = spans[i - 1]?.to ?? -1;
        if (to < 10.4 && next - to > 1.6) label = `<span class="gantt-label" style="left:calc(${(to / 12 * 100).toFixed(3)}% + 8px)">${text}</span>`;
        else if (from > 1.6 && from - prev > 1.6) label = `<span class="gantt-label" style="right:calc(${(100 - left).toFixed(3)}% + 8px)">${text}</span>`;
      }
      return `<a class="gantt-bar${cut}" href="#leave/${esc(l.id)}" data-status="${l.status}" ${l.id === selected ? 'aria-current="true"' : ''}
        style="left:${left.toFixed(3)}%;width:${width.toFixed(3)}%"
        title="${esc(p.name)}: ${dateRu(l.start)} — ${dateRu(l.end)} (${days} ${plural(days, 'день', 'дня', 'дней')}), ${LEAVE_STATUS[l.status]}">
        <span class="gantt-bar__dates">${shortDate(l.start)} – ${shortDate(l.end)}</span>
        <span class="gantt-bar__days">${days} дн.</span></a>${label}`;
    }).join('');
    return `<div class="gantt-row">
      <a class="gantt-person" href="#people/${esc(p.id)}">
        ${personChip(p)}
        <div><b>${esc(shortName(p.name))}</b><small>${esc(p.department)}</small></div>
        ${total ? `<span class="gantt-total" title="Согласовано дней отпуска в ${leaveYear} году">${total}<small>дн.</small></span>` : ''}
      </a>
      <div class="gantt-track">${todayLine}${bars}</div>
    </div>`;
  }).join('');

  const months = MONTHS.map((m, i) => {
    const current = leaveYear === thisYear && i === new Date().getMonth();
    return `<span ${current ? 'aria-current="date"' : ''}>${m}</span>`;
  }).join('');

  return pageHead('График отпусков', 'Планирование отпусков сотрудников',
      `<a class="button-primary" href="#leave/new"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Запланировать отпуск</a>`) +
    (selected === 'new' ? leaveForm() : '') +
    leaveStats(people) +
    `<section class="gantt-card">
      <header class="gantt-card__head">
        <div class="year-switch" role="group" aria-label="Год">
          <button type="button" data-year-step="-1" aria-label="Предыдущий год"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button>
          <b aria-live="polite">${leaveYear}</b>
          <button type="button" data-year-step="1" aria-label="Следующий год"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>
        </div>
        ${leaveYear !== thisYear ? `<button type="button" class="link-button" data-year-today>Вернуться в ${thisYear}</button>` : ''}
        <select id="leave-unit" aria-label="Подразделение"><option value="">Все подразделения</option>${departments.map(d => `<option ${leaveDept === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select>
      </header>
      <div class="gantt" role="table" aria-label="График отпусков на ${leaveYear} год">
        <div class="gantt-row gantt-row--head">
          <div class="gantt-person">Сотрудник</div>
          <div class="gantt-months">${months}${todayLeft === null ? '' : `<i class="gantt-today" style="left:${todayLeft}%">Сегодня</i>`}</div>
        </div>
        ${rows || '<p class="gantt-empty">В этом подразделении нет сотрудников.</p>'}
      </div>
      <footer class="gantt-legend">
        <span><i data-status="approved"></i>Согласован</span>
        <span><i data-status="pending"></i>Ожидает согласования</span>
        <span><i data-status="rejected"></i>Отклонён</span>
        ${todayLeft === null ? '' : '<span><i class="is-today"></i>Сегодня</span>'}
        <small>Нажмите на период, чтобы открыть подробности</small>
      </footer>
    </section>` +
    (picked ? leaveDetail(picked) : '') +
    upcomingLeave(people);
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
  const step = event.target.closest('[data-year-step], [data-year-today]');
  if (step) {
    leaveYear = step.dataset.yearStep ? leaveYear + Number(step.dataset.yearStep) : new Date().getFullYear();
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

// На узком экране график прокручивается: показываем сразу текущий месяц.
function scrollGanttToToday() {
  const gantt = document.querySelector('.gantt');
  const today = gantt?.querySelector('.gantt-today');
  if (!today || gantt.scrollWidth <= gantt.clientWidth) return;
  const shift = today.getBoundingClientRect().left - gantt.getBoundingClientRect().left;
  gantt.scrollLeft += shift - gantt.clientWidth * 0.6;
}

// Подписи на полосах: даты, если влезают, иначе только число дней.
// Один замер ширины дорожки вместо container queries на каждой полосе — так дешевле для браузера.
function fitGanttBars() {
  const track = document.querySelector('.gantt-track');
  if (!track) return;
  const width = track.clientWidth;
  for (const bar of document.querySelectorAll('.gantt-bar')) {
    const px = parseFloat(bar.style.width) / 100 * width;
    bar.classList.toggle('is-compact', px < 130);
    bar.classList.toggle('is-tiny', px < 34);
  }
}

let ganttResize = 0;
addEventListener('resize', () => {
  cancelAnimationFrame(ganttResize);
  ganttResize = requestAnimationFrame(fitGanttBars);
});
