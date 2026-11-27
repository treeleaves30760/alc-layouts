// Broadsheet skin: the open session set as a headline over the terminal.
// The look itself is mod.css, scoped to body[data-layout="broadsheet"].
alc.define('broadsheet-skin', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { back: '回頭版', backLabel: '回到 session 清單', by: '撰稿', running: (m) => `已連載 ${m}`, ended: '已停刊', title: '頭條標題', desc: '終端機上方的頭條：session 名稱、代理與回頭版的連結。' }
    : { back: 'Front page', backLabel: 'Back to sessions', by: 'By', running: (m) => `running ${m}`, ended: 'final edition', title: 'Story headline', desc: 'The open session as a headline over the terminal, with a link back to the front page.' };
  const age = (seconds) => {
    const m = Math.max(1, Math.round(seconds / 60));
    if (m < 60) return zh ? `${m} 分鐘` : `${m} min`;
    const h = Math.floor(m / 60);
    return zh ? `${h} 小時 ${m % 60} 分` : `${h} h ${m % 60} min`;
  };

  mod.addWidget({
    id: 'view-title',
    title: t.title,
    description: t.desc,
    icon: 'note',
    slots: ['view.top'],
    render(root, ctx) {
      const card = ctx.session();
      if (!card) return;
      const place = String(card.cwd || '').split('/').filter(Boolean).pop() || '';
      const status = alc.h('span', { class: 'bs-status' });
      const draw = () => {
        const now = alc.sessions().find((each) => each.id === card.id) || card;
        status.textContent = now.exit ? t.ended : t.running(age(Date.now() / 1000 - (now.started_at || Date.now() / 1000)));
      };
      draw();
      ctx.every(30000, draw);
      root.replaceChildren(alc.h('div', { class: 'bs-story' },
        alc.h('div', { class: 'bs-kicker' },
          alc.h('span', {}, [card.agent, card.model].filter(Boolean).join(' · ')),
          alc.h('button', { type: 'button', class: 'bs-back', title: t.backLabel, 'aria-label': t.backLabel, onclick: () => alc.open('sessions') }, `← ${t.back}`)),
        alc.h('h2', { class: 'bs-headline' }, card.name),
        alc.h('p', { class: 'bs-byline' },
          alc.h('span', {}, `${t.by} ${card.agent || '—'}`),
          place ? alc.h('span', { class: 'bs-dateline' }, place.toUpperCase()) : null,
          status)));
    },
  });
});
