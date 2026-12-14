// Screenshots of the 2027 rebuild: bun tools/site-shots.ts <outdir>
// Starts vite and shoots home / guide / guides / glossary, desktop + phone, light + dark.
// Prints page errors and failed requests.
import { chromium } from '../../app/node_modules/playwright-core';
const out = process.argv[2];
if (!out) throw new Error('usage: bun tools/site-shots.ts <outdir>');
const b = await chromium.launch({ channel: 'chrome' });

// ---------------------------------------------------------------- site
const proc = Bun.spawn(['bunx', 'vite', '--port', '5413', '--strictPort'], { cwd: import.meta.dir + '/..', stdout: 'ignore', stderr: 'ignore' });
await Bun.sleep(3500);
const U = 'http://localhost:5413';
const errs: string[] = [];
const watch = (p) => { p.on('pageerror', (e) => errs.push(`${p.url()} ${e}`)); p.on('console', (m) => m.type() === 'error' && !/adsbygoogle|googlesyndication/.test(m.text()) && errs.push(`${p.url()} ${m.text()}`)); p.on('requestfailed', (r) => !/googlesyndication|youtube/.test(r.url()) && errs.push(`failed ${r.url()}`)); };
const shoot = async (ctx, name, path, fn?) => {
  const p = await ctx.newPage(); watch(p);
  await p.goto(U + path, { waitUntil: 'networkidle' }); await Bun.sleep(600);
  if (fn) await fn(p);
  const full = !/hero|search/.test(name);
  // scroll-in fades follow the scroll position, so a full-page capture would show them hidden: switch them off
  if (full) {
    await p.addStyleTag({ content: '.reveal{animation:none!important}' });
    // lazy images only load near the viewport: load them all for the capture
    await p.evaluate(() => Promise.all([...document.images].map((i) => { i.loading = 'eager'; return i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }); })));
    await Bun.sleep(300);
  }
  await p.screenshot({ path: `${out}/${name}.png`, fullPage: full });
  await p.close();
};
for (const scheme of ['light', 'dark'] as const) {
  const d = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });
  await shoot(d, `d-${scheme}-hero`, '/');
  await shoot(d, `d-${scheme}-search`, '/', async (p) => { const q = (await p.$('#hq')) ? '#hq' : '[data-decoder-q]'; await p.fill(q, 'gyro'); await Bun.sleep(500); });
  if (scheme === 'light') {
    await shoot(d, 'd-home-full', '/');
    await shoot(d, 'd-guide', '/guides/valorant-mobile-basic-settings.html');
    await shoot(d, 'd-guides', '/guides/');
    await shoot(d, 'd-glossary', '/guides/settings-glossary.html');
  }
  await d.close();
}
const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' });
await shoot(m, 'p-home', '/');
await shoot(m, 'p-guide', '/guides/delta-force-mobile-settings-english.html');
await m.close();
await b.close(); proc.kill();
console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no page errors');
