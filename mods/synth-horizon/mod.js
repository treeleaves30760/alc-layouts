// Synth horizon: sunset, ridge and a rolling perspective grid on a canvas.
alc.define('synth-horizon', (mod) => {
  const zh = alc.locale === 'zh-TW';

  mod.addBackground({
    id: 'horizon',
    name: zh ? '霓虹地平線' : 'Neon horizon',
    render(host, ctx) {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
      host.append(canvas);
      const g = canvas.getContext('2d');
      let width = 0;
      let height = 0;
      let stars = [];
      let ridge = [];

      // A fixed pseudo-random sequence, so the ridge keeps its shape on resize.
      const rng = (seed) => () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      function resize() {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        width = host.clientWidth || window.innerWidth;
        height = host.clientHeight || window.innerHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        const r = rng(42);
        stars = Array.from({ length: Math.round((width * height) / 9000) }, () => ({ x: r() * width, y: r() * height * 0.5, s: r() * 1.4 + 0.3, t: r() * 6 }));
        const points = 28;
        ridge = Array.from({ length: points + 1 }, (_, i) => {
          const edge = Math.abs(i / points - 0.5) * 2; // high at the sides, low in the middle
          return 0.03 + Math.pow(edge, 1.7) * 0.95 * (0.55 + r() * 0.45);
        });
        frame(0);
      }

      function frame(time) {
        const light = ctx.mode() === 'light';
        const horizon = Math.round(height * 0.6);
        // Sky.
        const sky = g.createLinearGradient(0, 0, 0, horizon);
        if (light) {
          sky.addColorStop(0, '#f4e9ff');
          sky.addColorStop(0.7, '#ffd6ef');
          sky.addColorStop(1, '#ffc0a8');
        } else {
          sky.addColorStop(0, '#07021a');
          sky.addColorStop(0.55, '#1d0745');
          sky.addColorStop(0.85, '#4a0d63');
          sky.addColorStop(1, '#8a1667');
        }
        g.fillStyle = sky;
        g.fillRect(0, 0, width, horizon);
        if (!light) {
          for (const star of stars) {
            const a = 0.35 + 0.35 * Math.sin(time / 900 + star.t);
            g.fillStyle = `rgba(255,235,255,${a})`;
            g.fillRect(star.x, star.y, star.s, star.s);
          }
        }
        // Sun: a disc with bands cut out of its lower half that drift down.
        const radius = Math.min(width, height) * 0.2;
        const cx = width / 2;
        const cy = horizon - radius * 0.35;
        g.save();
        g.beginPath();
        g.arc(cx, cy, radius, 0, Math.PI * 2);
        g.clip();
        const sun = g.createLinearGradient(0, cy - radius, 0, cy + radius);
        sun.addColorStop(0, '#ffe66d');
        sun.addColorStop(0.5, '#ff8a3d');
        sun.addColorStop(1, '#ff2e97');
        g.fillStyle = sun;
        g.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
        g.fillStyle = light ? '#ffc0a8' : '#5a0f66';
        const drift = (time / 120) % 14;
        for (let k = 0; k < 9; k += 1) {
          const y = cy + k * 14 + drift - 6;
          const h = 1.5 + k * 0.9;
          if (y > cy - 4) g.fillRect(cx - radius, y, radius * 2, h);
        }
        g.restore();
        // Glow around the sun.
        const halo = g.createRadialGradient(cx, cy, radius * 0.8, cx, cy, radius * 2.2);
        halo.addColorStop(0, light ? 'rgba(255,120,170,0.25)' : 'rgba(255,60,160,0.28)');
        halo.addColorStop(1, 'rgba(255,60,160,0)');
        g.fillStyle = halo;
        g.fillRect(0, 0, width, horizon);
        // Mountain ridge with a neon edge.
        const peak = height * 0.2;
        g.beginPath();
        g.moveTo(0, horizon);
        ridge.forEach((h, i) => g.lineTo((i / (ridge.length - 1)) * width, horizon - h * peak));
        g.lineTo(width, horizon);
        g.closePath();
        const rock = g.createLinearGradient(0, horizon - peak, 0, horizon);
        rock.addColorStop(0, light ? '#c9a6e8' : '#1a0638');
        rock.addColorStop(1, light ? '#a77fd6' : '#0c021f');
        g.fillStyle = rock;
        g.fill();
        g.strokeStyle = light ? '#b0007a' : '#2de2e6';
        g.lineWidth = 1.5;
        g.shadowColor = light ? 'rgba(176,0,122,0.5)' : 'rgba(45,226,230,0.8)';
        g.shadowBlur = 8;
        g.beginPath();
        ridge.forEach((h, i) => {
          const x = (i / (ridge.length - 1)) * width;
          const y = horizon - h * peak;
          if (i) g.lineTo(x, y);
          else g.moveTo(x, y);
        });
        g.stroke();
        g.shadowBlur = 0;
        // Ground and grid.
        const ground = g.createLinearGradient(0, horizon, 0, height);
        ground.addColorStop(0, light ? '#ffd9ee' : '#16032e');
        ground.addColorStop(1, light ? '#f2c6ff' : '#05010f');
        g.fillStyle = ground;
        g.fillRect(0, horizon, width, height - horizon);
        g.strokeStyle = light ? 'rgba(190,0,130,0.45)' : 'rgba(255,79,174,0.75)';
        g.shadowColor = light ? 'rgba(190,0,130,0.3)' : 'rgba(255,79,174,0.7)';
        g.shadowBlur = 6;
        g.lineWidth = 1.2;
        g.beginPath();
        const depth = height - horizon;
        const lines = 22;
        for (let i = -lines; i <= lines; i += 1) {
          const xBottom = cx + (i / lines) * width * 1.6;
          g.moveTo(cx + (i / lines) * width * 0.08, horizon);
          g.lineTo(xBottom, height);
        }
        const roll = (time / 1400) % 1;
        for (let k = 0; k < 14; k += 1) {
          const z = (k + roll) / 14;
          const y = horizon + depth * z * z;
          g.moveTo(0, y);
          g.lineTo(width, y);
        }
        g.stroke();
        g.shadowBlur = 0;
        // Horizon line.
        g.fillStyle = light ? 'rgba(190,0,130,0.6)' : 'rgba(255,140,210,0.9)';
        g.fillRect(0, horizon - 1, width, 2);
      }

      resize();
      window.addEventListener('resize', resize);
      let raf = 0;
      let last = 0;
      const loop = (time) => {
        if (!ctx.active()) return;
        raf = requestAnimationFrame(loop);
        if (document.hidden || time - last < 33) return;
        last = time;
        frame(time);
      };
      const reduced = ctx.reducedMotion();
      if (!reduced) raf = requestAnimationFrame(loop);
      // The still frame has nothing else to redraw it, so a switch between
      // light and dark (in settings or in the system) redraws it here.
      let mode = ctx.mode();
      const recolour = () => setTimeout(() => {
        if (!ctx.active() || ctx.mode() === mode) return;
        mode = ctx.mode();
        if (reduced) frame(0);
      }, 50);
      const offSettings = alc.on('settings', recolour);
      const scheme = window.matchMedia('(prefers-color-scheme: dark)');
      scheme.addEventListener('change', recolour);
      return () => {
        cancelAnimationFrame(raf);
        offSettings();
        scheme.removeEventListener('change', recolour);
        window.removeEventListener('resize', resize);
        canvas.remove();
      };
    },
  });
});
