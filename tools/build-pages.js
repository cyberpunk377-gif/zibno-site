// Writes every page of the site as static HTML (real text in the HTML, for search and AdSense):
// the homepage, the guides, the guides index, game category pages, the settings glossary, the screen translator,
// about, contact, privacy, terms, 404, the search index, sitemap and robots.
//   bun tools/build-pages.js
// SITE_URL=https://yourdomain.com bun tools/build-pages.js  -> also writes sitemap.xml + robots.txt with the real address
// TRANSLATE_API=...  -> where the translator page sends screenshots. Default: the live Worker at api.zibnogaming.com
//                       (it also accepts localhost). TRANSLATE_API=/api/translate uses the Vite dev server's
//                       replay of tools/translate-mock.json instead, for offline tests.
import { GUIDES } from '../content/guides.js';
import { ARCHIVED_GUIDES } from '../content/archived-guides.js';
import { GAMES as VIDEO_GAMES, VIDEOS } from '../src/videos.js';
import { mkdirSync, writeFileSync } from 'node:fs';

const SITE_URL = (process.env.SITE_URL || '').replace(/\/$/, '');
const EMAIL = process.env.CONTACT_EMAIL || ''; // shown on the privacy, about, contact and terms pages when set
const TRANSLATE_API = process.env.TRANSLATE_API || 'https://api.zibnogaming.com/translate';
const YT = 'https://www.youtube.com/@Zibnoofficial';
const SOCIAL = [['YouTube', '@Zibnoofficial', YT], ['X (Twitter)', '@zibnoapex', 'https://twitter.com/zibnoapex'], ['Telegram', 't.me/zibnoofficial', 'https://t.me/zibnoofficial'], ['TikTok', '@zibnoofficial', 'https://www.tiktok.com/@zibnoofficial']];
const STATS = { subs: '6.9K', videos: '682', top: '91K' }; // channel numbers, update by hand
const YEAR = new Date().getFullYear();

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// [[guide-slug|link text]] inside any text becomes an internal link
const inline = (s) => esc(s).replace(/\[\[([a-z0-9-]+)\|([^\]]+)\]\]/g, (_, slug, text) => `<a href="/guides/${slug}.html">${text}</a>`);
const plain = (s) => s.replace(/\[\[[a-z0-9-]+\|([^\]]+)\]\]/g, '$1');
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
  { slug: 'fps-basics', game: 'FPS basics', image: '/covers/gyroscope.jpg',
    intro: 'Skills that work in every mobile shooter, whatever you play: gyroscope aiming, finger and claw layouts, sensitivity, and fixing lag, FPS drops and overheating.' },
];
const catOf = (game) => CATEGORIES.find((c) => c.game === game);

const NAV = [['Guides', '/guides/'], ['Translator', '/translate.html'], ['Settings', '/guides/settings-glossary.html'], ['Videos', '/#videos'], ['Games', '/#games'], ['About', '/about.html']];

