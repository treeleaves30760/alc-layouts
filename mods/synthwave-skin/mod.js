// Synthwave skin: the chrome heading over the session list. The look itself
// is mod.css, scoped to body[data-layout="synthwave"].
alc.define('synthwave-skin', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { title: 'SESSION', tag: '午夜連線', live: (n) => `${n} 個執行中`, name: '霓虹標題', desc: 'Session 清單上方的鍍鉻標題。' }
    : { title: 'SESSIONS', tag: 'Midnight drive', live: (n) => `${n} running`, name: 'Chrome title', desc: 'A chrome heading over the session list.' };
  mod.addWidget({
    id: 'list-title',
    title: t.name,
    description: t.desc,
    icon: 'star',
    slots: ['list.top'],
    render(root, ctx) {
      const count = alc.h('span', { class: 'sw-count' });
      root.replaceChildren(alc.h('div', { class: 'sw-heading' },
        alc.h('span', { class: 'sw-tag' }, t.tag),
        alc.h('h2', { class: 'sw-chrome', 'data-text': t.title }, t.title),
        count));
      const draw = () => {
        count.textContent = t.live(alc.sessions().filter((card) => !card.exit).length);
      };
      draw();
      ctx.on('sessions', draw);
    },
  });
});
