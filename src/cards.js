// The one small script every page loads. Everything here is an enhancement: with JavaScript off, every
// page still shows all its content, the nav is a scrolling row and the videos show the pinned set.
//   1. hero: the phone and game cards tilt toward the pointer and drift as you scroll
//   2. phone menu
//   3. header shadow once the page scrolls
//   4. reading progress + "on this page" highlight on guides
//   5. fade-in of cards as they scroll into view
//   6. homepage video tabs
//   7. cards tilt toward the pointer with a moving glare
//   8. arrows on the "Explore the games" rail

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------------------------------------------------------------- 1. hero
{
  const hero = document.querySelector('.hero');
  if (hero && !reduced) {
    const t = { x: 0, y: 0 }, c = { x: 0, y: 0 };
    let hp = -1;
    if (fine) addEventListener('pointermove', (e) => { t.x = (e.clientX / innerWidth) * 2 - 1; t.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
    const frame = (now) => {
      requestAnimationFrame(frame);
      if (!fine) { t.x = Math.sin(now / 2600) * 0.5; t.y = Math.cos(now / 3400) * 0.3; }
      c.x += (t.x - c.x) * 0.06; c.y += (t.y - c.y) * 0.06;
      const p = clamp(scrollY / (hero.offsetHeight * 0.9), 0, 1);
      if (p >= 1 && hp >= 1) return; // hero is off screen: nothing to move
      hp = p;
      hero.style.setProperty('--mx', c.x.toFixed(4));
      hero.style.setProperty('--cx', c.x.toFixed(4));
      hero.style.setProperty('--cy', c.y.toFixed(4));
      hero.style.setProperty('--hp', p.toFixed(4));
    };
    requestAnimationFrame(frame);
  }
}

// ---------------------------------------------------------------- 2. phone menu
{
  const top = document.querySelector('.top'), btn = top?.querySelector('.menu-btn');
  btn?.addEventListener('click', () => {
    const open = top.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && top?.classList.contains('open')) { top.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
  });
}

// ---------------------------------------------------------------- 3 + 4. scroll: header shadow, progress, toc
{
  const top = document.querySelector('.top');
  const bar = document.querySelector('.progress i');
  const rail = document.querySelector('.rail ol');
  const article = document.querySelector('.gart');
  const links = [...document.querySelectorAll('.toc a')];
  const heads = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
  let ticking = false;
  const update = () => {
    ticking = false;
    top?.classList.toggle('is-scrolled', scrollY > 8);
    if (bar && article) {
      const r = article.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight * 0.6)));
      bar.style.setProperty('--p', p.toFixed(4));
      rail?.style.setProperty('--p', p.toFixed(4));
    }
    if (heads.length) {
      const line = innerHeight * 0.3;
      let current = heads[0];
      for (const h of heads) if (h.getBoundingClientRect().top < line) current = h;
      for (const a of links) a.classList.toggle('is-active', a.hash.slice(1) === current.id);
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
}

// ---------------------------------------------------------------- 5. reveal on scroll
if (!reduced && 'IntersectionObserver' in window) {
  const items = document.querySelectorAll('.glist > a, .next-grid > a, .game, .facts li, .letter, .pcard, .subtile, .gcard, .stat, .sec-head, .intro > *');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  items.forEach((el, i) => {
    // only animate what starts below the fold, so nothing visible on load ever blinks
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add('reveal');
    el.style.transitionDelay = `${(i % 4) * 60}ms`;
    io.observe(el);
  });
}

// ---------------------------------------------------------------- 6. homepage videos
// "All" shows the pinned ones, a game tab shows every video for that game
{
  const grid = document.getElementById('vids'), title = document.getElementById('vids-title');
  const tabs = [...document.querySelectorAll('.filters button')];
  for (const tab of tabs) tab.addEventListener('click', () => {
    const game = tab.dataset.game;
    for (const t of tabs) t.setAttribute('aria-selected', String(t === tab));
    for (const v of grid.children) {
      v.hidden = game === 'all' ? !v.hasAttribute('data-top') : v.dataset.game !== game;
      v.classList.add('is-in');
    }
    if (title) title.textContent = game === 'all' ? 'Most watched' : `${tab.textContent} videos`;
  });
}

// ---------------------------------------------------------------- 7. tilt cards toward the pointer
if (fine && !reduced) {
  for (const el of document.querySelectorAll('.glist > a, .next-grid > a, .game, .facts li, .side-card')) {
    el.classList.add('tilt');
    let raf = 0;
    el.addEventListener('pointermove', (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        const k = clamp(320 / Math.max(r.width, r.height), 0.3, 1); // big panels tilt less
        el.classList.add('is-live');
        el.style.setProperty('--ry', `${((px - 0.5) * 12 * k).toFixed(2)}deg`);
        el.style.setProperty('--rx', `${((0.5 - py) * 10 * k).toFixed(2)}deg`);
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

// ---------------------------------------------------------------- 8. "Explore the games" rail arrows
{
  const rail = document.getElementById('rail');
  for (const b of document.querySelectorAll('.railnav button')) b.addEventListener('click', () => rail?.scrollBy({ left: Number(b.dataset.dir) * 360, behavior: reduced ? 'auto' : 'smooth' }));
}

// once a card has finished flying in, hand its transform back to the tilt
document.addEventListener('transitionend', (e) => {
  const el = e.target;
  if (e.propertyName === 'transform' && el.classList?.contains('reveal') && el.classList.contains('is-in')) {
    el.classList.remove('reveal', 'is-in');
    el.style.transitionDelay = '';
  }
});
