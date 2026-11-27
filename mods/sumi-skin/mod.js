// Sumi skin: a quiet heading over the session list - the word, today's date
// written out, and a small vermilion seal. The look itself is mod.css, scoped
// to body[data-layout="sumi"].
alc.define('sumi-skin', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* 27 -> 二十七, 10 -> 十, 3 -> 三: the way a date is brushed. */
  function han(n) {
    if (n < 10) return DIGITS[n];
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return `${tens > 1 ? DIGITS[tens] : ''}十${ones ? DIGITS[ones] : ''}`;
  }

  function dateLine(now) {
    return zh
      ? `${han(now.getMonth() + 1)}月${han(now.getDate())}日`
      : `${now.getDate()} ${MONTHS[now.getMonth()]}`;
  }

  mod.addWidget({
    id: 'heading',
    title: zh ? '標題' : 'Heading',
    description: zh ? 'Session 清單上方的標題、日期與印章。' : 'A heading with the date and a seal over the session list.',
    icon: 'note',
    slots: ['list.top'],
    render(root, ctx) {
      const date = alc.h('span', { class: 'sumi-date' });
      const count = alc.h('span', { class: 'sumi-count' });
      root.append(alc.h('div', { class: 'sumi-heading' },
        alc.h('span', { class: 'sumi-seal', 'aria-hidden': 'true' }, '墨'),
        alc.h('div', { class: 'sumi-heading-text' },
          alc.h('span', { class: 'sumi-word' }, zh ? '工作' : 'Sessions'),
          alc.h('span', { class: 'sumi-sub' }, date, count))));
      const update = () => {
        date.textContent = dateLine(new Date());
        const live = alc.sessions().filter((card) => !card.exit).length;
        count.textContent = zh ? ` · ${live} 個進行中` : ` · ${live} running`;
      };
      update();
      ctx.on('sessions', update);
      ctx.every(60000, update);
    },
  });
});
