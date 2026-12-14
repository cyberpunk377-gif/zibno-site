// Writes every page of the site as static HTML (real text in the HTML, for search and AdSense):
// the homepage, the guides, the guides index, game category pages, the settings glossary,
// about, contact, privacy, terms, 404, the search index, sitemap and robots.
//   bun tools/build-pages.js
// SITE_URL=https://yourdomain.com bun tools/build-pages.js  -> also writes sitemap.xml + robots.txt with the real address
import { GUIDES } from '../content/guides.js';
import { ARCHIVED_GUIDES } from '../content/archived-guides.js';
import { GAMES as VIDEO_GAMES, VIDEOS } from '../src/videos.js';
import { HUB, TRACKER, PATCHES, LATEST, CHECKED } from '../content/hub.js';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const SITE_URL = (process.env.SITE_URL || '').replace(/\/$/, '');
const EMAIL = process.env.CONTACT_EMAIL || ''; // shown on the privacy, about, contact and terms pages when set
const YT = 'https://www.youtube.com/@Zibnoofficial';
const SOCIAL = [['YouTube', '@Zibnoofficial', YT], ['X (Twitter)', '@zibnoapex', 'https://twitter.com/zibnoapex'], ['Telegram', 't.me/zibnoofficial', 'https://t.me/zibnoofficial'], ['TikTok', '@zibnoofficial', 'https://www.tiktok.com/@zibnoofficial']];
const STATS = { subs: '7.1K', videos: '697', top: '91K' }; // channel numbers, update by hand
// a search on the channel itself, so each game card opens every video about that game
const ytSearch = (q) => `${YT}/search?query=${encodeURIComponent(q)}`;
const WATCH = [
  ['Valorant Mobile', '/hero/card_valorant.jpg', 'valorant mobile', 'Settings, agents and the China version'],
  ['Delta Force', '/hero/card_deltaforce.jpg', 'delta force', 'Loadouts, gyro and every season'],
  ['Apex Legends Mobile', '/hero/card_apex.jpg', 'apex legends mobile', 'From launch to the fan revival'],
  ['High Energy Heroes', '/videos/49PDoCBdHwA.jpg', 'high energy heroes', 'Tencent\'s hero battle royale'],
];
const YEAR = new Date().getFullYear();

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// [[guide-slug|link text]] inside any text becomes a link to that guide; [[/any/path.html|text]] links to that page
const inline = (s) => esc(s).replace(/\[\[([a-z0-9-]+|\/[^|\]]+)\|([^\]]+)\]\]/g, (_, to, text) => `<a href="${to.startsWith('/') ? to : `/guides/${to}.html`}">${text}</a>`);
const plain = (s) => s.replace(/\[\[(?:[a-z0-9-]+|\/[^|\]]+)\|([^\]]+)\]\]/g, '$1');
const slugify = (s) => plain(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const block = ([t, v, x]) => {
  if (t === 'img') return `<figure class="gimg"><img src="${esc(v)}" alt="${esc(x || '')}" loading="lazy">${x ? `<figcaption>${esc(x)}</figcaption>` : ''}</figure>`;
  if (t === 'h2') return `<h2 id="${slugify(v)}">${inline(v)}</h2>`;
  if (t === 'ul' || t === 'ol') return `<${t}>${v.map((i) => `<li>${inline(i)}</li>`).join('')}</${t}>`;
  if (t === 'dl') return `<dl>${v.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${inline(b)}</dd>`).join('')}</dl>`;
  if (t === 'tip') return `<p class="tip"><b>Tip</b> ${inline(v)}</p>`;
  if (t === 'faq') return `<h2 id="faq">FAQ</h2><div class="faq">${v.map(([q, a], i) => `<details${i ? '' : ' open'}><summary><h3>${esc(q)}</h3></summary><p>${inline(a)}</p></details>`).join('')}</div>`;
  if (t === 'src') return `<h2 id="sources">Sources</h2><ul class="src">${v.map(([label, url]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener nofollow">${esc(label)}</a></li>`).join('')}</ul>`;
  return `<${t}>${inline(v)}</${t}>`;
};
const abs = (p) => (SITE_URL ? SITE_URL + p : p);
const ldTag = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const longDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const ext = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;

// game category pages: only for games with enough guides to make a real page
const CATEGORIES = [
  { slug: 'valorant-mobile', game: 'Valorant Mobile', image: '/hero/card_valorant.jpg',
    intro: 'Valorant Mobile launched first in China, with menus only in Chinese. These guides cover how to download and log in to the China version from outside China, every settings screen translated into English, how the mobile game differs from PC, and where the global release stands.' },
  { slug: 'delta-force', game: 'Delta Force', image: '/hero/card_deltaforce.jpg',
    intro: 'Delta Force runs on PC, console and mobile with shared progression. These guides cover the mobile settings in English, phone requirements, cross-progression and controller support, and what each new season and event adds.' },
  { slug: 'apex-legends-mobile', game: 'Apex Legends Mobile', image: '/hero/card_apex.jpg',
    intro: 'EA shut Apex Legends Mobile down on 1 May 2023. The fan project ReApex brought it back on Android in 2026, on its own servers. These guides cover how to download and play it safely.' },
  { slug: 'fps-basics', game: 'FPS basics', image: '/covers/gyroscope.jpg',
    intro: 'Skills that work in every mobile shooter, whatever you play: gyroscope aiming, finger and claw layouts, sensitivity, and fixing lag, FPS drops and overheating.' },
];
// games from the hub that are not in the list above get a category page too (High Energy Heroes, Ace Force 2)
for (const h of HUB) if (!CATEGORIES.some((c) => c.slug === h.slug)) CATEGORIES.push({ slug: h.slug, game: h.game, image: h.image, intro: h.intro });
const catOf = (game) => CATEGORIES.find((c) => c.game === game);
const hubOf = (game) => HUB.find((h) => h.game === game);
const playPath = (h) => `/guides/how-to-play-${h.slug}.html`;

const NAV = [['Games', '/#games'], ['Guides', '/guides/'], ['Settings', '/guides/settings-glossary.html'], ['Release tracker', '/release-tracker.html'], ['Patch notes', '/patch-notes.html'], ['Watch', '/#watch']];

// ---------------------------------------------------------------- page shell
// the Zibno mark: the channel's tilted mint-green Z with a black outline, as a vector (header, footer, favicon)
// the YouTube channel Z (assets/logo-options/reference/youtube-profile.jpg), traced, with a light lens curve; same path as public/brand/zibno-z.svg
const ZPATH = 'M8.34 3.15Q7.99 4.29 7.65 5.53 7.30 6.76 6.96 8.09 6.62 9.43 6.30 10.85 5.98 12.27 5.71 13.77 6.95 13.72 8.31 13.68 9.67 13.63 11.16 13.58 12.65 13.54 14.29 13.51 15.93 13.48 17.70 13.51 15.22 15.84 12.99 18.36 10.81 20.82 9.05 22.96 7.28 25.08 5.82 26.88 4.35 28.68 3.10 30.21 5.89 31.45 9.24 32.68 12.62 33.92 16.35 34.88 20.08 35.81 23.63 36.32 27.15 36.83 30.17 37.07 30.92 35.92 31.67 34.67 32.43 33.43 33.17 32.10 33.91 30.77 34.61 29.37 35.31 27.96 35.96 26.52 34.59 26.65 33.08 26.78 31.56 26.91 29.88 27.03 28.19 27.16 26.32 27.27 24.45 27.38 22.41 27.42 24.84 25.10 27.08 22.52 29.27 19.98 31.03 17.73 32.80 15.50 34.25 13.61 35.71 11.72 36.94 10.11 33.99 8.81 30.40 7.51 26.77 6.20 22.77 5.23 18.77 4.30 15.08 3.83 11.42 3.36 8.34 3.15Z';
const MARK = `<svg class="mark" width="30" height="30" viewBox="0 0 40 40" aria-hidden="true"><path d="${ZPATH}" fill="#00f0a7" stroke="#000" stroke-width="2.8" stroke-linejoin="round" paint-order="stroke"/></svg>`;
const ICON = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  sun: '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
};
// set the saved theme before the first paint so there is no flash
// dark by default, like the channel; a saved light/dark choice wins
const THEME_BOOT = "try{document.documentElement.dataset.theme=localStorage.getItem('theme')||'dark'}catch(e){document.documentElement.dataset.theme='dark'}";
const finder = (id, placeholder, big = false) => `<div class="finder" role="search"><label class="finder-box"><span class="sr-only">Search Zibno</span>${ICON.search}<input id="${id}" type="search" placeholder="${placeholder}" autocomplete="off" spellcheck="false" aria-controls="${id}-r">${big ? '<kbd>/</kbd>' : ''}</label><ul class="results" id="${id}-r" role="listbox"></ul></div>`;

// cls: home | guide | list | doc (doc = narrow prose column)
const page = (title, desc, main, { path = '', image = '/og.png', type = 'website', ld = [], cls = 'doc', fullTitle = '', head = '', script = '' } = {}) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f5f5f3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0f0f12" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<title>${esc(fullTitle || `${title} | Zibno`)}</title>
<meta name="description" content="${esc(desc)}">
${SITE_URL && path ? `<link rel="canonical" href="${abs(path)}">\n<meta property="og:url" content="${abs(path)}">\n` : ''}<meta property="og:site_name" content="Zibno">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${abs(image)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@zibnoapex">
<script>${THEME_BOOT}</script>
<link rel="stylesheet" href="/src/site.css">
<script type="module" src="/src/site.js"></script>
${head}<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4488971638965066" crossorigin="anonymous"></script>
${ld.map(ldTag).join('\n')}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
<div class="wrap top-in">
<a class="logo" href="/" aria-label="Zibno home">${MARK}<span>Zibno</span></a>
<nav class="nav" id="site-nav" aria-label="Main">${NAV.map(([t, h]) => `<a href="${h}"${h === path ? ' aria-current="page"' : ''}>${esc(t)}</a>`).join('')}</nav>
<div class="top-act">
<button class="search-btn" type="button" aria-label="Search">${ICON.search}<span>Search</span><kbd>Ctrl K</kbd></button>
<button class="icon-btn theme-btn" type="button" aria-label="Switch light or dark mode">${ICON.sun}${ICON.moon}</button>
<button class="icon-btn menu-btn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="site-nav">${ICON.menu}</button>
</div>
</div>
</header>
<dialog class="search" aria-label="Search">${finder('dq', 'Search guides, settings, games…')}</dialog>
<main id="main">${cls === 'doc' ? `<div class="narrow">${main}</div>` : cls === 'list' ? `<div class="wrap">${main}</div>` : main}</main>
<footer class="foot">
<div class="wrap foot-in">
<div><a class="logo" href="/" aria-label="Zibno home">${MARK}<span>Zibno</span></a><p>Guides, videos and release news for new FPS and fighting games.</p></div>
<div><h3>Guides</h3><ul><li><a href="/guides/">All guides</a></li>${CATEGORIES.map((c) => `<li><a href="/guides/${c.slug}.html">${esc(c.game)}</a></li>`).join('')}</ul></div>
<div><h3>Tools and play</h3><ul><li><a href="/release-tracker.html">Release tracker</a></li><li><a href="/patch-notes.html">Patch notes</a></li><li><a href="/guides/settings-glossary.html">Settings glossary</a></li><li><a href="/play/orbit-hop/index.html">Orbit Hop</a></li><li><a href="/play/voltlane/index.html">Voltlane</a></li><li><a href="/#watch">Watch by game</a></li><li><a href="/#screen">Screen Hz test</a></li></ul></div>
<div><h3>Zibno</h3><ul><li><a href="/about.html">About</a></li><li><a href="/contact.html">Contact</a></li>${SOCIAL.map(([n, , h]) => `<li>${ext(h, n)}</li>`).join('')}<li><a href="/privacy.html">Privacy</a></li><li><a href="/terms.html">Terms</a></li></ul></div>
</div>
<p class="wrap legal">© ${YEAR} Zibno. Zibno is an independent creator and is not affiliated with or endorsed by Riot Games, Tencent, TiMi, Electronic Arts or Respawn. Game names and images belong to their owners. Some links on this site are affiliate links; I may earn a commission at no cost to you.</p>
</footer>
${script}</body>
</html>
`;

const AUTHOR = { '@type': 'Person', name: 'Zibno', url: YT };
// guides written from the web may have no video of mine: they use game art instead (g.image)
// every guide has its own generated cover in public/covers/g/<slug>.jpg; older art is the fallback
// ?v=<content hash> so a replaced cover shows at once instead of the browser's 10-minute cached copy
const cover = (g) => {
  const f = new URL(`../public/covers/g/${g.slug}.jpg`, import.meta.url);
  return existsSync(f) ? `/covers/g/${g.slug}.jpg?v=${createHash('md5').update(readFileSync(f)).digest('hex').slice(0, 8)}` : null;
};
const thumb = (g) => cover(g) || (g.video ? `/videos/${g.video}.jpg` : g.image);
const kick = (g) => (g.news ? 'News' : esc(g.game));
// reading time from the guide's own text, about 220 words a minute
const mins = (g) => Math.max(1, Math.round((JSON.stringify(g.body).replace(/<[^>]*>/g, ' ').match(/[A-Za-z0-9']+/g) || []).length / 220));
const when = (g) => `${longDate(g.updated || g.date)} · ${mins(g)} min read`;
const card = (g) => `<a class="card" href="/guides/${g.slug}.html" data-game="${slugify(g.game)}"><figure><img src="${thumb(g)}" alt="" loading="lazy" width="640" height="360"></figure><span class="card-body"><span class="tag">${kick(g)}</span><b>${esc(g.title)}</b><p>${esc(g.description)}</p><em>${when(g)}</em></span></a>`;
const SORTED = [...GUIDES].sort((a, b) => (b.updated || b.date).localeCompare(a.updated || a.date));
const authorBox = `<aside class="author" aria-label="About the author">
<span class="avatar" aria-hidden="true">Z</span>
<div><b>Written by Zibno</b><p>I make videos on YouTube (${STATS.subs} subscribers, ${STATS.videos} videos) about new FPS and fighting games with the most hype. I check settings on my own phone and list my sources. <a href="/about.html#how-guides-are-made">How I make guides</a> · <a href="/contact.html#corrections">Report a correction</a></p></div>
</aside>`;

// ---------------------------------------------------------------- guides
mkdirSync('guides', { recursive: true });
for (const g of GUIDES) {
  const path = `/guides/${g.slug}.html`;
  const cat = catOf(g.game);
  // same game first, then the newest of the rest
  const related = [...SORTED.filter((o) => o !== g && o.game === g.game), ...SORTED.filter((o) => o !== g && o.game !== g.game)].slice(0, 3);
  // contents list: every h2 in the body, plus FAQ / Sources when present
  const toc = g.body.flatMap(([t, v]) => (t === 'h2' ? [[slugify(v), plain(v)]] : t === 'faq' ? [['faq', 'FAQ']] : t === 'src' ? [['sources', 'Sources']] : []));
  const tocList = `<ol>${toc.map(([id, text]) => `<li><a href="#${id}">${esc(text)}</a></li>`).join('')}</ol>`;
  const faq = g.body.find(([t]) => t === 'faq');
  const crumbs = [['Guides', '/guides/'], ...(cat ? [[cat.game, `/guides/${cat.slug}.html`]] : [])];
  const ld = [
    { '@context': 'https://schema.org', '@type': g.news ? 'NewsArticle' : 'Article', headline: g.title, description: g.description, image: [abs(thumb(g))],
      datePublished: g.date, dateModified: g.updated || g.date, author: AUTHOR, publisher: AUTHOR, mainEntityOfPage: abs(path), about: { '@type': 'VideoGame', name: g.game } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [...crumbs, [g.title, path]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(item) })) },
  ];
  if (faq) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq[1].map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) });
  const COVER_CREDIT = { 'apex-legends-mobile-android-download-reapex': 'Apex Legends Mobile key art © Electronic Arts', 'high-energy-heroes-settings-english': 'High Energy Heroes key art © Tencent', 'mobile-fps-sensitivity-guide': 'Call of Duty: Mobile settings screen © Activision', 'mobile-gyroscope-aiming-guide': 'Apex Legends Mobile settings screen © Electronic Arts', 'mobile-fps-finger-layouts': 'Apex Legends Mobile HUD © Electronic Arts', 'mobile-shooter-lag-fps-overheating-fix': 'High Energy Heroes in-game screenshot with the ping readout © Tencent' };
  const credit = COVER_CREDIT[g.slug] ? COVER_CREDIT[g.slug] : g.video ?(g.relatedVideo ? 'Related video on my channel' : 'Based on my video') : cover(g) || g.image.startsWith('/covers/') ? 'Cover by Zibno' : 'Game art belongs to its owners';
  writeFileSync(`guides/${g.slug}.html`, page(g.title, g.description, `<div class="progress" aria-hidden="true"></div>
<div class="wrap">
<header class="ghead">
<p class="crumb"><a href="/">Home</a> / ${crumbs.map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join(' / ')}</p>
<h1>${esc(g.title)}</h1>
<p class="lede">${esc(g.description)}</p>
<p class="meta"><span class="avatar" aria-hidden="true">Z</span><span>By <a href="/about.html">Zibno</a></span><span>${g.updated ? `Updated <time datetime="${g.updated}">${longDate(g.updated)}</time>` : `<time datetime="${g.date}">${longDate(g.date)}</time>`}</span><span>${mins(g)} min read</span>${cat ? `<a class="tag" href="/guides/${cat.slug}.html">${esc(g.game)}</a>` : `<span class="tag">${esc(g.game)}</span>`}</p>
</header>
<div class="glayout">
<div>
<figure class="gfig"><img src="${thumb(g)}" alt="${esc(cover(g) ? g.title : g.video ? `${g.title}, video thumbnail` : g.game)}" width="1280" height="720" fetchpriority="high"><figcaption>${credit}</figcaption>${g.video ? `<a class="watch" href="https://www.youtube.com/watch?v=${g.video}" target="_blank" rel="noopener"><i aria-hidden="true"></i>Watch the video</a>` : ''}</figure>
${toc.length > 2 ? `<details class="toc-m"><summary>On this page</summary>${tocList}</details>` : ''}
<article class="prose">
${g.body.map(block).join('\n')}
<p class="by">${!g.video && !g.body.some(([t]) => t === 'src') ? 'Written by Zibno. Menu names differ between games, so look for the closest option in yours.'
  : !g.body.some(([t]) => t === 'src') ? 'Written by Zibno, based on my video. Settings can change with game updates.'
  : g.video && !g.relatedVideo ? 'Written by Zibno, based on my video, with extra research from the sources listed above. Settings can change with game updates.'
  : 'Written by Zibno from the sources listed above. I update this page when something official changes.'}</p>
${authorBox}
</article>
</div>
${toc.length ? `<nav class="toc" aria-label="On this page"><b>On this page</b>${tocList}</nav>` : ''}
</div>
<section class="sec"><header class="sec-head"><h2>Keep reading</h2><a class="more" href="/guides/">All ${GUIDES.length} guides</a></header><div class="grid">${related.map(card).join('')}</div></section>
</div>`, { path, image: thumb(g), type: 'article', ld, cls: 'guide' }));
}

// retired thin posts: a noindex page at each old URL that sends readers (and Google) to the closest live guide
const REDIRECTS = {
  'delta-force-mobile-beta-first-look': 'delta-force-mobile-requirements-cross-progression',
  'how-to-create-qq-account': 'valorant-mobile-china-pre-register',
  'high-energy-heroes-season-5-early-access': 'high-energy-heroes-settings-english',
  'duowan-streaming-app-for-beginners': '',
  'ios-18-call-recording': '',
  'best-mobile-shooting-games-2024': '',
  'high-energy-heroes-season-4-review': 'high-energy-heroes-settings-english',
  'high-energy-heroes-monkey-king-legend-leak': 'high-energy-heroes-settings-english',
  'high-energy-heroes-season-5-female-fade-corona-city': 'high-energy-heroes-settings-english',
  'ios-18-best-features-wwdc-2024': '',
};
for (const a of ARCHIVED_GUIDES) if (!(a.slug in REDIRECTS)) throw new Error(`archived guide ${a.slug} has no entry in REDIRECTS`);
for (const [from, to] of Object.entries(REDIRECTS)) {
  if (to && !GUIDES.some((g) => g.slug === to)) throw new Error(`redirect target ${to} is not a live guide`);
  const target = to ? `/guides/${to}.html` : '/guides/';
  writeFileSync(`guides/${from}.html`, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Moved | Zibno</title><meta name="robots" content="noindex,follow">
<link rel="canonical" href="${abs(target)}"><meta http-equiv="refresh" content="0; url=${target}"></head>
<body><p>This page has moved. <a href="${target}">Continue to the new page</a>.</p></body></html>
`);
}
// every [[slug|text]] link must point at a live guide
for (const g of GUIDES) for (const [, slug] of JSON.stringify(g.body).matchAll(/\[\[([a-z0-9-]+)\|/g))
  if (!GUIDES.some((o) => o.slug === slug)) throw new Error(`${g.slug} links to missing guide ${slug}`);
for (const c of CATEGORIES) if (GUIDES.some((g) => g.slug === c.slug)) throw new Error(`category ${c.slug} clashes with a guide slug`);

// ---------------------------------------------------------------- guides index + game category pages
const gameCounts = Object.entries(GUIDES.reduce((m, g) => ({ ...m, [g.game]: (m[g.game] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
writeFileSync('guides/index.html', page('Mobile shooter guides and news', 'Settings guides in English, download guides and news for Valorant Mobile, Delta Force, High Energy Heroes and Ace Force 2, by Zibno.', `
<header class="phead"><p class="crumb"><a href="/">Home</a> / Guides</p><h1>Guides</h1>
<p class="lede">${GUIDES.length} guides, newest first: downloads for China and beta releases, every settings menu in English, and news on the games I cover.</p>
<div class="listfind"><label class="finder-box">${ICON.search}<input id="lq" type="search" placeholder="Filter guides…" autocomplete="off" aria-label="Filter guides"></label></div>
<div class="chips" role="tablist" aria-label="Filter by game" data-filter="#glist" data-text="#lq" data-all="every" data-none="#lnone"><button class="chip" role="tab" data-game="all" aria-selected="true">All <i>${GUIDES.length}</i></button>${gameCounts.map(([game, n]) => `<button class="chip" role="tab" data-game="${slugify(game)}" aria-selected="false">${esc(game)} <i>${n}</i></button>`).join('')}</div>
</header>
<div class="grid" id="glist">${SORTED.map(card).join('')}</div>
<p class="back" id="lnone" hidden>No guide matches that. Try the <a href="/guides/settings-glossary.html">settings glossary</a> or the search at the top.</p>`, { path: '/guides/', cls: 'list', ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Zibno guides', hasPart: SORTED.map((g) => ({ '@type': 'Article', headline: g.title, url: abs(`/guides/${g.slug}.html`) })) }] }));

// ---------------------------------------------------------------- settings glossary
// every setting explained in the settings guides, in one searchable page, each linking back to its section
const GLOSSARY = [];
for (const g of GUIDES.filter((x) => /settings/.test(x.slug))) {
  let sec = '';
  for (const [t, v] of g.body) {
    if (t === 'h2') sec = v;
    // lobby buttons, game modes and download steps are not settings
    if (/lobby|bottom|top left|modes|download|which setup/i.test(sec)) continue;
    // one-word choices like Tap or Off only make sense with the setting they belong to
    const add = (term, text) => GLOSSARY.push({ term: /^(Off|Tap|Hold|Mixed)$/.test(term) ? `${plain(sec).split(/[,:]/)[0]}: ${term}` : plain(term), text, game: g.game, guide: g, sec: plain(sec) });
    if (t === 'dl') for (const [a, b] of v) add(a, b);
    if (t === 'ul') for (const i of v) { const m = /^([A-Z][^:.]{1,40}): (.{20,})$/.exec(i); if (m) add(m[1], m[2]); }
  }
}
const glossGames = [...new Set(GLOSSARY.map((e) => e.game))];
const GLOSSARY_GAMES = new Set(glossGames);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
writeFileSync('guides/settings-glossary.html', page('Mobile shooter settings glossary', `${GLOSSARY.length} settings from Valorant Mobile, Delta Force Mobile and High Energy Heroes explained in plain English, with a search box and a link to the full guide for each one.`, `
<header class="phead"><p class="crumb"><a href="/">Home</a> / <a href="/guides/">Guides</a> / Settings glossary</p><h1>Settings glossary</h1>
<p class="lede">${GLOSSARY.length} settings from ${glossGames.join(', ').replace(/, ([^,]*)$/, ' and $1')}, explained in plain English. Type a setting name, or part of what it does.</p>
<div class="listfind"><label class="finder-box">${ICON.search}<input type="search" id="gq" placeholder="gyroscope, walk, smart fire…" aria-label="Search the settings glossary" autocomplete="off"><small id="gcount" aria-live="polite"></small></label></div>
<div class="chips">${glossGames.map((game) => `<a class="chip" href="#${slugify(game)}">${esc(game)} <i>${GLOSSARY.filter((e) => e.game === game).length}</i></a>`).join('')}</div></header>
${glossGames.map((game) => `<section class="gloss" id="${slugify(game)}"><h2>${esc(game)}</h2><dl>${GLOSSARY.filter((e) => e.game === game).sort((a, b) => a.term.localeCompare(b.term)).map((e) => `<div class="gitem"><dt>${esc(e.term)}</dt><dd>${inline(cap(e.text))} <a class="gsrc" href="/guides/${e.guide.slug}.html${e.sec ? `#${slugify(e.sec)}` : ''}">Read more: ${esc(e.guide.title)}${e.sec ? ` › ${esc(e.sec)}` : ''}</a></dd></div>`).join('')}</dl></section>`).join('\n')}
<p class="back" id="gnone" hidden>No setting matches that. Try a shorter word, or <a href="/guides/">browse all guides</a>.</p>`, { path: '/guides/settings-glossary.html', cls: 'list', ld: [{ '@context': 'https://schema.org', '@type': 'DefinedTermSet', name: 'Mobile shooter settings glossary', url: abs('/guides/settings-glossary.html'),
  hasDefinedTerm: GLOSSARY.map((e) => ({ '@type': 'DefinedTerm', name: e.term, description: plain(cap(e.text)), inDefinedTermSet: abs('/guides/settings-glossary.html') })) }] }));

// ---------------------------------------------------------------- shared hub pieces
const statusBadge = (h) => `<span class="status s-${h.status}">${esc(h.statusText)}</span>`;
const toHref = (g) => (!g ? '' : g.startsWith('hub:') ? `/guides/${g.slice(4)}.html` : `/guides/${g}.html`);
const toLabel = (g) => (!g ? '' : g.startsWith('hub:') ? `${CATEGORIES.find((c) => c.slug === g.slice(4)).game} guides` : GUIDES.find((x) => x.slug === g).title);
for (const [id, , , , g] of LATEST) if (g && !(g.startsWith('hub:') ? CATEGORIES.some((c) => c.slug === g.slice(4)) : GUIDES.some((x) => x.slug === g))) throw new Error(`video ${id} links to missing ${g}`);
for (const h of HUB) for (const g of h.settings) if (!GUIDES.some((x) => x.slug === g)) throw new Error(`${h.game} settings guide ${g} is missing`);
for (const p of PATCHES) if (p.guide && !GUIDES.some((x) => x.slug === p.guide)) throw new Error(`patch ${p.title} links to missing guide ${p.guide}`);
const PLAY_BTN = '<i class="yt" aria-hidden="true"></i>';
// a video card: the picture and title open YouTube, the line under it opens the matching guide
const latestCard = ([id, date, title, game, g]) => `<article class="card vcard"><a class="vthumb" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener"><figure><img src="/videos/${id}.jpg" alt="" loading="lazy" width="640" height="360"></figure></a><span class="card-body"><span class="tag">${esc(game)}</span><a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener"><b>${esc(title)}</b></a><em>${longDate(date)}</em>${g ? `<a class="vguide" href="${toHref(g)}">Guide: ${esc(toLabel(g))}</a>` : ''}</span></article>`;
const patchItem = (p, withGame = true) => `<article class="patch" id="${slugify(`${p.game} ${p.date}`)}"><header><time datetime="${p.date}">${longDate(p.date)}</time>${withGame ? `<span class="tag">${esc(p.game)}</span>` : ''}<span class="pfrom">${p.official ? 'Official patch notes' : 'Reported, not yet in official notes'}</span></header><h3>${esc(p.title)}</h3><ul>${p.items.map((i) => `<li>${inline(i)}</li>`).join('')}</ul><p class="psrc">Source: ${p.src.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener nofollow">${esc(l)}</a>`).join(' · ')}${p.guide ? ` · <a href="/guides/${p.guide}.html">My full guide</a>` : ''}</p></article>`;
const gameVideos = (game) => [...LATEST.filter((v) => v[3] === game).map(latestCard), ...VIDEOS.filter(([, k]) => VIDEO_GAMES[k] === game).slice(0, 4).map(([id, , title, views]) => `<a class="card" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener"><figure><img src="/videos/${id}.jpg" alt="" loading="lazy" width="640" height="360"></figure><span class="card-body"><span class="tag">Most watched</span><b>${esc(title)}</b><em>${views} views</em></span></a>`)];

// ---------------------------------------------------------------- game hubs (one page per game)
for (const c of CATEGORIES) {
  const list = SORTED.filter((g) => g.game === c.game);
  const path = `/guides/${c.slug}.html`;
  const h = hubOf(c.game);
  const settings = h ? h.settings.map((s) => GUIDES.find((g) => g.slug === s)) : [];
  const patches = PATCHES.filter((p) => p.game === c.game);
  const vids = ytSearch(c.game);
  const inGloss = (game) => GLOSSARY_GAMES.has(game);
  writeFileSync(`guides/${c.slug}.html`, page(h ? `${c.game}: how to play, settings in English and updates` : `${c.game} guides`, h ? `${c.game} hub by Zibno: ${h.line} How to download and log in, every settings menu in English, patch notes and videos.` : `${c.game} guides by Zibno: ${list.length} guides.`, `
<header class="phead hubhead"><p class="crumb"><a href="/">Home</a> / <a href="/#games">Games</a> / ${esc(c.game)}</p>
<h1>${esc(c.game)}</h1>
${h ? `<p class="hubline">${statusBadge(h)}<span>${esc(h.line)}</span></p>` : ''}
<p class="lede">${esc(c.intro)}</p>
${h ? `<div class="actions">${h.play ? `<a class="btn green" href="${playPath(h)}">How to play</a>` : ''}${settings.length ? `<a class="btn ghost" href="#settings">Settings in English</a>` : ''}${patches.length ? `<a class="btn ghost" href="#updates">Patch notes</a>` : ''}${ext(vids, 'Videos on YouTube').replace('<a ', '<a class="btn ghost" ')}</div>` : ''}
</header>
${settings.length ? `<section class="sec tight" id="settings"><header class="sec-head"><div><h2>Settings in English</h2><p>Every menu translated, with what each option does.</p></div>${inGloss(c.game) ? `<a class="more" href="/guides/settings-glossary.html#${slugify(c.game)}">Search the glossary</a>` : ''}</header><div class="grid">${settings.map(card).join('')}</div></section>` : ''}
${patches.length ? `<section class="sec tight" id="updates"><header class="sec-head"><div><h2>Latest updates</h2><p>Each update in a few lines, with the source.</p></div><a class="more" href="/patch-notes.html">All patch notes</a></header><div class="patches">${patches.slice(0, 3).map((p) => patchItem(p, false)).join('')}</div></section>` : ''}
<section class="sec tight" id="videos"><a class="watchbar" href="${vids}" target="_blank" rel="noopener"><i class="yt" aria-hidden="true"></i><span><b>Every ${esc(c.game)} video on my channel</b><em>Opens a search on YouTube, newest uploads included</em></span><span class="go">Watch →</span></a></section>
<section class="sec tight" id="guides"><header class="sec-head"><h2>All ${esc(c.game)} guides</h2></header>
<div class="grid">${list.map(card).join('')}</div></section>
<p class="back"><a href="/guides/">See all ${GUIDES.length} guides</a></p>`, { path, image: c.image, cls: 'list', ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${c.game} guides`, hasPart: list.map((g) => ({ '@type': 'Article', headline: g.title, url: abs(`/guides/${g.slug}.html`) })) }] }));
}

// ---------------------------------------------------------------- how to play, one page per game
for (const h of HUB.filter((x) => x.play)) {
  const path = playPath(h);
  if (GUIDES.some((g) => `/guides/${g.slug}.html` === path)) throw new Error(`${path} clashes with a guide`);
  for (const [, slug] of JSON.stringify(h.play).matchAll(/\[\[([a-z0-9-]+)\|/g)) if (!GUIDES.some((o) => o.slug === slug)) throw new Error(`how to play ${h.game} links to missing guide ${slug}`);
  const toc = h.play.filter(([t]) => t === 'h2').map(([, v]) => [slugify(v), plain(v)]);
  writeFileSync(`guides/how-to-play-${h.slug}.html`, page(`How to play ${h.game}: download, login and lag fixes`, `How to play ${h.game}: ${h.line} Official download, login and real-name rules, and how to fix lag, in plain English.`, `
<header class="phead"><p class="crumb"><a href="/">Home</a> / <a href="/guides/${h.slug}.html">${esc(h.game)}</a> / How to play</p>
<h1>How to play ${esc(h.game)}</h1>
<p class="hubline">${statusBadge(h)}<span>${esc(h.line)}</span></p>
<p class="steps">${toc.map(([id, t], i) => `<a href="#${id}"><b>${i + 1}</b>${esc(t)}</a>`).join('')}</p>
</header>
<article class="prose">
${h.play.map(block).join('\n')}
${block(['src', h.src])}
<p class="by">Checked on ${longDate(CHECKED)}. I only list official downloads and logins. Rules and menus can change with updates, so <a href="/contact.html#corrections">tell me</a> if something here is out of date.</p>
</article>`, { path, image: h.image, type: 'article', ld: [{ '@context': 'https://schema.org', '@type': 'HowTo', name: `How to play ${h.game}`, step: toc.map(([, t], i) => ({ '@type': 'HowToStep', position: i + 1, name: t })) }] }));
}

// the header icons of the homepage (YouTube, X, Telegram, TikTok)
const SOCIAL_ICONS = `<div class="social">
    <a href="https://www.youtube.com/@Zibnoofficial" target="_blank" rel="noopener" aria-label="YouTube"><svg viewBox="0 0 24 24"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8ZM9.7 15.1V8.9l5.8 3.1-5.8 3.1Z"/></svg></a>
    <a href="https://twitter.com/zibnoapex" target="_blank" rel="noopener" aria-label="X (Twitter)"><svg viewBox="0 0 24 24"><path d="M17.8 3h3.1l-6.8 7.7 8 10.6h-6.3l-4.9-6.4-5.6 6.4H2.2l7.3-8.3L1.8 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.4h1.7L7.4 4.7H5.6l11.1 14.7Z"/></svg></a>
    <a href="https://t.me/zibnoofficial" target="_blank" rel="noopener" aria-label="Telegram"><svg viewBox="0 0 24 24"><path d="M21.9 4.3 18.6 19.8c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.2-8.3c.4-.4-.1-.6-.6-.2L6 13.4 1.1 11.9c-1.1-.3-1.1-1.1.2-1.6L20.5 2.9c.9-.3 1.7.2 1.4 1.4Z"/></svg></a>
    <a href="https://www.tiktok.com/@zibnoofficial" target="_blank" rel="noopener" aria-label="TikTok"><svg viewBox="0 0 24 24"><path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z"/></svg></a>
  </div>`;

// ---------------------------------------------------------------- homepage (the "knife" design: scroll story, mascots, the Zibno balisong)
// Its own template: src/home.css + src/home.js (three.js hero, GSAP scroll story, the knife), not the shared page() shell.
{
  const [nid, ndate, ntitle, , nguide] = LATEST[0];
  const desc = 'Zibno covers the newest, most anticipated FPS and fighting games: how to play, settings explained, release dates and patch notes for Valorant Mobile, Delta Force, Apex Legends Mobile and more. Plus a free screen FPS test.';
  const title = 'Zibno: new FPS and fighting games, covered first';
  const pad = (n) => String(n).padStart(3, '0');
  const blank = (u) => (u.startsWith('http') ? ' target="_blank" rel="noopener"' : '');
  const gc = (g, i) => `<a class="gc" href="/guides/${g.slug}.html"><span class="no">No. ${pad(GUIDES.length - i)}</span><img src="${thumb(g)}" alt="" loading="lazy" width="640" height="360"><span class="tag">${kick(g)}</span><b>${esc(g.title)}</b><em>${longDate(g.updated || g.date)}</em></a>`;
  const hubc = (c) => {
    const h = hubOf(c.game);
    const n = SORTED.filter((g) => g.game === c.game).length;
    return `<a class="hubc" href="/guides/${c.slug}.html"><b>${esc(c.game)}</b><span>${n} guide${n === 1 ? '' : 's'}${h ? ` · ${esc(h.statusText)}` : ''}</span><i aria-hidden="true">→</i></a>`;
  };
  const ticker = [...HUB.map((h) => h.game), 'Apex Legends Mobile', 'Screen FPS test', 'Release tracker', 'Patch notes', 'Settings in English'].map((t) => `<span>${esc(t.toUpperCase())}</span>`).join('');
  const contact = [...SOCIAL.map(([n, handle, u]) => [n === 'X (Twitter)' ? 'X' : n === 'YouTube' ? 'YT' : n === 'Telegram' ? 'TG' : 'TT', n, handle, u]), ...(EMAIL ? [['@', 'Email', EMAIL, `mailto:${EMAIL}`]] : [['@', 'Contact page', 'Brand deals and collabs', '/contact.html']])];
  writeFileSync('index.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#262624">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${SITE_URL ? `<link rel="canonical" href="${abs('/')}">\n<meta property="og:url" content="${abs('/')}">\n` : ''}<meta property="og:site_name" content="Zibno">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${abs('/og.png')}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@zibnoapex">
${ldTag({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Zibno', url: abs('/'), publisher: { ...AUTHOR, sameAs: SOCIAL.map((s) => s[2]) } })}
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4488971638965066" crossorigin="anonymous"></script>
</head>
<body>
<header class="nav">
  <a class="logo-sm" href="#top" aria-label="Zibno home">ZIBNO</a>
  <nav id="site-menu">
    <a class="on" href="#top">Home</a>
    <a href="#guides">Guides<sup>${GUIDES.length}</sup></a>
    <a href="#updates">Updates</a>
    <a href="#games">Games<sup>2</sup></a>
    <a href="#contact">Contact</a>
    <a href="#about">About</a>
  </nav>
  ${SOCIAL_ICONS}
  <button class="menu-btn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="site-menu"><i></i><i></i><i></i></button>
</header>

<main>
  <section id="top" class="hero">
    <p class="wordmark" aria-hidden="true">ZIBNO</p>
    <div class="hud-strip" aria-hidden="true">
      <span><i class="dot"></i> LIVE &nbsp;/&nbsp; CH-01 ZIBNO OFFICIAL</span>
      <span class="hide-s">NEW FPS &nbsp;·&nbsp; FIGHTING GAMES &nbsp;·&nbsp; COVERED FIRST</span>
      <span class="clock">00:00:00:00</span>
    </div>

    <div class="hero-grid">
      <div class="hero-copy">
        <p class="kicker">GAMING &nbsp;•&nbsp; GUIDE &nbsp;•&nbsp; TIPS &nbsp;•&nbsp; ENTERTAINMENT</p>
        <h1 class="headline"><span>Game.</span> <span>Learn.</span> <span>Improve.</span> <span class="hl">Together.</span></h1>
        <p class="hero-lede">The newest FPS and fighting games, covered first: how to play, the best settings, release dates and patch notes for Valorant Mobile, Delta Force, Apex Legends Mobile and more.</p>
        <div class="cta">
          <a class="btn btn-yt" href="${YT}" target="_blank" rel="noopener">
            <svg viewBox="0 0 28 20" aria-hidden="true"><rect width="28" height="20" rx="5" fill="#262624"/><path d="M11 5.5v9l8-4.5-8-4.5Z" fill="#2ee35b"/></svg>
            Watch on YouTube
          </a>
          <a class="btn btn-ghost" href="#screen">Test my screen FPS</a>
        </div>
        <dl class="stats">
          <div><dt>Subscribers</dt><dd>${STATS.subs}</dd></div>
          <div><dt>Videos</dt><dd>${STATS.videos}</dd></div>
          <div><dt>Top video</dt><dd>${STATS.top}</dd></div>
          <div><dt>Guides</dt><dd>${GUIDES.length}</dd></div>
        </dl>
      </div>

      <figure class="feed">
        <div class="feed-frame">
          <canvas id="scene" aria-hidden="true"></canvas>
          <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
          <span class="rec"><i class="dot"></i> REC</span>
          <span class="feed-tag">FEED 01 · ZIBNO</span>
          <span class="tc">00:00:00:00</span>
        </div>
        <figcaption class="game-chips">
${[['Valorant Mobile', 'valorant-mobile', '/hero/card_valorant.jpg'], ['Delta Force', 'delta-force', '/hero/card_deltaforce.jpg'], ['Apex Mobile', 'apex-legends-mobile', '/hero/card_apex.jpg']].map(([g, slug, img]) => `          <a class="chip" href="/guides/${slug}.html" style="--img:url(${img})"><span>${g}</span></a>`).join('\n')}
        </figcaption>
      </figure>
    </div>

    <div class="ticker" aria-hidden="true"><div class="ticker-track">${ticker}${ticker}</div></div>
  </section>

  <!-- second layer: the screen FPS test on the left, the newest video on the right -->
  <section class="block now" aria-label="Screen FPS test and newest video">
    <div class="now-grid">
      <div class="hzpanel" id="screen" data-hz>
        <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
        <div class="hzhead"><span class="rec"><i class="dot"></i> TEST</span><span class="feed-tag">FREE TOOL · ON YOUR DEVICE</span></div>
        <h2>Test your screen FPS</h2>
        <p class="hzlede">Hold your phone still and tap the button. In 3 seconds you see how many frames your screen really shows, and which FPS setting to pick.</p>
        <div class="hzbody">
          <div class="hzring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" data-hz-arc pathLength="100"/></svg><div><b data-hz-val>—</b><span>Hz</span></div></div>
          <div class="hzside">
            <button class="btn btn-yt hzgo" type="button" data-hz-run><span>Test my screen</span></button>
            <div class="hzstats" aria-live="polite"><span><em>Frame time</em><b data-hz-ft>—</b></span><span><em>Stability</em><b data-hz-st>—</b></span><span><em>Best FPS</em><b data-hz-best>—</b></span></div>
          </div>
        </div>
        <div class="hztiers" aria-hidden="true">${[30, 60, 90, 120, 144].map((t) => `<span data-tier="${t}">${t}</span>`).join('')}</div>
        <div class="hztrack" aria-hidden="true"><i data-hz-ball></i></div>
        <p class="hzmsg" data-hz-msg>The dot moves once per frame: the higher your Hz, the smoother it glides. Nothing is uploaded.</p>
      </div>
      <div class="decoder" data-decoder>
        <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
        <div class="hzhead"><span class="rec"><i class="dot"></i> DECODE</span><span class="feed-tag">${GLOSSARY.length} SETTINGS</span></div>
        <h2>What does this setting do?</h2>
        <p class="hzlede">Type any option from a shooter's settings menu and get it explained in plain English, with a link to the full guide.</p>
        <label class="dfind"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.3 4.3-1.4 1.4-4.3-4.3A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z" fill="currentColor"/></svg><span class="sr-only">Search a setting</span><input type="search" placeholder="gyroscope, ADS, smart fire, peek…" autocomplete="off" spellcheck="false" data-decoder-q></label>
        <div class="dchips">${['Gyroscope', 'ADS sensitivity', 'Smart fire', 'Aim assist', 'Frame rate'].map((t) => `<button type="button" data-decoder-t="${t}">${t}</button>`).join('')}</div>
        <ul class="dres" data-decoder-r aria-live="polite"></ul>
        <a class="sec-link" href="/guides/settings-glossary.html">Open the full glossary →</a>
      </div>
    </div>
  </section>

  <!-- every frame counts: the same flick drawn at 30, 60, 90 and 120 FPS -->
  <section id="frames" class="block frames" aria-labelledby="frames-title">
    <div class="frames-head">
      <p class="kicker">CHAPTER 00 &nbsp;/&nbsp; WHY FPS MATTERS</p>
      <h2 class="story-title" id="frames-title"><span>Every frame</span> <span class="hl">counts.</span></h2>
      <p class="story-sub">The same target moving at four frame rates. More frames means you see the enemy sooner and your aim follows smoother. Lanes above your screen's Hz look the same, because your screen cannot show the extra frames.</p>
    </div>
    <div class="lanes">${[30, 60, 90, 120].map((f) => `<div class="lane"><span class="lane-fps"><b>${f}</b> FPS</span><canvas data-fps="${f}" aria-hidden="true"></canvas><span class="lane-ms">${(1000 / f).toFixed(1)} ms per frame</span></div>`).join('')}</div>
    <p class="frames-cta"><a class="btn btn-yt" href="#screen">Test what your screen can show</a><a class="btn btn-ghost" href="/guides/mobile-shooter-lag-fps-overheating-fix.html">Fix lag and FPS drops</a></p>
  </section>

  <nav class="rail" aria-label="Sections">
    <a href="#frames"><b>FPS</b><i>00</i></a>
    <a href="#guides"><b>Guides</b><i>01</i></a>
    <a href="#updates"><b>Updates</b><i>02</i></a>
    <a href="#games"><b>Games</b><i>03</i></a>
    <a href="#watch"><b>Videos</b><i>04</i></a>
    <a href="#contact"><b>Contact</b><i>05</i></a>
    <a href="#about"><b>About</b><i>06</i></a>
  </nav>

  <section id="guides" class="block">
    <header class="sec-head">
      <span class="idx">01 /</span>
      <h2>Guides</h2>
      <a class="sec-link" href="/guides/">All ${GUIDES.length} guides →</a>
    </header>
    <p class="lede">One page per game: how to play, every setting explained and the latest updates. Then the newest guides.</p>
    <div class="hubs">${CATEGORIES.map(hubc).join('')}</div>
    <div class="glist-home">${SORTED.slice(0, 6).map(gc).join('')}</div>
  </section>

  <section id="updates" class="block">
    <header class="sec-head">
      <span class="idx">02 /</span>
      <h2>Release dates &amp; patches</h2>
      <a class="sec-link" href="/release-tracker.html">Full tracker →</a>
    </header>
    <p class="lede">When the most anticipated games launch worldwide, and what each update changed. Official sources only.</p>
    <div class="upd">
      <div class="tracker"><table><thead><tr><th>Game</th><th>China</th><th>Worldwide</th></tr></thead><tbody>${TRACKER.map((t) => `<tr><th scope="row">${esc(t.game)}</th><td>${esc(t.china || '—')}</td><td>${t.global ? esc(t.global) : '<span class="na">Not announced</span>'}</td></tr>`).join('')}</tbody></table></div>
      <div class="patches">${PATCHES.slice(0, 2).map((p) => `<a class="patch" href="/patch-notes.html#${slugify(`${p.game} ${p.date}`)}"><span class="tag">${esc(p.game)} · ${longDate(p.date)}</span><b>${esc(p.title)}</b><span>${esc(plain(p.items[0]))}</span><em>${p.official ? 'Official patch notes' : 'Reported, not yet official'} →</em></a>`).join('')}<a class="sec-link" href="/patch-notes.html">All patch notes →</a></div>
    </div>
  </section>

  <section id="games" class="block games">
    <header class="sec-head">
      <span class="idx">03 /</span>
      <h2>My games</h2>
    </header>
    <p class="lede">Small games I build myself, in code, from scratch. Play them right here, free, no download.</p>
    <div class="games-grid">
      <article class="game">
        <a class="phone" href="/play/orbit-hop/index.html" target="_blank" rel="noopener" aria-label="Play Orbit Hop in a new tab">
          <span class="phone-screen">
            <video src="/play/orbit-hop/trailer.mp4" poster="/play/orbit-hop/poster.jpg" muted loop playsinline preload="none" aria-hidden="true"></video>
            <span class="phone-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7L8 5Z"/></svg></span>
          </span>
        </a>
        <div class="game-info">
          <span class="tag">PLAYABLE NOW</span>
          <h3>Orbit Hop</h3>
          <p>Tap to jump from planet to planet. Gravity bends your flight, so time it right, grab the stars and unlock five astronaut skins.</p>
          <ul class="chips"><li>ONE TAP</li><li>ENDLESS</li><li>5 SKINS</li></ul>
          <a class="btn btn-yt play-btn" href="/play/orbit-hop/index.html" target="_blank" rel="noopener">Play Orbit Hop</a>
        </div>
      </article>
      <article class="game">
        <a class="phone" href="/play/voltlane/index.html" target="_blank" rel="noopener" aria-label="Play Voltlane in a new tab">
          <span class="phone-screen" style="background-image: url(/play/voltlane/poster.jpg)">
            <video src="/play/voltlane/trailer.mp4" poster="/play/voltlane/poster.jpg" muted loop playsinline preload="none" aria-hidden="true"></video>
            <span class="phone-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7L8 5Z"/></svg></span>
          </span>
        </a>
        <div class="game-info">
          <span class="tag">PLAYABLE NOW</span>
          <h3>Voltlane</h3>
          <p>A 60-second neon score attack. Fly 16 jets armed with guns, rockets and sabers, smash through walls, chain cores up to x8 and climb the daily ladder.</p>
          <ul class="chips"><li>60 SECONDS</li><li>16 JETS</li><li>3 WEAPONS</li></ul>
          <a class="btn btn-yt play-btn" href="/play/voltlane/index.html" target="_blank" rel="noopener">Play Voltlane</a>
        </div>
      </article>
    </div>
  </section>

  <section id="watch" class="block watch">
    <header class="sec-head">
      <span class="idx">04 /</span>
      <h2>Find a video</h2>
      <a class="sec-link" href="${YT}/videos" target="_blank" rel="noopener">All ${STATS.videos} videos →</a>
    </header>
    <p class="lede">Search my channel on YouTube, or jump to one game.</p>
    <form class="ytsearch" action="${YT}/search" method="get" target="_blank" role="search"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.3 4.3-1.4 1.4-4.3-4.3A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z" fill="currentColor"/></svg><input name="query" type="search" placeholder="gyro, sensitivity, download…" aria-label="Search the Zibno YouTube channel" required><button class="btn btn-yt" type="submit">Search YouTube</button></form>
    <div class="ychips">${WATCH.map(([g, , q]) => `<a href="${ytSearch(q)}" target="_blank" rel="noopener">${esc(g)}</a>`).join('')}</div>
  </section>

  <section id="contact" class="block contact">
    <header class="sec-head">
      <span class="idx">05 /</span>
      <h2>Let's talk</h2>
    </header>
    <p class="lede">Brand deals, sponsored videos, early-access coverage and collabs. Message me on any of these.</p>
    <div class="links">
${contact.map(([k, n, h, u]) => `      <a href="${u}"${blank(u)}><small>${k}</small><b>${esc(n)}</b><span>${esc(h)}</span></a>`).join('\n')}
    </div>
  </section>

  <section id="about" class="block about">
    <header class="sec-head">
      <span class="idx">06 /</span>
      <h2>About Zibno</h2>
    </header>
    <div class="about-grid">
      <div class="about-text">
        <p>I'm Zibno, a gaming creator covering the newest FPS and fighting games with the most hype: Valorant Mobile, Delta Force, Apex Legends Mobile, High Energy Heroes and whatever drops next.</p>
        <p>I get into new games early. I show you how to download and play them, explain every setting in plain English and keep track of release dates and patches, so you can play properly from day one.</p>
        <p>Around that I make settings guides, gyro and handcam tips, and quick Shorts. Game, learn, improve, together. <a href="/about.html">More about me and how I make guides</a>.</p>
      </div>
      <ul class="facts">
        <li><b>Covered first</b><span>How to play new shooters the day they drop, with official downloads only.</span></li>
        <li><b>Settings explained</b><span>Every menu in plain English, screen by screen.</span></li>
        <li><b>Played on my phone</b><span>Nothing I haven't checked myself, sources listed.</span></li>
      </ul>
    </div>
  </section>
</main>

<footer class="foot"><a href="/guides/">Guides</a><a href="/release-tracker.html">Release tracker</a><a href="/patch-notes.html">Patch notes</a><a href="/guides/settings-glossary.html">Settings glossary</a><a href="/contact.html">Contact</a><a href="/about.html">About</a><a href="/privacy.html">Privacy policy</a><a href="/terms.html">Terms</a><span>© ${YEAR} Zibno</span><p class="legal">Zibno is an independent creator and is not affiliated with or endorsed by Riot Games, Tencent, TiMi, Electronic Arts or Respawn. Game names and images belong to their owners. Some links on this site are affiliate links; I may earn a commission at no cost to you.</p></footer>
<canvas id="knife" aria-hidden="true"></canvas>
<script type="module" src="/src/home.js"></script>
</body>
</html>
`);
}

// ---------------------------------------------------------------- release tracker
writeFileSync('release-tracker.html', page('Release tracker: new FPS games', 'When the most anticipated new FPS games launch worldwide: Valorant Mobile, High Energy Heroes, Delta Force and Ace Force 2. Official dates only, with sources.', `
<header class="phead"><p class="crumb"><a href="/">Home</a> / Release tracker</p><h1>Release tracker</h1>
<p class="lede">When the most anticipated new games I cover launch worldwide. Several of them release in China first, so both dates are listed. I only list a date when it has been officially announced or reported from an official source. Everything else says "not announced", whatever other sites claim.</p>
<p class="checked">Last checked ${longDate(CHECKED)}</p></header>
<div class="tracker big"><table><thead><tr><th>Game</th><th>Made by</th><th>China</th><th>Worldwide</th><th>Where it stands</th></tr></thead><tbody>
${TRACKER.map((t) => { const h = hubOf(t.game.replace(/ \(mobile\)$/, '')); return `<tr><th scope="row">${h ? `<a href="/guides/${h.slug}.html">${esc(t.game)}</a>` : esc(t.game)}</th><td data-label="Made by">${esc(t.by)}</td><td data-label="China">${esc(t.china || '—')}</td><td data-label="Worldwide">${t.global ? `<b>${esc(t.global)}</b>` : '<span class="na">Not announced</span>'}</td><td data-label="Where it stands">${esc(t.note)}<span class="tsrc">${t.src.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener nofollow">${esc(l)}</a>`).join('')}</span></td></tr>`; }).join('\n')}
</tbody></table></div>
<div class="narrow prose" style="margin-top:36px">
<h2 id="how-this-works">How this tracker works</h2>
<ul><li>A date goes in only when the developer or publisher has announced it, or when a news site reports it from an official announcement.</li><li>Store placeholders, leaks and "insider" dates are not release dates, so they are not listed.</li><li>When a game launches worldwide, the date moves to the Worldwide column and the game's page gets a guide for the global version.</li></ul>
<p>Waiting on Valorant Mobile? Read <a href="/guides/valorant-mobile-global-release-status.html">what we know about the global release</a>.</p>
</div>`, { path: '/release-tracker.html', cls: 'list' }));

// ---------------------------------------------------------------- patch notes
{
  const games = [...new Set(PATCHES.map((p) => p.game))];
  const waiting = HUB.filter((h) => !games.includes(h.game) && h.status !== 'unclear');
  writeFileSync('patch-notes.html', page('Patch notes', 'Updates for the games Zibno covers, summed up in a few lines: Delta Force seasons and patches, with a link to every source.', `
<header class="phead"><p class="crumb"><a href="/">Home</a> / Patch notes</p><h1>Patch notes</h1>
<p class="lede">Every big update in a few lines, newest first. Each one links to its source, and says when it is reported rather than taken from official notes.</p>
<div class="chips">${games.map((g) => `<a class="chip" href="#${slugify(g)}">${esc(g)} <i>${PATCHES.filter((p) => p.game === g).length}</i></a>`).join('')}</div></header>
${games.map((g) => `<section class="sec tight" id="${slugify(g)}"><header class="sec-head"><h2>${esc(g)}</h2>${hubOf(g) ? `<a class="more" href="/guides/${hubOf(g).slug}.html">${esc(g)} hub</a>` : ''}</header><div class="patches">${PATCHES.filter((p) => p.game === g).map((p) => patchItem(p, false)).join('')}</div></section>`).join('\n')}
${waiting.length ? `<p class="back">Coming next: ${waiting.map((h) => `<a href="/guides/${h.slug}.html">${esc(h.game)}</a>`).join(' and ')}. I add their updates once the notes are published by the developer, so nothing here is guessed.</p>` : ''}`, { path: '/patch-notes.html', cls: 'list' }));
}

// ---------------------------------------------------------------- search index for the instant search
// k: kind label, t: title, d: one line, u: link, x: extra words to match, w: weight
const INDEX = [
  { k: 'Tool', t: 'Settings glossary', d: `${GLOSSARY.length} settings explained in plain English`, u: '/guides/settings-glossary.html', x: 'settings options menu explained', w: 6 },
  { k: 'Tool', t: 'Release tracker', d: 'When the most anticipated games launch worldwide', u: '/release-tracker.html', x: 'global release date launch when worldwide', w: 6 },
  { k: 'Tool', t: 'Patch notes', d: 'Every big update summed up, with sources', u: '/patch-notes.html', x: 'update season patch new changes', w: 6 },
  { k: 'Tool', t: 'Screen Hz test', d: 'How many FPS your screen can really show', u: '/#screen', x: 'fps hz refresh rate 90 120 screen test', w: 6 },
  ...WATCH.map(([g, , q]) => ({ k: 'Video', t: `${g} videos`, d: 'Every video on the Zibno channel for this game', u: ytSearch(q), x: `${g} youtube video watch`, w: 4 })),
  ...CATEGORIES.map((c) => ({ k: 'Game', t: c.game, d: hubOf(c.game) ? hubOf(c.game).line : `${SORTED.filter((g) => g.game === c.game).length} guides`, u: `/guides/${c.slug}.html`, x: c.intro, w: 7 })),
  ...HUB.filter((h) => h.play).map((h) => ({ k: 'Guide', t: `How to play ${h.game}`, d: 'Download, login and lag fixes', u: playPath(h), x: `${h.game} download install login account apk ios android ping lag`, w: 5 })),
  ...SORTED.map((g) => ({ k: g.news ? 'News' : 'Guide', t: g.title, d: g.description, u: `/guides/${g.slug}.html`, x: `${g.game} ${g.body.filter(([t]) => t === 'h2').map(([, v]) => plain(v)).join(' ')}`, w: 3 })),
  ...GLOSSARY.map((e) => ({ k: 'Setting', t: e.term, d: `${e.game}: ${plain(cap(e.text))}`, u: `/guides/${e.guide.slug}.html${e.sec ? `#${slugify(e.sec)}` : ''}`, x: e.game, w: 1 })),
  { k: 'Game', t: 'Orbit Hop', d: 'Free one-tap space game by Zibno', u: '/play/orbit-hop/index.html', x: 'play free browser game', w: 2 },
  { k: 'Game', t: 'Voltlane', d: 'Free 60-second neon score attack by Zibno', u: '/play/voltlane/index.html', x: 'play free browser game', w: 2 },
  { k: 'Page', t: 'About Zibno', d: 'Who makes these guides and how', u: '/about.html', x: 'creator youtube channel', w: 0 },
  { k: 'Page', t: 'Contact', d: 'Brand deals, collabs and corrections', u: '/contact.html', x: 'email sponsor business', w: 0 },
];
mkdirSync('public', { recursive: true });
writeFileSync('public/search.json', JSON.stringify(INDEX));

// ---------------------------------------------------------------- about, contact, privacy, terms, 404
writeFileSync('about.html', page('About Zibno', 'Zibno is an FPS mobile gaming creator: early-access download guides and Chinese-to-English settings translations for Valorant Mobile, Delta Force and other mobile shooters.', `
<header class="phead"><h1>About Zibno</h1>
<p class="lede">I make guides for mobile shooters, with a focus on games that launch in China or in closed beta before they reach the rest of the world.</p></header>
<div class="prose">
<h2 id="what-i-do">What I do</h2>
<p>When a new shooter appears on mobile, the menus are often only in Chinese and the download steps are unclear. I show how to get the game, then go through the settings screen by screen and explain what every option does in plain English, so you can set up your controls properly on day one.</p>
<p>My channel, Zibno Official, has about ${STATS.subs} subscribers and ${STATS.videos} videos. My most-watched guides cover Valorant Mobile, Delta Force Mobile and High Energy Heroes, and one video has passed 90K views.</p>
<h2 id="how-guides-are-made">How guides are made</h2>
<ul><li>Each written guide is based on one of my own videos and follows what I explain in it, or on official sources, which are listed at the end of the guide.</li><li>I play on my own phone. I do not publish settings I have not looked at myself.</li><li>When a game updates, menus and options can change. Each guide shows the date it was last updated and links to its video so you can check.</li><li>If I am not sure what an option does, I say so instead of guessing.</li><li>News pages say what is officially confirmed and what is not. I do not post rumours as facts.</li><li>I remove or rewrite old guides that are no longer accurate or useful.</li></ul>
<h2 id="corrections">Corrections</h2>
<p>If something in a guide is wrong or out of date, <a href="/contact.html#corrections">tell me</a> and I will fix it and update the date on the page.</p>
<h2 id="sponsorships-and-affiliate-links">Sponsorships and affiliate links</h2>
<p>Some links are affiliate links, such as the booster app I use for the China versions of games. I only link tools I use myself, and I mark affiliate links where they appear. Sponsors do not get to review or change my guides. For brand deals and collaborations, see the <a href="/contact.html">contact page</a>.</p>
<h2 id="find-me">Find me</h2>
<ul>${SOCIAL.map(([n, h, u]) => `<li>${ext(u, `${n}: ${h}`)}</li>`).join('')}</ul>
</div>`, { path: '/about.html' }));

writeFileSync('contact.html', page('Contact Zibno', 'How to contact Zibno for brand deals, sponsored videos, early-access coverage, collaborations, corrections and questions about this site.', `
<header class="phead"><h1>Contact</h1>
<p class="lede">Brand deals, sponsored videos, early-access coverage, collabs, or a correction to one of my guides: here is how to reach me.</p></header>
<div class="prose">
<h2 id="email">Email</h2>
<p>${EMAIL ? `<a href="mailto:${EMAIL}">${EMAIL}</a>. This is the best way for business enquiries. I usually reply within a few days.` : 'Message me on Telegram or X below.'}</p>
<h2 id="social">Social</h2>
<ul>${SOCIAL.map(([n, h, u]) => `<li>${ext(u, `${n}: ${h}`)}</li>`).join('')}</ul>
<h2 id="corrections">Corrections</h2>
<p>Games update often, and menus or numbers in a guide can change. If something in a guide is wrong or out of date, email me with the page link and what changed, and I will fix it.</p>
<h2 id="please-note">Please note</h2>
<ul><li>I do not sell accounts, APKs, top-ups or game items, and I will never ask for your password or login codes.</li><li>Anyone messaging you as "Zibno" from another account is not me. My only accounts are the ones listed on this page.</li></ul>
</div>`, { path: '/contact.html' }));

writeFileSync('privacy.html', page('Privacy policy', 'How the Zibno website handles your data, cookies and advertising.', `
<header class="phead"><h1>Privacy policy</h1>
<p class="lede">Last updated: 11 December 2026</p></header>
<div class="prose">
<p>This website (the "site") is run by Zibno, the creator of the Zibno Official YouTube channel. This page explains what data is collected when you visit and how it is used.</p>
<h2>What I collect</h2>
<p>The site has no accounts, sign-ups or forms, and I do not ask for or store your name, email or other personal details. Like every website, the hosting provider may keep standard server logs (such as IP address, browser type and the pages requested) for security and performance.</p>
<h2>Cookies and advertising</h2>
<p>This site may show ads from Google AdSense. Third-party vendors, including Google, use cookies to serve ads based on your previous visits to this site and other websites. Google's use of advertising cookies lets it and its partners show ads to you based on those visits.</p>
<ul><li>You can turn off personalised ads in ${ext('https://www.google.com/settings/ads', 'Google Ads Settings')}.</li><li>You can opt out of some third-party vendors' cookies at ${ext('https://www.aboutads.info/choices/', 'aboutads.info')}.</li><li>When ads are switched on for this site, visitors from the EEA, UK and Switzerland will see a consent message from Google before any personalised ads are shown.</li></ul>
<p>Read more in ${ext('https://policies.google.com/technologies/ads', 'how Google uses data from sites that use its services')}.</p>
<h2>Embedded links and affiliate links</h2>
<p>Links to YouTube, X, Telegram and other sites take you to services with their own privacy policies. Some links are affiliate links, which means I may earn a small commission at no extra cost to you. They are labelled where they appear.</p>
<h2>Local storage</h2>
<p>The site remembers your light or dark mode choice, and the games may save your progress, such as high scores, in your browser's local storage. That data stays on your device.</p>
<h2>Children</h2>
<p>This site is not directed at children under 13, and I do not knowingly collect data from them.</p>
<h2>Contact</h2>
<p>Questions about this policy: ${EMAIL ? `email <a href="mailto:${EMAIL}">${EMAIL}</a>, or ` : ''}message me on ${ext('https://t.me/zibnoofficial', 'Telegram')} or ${ext('https://twitter.com/zibnoapex', 'X')}.</p>
</div>`, { path: '/privacy.html' }));

writeFileSync('terms.html', page('Terms of use', 'The terms for using the Zibno website: guides, games, links and advertising.', `
<header class="phead"><h1>Terms of use</h1>
<p class="lede">Last updated: 11 December 2026</p></header>
<div class="prose">
<p>By using this website (the "site") you agree to these terms. If you do not agree, please do not use the site.</p>
<h2>Guides and information</h2>
<p>The guides are written in good faith from my own videos and from official sources. Games change often, so settings, menus, release dates and requirements may be out of date by the time you read them. The guides are for general information only, and you use them at your own risk.</p>
<h2>Third-party games, apps and services</h2>
<p>Some guides explain how to use games, apps or services run by other companies, including versions released only in some regions. You are responsible for following the terms of those services and the laws where you live. I do not provide accounts, APKs, top-ups or game items.</p>
<h2>Games on this site</h2>
<p>The browser games on this site are free to play and are provided as they are, without any guarantee that they will always be available or work on every device.</p>
<h2>Links, affiliate links and advertising</h2>
<p>The site links to other websites that I do not control. Some links are affiliate links, and the site may show ads from Google AdSense. See the <a href="/privacy.html">privacy policy</a> for how advertising cookies work.</p>
<h2>Copyright and trademarks</h2>
<p>The text, the Zibno name and mascot, and the games on this site belong to Zibno. Please do not copy whole guides to other sites; a short quote with a link back is fine. Game names, logos and images belong to their owners and are used only to identify the games being discussed.</p>
<h2>Changes</h2>
<p>I may update these terms. The date at the top of this page shows when they last changed.</p>
<h2>Contact</h2>
<p>Questions about these terms: see the <a href="/contact.html">contact page</a>${EMAIL ? ` or email <a href="mailto:${EMAIL}">${EMAIL}</a>` : ''}.</p>
</div>`, { path: '/terms.html' }));

writeFileSync('404.html', page('Page not found', 'This page does not exist.', `<header class="phead"><h1>Page not found</h1><p class="lede">That page does not exist or has moved. Search for it instead:</p></header>${finder('nq', 'Search guides, settings, games…')}<p class="back"><a href="/">Go to the homepage</a> or browse the <a href="/guides/">guides</a>.</p>`));

// ---------------------------------------------------------------- sitemap + robots
const NL = String.fromCharCode(10);
if (SITE_URL) {
  const newest = SORTED[0].updated || SORTED[0].date;
  const urls = [['/', newest], ['/guides/', newest], ...CATEGORIES.map((c) => [`/guides/${c.slug}.html`, newest]), ['/about.html'], ['/contact.html'], ['/privacy.html'], ['/terms.html'], ['/guides/settings-glossary.html', newest], ['/release-tracker.html', CHECKED], ['/patch-notes.html', PATCHES[0].date], ...HUB.filter((h) => h.play).map((h) => [playPath(h), CHECKED]), ['/play/orbit-hop/'], ['/play/voltlane/'], ...GUIDES.map((g) => [`/guides/${g.slug}.html`, g.updated || g.date])];
  const body = urls.map(([u, d]) => `  <url><loc>${SITE_URL}${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join(NL);
  writeFileSync('public/sitemap.xml', ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', body, '</urlset>', ''].join(NL));
  writeFileSync('public/robots.txt', ['User-agent: *', 'Allow: /', `Sitemap: ${SITE_URL}/sitemap.xml`, ''].join(NL));
} else {
  writeFileSync('public/robots.txt', ['User-agent: *', 'Allow: /', ''].join(NL));
}
console.log('wrote home +', GUIDES.length, 'guides +', CATEGORIES.length, 'categories + glossary (' + GLOSSARY.length + ' settings) + index + about + contact + privacy + terms + 404 + search.json (' + INDEX.length + ')', EMAIL ? 'with email' : 'NO EMAIL');
