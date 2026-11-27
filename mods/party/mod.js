// Party: each session card is a party member. The portrait is generated, not
// drawn by hand: a hash of the session id seeds a small random generator that
// picks the palette, the hair or helmet, the eyes and the armour, so the same
// session always has the same face. Card widgets are redrawn on every poll, so
// each portrait is made once and kept as a data URL.
alc.define('party', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { lv: 'LV', exp: '經驗值', working: '冒險中', ended: '已結束', class: '職業', title: '隊伍成員', portrait: (name) => `${name} 的像素頭像` }
    : { lv: 'LV', exp: 'EXP', working: 'Working', ended: 'Ended', class: 'Class', title: 'Party member', portrait: (name) => `Pixel portrait of ${name}` };

  function hash(text) {
    let h = 2166136261;
    for (const char of String(text)) {
      h ^= char.charCodeAt(0);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function generator(seed) {
    let a = seed || 1;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let x = a;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  const SKIN = ['#ffd9b3', '#f2c094', '#d99a6c', '#a86b45', '#7a4a2c', '#ffe3c9'];
  const HAIR = ['#2b1b14', '#6b3a1e', '#e0b13a', '#d94a2b', '#f4f1ff', '#3a5bd9', '#2e9e3a', '#9b4dd1'];
  const ARMOUR = ['#d1213a', '#2f6fd6', '#2e9e3a', '#9b4dd1', '#e07a12', '#1aa3a3'];
  const TILE = ['#bfe9ff', '#ffe7a3', '#d6f5c9', '#ffd7e8', '#e3dcff'];
  const OUTLINE = '#16113a';
  const SIZE = 12;
  const cache = new Map();

  function portrait(id) {
    if (cache.has(id)) return cache.get(id);
    const random = generator(hash(id));
    const pick = (list) => list[Math.floor(random() * list.length)];
    const skin = pick(SKIN);
    const hair = pick(HAIR);
    const armour = pick(ARMOUR);
    const tile = pick(TILE);
    const helmet = random() < 0.3;
    const beard = !helmet && random() < 0.25;
    const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    const set = (x, y, colour) => {
      if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) {
        grid[y][x] = colour;
        grid[y][SIZE - 1 - x] = colour;
      }
    };
    // Face: rows 3-8, six wide, mirrored.
    for (let y = 3; y <= 8; y += 1) for (let x = 3; x <= 5; x += 1) set(x, y, skin);
    // Hair or helmet across the top, with a random fringe.
    if (helmet) {
      const metal = random() < 0.5 ? '#b8c0d8' : '#e8c547';
      for (let y = 1; y <= 3; y += 1) for (let x = 2; x <= 5; x += 1) set(x, y, metal);
      set(2, 4, metal);
      set(5, 0, pick(ARMOUR));
      set(4, 3, '#7d86a8');
    } else {
      for (let x = 3; x <= 5; x += 1) set(x, 1, hair);
      for (let x = 2; x <= 5; x += 1) set(x, 2, hair);
      for (let x = 3; x <= 5; x += 1) if (random() < 0.55) set(x, 3, hair);
      const long = random();
      for (let y = 3; y <= (long < 0.4 ? 8 : long < 0.75 ? 5 : 3); y += 1) set(2, y, hair);
    }
    // Eyes, a blush or a scar, a mouth, maybe a beard.
    const eye = random() < 0.2 ? '#2f6fd6' : OUTLINE;
    set(4, 5, eye);
    if (random() < 0.4) set(3, 6, '#ff9db0');
    if (beard) for (let x = 3; x <= 5; x += 1) set(x, 8, hair);
    grid[7][5] = '#a8323e';
    grid[7][6] = '#a8323e';
    // Shoulders and armour, with a collar or a gem.
    for (let y = 9; y <= 11; y += 1) for (let x = 1; x <= 5; x += 1) set(x, y, armour);
    set(5, 9, random() < 0.5 ? '#ffffff' : '#ffd23f');
    set(4, 10, 'rgba(0,0,0,0.18)');
    // An outline wherever an empty cell touches the figure.
    const filled = (x, y) => x >= 0 && x < SIZE && y >= 0 && y < SIZE && grid[y][x] && grid[y][x] !== OUTLINE;
    const outline = [];
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        if (!grid[y][x] && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) outline.push([x, y]);
      }
    }
    for (const [x, y] of outline) grid[y][x] = OUTLINE;

    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const g = canvas.getContext('2d');
    g.fillStyle = tile;
    g.fillRect(0, 0, SIZE, SIZE);
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        if (!grid[y][x]) continue;
        g.fillStyle = grid[y][x];
        g.fillRect(x, y, 1, 1);
      }
    }
    const url = canvas.toDataURL('image/png');
    cache.set(id, url);
    return url;
  }

  /* LV n is reached after 2·(n-1)² minutes running: quick at first, slow later. */
  function level(card) {
    const minutes = card.started_at ? Math.max(0, (Date.now() / 1000 - card.started_at) / 60) : 0;
    const lv = Math.min(99, 1 + Math.floor(Math.sqrt(minutes / 2)));
    const from = 2 * (lv - 1) ** 2;
    const to = 2 * lv ** 2;
    const progress = lv >= 99 ? 1 : Math.max(0, Math.min(1, (minutes - from) / (to - from)));
    return { lv, progress };
  }

  mod.addWidget({
    id: 'member',
    title: t.title,
    description: zh ? '把每個 session 卡片變成隊伍成員：像素頭像、職業、等級與狀態。' : 'Turns each session card into a party member: pixel portrait, class, level and status.',
    icon: 'star',
    defaultSlot: 'card',
    slots: ['card'],
    render(root, ctx) {
      const card = ctx.card;
      if (!card) return;
      const ended = card.exit != null || card.state === 'exited';
      const { lv, progress } = level(card);
      const percent = Math.round(progress * 100);
      const img = alc.h('img', { class: 'pq-portrait', alt: t.portrait(card.name), width: 48, height: 48, src: portrait(card.id) });
      root.append(alc.h('span', { class: `pq-member${ended ? ' ended' : ''}` },
        img,
        alc.h('span', { class: 'pq-stats' },
          alc.h('span', { class: 'pq-line' },
            alc.h('span', { class: 'pq-class', title: t.class }, card.agent || '?'),
            alc.h('span', { class: 'pq-lv' }, `${t.lv} ${lv}`)),
          alc.h('span', { class: 'pq-bar', role: 'img', 'aria-label': `${t.exp} ${percent}%` },
            alc.h('span', { class: 'pq-bar-fill', style: { width: `${percent}%` } })),
          alc.h('span', { class: `pq-status ${ended ? 'ended' : 'working'}` }, ended ? t.ended : t.working))));
    },
  });
});
