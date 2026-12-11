// Версия для слабовидящих (по мотивам ГОСТ Р 52872-2019): размер шрифта,
// цветовая схема, изображения, интервалы и гарнитура. Настройки хранятся в браузере.
const a11yKey = 'wampus-a11y';
const a11yDefaults = {on: false, size: '1', scheme: 'bw', images: 'on', spacing: '0', font: 'sans'};
let a11y = readA11y();

function readA11y() {
  try {
    return {...a11yDefaults, ...JSON.parse(localStorage.getItem(a11yKey) ?? '{}')};
  } catch {
    return {...a11yDefaults};
  }
}

function a11yOn() {
  return a11y.on;
}

function applyA11y() {
  const root = document.documentElement;
  const keys = {a11y: 'scheme', a11ySize: 'size', a11yImages: 'images', a11ySpacing: 'spacing', a11yFont: 'font'};
  for (const [attr, key] of Object.entries(keys)) {
    if (a11y.on) root.dataset[attr] = a11y[key];
    else delete root.dataset[attr];
  }
  document.querySelector('#a11y-panel').hidden = !a11y.on;
  for (const button of document.querySelectorAll('[data-a11y-set]')) {
    button.setAttribute('aria-pressed', String(a11y[button.dataset.a11ySet] === button.dataset.value));
  }
  for (const button of document.querySelectorAll('[data-a11y-toggle]')) {
    button.setAttribute('aria-pressed', String(a11y.on));
  }
  try { localStorage.setItem(a11yKey, JSON.stringify(a11y)); } catch {}
}

function visibleToggle() {
  return [...document.querySelectorAll('.a11y-toggle')].find(b => b.offsetParent !== null);
}

document.addEventListener('click', event => {
  const toggle = event.target.closest('[data-a11y-toggle]');
  const option = event.target.closest('[data-a11y-set]');
  if (!toggle && !option) return;
  if (toggle) a11y.on = !a11y.on;
  else a11y[option.dataset.a11ySet] = option.dataset.value;
  applyA11y();
  window.onA11yChange?.();
  // Кнопка, на которой был фокус, могла исчезнуть — переносим фокус туда, где пользователь продолжит.
  if (toggle) (a11y.on ? document.querySelector('#a11y-panel button') : visibleToggle())?.focus();
});

applyA11y();
