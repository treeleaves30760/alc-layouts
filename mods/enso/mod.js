// Enso: a brushed circle that breathes, and a count of today's focus. The
// breath is a CSS animation (paused under reduced motion and, being CSS,
// free while the tab is hidden); the word under it is read from the breath's clock.
alc.define('enso', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { title: '圓相', in: '吸氣', out: '吐氣', still: '呼吸', today: '今日專注', mark: (n) => `記下一次專注（今天 ${n} 次）`, marked: (n) => `今天第 ${n} 次專注` }
    : { title: 'Enso', in: 'breathe in', out: 'breathe out', still: 'breathe', today: 'Focus today', mark: (n) => `Mark one focus (${n} today)`, marked: (n) => `Focus ${n} today` };
  const BREATH = 5000;
  const NS = 'http://www.w3.org/2000/svg';

  const today = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  };
  const read = () => {
    const saved = mod.local.get('focus', null);
    return saved && saved.day === today() && Number.isFinite(saved.count) ? saved.count : 0;
  };

  /* The circle: one thick stroke that thins and opens at its end, a drier
   * second pass over it, and a few specks. */
  function circle() {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'enso-mark');
    const path = (d, cls) => {
      const node = document.createElementNS(NS, 'path');
      node.setAttribute('d', d);
      node.setAttribute('class', cls);
      svg.append(node);
    };
    path('M70 15 C 100 20, 110 52, 103 74 C 95 100, 64 110, 42 101 C 20 92, 10 66, 17 44 C 23 27, 39 16, 56 14', 'enso-stroke');
    path('M68 18 C 96 24, 106 52, 100 73 C 92 97, 63 106, 43 98 C 23 90, 14 66, 20 46', 'enso-dry');
    path('M56 14 C 52 15, 49 16, 47 17', 'enso-tail');
    for (const [cx, cy, r] of [[108, 60, 1.1], [24, 100, 0.8], [83, 109, 0.7]]) {
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('cx', String(cx));
      dot.setAttribute('cy', String(cy));
      dot.setAttribute('r', String(r));
      dot.setAttribute('class', 'enso-speck');
      svg.append(dot);
    }
    return svg;
  }

  mod.addWidget({
    id: 'enso',
    title: t.title,
    description: zh ? '會呼吸的圓相，以及今天的專注次數。' : 'A breathing ink circle and today\'s focus count.',
    icon: 'clock',
    defaultSlot: 'list.bottom',
    slots: ['list.bottom', 'list.top', 'view.left', 'view.right', 'float'],
    size: { width: 240, height: 280 },
    render(root, ctx) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const word = alc.h('span', { class: 'enso-word', 'aria-hidden': 'true' }, reduced ? t.still : t.in);
      const count = alc.h('span', { class: 'enso-count' });
      const dots = alc.h('span', { class: 'enso-dots', 'aria-hidden': 'true' });
      const button = alc.h('button', { type: 'button', class: `enso-button${reduced ? ' still' : ''}` }, circle());
      const status = alc.h('span', { class: 'enso-status', role: 'status' });
      root.append(alc.h('div', { class: 'enso' },
        button,
        alc.h('div', { class: 'enso-side' },
          word,
          alc.h('div', { class: 'enso-tally' }, alc.h('span', { class: 'enso-label' }, t.today), count),
          dots),
        status));

      const show = () => {
        const n = read();
        count.textContent = String(n);
        dots.replaceChildren(...Array.from({ length: Math.min(n, 12) }, () => alc.h('span', { class: 'enso-dot' })));
        button.setAttribute('aria-label', t.mark(n));
        button.title = t.mark(n);
      };
      show();
      button.addEventListener('click', () => {
        const n = read() + 1;
        mod.local.set('focus', { day: today(), count: n });
        show();
        status.textContent = t.marked(n);
      });
      // The word follows the breath; the count rolls over at midnight. It
      // is read from the time the breath has run (the CSS animation's own
      // clock when there is one), so a timer that slept in a hidden tab
      // cannot leave it out of step.
      const mark = button.querySelector('.enso-mark');
      const born = performance.now();
      const phase = () => {
        const anim = typeof mark.getAnimations === 'function' ? mark.getAnimations()[0] : null;
        const at = anim && Number.isFinite(anim.currentTime) ? anim.currentTime : performance.now() - born;
        return (at % (BREATH * 2)) < BREATH;
      };
      const follow = () => {
        const next = phase() ? t.in : t.out;
        if (word.textContent !== next) word.textContent = next;
      };
      if (!reduced) {
        ctx.every(250, follow);
        const onVisible = () => {
          if (!document.hidden) follow();
        };
        document.addEventListener('visibilitychange', onVisible);
        ctx.onCleanup(() => document.removeEventListener('visibilitychange', onVisible));
      }
      ctx.every(60000, show);
    },
  });
});
