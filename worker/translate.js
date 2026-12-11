// Cloudflare Worker behind the game screen translator (zibnogaming.com/translate.html).
// POST a screenshot (raw image bytes, content-type image/*) and get back
//   {"items":[{"zh":"画质","en":"Graphics","box":[x0,y0,x1,y1]}]}   boxes on a 0-1000 scale, x0,y0 = top-left.
// The Gemini key lives only here, as the secret GEMINI_API_KEY (bunx wrangler secret put GEMINI_API_KEY).
// It never reaches the browser.

const ORIGINS = ['https://zibnogaming.com', 'https://www.zibnogaming.com'];
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

// Gemini finds boxes best in its own format: box_2d = [ymin, xmin, ymax, xmax] on 0-1000. We convert it below.
const PROMPT = `This image is a screenshot from a video game, usually a Chinese mobile or PC game. Find every piece of Chinese text on screen (also Japanese or Korean if present). Skip text that is only numbers or only English.
Each label, button, tab, option, value or line is one item. Text that wraps over several lines in one block is one item, with one box around all its lines. Two labels that sit next to each other but are separate (for example a title and a small badge) are separate items.
For each item give "zh": the original text, "en": a short natural English translation in the style English versions of games use for menus (画质 = Graphics, 帧率 = Frame rate, 商城 = Store, 排位 = Ranked, 通行证 = Battle Pass, 灵敏度 = Sensitivity, 陀螺仪 = Gyroscope), as short as the meaning allows (one to three words for buttons and tabs), and "box_2d": the tight bounding box of the Chinese characters themselves as [ymin, xmin, ymax, xmax], integers 0 to 1000. The box hugs the glyphs: no icons, no button background, no padding.
Reply with only JSON: {"items":[{"zh":"画质","en":"Graphics","box_2d":[240,60,280,140]}]}. If there is no Chinese text, reply {"items":[]}.`;

