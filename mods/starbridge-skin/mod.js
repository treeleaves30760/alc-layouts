// Starbridge skin: the bridge's condition readout in the header. The look
// itself is mod.css, scoped to body[data-layout="starbridge"].
alc.define('starbridge-skin', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { title: '艦橋狀態', desc: '標題列上的狀態燈：全部正常，或有幾個 session 已結束。', clear: '狀態正常', alert: (n) => `警示 · ${n} 個已結束`, live: (n) => `${n} 運作中` }
    : { title: 'Bridge status', desc: 'A condition light for the header: all clear, or how many sessions have exited.', clear: 'Condition clear', alert: (n) => `Alert · ${n} exited`, live: (n) => `${n} live` };

  mod.addWidget({
    id: 'status',
    title: t.title,
    description: t.desc,
    icon: 'bolt',
    slots: ['bar'],
    render(root, ctx) {
      const lamp = alc.h('span', { class: 'sbr-lamp', 'aria-hidden': 'true' });
      const word = alc.h('span', { class: 'sbr-word' });
      const live = alc.h('span', { class: 'sbr-live' });
      const box = alc.h('span', { class: 'sbr-status', role: 'status' }, lamp, word, live);
      root.append(box);
      const update = () => {
        const cards = alc.sessions();
        const out = cards.filter((card) => card.state === 'exited' || card.exit).length;
        box.classList.toggle('alert', out > 0);
        word.textContent = out ? t.alert(out) : t.clear;
        live.textContent = t.live(cards.length - out);
      };
      update();
      ctx.on('sessions', update);
    },
  });
});
