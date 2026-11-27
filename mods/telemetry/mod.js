// Telemetry: a strip of readouts above the terminal - the token rate across
// today's hours, the fullest quota window as an arc, and who is watching.
// Every readout says "no signal" rather than inventing a number when the hub
// has nothing to report.
alc.define('telemetry', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { title: '遙測', desc: '終端機上方的遙測列：每分鐘 token、配額弧線、觀看人數。', rate: 'Token／分', quota: '配額', viewers: '觀看', crew: '運作中', scanning: '掃描中…', nosignal: '無訊號', noquota: '沒有配額資料', peak: '尖峰', now: '現在', live: (n) => `${n} 個 session` }
    : { title: 'Telemetry', desc: 'A strip over the terminal: tokens per minute, a quota arc, viewers.', rate: 'Tokens/min', quota: 'Quota', viewers: 'Viewers', crew: 'Live', scanning: 'Scanning…', nosignal: 'No signal', noquota: 'No quota data', peak: 'peak', now: 'now', live: (n) => `${n} session${n === 1 ? '' : 's'}` };

  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, ...kids) => {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs || {})) node.setAttribute(key, String(value));
    node.append(...kids);
    return node;
  };

  // History is slow to compute on the hub; one answer serves every redraw
  // for five minutes.
  let history = { at: 0, data: null, pending: null };
  function loadHistory() {
    if (history.data && Date.now() - history.at < 300000) return Promise.resolve(history.data);
    if (history.pending) return history.pending;
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    history.pending = alc.api(`/api/usage/history?days=1&tz=${encodeURIComponent(zone)}`)
      .then((data) => {
        history = { at: Date.now(), data, pending: null };
        return data;
      })
      .catch(() => {
        history.pending = null;
        return null;
      });
    return history.pending;
  }

  function compact(n) {
    if (!Number.isFinite(n)) return '—';
    if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k`;
    return String(Math.round(n));
  }

  function worstQuota(report) {
    let worst = null;
    for (const account of (report && report.accounts) || []) {
      for (const win of account.windows || []) {
        if (typeof win.used_percent !== 'number') continue;
        // The profile and window only: an account's label can be an address.
        const label = `${account.profile} · ${win.name}`;
        if (!worst || win.used_percent > worst.used) worst = { used: Math.max(0, Math.min(100, win.used_percent)), label };
      }
    }
    return worst;
  }

  mod.addWidget({
    id: 'strip',
    title: t.title,
    description: t.desc,
    icon: 'chart',
    defaultSlot: 'view.top',
    slots: ['view.top', 'view.bottom', 'list.top', 'list.bottom'],
    render(root, ctx) {
      const cell = (cls, label) => {
        const value = alc.h('span', { class: 'tlm-value' }, '—');
        const note = alc.h('span', { class: 'tlm-note' }, '');
        const art = alc.h('span', { class: 'tlm-art', 'aria-hidden': 'true' });
        const node = alc.h('div', { class: `tlm-cell ${cls}` }, art, alc.h('span', { class: 'tlm-text' }, alc.h('span', { class: 'tlm-label' }, label), value, note));
        return { node, value, note, art };
      };
      const rate = cell('tlm-rate', t.rate);
      const quota = cell('tlm-quota', t.quota);
      const crowd = cell('tlm-crowd', t.viewers);
      root.append(alc.h('div', { class: 'tlm' }, rate.node, quota.node, crowd.node));

      function drawRate(data) {
        const hours = data && Array.isArray(data.hours) ? data.hours.map((n) => Number(n) || 0) : null;
        if (!hours || !hours.some((n) => n > 0)) {
          rate.value.textContent = '—';
          rate.note.textContent = data === undefined ? t.scanning : t.nosignal;
          rate.node.classList.toggle('idle', true);
          rate.art.replaceChildren(svg('svg', { viewBox: '0 0 96 28', class: 'tlm-spark' }, svg('path', { d: 'M0 22H96', class: 'tlm-flat' })));
          return;
        }
        rate.node.classList.toggle('idle', false);
        const perMin = hours.map((n) => n / 60);
        const max = Math.max(...perMin);
        const hour = new Date().getHours();
        const w = 96;
        const h = 28;
        const pts = perMin.map((v, i) => [(i / 23) * w, h - 3 - (v / max) * (h - 6)]);
        const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
        const [nx, ny] = pts[hour];
        rate.art.replaceChildren(svg('svg', { viewBox: `0 0 ${w} ${h}`, class: 'tlm-spark' },
          svg('path', { d: `${d}L${w} ${h}L0 ${h}Z`, class: 'tlm-fill' }),
          svg('path', { d, class: 'tlm-line' }),
          svg('circle', { cx: nx, cy: ny, r: 2.6, class: 'tlm-now' })));
        rate.value.textContent = compact(perMin[hour]);
        rate.note.textContent = `${t.peak} ${compact(max)}`;
      }

      function drawQuota(report) {
        const worst = worstQuota(report);
        const r = 12;
        const arc = (f) => {
          const a = Math.PI * (1 - f);
          return `M${16 - r} 16A${r} ${r} 0 0 1 ${(16 + r * Math.cos(a)).toFixed(2)} ${(16 - r * Math.sin(a)).toFixed(2)}`;
        };
        const parts = [svg('path', { d: arc(1), class: 'tlm-track' })];
        if (worst && worst.used > 0) parts.push(svg('path', { d: arc(worst.used / 100), class: `tlm-arc${worst.used >= 80 ? ' hot' : ''}` }));
        quota.art.replaceChildren(svg('svg', { viewBox: '0 0 32 19', class: 'tlm-gauge' }, ...parts));
        quota.node.classList.toggle('idle', !worst);
        quota.node.classList.toggle('hot', !!worst && worst.used >= 80);
        quota.value.textContent = worst ? `${Math.round(worst.used)}%` : '—';
        quota.note.textContent = worst ? worst.label : report === undefined ? t.scanning : t.noquota;
      }

      function drawCrowd() {
        const card = ctx.session();
        const live = alc.sessions().filter((entry) => entry.state !== 'exited' && !entry.exit).length;
        const viewers = card && Number.isFinite(card.viewers) ? card.viewers : null;
        crowd.value.textContent = viewers === null ? '—' : String(viewers);
        crowd.note.textContent = t.live(live);
        const dots = Math.min(6, viewers || 0);
        crowd.art.replaceChildren(svg('svg', { viewBox: '0 0 32 19', class: 'tlm-eyes' },
          ...Array.from({ length: 6 }, (_, i) => svg('rect', { x: 2 + (i % 3) * 10, y: i < 3 ? 3 : 11, width: 7, height: 5, class: i < dots ? 'on' : 'off' }))));
      }

      drawRate(undefined);
      drawQuota(undefined);
      drawCrowd();
      const refresh = () => {
        alc.api('/api/usage').catch(() => null).then((report) => {
          if (ctx.active()) drawQuota(report);
        });
        loadHistory().then((data) => {
          if (ctx.active()) drawRate(data);
        });
      };
      refresh();
      ctx.every(60000, refresh);
      ctx.on('sessions', drawCrowd);
    },
  });
});
