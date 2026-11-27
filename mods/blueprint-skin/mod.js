// Blueprint skin: the sheet heading over the session list and the dimension
// line over the terminal. The look itself is mod.css, scoped to
// body[data-layout="blueprint"]; these widgets are placed by the layout.
alc.define('blueprint-skin', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { schedule: 'Session 總表', dwg: '圖號 ALC-01', running: (n) => `${n} 個執行中`, ended: (n) => `${n} 個已結束`, detail: '詳圖', size: '終端機尺寸', cols: '欄', rows: '列' }
    : { schedule: 'Sessions', dwg: 'DWG No. ALC-01', running: (n) => `${n} running`, ended: (n) => `${n} ended`, detail: 'Detail', size: 'Terminal size', cols: 'cols', rows: 'rows' };

  /* The grid the page is drawing right now: the hub's card can still carry
   * the size the session was started at, so the terminal on screen is
   * measured when it is there. */
  function liveSize(card) {
    const screen = document.querySelector('#terminal .xterm-screen');
    const measure = document.querySelector('#terminal .xterm-char-measure-element');
    const rows = document.querySelectorAll('#terminal .xterm-rows > div').length;
    const open = alc.current();
    if (screen && measure && rows && open && card && open.id === card.id) {
      const cell = measure.getBoundingClientRect().width / Math.max(1, measure.textContent.length);
      const cols = cell > 0 ? Math.floor(screen.getBoundingClientRect().width / cell + 0.01) : 0;
      if (cols > 0) return { cols, rows };
    }
    return card && card.cols && card.rows ? { cols: card.cols, rows: card.rows } : null;
  }

  /* A dimension line: extension ticks at both ends, arrowheads, a dashed
   * run and the measurement in the middle. Pure CSS (see mod.css). */
  function dimension(label, extra) {
    return alc.h('div', { class: `bp-dim${extra ? ` ${extra}` : ''}` },
      alc.h('span', { class: 'bp-dim-end', 'aria-hidden': 'true' }),
      alc.h('span', { class: 'bp-dim-run from', 'aria-hidden': 'true' }),
      alc.h('span', { class: 'bp-dim-label' }, label),
      alc.h('span', { class: 'bp-dim-run to', 'aria-hidden': 'true' }),
      alc.h('span', { class: 'bp-dim-end end', 'aria-hidden': 'true' }));
  }

  mod.addWidget({
    id: 'sheet-head',
    title: zh ? '圖紙標頭' : 'Sheet heading',
    description: zh ? 'Session 清單上方的圖紙標題與尺寸線。' : 'The sheet title and a dimension line over the session list.',
    icon: 'grid',
    slots: ['list.top'],
    render(root, ctx) {
      const dim = alc.h('div', { class: 'bp-sheet-dim' });
      root.append(alc.h('div', { class: 'bp-sheet' },
        alc.h('div', { class: 'bp-sheet-row' },
          alc.h('span', { class: 'bp-sheet-title' }, t.schedule),
          alc.h('span', { class: 'bp-sheet-no' }, t.dwg)),
        dim));
      const update = () => {
        const cards = alc.sessions();
        const live = cards.filter((card) => !card.exit).length;
        const label = `${t.running(live)} · ${t.ended(cards.length - live)}`;
        dim.replaceChildren(dimension(label));
      };
      update();
      ctx.on('sessions', update);
    },
  });

  mod.addWidget({
    id: 'dimension',
    title: zh ? '終端機尺寸線' : 'Terminal dimension line',
    description: zh ? '終端機上方標出欄 × 列的尺寸線。' : 'A dimension line over the terminal giving its columns × rows.',
    icon: 'terminal',
    slots: ['view.top', 'view.bottom'],
    render(root, ctx) {
      const card = ctx.session();
      const name = alc.h('span', { class: 'bp-detail-name' });
      const dim = alc.h('div', { class: 'bp-detail-dim' });
      root.append(alc.h('div', { class: 'bp-detail' },
        alc.h('span', { class: 'bp-detail-tag' }, alc.h('span', { class: 'bp-detail-mark' }, 'A'), t.detail),
        name,
        dim));
      const update = () => {
        const now = ctx.session() || card;
        name.textContent = now ? now.name : '—';
        name.title = now ? now.name : '';
        const grid = liveSize(now);
        const size = grid ? `${grid.cols} ${t.cols} × ${grid.rows} ${t.rows}` : '—';
        if (dim.dataset.size !== size) {
          dim.dataset.size = size;
          dim.replaceChildren(dimension(size));
        }
        dim.title = t.size;
      };
      update();
      ctx.on('sessions', update);
      ctx.every(1000, update);
    },
  });
});
