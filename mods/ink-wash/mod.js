// Ink wash: soft blooms of ink spreading into paper. Each bloom is a handful
// of offset radial gradients (so its edge wanders like wet ink), grows along
// an easing curve and fades away; a new one starts where there is room.
alc.define('ink-wash', (mod) => {
  const zh = alc.locale === 'zh-TW';

  mod.addBackground({
    id: 'wash',
    name: zh ? '水墨暈染' : 'Ink wash',
    render(host, ctx) {
      const canvas = document.createElement('canvas');
      host.append(canvas);
      const g = canvas.getContext('2d');
      let width = 0;
      let height = 0;
      let grain = null;
      const dark = () => ctx.mode() === 'dark';

      // Paper grain: drawn once per size into its own canvas.
      function makeGrain() {
        const tile = document.createElement('canvas');
        tile.width = 160;
        tile.height = 160;
        const t = tile.getContext('2d');
        const data = t.createImageData(160, 160);
        for (let i = 0; i < data.data.length; i += 4) {
          const v = Math.random();
          const shade = dark() ? 255 : 60;
          data.data[i] = shade;
          data.data[i + 1] = shade;
          data.data[i + 2] = shade - 10;
          data.data[i + 3] = v > 0.985 ? 22 : v * 8;
        }
        t.putImageData(data, 0, 0);
        return g.createPattern(tile, 'repeat');
      }

      const rand = (min, max) => min + Math.random() * (max - min);
      function bloom(age) {
        const big = Math.max(width, height);
        return {
          x: rand(0.05, 0.95) * width,
          y: rand(0.1, 0.95) * height,
          r: rand(0.16, 0.34) * big,
          life: rand(70, 130) * 1000,
          age: age || 0,
          strength: rand(0.05, 0.09),
          lobes: Array.from({ length: 5 }, () => ({ dx: rand(-0.35, 0.35), dy: rand(-0.35, 0.35), s: rand(0.45, 0.85) })),
        };
      }
      let blooms = [];

      function resize() {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        width = host.clientWidth || window.innerWidth;
        height = host.clientHeight || window.innerHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        grain = makeGrain();
        // Start part-way through their lives, so the first frame already
        // looks like ink that has been sitting a while.
        blooms = Array.from({ length: 5 }, (_, i) => {
          const b = bloom();
          b.age = b.life * (0.2 + i * 0.13);
          return b;
        });
      }

      function draw() {
        g.fillStyle = dark() ? '#1b1a18' : '#f6f2e9';
        g.fillRect(0, 0, width, height);
        const ink = dark() ? '236,230,218' : '28,26,23';
        for (const b of blooms) {
          const p = Math.min(1, b.age / b.life);
          // Spreads fast at first, then creeps; fades in, holds, fades out.
          const spread = 1 - (1 - p) ** 3;
          const alpha = b.strength * Math.min(1, p * 6) * Math.min(1, (1 - p) * 3);
          for (const lobe of b.lobes) {
            const r = b.r * lobe.s * (0.35 + 0.65 * spread);
            const x = b.x + lobe.dx * b.r * spread;
            const y = b.y + lobe.dy * b.r * spread;
            const wash = g.createRadialGradient(x, y, r * 0.05, x, y, r);
            wash.addColorStop(0, `rgba(${ink},${alpha * 0.75})`);
            wash.addColorStop(0.5, `rgba(${ink},${alpha * 0.5})`);
            wash.addColorStop(0.8, `rgba(${ink},${alpha * 0.6})`);
            wash.addColorStop(0.93, `rgba(${ink},${alpha * 0.25})`);
            wash.addColorStop(1, `rgba(${ink},0)`);
            g.fillStyle = wash;
            g.beginPath();
            g.arc(x, y, r, 0, Math.PI * 2);
            g.fill();
          }
        }
        if (grain) {
          g.fillStyle = grain;
          g.fillRect(0, 0, width, height);
        }
      }

      resize();
      draw();
      let pending = 0;
      const onResize = () => {
        clearTimeout(pending);
        pending = setTimeout(() => {
          resize();
          draw();
        }, 150);
      };
      window.addEventListener('resize', onResize);

      let frame = 0;
      let last = 0;
      const step = (time) => {
        if (!ctx.active()) return;
        frame = requestAnimationFrame(step);
        if (document.hidden) {
          last = 0;
          return;
        }
        if (last && time - last < 160) return;
        const dt = last ? Math.min(400, time - last) : 0;
        last = time;
        for (const b of blooms) b.age += dt;
        blooms = blooms.map((b) => (b.age >= b.life ? bloom() : b));
        draw();
      };
      const reduced = ctx.reducedMotion();
      if (!reduced) frame = requestAnimationFrame(step);

      // The still frame has nothing else to redraw it, so a switch between
      // light and dark (in settings or in the system) redraws it here.
      let mode = ctx.mode();
      const recolour = () => setTimeout(() => {
        if (!ctx.active() || ctx.mode() === mode) return;
        mode = ctx.mode();
        // The paper grain is tinted for the mode, so it is made again.
        grain = makeGrain();
        if (reduced) draw();
      }, 50);
      const offSettings = alc.on('settings', recolour);
      const scheme = window.matchMedia('(prefers-color-scheme: dark)');
      scheme.addEventListener('change', recolour);

      return () => {
        cancelAnimationFrame(frame);
        clearTimeout(pending);
        offSettings();
        scheme.removeEventListener('change', recolour);
        window.removeEventListener('resize', onResize);
        canvas.remove();
      };
    },
  });
});
