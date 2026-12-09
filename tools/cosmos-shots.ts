// Screenshots of the "Cosmos" redesign: bun tools/cosmos-shots.ts <outdir> [only]
// Desktop hero, scrolled home sections, a guide, the guides index, and a phone. Prints page errors + fps.
import { chromium } from '../../app/node_modules/playwright-core';
const out = process.argv[2], only = process.argv[3] || '';
const proc = Bun.spawn(['bunx', 'vite', '--port', '5412', '--strictPort'], { cwd: import.meta.dir + '/..', stdout: 'ignore', stderr: 'ignore' });
await Bun.sleep(3500);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs: string[] = [];
const U = 'http://localhost:5412';
const fps = async (pg) => pg.evaluate(async () => { const a = (window as any).__cosmos?.frames() ?? -1; await new Promise((r) => setTimeout(r, 1000)); return ((window as any).__cosmos?.frames() ?? -1) - a; });
if (!only || only === 'd') {
  const d = await b.newPage({ viewport: { width: 1440, height: 900 } });
  d.on('pageerror', (e) => errs.push(String(e))); d.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await d.goto(U + '/'); await Bun.sleep(4500);
  await d.mouse.move(1000, 420); await Bun.sleep(1200);
  await d.screenshot({ path: `${out}/d_hero.png` });
  console.log('desktop fps:', await fps(d));
  const H = await d.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (const f of [0.12, 0.3, 0.48, 0.66, 0.84, 1]) {
    await d.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), Math.round(H * f)); await Bun.sleep(2600);
    await d.screenshot({ path: `${out}/d_s${Math.round(f * 100)}.png` });
  }
  await d.goto(U + '/guides/mobile-gyroscope-aiming-guide.html'); await Bun.sleep(3000);
  await d.screenshot({ path: `${out}/d_guide.png` });
  await d.evaluate(() => scrollTo({ top: 1100, behavior: "instant" })); await Bun.sleep(2000);
  await d.screenshot({ path: `${out}/d_guide2.png` });
  await d.evaluate(() => scrollTo({ top: document.querySelector(".faq").getBoundingClientRect().top + scrollY - 120, behavior: "instant" })); await Bun.sleep(2000);
  await d.screenshot({ path: `${out}/d_guide3.png` });
  await d.evaluate(() => scrollTo({ top: document.querySelector(".next").getBoundingClientRect().top + scrollY - 90, behavior: "instant" })); await Bun.sleep(2000);
  const nc = (await d.locator(".next-grid .card").nth(1).boundingBox())!; await d.mouse.move(nc.x + nc.width / 2, nc.y + 120); await Bun.sleep(1500);
  await d.screenshot({ path: `${out}/d_next.png` });
  await d.goto(U + "/guides/mobile-gyroscope-aiming-guide.html"); await Bun.sleep(300);
  await d.screenshot({ path: `${out}/d_guide2.png` });
  await d.goto(U + '/guides/'); await Bun.sleep(3000);
  await d.screenshot({ path: `${out}/d_index.png` });
}
if (!only || only === 'p') {
  const ph = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  ph.on('pageerror', (e) => errs.push(String(e)));
  await ph.goto(U + '/'); await Bun.sleep(4500);
  await ph.screenshot({ path: `${out}/p_hero.png` });
  console.log('phone overflow:', await ph.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'fps', await fps(ph));
  await ph.evaluate(() => scrollTo({ top: 1300, behavior: 'instant' })); await Bun.sleep(2200);
  await ph.screenshot({ path: `${out}/p_s1.png` });
  await ph.goto(U + "/guides/mobile-gyroscope-aiming-guide.html"); await Bun.sleep(3500);
  await ph.screenshot({ path: `${out}/p_guide.png` });
  console.log("phone guide overflow:", await ph.evaluate(() => document.documentElement.scrollWidth - innerWidth));
}
console.log('errors:', errs.length ? errs.join('\n') : 'none');
await b.close(); proc.kill();
