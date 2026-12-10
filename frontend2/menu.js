const MENU = [
  {value: 'home'},
  {label: 'Команда', children: ['people', 'leave']},
  {label: 'Материалы', children: ['docs', 'wiki']},
  {label: 'Личное', children: ['favorites', 'profile']}
];

const BM = {pad: 6, row: 38, indent: 40, trunk: 14, radius: 10, mark: 16};

const navIcons = {
  home: 'M3 11l9-8 9 8v10h-6v-7H9v7H3z',
  people: 'M15 20v-2a5 5 0 00-10 0v2 M14 8a4 4 0 11-8 0 4 4 0 018 0 M17 5a3 3 0 010 6 M18 15q3 0 3 5',
  leave: 'M3 6h18v15H3z M7 3v6 M17 3v6 M3 11h18',
  docs: 'M3 6h7l2 3h9v11H3z',
  wiki: 'M12 6q-4-4-10-2v15q6-2 10 2 4-4 10-2V4q-6-2-10 2v15',
  favorites: 'M12 3l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3L2.8 9.7l6.4-.9z',
  profile: 'M16 8a4 4 0 11-8 0 4 4 0 018 0 M4 21a8 8 0 0116 0'
};

function navIcon(key) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${navIcons[key]}"/></svg>`;
}

function buildMenu() {
  const r = Math.min(BM.radius, BM.row / 2 - 2);
  const endX = BM.indent - 8;
  const rowY = k => BM.pad + k * BM.row + BM.row / 2;
  const branch = k => `M ${BM.trunk} ${rowY(k) - r} A ${r} ${r} 0 0 0 ${BM.trunk + r} ${rowY(k)} H ${endX}`;
  const reach = k => `M ${BM.trunk} 0 V ${rowY(k) - r} A ${r} ${r} 0 0 0 ${BM.trunk + r} ${rowY(k)} H ${endX}`;
  const length = k => rowY(k) - r + (Math.PI * r) / 2 + (endX - BM.trunk - r);

  return '<span class="branched-menu__marker" aria-hidden="true"></span>' + MENU.map((item, i) => {
    if (!item.children) {
      return `<div class="branched-menu__section">
        <a class="branched-menu__head branched-menu__leaf" href="#${item.value}" data-route="${item.value}">${navIcon(item.value)}<span>${titles[item.value]}</span></a>
      </div>`;
    }
    const kids = item.children;
    const height = BM.pad * 2 + kids.length * BM.row;
    return `<div class="branched-menu__section" data-open>
      <button type="button" class="branched-menu__head" aria-expanded="true" aria-controls="branch-${i}">
        <span>${item.label}</span>
        <svg class="branched-menu__chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <div class="branched-menu__body" id="branch-${i}">
        <div class="branched-menu__fold">
          <div class="branched-menu__tree" style="height:${height}px">
            <svg class="branched-menu__lines" width="${BM.indent}" height="${height}" aria-hidden="true">
              <path class="branched-menu__base" d="M ${BM.trunk} 0 V ${rowY(kids.length - 1) - r}"/>
              ${kids.map((_, k) => `<path class="branched-menu__base" d="${branch(k)}"/>`).join('')}
              ${kids.map((key, k) => `<path class="branched-menu__reach" data-route="${key}" data-length="${length(k)}" d="${reach(k)}" style="stroke-dasharray:${length(k)};stroke-dashoffset:${length(k)}"/>`).join('')}
            </svg>
            ${kids.map(key => `<a class="branched-menu__item" href="#${key}" data-route="${key}">
              <span class="branched-menu__icon">${navIcon(key)}</span>
              <span class="branched-menu__label">${titles[key]}</span>
              <span class="branched-menu__count" data-count="${key}"></span>
            </a>`).join('')}
          </div>
        </div>
      </div>
    </div>`;
  }).join('');
}

function placeMarker() {
  const nav = document.querySelector('#nav');
  const marker = nav.querySelector('.branched-menu__marker');
  if (!marker) return;
  const current = nav.querySelector('[aria-current="page"]');
  const section = current?.closest('.branched-menu__section');
  const head = section?.querySelector('.branched-menu__head');
  const shown = Boolean(head) && (current === head || section.hasAttribute('data-open'));
  if (shown) marker.style.top = `${head.offsetTop + (head.offsetHeight - BM.mark) / 2}px`;
  marker.toggleAttribute('data-on', shown);
}

function updateMenu(route) {
  const nav = $('#nav');
  if (!nav.children.length) nav.innerHTML = buildMenu();
  for (const link of nav.querySelectorAll('a[data-route]')) {
    if (link.dataset.route === route) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  for (const path of nav.querySelectorAll('.branched-menu__reach')) {
    path.style.strokeDashoffset = path.dataset.route === route ? 0 : path.dataset.length;
  }
  placeMarker();
}

function setMenuCount(route, count) {
  const badge = $(`#nav [data-count="${route}"]`);
  if (badge) badge.textContent = count ? String(count) : '';
}

document.querySelector('#nav').addEventListener('click', event => {
  const head = event.target.closest('button.branched-menu__head');
  if (!head) return;
  const section = head.parentElement;
  const open = !section.hasAttribute('data-open');
  section.toggleAttribute('data-open', open);
  head.setAttribute('aria-expanded', String(open));
  for (const link of section.querySelectorAll('.branched-menu__item')) link.tabIndex = open ? 0 : -1;
  placeMarker();
});

new ResizeObserver(() => placeMarker()).observe(document.querySelector('#nav'));
