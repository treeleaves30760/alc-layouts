// Lifegrid: Conway's Game of Life on a character grid, as a background.
alc.define('lifegrid', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const CELL_W = 12;
  const CELL_H = 16;

  mod.addBackground({
    id: 'life',
    name: zh ? '生命遊戲' : 'Game of Life',
    render(host, ctx) {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
      host.append(canvas);
      const g = canvas.getContext('2d');
      let cols = 0;
      let rows = 0;
      let cells = new Uint8Array(0);
      let age = new Uint8Array(0); // generations since this cell last changed
      let width = 0;
      let height = 0;
      let still = 0;

      const dark = () => ctx.mode() !== 'light';
      function seed() {
        for (let i = 0; i < cells.length; i += 1) {
          cells[i] = Math.random() < 0.22 ? 1 : 0;
          age[i] = 9;
        }
        still = 0;
      }
      function resize() {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        width = host.clientWidth || window.innerWidth;
        height = host.clientHeight || window.innerHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        cols = Math.ceil(width / CELL_W);
        rows = Math.ceil(height / CELL_H);
        cells = new Uint8Array(cols * rows);
        age = new Uint8Array(cols * rows);
        seed();
        draw();
      }
      function step() {
        const next = new Uint8Array(cells.length);
        let changed = 0;
        let alive = 0;
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            let n = 0;
            for (let dr = -1; dr <= 1; dr += 1) {
              for (let dc = -1; dc <= 1; dc += 1) {
                if (!dr && !dc) continue;
                // The grid wraps, so gliders travel instead of dying at an edge.
                n += cells[((r + dr + rows) % rows) * cols + ((c + dc + cols) % cols)];
              }
            }
            const i = r * cols + c;
            const live = cells[i] ? (n === 2 || n === 3) : n === 3;
            next[i] = live ? 1 : 0;
            if (next[i] !== cells[i]) {
              changed += 1;
              age[i] = 0;
            } else if (age[i] < 9) age[i] += 1;
            alive += next[i];
          }
        }
        cells = next;
        still = changed < cells.length * 0.004 ? still + 1 : 0;
        if (alive < cells.length * 0.02 || still > 12) seed();
      }
      function draw() {
        const on = dark();
        g.fillStyle = on ? '#010804' : '#eef5ee';
        g.fillRect(0, 0, width, height);
        g.font = `${CELL_H - 3}px "JetBrains Mono", "SF Mono", Menlo, Consolas, monospace`;
        g.textBaseline = 'top';
        const ink = on ? [110, 255, 150] : [20, 90, 45];
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            const i = r * cols + c;
            let ch = '';
            let alpha = 0;
            if (cells[i]) {
              ch = age[i] === 0 ? '▓' : '█';
              alpha = age[i] === 0 ? 0.42 : 0.26;
            } else if (age[i] < 3) {
              ch = '·';
              alpha = 0.3 - age[i] * 0.08;
            }
            if (!ch) continue;
            g.fillStyle = `rgba(${ink[0]},${ink[1]},${ink[2]},${alpha})`;
            g.fillText(ch, c * CELL_W, r * CELL_H);
          }
        }
      }

      resize();
      // A window drag fires resize many times a second; reseed once it stops.
      let resizeTimer = 0;
      const onResize = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (ctx.active()) resize();
        }, 200);
      };
      window.addEventListener('resize', onResize);
      let timer = 0;
      const reduced = ctx.reducedMotion();
      if (!reduced) {
        timer = setInterval(() => {
          if (document.hidden || !ctx.active()) return;
          step();
          draw();
        }, 320);
      }
      // The still frame has nothing else to redraw it, so a switch between
      // light and dark (in settings or in the system) redraws it here.
      let mode = ctx.mode();
      const recolour = () => setTimeout(() => {
        if (!ctx.active() || ctx.mode() === mode) return;
        mode = ctx.mode();
        if (reduced) draw();
      }, 50);
      const offSettings = alc.on('settings', recolour);
      const scheme = window.matchMedia('(prefers-color-scheme: dark)');
      scheme.addEventListener('change', recolour);
      return () => {
        clearInterval(timer);
        clearTimeout(resizeTimer);
        offSettings();
        scheme.removeEventListener('change', recolour);
        window.removeEventListener('resize', onResize);
        canvas.remove();
      };
    },
  });
});
