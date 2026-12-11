// Game screen translator: upload, drop or paste a Chinese game screenshot, get it back with English labels drawn on top.
// The picture goes to the server endpoint named in <meta name="translate-api"> (worker/translate.js),
// which asks the vision model and returns {"items":[{"zh","en","box":[x0,y0,x1,y1]}]} with boxes on a 0-1000 scale.
// No API key is ever in this file or in the browser.

// ---------------------------------------------------------------- layout engine (from the Game screen translator artifact)
const T2E = (() => {
  const D = (p, i, c) => { const a = p[i] - c[0], b = p[i + 1] - c[1], d = p[i + 2] - c[2]; return Math.sqrt(a * a + b * b + d * d); };
  const med = (a) => { if (!a.length) return [0, 0, 0]; return [0, 1, 2].map((k) => a.map((c) => c[k]).sort((x, y) => x - y)[a.length >> 1]); };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const px = (P, W, x, y) => { const i = (y * W + x) * 4; return [P[i], P[i + 1], P[i + 2]]; };
  // side colours just outside rect r: median of a 3px strip, smoothed
  function sides(P, W, H, r) {
    const [x0, y0, x1, y1] = r, L = [], R = [], T = [], B = [];
    for (let y = y0; y <= y1; y++) { const a = [], b = []; for (let k = 1; k <= 3; k++) { a.push(px(P, W, cl(x0 - k, 0, W - 1), y)); b.push(px(P, W, cl(x1 + k, 0, W - 1), y)); } L.push(med(a)); R.push(med(b)); }
    for (let x = x0; x <= x1; x++) { const a = [], b = []; for (let k = 1; k <= 3; k++) { a.push(px(P, W, x, cl(y0 - k, 0, H - 1))); b.push(px(P, W, x, cl(y1 + k, 0, H - 1))); } T.push(med(a)); B.push(med(b)); }
    const sm = (A, n) => A.map((_, i) => { const s = [0, 0, 0]; let c = 0; for (let j = Math.max(0, i - n); j <= Math.min(A.length - 1, i + n); j++) { for (let k = 0; k < 3; k++) s[k] += A[j][k]; c++; } return s.map((v) => v / c); });
    return { L: sm(L, 3), R: sm(R, 3), T: sm(T, 3), B: sm(B, 3) };
  }
  function bgAt(S, r, x, y) {
    const [x0, y0, x1, y1] = r, i = y - y0, j = x - x0;
    const wl = 1 / (x - x0 + 1), wr = 1 / (x1 - x + 1), wt = 1 / (y - y0 + 1), wb = 1 / (y1 - y + 1), s = wl + wr + wt + wb;
    return [0, 1, 2].map((k) => (S.L[i][k] * wl + S.R[i][k] * wr + S.T[j][k] * wt + S.B[j][k] * wb) / s);
  }
  function segs(cnt, min, gap) { const out = []; let s = -1, last = -1; cnt.forEach((c, i) => { if (c >= min) { if (s < 0) s = i; else if (i - last > gap) { out.push([s, last]); s = i; } last = i; } }); if (s >= 0) out.push([s, last]); return out; }
  // tighten a rough box onto the actual text pixels
  function refine(P, W, H, b) {
    const [x0, y0, x1, y1] = b; const h = Math.max(6, y1 - y0), m = Math.round(Math.max(4, h * 0.45));
    const r = [cl(Math.round(x0 - m), 1, W - 2), cl(Math.round(y0 - m * 0.8), 1, H - 2), cl(Math.round(x1 + m), 1, W - 2), cl(Math.round(y1 + m * 0.8), 1, H - 2)];
    if (r[2] - r[0] < 4 || r[3] - r[1] < 4) return null;
    const S = sides(P, W, H, r), rw = r[2] - r[0] + 1, rh = r[3] - r[1] + 1, mark = new Uint8Array(rw * rh), rows = new Array(rh).fill(0);
    for (let y = r[1]; y <= r[3]; y++) for (let x = r[0]; x <= r[2]; x++) { if (D(P, (y * W + x) * 4, bgAt(S, r, x, y)) > 62) { mark[(y - r[1]) * rw + x - r[0]] = 1; rows[y - r[1]]++; } }
    const cy = (y0 + y1) / 2 - r[1], cx0 = x0 - r[0], cx1 = x1 - r[0];
    for (let k = 0; k < rh; k++) if (rows[k] > rw * 0.85) rows[k] = 0;
    const rs = segs(rows, Math.max(2, rw * 0.02), Math.max(1, h * 0.25)).filter((s) => s[1] >= cy - h * 0.45 && s[0] <= cy + h * 0.45);
    if (!rs.length) return null;
    const ry = [Math.min(...rs.map((s) => s[0])), Math.max(...rs.map((s) => s[1]))];
    const c2 = new Array(rw).fill(0), c3 = new Array(rw).fill(0); let mr = 0;
    for (let y = 0; y < rh; y++) { const inR = y >= ry[0] && y <= ry[1]; if (!inR) mr++; for (let x = 0; x < rw; x++) (inR ? c2 : c3)[x] += mark[y * rw + x]; }
    for (let x = 0; x < rw; x++) if (mr && c3[x] > mr * 0.6) c2[x] = 0;
    const cs = segs(c2, Math.max(1, (ry[1] - ry[0]) * 0.06), Math.max(2, h * 0.45)).filter((s) => s[1] >= cx0 && s[0] <= cx1);
    if (!cs.length) return null;
    const nb = [r[0] + Math.min(...cs.map((s) => s[0])), r[1] + ry[0], r[0] + Math.max(...cs.map((s) => s[1])), r[1] + ry[1]];
    const A = (q) => (q[2] - q[0] + 1) * (q[3] - q[1] + 1), ix = Math.max(0, Math.min(nb[2], x1) - Math.max(nb[0], x0)), iy = Math.max(0, Math.min(nb[3], y1) - Math.max(nb[1], y0));
    const ratio = A(nb) / A(b); if (ratio < 0.3 || ratio > 2.6 || ix * iy < 0.25 * Math.min(A(nb), A(b))) return null;
    const ow = x1 - x0 + 1, oh = y1 - y0 + 1, nw = nb[2] - nb[0] + 1, nh = nb[3] - nb[1] + 1;
    if (nw < ow * 0.55 || nw > ow * 1.25) { nb[0] = x0; nb[2] = x1; }
    if (nh < oh * 0.55 || nh > oh * 1.25) { nb[1] = y0; nb[3] = y1; }
    if (nb[3] - nb[1] < 5) return null;
    return nb.map(Math.round);
  }
  function textColor(P, W, H, r) {
    const S = sides(P, W, H, r), d = [];
    for (let y = r[1]; y <= r[3]; y++) for (let x = r[0]; x <= r[2]; x++) { const bg = bgAt(S, r, x, y), i = (y * W + x) * 4; d.push([D(P, i, bg), P[i], P[i + 1], P[i + 2]]); }
    d.sort((a, b) => b[0] - a[0]); const top = d.slice(0, Math.max(1, (d.length * 0.12) | 0));
    return [1, 2, 3].map((k) => top.reduce((s, v) => s + v[k], 0) / top.length);
  }
  function wrap2(t, meas) { const w = t.split(' '); if (w.length < 2) return null; let best = null; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), m = Math.max(meas(a), meas(b)); if (!best || m < best.m) best = { m, l: [a, b] }; } return best; }
  function colOk(P, W, x, y0, y1, bg) { let n = 0, ok = 0; for (let y = y0; y <= y1; y++) { n++; if (D(P, (y * W + x) * 4, bg) < 48) ok++; } return ok >= n * 0.9; }
  // items: [{zh, en, box:[x0,y0,x1,y1] in px}] ; meas(text) = width at font size 1
  function plan(P, W, H, items, meas) {
    const orig = items.map((it) => it.box.map(Math.round)), boxes = orig.map((b) => refine(P, W, H, b) || b);
    const rows = items.map((it, i) => {
      const [x0, y0, x1, y1] = boxes[i], w = x1 - x0 + 1, h = y1 - y0 + 1; if (w < 3 || h < 4) return null;
      const n = [...String(it.zh).replace(/\s/g, '')].length || 1, zl = Math.max(1, Math.min(3, Math.round(Math.sqrt((n * h) / w))));
      const col = textColor(P, W, H, [x0, y0, x1, y1]);
      let lines = [it.en], m = meas(it.en), cap;
      if (zl >= 2) { const t = wrap2(it.en, meas); if (t) { lines = t.l; m = t.m; } cap = (h / (lines.length * 1.12)) * 0.95; } else cap = h * 0.78;
      // room to the sides: grow over pixels that look like the label's own background, never into another label
      const S = sides(P, W, H, [x0, y0, x1, y1]), bl = med(S.L), br = med(S.R);
      let lo = x0, hi = x1; const need = m * cap;
      if (need > w) {
        let limL = 1, limR = W - 2;
        boxes.forEach((o, j) => { if (j == i || o[3] < y0 - 2 || o[1] > y1 + 2) return; if (o[2] < x0) limL = Math.max(limL, Math.ceil((o[2] + x0) / 2) + 1); if (o[0] > x1) limR = Math.min(limR, Math.floor((o[0] + x1) / 2) - 1); });
        const ext = (need - w) / 2 + 2;
        for (let x = x0 - 1; x >= Math.max(limL, x0 - ext * 1.6); x--) { if (!colOk(P, W, x, y0, y1, bl)) break; lo = x; }
        for (let x = x1 + 1; x <= Math.min(limR, x1 + ext * 1.6); x++) { if (!colOk(P, W, x, y0, y1, br)) break; hi = x; }
        // don't drift too far from where the original text sat
        const c = (x0 + x1) / 2, maxOff = w * 0.35 + h * 0.5; const mid = (lo + hi) / 2;
        if (Math.abs(mid - c) > maxOff) { const half = Math.min(c - lo, hi - c) + maxOff; lo = Math.round(Math.max(lo, c - half)); hi = Math.round(Math.min(hi, c + half)); }
      }
      const size = Math.min(cap, ((hi - lo + 1) * 0.96) / m);
      return { en: it.en, lines, m, size, color: col, lo, hi, y0, y1, h, o: orig[i], rb: boxes[i], cx: (lo + hi) / 2, cy: (y0 + y1) / 2 };
    });
    // same row, same height: same font size, so menus look even
    rows.forEach((a) => { if (!a) return; const s = rows.filter((b) => b && Math.abs(b.cy - a.cy) < a.h * 0.35 && Math.abs(b.h - a.h) < a.h * 0.25 && b.lines.length == a.lines.length).map((b) => b.size).sort((x, y) => x - y); a.gsize = Math.min(a.size, s[s.length >> 1]); });
    // labels side by side must not run into each other: split at the gap between their texts
    const R = rows.filter(Boolean); R.forEach((a) => { a.size = a.gsize; });
    for (let k = 0; k < 3; k++) R.forEach((a) => R.forEach((b) => {
      if (a === b || a.cx >= b.cx || b.y0 > a.y1 || a.y0 > b.y1) return;
      const ra = a.cx + (a.m * a.size) / 2, lb = b.cx - (b.m * b.size) / 2; if (ra <= lb - 2) return;
      const cut = (a.o[2] + b.o[0]) / 2; a.size = Math.min(a.size, Math.max(4, ((cut - 1 - a.cx) * 2) / a.m)); b.size = Math.min(b.size, Math.max(4, ((b.cx - cut - 1) * 2) / b.m));
    }));
    return R;
  }
  // readable mode: a solid dark tag behind white text, never smaller than minS, covering the Chinese, nudged apart so tags never overlap
  function pills(out, W, H, meas) {
    const minS = Math.max(12, Math.min(W, H * 2.2) / 72);
    const P = out.map((a) => {
      const o = a.o, rb = a.rb, bw = o[2] - o[0]; let lines = a.lines; const s = Math.max(a.size, minS);
      let m = Math.max(...lines.map(meas));
      if (lines.length == 1 && m * s > Math.max(bw * 2.4, minS * 7)) { const t = wrap2(a.en, meas); if (t) { lines = t.l; m = t.m; } }
      const lh = s * 1.15, px = s * 0.4, py = s * 0.2, tw = m * s, th = lines.length * lh;
      const pad = Math.max(2, a.h * 0.12);
      const cx = (Math.min(o[0], rb[0]) + Math.max(o[2], rb[2])) / 2, cy = (Math.min(o[1], rb[1]) + Math.max(o[3], rb[3])) / 2;
      const x0 = Math.min(cx - tw / 2 - px, Math.min(o[0], rb[0]) - pad), x1 = Math.max(cx + tw / 2 + px, Math.max(o[2], rb[2]) + pad);
      const y0 = Math.min(cy - th / 2 - py, Math.min(o[1], rb[1]) - pad), y1 = Math.max(cy + th / 2 + py, Math.max(o[3], rb[3]) + pad);
      const cov = [Math.min(o[0], rb[0]) - pad, Math.min(o[1], rb[1]) - pad, Math.max(o[2], rb[2]) + pad, Math.max(o[3], rb[3]) + pad];
      return { lines, size: s, lh, x0, y0, x1, y1, cov };
    });
    const fit = (p) => { const w = p.x1 - p.x0, h = p.y1 - p.y0; if (p.x0 < 0) { p.x0 = 0; p.x1 = w; } if (p.x1 > W) { p.x1 = W; p.x0 = W - w; } if (p.y0 < 0) { p.y0 = 0; p.y1 = h; } if (p.y1 > H) { p.y1 = H; p.y0 = H - h; } };
    P.forEach(fit);
    for (let k = 0; k < 8; k++) for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j];
      const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + 2, oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + 2; if (ox <= 0 || oy <= 0) continue;
      const sameRow = Math.abs(a.y0 + a.y1 - (b.y0 + b.y1)) / 2 < Math.min(a.y1 - a.y0, b.y1 - b.y0) * 0.5;
      if (sameRow || ox < oy) { const d = ox / 2, s = a.x0 + a.x1 < b.x0 + b.x1 ? 1 : -1; a.x0 -= d * s; a.x1 -= d * s; b.x0 += d * s; b.x1 += d * s; }
      else { const d = oy / 2, s = a.y0 + a.y1 < b.y0 + b.y1 ? 1 : -1; a.y0 -= d * s; a.y1 -= d * s; b.y0 += d * s; b.y1 += d * s; }
      fit(a); fit(b);
    }
    P.forEach((p) => { p.cx = (p.x0 + p.x1) / 2; p.cy = (p.y0 + p.y1) / 2; });
    return P;
  }
  return { plan, pills };
})();

