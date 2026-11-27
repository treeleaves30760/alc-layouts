// Title block: the open session described the way a drawing sheet is, in a
// ruled box in the corner. Read-only; it never types anything.
alc.define('title-block', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { project: '專案', drawn: '繪製', model: '模型', scale: '比例', rev: '版次', sheet: '圖號', of: (n, m) => `${n} / ${m}`, none: '未開啟 session', ended: '已結束', title: '圖框標題欄' }
    : { project: 'Project', drawn: 'Drawn by', model: 'Model', scale: 'Scale', rev: 'Rev', sheet: 'Sheet', of: (n, m) => `${n} of ${m}`, none: 'No session open', ended: 'ended', title: 'Title block' };

  const base = (path) => {
    const parts = String(path || '').split('/').filter(Boolean);
    return parts.length ? parts[parts.length - 1] : '—';
  };

  function running(card) {
    if (!card || !card.started_at) return '—';
    const seconds = Math.max(0, Math.floor(Date.now() / 1000 - card.started_at));
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const span = h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
    return card.exit != null || card.state === 'exited' ? `${span} · ${t.ended}` : span;
  }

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

  /* A small original mark: a drafting compass over a ruled line. */
  function mark() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'tb-mark');
    for (const d of ['M12 3v2', 'M12 5 7 19', 'M12 5l5 14', 'M8.6 14.5h6.8', 'M3 21h18']) {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      svg.append(path);
    }
    const hinge = document.createElementNS(NS, 'circle');
    hinge.setAttribute('cx', '12');
    hinge.setAttribute('cy', '5.5');
    hinge.setAttribute('r', '1.6');
    svg.append(hinge);
    return svg;
  }

  mod.addWidget({
    id: 'block',
    title: t.title,
    description: zh ? '開啟中 session 的圖框標題欄。' : 'A drawing title block for the open session.',
    icon: 'grid',
    defaultSlot: 'view.bottom',
    slots: ['view.bottom', 'view.top', 'view.left', 'view.right'],
    render(root, ctx) {
      const cell = (key, label, wide) => {
        const value = alc.h('span', { class: 'tb-value' });
        const node = alc.h('div', { class: `tb-cell tb-${key}${wide ? ' wide' : ''}` }, alc.h('span', { class: 'tb-label' }, label), value);
        return { node, value };
      };
      const cells = {
        project: cell('project', t.project, true),
        drawn: cell('drawn', t.drawn),
        model: cell('model', t.model),
        scale: cell('scale', t.scale),
        rev: cell('rev', t.rev),
        sheet: cell('sheet', t.sheet),
      };
      const box = alc.h('div', { class: 'tb', role: 'group', 'aria-label': t.title },
        alc.h('div', { class: 'tb-cell tb-logo', 'aria-hidden': 'true' }, mark(), alc.h('span', { class: 'tb-logo-text' }, 'alc')),
        ...Object.values(cells).map((entry) => entry.node));
      root.append(box);

      const set = (entry, text) => {
        const value = text == null || text === '' ? '—' : String(text);
        if (entry.value.textContent !== value) entry.value.textContent = value;
        entry.value.title = value;
      };
      const update = () => {
        const opened = ctx.session();
        const cards = alc.sessions();
        const card = (opened && cards.find((entry) => entry.id === opened.id)) || opened;
        if (!card) {
          set(cells.project, t.none);
          for (const key of ['drawn', 'model', 'scale', 'rev', 'sheet']) set(cells[key], '—');
          return;
        }
        set(cells.project, base(card.cwd));
        set(cells.drawn, card.agent);
        set(cells.model, card.model || card.provider);
        const grid = liveSize(card);
        set(cells.scale, grid ? `${grid.cols} × ${grid.rows}` : '—');
        set(cells.rev, running(card));
        const at = cards.findIndex((entry) => entry.id === card.id);
        set(cells.sheet, t.of(at < 0 ? 1 : at + 1, Math.max(cards.length, 1)));
      };
      update();
      ctx.on('sessions', update);
      ctx.every(1000, update);
    },
  });
});
