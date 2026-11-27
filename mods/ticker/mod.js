// Ticker: a tape of token usage from /api/usage/history.
alc.define('ticker', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { label: '用量行情', total: '總計', sessions: 'session', days: '活躍天數', output: '輸出', empty: '還沒有用量紀錄，今日休市。', error: '暫時讀不到用量紀錄。', loading: '用量紀錄讀取中…', live: '線上', title: '用量跑馬燈' }
    : { label: 'USAGE', total: 'TOTAL', sessions: 'SESSIONS', days: 'ACTIVE DAYS', output: 'OUTPUT', empty: 'No usage on record yet - the market is closed.', error: 'The usage history could not be read just now.', loading: 'Usage history on its way…', live: 'LIVE', title: 'Usage ticker' };
  const fmt = (n) => {
    const v = Number(n) || 0;
    if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
    if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
    return String(Math.round(v));
  };
  const dayTotal = (day) => (day.uncached || 0) + (day.cacheRead || 0) + (day.cacheWrite || 0) + (day.output || 0);
  const dayName = (iso) => {
    const date = new Date(`${iso}T12:00:00`);
    return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString(zh ? 'zh-TW' : 'en-US', { month: 'short', day: 'numeric' }).toUpperCase();
  };

  /* Tape items: {sym, value, move} where move is a % or null. */
  function items(history) {
    const out = [];
    const daily = (history && history.daily) || [];
    for (let i = daily.length - 1; i >= 0 && out.length < 10; i -= 1) {
      const today = dayTotal(daily[i]);
      const before = i > 0 ? dayTotal(daily[i - 1]) : 0;
      out.push({ sym: dayName(daily[i].date), value: fmt(today), move: before ? ((today - before) / before) * 100 : null });
    }
    const totals = (history && history.totals) || null;
    if (totals && totals.tokens) {
      out.unshift({ sym: t.total, value: fmt(totals.tokens), move: null });
      if (totals.output) out.splice(1, 0, { sym: t.output, value: fmt(totals.output), move: null });
      if (totals.sessions) out.push({ sym: t.sessions, value: String(totals.sessions), move: null });
      if (totals.activeDays) out.push({ sym: t.days, value: String(totals.activeDays), move: null });
    }
    for (const model of ((history && history.models) || []).slice(0, 4)) {
      out.push({ sym: String(model.model || '').toUpperCase(), value: fmt(model.tokens), move: null });
    }
    return out;
  }

  /* From the session poll, so the tape has news before the history lands
   * (reading it can take a while on a big log). */
  function sessionItems() {
    const live = alc.sessions().filter((card) => !card.exit);
    const out = [{ sym: t.live, value: String(live.length), move: null }];
    const agents = new Map();
    for (const card of live) agents.set(card.agent, (agents.get(card.agent) || 0) + 1);
    for (const [agent, count] of agents) out.push({ sym: String(agent || '?').toUpperCase(), value: String(count), move: null });
    return out;
  }

  // One request per period, shared by every placement.
  const cache = new Map();
  function history(days) {
    const hit = cache.get(days);
    if (hit && Date.now() - hit.at < 600000) return hit.promise;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const promise = alc.api(`/api/usage/history?days=${days}&tz=${encodeURIComponent(tz)}`);
    cache.set(days, { at: Date.now(), promise });
    promise.catch(() => cache.delete(days));
    return promise;
  }
  // Nothing is fetched until a tape is placed: the history route is the
  // slow one, and most pages never show a tape.

  mod.addWidget({
    id: 'tape',
    title: t.title,
    description: zh ? '用量紀錄的跑馬燈：每日 token 與漲跌、總計、用量最多的模型。' : 'A ticker tape of daily tokens, totals and the busiest models.',
    icon: 'chart',
    defaultSlot: 'list.top',
    slots: ['list.top', 'list.bottom', 'view.top', 'view.bottom', 'bar'],
    options: [
      { key: 'days', type: 'number', label: zh ? '天數' : 'Days', default: 14, min: 3, max: 30 },
    ],
    render(root, ctx) {
      const days = Math.max(3, Math.min(30, Number(ctx.options.days) || 14));
      const track = alc.h('div', { class: 'tk-track' });
      const view = alc.h('div', { class: 'tk-view', tabindex: '0', role: 'marquee', 'aria-label': t.title }, track);
      root.replaceChildren(alc.h('div', { class: `tk${ctx.slot === 'bar' ? ' tk-bar' : ''}` },
        alc.h('span', { class: 'tk-label' }, t.label), view));

      const item = (entry) => alc.h('span', { class: 'tk-item' },
        alc.h('span', { class: 'tk-sym' }, entry.sym),
        alc.h('span', { class: 'tk-val' }, entry.value),
        entry.move === null ? null : alc.h('span', { class: `tk-move ${entry.move >= 0 ? 'up' : 'down'}` },
          `${entry.move >= 0 ? '▲' : '▼'}${Math.abs(entry.move).toFixed(0)}%`));
      let state = 'loading';
      let tape = [];
      let drawn = '';
      function fill() {
        const list = [...tape, ...sessionItems()];
        const tail = state === 'loading' ? t.loading : state === 'error' ? t.error : !tape.length ? t.empty : null;
        // Redraw only when the news changed, so the tape does not jump back.
        const key = JSON.stringify([list, tail]);
        if (key === drawn) return;
        drawn = key;
        const run = (copy) => alc.h('span', { class: 'tk-run', 'aria-hidden': copy ? 'true' : null },
          ...list.map(item), tail ? alc.h('span', { class: 'tk-item tk-note' }, tail) : null);
        // Two copies side by side so the loop has no seam.
        track.replaceChildren(run(false), run(true));
        track.style.setProperty('--tk-time', `${Math.max(24, (list.length + (tail ? 3 : 0)) * 4)}s`);
        track.classList.add('run');
      }
      async function load() {
        try {
          const data = await history(days);
          tape = items(data);
          state = 'ready';
        } catch (error) {
          state = 'error';
        }
        if (ctx.active()) fill();
      }
      fill();
      load();
      ctx.on('sessions', () => fill());
      ctx.every(600000, load);
    },
  });
});
