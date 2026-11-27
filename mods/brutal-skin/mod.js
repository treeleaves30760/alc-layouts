// Brutal skin: the open session's name, set huge, over the terminal. The look
// itself is mod.css, scoped to body[data-layout="brutal"].
alc.define('brutal-skin', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { title: '大標題', desc: '終端機上方用超大字寫出目前的 session。', back: '回清單', exited: '已結束', live: '運作中', none: '沒有開啟的 session' }
    : { title: 'Headline', desc: 'The open session, set huge, over the terminal.', back: 'Back to list', exited: 'Exited', live: 'Live', none: 'No session open' };

  mod.addWidget({
    id: 'headline',
    title: t.title,
    description: t.desc,
    icon: 'terminal',
    slots: ['view.top', 'list.top'],
    render(root, ctx) {
      const card = ctx.session();
      if (!card) {
        root.append(alc.h('div', { class: 'bru-head' }, alc.h('span', { class: 'bru-name' }, t.none)));
        return;
      }
      const out = card.state === 'exited' || !!card.exit;
      const facts = [card.agent, card.model].filter(Boolean).join(' / ');
      root.append(alc.h('div', { class: 'bru-head' },
        alc.h('span', { class: 'bru-name', title: card.name }, card.name),
        alc.h('span', { class: `bru-tag${out ? ' out' : ''}` }, out ? t.exited : t.live),
        facts ? alc.h('span', { class: 'bru-facts' }, facts) : null,
        alc.h('button', { type: 'button', class: 'bru-back', title: t.back, 'aria-label': t.back, onclick: () => alc.open('sessions') }, '←')));
    },
  });
});