// ---------------------------------------------------------------- page
const $ = (id) => document.getElementById(id);
const app = $('tr-app'), stage = $('tr-stage'), up = $('tr-up'), cs = $('tr-src'), ct = $('tr-out');
const API = document.querySelector('meta[name="translate-api"]')?.content || '/api/translate';
const FONT = "'Inter Variable', Inter, system-ui, sans-serif";
const fontReady = document.fonts?.load ? Promise.race([document.fonts.load(`700 40px ${FONT}`), new Promise((r) => setTimeout(r, 3000))]).catch(() => {}) : Promise.resolve();
let ctl = null, shown = null; // shown = the result on screen: { items, id }
const FORCE_DEVICE = new URLSearchParams(location.search).get('mode') === 'device'; // ?mode=device skips Fast mode (for testing)
const MODES = { fast: 'Fast mode', device: 'On-device mode' };

const say = (t) => { const m = $('tr-msg'); m.textContent = t || ''; m.classList.toggle('on', !!t); };
ct.addEventListener('click', () => stage.classList.toggle('orig'));
cs.addEventListener('click', () => stage.classList.remove('orig'));

const ERR = {
  rate_limited: 'The translator is busy right now. Wait a few seconds and try again.',
  quota: 'Today\'s free translations are used up. Please try again tomorrow. Your History still works.',
  too_large: 'That picture is too big. Use a screenshot under 8 MB.',
  bad_image: 'That file could not be read. Use a PNG, JPG or WebP screenshot.',
  not_configured: 'The translator is not switched on yet. Please check back soon.',
  upstream: 'The translator could not read this picture. Try again, or try a clearer screenshot.',
  network: 'Could not reach the translator. Check your connection and try again.',
  device: 'The translator could not start on this device. Check your connection and try again.',
};