// ---------------------------------------------------------------- page shell
// the Zibno mark: the channel's tilted mint-green Z with a black outline, as a vector (header, footer, favicon)
const ZPATH = 'M9 5.5 34 8 31.5 16.5 20.5 25 32.5 26 30.5 34.5 5.5 32.5 8 23.5 19 15.5 7.5 14.5Z';
const MARK = `<svg class="mark" viewBox="0 0 40 40" aria-hidden="true"><path d="${ZPATH}" fill="#2ee8a8" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
const ICON = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  sun: '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
};
// set the saved theme before the first paint so there is no flash
const THEME_BOOT = "try{const t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}";
const finder = (id, placeholder, big = false) => `<div class="finder" role="search"><label class="finder-box"><span class="sr-only">Search Zibno</span>${ICON.search}<input id="${id}" type="search" placeholder="${placeholder}" autocomplete="off" spellcheck="false" aria-controls="${id}-r">${big ? '<kbd>/</kbd>' : ''}</label><ul class="results" id="${id}-r" role="listbox"></ul></div>`;

// cls: home | guide | list | doc (doc = narrow prose column)
const page = (title, desc, main, { path = '', image = '/hero/plate.jpg', type = 'website', ld = [], cls = 'doc', fullTitle = '', head = '', script = '' } = {}) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f5f5f3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0f0f12" media="(prefers-color-scheme: dark)">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 40 40%22%3E%3Cpath d=%22${ZPATH.replace(/ /g, '%20')}%22 fill=%22%232ee8a8%22 stroke=%22%23000%22 stroke-width=%222.6%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E">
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
<div><a class="logo" href="/" aria-label="Zibno home">${MARK}<span>Zibno</span></a><p>Mobile shooter guides, every settings menu in English, and a free screen translator for Chinese games.</p></div>
<div><h3>Guides</h3><ul><li><a href="/guides/">All guides</a></li>${CATEGORIES.map((c) => `<li><a href="/guides/${c.slug}.html">${esc(c.game)}</a></li>`).join('')}<li><a href="/guides/settings-glossary.html">Settings glossary</a></li></ul></div>
<div><h3>Tools and play</h3><ul><li><a href="/translate.html">Screen translator</a></li><li><a href="/play/orbit-hop/index.html">Orbit Hop</a></li><li><a href="/play/voltlane/index.html">Voltlane</a></li><li><a href="/#videos">Videos</a></li></ul></div>
<div><h3>Zibno</h3><ul><li><a href="/about.html">About</a></li><li><a href="/contact.html">Contact</a></li>${SOCIAL.map(([n, , h]) => `<li>${ext(h, n)}</li>`).join('')}<li><a href="/privacy.html">Privacy</a></li><li><a href="/terms.html">Terms</a></li></ul></div>
</div>
<p class="wrap legal">© ${YEAR} Zibno. Zibno is an independent creator and is not affiliated with or endorsed by Riot Games, Tencent, TiMi, Electronic Arts or Respawn. Game names and images belong to their owners. Some links on this site are affiliate links; I may earn a commission at no cost to you.</p>
</footer>
${script}</body>
</html>
`;

