// Radar: every session is a blip on a sweeping scope. A blip's bearing and
// range come from a hash of the session's id, so it keeps its place from poll
// to poll; its colour is its state. Click a blip (or its row in the legend)
// to open that session.
alc.define('radar', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { title: '雷達', desc: '每個 session 都是雷達上的一個光點；點一下就開啟。', contacts: '目標', none: '雷達上沒有目標', live: '運作中', exited: '已結束', open: (n) => `開啟 ${n}`, here: '目前' }
    : { title: 'Radar', desc: 'Every session is a blip on a sweeping scope; click one to open it.', contacts: 'Contacts', none: 'No contacts on the scope', live: 'live', exited: 'exited', open: (n) => `Open ${n}`, here: 'on screen' };

  function hash(text) {
    let h = 2166136261;
    for (const char of String(text)) {
      h ^= char.charCodeAt(0);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  // Bearing and range: the contacts are dealt round the scope in a fixed
  // order (by a hash of the id), each in its own sector with a small hashed
  // offset, on one of three rings in turn, so no two blips ever sit together.
  const RINGS = [0.4, 0.64, 0.86];
  function placeAll(cards) {
    const order = cards.slice().sort((a, b) => hash(a.id) - hash(b.id) || (a.id < b.id ? -1 : 1));
    const step = (Math.PI * 2) / Math.max(1, order.length);
    const spots = new Map();
    order.forEach((card, i) => {
      const jitter = (((hash(card.id) >>> 7) % 1000) / 1000 - 0.5) * step * 0.5;
      spots.set(card.id, { bearing: -Math.PI / 2 + 0.35 + i * step + jitter, range: RINGS[i % 3] });
    });
    return spots;
  }

  const isOut = (card) => card.state === 'exited' || !!card.exit;

  function token(name, fallback) {
    const value = getComputedStyle(document.body).getPropertyValue(name).trim();
    return value || fallback;
  }

  mod.addWidget({
    id: 'scope',
    title: t.title,
    description: t.desc,
    icon: 'M8 8l4.5-3M8 2.25a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5zM8 5a3 3 0 1 0 0 6',
    defaultSlot: 'view.right',
    slots: ['list.top', 'list.bottom', 'view.left', 'view.right', 'float'],
    size: { width: 320, height: 420 },
    render(root, ctx) {
      const canvas = alc.h('canvas', { class: 'rdr-canvas', role: 'img', 'aria-label': t.title });
      const scope = alc.h('div', { class: 'rdr-scope' }, canvas);
      const legend = alc.h('ul', { class: 'rdr-legend', 'aria-label': t.contacts });
      const head = alc.h('div', { class: 'rdr-head' }, alc.h('span', { class: 'rdr-title' }, t.contacts), alc.h('span', { class: 'rdr-count' }));
      root.append(alc.h('div', { class: `rdr rdr-${ctx.slot.replace('.', '-')}` }, scope, alc.h('div', { class: 'rdr-side' }, head, legend)));

      const g = canvas.getContext('2d');
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let size = 0;
      let blips = [];
      let hover = null;
      let sweep = -Math.PI / 2;
      let frame = 0;
      let last = 0;
      // When the sweep last crossed each blip, so it can glow and fade.
      const lit = new Map();
      // The theme's colours, read once per sync (and on a theme change)
      // rather than with getComputedStyle several times a frame.
      let colours = null;
      function readColours() {
        colours = {
          line: token('--accent', '#36dbea'),
          ok: token('--ok', '#5cf0b2'),
          warn: token('--warn', '#ffb22e'),
          ink: token('--text', '#d9f6fb'),
          disc: token('--term-bg', '#03080d'),
          surface: token('--surface', '#0a1520'),
        };
      }

      function sync() {
        const cards = alc.sessions();
        const current = alc.current();
        const spots = placeAll(cards);
        blips = cards.map((card) => ({ card, ...spots.get(card.id), out: isOut(card), here: !!current && current.id === card.id }));
        readColours();
        // The blip under the pointer is a new object now (or gone).
        if (hover) {
          hover = blips.find((blip) => blip.card.id === hover.card.id) || null;
          canvas.style.cursor = hover ? 'pointer' : '';
          canvas.title = hover ? t.open(hover.card.name) : '';
        }
        legend.replaceChildren(...(blips.length ? blips.map((blip) => alc.h('li', {},
          alc.h('button', {
            type: 'button',
            class: `rdr-item${blip.out ? ' out' : ''}${blip.here ? ' here' : ''}`,
            'data-session': blip.card.id,
            title: t.open(blip.card.name),
            onclick: () => alc.open(`session:${blip.card.id}`),
          },
          alc.h('span', { class: 'rdr-dot', 'aria-hidden': 'true' }),
          alc.h('span', { class: 'rdr-name' }, blip.card.name),
          alc.h('span', { class: 'rdr-state' }, blip.here ? t.here : blip.out ? t.exited : t.live)))) : [alc.h('li', { class: 'rdr-none' }, t.none)]));
        head.lastChild.textContent = String(blips.filter((blip) => !blip.out).length).padStart(2, '0');
        if (reduced) draw();
      }

      function resize() {
        const box = scope.getBoundingClientRect();
        const next = Math.max(120, Math.floor(Math.min(box.width, ctx.slot.startsWith('list') ? 240 : 420)));
        if (next === size) return;
        size = next;
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = size * ratio;
        canvas.height = size * ratio;
        canvas.style.width = `${size}px`;
        canvas.style.height = `${size}px`;
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        draw();
      }

      function xy(blip) {
        const c = size / 2;
        const r = (size / 2 - 8) * blip.range;
        return [c + Math.cos(blip.bearing) * r, c + Math.sin(blip.bearing) * r];
      }

      function draw() {
        if (!size) return;
        if (!colours) readColours();
        const { line, ok, warn, ink } = colours;
        const c = size / 2;
        const R = c - 6;
        g.clearRect(0, 0, size, size);
        // The scope: a dark disc, range rings, bearing ticks, cross hairs.
        g.fillStyle = colours.disc;
        g.beginPath();
        g.arc(c, c, R, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = line;
        g.globalAlpha = 0.28;
        g.lineWidth = 1;
        for (const f of [0.25, 0.5, 0.75]) {
          g.beginPath();
          g.arc(c, c, R * f, 0, Math.PI * 2);
          g.stroke();
        }
        g.beginPath();
        g.moveTo(c - R, c); g.lineTo(c + R, c);
        g.moveTo(c, c - R); g.lineTo(c, c + R);
        g.stroke();
        g.globalAlpha = 0.7;
        for (let i = 0; i < 72; i += 1) {
          const a = (i / 72) * Math.PI * 2;
          const inner = R - (i % 6 === 0 ? 8 : 4);
          g.beginPath();
          g.moveTo(c + Math.cos(a) * inner, c + Math.sin(a) * inner);
          g.lineTo(c + Math.cos(a) * R, c + Math.sin(a) * R);
          g.stroke();
        }
        g.globalAlpha = 1;
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(c, c, R, 0, Math.PI * 2);
        g.stroke();

        // The sweep: a wedge that fades behind the beam.
        const trail = Math.PI / 2.2;
        const steps = 24;
        for (let i = 0; i < steps; i += 1) {
          const a0 = sweep - trail * (i / steps);
          const a1 = sweep - trail * ((i + 1) / steps);
          g.globalAlpha = 0.22 * (1 - i / steps);
          g.fillStyle = line;
          g.beginPath();
          g.moveTo(c, c);
          g.arc(c, c, R, a1, a0);
          g.closePath();
          g.fill();
        }
        g.globalAlpha = 0.95;
        g.strokeStyle = line;
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(c, c);
        g.lineTo(c + Math.cos(sweep) * R, c + Math.sin(sweep) * R);
        g.stroke();
        g.globalAlpha = 1;

        // The blips.
        const now = performance.now();
        g.font = `600 ${size > 200 ? 11 : 10}px ui-monospace, Menlo, monospace`;
        g.textBaseline = 'middle';
        for (const blip of blips) {
          const [x, y] = xy(blip);
          const since = reduced ? 0 : now - (lit.get(blip.card.id) || 0);
          const glow = reduced ? 1 : Math.max(0.35, 1 - since / 3200);
          const colour = blip.out ? warn : ok;
          g.globalAlpha = glow;
          g.fillStyle = colour;
          g.shadowColor = colour;
          g.shadowBlur = 10 * glow;
          g.beginPath();
          if (blip.out) {
            g.moveTo(x, y - 5); g.lineTo(x + 5, y); g.lineTo(x, y + 5); g.lineTo(x - 5, y);
            g.closePath();
          } else g.arc(x, y, 4.5, 0, Math.PI * 2);
          g.fill();
          g.shadowBlur = 0;
          if (blip.here || hover === blip) {
            g.globalAlpha = 1;
            g.strokeStyle = ink;
            g.lineWidth = 1.2;
            g.strokeRect(x - 9, y - 9, 18, 18);
          }
        }
        g.globalAlpha = 1;
        // Names only for the open session and the blip under the pointer
        // (the legend names every contact), boxed, kept inside the scope,
        // and never on top of each other.
        const placed = [];
        const named = [hover, blips.find((blip) => blip.here)].filter((blip, i, all) => blip && all.indexOf(blip) === i);
        g.textAlign = 'left';
        for (const blip of named) {
          const [x, y] = xy(blip);
          let label = blip.card.name;
          const room = size - 16;
          while (label.length > 3 && g.measureText(label).width + 12 > room) label = `${label.slice(0, -2)}…`;
          const w = g.measureText(label).width + 12;
          const h = 18;
          const lx = Math.max(4, Math.min(size - 4 - w, x - w / 2));
          let ly = y - 14 - h;
          if (ly < 4) ly = y + 14;
          ly = Math.min(size - 4 - h, ly);
          if (placed.some((p) => lx < p.x + p.w && lx + w > p.x && ly < p.y + p.h && ly + h > p.y)) continue;
          placed.push({ x: lx, y: ly, w, h });
          g.fillStyle = colours.surface;
          g.strokeStyle = blip.out ? warn : line;
          g.lineWidth = 1;
          g.fillRect(lx, ly, w, h);
          g.strokeRect(lx + 0.5, ly + 0.5, w - 1, h - 1);
          g.fillStyle = ink;
          g.fillText(label, lx + 6, ly + h / 2 + 0.5);
        }
      }

      function tick(time) {
        if (!ctx.active()) return;
        frame = requestAnimationFrame(tick);
        if (document.hidden || time - last < 33) return;
        const dt = Math.min(100, time - (last || time));
        last = time;
        const before = sweep;
        sweep += dt * 0.0011;
        if (sweep > Math.PI * 1.5) sweep -= Math.PI * 2;
        for (const blip of blips) {
          // Did the beam cross this bearing on this step?
          const norm = (a) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const from = norm(before);
          const to = norm(sweep);
          const b = norm(blip.bearing);
          const crossed = from <= to ? b > from && b <= to : b > from || b <= to;
          if (crossed) lit.set(blip.card.id, time);
        }
        draw();
      }

      function hit(event) {
        const box = canvas.getBoundingClientRect();
        const px = event.clientX - box.left;
        const py = event.clientY - box.top;
        let best = null;
        let bestD = 16;
        for (const blip of blips) {
          const [x, y] = xy(blip);
          const d = Math.hypot(x - px, y - py);
          if (d < bestD) {
            best = blip;
            bestD = d;
          }
        }
        return best;
      }

      canvas.addEventListener('click', (event) => {
        const blip = hit(event);
        if (blip) alc.open(`session:${blip.card.id}`);
      });
      canvas.addEventListener('pointermove', (event) => {
        const blip = hit(event);
        if (blip !== hover) {
          hover = blip;
          canvas.style.cursor = blip ? 'pointer' : '';
          canvas.title = blip ? t.open(blip.card.name) : '';
          if (reduced) draw();
        }
      });
      canvas.addEventListener('pointerleave', () => {
        hover = null;
        if (reduced) draw();
      });

      const observer = new ResizeObserver(resize);
      observer.observe(scope);
      sync();
      resize();
      ctx.on('sessions', sync);
      ctx.on('attach', sync);
      ctx.on('detach', sync);
      // A theme or light/dark change: read the colours again once it lands.
      const recolour = () => setTimeout(() => {
        if (!ctx.active()) return;
        readColours();
        draw();
      }, 50);
      ctx.on('settings', recolour);
      const scheme = window.matchMedia('(prefers-color-scheme: dark)');
      scheme.addEventListener('change', recolour);
      if (!reduced) frame = requestAnimationFrame(tick);
      return () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        scheme.removeEventListener('change', recolour);
      };
    },
  });
});
