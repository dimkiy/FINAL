// Адаптивное качество. На мощных устройствах сайт выглядит как задумано.
// Если устройство стабильно не тянет плавную анимацию, включается эко-режим:
// снег рисуется 30 кадров в секунду без повышенного разрешения, а размытие фона
// под полупрозрачными карточками (backdrop-filter) снимается. Решение запоминается на неделю.
(() => {
  const KEY = 'wampus-perf';
  const WEEK = 7 * 24 * 3600 * 1000;
  const root = document.documentElement;
  const listeners = [];
  let eco = false;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    eco = Boolean(saved?.eco && Date.now() - saved.at < WEEK);
  } catch {}

  const apply = () => {
    root.toggleAttribute('data-eco', eco);
    for (const listener of listeners) listener(eco);
  };

  const remember = () => {
    try { localStorage.setItem(KEY, JSON.stringify({eco, at: Date.now()})); } catch {}
  };

  // Монитор работает несколько секунд после загрузки и после переходов между разделами,
  // а не постоянно. Решение принимается по медиане интервалов между кадрами за 2 секунды,
  // поэтому единичные подвисания (загрузка картинок, первая отрисовка) его не сбивают.
  let raf = 0, prev = 0, windowStart = 0, until = 0, slowWindows = 0;
  let samples = [];

  const evaluate = () => {
    // Меньше 10 кадров за 2 секунды — уже признак того, что устройство не справляется.
    let slow = samples.length < 10;
    if (!slow) {
      samples.sort((a, b) => a - b);
      slow = samples[samples.length >> 1] > 22;
    }
    slowWindows = slow ? slowWindows + 1 : 0;
    if (slowWindows >= 2 && !eco) {
      eco = true;
      remember();
      apply();
    }
    samples = [];
  };

  const tick = now => {
    raf = 0;
    if (document.hidden) { prev = 0; return; }
    if (prev && now - prev < 1000) samples.push(now - prev);
    prev = now;
    if (!windowStart) windowStart = now;
    if (now - windowStart >= 2000) { evaluate(); windowStart = now; }
    if (now < until && !eco) raf = requestAnimationFrame(tick);
    else prev = windowStart = 0;
  };

  const watch = (delay, duration) => {
    if (eco || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setTimeout(() => {
      until = performance.now() + duration;
      samples = [];
      slowWindows = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    }, delay);
  };

  window.perfMode = {
    get eco() { return eco; },
    onChange(listener) { listeners.push(listener); listener(eco); },
    watch
  };

  apply();
  addEventListener('load', () => watch(2500, 10000));
  addEventListener('hashchange', () => watch(800, 6000));
})();
