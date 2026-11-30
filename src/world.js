// The 2.5D layer of the site. Pure enhancement: with JavaScript off every page still shows all its
// content; this only adds the motion.
//   1. background world: scroll + pointer drive the parallax layers (--sy, --mx, --my on <html>)
//   2. homepage hero: camera follows the pointer, dives as you scroll (--cx, --cy, --s), crosshair + hit markers
//   3. cards: tilt toward the pointer with a moving glare (.tilt, --rx, --ry, --gx, --gy)

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// pointer position in -1..1, smoothed every frame
const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  target.x = (e.clientX / innerWidth) * 2 - 1;
  target.y = (e.clientY / innerHeight) * 2 - 1;
}, { passive: true });

const world = document.querySelector('.world');
const reticle = world?.querySelector('.w-reticle');
let heroVisible = !!world;
if (world && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(world);

// ---------------------------------------------------------------- 1 + 2. one animation loop for the world and the hero
if (!reduced) {
  let last = { sy: -1, x: 9, y: 9, s: -1 };
  const frame = (t) => {
    requestAnimationFrame(frame);
    // touch screens get a slow idle sway instead of pointer tracking
    if (!fine) { target.x = Math.sin(t / 2600) * 0.5; target.y = Math.cos(t / 3400) * 0.25; }
    cur.x = lerp(cur.x, target.x, 0.06);
    cur.y = lerp(cur.y, target.y, 0.06);
    const sy = scrollY;
    if (Math.abs(sy - last.sy) > 0.5 || Math.abs(cur.x - last.x) > 0.001 || Math.abs(cur.y - last.y) > 0.001) {
      root.style.setProperty('--sy', sy.toFixed(1));
      root.style.setProperty('--mx', cur.x.toFixed(4));
      root.style.setProperty('--my', cur.y.toFixed(4));
      if (world && heroVisible) {
        const s = clamp(sy / (world.offsetHeight * 0.9), 0, 1);
        world.style.setProperty('--s', s.toFixed(4));
        world.style.setProperty('--cy', `${(cur.x * 11).toFixed(3)}deg`);
        world.style.setProperty('--cx', `${(cur.y * 5).toFixed(3)}deg`);
      }
      last = { sy, x: cur.x, y: cur.y };
    }
  };
  requestAnimationFrame(frame);
}

// crosshair + hit marker over the hero
if (world && fine && !reduced) {
  world.addEventListener('pointermove', (e) => {
    const r = world.getBoundingClientRect();
    world.classList.add('has-aim');
    world.classList.toggle('is-hover', !!e.target.closest('a, button'));
    reticle.style.setProperty('--px', `${(e.clientX - r.left).toFixed(1)}px`);
    reticle.style.setProperty('--py', `${(e.clientY - r.top).toFixed(1)}px`);
  });
  world.addEventListener('pointerleave', () => world.classList.remove('has-aim', 'is-hover'));
  world.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const r = world.getBoundingClientRect();
    const hit = document.createElement('i');
    hit.className = 'w-hit';
    hit.style.left = `${e.clientX - r.left}px`;
    hit.style.top = `${e.clientY - r.top}px`;
    world.append(hit);
    hit.addEventListener('animationend', () => hit.remove());
  });
}

// ---------------------------------------------------------------- 3. tilt cards toward the pointer
if (fine && !reduced) {
  const cards = document.querySelectorAll('.glist > a, .desk, .game, .lead a, .latest-list, .facts li, .side-yt, .side-gloss');
  for (const el of cards) {
    el.classList.add('tilt');
    let raf = 0;
    el.addEventListener('pointermove', (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        // big panels tilt less than small cards
        const k = clamp(320 / Math.max(r.width, r.height), 0.35, 1);
        el.classList.add('is-live');
        el.style.setProperty('--ry', `${((px - 0.5) * 14 * k).toFixed(2)}deg`);
        el.style.setProperty('--rx', `${((0.5 - py) * 12 * k).toFixed(2)}deg`);
        el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
      });
    });
    el.addEventListener('pointerleave', () => {
      cancelAnimationFrame(raf);
      el.classList.remove('is-live');
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    });
  }
}

// once a card has finished dropping in, hand its transform back to the tilt
document.addEventListener('transitionend', (e) => {
  const el = e.target;
  if (e.propertyName === 'transform' && el.classList?.contains('reveal') && el.classList.contains('is-in')) {
    el.classList.remove('reveal', 'is-in');
    el.style.transitionDelay = '';
  }
});
