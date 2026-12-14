// The game hub: one entry per game the channel covers, the release tracker, patch notes and the latest uploads.
// Rendered by tools/build-pages.js. Facts here need a source; when there is none, say "not announced" or leave it out.
// Last checked: 11 December 2026.
export const CHECKED = '2026-12-11';

// status: 'cn' = only released in China, 'global' = out worldwide, 'unclear' = could not confirm
// play: the blocks of the game's "How to play" page (same block types as content/guides.js), or null
export const HUB = [
  {
    game: 'Valorant Mobile', slug: 'valorant-mobile', status: 'cn', statusText: 'China only',
    line: 'Out in China since 19 August 2025. No global date yet.',
    image: '/hero/card_valorant.jpg',
    settings: ['valorant-mobile-lobby-settings-english', 'valorant-mobile-basic-settings', 'valorant-mobile-gyroscope-fire-button-graphics'],
    play: [
      ['p', 'Valorant Mobile is only officially released in China, by Riot Games and Tencent. There is no global version yet, so today the only official way to play is the Chinese version. This page sums up what you need, using only official downloads and logins. The full walkthrough with screenshots is in [[valorant-mobile-china-pre-register|my China version guide]].'],
      ['h2', 'Download'],
      ['ul', [
        'Android: download it from the official Valorant Mobile China website or TapTap\'s own website. Do not install APKs from other sites. Valorant Mobile has said that leaked or modified game packages will not be able to play.',
        'iPhone: the game is in the Chinese App Store, so you need an Apple ID with China as its region. Make a separate Apple ID for this instead of changing your main one, which can cancel subscriptions.',
        'Space: keep at least 8 GB free on Android and 10 GB on iPhone for the game and its first updates.',
      ]],
      ['h2', 'Log in'],
      ['ul', [
        'You sign in with a QQ or WeChat account, like other Tencent games in China.',
        'Chinese rules require real-name verification for every player. The account must be verified with your own identity before you can play.',
      ]],
      ['tip', 'If your account cannot pass real-name verification, you cannot play the China version. Do not buy a verified account, borrow someone else\'s ID or pay a stranger to "verify" you: it breaks the game\'s rules, and it is the most common way accounts get stolen.'],
      ['h2', 'Fix lag'],
      ['ul', [
        'The servers are in mainland China. From South and Southeast Asia, ping is usually playable; from Europe or the Americas it will be high.',
        'Play on Wi-Fi, close other downloads and turn off battery saver.',
        'Drop graphics and lock the frame rate your phone can hold. [[mobile-shooter-lag-fps-overheating-fix|My lag and FPS fix guide]] goes through it step by step.',
      ]],
      ['h2', 'Next steps'],
      ['ul', [
        '[[valorant-mobile-lobby-settings-english|The lobby and settings in English]], so you can find your way around the Chinese menus.',
        '[[valorant-mobile-basic-settings|Basic settings explained]] and [[valorant-mobile-gyroscope-fire-button-graphics|gyroscope, fire button and graphics]].',
        '[[valorant-mobile-global-release-status|What we know about the global release]].',
      ]],
    ],
    src: [
      ['Fragster: Valorant Mobile debuts in China (August 2025)', 'https://www.fragster.com/valorant-mobile-debuts-in-china-with-5v5-tactical-action/'],
      ['GearUP: How to download and play Valorant Mobile CN (account and verification steps)', 'https://www.gearupbooster.com/blog/how-to-play-valorant-mobile-china-version.html'],
    ],
  },
  {
    game: 'Delta Force', slug: 'delta-force', status: 'global', statusText: 'Out worldwide',
    line: 'Mobile launched worldwide on 21 April 2025. Season 12 "Aurora" is live.',
    image: '/hero/card_deltaforce.jpg',
    settings: ['delta-force-mobile-settings-english'],
    play: [
      ['p', 'Delta Force is out worldwide on PC, console and mobile, so you do not need the Chinese version to play it. Garena publishes it in its regions, and Delta Force Mobile launched worldwide on 21 April 2025. The China version is a separate release with its own accounts.'],
      ['h2', 'Download'],
      ['ul', [
        'Mobile: get it from Google Play or the App Store in your country, or from the official Garena Delta Force website in Garena regions.',
        'iPhone: Season 12 needs iOS 13 or newer, according to Garena\'s patch notes.',
        'Check your phone first: [[delta-force-mobile-requirements-cross-progression|requirements, cross-progression and controller support]].',
      ]],
      ['h2', 'Log in'],
      ['ul', [
        'Use the login options shown in the version you installed.',
        'On Garena servers your account is shared between mobile and PC, so log in with the same Garena account on both to keep your progress.',
        'The Chinese version is only needed if you want to play on the China servers. It uses QQ or WeChat and real-name verification like other Tencent games in China.',
      ]],
      ['h2', 'Fix lag'],
      ['ul', [
        'Play on Wi-Fi when you can, and close other downloads and streaming apps.',
        'Delta Force is a heavy game: start on low or medium graphics and raise them only if your FPS stays stable.',
        'If the settings offer extra map or resource downloads, get them over Wi-Fi before you play.',
        'More fixes: [[mobile-shooter-lag-fps-overheating-fix|lag, FPS drops and overheating]].',
      ]],
      ['h2', 'Next steps'],
      ['ul', [
        '[[delta-force-mobile-settings-english|Delta Force Mobile settings in English]] (China version menus, translated).',
        '[[delta-force-warfare-mode-tips|Warfare mode tips]] and [[delta-force-season-reorientation-guide|the Season 11 guide]].',
        'The newest season changes are on the [[/patch-notes.html#delta-force|patch notes page]].',
      ]],
    ],
    src: [
      ['Barchart: Delta Force Mobile launches April 21 after 25 million pre-registrations', 'https://www.barchart.com/story/news/31969486/delta-force-mobile-version-and-new-season-eclipse-vigil-deploys-on-april-21-new-pre-registration-reward-unlocked'],
      ['Garena Delta Force: Garena to publish Delta Force on mobile and PC', 'https://deltaforce.garena.com/en/news/announcement/TZB3DE'],
      ['Garena Delta Force: S12 version patch notes', 'https://deltaforce.garena.com/en/news/all/GWPGVY'],
    ],
  },
  {
    game: 'High Energy Heroes', slug: 'high-energy-heroes', status: 'cn', statusText: 'China only',
    line: 'Tencent\'s Apex-style hero battle royale. Out in China since September 2023.',
    image: '/videos/49PDoCBdHwA.jpg',
    intro: 'High Energy Heroes is Tencent\'s hero battle royale, often called Apex Mobile 2.0. It has been out in China since September 2023 and has no confirmed global version. These guides translate its settings and explain how to play it.',
    settings: ['high-energy-heroes-settings-english'],
    play: [
      ['p', 'High Energy Heroes is a Tencent hero battle royale released only in China, in September 2023. It plays a lot like the closed Apex Legends Mobile. There is no global version, so the Chinese version is the only official way to play.'],
      ['h2', 'Download'],
      ['ul', [
        'Android: download the APK from the official High Energy Heroes website. Avoid random APK sites, which can carry modified or outdated files.',
        'iPhone: it is in the Chinese App Store, so you need an Apple ID with China as its region. Make a separate Apple ID for it.',
      ]],
      ['h2', 'Log in'],
      ['ul', [
        'You sign in with a QQ or WeChat account.',
        'Real-name verification is required by Chinese rules. If your account cannot pass it with your own identity, you cannot play. Never buy or borrow a verified account.',
      ]],
      ['h2', 'Fix lag'],
      ['ul', [
        'The servers are in mainland China, so expect higher ping the further away you are.',
        'Play on Wi-Fi and set FPS to the highest option your phone holds steadily. See [[mobile-shooter-lag-fps-overheating-fix|my lag and FPS fix guide]].',
      ]],
      ['h2', 'Next steps'],
      ['ul', ['[[high-energy-heroes-settings-english|High Energy Heroes settings in English]], with the best setup for 2, 3 or 4 fingers.']],
    ],
    src: [
      ['GamingonPhone: High Energy Heroes launched in China (September 2023)', 'https://gamingonphone.com/news/high-energy-heroes-tencents-version-of-apex-legends-mobile-gets-launched-in-china/'],
      ['Pocket Gamer: Everything we know about High Energy Heroes', 'https://www.pocketgamer.com/high-energy-heroes/everything-we-know/'],
    ],
  },
  {
    game: 'Ace Force 2', slug: 'ace-force-2', status: 'unclear', statusText: 'Status unclear',
    line: 'Tencent\'s 5v5 hero shooter. Android early access began in July 2024.',
    image: '/videos/aJSiMk-vIO4.jpg',
    intro: 'Ace Force 2 is a 5v5 hero shooter from Tencent and MoreFun Studios. Android early access began in July 2024. I could not confirm whether it is still available in 2026, so check the official store page before you download anything.',
    settings: [],
    play: null,
    src: [],
  },
];

