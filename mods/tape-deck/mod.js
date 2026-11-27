// Tape deck: a cassette for the open session. Activity is read from the
// terminal itself: when its text changes, output is arriving.
alc.define('tape-deck', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { title: '卡帶座', desc: '開著的 session 有輸出時，捲盤會轉、VU 表會跳。', play: '播放中', idle: '待機', ended: '播完了', prev: '上一個 session', next: '下一個 session', eject: '退帶（回 session 清單）', side: 'A 面', none: '沒有開著的 session' }
    : { title: 'Tape deck', desc: 'Reels turn and the VU meter bounces while the open session is working.', play: 'PLAY', idle: 'STANDBY', ended: 'END OF TAPE', prev: 'Previous session', next: 'Next session', eject: 'Eject (back to sessions)', side: 'SIDE A', none: 'No session open' };
  const NS = 'http://www.w3.org/2000/svg';
  const SEGMENTS = 14;
  // Seconds of play per session, kept while the page is open.
  const counters = new Map();

  function el(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    if (parent) parent.append(node);
    return node;
  }

  // Each cassette's gradient gets its own id: two decks on one page must
  // not share (and fight over) one.
  let made = 0;

  /* An original cassette, drawn on a 260x164 grid. */
  function cassette() {
    const svg = el('svg', { viewBox: '0 0 260 164', class: 'td-svg', 'aria-hidden': 'true' });
    const defs = el('defs', {}, svg);
    made += 1;
    const stripeId = `td-stripe-${made}`;
    const stripe = el('linearGradient', { id: stripeId, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: '0', 'stop-color': '#ff4fae' }, stripe);
    el('stop', { offset: '0.5', 'stop-color': '#ff8a3d' }, stripe);
    el('stop', { offset: '1', 'stop-color': '#ffd166' }, stripe);
    el('rect', { x: 2, y: 2, width: 256, height: 160, rx: 12, class: 'td-body' }, svg);
    for (const [x, y] of [[12, 12], [248, 12], [12, 152], [248, 152]]) el('circle', { cx: x, cy: y, r: 3.2, class: 'td-screw' }, svg);
    el('rect', { x: 20, y: 14, width: 220, height: 96, rx: 6, fill: `url(#${stripeId})` }, svg);
    el('rect', { x: 28, y: 20, width: 204, height: 30, rx: 3, class: 'td-label' }, svg);
    el('rect', { x: 64, y: 58, width: 132, height: 46, rx: 22, class: 'td-window' }, svg);
    // Tape wound on each reel, then the reels.
    el('circle', { cx: 92, cy: 81, r: 21, class: 'td-wound' }, svg);
    el('circle', { cx: 168, cy: 81, r: 15, class: 'td-wound' }, svg);
    for (const cx of [92, 168]) {
      const reel = el('g', { class: 'td-reel' }, svg);
      el('circle', { cx, cy: 81, r: 11, class: 'td-hub' }, reel);
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        el('line', { x1: cx + Math.cos(a) * 4, y1: 81 + Math.sin(a) * 4, x2: cx + Math.cos(a) * 10, y2: 81 + Math.sin(a) * 10, class: 'td-spoke' }, reel);
      }
      el('circle', { cx, cy: 81, r: 3.2, class: 'td-axle' }, reel);
    }
    el('path', { d: 'M58 162l12-36h120l12 36', class: 'td-bridge' }, svg);
    for (const x of [96, 130, 164]) el('circle', { cx: x, cy: 146, r: 4, class: 'td-hole' }, svg);
    return svg;
  }

  mod.addWidget({
    id: 'deck',
    title: t.title,
    description: t.desc,
    icon: 'M2.5 4h11v8h-11zM5.5 8.5a1.2 1.2 0 1 0 0-.01M10.5 8.5a1.2 1.2 0 1 0 0-.01M5 12l1-2h4l1 2',
    defaultSlot: 'view.right',
    slots: ['view.right', 'view.left', 'view.top', 'view.bottom', 'float'],
    size: { width: 300, height: 340 },
    render(root, ctx) {
      const card = ctx.session();
      if (!card) {
        root.replaceChildren(alc.h('p', { class: 'td-none' }, t.none));
        return;
      }
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const title = alc.h('span', { class: 'td-title', title: card.name }, card.name);
      const side = alc.h('span', { class: 'td-side' }, `${t.side} · ${[card.agent, card.model].filter(Boolean).join(' · ')}`);
      const counter = alc.h('span', { class: 'td-counter', 'aria-label': 'counter' }, '000');
      const state = alc.h('span', { class: 'td-state' }, t.idle);
      const meter = (name) => {
        const segs = Array.from({ length: SEGMENTS }, (_, i) => alc.h('span', { class: `td-seg${i >= SEGMENTS - 3 ? ' hot' : i >= SEGMENTS - 6 ? ' warm' : ''}` }));
        return { row: alc.h('div', { class: 'td-meter' }, alc.h('span', { class: 'td-ch' }, name), alc.h('span', { class: 'td-segs' }, ...segs)), segs };
      };
      const left = meter('L');
      const right = meter('R');
      const go = (step) => {
        const live = alc.sessions().filter((each) => !each.exit);
        if (!live.length) return;
        const at = live.findIndex((each) => each.id === card.id);
        const next = live[(at + step + live.length) % live.length];
        if (next && next.id !== card.id) alc.open(`session:${next.id}`);
      };
      const button = (glyph, label, run, extra) => alc.h('button', { type: 'button', class: `td-btn${extra ? ` ${extra}` : ''}`, title: label, 'aria-label': label, onclick: run }, glyph);
      const deck = alc.h('div', { class: 'td' },
        alc.h('div', { class: 'td-shell' }, cassette(), alc.h('div', { class: 'td-face' }, title, side)),
        alc.h('div', { class: 'td-readout' }, state, counter),
        alc.h('div', { class: 'td-vu', 'aria-hidden': 'true' }, left.row, right.row),
        alc.h('div', { class: 'td-transport' },
          button('⏮\uFE0E', t.prev, () => go(-1)),
          button('⏏\uFE0E', t.eject, () => alc.open('sessions'), 'eject'),
          button('⏭\uFE0E', t.next, () => go(1))));
      root.replaceChildren(alc.h('div', { class: 'td-c' }, deck));

      let energy = 0;
      let lastText = null;
      let lastChange = 0;
      let played = counters.get(card.id) || 0;
      let lastTick = performance.now();
      const rows = () => document.querySelector('#terminal .xterm-rows');
      function sample(now) {
        const node = rows();
        const text = node ? node.textContent : '';
        if (lastText !== null && text !== lastText) {
          energy = Math.min(1, energy + 0.55);
          lastChange = now;
        }
        lastText = text;
      }
      function paint(now) {
        const exited = (alc.sessions().find((each) => each.id === card.id) || card).exit;
        const playing = !exited && now - lastChange < 1500;
        if (playing) played += (now - lastTick) / 1000;
        lastTick = now;
        counters.set(card.id, played);
        deck.classList.toggle('playing', playing);
        state.textContent = exited ? t.ended : playing ? `▶ ${t.play}` : `‖ ${t.idle}`;
        counter.textContent = String(Math.floor(played) % 1000).padStart(3, '0');
        const level = (jitter) => Math.max(0, Math.min(1, energy * (reduced ? 0.8 : 0.55 + jitter * 0.45)));
        const light = (m, value) => {
          const on = Math.round(value * SEGMENTS);
          m.segs.forEach((seg, i) => seg.classList.toggle('on', i < on));
        };
        light(left, level(Math.random()));
        light(right, level(Math.random()));
        energy *= playing ? 0.82 : 0.6;
      }

      let raf = 0;
      let lastSample = 0;
      let lastPaint = 0;
      const loop = (now) => {
        if (!ctx.active()) return;
        raf = requestAnimationFrame(loop);
        if (document.hidden) {
          lastTick = now;
          return;
        }
        if (now - lastSample >= 200) {
          lastSample = now;
          sample(now);
        }
        if (now - lastPaint >= 90) {
          lastPaint = now;
          paint(now);
        }
      };
      if (reduced) {
        // One still frame a second: the meter steps, nothing spins.
        ctx.every(1000, () => {
          const now = performance.now();
          sample(now);
          paint(now);
        });
        paint(performance.now());
      } else raf = requestAnimationFrame(loop);
      ctx.onCleanup(() => cancelAnimationFrame(raf));
    },
  });
});