// The labels are laid out on the screenshot's own pixels, but drawn on a bigger canvas, so the English stays sharp
// on small screenshots: at least the picture's on-screen size times the screen's pixel density, and at least 1080 px
// on the short side (that is also the size "Save image" downloads). Capped at 4096 px on the long side.
function outScale(W, H) {
  const dpr = Math.min(3, window.devicePixelRatio || 1), shownW = $('tr-pic').clientWidth || W;
  const s = Math.max(1, (shownW * dpr) / W, 1080 / Math.min(W, H));
  return Math.min(s, 4096 / Math.max(W, H));
}

function paint(items) {
  const W = cs.width, H = cs.height, S = outScale(W, H);
  const id = cs.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H);
  ct.width = Math.round(W * S); ct.height = Math.round(H * S);
  const x = ct.getContext('2d');
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(cs, 0, 0, ct.width, ct.height);
  x.setTransform(ct.width / W, 0, 0, ct.height / H, 0, 0); // from here on, draw in the screenshot's own pixels
  x.font = `700 100px ${FONT}`; const cache = {}; const meas = (t) => (cache[t] ??= x.measureText(t).width / 100);
  const its = items.map((o) => ({ zh: o.zh, en: o.en, box: [(o.box[0] * W) / 1000, (o.box[1] * H) / 1000, (o.box[2] * W) / 1000, (o.box[3] * H) / 1000] }));
  let tags = []; try { tags = T2E.pills(T2E.plan(id.data, W, H, its, meas), W, H, meas); } catch (e) { console.error(e); }
  const rr = (r, s) => { x.beginPath(); x.roundRect ? x.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], s * 0.28) : x.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); };
  // first cover every original label, then draw the tags on top
  x.fillStyle = 'rgba(18,18,24,.94)';
  for (const p of tags) { rr(p.cov, p.size); x.fill(); }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const p of tags) {
    rr([p.x0, p.y0, p.x1, p.y1], p.size); x.fillStyle = 'rgba(18,18,24,.94)'; x.fill();
    x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = Math.max(1 / S, p.size * 0.06); x.stroke();
    x.font = `700 ${p.size.toFixed(2)}px ${FONT}`; x.fillStyle = '#fff';
    const n = p.lines.length; p.lines.forEach((l, k) => x.fillText(l, p.cx, p.cy - (p.lh * n) / 2 + p.lh * k + p.lh / 2 + p.size * 0.04));
  }
}

