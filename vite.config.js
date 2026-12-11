import { defineConfig } from 'vite';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { translate } from './worker/translate.js';

// every HTML page is an entry: home, the site pages, and each guide / category page written by tools/build-pages.js
const guides = Object.fromEntries(readdirSync('guides').filter((f) => f.endsWith('.html')).map((f) => [`guides/${f}`, `guides/${f}`]));

// dev only: answer /api/translate like the Cloudflare Worker does.
// With GEMINI_API_KEY set it calls Gemini for real; without it, it replays tools/translate-mock.json (for screenshots and tests).
const devTranslate = {
  name: 'dev-translate',
  configureServer(server) {
    server.middlewares.use('/api/translate', async (req, res) => {
      const send = (code, body) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(body)); };
      if (req.method !== 'POST') return send(405, { error: 'method' });
      const chunks = []; for await (const c of req) chunks.push(c);
      const buf = Buffer.concat(chunks);
      if (process.env.GEMINI_API_KEY) {
        const r = await translate(buf, (req.headers['content-type'] || 'image/jpeg').split(';')[0], process.env).catch(() => ({ error: 'upstream' }));
        return send(r.error ? 502 : 200, r);
      }
      if (existsSync('tools/translate-mock.json')) { await new Promise((r) => setTimeout(r, 900)); return send(200, JSON.parse(readFileSync('tools/translate-mock.json', 'utf8'))); }
      send(503, { error: 'not_configured' });
    });
  },
};

// onnxruntime-web points at its .wasm files with new URL(..., import.meta.url), so Vite copies them into the site (27 MB).
// The translator always loads the runtime from the jsDelivr CDN (src/ondevice.js sets wasmPaths), so drop the copies.
const dropOrtWasm = {
  name: 'drop-ort-wasm',
  generateBundle(_, bundle) { for (const k of Object.keys(bundle)) if (/ort-wasm[^/]*\.(wasm|mjs)$/.test(k)) delete bundle[k]; },
};

export default defineConfig({
  plugins: [devTranslate, dropOrtWasm],
  build: { rollupOptions: { input: { main: 'index.html', translate: 'translate.html', privacy: 'privacy.html', terms: 'terms.html', about: 'about.html', contact: 'contact.html', notfound: '404.html', ...guides } } },
});
