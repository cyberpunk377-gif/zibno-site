// Screenshots of the 2.5D "Arena" redesign: bun tools/arena-shots.ts <outdir>
// Desktop hero (with the pointer on a slab), desktop scrolled sections, a guide page, and a phone.
import { chromium } from '../../app/node_modules/playwright-core';
const out = process.argv[2];
const proc = Bun.spawn(['bunx', 'vite', '--port', '5411', '--strictPort'], { cwd: import.meta.dir + '/..', stdout: 'ignore', stderr: 'ignore' });
await Bun.sleep(3500);
const b = await chromium.launch({ channel: 'chrome' });
const errs: string[] = [];
const desk = await b.newPage({ viewport: { width: 1440, height: 900 } });
desk.on('pageerror', (e) => errs.push(String(e)));
await desk.goto('http://localhost:5411/'); await Bun.sleep(3000);
await desk.mouse.move(900, 300); await Bun.sleep(1500);
await desk.screenshot({ path: `${out}/d_hero.png` });
const c = (await desk.locator('.w-card').nth(1).boundingBox())!;
await desk.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await Bun.sleep(1200);
await desk.screenshot({ path: `${out}/d_hero_hover.png` });
for (const [i, y] of [[1, 900], [2, 1900], [3, 3000], [4, 4200]] as const) {
  await desk.evaluate((y) => scrollTo(0, y), y); await Bun.sleep(1600);
  await desk.mouse.move(500, 500); await Bun.sleep(500);
  await desk.screenshot({ path: `${out}/d_s${i}.png` });
}
await desk.goto('http://localhost:5411/guides/mobile-gyroscope-aiming-guide.html'); await Bun.sleep(2500);
await desk.screenshot({ path: `${out}/d_guide.png` });
await desk.evaluate(() => scrollTo(0, 900)); await Bun.sleep(1200);
await desk.screenshot({ path: `${out}/d_guide2.png` });
const ph = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
ph.on('pageerror', (e) => errs.push(String(e)));
await ph.goto('http://localhost:5411/'); await Bun.sleep(3000);
await ph.screenshot({ path: `${out}/p_hero.png` });
console.log('phone overflow:', await ph.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await ph.evaluate(() => scrollTo(0, 1000)); await Bun.sleep(1500);
await ph.screenshot({ path: `${out}/p_s1.png` });
console.log('errors:', errs.length ? errs.join('\n') : 'none');
await b.close(); proc.kill();
