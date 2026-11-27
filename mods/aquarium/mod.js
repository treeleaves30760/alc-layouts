// Aquarium: a background tank with one fish per session. A fish's shape and
// colour come from its agent; it swims briskly while its session runs and
// drifts slowly near the sand once it has exited. Hover near a fish to read
// its session's name. Click open water (anywhere the page has nothing to
// press) to drop food, and every fish swims over to eat it; the feeder widget
// and the palette's "Feed the fish" do the same from a button.
alc.define('aquarium', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { tank: '水族箱', feed: '餵魚', feedShort: '餵魚', feedHint: '點一下空白的水面也可以餵', feederTitle: '餵魚', feederDesc: '撒一把飼料到水族箱。', noTank: '先在工作室把背景換成「水族箱」。', fed: (n) => `${n} 條魚游過來吃了`, fish: (n) => `${n} 條魚` }
    : { tank: 'Aquarium', feed: 'Feed the fish', feedShort: 'Feed', feedHint: 'or click any open water', feederTitle: 'Feeder', feederDesc: 'Drops a pinch of food into the tank.', noTank: 'Pick the Aquarium background in Studio first.', fed: (n) => `${n} fish coming to eat`, fish: (n) => `${n} fish` };

  // The tank that is drawing now, so the feeder and the palette can reach it.
  let tank = null;
  const listeners = new Set();
  const announce = () => listeners.forEach((fn) => fn());

  function hash(text) {
    let h = 2166136261;
    for (const char of String(text)) {
      h ^= char.charCodeAt(0);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  // Each agent has a body plan and a colour; one alc does not know yet gets
  // a plain oval in a colour from its name.
  const SPECIES = {
    claude: { shape: 'round', body: '#ffb48f', fin: '#ff8f6b' },
    codex: { shape: 'long', body: '#8fd3ff', fin: '#5bb2ec' },
    opencode: { shape: 'angel', body: '#cdb0ff', fin: '#a585f0' },
    pi: { shape: 'tetra', body: '#ffd96b', fin: '#f2b636' },
  };
  function species(agent) {
    const key = String(agent || '').toLowerCase();
    if (Object.hasOwn(SPECIES, key)) return SPECIES[key];
    const hue = hash(agent) % 360;
    return { shape: 'oval', body: `hsl(${hue} 80% 76%)`, fin: `hsl(${hue} 65% 62%)` };
  }

  function drawFish(g, fish, time) {
    const { shape, body, fin } = fish.kind;
    const s = fish.size;
    const wag = Math.sin(time / (fish.working ? 90 : 220) + fish.phase) * 0.35;
    g.save();
    g.translate(fish.x, fish.y);
    g.scale(fish.dir, 1);
    g.rotate(Math.max(-0.4, Math.min(0.4, fish.tilt)));
    g.globalAlpha = fish.out ? 0.55 : 1;
    g.lineWidth = 1.4;
    g.strokeStyle = 'rgba(30,60,80,0.45)';
    // Tail.
    g.fillStyle = fin;
    g.beginPath();
    const tx = shape === 'long' ? -s * 1.5 : -s * 0.95;
    g.moveTo(tx + s * 0.15, 0);
    g.lineTo(tx - s * 0.55, -s * (0.5 + wag * 0.4));
    g.quadraticCurveTo(tx - s * 0.3, 0, tx - s * 0.55, s * (0.5 - wag * 0.4));
    g.closePath();
    g.fill();
    g.stroke();
    // Body.
    g.fillStyle = body;
    g.beginPath();
    if (shape === 'round') g.ellipse(0, 0, s, s * 0.82, 0, 0, Math.PI * 2);
    else if (shape === 'long') g.ellipse(0, 0, s * 1.55, s * 0.48, 0, 0, Math.PI * 2);
    else if (shape === 'angel') {
      g.moveTo(s * 0.95, 0);
      g.quadraticCurveTo(s * 0.2, -s * 1.5, -s * 0.85, -s * 0.1);
      g.lineTo(-s * 0.85, s * 0.1);
      g.quadraticCurveTo(s * 0.2, s * 1.5, s * 0.95, 0);
    } else if (shape === 'tetra') g.ellipse(0, 0, s * 0.95, s * 0.5, 0, 0, Math.PI * 2);
    else g.ellipse(0, 0, s * 1.1, s * 0.66, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // Markings.
    if (shape === 'tetra') {
      g.fillStyle = '#5fc9d8';
      g.fillRect(-s * 0.6, -s * 0.1, s * 1.2, s * 0.18);
    } else if (shape === 'round') {
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.ellipse(-s * 0.1, s * 0.3, s * 0.45, s * 0.25, 0, 0, Math.PI * 2);
      g.fill();
    } else if (shape === 'angel') {
      g.strokeStyle = 'rgba(80,50,140,0.35)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-s * 0.1, -s * 0.8);
      g.lineTo(-s * 0.1, s * 0.8);
      g.stroke();
    }
    // Fin on top.
    g.fillStyle = fin;
    g.beginPath();
    g.moveTo(-s * 0.2, -s * (shape === 'long' ? 0.42 : 0.6));
    g.quadraticCurveTo(-s * 0.1, -s * 1.05, s * 0.35, -s * (shape === 'long' ? 0.4 : 0.62));
    g.closePath();
    g.fill();
    // Eye (an X once the session has exited - it is only resting).
    const ex = shape === 'long' ? s * 1.05 : s * 0.52;
    const ey = -s * 0.15;
    if (fish.out) {
      g.strokeStyle = '#33505f';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(ex - 2.5, ey - 2.5); g.lineTo(ex + 2.5, ey + 2.5);
      g.moveTo(ex + 2.5, ey - 2.5); g.lineTo(ex - 2.5, ey + 2.5);
      g.stroke();
    } else {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(ex, ey, Math.max(3, s * 0.17), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1f3442';
      g.beginPath();
      g.arc(ex + 1, ey, Math.max(1.6, s * 0.09), 0, Math.PI * 2);
      g.fill();
    }
    // A blush when it has just eaten.
    if (fish.fed > 0) {
      g.globalAlpha = Math.min(1, fish.fed);
      g.fillStyle = '#ff7fa5';
      g.beginPath();
      g.arc(ex - s * 0.3, ey + s * 0.35, s * 0.14, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  mod.addBackground({
    id: 'tank',
    name: t.tank,
    render(host, ctx) {
      const canvas = document.createElement('canvas');
      host.append(canvas);
      const g = canvas.getContext('2d');
      const reduced = ctx.reducedMotion();
      let W = 0;
      let H = 0;
      let fish = [];
      let food = [];
      let bubbles = [];
      let weeds = [];
      let pebbles = [];
      let pointer = null;
      let frame = 0;
      let last = 0;
      let clock = 0;

      const sand = () => H - Math.max(36, H * 0.07);

      function scenery() {
        const rnd = (seed) => (hash(`s${seed}`) % 10000) / 10000;
        weeds = Array.from({ length: Math.max(5, Math.round(W / 140)) }, (_, i) => ({
          x: (i + 0.5) * (W / Math.max(5, Math.round(W / 140))) + (rnd(i) - 0.5) * 60,
          h: 70 + rnd(i + 50) * Math.min(220, H * 0.28),
          hue: rnd(i + 90) > 0.5 ? '#8fd6a8' : '#7cc7b5',
          phase: rnd(i + 7) * 6,
        }));
        pebbles = Array.from({ length: Math.round(W / 30) }, (_, i) => ({
          x: rnd(i + 200) * W,
          r: 3 + rnd(i + 300) * 7,
          c: ['#f6d7c3', '#e9c8d8', '#d6e3f0', '#f3e3b5'][i % 4],
        }));
        bubbles = Array.from({ length: Math.round(W / 70) }, (_, i) => ({ x: rnd(i + 400) * W, y: rnd(i + 500) * H, r: 2 + rnd(i + 600) * 5, v: 12 + rnd(i + 700) * 22 }));
      }

      let resizeFrame = 0;
      const onResize = () => {
        cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(resize);
      };
      function resize() {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        W = host.clientWidth || window.innerWidth;
        H = host.clientHeight || window.innerHeight;
        canvas.width = Math.round(W * ratio);
        canvas.height = Math.round(H * ratio);
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        scenery();
        if (fish.length) regroup();
        for (const f of fish) {
          f.x = Math.min(W - 20, f.x);
          f.y = Math.min(sand() - 20, f.y);
        }
        draw();
      }

      function sync() {
        const cards = alc.sessions();
        const next = [];
        for (const card of cards) {
          let f = fish.find((entry) => entry.id === card.id);
          const h = hash(card.id);
          if (!f) {
            const start = spot(card.state === 'exited' || !!card.exit, null);
            f = {
              id: card.id,
              x: start.x,
              y: start.y,
              vx: 0,
              vy: 0,
              dir: h & 1 ? 1 : -1,
              tilt: 0,
              phase: (h % 628) / 100,
              tx: 0,
              ty: 0,
              fed: 0,
              wander: 0,
            };
          }
          f.name = card.name;
          f.kind = species(card.agent);
          f.out = card.state === 'exited' || !!card.exit;
          f.working = !f.out && card.state !== 'idle' && card.activity !== 'idle';
          f.size = f.kind.shape === 'tetra' ? 13 : f.kind.shape === 'long' ? 15 : 18;
          next.push(f);
        }
        fish = next;
        announce();
        if (reduced) draw();
      }

      // Water the page leaves uncovered, so the fish stay where they can
      // be seen: a point is open when the topmost thing there is no panel.
      function isOpen(x, y) {
        const el = document.elementFromPoint(x, y);
        return !el || !el.closest(COVER);
      }

      // Open water, sampled on a grid: a point counts when a fish fits
      // there, i.e. the points around it are uncovered too. Refreshed when
      // the page changes shape, and every few seconds at most otherwise.
      let water = [];
      let waterAt = 0;
      function survey() {
        water = [];
        waterAt = performance.now();
        const top = 60;
        const bottom = sand() - 24;
        for (let y = top; y <= bottom; y += 36) {
          for (let x = 40; x <= W - 40; x += 40) {
            if (isOpen(x, y) && isOpen(x - 26, y) && isOpen(x + 26, y) && isOpen(x, y - 16) && isOpen(x, y + 16)) water.push({ x, y });
          }
        }
      }

      function spot(out, near) {
        if (performance.now() - waterAt > 5000) survey();
        const bottom = sand() - 30;
        if (out) {
          // Exited fish rest low, near where they are when there is room.
          const low = water.filter((p) => p.y > bottom - 90);
          const pool = low.length ? low : water;
          if (pool.length) {
            const sorted = near ? pool.slice().sort((a, b) => Math.abs(a.x - near.x) - Math.abs(b.x - near.x)).slice(0, 6) : pool;
            const p = sorted[Math.floor(Math.random() * sorted.length)];
            return { x: p.x + (Math.random() - 0.5) * 30, y: Math.max(p.y, bottom - 60 * Math.random()), open: true };
          }
        } else if (water.length) {
          const p = water[Math.floor(Math.random() * water.length)];
          return { x: p.x + (Math.random() - 0.5) * 30, y: p.y + (Math.random() - 0.5) * 24, open: true };
        }
        return { x: 40 + Math.random() * (W - 80), y: out ? bottom - Math.random() * 60 : 60 + Math.random() * Math.max(40, bottom - 60), open: false };
      }

      function pickWander(f) {
        const next = spot(f.out, f);
        // A fish behind a panel cannot be seen, so it may as well slip
        // round to the open water at once rather than cross the page.
        if (next.open && !isOpen(f.x, f.y)) {
          f.x = next.x + (Math.random() - 0.5) * 30;
          f.y = next.y + (Math.random() - 0.5) * 20;
          f.vx = 0;
          f.vy = 0;
        }
        f.tx = next.x;
        f.ty = next.y;
        f.wander = next.open ? 4 + Math.random() * 6 : 2 + Math.random() * 2;
      }

      // The page changed shape: every fish looks for water again. Debounced:
      // a survey is a few thousand elementFromPoint calls, and a window drag
      // fires resize many times a second.
      let regroupTimer = 0;
      function regroup() {
        clearTimeout(regroupTimer);
        regroupTimer = setTimeout(() => {
          if (!ctx.active()) return;
          survey();
          for (const f of fish) pickWander(f);
          if (reduced) draw();
        }, 350);
      }

      function step(dt) {
        const sec = dt / 1000;
        clock += dt;
        for (const pellet of food) {
          pellet.y = Math.min(sand() - 4, pellet.y + 22 * sec);
          pellet.x += Math.sin((clock + pellet.seed) / 400) * 6 * sec;
          pellet.age += sec;
        }
        food = food.filter((pellet) => !pellet.eaten && pellet.age < 14);
        for (const f of fish) {
          f.fed = Math.max(0, f.fed - sec * 0.6);
          let speed = (f.out ? 14 : f.working ? 78 : 42) * (food.length && !f.out ? 1.6 : 1);
          let target = null;
          if (food.length && !f.out) {
            let best = Infinity;
            for (const pellet of food) {
              const d = Math.hypot(pellet.x - f.x, pellet.y - f.y);
              if (d < best) {
                best = d;
                target = pellet;
              }
            }
          }
          if (target) {
            f.tx = target.x;
            f.ty = target.y;
            // Far fish dart over, so the whole school arrives in about three
            // seconds instead of trailing in after the food has sunk.
            speed = Math.min(320, Math.max(speed, Math.hypot(target.x - f.x, target.y - f.y) / 2.5));
            if (Math.hypot(target.x - f.x, target.y - f.y) < f.size * 0.9) {
              target.eaten = true;
              f.fed = 1.6;
            }
          } else {
            f.wander -= sec;
            if (f.wander <= 0 || Math.hypot(f.tx - f.x, f.ty - f.y) < 12) pickWander(f);
          }
          const dx = f.tx - f.x;
          const dy = f.ty - f.y;
          const d = Math.hypot(dx, dy) || 1;
          const ax = (dx / d) * speed - f.vx;
          const ay = (dy / d) * speed * 0.7 - f.vy;
          f.vx += ax * Math.min(1, sec * 2.2);
          f.vy += ay * Math.min(1, sec * 2.2);
          f.x += f.vx * sec;
          f.y += f.vy * sec;
          f.x = Math.max(20, Math.min(W - 20, f.x));
          f.y = Math.max(30, Math.min(sand() - 14, f.y));
          if (Math.abs(f.vx) > 4) f.dir = f.vx > 0 ? 1 : -1;
          f.tilt = (f.vy / Math.max(20, Math.abs(f.vx) + 20)) * 0.6 * f.dir;
        }
        for (const b of bubbles) {
          b.y -= b.v * sec;
          b.x += Math.sin((clock + b.v * 100) / 700) * 0.3;
          if (b.y < -10) {
            b.y = H + 10;
            b.x = Math.random() * W;
          }
        }
      }

      // The fish under the pointer, if any.
      function nearest() {
        if (!pointer) return null;
        let near = null;
        let best = 46;
        for (const f of fish) {
          const d = Math.hypot(f.x - pointer.x, f.y - pointer.y);
          if (d < best) {
            best = d;
            near = f;
          }
        }
        return near;
      }

      function draw() {
        if (!W) return;
        const dark = ctx.mode() === 'dark';
        const water = g.createLinearGradient(0, 0, 0, H);
        water.addColorStop(0, dark ? '#0d3346' : '#dff6f8');
        water.addColorStop(0.55, dark ? '#0b2a3c' : '#bfe8ef');
        water.addColorStop(1, dark ? '#082231' : '#9fd7e2');
        g.fillStyle = water;
        g.fillRect(0, 0, W, H);
        // Light from the surface.
        g.save();
        g.globalAlpha = dark ? 0.06 : 0.22;
        g.fillStyle = '#ffffff';
        for (let i = 0; i < 6; i += 1) {
          const x = ((i + 0.3) / 6) * W + Math.sin(clock / 3000 + i) * 30;
          g.beginPath();
          g.moveTo(x - 30, 0);
          g.lineTo(x + 30, 0);
          g.lineTo(x + 120, H);
          g.lineTo(x + 20, H);
          g.closePath();
          g.fill();
        }
        g.restore();
        // Seaweed.
        for (const weed of weeds) {
          g.strokeStyle = weed.hue;
          g.lineWidth = 9;
          g.lineCap = 'round';
          g.beginPath();
          const base = sand() + 6;
          g.moveTo(weed.x, base);
          const sway = Math.sin(clock / 1400 + weed.phase) * 14;
          g.bezierCurveTo(weed.x - 18 + sway * 0.3, base - weed.h * 0.35, weed.x + 18 + sway * 0.6, base - weed.h * 0.7, weed.x + sway, base - weed.h);
          g.stroke();
        }
        // Sand and pebbles.
        g.fillStyle = dark ? '#3c4a52' : '#f7e9cf';
        g.beginPath();
        g.moveTo(0, sand());
        for (let x = 0; x <= W; x += 40) g.lineTo(x, sand() + Math.sin(x / 90) * 5);
        g.lineTo(W, H);
        g.lineTo(0, H);
        g.closePath();
        g.fill();
        for (const p of pebbles) {
          g.fillStyle = p.c;
          g.beginPath();
          g.ellipse(p.x, sand() + 10 + (p.r % 4) * 3, p.r * 1.3, p.r, 0, 0, Math.PI * 2);
          g.fill();
        }
        // Bubbles.
        g.strokeStyle = dark ? 'rgba(200,240,255,0.35)' : 'rgba(255,255,255,0.85)';
        g.lineWidth = 1.2;
        for (const b of bubbles) {
          g.beginPath();
          g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          g.stroke();
        }
        // Food.
        for (const pellet of food) {
          g.fillStyle = '#c9773f';
          g.beginPath();
          g.arc(pellet.x, pellet.y, 3.2, 0, Math.PI * 2);
          g.fill();
        }
        // Fish, then the name of the one under the pointer.
        for (const f of fish) drawFish(g, f, clock);
        if (pointer) {
          const near = nearest();
          if (near) {
            const label = near.name;
            g.font = '700 13px ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif';
            const w = g.measureText(label).width + 18;
            const x = Math.max(4, Math.min(W - w - 4, near.x - w / 2));
            const y = near.y - near.size - 30;
            g.fillStyle = 'rgba(255,255,255,0.94)';
            g.strokeStyle = 'rgba(30,70,90,0.35)';
            g.beginPath();
            g.roundRect(x, y, w, 22, 11);
            g.fill();
            g.stroke();
            g.fillStyle = '#18394a';
            g.textBaseline = 'middle';
            g.fillText(label, x + 9, y + 11.5);
          }
        }
      }

      function loop(time) {
        if (!ctx.active()) return;
        frame = requestAnimationFrame(loop);
        if (document.hidden) {
          last = 0;
          return;
        }
        if (time - last < 1000 / 30) return;
        const dt = Math.min(100, time - (last || time));
        last = time;
        step(dt);
        draw();
      }

      function feed(x, y) {
        // From a button: over some open water, where it can be watched.
        const drop = x == null ? spot(false, null) : null;
        const fx = drop ? drop.x : x;
        const fy = drop ? Math.max(40, drop.y - 50) : y;
        for (let i = 0; i < 6; i += 1) food.push({ x: fx + (Math.random() - 0.5) * 34, y: fy + (Math.random() - 0.5) * 14, age: 0, seed: Math.random() * 1000, eaten: false });
        if (reduced) {
          // One still frame: the fish are already there, nosing the food.
          fish.filter((f) => !f.out).forEach((f, i) => {
            const angle = (i / Math.max(1, fish.length)) * Math.PI * 2;
            f.x = fx + Math.cos(angle) * 34;
            f.y = fy + Math.sin(angle) * 22;
            f.dir = f.x < fx ? 1 : -1;
          });
          draw();
          // Nothing eats it in a still frame, so it goes once drawn; else
          // every click would add six pellets for good.
          food = [];
        }
        return fish.filter((f) => !f.out).length;
      }

      // What hides the water: the panels and everything solid on them.
      const COVER = '#view, #files, #usage .panel, #settings, #studio, #page, .card, .widget, .filter, .list-head, #bar, .nav, .win, .dialog, .palette-box, #toast';
      // Clicks that land on nothing the page uses reach the water.
      const SOLID = 'button, a, input, textarea, select, label, summary, [role="button"], [role="menu"], [role="dialog"], .card, #terminal, .xterm, .win, .dialog, .dock, .perm, .keys, #composer, #bar, .nav, .widget, .panel, .size-note';
      const onClick = (event) => {
        if (event.button !== 0 || event.defaultPrevented) return;
        if (!(event.target instanceof Element) || event.target.closest(SOLID)) return;
        feed(event.clientX, event.clientY);
      };
      // The loop redraws the label as it goes; a still tank redraws only
      // when the fish under the pointer changes, at most once a frame.
      let hovered = null;
      let hoverFrame = 0;
      const redrawHover = () => {
        if (!reduced || hoverFrame) return;
        hoverFrame = requestAnimationFrame(() => {
          hoverFrame = 0;
          const near = nearest();
          if (near === hovered) return;
          hovered = near;
          draw();
        });
      };
      const onMove = (event) => {
        pointer = { x: event.clientX, y: event.clientY };
        redrawHover();
      };
      const onLeave = () => {
        pointer = null;
        redrawHover();
      };
      const offSessions = alc.on('sessions', sync);
      const offPage = alc.on('page', regroup);
      const offAttach = alc.on('attach', regroup);
      // A still tank has nothing else to redraw it on a light/dark switch.
      let mode = ctx.mode();
      let modeTimer = 0;
      const recolour = () => {
        clearTimeout(modeTimer);
        modeTimer = setTimeout(() => {
          if (!ctx.active() || ctx.mode() === mode) return;
          mode = ctx.mode();
          if (reduced) draw();
        }, 50);
      };
      const offSettings = alc.on('settings', recolour);
      const scheme = window.matchMedia('(prefers-color-scheme: dark)');
      scheme.addEventListener('change', recolour);
      window.addEventListener('resize', onResize);
      document.addEventListener('click', onClick);
      document.addEventListener('pointermove', onMove, { passive: true });
      // pointerleave does not fire on document; the root element gets it
      // when the pointer leaves the window, and a lost focus ends hover too.
      document.documentElement.addEventListener('pointerleave', onLeave);
      window.addEventListener('blur', onLeave);

      tank = {
        feed,
        count: () => fish.length,
        hungry: () => fish.filter((f) => !f.out).length,
        state: () => ({ fish: fish.map((f) => ({ id: f.id, name: f.name, x: Math.round(f.x), y: Math.round(f.y), out: f.out, fed: f.fed > 0 })), food: food.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })) }),
      };
      resize();
      sync();
      draw();
      if (!reduced) frame = requestAnimationFrame(loop);
      announce();
      return () => {
        cancelAnimationFrame(frame);
        cancelAnimationFrame(resizeFrame);
        cancelAnimationFrame(hoverFrame);
        clearTimeout(regroupTimer);
        clearTimeout(modeTimer);
        offSettings();
        scheme.removeEventListener('change', recolour);
        offSessions();
        offPage();
        offAttach();
        window.removeEventListener('resize', onResize);
        document.removeEventListener('click', onClick);
        document.removeEventListener('pointermove', onMove);
        document.documentElement.removeEventListener('pointerleave', onLeave);
        window.removeEventListener('blur', onLeave);
        canvas.remove();
        tank = null;
        announce();
      };
    },
  });

  function feedNow() {
    if (!tank) {
      alc.toast(t.noTank, 'warn');
      return;
    }
    const n = tank.feed();
    alc.toast(t.fed(n));
  }

  mod.addCommand({ id: 'feed', title: t.feed, hint: t.feedHint, run: feedNow });

  mod.addWidget({
    id: 'feeder',
    title: t.feederTitle,
    description: t.feederDesc,
    icon: 'M8 2.5c2.5 2 3.5 4 3.5 6a3.5 3.5 0 0 1-7 0c0-2 1-4 3.5-6zM6.5 9.5h.01M9 11h.01',
    defaultSlot: 'list.top',
    slots: ['bar', 'list.top', 'list.bottom', 'view.top', 'view.left', 'view.right', 'float'],
    render(root, ctx) {
      const count = alc.h('span', { class: 'aqr-count' });
      const button = alc.h('button', { type: 'button', class: 'btn aqr-feed', onclick: feedNow },
        alc.h('span', { class: 'aqr-pellets', 'aria-hidden': 'true' }, alc.h('i', {}), alc.h('i', {}), alc.h('i', {})),
        alc.h('span', { class: 'aqr-long' }, t.feed),
        alc.h('span', { class: 'aqr-short', 'aria-hidden': 'true' }, t.feedShort));
      if (ctx.slot === 'bar') button.setAttribute('aria-label', t.feed);
      root.append(alc.h('div', { class: `aqr-feeder aqr-${ctx.slot.replace('.', '-')}` }, button, count, alc.h('span', { class: 'aqr-hint' }, t.feedHint)));
      const update = () => {
        count.textContent = tank ? t.fish(tank.count()) : '';
        button.disabled = !tank;
      };
      update();
      listeners.add(update);
      ctx.onCleanup(() => listeners.delete(update));
    },
  });

  // A test hook, off by default: only a page whose test harness has put a
  // `window.alcTestHooks` object in place before load gets the tank's state.
  const hooks = window.alcTestHooks;
  if (hooks && typeof hooks === 'object') {
    hooks.aquarium = { feed: (x, y) => (tank ? tank.feed(x, y) : 0), state: () => (tank ? tank.state() : null) };
    mod.onCleanup(() => {
      delete hooks.aquarium;
    });
  }
});
