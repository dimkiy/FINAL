(() => {
const EFFECTS = ['tilt', 'slide', 'scale', 'fade', 'cube'];
const STIFFNESS = 150;
const DAMPING = 24;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const wrap = (value, count) => ((value % count) + count) % count;
const nearest = (offset, count) => wrap(offset + count / 2, count) - count / 2;

const band = (value, max) => {
  if (value < 0) return -0.3 * (1 - Math.exp(value / 0.55));
  if (value > max) return max + 0.3 * (1 - Math.exp((max - value) / 0.55));
  return value;
};

const pose = (index, position, s) => {
  const offset = s.loop ? nearest(index - position, s.count) : index - position;
  const distance = Math.abs(offset);
  const near = Math.min(distance, 1);
  const result = {
    transform: 'none', opacity: 1, visible: true,
    layer: 10 - Math.min(9, Math.round(distance * 2)), shade: 0, focus: 1
  };
  if (s.mode === 'fade') {
    const half = Math.min(1, near * 2);
    result.visible = distance < 1;
    result.opacity = 1 - near * near * (3 - 2 * near);
    result.transform = `scale(${1 - 0.04 * near})`;
    result.focus = 1 - half * half * (3 - 2 * half);
    return result;
  }
  if (s.mode === 'cube') {
    const half = s.cardWidth / 2;
    const turn = Math.sin(Math.PI * (position - Math.floor(position)));
    result.visible = distance < 1;
    result.transform = `scale(${1 - 0.12 * turn}) translateZ(${-half}px) rotateY(${clamp(offset, -1, 1) * 90}deg) translateZ(${half}px)`;
    result.shade = near * s.shade;
    return result;
  }
  let x = offset * s.span;
  result.visible = x > -(s.inset + s.cardWidth + 2) && x < s.width - s.inset + 2;
  result.focus = 1 - near * near * (3 - 2 * near);
  if (s.mode === 'tilt') {
    result.visible = result.visible && distance < 1;
    result.transform = `translate3d(${x}px, 0, 0) rotateY(${-clamp(offset, -1, 1) * 90}deg)`;
  } else if (s.mode === 'scale') {
    x -= Math.sign(offset) * near * s.cardWidth * 0.06;
    result.transform = `translate3d(${x}px, 0, 0) scale(${1 - 0.12 * near})`;
    result.opacity = 1 - 0.5 * near;
  } else {
    result.transform = `translate3d(${x}px, 0, 0)`;
  }
  return result;
};

const chevron = flip =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${flip ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'}"/></svg>`;

const DEFAULTS = {
  baseWidth: 300, aspectRatio: 1.25, peek: 0, gap: 16, radius: 12, effect: 'tilt',
  indicator: 'dots', arrows: false, autoplay: false, autoplayDelay: 3000, pauseOnHover: false,
  loop: false, draggable: true, initialIndex: 0, label: 'Карусель', onChange: null
};

window.Carousel = function (host, items, options = {}) {
  const o = {...DEFAULTS, ...options};
  const count = items.length;
  const mode = EFFECTS.includes(o.effect) ? o.effect : 'tilt';
  const stacked = mode === 'fade' || mode === 'cube';
  const ratio = clamp(o.aspectRatio, 0.3, 4);
  let active = clamp(Math.round(o.initialIndex), 0, Math.max(0, count - 1));

  host.innerHTML = `<div class="carousel-container has-frame" role="region" aria-roledescription="carousel" aria-label="${o.label}" tabindex="0">
    <div class="carousel-stage">
      <div class="carousel-viewport"${o.draggable && count > 1 ? ' data-draggable="true"' : ''} aria-live="${o.autoplay ? 'off' : 'polite'}">
        ${items.map((html, i) => `<div class="carousel-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} из ${count}">
          <div class="carousel-card is-custom">${html}<span class="carousel-card-rim"></span></div>
          ${mode === 'cube' ? '<span class="carousel-shade"></span>' : ''}
        </div>`).join('')}
      </div>
      ${count > 1 && (o.indicator !== 'none' || o.arrows) ? `<div class="carousel-controls">
        ${o.arrows ? `<button type="button" class="carousel-arrow" data-step="-1" aria-label="Предыдущий слайд">${chevron(true)}</button>` : ''}
        ${o.indicator === 'dots' ? `<div class="carousel-dots">${items.map((_, i) => `<button type="button" class="carousel-dot" data-go="${i}" aria-label="Слайд ${i + 1}"><span class="carousel-dot-mark"></span></button>`).join('')}</div>` : ''}
        ${o.indicator === 'bars' ? `<div class="carousel-bars">${items.map((_, i) => `<button type="button" class="carousel-bar" data-go="${i}" aria-label="Слайд ${i + 1}"><span class="carousel-bar-track"><span class="carousel-bar-fill"></span></span></button>`).join('')}</div>` : ''}
        ${o.indicator === 'counter' ? `<div class="carousel-counter"><span class="carousel-counter-current"></span><span>/</span><span>${String(count).padStart(2, '0')}</span></div>` : ''}
        ${o.arrows ? `<button type="button" class="carousel-arrow" data-step="1" aria-label="Следующий слайд">${chevron(false)}</button>` : ''}
      </div>` : ''}
      <span class="carousel-frame-rim"></span>
    </div>
  </div>`;

  const root = host.querySelector('.carousel-container');
  const stage = root.querySelector('.carousel-stage');
  const viewport = root.querySelector('.carousel-viewport');
  const slides = [...root.querySelectorAll('.carousel-slide')];
  const shades = slides.map(slide => slide.querySelector('.carousel-shade'));
  const fills = [...root.querySelectorAll('.carousel-bar-fill')];
  const controls = root.querySelector('.carousel-controls');
  const counter = root.querySelector('.carousel-counter-current');
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  let s = null;
  const layout = width => {
    const side = stacked ? 0 : clamp(o.peek, 0, width * 0.2);
    const cardWidth = Math.max(40, width - side * 2);
    const cardHeight = cardWidth / ratio;
    s = {
      count, mode, width, cardWidth,
      inset: (width - cardWidth) / 2,
      span: cardWidth + Math.max(0, o.gap),
      loop: o.loop && count > 1,
      autoplay: o.autoplay && count > 1,
      autoplayDelay: Math.max(600, o.autoplayDelay),
      pauseOnHover: o.pauseOnHover,
      draggable: o.draggable && count > 1,
      bars: o.indicator === 'bars',
      shade: document.documentElement.dataset.theme === 'light' ? 0.3 : 0.6
    };
    root.style.setProperty('--carousel-radius', `${Math.max(0, o.radius)}px`);
    viewport.style.height = `${cardHeight}px`;
    viewport.style.perspective = mode === 'cube' ? `${Math.round(cardWidth * 2.6)}px` : mode === 'tilt' ? '1000px' : '';
    for (const slide of slides) {
      slide.style.left = `${s.inset}px`;
      slide.style.width = `${cardWidth}px`;
      slide.style.height = `${cardHeight}px`;
    }
    if (controls) controls.style.width = `${cardWidth}px`;
  };
  root.style.maxWidth = typeof o.baseWidth === 'number' ? `${o.baseWidth}px` : o.baseWidth;
  layout(Math.max(1, stage.clientWidth - 20));

  const state = {
    p: active, v: 0, target: active, shown: -1, elapsed: 0, hovered: false, focused: false,
    visible: true, drag: null, wheeling: false, wheelTimer: 0, suppress: false, last: 0
  };
  let raf = 0;
  let alive = true;

  const unit = () => (stacked ? s.cardWidth : s.span);
  const limit = value => (s.loop ? value : clamp(value, 0, s.count - 1));

  const paintActive = previous => {
    slides.forEach((slide, i) => slide.toggleAttribute('data-current', i === active));
    root.querySelectorAll('[data-go]').forEach((button, i) => {
      button.classList.toggle('is-active', i === active);
      if (i === active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    root.querySelectorAll('[data-step]').forEach(button => {
      const back = button.dataset.step === '-1';
      button.disabled = !s.loop && (back ? active === 0 : active === count - 1);
    });
    if (counter) {
      counter.textContent = String(active + 1).padStart(2, '0');
      if (previous != null && previous !== active && counter.animate && !reduce) {
        const delta = s.loop ? nearest(active - previous, count) : active - previous;
        counter.animate(
          [{transform: `translateY(${delta > 0 ? 70 : -70}%)`, opacity: 0}, {transform: 'translateY(0)', opacity: 1}],
          {duration: 320, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)'}
        );
      }
    }
  };

  const apply = () => {
    for (let i = 0; i < s.count; i++) {
      const next = pose(i, state.p, s);
      const slide = slides[i];
      slide.style.transform = next.transform;
      slide.style.opacity = String(next.opacity);
      slide.style.visibility = next.visible ? 'visible' : 'hidden';
      slide.style.zIndex = String(next.layer);
      slide.style.setProperty('--carousel-focus', String(next.focus));
      if (shades[i]) shades[i].style.opacity = String(next.shade);
    }
    if (!s.bars) return;
    const progress = s.autoplay ? clamp(state.elapsed / s.autoplayDelay, 0, 1) : 1;
    fills.forEach((fill, i) => {
      fill.style.transform = `scaleX(${i < state.shown ? 1 : i === state.shown ? progress : 0})`;
    });
  };

  const announce = () => {
    if (!s.count) return;
    const index = s.loop ? wrap(Math.round(state.target), s.count) : clamp(Math.round(state.target), 0, s.count - 1);
    if (index === state.shown) return;
    const previous = state.shown < 0 ? null : active;
    state.shown = index;
    active = index;
    paintActive(previous);
    if (previous != null) o.onChange?.(active);
  };

  const paused = () =>
    (s.pauseOnHover && state.hovered) || state.focused || Boolean(state.drag) ||
    state.wheeling || !state.visible || document.hidden;

  const tick = now => {
    raf = 0;
    if (!alive) return;
    const dt = state.last ? Math.min(0.05, (now - state.last) / 1000) : 1 / 60;
    state.last = now;
    let busy = false;
    if (!state.drag?.moved && !state.wheeling) {
      if (reduce) {
        state.p = state.target;
        state.v = 0;
      } else {
        const steps = Math.ceil(dt * 240);
        const h = dt / steps;
        for (let k = 0; k < steps; k++) {
          state.v += (STIFFNESS * (state.target - state.p) - DAMPING * state.v) * h;
          state.p += state.v * h;
        }
        if (Math.abs(state.target - state.p) < 0.0004 && Math.abs(state.v) < 0.004) {
          state.p = state.target;
          state.v = 0;
        } else {
          busy = true;
        }
      }
      if (!busy && s.loop && s.count) {
        state.target = wrap(Math.round(state.target), s.count);
        state.p = state.target;
      }
    }
    if (s.autoplay && !paused()) {
      state.elapsed += dt * 1000;
      if (state.elapsed >= s.autoplayDelay) step(1, true);
      busy = true;
    }
    apply();
    if (busy) raf = requestAnimationFrame(tick);
    else state.last = 0;
  };

  const wake = () => {
    if (!raf && alive) raf = requestAnimationFrame(tick);
  };

  const moveTo = target => {
    state.target = target;
    state.elapsed = 0;
    announce();
    apply();
    wake();
  };

  const step = (direction, auto = false) => {
    if (s.count < 2) return;
    let next = Math.round(state.target) + direction;
    if (!s.loop) {
      if (auto && next > s.count - 1) next = 0;
      next = clamp(next, 0, s.count - 1);
    }
    moveTo(next);
  };

  const goTo = index => {
    if (!s.count) return;
    const goal = clamp(Math.round(index), 0, s.count - 1);
    const current = Math.round(state.target);
    moveTo(s.loop ? current + nearest(goal - wrap(current, s.count), s.count) : goal);
  };

  const onPointerDown = event => {
    if (!s.draggable || (event.pointerType === 'mouse' && event.button !== 0)) return;
    state.drag = {id: event.pointerId, x: event.clientX, y: event.clientY, p: state.p, from: 0, moved: false, samples: []};
  };

  const onPointerMove = event => {
    const drag = state.drag;
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moved) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        state.drag = null;
        return;
      }
      drag.moved = true;
      drag.x = event.clientX;
      drag.p = state.p;
      drag.from = Math.round(state.target);
      viewport.setPointerCapture?.(event.pointerId);
      viewport.dataset.dragging = 'true';
    }
    const raw = drag.p - (event.clientX - drag.x) / unit();
    state.p = s.loop ? raw : band(raw, s.count - 1);
    state.v = 0;
    state.target = Math.round(limit(state.p));
    drag.samples.push([event.timeStamp, event.clientX]);
    if (drag.samples.length > 8) drag.samples.shift();
    announce();
    apply();
  };

  const onPointerUp = event => {
    const drag = state.drag;
    if (!drag || event.pointerId !== drag.id) return;
    state.drag = null;
    delete viewport.dataset.dragging;
    if (!drag.moved) {
      wake();
      return;
    }
    state.suppress = true;
    window.setTimeout(() => { state.suppress = false; }, 0);
    const sample = drag.samples.find(([time]) => event.timeStamp - time < 90) ?? [event.timeStamp, event.clientX];
    const elapsed = Math.max(16, event.timeStamp - sample[0]);
    const velocity = clamp(((sample[1] - event.clientX) / elapsed) * (1000 / unit()), -12, 12);
    const travelled = state.p - drag.from;
    let target = Math.round(state.p + velocity * 0.2);
    if (target === drag.from) {
      if (Math.abs(velocity) > 0.8) target += Math.sign(velocity);
      else if (Math.abs(travelled) > 0.18) target += Math.sign(travelled);
    }
    if (!s.loop) target = clamp(target, 0, s.count - 1);
    const inside = s.loop || (state.p >= 0 && state.p <= s.count - 1);
    state.v = inside ? velocity : 0;
    moveTo(target);
  };

  const onClickCapture = event => {
    if (state.suppress) {
      event.preventDefault();
      event.stopPropagation();
      state.suppress = false;
      return;
    }
    const slide = event.target.closest('.carousel-slide');
    const index = slides.indexOf(slide);
    if (index >= 0 && index !== active) {
      event.preventDefault();
      event.stopPropagation();
      goTo(index);
    }
  };

  const onWheel = event => {
    if (!s.draggable || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    const raw = state.p + event.deltaX / unit();
    state.p = s.loop ? raw : clamp(raw, -0.15, s.count - 0.85);
    state.v = 0;
    state.wheeling = true;
    state.target = Math.round(limit(state.p));
    announce();
    apply();
    window.clearTimeout(state.wheelTimer);
    state.wheelTimer = window.setTimeout(() => {
      state.wheeling = false;
      moveTo(Math.round(limit(state.p)));
    }, 120);
  };

  const onKeyDown = event => {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const keys = {ArrowRight: () => step(1), ArrowLeft: () => step(-1), Home: () => goTo(0), End: () => goTo(s.count - 1)};
    if (!keys[event.key]) return;
    event.preventDefault();
    keys[event.key]();
  };

  const onControls = event => {
    const go = event.target.closest('[data-go]');
    const move = event.target.closest('[data-step]');
    if (go) goTo(Number(go.dataset.go));
    if (move) step(Number(move.dataset.step));
  };

  const onEnter = () => { state.hovered = true; };
  const onLeave = () => { state.hovered = false; wake(); };
  const onFocusIn = () => {
    try {
      state.focused = root.matches(':focus-visible') || Boolean(root.querySelector(':focus-visible'));
    } catch {
      state.focused = false;
    }
  };
  const onFocusOut = event => {
    if (root.contains(event.relatedTarget)) return;
    state.focused = false;
    wake();
  };
  const onVisibility = () => {
    if (document.hidden) return;
    state.last = 0;
    wake();
  };

  const resizeObserver = new ResizeObserver(entries => {
    const box = entries[entries.length - 1]?.contentRect;
    if (!box) return;
    layout(Math.max(1, Math.round(box.width)));
    apply();
  });
  resizeObserver.observe(viewport.parentElement);
  const visibility = new IntersectionObserver(entries => {
    state.visible = entries.some(entry => entry.isIntersecting);
    if (state.visible) wake();
  });
  visibility.observe(root);

  viewport.addEventListener('pointerdown', onPointerDown);
  viewport.addEventListener('pointermove', onPointerMove);
  viewport.addEventListener('pointerup', onPointerUp);
  viewport.addEventListener('pointercancel', onPointerUp);
  viewport.addEventListener('click', onClickCapture, true);
  viewport.addEventListener('wheel', onWheel, {passive: false});
  controls?.addEventListener('click', onControls);
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('mouseenter', onEnter);
  root.addEventListener('mouseleave', onLeave);
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);
  document.addEventListener('visibilitychange', onVisibility);

  announce();
  apply();
  wake();

  return {
    goTo,
    step,
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(state.wheelTimer);
      resizeObserver.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    }
  };
};
})();