const blob = (c, type, q) => new Promise((res) => c.toBlob(res, type, q));
const scaled = (w, h, k) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(cs.width * k)); c.height = Math.max(1, Math.round(cs.height * k)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cs, 0, 0, c.width, c.height); return c; };

// what gets uploaded: the screenshot at 1600 px on its long side as JPEG. Small screenshots are enlarged (up to 2x)
// so tiny menu text is easier for the model to read; the boxes come back on the 0-1000 scale either way.
const upload = () => blob(scaled(cs.width, cs.height, Math.min(2, 1600 / Math.max(cs.width, cs.height))), 'image/jpeg', 0.9);

const clean = (r) => (Array.isArray(r?.items) ? r.items : []).map((o) => {
  let b = Array.isArray(o.box) ? o.box.map(Number) : [];
  if (b.length !== 4 || b.some((v) => !isFinite(v))) return null;
  b = b.map((v) => Math.max(0, Math.min(1000, v)));
  if (b[2] < b[0]) [b[0], b[2]] = [b[2], b[0]];
  if (b[3] < b[1]) [b[1], b[3]] = [b[3], b[1]];
  return { zh: String(o.zh ?? ''), en: String(o.en ?? '').trim(), box: b };
}).filter((o) => o && o.zh && o.en);

async function show(items, id, mode) {
  await fontReady; paint(items); app.classList.add('done'); shown = { items, id };
  const tag = $('tr-mode'); tag.textContent = MODES[mode] || ''; tag.hidden = !MODES[mode];
  tag.title = mode === 'device' ? 'Read and translated right here in your browser.' : 'Translated by the online AI.';
  // wide screenshots keep a readable size on phones and scroll sideways inside the frame
  document.querySelector('.tr-hint').textContent = stage.scrollWidth > stage.clientWidth + 4 ? 'Swipe sideways to see the whole screen. Tap it to see the original.' : 'Tap the picture to see the original.';
  markCurrent();
}

