// Flapboard: a split-flap board listing every session - name, agent, state
// and time - one character per flap. When a value changes, its flaps clatter
// through the alphabet to the new letter; under reduced motion (or while the
// tab is hidden) they change at once. A row is a button: it opens its session.
alc.define('flapboard', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { title: '翻牌看板', desc: '每個 session 一列的翻牌看板：名稱、agent、狀態、時間；值變了就翻牌。', name: '名稱', agent: 'AGENT', state: '狀態', time: '時間', live: 'LIVE', exited: 'EXIT', here: 'OPEN', none: '目前沒有 session', open: (n) => `開啟 ${n}` }
    : { title: 'Flapboard', desc: 'A split-flap board with a row per session: name, agent, state, time. Flips when a value changes.', name: 'Name', agent: 'Agent', state: 'State', time: 'Time', live: 'LIVE', exited: 'EXIT', here: 'OPEN', none: 'No sessions', open: (n) => `Open ${n}` };

  // The drum each flap turns through.
  const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.:/·';
  const WIDE = { name: 14, agent: 8, state: 5, time: 4 };
  const NARROW = { name: 11, agent: 0, state: 5, time: 4 };

  function age(card) {
    if (card.exit || card.state === 'exited') {
      const code = card.exit && card.exit.code != null ? card.exit.code : card.exit && card.exit.signal ? 'S' : '';
      return `X${code}`.slice(0, 4);
    }
    // A card that has not said when it started shows no age rather than
    // the days since 1970.
    if (!Number.isFinite(card.started_at) || card.started_at <= 0) return '-';
    const s = Math.max(0, Date.now() / 1000 - card.started_at);
    if (s < 60) return `${Math.floor(s)}S`;
    if (s < 3600) return `${Math.floor(s / 60)}M`;
    if (s < 86400) return `${Math.floor(s / 3600)}H`;
    return `${Math.floor(s / 86400)}D`;
  }

  function fit(text, n) {
    const clean = String(text || '').toUpperCase().replace(/[^A-Z0-9 \-.:/·]/g, '-');
    return clean.length > n ? clean.slice(0, n) : clean.padEnd(n, ' ');
  }

  mod.addWidget({
    id: 'board',
    title: t.title,
    description: t.desc,
    icon: 'grid',
    defaultSlot: 'list.top',
    slots: ['list.top', 'list.bottom', 'view.left', 'view.right', 'view.top', 'float'],
    size: { width: 520, height: 320 },
    render(root, ctx) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const head = alc.h('div', { class: 'flp-head', 'aria-hidden': 'true' });
      const rows = alc.h('div', { class: 'flp-rows' });
      // A group of row buttons; a button cannot also be a list item.
      const board = alc.h('div', { class: 'flp', role: 'group', 'aria-label': t.title }, head, rows);
      root.append(board);

      let widths = WIDE;
      const built = new Map();
      const timers = new Set();
      // Each cell's own pending flaps, so a new flip can cancel an old one.
      const pending = new WeakMap();
      const later = (el, fn, ms) => {
        const id = setTimeout(() => {
          timers.delete(id);
          const own = pending.get(el);
          if (own) own.delete(id);
          fn();
        }, ms);
        timers.add(id);
        if (!pending.has(el)) pending.set(el, new Set());
        pending.get(el).add(id);
      };
      const settle = (el) => {
        const own = pending.get(el);
        if (!own || !own.size) return false;
        for (const id of own) {
          clearTimeout(id);
          timers.delete(id);
        }
        own.clear();
        return true;
      };

      function columns() {
        return Object.entries(widths).filter(([, n]) => n > 0);
      }

      function template() {
        return `repeat(${columns().reduce((sum, [, n]) => sum + n, 0)}, minmax(0, 1fr))`;
      }

      function drawHead() {
        head.style.gridTemplateColumns = template();
        board.style.setProperty('--flp-n', String(columns().reduce((sum, [, n]) => sum + n, 0)));
        head.replaceChildren(...columns().map(([key, n]) => alc.h('span', { class: 'start', style: { gridColumn: `span ${n}` } }, t[key])));
      }

      function flap(el, target) {
        // An earlier flip still under way stops here, so its last letters
        // cannot land after this one's.
        const cut = settle(el);
        const shown = el.firstChild.textContent || ' ';
        if (cut) {
          el.classList.remove('flip');
          // Turn on from the letter the drum actually stopped at.
          el.dataset.ch = shown;
        }
        const now = el.dataset.ch || ' ';
        if (now === target) {
          el.firstChild.textContent = target;
          return;
        }
        if (reduced || document.hidden) {
          el.dataset.ch = target;
          el.firstChild.textContent = target;
          return;
        }
        // Turn the drum forward from the letter showing to the target,
        // at most eight flaps so a long trip still lands quickly.
        const from = Math.max(0, DRUM.indexOf(now));
        const to = Math.max(0, DRUM.indexOf(target));
        const distance = (to - from + DRUM.length) % DRUM.length;
        const steps = Math.min(8, distance || DRUM.length);
        const stride = distance / steps;
        el.dataset.ch = target;
        for (let i = 1; i <= steps; i += 1) {
          const ch = i === steps ? target : DRUM[Math.round(from + stride * i) % DRUM.length];
          later(el, () => {
            el.firstChild.textContent = ch;
            el.classList.remove('flip');
            // Restart the fold animation.
            void el.offsetWidth;
            el.classList.add('flip');
          }, i * 70 + Math.random() * 30);
        }
      }

      function rowFor(card) {
        let row = built.get(card.id);
        if (!row) {
          const cells = [];
          const button = alc.h('button', { type: 'button', class: 'flp-row', onclick: () => alc.open(`session:${card.id}`) });
          for (const [key, n] of columns()) {
            for (let i = 0; i < n; i += 1) {
              const cell = alc.h('span', { class: `flp-cell flp-${key}${i === 0 ? ' start' : ''}`, 'aria-hidden': 'true' }, alc.h('span', { class: 'flp-ch' }, ' '));
              cell.dataset.ch = ' ';
              cells.push(cell);
              button.append(cell);
            }
          }
          const label = alc.h('span', { class: 'flp-sr' });
          button.append(label);
          row = { button, cells, label };
          built.set(card.id, row);
        }
        return row;
      }

      function update() {
        const cards = alc.sessions().slice().sort((a, b) => (a.started_at || 0) - (b.started_at || 0));
        const current = alc.current();
        const seen = new Set();
        const order = [];
        for (const card of cards) {
          seen.add(card.id);
          const row = rowFor(card);
          const out = card.state === 'exited' || !!card.exit;
          const here = !!current && current.id === card.id;
          const state = here ? t.here : out ? t.exited : t.live;
          const values = { name: card.name, agent: card.agent, state, time: age(card) };
          const text = columns().map(([key, n]) => fit(values[key], n)).join('');
          [...text].forEach((ch, i) => flap(row.cells[i], ch));
          row.button.classList.toggle('out', out);
          row.button.classList.toggle('here', here);
          row.button.style.gridTemplateColumns = template();
          row.button.title = t.open(card.name);
          row.label.textContent = `${card.name}, ${card.agent}, ${out ? t.exited : t.live}, ${age(card)}`;
          order.push(row.button);
        }
        for (const [id, row] of built) {
          if (!seen.has(id)) {
            row.button.remove();
            built.delete(id);
          }
        }
        if (!order.length) rows.replaceChildren(alc.h('p', { class: 'flp-none' }, t.none));
        else if (order.some((node, i) => rows.children[i] !== node) || rows.children.length !== order.length) rows.replaceChildren(...order);
      }

      function layoutFor(width) {
        const next = width < 470 ? NARROW : WIDE;
        if (next === widths) return;
        widths = next;
        for (const row of built.values()) row.button.remove();
        built.clear();
        drawHead();
        update();
      }

      const observer = new ResizeObserver(([entry]) => layoutFor(entry.contentRect.width));
      observer.observe(board);
      drawHead();
      update();
      ctx.on('sessions', update);
      ctx.on('attach', update);
      ctx.on('detach', update);
      ctx.every(15000, update);
      return () => {
        observer.disconnect();
        for (const id of timers) clearTimeout(id);
        timers.clear();
      };
    },
  });
});
