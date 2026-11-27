// Drafting grid: a still measuring grid with a north arrow. Nothing animates,
// so there is nothing to pause; it redraws only when the window is resized.
alc.define('drafting-grid', (mod) => {
  const zh = alc.locale === 'zh-TW';

  function draw(canvas, host, dark) {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const g = canvas.getContext('2d');
    g.setTransform(ratio, 0, 0, ratio, 0, 0);

    const ink = dark ? '220,238,255' : '22,72,150';
    // The paper: a little lighter in the middle, as a print fades to its edges.
    const paper = g.createRadialGradient(w * 0.45, h * 0.4, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    paper.addColorStop(0, dark ? '#124489' : '#f3f8ff');
    paper.addColorStop(1, dark ? '#0b3068' : '#dfe9f6');
    g.fillStyle = paper;
    g.fillRect(0, 0, w, h);

    const line = (alpha, width, path) => {
      g.strokeStyle = `rgba(${ink},${alpha})`;
      g.lineWidth = width;
      g.beginPath();
      path();
      g.stroke();
    };
    // Minor and major grid, on half pixels so a 1px line stays 1px.
    line(dark ? 0.07 : 0.08, 1, () => {
      for (let x = 0.5; x < w; x += 12) { g.moveTo(x, 0); g.lineTo(x, h); }
      for (let y = 0.5; y < h; y += 12) { g.moveTo(0, y); g.lineTo(w, y); }
    });
    line(dark ? 0.17 : 0.18, 1, () => {
      for (let x = 0.5; x < w; x += 60) { g.moveTo(x, 0); g.lineTo(x, h); }
      for (let y = 0.5; y < h; y += 60) { g.moveTo(0, y); g.lineTo(w, y); }
    });

    // Ruler ticks along the bottom and right edges, numbered every 120 px.
    g.fillStyle = `rgba(${ink},0.55)`;
    g.font = '9px ui-monospace, Menlo, monospace';
    line(0.5, 1, () => {
      for (let x = 0; x < w; x += 12) {
        const len = x % 60 === 0 ? 10 : 5;
        g.moveTo(x + 0.5, h); g.lineTo(x + 0.5, h - len);
      }
      for (let y = 0; y < h; y += 12) {
        const len = y % 60 === 0 ? 10 : 5;
        g.moveTo(w, y + 0.5); g.lineTo(w - len, y + 0.5);
      }
    });
    for (let x = 120; x < w - 30; x += 120) g.fillText(String(x / 12), x + 3, h - 12);
    for (let y = 120; y < h - 30; y += 120) g.fillText(String(y / 12), w - 24, y - 3);

    // A north arrow and a scale bar in the lower right.
    const cx = w - 84;
    const cy = h - 120;
    g.strokeStyle = `rgba(${ink},0.6)`;
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(cx, cy, 26, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([3, 4]);
    g.beginPath();
    g.arc(cx, cy, 34, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(cx, cy - 40); g.lineTo(cx, cy + 40);
    g.moveTo(cx - 40, cy); g.lineTo(cx + 40, cy);
    g.stroke();
    // The needle: one half filled, one half drawn.
    g.beginPath();
    g.moveTo(cx, cy - 30); g.lineTo(cx + 8, cy + 4); g.lineTo(cx, cy - 2); g.closePath();
    g.fillStyle = `rgba(${ink},0.75)`;
    g.fill();
    g.beginPath();
    g.moveTo(cx, cy - 30); g.lineTo(cx - 8, cy + 4); g.lineTo(cx, cy - 2); g.closePath();
    g.stroke();
    g.font = '700 13px "Century Gothic", Futura, "Avenir Next", sans-serif';
    g.fillStyle = `rgba(${ink},0.8)`;
    g.textAlign = 'center';
    g.fillText(zh ? '北' : 'N', cx, cy - 46);
    // Scale bar: alternate filled and open blocks.
    const sx = cx - 60;
    const sy = cy + 58;
    for (let i = 0; i < 5; i += 1) {
      g.strokeRect(sx + i * 24 + 0.5, sy + 0.5, 24, 6);
      if (i % 2 === 0) g.fillRect(sx + i * 24 + 0.5, sy + 0.5, 24, 6);
    }
    g.font = '9px ui-monospace, Menlo, monospace';
    g.fillText('0', sx, sy + 18);
    g.fillText('60', sx + 60, sy + 18);
    g.fillText('120', sx + 120, sy + 18);
    g.textAlign = 'start';
  }

  mod.addBackground({
    id: 'grid',
    name: zh ? '製圖方格' : 'Drafting grid',
    render(host, ctx) {
      const canvas = document.createElement('canvas');
      host.append(canvas);
      const redraw = () => {
        if (ctx.active()) draw(canvas, host, ctx.mode() !== 'light');
      };
      redraw();
      let pending = 0;
      const resize = () => {
        clearTimeout(pending);
        pending = setTimeout(redraw, 120);
      };
      window.addEventListener('resize', resize);
      // The theme can flip between light and dark without a resize.
      const off = alc.on('settings', () => setTimeout(redraw, 50));
      return () => {
        clearTimeout(pending);
        window.removeEventListener('resize', resize);
        off();
        canvas.remove();
      };
    },
  });
});
