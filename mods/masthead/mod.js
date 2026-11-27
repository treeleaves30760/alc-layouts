// Masthead: a newspaper nameplate with a headline written from the sessions.
alc.define('masthead', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const EPOCH = Date.UTC(2024, 0, 1);
  const ROMAN = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  const roman = (n) => {
    let out = '';
    let left = n;
    for (const [value, mark] of ROMAN) while (left >= value) { out += mark; left -= value; }
    return out;
  };
  const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  const word = (n) => (n <= 10 ? WORDS[n] : String(n));
  const span = (seconds) => {
    const m = Math.max(1, Math.round(seconds / 60));
    if (m < 60) return zh ? `${m} 分鐘` : `${m} Minutes`;
    const h = Math.floor(m / 60);
    if (zh) return `${h} 小時`;
    return h === 1 ? 'an Hour' : `${h} Hours`;
  };

  /* The headline and its deck, from the session cards. */
  function story(cards) {
    const now = Date.now() / 1000;
    const live = cards.filter((card) => !card.exit);
    const gone = cards.filter((card) => card.exit);
    const oldest = live.slice().sort((a, b) => a.started_at - b.started_at)[0];
    const newest = live.slice().sort((a, b) => b.started_at - a.started_at)[0];
    const viewers = live.reduce((sum, card) => sum + (card.viewers || 0), 0);
    if (!live.length) {
      return zh
        ? { head: '今日無事：線上沒有 session', deck: gone.length ? `${gone[0].name} 已經收工。` : '用 alc 開一個 session，就有新聞了。' }
        : { head: 'Quiet Day on the Wire as No Sessions Run', deck: gone.length ? `${gone[0].name} has signed off for the day.` : 'Start a session with alc and there will be news.' };
    }
    const agents = new Set(live.map((card) => card.agent)).size;
    if (zh) {
      const head = `${live.length} 個 session 上工中${gone.length ? `，${gone[0].name} 收工` : oldest ? `，${oldest.name} 已連跑 ${span(now - oldest.started_at)}` : ''}`;
      const deck = `${agents} 種代理同時在線；最新加入的是 ${newest.name}（${[newest.agent, newest.model].filter(Boolean).join(' · ')}）${viewers ? `，${viewers} 人在看` : ''}。`;
      return { head, deck };
    }
    const n = live.length;
    const head = `${word(n)} ${n === 1 ? 'Session' : 'Sessions'} at Work${gone.length ? `; ${gone[0].name} Signs Off` : oldest ? `; ${oldest.name} Leads After ${span(now - oldest.started_at)}` : ''}`;
    const deck = `${word(agents)} ${agents === 1 ? 'agent' : 'agents'} on the wire. Latest to join: ${newest.name}, on ${[newest.agent, newest.model].filter(Boolean).join(' · ')}${viewers ? `; ${viewers} ${viewers === 1 ? 'reader' : 'readers'} following` : ''}.`;
    return { head, deck };
  }

  mod.addWidget({
    id: 'masthead',
    title: zh ? '報頭' : 'Masthead',
    description: zh ? '報紙報頭：報名、日期、期數，和依 session 狀態寫的頭條。' : 'A newspaper nameplate with a headline written from your sessions.',
    icon: 'note',
    defaultSlot: 'list.top',
    slots: ['list.top', 'view.top', 'float'],
    size: { width: 520, height: 260 },
    options: [
      { key: 'paper', type: 'text', label: zh ? '報名' : 'Paper name', default: '' },
    ],
    render(root, ctx) {
      const paper = String(ctx.options.paper || '').trim() || (zh ? '終端日報' : 'The Terminal Gazette');
      const dateLine = alc.h('span', { class: 'mh-date' });
      const issue = alc.h('span', { class: 'mh-issue' });
      const weather = alc.h('span', { class: 'mh-weather' });
      const head = alc.h('h2', { class: 'mh-head' });
      const deck = alc.h('p', { class: 'mh-deck' });
      root.replaceChildren(alc.h('header', { class: 'mh' },
        alc.h('div', { class: 'mh-ears' },
          alc.h('span', { class: 'mh-ear' }, zh ? '隨印隨看' : 'Printed While You Wait'),
          alc.h('span', { class: 'mh-ear mh-ear-r' }, zh ? '本地版' : 'Local Edition')),
        alc.h('h1', { class: 'mh-name' }, paper),
        alc.h('div', { class: 'mh-line' }, issue, dateLine, weather),
        head,
        deck));

      function draw() {
        const now = new Date();
        const days = Math.floor((now.getTime() - EPOCH) / 86400000);
        const vol = now.getFullYear() - 2023;
        dateLine.textContent = now.toLocaleDateString(zh ? 'zh-TW' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        issue.textContent = zh ? `第 ${vol} 卷 · 第 ${days} 期` : `Vol. ${roman(vol)} · No. ${days}`;
        const cards = alc.sessions();
        const live = cards.filter((card) => !card.exit).length;
        weather.textContent = zh ? `線上 ${live} · 免費` : `${live} live · Free`;
        const { head: h, deck: d } = story(cards);
        head.textContent = h;
        deck.textContent = d;
      }
      draw();
      ctx.on('sessions', draw);
      ctx.every(60000, draw);
    },
  });
});