const statusText = (t) => { stage.querySelector('.tr-status span:last-child').textContent = t; };
const FAST_WAIT = 10000; // Fast mode gets this long, then on-device mode takes over

// Fast mode: the server's vision model. Returns the labels, or null when it is busy, slow, out of quota or unreachable.
async function fast(my) {
  const body = await upload();
  const timer = setTimeout(() => { my.timedOut = true; my.abort(); }, FAST_WAIT);
  try {
    const res = await fetch(API, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body, signal: my.signal });
    const r = await res.json().catch(() => ({ error: 'upstream' }));
    if (!res.ok || r.error) { console.info('fast mode unavailable:', r.error || res.status); return null; }
    return clean(r);
  } catch (e) { if (my.timedOut) console.info('fast mode too slow, switching'); return null; }
  finally { clearTimeout(timer); }
}

// On-device mode: everything in this browser (src/ondevice.js), loaded only the first time it is needed
let device = null;
async function onDevice(my) {
  const mb = (b) => (b / 1e6).toFixed(b < 1e7 ? 1 : 0);
  device ??= import('./ondevice.js').catch((e) => { device = null; throw e; });
  const m = await device;
  return m.translateOnDevice(cs, (p) => {
    if (ctl !== my) return;
    if (p.stage === 'download') statusText(p.cached ? 'Starting on-device mode…' : `Setting up on-device mode, first time only: ${mb(p.done)} of ${mb(p.total)} MB`);
    else if (p.stage === 'start') statusText('Starting on-device mode…');
    else if (p.stage === 'read') statusText(p.total ? `Reading the text on your device: ${p.done} of ${p.total}` : 'Reading the text on your device…');
    else if (p.stage === 'mt') statusText(`Loading the on-device translator (about ${Math.round(p.total / 1e6)} MB the first time): ${Math.min(99, Math.round((p.done / p.total) * 100))}%`);
    else if (p.stage === 'translate') statusText('Translating on your device…');
  });
}

