// Screenshots of the 2027 rebuild + a translator run: bun tools/site-shots.ts <outdir>
// For an offline translator run, first build with: TRANSLATE_API=/api/translate bun tools/build-pages.js
// 1. draws a fake Chinese game settings screen (outdir/game-screen.png) and writes the matching model reply to
//    tools/translate-mock.json, which the dev server's /api/translate replays when no GEMINI_API_KEY is set
// 2. starts vite and shoots home / guide / guides / glossary / translator, desktop + phone, light + dark
// Prints page errors and failed requests.
import { chromium } from '../../app/node_modules/playwright-core';
import { writeFileSync } from 'node:fs';
const out = process.argv[2];
if (!out) throw new Error('usage: bun tools/site-shots.ts <outdir>');
const b = await chromium.launch({ channel: 'chrome' });

// ---------------------------------------------------------------- fake game screen
const L = [['设置', 'Settings'], ['基础', 'Basic'], ['画面', 'Display'], ['操作', 'Controls'], ['声音', 'Sound'],
  ['画质', 'Graphics'], ['极致', 'Ultra'], ['帧率', 'Frame rate'], ['超高', 'Very high'], ['陀螺仪', 'Gyroscope'], ['开启', 'On'],
  ['开火按钮', 'Fire button'], ['点击', 'Tap'], ['灵敏度', 'Sensitivity'], ['恢复默认', 'Reset to default'], ['保存', 'Save']];
const en = Object.fromEntries(L);
const g = await b.newPage({ viewport: { width: 1280, height: 720 } });
await g.setContent(`<style>body{margin:0;font-family:'Microsoft YaHei','PingFang SC',sans-serif;background:radial-gradient(circle at 70% 20%,#3b2a5e,#0d0f1a 70%);color:#e9ecf5;width:1280px;height:720px;overflow:hidden}
.top{display:flex;align-items:center;gap:40px;padding:26px 48px;border-bottom:1px solid #ffffff22}.top h1{margin:0;font-size:34px;color:#ffd36b}
.tab{font-size:22px;color:#9aa3bd}.tab.on{color:#fff;border-bottom:3px solid #ffd36b;padding-bottom:6px}
.rows{padding:20px 48px;display:grid;gap:14px}.row{display:flex;justify-content:space-between;align-items:center;background:#ffffff0f;border:1px solid #ffffff18;border-radius:10px;padding:16px 24px;font-size:22px}
.v{background:#ffd36b22;color:#ffd36b;padding:4px 18px;border-radius:6px}.bar{width:300px;height:6px;background:#ffffff33;border-radius:3px;position:relative}.bar i{position:absolute;inset:0 40% 0 0;background:#ffd36b;border-radius:3px}
.foot{position:absolute;bottom:30px;right:48px;display:flex;gap:18px}.b{padding:14px 34px;border-radius:8px;font-size:22px;background:#ffffff1a}.b.p{background:#ffd36b;color:#1a1300;font-weight:700}</style>
<div class="top"><h1><span class="z">设置</span></h1><span class="tab on"><span class="z">基础</span></span><span class="tab"><span class="z">画面</span></span><span class="tab"><span class="z">操作</span></span><span class="tab"><span class="z">声音</span></span></div>
<div class="rows">
<div class="row"><span class="z">画质</span><span class="v"><span class="z">极致</span></span></div>
<div class="row"><span class="z">帧率</span><span class="v"><span class="z">超高</span></span></div>
<div class="row"><span class="z">陀螺仪</span><span class="v"><span class="z">开启</span></span></div>
<div class="row"><span class="z">开火按钮</span><span class="v"><span class="z">点击</span></span></div>
<div class="row"><span class="z">灵敏度</span><span class="bar"><i></i></span></div>
</div>
<div class="foot"><span class="b"><span class="z">恢复默认</span></span><span class="b p"><span class="z">保存</span></span></div>`);
const boxes = await g.$$eval('.z', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [e.textContent, [r.left, r.top + r.height * 0.12, r.right, r.bottom - r.height * 0.12]]; }));
await g.screenshot({ path: `${out}/game-screen.png` });
writeFileSync(import.meta.dir + '/translate-mock.json', JSON.stringify({ items: boxes.map(([zh, [x0, y0, x1, y1]]) => ({ zh, en: en[zh], box: [x0 / 1.28, y0 / 0.72, x1 / 1.28, y1 / 0.72].map(Math.round) })) }));
await g.close();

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
  const full = !/hero|tr-|search/.test(name);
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
  await shoot(d, `d-${scheme}-search`, '/', async (p) => { await p.fill('#hq', 'gyro'); await Bun.sleep(500); });
  if (scheme === 'light') {
    await shoot(d, 'd-home-full', '/');
    await shoot(d, 'd-guide', '/guides/valorant-mobile-basic-settings.html');
    await shoot(d, 'd-guides', '/guides/');
    await shoot(d, 'd-glossary', '/guides/settings-glossary.html');
  }
  await shoot(d, `d-${scheme}-tr-empty`, '/translate.html');
  await shoot(d, `d-${scheme}-tr-result`, '/translate.html', async (p) => { await p.setInputFiles('#tr-file', `${out}/game-screen.png`); await p.waitForSelector('.tr-app.done', { timeout: 15000 }); await Bun.sleep(300); });
  await d.close();
}
const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' });
await shoot(m, 'p-home', '/');
await shoot(m, 'p-guide', '/guides/delta-force-mobile-settings-english.html');
await shoot(m, 'p-tr-result', '/translate.html', async (p) => { await p.setInputFiles('#tr-file', `${out}/game-screen.png`); await p.waitForSelector('.tr-app.done', { timeout: 15000 }); await Bun.sleep(300); });
await m.close();
await b.close(); proc.kill();
console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no page errors');
