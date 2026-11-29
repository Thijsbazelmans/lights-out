// The opening poster (build 43): cream paper, six colour ribbons with a car
// at the head of each, LIGHTS OUT in big black type. It plays the start: the
// five lights come on one by one and go out, the ribbons shoot up the page
// and the title lands. A tap or a key takes it away.

import { carG } from './plate.js';

const RIBBONS = ['#d2321e', '#ef7d22', '#e9a825', '#2f8a80', '#1f2f55', '#1a1714'];
const ANGLE = -28; // degrees: the way the pack is heading
const LIGHT_ON = 300; // ms: the first light
const LIGHT_GAP = 400;
const OUT = LIGHT_ON + LIGHT_GAP * 4 + 900; // lights out

// The pack: six ribbons, parallel, their heads staggered like cars on a
// straight, sweeping in from the bottom left.
function pack() {
  const a = (ANGLE * Math.PI) / 180;
  const d = [Math.cos(a), Math.sin(a)];
  const n = [-d[1], d[0]];
  const H0 = [372, 92];
  const gap = 27;
  const stag = [0, -44, 16, -78, -26, -112];
  return RIBBONS.map((color, i) => {
    const H = [H0[0] + n[0] * gap * i + d[0] * stag[i], H0[1] + n[1] * gap * i + d[1] * stag[i]];
    const P2 = [H[0] - d[0] * 170, H[1] - d[1] * 170];
    const P1 = [H[0] - d[0] * 360 + n[0] * 10, H[1] - d[1] * 360 + 60];
    const P0 = [H[0] - d[0] * 470 - 40, H[1] - d[1] * 470 + 260];
    const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    return { color, head: H, path: `M${f(P0)} C${f(P1)} ${f(P2)} ${f(H)}` };
  });
}

export function posterHTML(touch) {
  const ribbons = pack();
  const paths = ribbons
    .slice()
    .reverse()
    .map((r) => `<path class="pr-path" d="${r.path}" stroke="${r.color}" stroke-width="12" fill="none"/>`)
    .join('');
  const cars = ribbons
    .slice()
    .reverse()
    .map((r) => `<g transform="translate(${r.head[0].toFixed(1)} ${r.head[1].toFixed(1)}) rotate(${ANGLE}) scale(0.4)"><g class="pr-car" transform="translate(56 0)">${carG({ color: r.color, stripe: '#efe6d2', helmet: '#efe6d2' })}</g></g>`)
    .join('');
  return `
    <div class="poster-frame" aria-hidden="true"></div>
    <span class="poster-no" aria-hidden="true">No. 01</span>
    <svg class="poster-ribbons" viewBox="0 0 470 390" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">${paths}${cars}</svg>
    <div class="poster-type-block">
      <div class="poster-lights" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="poster-title"><h1>Lights<br>Out</h1><i class="chequer" aria-hidden="true"></i></div>
      <div class="poster-kicker">The arcade grand prix</div>
      <div class="poster-small">25 circuits · 22 drivers · 5 red lights</div>
    </div>
    <div class="poster-go">${touch ? 'Tap to start' : 'Click or press a key'}</div>`;
}

// Plays the start. Returns a function that stops whatever is still to come.
function play(el) {
  const timers = [];
  const anims = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lights = [...el.querySelectorAll('.poster-lights i')];
  const go = el.querySelector('.poster-go');
  const title = el.querySelector('.poster-title');
  const words = [el.querySelector('.poster-kicker'), el.querySelector('.poster-small')];
  if (still || !el.animate) {
    go.style.opacity = 1;
    return () => {};
  }
  const anim = (node, frames, opts) => {
    const a = node.animate(frames, { fill: 'both', ...opts });
    anims.push(a);
    return a;
  };
  // Hidden until it's their moment.
  anim(title, [{ opacity: 0, transform: 'scale(0.94)' }, { opacity: 1, transform: 'none' }], { delay: OUT, duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
  words.forEach((w, i) => anim(w, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { delay: OUT + 500 + i * 160, duration: 400, easing: 'ease-out' }));
  anim(go, [{ opacity: 0 }, { opacity: 1 }], { delay: OUT + 1300, duration: 400 });
  later(OUT + 1800, () => anim(go, [{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], { duration: 1600, iterations: Infinity, easing: 'ease-in-out' }));
  el.querySelectorAll('.pr-path').forEach((p, k) => {
    const i = RIBBONS.length - 1 - k; // drawn back to front
    const len = p.getTotalLength();
    p.style.strokeDasharray = `${len} ${len}`;
    anim(p, [{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { delay: OUT + i * 70, duration: 950, easing: 'cubic-bezier(.25,.75,.25,1)' });
  });
  el.querySelectorAll('.pr-car').forEach((c, k) => {
    const i = RIBBONS.length - 1 - k;
    anim(
      c,
      [
        { opacity: 0, transform: 'translate(-260px, 0)' },
        { opacity: 0, transform: 'translate(-150px, 0)', offset: 0.5 },
        { opacity: 1, transform: 'translate(56px, 0)' },
      ],
      { delay: OUT + i * 70, duration: 950, easing: 'cubic-bezier(.25,.75,.25,1)' }
    );
  });
  // The lights: on one by one, then out together.
  lights.forEach((l, i) => later(LIGHT_ON + i * LIGHT_GAP, () => l.classList.add('on')));
  later(OUT, () => lights.forEach((l) => l.classList.remove('on')));
  return () => {
    timers.forEach(clearTimeout);
    anims.forEach((a) => a.cancel());
  };
}

// Shows the poster over the menu; a tap or key takes it away (then onGone).
export function showPoster(root = document.body, onGone = null) {
  const el = document.createElement('div');
  el.id = 'poster';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Lights Out');
  const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  el.innerHTML = posterHTML(touch);
  root.appendChild(el);
  const stop = play(el);
  const go = (e) => {
    if (e && e.type === 'keydown') {
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      // The key only takes the poster away (Enter shouldn't start a race too).
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    window.removeEventListener('keydown', go, true);
    el.removeEventListener('click', go);
    el.classList.add('gone');
    if (onGone) onGone();
    setTimeout(() => {
      stop();
      el.remove();
    }, 450);
  };
  // On click, not pointerdown: once the poster lets taps through, a phone's
  // click after the tap would land on the menu button underneath.
  el.addEventListener('click', go);
  window.addEventListener('keydown', go, true);
  return el;
}