const AUTHOR = { '@type': 'Person', name: 'Zibno', url: YT };
// guides written from the web may have no video of mine: they use game art instead (g.image)
const thumb = (g) => (g.video ? `/videos/${g.video}.jpg` : g.image);
const kick = (g) => (g.news ? 'News' : esc(g.game));
// reading time from the guide's own text, about 220 words a minute
const mins = (g) => Math.max(1, Math.round((JSON.stringify(g.body).replace(/<[^>]*>/g, ' ').match(/[A-Za-z0-9']+/g) || []).length / 220));
const when = (g) => `${longDate(g.updated || g.date)} · ${mins(g)} min read`;
const card = (g) => `<a class="card" href="/guides/${g.slug}.html" data-game="${slugify(g.game)}"><figure><img src="${thumb(g)}" alt="" loading="lazy" width="640" height="360"></figure><span class="card-body"><span class="tag">${kick(g)}</span><b>${esc(g.title)}</b><p>${esc(g.description)}</p><em>${when(g)}</em></span></a>`;
const SORTED = [...GUIDES].sort((a, b) => (b.updated || b.date).localeCompare(a.updated || a.date));
const authorBox = `<aside class="author" aria-label="About the author">
<span class="avatar" aria-hidden="true">Z</span>
<div><b>Written by Zibno</b><p>I make mobile shooter guides on YouTube (${STATS.subs} subscribers, ${STATS.videos} videos), focused on games that launch in China or closed beta first. I check settings on my own phone and list my sources. <a href="/about.html#how-guides-are-made">How I make guides</a> · <a href="/contact.html#corrections">Report a correction</a></p></div>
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
  const credit = g.video ? (g.relatedVideo ? 'Related video on my channel' : 'Based on my video') : g.image.startsWith('/covers/') ? 'Cover by Zibno' : 'Game art belongs to its owners';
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
<figure class="gfig"><img src="${thumb(g)}" alt="${esc(g.video ? `${g.title}, video thumbnail` : g.game)}" width="1280" height="720" fetchpriority="high"><figcaption>${credit}</figcaption>${g.video ? `<a class="watch" href="https://www.youtube.com/watch?v=${g.video}" target="_blank" rel="noopener"><i aria-hidden="true"></i>Watch the video</a>` : ''}</figure>
${toc.length > 2 ? `<details class="toc-m"><summary>On this page</summary>${tocList}</details>` : ''}
<article class="prose">
${g.body.map(block).join('\n')}
<p class="by">${!g.video && !g.body.some(([t]) => t === 'src') ? 'Written by Zibno. Menu names differ between games, so look for the closest option in yours.'
  : !g.body.some(([t]) => t === 'src') ? 'Written by Zibno, based on my video. Settings can change with game updates.'
  : g.video && !g.relatedVideo ? 'Written by Zibno, based on my video, with extra research from the sources listed above. Settings can change with game updates.'
  : 'Written by Zibno from the sources listed above. I update this page when something official changes.'}</p>
${/settings/.test(g.slug) ? '<p class="tip"><b>Menus still in Chinese?</b> Take a screenshot and drop it into the <a href="/translate.html">screen translator</a>: every label comes back in English.</p>' : ''}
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

for (const c of CATEGORIES) {
  const list = SORTED.filter((g) => g.game === c.game);
  const path = `/guides/${c.slug}.html`;
  writeFileSync(`guides/${c.slug}.html`, page(`${c.game} guides`, `${c.game} guides by Zibno: ${list.length} guides on settings in English, downloads and news.`, `
<header class="phead"><p class="crumb"><a href="/">Home</a> / <a href="/guides/">Guides</a> / ${esc(c.game)}</p><h1>${esc(c.game)}</h1>
<p class="lede">${esc(c.intro)}</p></header>
<div class="grid">${list.map(card).join('')}</div>
<p class="back"><a href="/guides/">See all ${GUIDES.length} guides</a></p>`, { path, image: c.image, cls: 'list', ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${c.game} guides`, hasPart: list.map((g) => ({ '@type': 'Article', headline: g.title, url: abs(`/guides/${g.slug}.html`) })) }] }));
}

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
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
writeFileSync('guides/settings-glossary.html', page('Mobile shooter settings glossary', `${GLOSSARY.length} settings from Valorant Mobile, Delta Force Mobile and High Energy Heroes explained in plain English, with a search box and a link to the full guide for each one.`, `
<header class="phead"><p class="crumb"><a href="/">Home</a> / <a href="/guides/">Guides</a> / Settings glossary</p><h1>Settings glossary</h1>
<p class="lede">${GLOSSARY.length} settings from ${glossGames.join(', ').replace(/, ([^,]*)$/, ' and $1')}, explained in plain English. Type a setting name, or part of what it does.</p>
<div class="listfind"><label class="finder-box">${ICON.search}<input type="search" id="gq" placeholder="gyroscope, walk, smart fire…" aria-label="Search the settings glossary" autocomplete="off"><small id="gcount" aria-live="polite"></small></label></div>
<div class="chips">${glossGames.map((game) => `<a class="chip" href="#${slugify(game)}">${esc(game)} <i>${GLOSSARY.filter((e) => e.game === game).length}</i></a>`).join('')}<a class="chip" href="/translate.html">Not here? Translate a screenshot</a></div></header>
${glossGames.map((game) => `<section class="gloss" id="${slugify(game)}"><h2>${esc(game)}</h2><dl>${GLOSSARY.filter((e) => e.game === game).sort((a, b) => a.term.localeCompare(b.term)).map((e) => `<div class="gitem"><dt>${esc(e.term)}</dt><dd>${inline(cap(e.text))} <a class="gsrc" href="/guides/${e.guide.slug}.html${e.sec ? `#${slugify(e.sec)}` : ''}">Read more: ${esc(e.guide.title)}${e.sec ? ` › ${esc(e.sec)}` : ''}</a></dd></div>`).join('')}</dl></section>`).join('\n')}
<p class="back" id="gnone" hidden>No setting matches that. Try a shorter word, <a href="/translate.html">translate a screenshot</a>, or <a href="/guides/">browse all guides</a>.</p>`, { path: '/guides/settings-glossary.html', cls: 'list', ld: [{ '@context': 'https://schema.org', '@type': 'DefinedTermSet', name: 'Mobile shooter settings glossary', url: abs('/guides/settings-glossary.html'),
  hasDefinedTerm: GLOSSARY.map((e) => ({ '@type': 'DefinedTerm', name: e.term, description: plain(cap(e.text)), inDefinedTermSet: abs('/guides/settings-glossary.html') })) }] }));

// ---------------------------------------------------------------- screen translator
writeFileSync('translate.html', page('Game screen translator: Chinese game screenshots in English', 'Free tool: upload, drop or paste a screenshot of a Chinese mobile or PC game and every menu label comes back in English, drawn right on top of the Chinese.', `
<div class="tr-page tr-app" id="tr-app">
<header>
<h1>Game screen translator</h1>
<p>Chinese game screenshots, in English. Every label is translated in place, in the short style English game menus use.</p>
</header>
<label class="up" id="tr-up" for="tr-file">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>
<b>Upload screenshot</b>
<small>or drop or paste an image here</small>
<input type="file" id="tr-file" accept="image/png,image/jpeg,image/webp,image/gif">
</label>
<div class="tr-view">
<div class="stage" id="tr-stage">
<div class="pic" id="tr-pic">
<canvas id="tr-src" role="img" aria-label="Your screenshot"></canvas>
<canvas id="tr-out" role="img" aria-label="Your screenshot with the Chinese text replaced by English"></canvas>
</div>
<div class="tr-status"><span class="spin"></span><span>Translating…</span></div>
</div>
<button type="button" class="tr-x" id="tr-x" aria-label="Close this screenshot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
</div>
<div class="tr-under"><span class="tr-mode" id="tr-mode" hidden></span><p class="tr-hint">Tap the picture to see the original.</p><button type="button" class="btn ghost tr-save" id="tr-save">Save image</button></div>
<p class="tr-msg" id="tr-msg" role="status"></p>
<section class="tr-hist" id="tr-hist" hidden aria-labelledby="tr-hist-title">
<div class="tr-hhead"><h2 id="tr-hist-title">History</h2><button type="button" class="tr-clear" id="tr-clear">Clear all</button></div>
<p class="tr-hnote">Your last 20 translations, saved only in this browser. Opening one does not upload it again.</p>
<ul class="tr-hlist" id="tr-hlist"></ul>
</section>
<div class="tr-how">
<div><b>1. Screenshot</b>Settings, store, lobby, events: any screen with Chinese text.</div>
<div><b>2. Upload or paste</b>Drop the picture here, or press Ctrl V. Phones: tap Upload.</div>
<div><b>3. Read it in English</b>Tap the result to flip back to the original and compare.</div>
</div>
</div>`, { path: '/translate.html', cls: 'tool', head: `<meta name="translate-api" content="${esc(TRANSLATE_API)}">\n`, script: '<script type="module" src="/src/translate.js"></script>\n',
  ld: [{ '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Game screen translator', url: abs('/translate.html'), applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, author: AUTHOR }] }));

// ---------------------------------------------------------------- homepage
{
  const vid = ([id, game, title, views, top]) => `<a class="card" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener" data-game="${game}"${top ? '' : ' data-extra hidden'}><figure><img src="/videos/${id}.jpg" alt="" loading="lazy" width="640" height="360"></figure><span class="card-body"><span class="tag">${esc(VIDEO_GAMES[game])}</span><b>${esc(title)}</b><em>${views} views</em></span></a>`;
  const vgames = [...new Set(VIDEOS.map((v) => v[1]))];
  const others = SORTED.filter((g) => !catOf(g.game));
  const tiles = [
    ...CATEGORIES.map((c) => ({ name: c.game, href: `/guides/${c.slug}.html`, img: c.image, n: SORTED.filter((g) => g.game === c.game).length })),
    { name: 'More games', href: '/guides/', img: '/hero/card_apex.jpg', n: others.length },
  ];
  const XL = [['画质', 'Graphics', 'Ultra'], ['陀螺仪', 'Gyroscope', 'On'], ['灵敏度', 'Sensitivity', '120'], ['开火按钮', 'Fire button', 'Tap']];
  writeFileSync('index.html', page('Zibno: mobile shooter guides, settings in English and news', 'Mobile shooter guides by Zibno: download guides for China and beta releases, every settings menu translated into English, a free screen translator for Chinese games, and news for Valorant Mobile and Delta Force.', `
<section class="hero">
<div class="wrap">
<p class="eyebrow"><b>New</b>Translate any Chinese game screen</p>
<h1>Mobile shooters, <em>in plain English.</em></h1>
<p class="hero-dek">Guides, every settings menu translated, and a screen translator for games that launch in China first. Find what you need in seconds.</p>
${finder('hq', 'Search a game, setting or guide…', true)}
<div class="chips">${CATEGORIES.map((c) => `<a class="chip" href="/guides/${c.slug}.html">${esc(c.game)}</a>`).join('')}<a class="chip" href="/translate.html">Screen translator</a><a class="chip" href="/guides/settings-glossary.html">Settings glossary</a></div>
</div>
</section>

<section class="wrap sec reveal" aria-labelledby="tools-title">
<h2 class="sr-only" id="tools-title">Tools</h2>
<div class="tools">
<a class="tool" href="/translate.html"><span class="tag">Free tool</span><h3>Screen translator</h3><p>Screenshot a Chinese game, drop it in, and every label comes back in English, right where it was.</p>
<div class="demo" aria-hidden="true">${XL.map(([zh, en, v], i) => `<p><s style="--i:${i}">${zh}<span>${en}</span></s><em>${v}</em></p>`).join('')}</div>
<span class="go">Translate a screenshot</span></a>
<a class="tool" href="/guides/settings-glossary.html"><span class="tag">Look it up</span><h3>Settings glossary</h3><p>Every option from my settings guides, explained in one line each, with a link to the full guide.</p><span class="gloss-big">${GLOSSARY.length}</span><p>settings across ${glossGames.length} games</p><span class="go">Open the glossary</span></a>
</div>
</section>

<section class="wrap sec reveal" aria-labelledby="latest-title">
<header class="sec-head"><div><h2 id="latest-title">Latest guides</h2><p>Fresh settings, downloads and news.</p></div><a class="more" href="/guides/">All ${GUIDES.length}</a></header>
<div class="grid">${SORTED.slice(0, 8).map(card).join('')}</div>
</section>

<section class="wrap sec reveal" aria-labelledby="games-title">
<header class="sec-head"><h2 id="games-title">Browse by game</h2></header>
<div class="games-row">${tiles.map((t) => `<a class="gtile" href="${t.href}" style="--img:url(${t.img})"><b>${esc(t.name)}</b><span>${t.n} guide${t.n === 1 ? '' : 's'}</span></a>`).join('')}</div>
</section>

<section class="wrap sec reveal" id="videos" aria-labelledby="vids-title">
<header class="sec-head"><div><h2 id="vids-title">Most watched</h2><p>From the Zibno Official channel.</p></div>${ext(`${YT}/videos`, `<span class="more">All ${STATS.videos} videos</span>`)}</header>
<div class="chips filters" role="tablist" aria-label="Filter videos by game" data-filter="#vids"><button class="chip" role="tab" data-game="all" aria-selected="true">Top picks</button>${vgames.map((k) => `<button class="chip" role="tab" data-game="${k}" aria-selected="false">${esc(VIDEO_GAMES[k])}</button>`).join('')}</div>
<div class="grid vids" id="vids">${VIDEOS.map(vid).join('')}</div>
</section>

<section class="wrap sec reveal" id="games" aria-labelledby="play-title">
<header class="sec-head"><div><h2 id="play-title">Free games</h2><p>Made by me. They run in your browser, no download.</p></div></header>
<div class="play">
<a class="pgame" href="/play/orbit-hop/index.html" target="_blank" rel="noopener"><img src="/play/orbit-hop/poster.jpg" alt="Orbit Hop gameplay" loading="lazy" width="320" height="420"><div><span class="tag">One tap</span><b>Orbit Hop</b><p>Tap to jump from planet to planet. Gravity bends your flight, so time it right, grab the stars and unlock five astronaut skins.</p><span class="go">Play now →</span></div></a>
<a class="pgame" href="/play/voltlane/index.html" target="_blank" rel="noopener"><img src="/play/voltlane/poster.jpg" alt="Voltlane gameplay" loading="lazy" width="320" height="420"><div><span class="tag">60-second score attack</span><b>Voltlane</b><p>Fly 16 jets armed with guns, rockets and sabers, smash through walls and chain cores up to x8.</p><span class="go">Play now →</span></div></a>
</div>
</section>

<section class="wrap sec reveal" aria-labelledby="about-title">
<div class="about-strip">
<span class="avatar" style="width:84px;height:84px;font-size:34px" aria-hidden="true">Z</span>
<div><h2 id="about-title">Hi, I'm Zibno</h2><p>I make videos about mobile shooters, with a focus on games that release in China or closed beta first, when the menus are still in Chinese and nobody has explained them yet. Every guide is checked on my own phone, with sources linked.</p>
<p class="stats"><span><b>${STATS.subs}</b>subscribers</span><span><b>${STATS.videos}</b>videos</span><span><b>${STATS.top}</b>top video</span></p></div>
<a class="btn" href="${YT}?sub_confirmation=1" target="_blank" rel="noopener">Subscribe</a>
</div>
</section>`, { path: '/', cls: 'home', fullTitle: 'Zibno: mobile shooter guides, settings in English and news', ld: [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Zibno', url: abs('/'), publisher: { ...AUTHOR, sameAs: SOCIAL.map((s) => s[2]) } }] }));
}

// ---------------------------------------------------------------- search index for the instant search
// k: kind label, t: title, d: one line, u: link, x: extra words to match, w: weight
const INDEX = [
  { k: 'Tool', t: 'Screen translator', d: 'Translate a Chinese game screenshot into English', u: '/translate.html', x: 'translate chinese english screenshot ocr camera menu', w: 8 },
  { k: 'Tool', t: 'Settings glossary', d: `${GLOSSARY.length} settings explained in plain English`, u: '/guides/settings-glossary.html', x: 'settings options menu explained', w: 6 },
  ...CATEGORIES.map((c) => ({ k: 'Game', t: c.game, d: `${SORTED.filter((g) => g.game === c.game).length} guides`, u: `/guides/${c.slug}.html`, x: c.intro, w: 7 })),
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

writeFileSync('privacy.html', page('Privacy policy', 'How the Zibno website handles your data, cookies, advertising and screenshots sent to the screen translator.', `
<header class="phead"><h1>Privacy policy</h1>
<p class="lede">Last updated: 11 December 2026</p></header>
<div class="prose">
<p>This website (the "site") is run by Zibno, the creator of the Zibno Official YouTube channel. This page explains what data is collected when you visit and how it is used.</p>
<h2>What I collect</h2>
<p>The site has no accounts, sign-ups or forms, and I do not ask for or store your name, email or other personal details. Like every website, the hosting provider may keep standard server logs (such as IP address, browser type and the pages requested) for security and performance.</p>
<h2 id="screen-translator">Screen translator</h2>
<p>When you use the <a href="/translate.html">screen translator</a>, the screenshot you choose is sent from your browser to my server and from there to Google's Gemini API, which reads the text and translates it. I do not store your screenshots, and the translated picture is made in your browser. When that online service is busy, the translator switches to on-device mode: your browser downloads free open-source text-reading and translation models (from the jsDelivr and Hugging Face file servers) and reads and translates the screenshot on your own device, so the picture is not uploaded at all. In Chrome, the browser's own built-in translator may be used for that step. The translator's History list keeps your last 20 translations in your own browser's storage on your device; they are never uploaded, and you can delete them at any time with Clear all. Google processes the image under the ${ext('https://ai.google.dev/gemini-api/terms', 'Gemini API terms')}, which allow Google to use content sent through the free tier to improve its products. Please do not upload screenshots that show personal information, such as your account ID, phone number or payment details.</p>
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

writeFileSync('terms.html', page('Terms of use', 'The terms for using the Zibno website: guides, the screen translator, games, links and advertising.', `
<header class="phead"><h1>Terms of use</h1>
<p class="lede">Last updated: 11 December 2026</p></header>
<div class="prose">
<p>By using this website (the "site") you agree to these terms. If you do not agree, please do not use the site.</p>
<h2>Guides and information</h2>
<p>The guides are written in good faith from my own videos and from official sources. Games change often, so settings, menus, release dates and requirements may be out of date by the time you read them. The guides are for general information only, and you use them at your own risk.</p>
<h2>Screen translator</h2>
<p>The screen translator uses machine translation, which can be wrong or miss text. Use it as a guide, not as an exact translation. Only upload screenshots you have the right to share, and see the <a href="/privacy.html#screen-translator">privacy policy</a> for how they are handled.</p>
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
  const urls = [['/', newest], ['/guides/', newest], ...CATEGORIES.map((c) => [`/guides/${c.slug}.html`, newest]), ['/translate.html'], ['/about.html'], ['/contact.html'], ['/privacy.html'], ['/terms.html'], ['/guides/settings-glossary.html', newest], ['/play/orbit-hop/'], ['/play/voltlane/'], ...GUIDES.map((g) => [`/guides/${g.slug}.html`, g.updated || g.date])];
  const body = urls.map(([u, d]) => `  <url><loc>${SITE_URL}${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join(NL);
  writeFileSync('public/sitemap.xml', ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', body, '</urlset>', ''].join(NL));
  writeFileSync('public/robots.txt', ['User-agent: *', 'Allow: /', `Sitemap: ${SITE_URL}/sitemap.xml`, ''].join(NL));
} else {
  writeFileSync('public/robots.txt', ['User-agent: *', 'Allow: /', ''].join(NL));
}
console.log('wrote home +', GUIDES.length, 'guides +', CATEGORIES.length, 'categories + glossary (' + GLOSSARY.length + ' settings) + translator + index + about + contact + privacy + terms + 404 + search.json (' + INDEX.length + ')', EMAIL ? 'with email' : 'NO EMAIL', '| translator API:', TRANSLATE_API);
