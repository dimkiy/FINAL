const heading = document.querySelector('.particle-text');
const canvas = heading.querySelector('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

let dots = [];
let pointer = null;
let frame = 0;
let color;

function buildText() {
  cancelAnimationFrame(frame);
  frame = 0;
  pointer = null;
  heading.classList.remove('is-ready');

  const width = heading.clientWidth;
  if (!width || !ctx) return;

  const lines = heading.innerText.trim().split(/\n+/);
  const style = getComputedStyle(heading);
  const font = size => `${style.fontWeight} ${size}px ${style.fontFamily}`;

  ctx.font = font(100);
  const longest = Math.max(...lines.map(line => ctx.measureText(line).width));
  const size = Math.min(96, Math.floor((width - 4) * 100 / longest));
  heading.style.fontSize = `${size}px`;

  if (reduceMotion.matches) return;

  canvas.width = width;
  canvas.height = heading.clientHeight;
  ctx.font = font(size);
  ctx.textBaseline = 'middle';
  color = style.color;
  ctx.fillStyle = color;

  const lineHeight = canvas.height / lines.length;
  lines.forEach((line, i) => {
    ctx.fillText(line, 1, lineHeight * (i + 0.5));
  });

  const pixels = ctx.getImageData(0, 0, width, canvas.height).data;
  const step = size < 50 ? 2 : 3;
  dots = [];

  for (let y = 0; y < canvas.height; y += step) {
    for (let x = 0; x < width; x += step) {
      const alpha = pixels[(y * width + x) * 4 + 3];
      if (alpha < 100) continue;

      dots.push({
        homeX: x, homeY: y,
        x: x + (Math.random() - 0.5) * 32,
        y: y + (Math.random() - 0.5) * 32,
        radius: step * 0.48
      });
    }
  }

  if (!dots.length) return;
  heading.classList.add('is-ready');
  draw();
}

function draw() {
  frame = 0;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.beginPath();
  let moving = false;

  for (const dot of dots) {
    let targetX = dot.homeX;
    let targetY = dot.homeY;

    if (pointer) {
      const dx = dot.homeX - pointer.x;
      const dy = dot.homeY - pointer.y;
      const distance = Math.hypot(dx, dy);

      if (distance > 0 && distance < 52) {
        const push = (1 - distance / 52) * 20;
        targetX += dx / distance * push;
        targetY += dy / distance * push;
      }
    }

    dot.x += (targetX - dot.x) * 0.16;
    dot.y += (targetY - dot.y) * 0.16;
    if (Math.abs(targetX - dot.x) + Math.abs(targetY - dot.y) > 0.15) {
      moving = true;
    }

    ctx.moveTo(dot.x + dot.radius, dot.y);
    ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
  }

  ctx.fill();
  if (moving) frame = requestAnimationFrame(draw);
}

function wake() {
  if (!frame && heading.classList.contains('is-ready')) {
    frame = requestAnimationFrame(draw);
  }
}

heading.addEventListener('pointermove', event => {
  const rect = heading.getBoundingClientRect();
  pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  wake();
});

function release() {
  pointer = null;
  wake();
}

heading.addEventListener('pointerleave', release);
heading.addEventListener('pointercancel', release);
heading.addEventListener('pointerup', release);

new ResizeObserver(buildText).observe(heading);
reduceMotion.addEventListener('change', buildText);