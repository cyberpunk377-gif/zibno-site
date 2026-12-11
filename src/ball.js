// The header logo: the Zibno Z on a glossy black ball that spins slowly, like a magic 8-ball.
// Drawn live on a small canvas (sphere maths per pixel, about 30k pixels a frame), so it is sharp on every screen
// and runs at the display's frame rate. Two Zs sit on opposite sides, so one is always coming round the front.
// It replaces the static SVG mark in the same 30x30 box, so nothing on the page moves.

const PTS = [[8.58, 3.5], [7.28, 14.46], [18.24, 15.03], [3.7, 29.85], [29.83, 36.5], [34.65, 25.99], [21.87, 25.77], [36.3, 10.49]];
const TURN_MS = 3000; // half a turn (one Z to the next) every 3 seconds

function texture(tw, th) {
  const c = document.createElement('canvas');
  c.width = tw; c.height = th;
  const g = c.getContext('2d');
  g.fillStyle = '#0f1012';
  g.fillRect(0, 0, tw, th);
  // the Z covers 62 degrees of longitude and 58 of latitude, centred on the front (and again on the back)
  for (const lon0 of [0.5, 0]) {
    const path = new Path2D();
    PTS.forEach(([x, y], i) => {
      const u = (lon0 + ((x - 20) / 20) * (62 / 360)) * tw;
      const v = (0.5 - ((20 - y) / 20) * (58 / 180)) * th;
      i ? path.lineTo(u, v) : path.moveTo(u, v);
    });
    path.closePath();
    g.lineJoin = 'round';
    g.lineWidth = tw * 0.007;
    g.strokeStyle = '#050505';
    g.stroke(path);
    g.fillStyle = '#00f0a7';
    g.fill(path);
    // the back Z straddles the seam: draw it shifted by a full width too
    if (lon0 === 0) { g.save(); g.translate(tw, 0); g.stroke(path); g.fill(path); g.restore(); }
  }
  return g.getImageData(0, 0, tw, th).data;
}

function start(mark) {
  const css = 30;
  const px = Math.min(96, Math.round(css * Math.max(2, devicePixelRatio || 1))); // at least 2x for smooth edges, capped so phones stay light
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  cv.className = 'mark ball';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.width = cv.style.height = css + 'px';
  const g = cv.getContext('2d');
  const img = g.createImageData(px, px);
  const out = img.data;
  const TW = 1024, TH = 512;
  const tex = texture(TW, TH);

  // per-pixel tables, worked out once: which pixels are on the ball, their latitude/longitude and lighting
  const n = px * px, idx = [], lon0 = [], row = [], shade = [], spec = [], rim = [], alpha = [];
  const c = (px - 1) / 2, r = px * 0.47;
  const L = [-0.45, 0.55, 0.7], ll = Math.hypot(...L);
  const lx = L[0] / ll, ly = L[1] / ll, lz = L[2] / ll;
  let hx = lx, hy = ly, hz = lz + 1; const hl = Math.hypot(hx, hy, hz); hx /= hl; hy /= hl; hz /= hl;
  for (let i = 0; i < n; i++) {
    const x = ((i % px) - c) / r, y = -(Math.floor(i / px) - c) / r, d2 = x * x + y * y;
    if (d2 > 1.02) continue;
    const z = Math.sqrt(Math.max(0, 1 - d2));
    idx.push(i);
    lon0.push(Math.atan2(x, z));
    row.push(Math.min(TH - 1, Math.max(0, Math.round((0.5 - Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI) * (TH - 1)))) * TW);
    const lam = Math.max(0, x * lx + y * ly + z * lz);
    shade.push(0.28 + 0.85 * lam);
    spec.push(Math.pow(Math.max(0, x * hx + y * hy + z * hz), 60) * 0.6 * 255);
    rim.push(Math.pow(1 - z, 3) * 0.35);
    alpha.push(Math.max(0, Math.min(1, (1 - Math.sqrt(d2)) * r + 0.5)) * 255);
  }
  const m = idx.length, TAU = Math.PI * 2;

  const draw = (t) => {
    const a = ((t % TURN_MS) / TURN_MS) * Math.PI;
    for (let k = 0; k < m; k++) {
      let lon = (lon0[k] - a + Math.PI) % TAU; if (lon < 0) lon += TAU;
      const s = (row[k] + Math.min(TW - 1, (lon / TAU) * TW | 0)) * 4, o = idx[k] * 4, sh = shade[k], sp = spec[k], rm = rim[k];
      out[o] = Math.min(255, tex[s] * sh + sp);
      out[o + 1] = Math.min(255, tex[s + 1] * sh + sp + rm * 240);
      out[o + 2] = Math.min(255, tex[s + 2] * sh + sp + rm * 167);
      out[o + 3] = alpha[k];
    }
    g.putImageData(img, 0, 0);
    requestAnimationFrame(draw);
  };
  mark.replaceWith(cv);
  requestAnimationFrame(draw);
}

const mark = document.querySelector('.top .logo .mark');
if (mark && document.createElement('canvas').getContext) start(mark);