async function run() {
  ctl?.abort(); ctl = new AbortController(); const my = ctl;
  app.classList.remove('done'); stage.classList.remove('orig'); ct.width = ct.height = 0; shown = null; markCurrent();
  stage.classList.add('busy'); say(''); statusText('Translating…');
  try {
    let mode = 'fast', items = FORCE_DEVICE ? null : await fast(my);
    if (ctl !== my) return;
    if (!items) { mode = 'device'; statusText('Switching to on-device mode…'); items = clean({ items: await onDevice(my) }); }
    if (ctl !== my) return;
    if (!items.length) return say('No Chinese text found in this screenshot.');
    await show(items, null, mode);
    const mine = shown, saved = await remember(items, mode).catch(() => null);
    if (shown === mine && mine) { mine.id = saved; markCurrent(); }
  } catch (e) { console.error(e); if (ctl === my) say(ERR.device); }
  finally { if (ctl === my) stage.classList.remove('busy'); }
}

function load(b) {
  app.classList.add('has'); up.querySelector('b').textContent = 'Upload another';
  const k = Math.min(1, 2400 / Math.max(b.width, b.height)); cs.width = Math.round(b.width * k); cs.height = Math.round(b.height * k);
  $('tr-pic').style.minWidth = cs.width > cs.height * 1.2 ? '760px' : '';
  cs.getContext('2d').drawImage(b, 0, 0, cs.width, cs.height); b.close?.();
}

async function take(f) {
  if (!f || !/^image\//.test(f.type)) return say('Please choose an image file.');
  if (f.size > 20e6) return say(ERR.too_large);
  let b; try { b = await createImageBitmap(f); } catch { return say(ERR.bad_image); }
  load(b); run();
}

// X: put the screenshot away and go back to the upload card
function close() {
  ctl?.abort(); ctl = null; shown = null;
  app.classList.remove('has', 'done'); stage.classList.remove('busy', 'orig'); ct.width = ct.height = 0;
  up.querySelector('b').textContent = 'Upload screenshot'; say(''); markCurrent();
  app.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
$('tr-x').onclick = close;
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && app.classList.contains('has') && !document.querySelector('dialog[open]')) close(); });

$('tr-save').onclick = async () => {
  const b = await blob(ct, 'image/png'); if (!b) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'zibno-translated-screenshot.png';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};