// Release tracker: official dates only. global: the date string, or '' for "not announced".
export const TRACKER = [
  { game: 'Valorant Mobile', by: 'Riot Games and Tencent', china: '19 August 2025', global: '', note: 'Shown at Tencent\'s Gamescom 2026 exhibition, but no global date, beta or pre-registration has been announced.',
    src: [['Fragster: launch in China', 'https://www.fragster.com/valorant-mobile-debuts-in-china-with-5v5-tactical-action/'], ['Outlook India Respawn: still no global date', 'https://respawn.outlookindia.com/gaming/gaming-news/valorant-mobile-global-launch-what-we-know-so-far']] },
  { game: 'High Energy Heroes', by: 'Tencent', china: 'September 2023', global: '', note: 'Still updated in China. No global version has been announced.',
    src: [['GamingonPhone: launch in China', 'https://gamingonphone.com/news/high-energy-heroes-tencents-version-of-apex-legends-mobile-gets-launched-in-china/']] },
  { game: 'Delta Force (mobile)', by: 'Tencent, published by Garena in its regions', china: '', global: '21 April 2025', note: 'Out worldwide on Google Play and the App Store, with progress shared with PC on Garena accounts.',
    src: [['Barchart: mobile launches 21 April', 'https://www.barchart.com/story/news/31969486/delta-force-mobile-version-and-new-season-eclipse-vigil-deploys-on-april-21-new-pre-registration-reward-unlocked']] },
  { game: 'Ace Force 2', by: 'Tencent and MoreFun Studios', china: '', global: 'July 2024 (Android early access)', note: 'Early access opened on Google Play and the official website. I could not confirm whether it is still available.',
    src: [['Game Developer: press release, open for download', 'https://gamedeveloper.com/press-release/ace-force-2-the-5v5-hero-based-tactical-mobile-shooter-open-for-download-now']] },
];

