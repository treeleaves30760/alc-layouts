// Pixel Quest skin: the party banner over the session list and the location
// banner over the terminal. The look itself is mod.css, scoped to
// body[data-layout="pixel-quest"]; these widgets are placed by the layout.
alc.define('pixel-quest-skin', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { party: '隊伍', members: (live, all) => `${live} / ${all} 人冒險中`, now: '目前地點', back: '回到隊伍' }
    : { party: 'Party', members: (live, all) => `${live} / ${all} on a quest`, now: 'Now entering', back: 'Back to the party' };

  /* A pixel heart, 7×6, as SVG rects. */
  function heart(full) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 7 6');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', `pq-heart${full ? '' : ' pq-heart-off'}`);
    svg.setAttribute('shape-rendering', 'crispEdges');
    const rows = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
    rows.forEach((row, y) => {
      [...row].forEach((cell, x) => {
        if (cell !== 'X') return;
        const rect = document.createElementNS(NS, 'rect');
        rect.setAttribute('x', String(x));
        rect.setAttribute('y', String(y));
        rect.setAttribute('width', '1');
        rect.setAttribute('height', '1');
        svg.append(rect);
      });
    });
    return svg;
  }

  mod.addWidget({
    id: 'party-title',
    title: zh ? '隊伍標題' : 'Party banner',
    description: zh ? 'Session 清單上方的隊伍標題與愛心。' : 'The party banner over the session list, a heart per working member.',
    icon: 'star',
    slots: ['list.top'],
    render(root, ctx) {
      const hearts = alc.h('span', { class: 'pq-hearts', 'aria-hidden': 'true' });
      const count = alc.h('span', { class: 'pq-party-count' });
      root.append(alc.h('div', { class: 'pq-party' },
        alc.h('span', { class: 'pq-party-title' }, t.party),
        hearts,
        count));
      const update = () => {
        const cards = alc.sessions();
        const live = cards.filter((card) => !card.exit).length;
        hearts.replaceChildren(...cards.slice(0, 8).map((card, index) => heart(index < live)));
        count.textContent = t.members(live, cards.length);
      };
      update();
      ctx.on('sessions', update);
    },
  });

  mod.addWidget({
    id: 'banner',
    title: zh ? '地點橫幅' : 'Location banner',
    description: zh ? '終端機上方顯示 session 名稱的地點橫幅。' : 'The open session as a location banner over the terminal.',
    icon: 'terminal',
    slots: ['view.top'],
    render(root, ctx) {
      const card = ctx.session();
      const facts = card ? [card.agent, card.model].filter(Boolean).join(' · ') : '';
      root.append(alc.h('div', { class: 'pq-banner' },
        alc.h('span', { class: 'pq-banner-now' }, t.now),
        alc.h('span', { class: 'pq-banner-name', title: card ? card.name : '' }, card ? card.name : '—'),
        facts ? alc.h('span', { class: 'pq-banner-facts' }, facts) : null,
        alc.h('span', { class: 'pq-banner-gap' }),
        alc.h('button', { type: 'button', class: 'pq-banner-back', title: t.back, 'aria-label': t.back, onclick: () => alc.open('sessions') }, '×')));
    },
  });
});
