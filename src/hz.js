// The screen FPS test: used on the homepage (and any page with a [data-hz] block).
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------------------------------------------------------------- screen refresh-rate test (home page)
// the browser draws one animation frame per screen refresh, so the median gap between frames gives the Hz
const hz = $('[data-hz]');
if (hz) {
  const q = (k) => $(`[data-hz-${k}]`, hz);
  const run = q('run'), val = q('val'), arc = q('arc'), ft = q('ft'), st = q('st'), best = q('best'), msg = q('msg'), ball = q('ball');
  const COMMON = [30, 48, 50, 60, 75, 90, 100, 120, 144, 165, 240];
  const MS = 3000;
  const tiers = $$('[data-tier]', hz);
  const gauge = (n) => { arc.style.strokeDashoffset = 100 - Math.min(n / 144, 1) * 100; };
  const snap = (raw) => COMMON.find((c) => Math.abs(c - raw) / c < 0.06) || Math.round(raw);
  // the demo dot moves one step per frame, so it shows what this refresh rate looks like
  let x = 0, dir = 1;
  const demo = () => { const w = ball.parentElement.clientWidth - 14; x += dir * 4; if (x > w || x < 0) { dir = -dir; x = Math.max(0, Math.min(x, w)); } ball.style.transform = `translateX(${x}px)`; requestAnimationFrame(demo); };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(demo);
  run.addEventListener('click', () => {
    run.disabled = true; hz.classList.add('busy'); hz.classList.remove('done');
    tiers.forEach((t) => t.classList.remove('on', 'hit'));
    [ft, st, best].forEach((e) => { e.textContent = '…'; });
    msg.textContent = 'Measuring… keep the page still.';
    const gaps = []; let last = 0; const t0 = performance.now();
    const tick = (t) => {
      if (last) gaps.push(t - last);
      last = t;
      const p = Math.min((t - t0) / MS, 1);
      run.style.setProperty('--p', p);
      if (gaps.length > 10) { const live = snap(1000 / [...gaps].sort((a, b) => a - b)[gaps.length >> 1]); val.textContent = live; gauge(live); }
      if (p < 1) return requestAnimationFrame(tick);
      const sorted = [...gaps].sort((a, b) => a - b);
      const med = sorted[sorted.length >> 1];
      const n = snap(1000 / med);
      const steady = gaps.filter((g) => Math.abs(g - med) < med * 0.25).length / gaps.length;
      const pick = [144, 120, 90, 60, 30].find((c) => n >= c * 0.95) || 30;
      val.textContent = n; gauge(n);
      ft.textContent = `${med.toFixed(1)} ms`;
      st.textContent = `${Math.round(steady * 100)}%`;
      best.textContent = `${pick} FPS`;
      tiers.forEach((t) => { const v = +t.dataset.tier; t.classList.toggle('on', v <= pick); t.classList.toggle('hit', v === pick); });
      msg.innerHTML = (n >= 115 ? 'Great screen. Pick 120 FPS in games that offer it, and keep your phone cool so it can hold it.'
        : n >= 85 ? `Pick 90 FPS in game. Anything above ${n} will not show on this screen, it only heats the phone.`
        : `Your browser is drawing ${n} frames a second. If your phone has a 90 or 120 Hz screen, set the refresh rate to high and turn off battery saver, then test again.`)
        + (steady < 0.85 ? ' Some frames were late: close other apps and test again.' : '')
        + ' <a href="/guides/mobile-shooter-lag-fps-overheating-fix.html">Fix lag and FPS</a>';
      hz.classList.remove('busy'); hz.classList.add('done');
      run.disabled = false; run.querySelector('span').textContent = 'Test again'; run.style.setProperty('--p', 0);
    };
    requestAnimationFrame(tick);
  });
}