// Patch notes in English: newest first. Only updates with a source.
export const PATCHES = [
  { game: 'Delta Force', date: '2026-12-10', title: 'Cozy Winter update', official: false,
    items: ['A winter event with a Lucky Hat reward.', 'A new "Silent Beginning" draw.', 'Mid-season balance adjustments, applied without downtime.'],
    src: [['Happy Gamer: Cozy Winter update adds Lucky Hat and Silent Beginning draw', 'https://happygamer.com/delta-force-cozy-winter-update-lucky-hat-silent-beginning-draw-194710/']] },
  { game: 'Delta Force', date: '2026-11-10', title: 'Season 12 "Aurora"', official: true,
    items: [
      'New Assault operator Martelo (Veronica Cardozo).',
      'New AN-94 assault rifle (5.45x39mm) and new ammo: .300BLK TIV and TTV, 5.56x45mm CINDER, 9x19mm 7N30 and 5.45mm SPALL.',
      'Brakkesh 2.0, a major Operations rework. New Warfare map Zenith Port; Akh Canal leaves the rotation.',
      'New hard operation AZ3 "Supercritical", expected from 18 December 2026 to 25 January 2027.',
      'Thermobaric Bomb added to Call-in Attack. Free Battlefield now starts with as few as 2 players instead of 20.',
      'Mobile: press your equipped weapon\'s slot again to switch straight to melee.',
      'iPhone: iOS 13 or newer is now needed.',
    ],
    src: [['Garena Delta Force: S12 version patch notes', 'https://deltaforce.garena.com/en/news/all/GWPGVY']] },
  { game: 'Delta Force', date: '2026-10-15', title: 'Polaris Patrol and balance changes', official: true, guide: 'delta-force-polaris-patrol-guide',
    items: ['Polaris Patrol, a limited Operations mode where your squad plays as Security Director Desmoulins, runs from 16 October 2026 to 27 January 2027.', 'Rover\'s dogs nerfed in Operations: damage is split between dogs and each lasts 40 seconds instead of 50.'],
    src: [['Garena Delta Force: Update, October 15', 'https://deltaforce.garena.com/en/news/announcement/NDXE4K']] },
  { game: 'Delta Force', date: '2026-09-08', title: 'Season 11 "Reorientation" (2nd anniversary)', official: true, guide: 'delta-force-season-reorientation-guide',
    items: ['New Support operator Rover and his military dog.', 'Layali Grove 2.0 with three new areas.', 'New Warfare map The Mog, plus new guns, a new vehicle and mobile changes.'],
    src: [['Garena Delta Force: S11 version patch notes', 'https://deltaforce.garena.com/en/news/announcement/PA6CZD']] },
];