$('tr-file').onchange = (e) => { take(e.target.files[0]); e.target.value = ''; };
up.addEventListener('dragover', (e) => { e.preventDefault(); up.classList.add('over'); });
up.addEventListener('dragleave', () => up.classList.remove('over'));
up.addEventListener('drop', (e) => { e.preventDefault(); up.classList.remove('over'); take(e.dataTransfer.files[0]); });
document.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find((f) => /^image\//.test(f.type)); if (f) take(f); });

// ---------------------------------------------------------------- history: kept in this browser only (IndexedDB), never uploaded
// Each entry: the screenshot (JPEG, at most 1600 px long side), a small thumbnail and the English labels,
// so reopening one redraws it right here without asking the AI again. Newest first, at most 20.
const KEEP = 20;
let dbp = null;
const db = () => (dbp ??= new Promise((res, rej) => {
  const q = indexedDB.open('zibno-translator', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('shots', { keyPath: 'id', autoIncrement: true });
  q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
}));
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('shots', mode), s = t.objectStore('shots'); let out; const r = fn(s); if (r) r.onsuccess = () => { out = r.result; }; t.oncomplete = () => res(out); t.onerror = t.onabort = () => rej(t.error); }); };
const all = () => tx('readonly', (s) => s.getAll()).then((a) => (a || []).sort((x, y) => y.t - x.t));

async function remember(items, mode) {
  const big = Math.max(cs.width, cs.height);
  const img = await blob(scaled(cs.width, cs.height, Math.min(1, 1600 / big)), 'image/jpeg', 0.88);
  const thumb = await blob(scaled(cs.width, cs.height, Math.min(1, 360 / cs.width)), 'image/jpeg', 0.78);
  const id = await tx('readwrite', (s) => s.add({ t: Date.now(), img, thumb, items, mode, labels: items.slice(0, 4).map((o) => o.en).join(' · ') }));
  const list = await all();
  if (list.length > KEEP) await tx('readwrite', (s) => { list.slice(KEEP).forEach((o) => s.delete(o.id)); });
  renderHist();
  return id;
}

let urls = [];
const XSVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const when = (t) => { const d = new Date(t), now = new Date(); const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === now.toDateString() ? `Today, ${time}` : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${time}`; };

async function renderHist() {
  let list = []; try { list = await all(); } catch { return; } // private mode or storage blocked: no history, the tool still works
  urls.forEach(URL.revokeObjectURL); urls = [];
  const ul = $('tr-hlist'); ul.textContent = '';
  $('tr-hist').hidden = !list.length;
  for (const o of list) {
    const li = document.createElement('li'), b = document.createElement('button'), im = document.createElement('img'), sp = document.createElement('span'), em = document.createElement('em'), del = document.createElement('button');
    const u = URL.createObjectURL(o.thumb); urls.push(u);
    b.type = 'button'; b.className = 'tr-open'; b.dataset.id = o.id; b.setAttribute('aria-label', `Open the translation from ${when(o.t)}`);
    im.src = u; im.alt = ''; im.loading = 'lazy';
    sp.textContent = when(o.t); em.textContent = o.labels || `${o.items.length} labels`; sp.append(em);
    b.append(im, sp); b.onclick = () => reopen(o.id);
    del.type = 'button'; del.className = 'tr-del'; del.innerHTML = XSVG; del.setAttribute('aria-label', `Delete the translation from ${when(o.t)}`);
    del.onclick = async () => { await tx('readwrite', (s) => { s.delete(o.id); }); if (shown?.id === o.id) shown.id = null; renderHist(); };
    li.append(b, del); ul.append(li);
  }
  markCurrent();
}
function markCurrent() { document.querySelectorAll('.tr-open').forEach((b) => b.toggleAttribute('aria-current', !!shown?.id && +b.dataset.id === shown.id)); }

async function reopen(id) {
  const o = await tx('readonly', (s) => s.get(id)); if (!o) return renderHist();
  ctl?.abort(); ctl = null; say(''); stage.classList.remove('busy', 'orig');
  let b; try { b = await createImageBitmap(o.img); } catch { return say(ERR.bad_image); }
  load(b); await show(o.items, id, o.mode);
  app.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

$('tr-clear').onclick = async () => {
  if (!confirm('Delete all saved translations from this browser?')) return;
  await tx('readwrite', (s) => { s.clear(); }); if (shown) shown.id = null; renderHist();
};
renderHist();