const cors = (req, env) => {
  const o = req.headers.get('origin') || '';
  const extra = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = ORIGINS.includes(o) || extra.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return ok ? { 'access-control-allow-origin': o, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' } : { vary: 'origin' };
};
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

const b64 = (buf) => {
  const bytes = new Uint8Array(buf); let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

// turn the model's reply into the page's format, dropping anything malformed
export function normalise(reply) {
  let data = reply;
  if (typeof reply === 'string') {
    const t = reply.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
    try { data = JSON.parse(t); } catch { return { items: [] }; }
  }
  const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
  const items = [];
  for (const o of list) {
    const zh = String(o?.zh ?? '').trim(), en = String(o?.en ?? '').trim();
    const b = Array.isArray(o?.box_2d) ? o.box_2d.map(Number) : null;
    if (!zh || !en || !b || b.length !== 4 || b.some((v) => !Number.isFinite(v))) continue;
    const c = (v) => Math.round(Math.max(0, Math.min(1000, v)));
    const [ymin, xmin, ymax, xmax] = b;
    items.push({ zh, en: en.slice(0, 60), box: [c(Math.min(xmin, xmax)), c(Math.min(ymin, ymax)), c(Math.max(xmin, xmax)), c(Math.max(ymin, ymax))] });
  }
  return { items: items.slice(0, 120) };
}

export async function translate(bytes, type, env) {
  const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  // the schema pins the reply's shape: without it the lite model sometimes repeats keys and returns JSON we cannot use
  const responseSchema = { type: 'OBJECT', required: ['items'], properties: { items: { type: 'ARRAY', items: { type: 'OBJECT', required: ['zh', 'en', 'box_2d'],
    properties: { zh: { type: 'STRING' }, en: { type: 'STRING' }, box_2d: { type: 'ARRAY', minItems: 4, maxItems: 4, items: { type: 'INTEGER' } } } } } } };
  const generationConfig = { responseMimeType: 'application/json', responseSchema, temperature: 0 };
  // 2.5 Flash "thinks" by default; for reading menus that only adds time
  if (/^gemini-2\.5-flash/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  const parts = [{ inline_data: { mime_type: type, data: b64(bytes) } }, { text: PROMPT }];
  // Gemini 3 Flash (not Lite) thinks by default, which doubles the wait: keep it minimal for menu reading
  const bodyFor = (m) => JSON.stringify({ contents: [{ role: 'user', parts }],
    generationConfig: /^gemini-3[.\d]*-flash$/.test(m) ? { ...generationConfig, thinkingConfig: { thinkingLevel: 'minimal' } } : generationConfig });
  // The free tier is often "overloaded" (503) for a few seconds, or over a per-minute limit (429). Try the main model
  // twice with a short pause, then the fallback models (each has its own free quota), all within about 25 s.
  const models = [model, ...(env.GEMINI_FALLBACKS ?? 'gemini-3.6-flash').split(',').map((s) => s.trim()).filter((m) => m && m !== model)];
  const end = Date.now() + 25000, wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let r = null, dailyOut = 0, tried = 0;
  outer: for (const [mi, m] of models.entries()) {
    const tries = mi === 0 ? 2 : 2;
    for (let k = 0; k < tries; k++) {
      const left = end - Date.now(); if (left < 3000) break outer;
      tried++;
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body: bodyFor(m), signal: AbortSignal.timeout(left),
        });
      } catch (e) { console.log('gemini fetch', m, e?.name); r = null; continue; }
      if (r.ok) { if (m !== model || k) console.log('gemini ok after retry', m, 'try', k + 1); break outer; }
      const txt = (await r.text()).slice(0, 800);
      console.log('gemini', m, r.status, txt.replace(/\s+/g, ' ').slice(0, 300));
      if (r.status === 429) {
        // a used-up daily quota will not come back with a retry: go straight to the next model
        if (/PerDay|per day|daily/i.test(txt)) { dailyOut++; break; }
        await wait(1200 * (k + 1)); continue;
      }
      if (r.status === 503 || r.status === 500 || r.status === 504) { await wait(500); continue; }
      if (r.status === 404 || r.status === 400 && /model/i.test(txt)) break; // this model is not offered to this key: try the next
      return { error: 'upstream', status: 502 };
    }
  }
  if (!r?.ok) {
    if (dailyOut && dailyOut === models.length) return { error: 'quota', status: 429 };
    console.log('gemini gave up after', tried, 'tries');
    return { error: 'rate_limited', status: 429 };
  }
  const out = await r.json();
  const text = out?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  const result = normalise(text);
  // an empty answer is either a screen without Chinese or a reply in a shape we did not expect: keep a short sample in the logs
  if (!result.items.length) console.log('empty result', out?.candidates?.[0]?.finishReason, text.slice(0, 600));
  return result;
}

export default {
  async fetch(req, env) {
    const h = cors(req, env);
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (url.pathname !== '/translate' && url.pathname !== '/api/translate') return json({ error: 'not_found' }, 404, h);
    if (req.method !== 'POST') return json({ error: 'method' }, 405, h);
    if (!env.GEMINI_API_KEY) return json({ error: 'not_configured' }, 503, h);
    if (!h['access-control-allow-origin']) return json({ error: 'forbidden' }, 403, h);
    const type = (req.headers.get('content-type') || '').split(';')[0].trim();
    if (!TYPES.includes(type)) return json({ error: 'bad_image' }, 415, h);
    if (Number(req.headers.get('content-length') || 0) > MAX_BYTES) return json({ error: 'too_large' }, 413, h);
    const bytes = await req.arrayBuffer();
    if (!bytes.byteLength) return json({ error: 'bad_image' }, 400, h);
    if (bytes.byteLength > MAX_BYTES) return json({ error: 'too_large' }, 413, h);
    try {
      const r = await translate(bytes, type, env);
      return r.error ? json({ error: r.error }, r.status, h) : json(r, 200, h);
    } catch (e) {
      console.log('translate failed', e?.stack || e);
      return json({ error: 'upstream' }, 502, h);
    }
  },
};