// Latest uploads from the channel's public feed (11 December 2026). guide: a hub slug or a guide slug the video belongs with.
export const LATEST = [
  ['GJRKJ8x9jlA', '2026-12-14', 'They brought back Apex Legends Mobile without EA\'s permission', 'Apex', ''],
  ['6Y0TUc7-jBI', '2026-12-08', 'Why your phone can\'t run 90 FPS (it\'s not your phone)', 'FPS basics', 'mobile-shooter-lag-fps-overheating-fix'],
  ['usD4A2DXOjw', '2026-11-29', 'They turned the Blue Zone into a bomb plant', 'PUBG', ''],
  ['TcXtg0gFitQ', '2026-11-28', 'Why does every new shooter feel like Warzone', 'Shooters', ''],
  ['MzkQLWukRWs', '2026-11-23', 'Apex Mobile is back? But it\'s not EA', 'Apex', ''],
  ['Z1knaNOgTqU', '2026-11-15', 'PUBG Mobile FLASH launched seven months later', 'PUBG Mobile', ''],
  ['xzAXVQWJDDU', '2026-11-14', 'You are peeking wrong in Valorant Mobile', 'Valorant Mobile', 'hub:valorant-mobile'],
  ['LbHclwMknFk', '2026-11-07', 'Why Valorant Mobile global won\'t be a copy of China', 'Valorant Mobile', 'valorant-mobile-global-release-status'],
  ['JKn2NIG5taI', '2026-11-02', 'The real reason Valorant Mobile is only in China', 'Valorant Mobile', 'valorant-mobile-global-release-status'],
  ['gb4SWDwsjtE', '2026-11-01', 'This shield operator will ruin Delta Force', 'Delta Force', 'hub:delta-force'],
  ['o1-PdrQjHeM', '2026-10-31', 'No one uses these 5 positions in Valorant Mobile', 'Valorant Mobile', 'hub:valorant-mobile'],
  ['Xq5d3RIIsc8', '2026-10-30', '5 mistakes that lose you every Valorant Mobile match', 'Valorant Mobile', 'hub:valorant-mobile'],
  ['Qixk35YUCOM', '2026-10-29', 'You are using Phoenix wrong in Valorant Mobile', 'Valorant Mobile', 'hub:valorant-mobile'],
];
