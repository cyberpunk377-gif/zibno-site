// Shared behaviour for every page: theme switch, mobile menu, instant search, filters, guide contents highlight.
// the stylesheet is linked in each page's <head> (tools/build-pages.js), so pages never draw unstyled first

import './ball.js'; // the spinning ball logo in the header

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------------------------------------------------------------- theme (the boot script in <head> sets it before paint)
$('.theme-btn')?.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
  const next = dark ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch {}
});

// ---------------------------------------------------------------- header
const top = $('.top');
const onScroll = () => top?.classList.toggle('scrolled', scrollY > 4);
addEventListener('scroll', onScroll, { passive: true });
onScroll();
const menu = $('.menu-btn'), nav = $('#site-nav');
menu?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menu.setAttribute('aria-expanded', open);
});

// ---------------------------------------------------------------- instant search
// /search.json is written by tools/build-pages.js: guides, game pages, settings, tools and games.
let INDEX = null;
const loadIndex = () => (INDEX ??= fetch('/search.json').then((r) => r.json()).catch(() => []));
const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
function search(items, q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out = [];
  for (const it of items) {
    const t = norm(it.t), all = t + ' ' + norm(it.d || '') + ' ' + norm(it.x || '');
    if (!words.every((w) => all.includes(w))) continue;
    // titles that match score higher, title starts score highest, guides beat single settings
    let s = it.w || 0;
    for (const w of words) s += t.startsWith(w) ? 6 : t.includes(w) ? 4 : 1;
    out.push([s, it]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, 8).map((x) => x[1]);
}
const hi = (text, q) => {
  let h = esc(text);
  for (const w of q.trim().split(/\s+/).filter((w) => w.length > 1)) h = h.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'), '<mark>$1</mark>');
  return h;
};

function bindFinder(root) {
  const input = $('input', root), list = $('.results', root);
  if (!input || !list) return;
  let sel = -1;
  const render = async () => {
    const q = input.value;
    if (!q.trim()) { list.innerHTML = ''; return; }
    const hits = search(await loadIndex(), q);
    sel = hits.length ? 0 : -1;
    list.innerHTML = hits.length
      ? hits.map((h, i) => `<li><a href="${h.u}" role="option" aria-selected="${i === 0}"><span class="k">${esc(h.k)}</span><b>${hi(h.t, q)}</b><small>${esc(h.d || '')}</small></a></li>`).join('')
      : `<li class="none">Nothing found for “${esc(q)}”. Try a game name or a setting, like gyroscope.</li>`;
  };
  input.addEventListener('focus', loadIndex, { once: true });
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    const links = $$('a', list);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!links.length) return;
      e.preventDefault();
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((a, i) => a.setAttribute('aria-selected', i === sel));
      links[sel].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && links[sel]) {
      e.preventDefault();
      location.href = links[sel].href;
    } else if (e.key === 'Escape') {
      input.value = ''; list.innerHTML = '';
    }
  });
  document.addEventListener('click', (e) => { if (!root.contains(e.target)) list.innerHTML = ''; });
}
$$('.finder').forEach(bindFinder);

// the header search button and Ctrl/Cmd+K or / open the search dialog
const dlg = $('dialog.search');
const openSearch = () => {
  const hero = $('.hero .finder input');
  if (hero && hero.getBoundingClientRect().bottom > 70) { hero.focus(); return; }
  dlg?.showModal(); $('input', dlg)?.focus();
};
$('.search-btn')?.addEventListener('click', openSearch);
dlg?.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
addEventListener('keydown', (e) => {
  const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
  if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); openSearch(); }
});

// ---------------------------------------------------------------- filters: videos by game, guides by game + text
for (const bar of $$('[data-filter]')) {
  const target = $(bar.dataset.filter), text = $(bar.dataset.text || '#none');
  const apply = () => {
    const game = $('[aria-selected="true"]', bar)?.dataset.game || 'all';
    const q = norm(text?.value || '');
    let n = 0;
    for (const el of target.children) {
      const show = (game === 'all' ? !el.hasAttribute('data-extra') || bar.dataset.all === 'every' : el.dataset.game === game) && (!q || norm(el.textContent).includes(q));
      el.hidden = !show; n += show;
    }
    const none = $(bar.dataset.none || '#none');
    if (none) none.hidden = n > 0;
  };
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-game]');
    if (!b) return;
    $$('[data-game]', bar).forEach((x) => x.setAttribute('aria-selected', x === b));
    apply();
  });
  text?.addEventListener('input', apply);
  // ?game= preselects a filter (links from game tiles)
  const pre = new URLSearchParams(location.search).get('game');
  if (pre) $(`[data-game="${CSS.escape(pre)}"]`, bar)?.click();
}

// ---------------------------------------------------------------- settings glossary filter
const gq = $('#gq');
if (gq) {
  const items = $$('.gitem'), count = $('#gcount'), none = $('#gnone');
  const run = () => {
    const s = norm(gq.value.trim()); let n = 0;
    for (const el of items) { const hit = !s || norm(el.textContent).includes(s); el.hidden = !hit; n += hit; }
    for (const sec of $$('.gloss')) sec.hidden = !sec.querySelector('.gitem:not([hidden])');
    count.textContent = s ? `${n} of ${items.length}` : '';
    none.hidden = n > 0;
  };
  gq.addEventListener('input', run);
  const pre = new URLSearchParams(location.search).get('q');
  if (pre) { gq.value = pre; run(); }
}

// ---------------------------------------------------------------- guide contents: highlight the section being read
const toc = $$('.toc a');
if (toc.length && 'IntersectionObserver' in window) {
  const map = new Map(toc.map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { toc.forEach((a) => a.classList.remove('on')); map.get(e.target.id)?.classList.add('on'); }
  }, { rootMargin: '-80px 0px -70% 0px' });
  map.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
}

// ---------------------------------------------------------------- screen refresh-rate test (home page)
// counts animation frames for two seconds: the browser draws one per screen refresh, so the median gap gives the Hz
const hz = $('[data-hz]');
if (hz) {
  const run = $('[data-hz-run]', hz), val = $('[data-hz-val]', hz), msg = $('[data-hz-msg]', hz);
  const COMMON = [30, 48, 50, 60, 75, 90, 100, 120, 144, 165, 240];
  run.addEventListener('click', () => {
    run.disabled = true; run.textContent = 'Measuring… keep still';
    val.textContent = '…'; msg.textContent = 'Counting frames for two seconds.';
    const gaps = []; let last = 0; const end = performance.now() + 2000;
    const tick = (t) => {
      if (last) gaps.push(t - last);
      last = t;
      if (t < end) return requestAnimationFrame(tick);
      gaps.sort((a, b) => a - b);
      const raw = 1000 / gaps[Math.floor(gaps.length / 2)];
      const near = COMMON.find((c) => Math.abs(c - raw) / c < 0.06);
      const n = near || Math.round(raw);
      val.textContent = n;
      msg.innerHTML = n >= 115 ? `Your screen is showing ${n} frames a second. Set the game to 120 FPS if it offers it, and keep the phone cool so it holds.`
        : n >= 85 ? `Your screen is showing ${n} frames a second. Pick 90 FPS in game: more than that will not appear on this screen.`
        : `Your browser is drawing ${n} frames a second. If your phone has a 90 or 120 Hz screen, check the refresh setting and turn off battery saver, then test again. <a href="/guides/mobile-shooter-lag-fps-overheating-fix.html">Fix lag and FPS</a>`;
      run.disabled = false; run.textContent = 'Test again';
    };
    requestAnimationFrame(tick);
  });
}
