// Tide: quota as a water level. The fuller the tank, the more is left; the
// fullest-used window sets the main tank, the others are small gauges below.
// With no quota data the tank is shown at rest and says so.
alc.define('tide', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { title: '潮位', desc: '用水位顯示配額還剩多少。', left: '剩餘', none: '沒有配額資料', loading: '讀取中…', low: '快見底了', resets: '重置', ebb: '退潮中' }
    : { title: 'Tide', desc: 'Quota left, shown as a water level.', left: 'left', none: 'No quota data', loading: 'Reading…', low: 'Running low', resets: 'resets', ebb: 'low tide' };

  function windows(report) {
    const out = [];
    for (const account of (report && report.accounts) || []) {
      for (const win of account.windows || []) {
        if (typeof win.used_percent !== 'number') continue;
        // Profile and window name only: an account's label can be an address.
        out.push({ label: `${account.profile} · ${win.name}`, left: Math.max(0, Math.min(100, 100 - win.used_percent)), resets: win.resets_at });
      }
    }
    return out.sort((a, b) => a.left - b.left);
  }

  function until(epoch) {
    const s = Math.max(0, epoch - Date.now() / 1000);
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
  }

  const NS = 'http://www.w3.org/2000/svg';
  function wave(cls) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 20');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', cls);
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M0 10 Q25 0 50 10 T100 10 T150 10 T200 10 V20 H0Z');
    svg.append(path);
    return svg;
  }

  mod.addWidget({
    id: 'level',
    title: t.title,
    description: t.desc,
    icon: 'M2 10c2-1.5 4-1.5 6 0s4 1.5 6 0M2 13c2-1.5 4-1.5 6 0s4 1.5 6 0M8 2.5v5',
    defaultSlot: 'list.bottom',
    slots: ['list.top', 'list.bottom', 'view.left', 'view.right', 'float'],
    size: { width: 260, height: 260 },
    render(root, ctx) {
      const water = alc.h('div', { class: 'tide-water' }, wave('tide-wave back'), wave('tide-wave front'));
      const pct = alc.h('strong', { class: 'tide-pct' }, '—');
      const label = alc.h('span', { class: 'tide-label' }, t.loading);
      const glass = alc.h('div', { class: 'tide-glass', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': t.title },
        water,
        alc.h('div', { class: 'tide-marks', 'aria-hidden': 'true' }, alc.h('i', {}), alc.h('i', {}), alc.h('i', {})),
        alc.h('div', { class: 'tide-read' }, pct, label));
      const others = alc.h('ul', { class: 'tide-others' });
      root.append(alc.h('div', { class: `tide tide-${ctx.slot.replace('.', '-')}` }, glass, others));

      const draw = (report) => {
        const list = windows(report);
        const main = list[0];
        glass.classList.toggle('empty', !main);
        glass.classList.toggle('low', !!main && main.left <= 20);
        if (!main) {
          water.style.height = '14%';
          pct.textContent = '—';
          label.textContent = report === undefined ? t.loading : t.none;
          glass.removeAttribute('aria-valuenow');
          others.replaceChildren();
          return;
        }
        water.style.height = `${Math.max(6, main.left)}%`;
        pct.textContent = `${Math.round(main.left)}%`;
        label.textContent = `${main.label} ${t.left}${main.resets ? ` · ${t.resets} ${until(main.resets)}` : ''}`;
        glass.setAttribute('aria-valuenow', String(Math.round(main.left)));
        glass.setAttribute('aria-valuetext', `${Math.round(main.left)}% ${t.left}, ${main.label}`);
        others.replaceChildren(...list.slice(1, 4).map((win) => alc.h('li', {},
          alc.h('span', { class: 'tide-mini', 'aria-hidden': 'true' }, alc.h('span', { style: { height: `${Math.max(6, win.left)}%` } })),
          alc.h('span', { class: 'tide-mini-label' }, win.label),
          alc.h('strong', {}, `${Math.round(win.left)}%`))));
      };
      draw(undefined);
      const refresh = async () => {
        let report = null;
        try {
          report = await alc.api('/api/usage');
        } catch {
          report = null;
        }
        if (ctx.active()) draw(report);
      };
      refresh();
      ctx.every(60000, refresh);
    },
  });
});
