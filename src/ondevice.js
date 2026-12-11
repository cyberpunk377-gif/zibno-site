// On-device mode of the screen translator: everything runs in the visitor's browser, free, with no server.
//   1. Read the Chinese text and where it sits: PaddleOCR PP-OCRv4 (detection + recognition) on onnxruntime-web.
//   2. Translate each label: the game-terms dictionary first, then Chrome's built-in translator if the browser
//      has one, then a small Chinese->English model (Opus-MT, through transformers.js) for whatever is left.
// Files load only the first time this mode is needed and stay cached in the browser for next time.
// Returns the same shape the server gives: [{ zh, en, box: [x0, y0, x1, y1] on 0-1000 }].
import * as ort from 'onnxruntime-web/webgpu';
import { lookup } from './game-terms.js';

const ORT_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ort.env.versions.web}/dist/`;
const OCR_CDN = 'https://cdn.jsdelivr.net/npm/@gutenye/ocr-models@1.4.2/assets/';
const FILES = {
  wasm: { url: `${ORT_CDN}ort-wasm-simd-threaded.wasm`, mb: 14.3 },
  det: { url: `${OCR_CDN}ch_PP-OCRv4_det_infer.onnx`, mb: 4.8 },
  rec: { url: `${OCR_CDN}ch_PP-OCRv4_rec_infer.onnx`, mb: 10.8 },
  keys: { url: `${OCR_CDN}ppocr_keys_v1.txt`, mb: 0.03 },
};
export const OCR_MB = Math.round(Object.values(FILES).reduce((s, f) => s + f.mb, 0));
export const MT_MB = 113;
// The downloaded files are kept in IndexedDB, not the Cache API: some Chrome builds refuse Cache API writes
// ("Entry already exists" on an empty cache), and then every visit would download everything again.
let fdb = null;
const filesDB = () => (fdb ??= new Promise((res, rej) => {
  const q = indexedDB.open('zibno-ondevice', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('files');
  q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
}));
const idb = async (mode, fn) => { const d = await filesDB(); return new Promise((res, rej) => { const t = d.transaction('files', mode); const r = fn(t.objectStore('files')); t.oncomplete = () => res(r?.result); t.onerror = t.onabort = () => rej(t.error); }); };
const keyOf = (req) => (typeof req === 'string' ? req : req.url);
// the Web Cache API's match/put, backed by IndexedDB: used for our files and handed to transformers.js
export const fileCache = {
  async match(req) {
    const v = await idb('readonly', (s) => s.get(keyOf(req))).catch(() => null);
    return v ? new Response(v.blob, { headers: { 'content-type': v.type || 'application/octet-stream', 'content-length': String(v.blob.size) } }) : undefined;
  },
  async put(req, res) {
    const blob = await res.blob();
    await idb('readwrite', (s) => s.put({ blob, type: res.headers.get('content-type') || '' }, keyOf(req))).catch((e) => console.info('could not keep', keyOf(req), e?.name));
  },
};

// one fetch, from the cache when we have it, with progress in bytes
async function getFile(f, onBytes) {
  const hit = await fileCache.match(f.url);
  if (hit) { const b = await hit.arrayBuffer(); onBytes(b.byteLength, true); return b; }
  const res = await fetch(f.url);
  if (!res.ok || !res.body) throw new Error(`download ${res.status}`);
  const reader = res.body.getReader(), chunks = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); n += value.length; onBytes(n, false); }
  const out = new Uint8Array(n); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  await fileCache.put(f.url, new Response(out, { headers: { 'content-type': res.headers.get('content-type') || 'application/octet-stream' } }));
  navigator.storage?.persist?.().catch(() => {});
  return out.buffer;
}

let ocrReady = null;
function loadOCR(progress) {
  return (ocrReady ??= (async () => {
    const got = {}, total = Object.values(FILES).reduce((s, f) => s + f.mb, 0) * 1e6;
    let cached = true;
    const tick = () => progress?.({ stage: 'download', done: Object.values(got).reduce((a, b) => a + b, 0), total, cached });
    const [wasm, det, rec, keys] = await Promise.all(Object.entries(FILES).map(([k, f]) => getFile(f, (b, c) => { got[k] = b; cached &&= c; tick(); })));
    ort.env.wasm.wasmBinary = wasm;
    ort.env.wasm.wasmPaths = { mjs: `${ORT_CDN}ort-wasm-simd-threaded.mjs` }; // no "wasm" key: transformers.js then reuses this runtime as is
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
    progress?.({ stage: 'start' });
    const opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    const s = { det: await ort.InferenceSession.create(new Uint8Array(det), opt), rec: await ort.InferenceSession.create(new Uint8Array(rec), opt) };
    s.keys = new TextDecoder().decode(keys).split(/\r?\n/).filter((l, i, a) => l.length || i < a.length - 1);
    return s;
  })().catch((e) => { ocrReady = null; throw e; }));
}

// ---------------------------------------------------------------- text detection (DB) on a picture scaled to 960 px
function detectBoxes(s, src) {
  return (async () => {
    const W = src.width, H = src.height, k = 960 / Math.max(W, H);
    const w = Math.max(32, Math.round((W * k) / 32) * 32), h = Math.max(32, Math.round((H * k) / 32) * 32);
    const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data, n = w * h, x = new Float32Array(3 * n);
    const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
    for (let i = 0; i < n; i++) for (let ch = 0; ch < 3; ch++) x[ch * n + i] = (px[i * 4 + ch] / 255 - mean[ch]) / std[ch];
    const out = await s.det.run({ [s.det.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, h, w]) });
    const prob = out[s.det.outputNames[0]].data;
    // connected regions above 0.3, scored by their mean probability, grown like PaddleOCR's unclip (ratio 1.5)
    const seen = new Uint8Array(n), boxes = [], stack = [];
    for (let i = 0; i < n; i++) {
      if (seen[i] || prob[i] < 0.3) continue;
      let x0 = w, y0 = h, x1 = 0, y1 = 0, sum = 0, cnt = 0; stack.push(i); seen[i] = 1;
      while (stack.length) {
        const p = stack.pop(), py = (p / w) | 0, pxx = p - py * w; sum += prob[p]; cnt++;
        if (pxx < x0) x0 = pxx; if (pxx > x1) x1 = pxx; if (py < y0) y0 = py; if (py > y1) y1 = py;
        for (const q of [p - 1, p + 1, p - w, p + w]) { if (q < 0 || q >= n || seen[q] || prob[q] < 0.3) continue; if ((q === p - 1 && pxx === 0) || (q === p + 1 && pxx === w - 1)) continue; seen[q] = 1; stack.push(q); }
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      if (cnt < 6 || Math.min(bw, bh) < 3 || sum / cnt < 0.6) continue;
      const d = (bw * bh * 1.5) / (2 * (bw + bh));
      boxes.push([(x0 - d) / w * W, (y0 - d) / h * H, (x1 + 1 + d) / w * W, (y1 + 1 + d) / h * H].map((v, j) => Math.max(0, Math.min(j % 2 ? H : W, v))));
    }
    return boxes;
  })();
}

// ---------------------------------------------------------------- text recognition (CTC), 48 px high, 8 boxes per run
// Boxes are sorted by shape and padded to the widest in their batch, as PaddleOCR does: far fewer model runs.
async function readBoxes(s, src, boxes, onCount) {
  const H = 48, out = new Array(boxes.length).fill(null);
  const items = boxes.map((b, i) => { const bw = b[2] - b[0], bh = b[3] - b[1]; return { i, b, bw, bh, W: bw < 4 || bh < 4 ? 0 : Math.max(16, Math.min(960, Math.round((H * bw) / bh))) }; }).filter((o) => o.W).sort((a, b) => a.W - b.W);
  const c = new OffscreenCanvas(960, H), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  for (let k = 0; k < items.length; k += 8) {
    const batch = items.slice(k, k + 8), BW = batch.at(-1).W, n = BW * H, x = new Float32Array(batch.length * 3 * n);
    batch.forEach((o, j) => {
      g.clearRect(0, 0, 960, H); g.drawImage(src, o.b[0], o.b[1], o.bw, o.bh, 0, 0, o.W, H);
      const px = g.getImageData(0, 0, o.W, H).data, base = j * 3 * n;
      for (let y = 0; y < H; y++) for (let xx = 0; xx < o.W; xx++) { const p = (y * o.W + xx) * 4, q = y * BW + xx; for (let ch = 0; ch < 3; ch++) x[base + ch * n + q] = (px[p + ch] / 255 - 0.5) / 0.5; }
    });
    const r = (await s.rec.run({ [s.rec.inputNames[0]]: new ort.Tensor('float32', x, [batch.length, 3, H, BW]) }))[s.rec.outputNames[0]];
    const [, T, C] = r.dims, d = r.data;
    batch.forEach((o, j) => {
      const steps = Math.min(T, Math.ceil((T * o.W) / BW) + 1); // ignore the padded tail
      let text = '', last = 0, conf = 0, m = 0;
      for (let t = 0; t < steps; t++) {
        const off = (j * T + t) * C; let bi = 0, bv = -Infinity;
        for (let q = 0; q < C; q++) { const v = d[off + q]; if (v > bv) { bv = v; bi = q; } }
        if (bi && bi !== last) { text += bi <= s.keys.length ? s.keys[bi - 1] : ' '; conf += bv; m++; }
        last = bi;
      }
      out[o.i] = m ? { text: text.trim(), conf: conf / m } : null;
    });
    onCount?.(Math.min(items.length, k + 8), items.length);
  }
  return out;
}

// ---------------------------------------------------------------- translation
let chromeTr = null, mt = null;
async function chromeTranslator() {
  if (chromeTr !== null) return chromeTr;
  chromeTr = false;
  try {
    if (!('Translator' in self)) return false;
    const opts = { sourceLanguage: 'zh', targetLanguage: 'en' };
    // only when Chrome already has the Chinese pack: starting its download can wait forever without a tap
    if ((await self.Translator.availability(opts)) === 'available') chromeTr = await within(5000, self.Translator.create(opts));
  } catch { chromeTr = false; }
  return chromeTr;
}
const within = (ms, p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
async function opusMT(progress) {
  return (mt ??= (async () => {
    const { pipeline, env } = await import('@huggingface/transformers');
    env.allowLocalModels = false;
    env.useBrowserCache = false; env.useCustomCache = true; env.customCache = fileCache;
    const files = {};
    return pipeline('translation', 'Xenova/opus-mt-zh-en', { dtype: 'q8', device: 'wasm', progress_callback: (p) => {
      if (p.status === 'progress' && p.total) { files[p.file] = [p.loaded, p.total]; const v = Object.values(files); progress?.({ stage: 'mt', done: v.reduce((s, f) => s + f[0], 0), total: Math.max(MT_MB * 1e6, v.reduce((s, f) => s + f[1], 0)) }); }
    } });
  })().catch((e) => { mt = null; throw e; }));
}
const tidy = (en, zh) => {
  let t = String(en || '').trim().replace(/\s+/g, ' ');
  if (zh.length <= 8) t = t.replace(/[.。]+$/, ''); // short labels never end in a full stop
  return t.charAt(0).toUpperCase() + t.slice(1);
};

// ---------------------------------------------------------------- the whole on-device run
export async function translateOnDevice(src, progress) {
  const s = await loadOCR(progress);
  progress?.({ stage: 'read' });
  const W = src.width, H = src.height;
  const t0 = performance.now();
  const boxes = await detectBoxes(s, src), found = [];
  const t1 = performance.now();
  const reads = await readBoxes(s, src, boxes, (done, total) => progress?.({ stage: 'read', done, total }));
  boxes.forEach((b, i) => { const r = reads[i]; if (r && r.conf > 0.5 && /[㐀-鿿]/.test(r.text)) found.push({ zh: r.text.replace(/\s+/g, ''), b }); });
  const t2 = performance.now();
  console.info(`on-device: find text ${Math.round(t1 - t0)} ms, read ${boxes.length} boxes ${Math.round(t2 - t1)} ms`);
  if (!found.length) return [];
  progress?.({ stage: 'translate' });
  const left = [];
  for (const f of found) { f.en = lookup(f.zh); if (!f.en) left.push(f); }
  if (left.length) {
    const ct = await chromeTranslator();
    if (ct) { for (const f of left) { try { f.en = tidy(await within(4000, ct.translate(f.zh)), f.zh); } catch { /* model below */ } } }
    const rest = left.filter((f) => !f.en);
    if (rest.length) {
      const tr = await opusMT(progress);
      progress?.({ stage: 'translate' });
      const t3 = performance.now();
      const out = await tr(rest.map((f) => f.zh), { max_new_tokens: 48 });
      rest.forEach((f, i) => { f.en = tidy(out[i]?.translation_text, f.zh); });
      console.info(`on-device: model translated ${rest.length} of ${found.length} labels in ${Math.round(performance.now() - t3)} ms`);
    }
  }
  return found.filter((f) => f.en).map((f) => ({ zh: f.zh, en: f.en.slice(0, 60), box: [f.b[0] / W * 1000, f.b[1] / H * 1000, f.b[2] / W * 1000, f.b[3] / H * 1000] }));
}
