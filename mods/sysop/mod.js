// Sysop: a system monitor drawn with block characters. A job table of the
// sessions, quota bars from /api/usage, a load trace of how many sessions
// run, and the uptime of the oldest one.
alc.define('sysop', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? {
      title: '系統監控', up: '運作', jobs: '工作', job: '#', name: '名稱', agent: '代理', st: '狀態', age: '時間',
      run: '執行', end: '結束', quota: '額度', noQuota: '沒有額度資料', load: '負載', none: '沒有 session',
      phosphor: '螢光色', green: '綠', amber: '琥珀', white: '白', desc: '用方塊字畫的系統監控：session 工作表、額度條、負載與運作時間。',
      open: (name) => `打開 ${name}`,
    }
    : {
      title: 'SYSOP MONITOR', up: 'UP', jobs: 'JOBS', job: '#', name: 'NAME', agent: 'AGENT', st: 'ST', age: 'AGE',
      run: 'RUN', end: 'END', quota: 'QUOTA', noQuota: 'NO QUOTA DATA', load: 'LOAD', none: 'NO SESSIONS',
      phosphor: 'Phosphor', green: 'Green', amber: 'Amber', white: 'White', desc: 'A system monitor in block characters: a job table, quota bars, load and uptime.',
      open: (name) => `Open ${name}`,
    };
  const pad = (n) => String(n).padStart(2, '0');
  const clock = (seconds) => {
    const s = Math.max(0, Math.floor(seconds));
    const d = Math.floor(s / 86400);
    const hms = `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
    return d ? `${d}D ${hms}` : hms;
  };
  const short = (seconds) => {
    const s = Math.max(0, Math.floor(seconds));
    if (s < 60) return `${s}S`;
    if (s < 3600) return `${Math.floor(s / 60)}M`;
    if (s < 86400) return `${Math.floor(s / 3600)}H`;
    return `${Math.floor(s / 86400)}D`;
  };
  const LEVELS = '▁▂▃▄▅▆▇█';
  function blocks(percent, width) {
    const p = Math.max(0, Math.min(100, Number(percent) || 0));
    const on = Math.round((p / 100) * width);
    return alc.h('span', { class: 'sy-blocks', 'aria-hidden': 'true' },
      '█'.repeat(on), alc.h('span', { class: 'sy-off' }, '░'.repeat(width - on)));
  }

  // The load trace outlives any one drawing of the widget, and is sampled
  // once per poll here rather than by each placement, so two monitors on
  // the page do not advance it twice as fast.
  const trace = [];
  const traceViews = new Set();
  const sampleLoad = () => {
    trace.push(alc.sessions().filter((card) => !card.exit).length);
    while (trace.length > 24) trace.shift();
    traceViews.forEach((fn) => fn());
  };
  const offLoad = alc.on('sessions', sampleLoad);
  mod.onCleanup(() => offLoad());
  let quota = null;
  let quotaAt = 0;

  mod.addWidget({
    id: 'monitor',
    title: zh ? '系統監控' : 'Sysop monitor',
    description: t.desc,
    icon: 'chart',
    defaultSlot: 'list.bottom',
    slots: ['list.top', 'list.bottom', 'view.top', 'view.bottom', 'view.left', 'view.right', 'float'],
    size: { width: 380, height: 360 },
    options: [
      {
        key: 'phosphor', type: 'select', label: t.phosphor, default: 'green',
        choices: [{ value: 'green', label: t.green }, { value: 'amber', label: t.amber }, { value: 'white', label: t.white }],
      },
    ],
    render(root, ctx) {
      const tone = ['amber', 'white'].includes(ctx.options.phosphor) ? ` sy-${ctx.options.phosphor}` : '';
      const upText = alc.h('span', {});
      const table = alc.h('div', { class: 'sy-table', role: 'table' });
      const bars = alc.h('div', { class: 'sy-bars' });
      const load = alc.h('div', { class: 'sy-trace', 'aria-hidden': 'true' });
      root.replaceChildren(alc.h('div', { class: 'sy-wrap' }, alc.h('div', { class: `sy${tone}` },
        alc.h('div', { class: 'sy-title' }, alc.h('span', {}, `▒ ${t.title}`), upText),
        alc.h('div', { class: 'sy-cols' },
          alc.h('div', {},
            alc.h('div', { class: 'sy-sec' }, `── ${t.jobs} ──`),
            table),
          alc.h('div', {},
            alc.h('div', { class: 'sy-sec' }, `── ${t.quota} ──`),
            bars,
            alc.h('div', { class: 'sy-sec' }, `── ${t.load} ──`),
            load)))));

      const running = () => alc.sessions().filter((card) => !card.exit);
      function drawUptime() {
        const live = running();
        const oldest = live.reduce((min, card) => Math.min(min, card.started_at || Infinity), Infinity);
        upText.textContent = `${t.up} ${Number.isFinite(oldest) ? clock(Date.now() / 1000 - oldest) : '--:--:--'}`;
      }
      function drawJobs() {
        const cards = alc.sessions();
        const current = alc.current();
        const now = Date.now() / 1000;
        const cell = (text) => alc.h('span', { role: 'cell' }, text);
        const head = alc.h('div', { class: 'sy-row sy-head', role: 'row' },
          ...[t.job, t.name, t.agent, t.st, t.age].map((text) => alc.h('span', { role: 'columnheader' }, text)));
        const rows = cards.map((card, index) => alc.h('button', {
          type: 'button',
          role: 'row',
          class: `sy-job${current && current.id === card.id ? ' cur' : ''}${card.exit ? ' off' : ''}`,
          title: t.open(card.name),
          'aria-label': t.open(card.name),
          onclick: () => alc.open(`session:${card.id}`),
        },
        cell(pad(index + 1)),
        cell(String(card.name || card.id).toUpperCase()),
        cell(String(card.agent || '').toUpperCase().slice(0, 8)),
        cell(card.exit ? t.end : t.run),
        cell(short(now - (card.started_at || now)))));
        table.replaceChildren(head, ...(rows.length ? rows : [alc.h('span', { class: 'sy-note sy-span' }, t.none)]));
      }
      function drawQuota() {
        const accounts = (quota && quota.accounts) || [];
        // The profile and the window only: an account's label can be an
        // e-mail address, which has no place on a shared screen.
        const lines = [];
        for (const account of accounts) {
          for (const win of account.windows || []) {
            if (typeof win.used_percent !== 'number') continue;
            lines.push(alc.h('div', { class: `sy-bar${win.used_percent >= 80 ? ' warn' : ''}` },
              alc.h('span', {}, `${account.profile}/${win.name || ''}${win.scope ? `:${win.scope}` : ''}`.toUpperCase()),
              blocks(win.used_percent, 12),
              alc.h('span', {}, `${String(Math.round(win.used_percent)).padStart(3, ' ')}%`)));
          }
        }
        bars.replaceChildren(...(lines.length ? lines : [alc.h('div', { class: 'sy-note' }, quota ? t.noQuota : '…')]));
      }
      function drawLoad() {
        const max = Math.max(1, ...trace);
        const text = trace.map((n) => LEVELS[Math.min(7, Math.round((n / max) * 7))]).join('');
        const live = trace.length ? trace[trace.length - 1] : 0;
        load.replaceChildren(alc.h('span', { class: 'sy-off' }, '·'.repeat(Math.max(0, 24 - text.length))), text, ` ${live}`);
      }
      async function fetchQuota() {
        if (quota && Date.now() - quotaAt < 60000) return drawQuota();
        try {
          quota = await alc.api('/api/usage');
        } catch (error) {
          quota = { accounts: [] };
        }
        quotaAt = Date.now();
        if (ctx.active()) drawQuota();
      }

      drawUptime();
      drawJobs();
      drawQuota();
      if (!trace.length) sampleLoad();
      drawLoad();
      traceViews.add(drawLoad);
      ctx.onCleanup(() => traceViews.delete(drawLoad));
      fetchQuota();
      ctx.on('sessions', drawJobs);
      ctx.on('attach', drawJobs);
      ctx.on('detach', drawJobs);
      ctx.every(1000, drawUptime);
      ctx.every(60000, fetchQuota);
    },
  });
});
