// Mainframe skin: the framed headings over the session list and the terminal,
// and the power-on self-test that runs once when the page loads. The look
// itself is mod.css, scoped to body[data-layout="mainframe"].
alc.define('mainframe-skin', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? {
      sessions: 'SESSION 清單', online: (n) => `${n} 個連線中`, none: '無', back: '回清單', backLabel: '回到 session 清單',
      post: ['ALC/OS 主控台  v{v}', '記憶體自我測試 ........ {mem}K 正常', '通道 0-3 ............. 上線', '終端控制器 ........... 正常', 'SESSION 掃描 ........... {n} 個', '系統就緒。'],
      skip: '按任意鍵略過',
      listTitle: '清單標題框', listDesc: 'Session 清單上方的框線標題。', viewTitle: '終端機標題框', viewDesc: '終端機上方的框線標題：session 名稱與代理。',
    }
    : {
      sessions: 'SESSIONS', online: (n) => `${n} ONLINE`, none: 'NONE', back: 'LIST', backLabel: 'Back to sessions',
      post: ['ALC/OS CONSOLE  V{v}', 'MEMORY SELF-TEST ....... {mem}K OK', 'CHANNELS 0-3 ........... ONLINE', 'TERMINAL CONTROLLER .... OK', 'SESSION SCAN ........... {n} FOUND', 'SYSTEM READY.'],
      skip: 'PRESS ANY KEY TO SKIP',
      listTitle: 'List frame title', listDesc: 'A framed heading over the session list.', viewTitle: 'Terminal frame title', viewDesc: 'A framed heading over the terminal: the session and its agent.',
    };

  /* A heading drawn into the top rule of a frame: ╡ LABEL ╞════ extra */
  function frameHead(label, extra, button) {
    return alc.h('div', { class: 'mf-head' },
      alc.h('span', { class: 'mf-cap', 'aria-hidden': 'true' }, '╡'),
      alc.h('span', { class: 'mf-label' }, label),
      alc.h('span', { class: 'mf-cap', 'aria-hidden': 'true' }, '╞'),
      alc.h('span', { class: 'mf-rule', 'aria-hidden': 'true' }),
      extra ? alc.h('span', { class: 'mf-extra' }, extra) : null,
      button || null);
  }

  mod.addWidget({
    id: 'list-title',
    title: t.listTitle,
    description: t.listDesc,
    icon: 'terminal',
    slots: ['list.top'],
    render(root, ctx) {
      const draw = () => {
        const live = alc.sessions().filter((card) => !card.exit).length;
        root.replaceChildren(frameHead(t.sessions, live ? t.online(live) : t.none));
      };
      draw();
      ctx.on('sessions', draw);
    },
  });

  mod.addWidget({
    id: 'view-title',
    title: t.viewTitle,
    description: t.viewDesc,
    icon: 'terminal',
    slots: ['view.top'],
    render(root, ctx) {
      const card = ctx.session();
      const name = card ? card.name : '—';
      const agent = card ? [card.agent, card.model].filter(Boolean).join('/') : '';
      const back = alc.h('button', { type: 'button', class: 'mf-back', title: t.backLabel, 'aria-label': t.backLabel, onclick: () => alc.open('sessions') }, `[${t.back}]`);
      root.replaceChildren(frameHead(name, agent, back));
    },
  });

  /* ---- power-on self-test: once per page load, skippable, never under
   * reduced motion, only while this layout is the one in use. ---- */
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shown = false;
  function selfTest() {
    if (shown || reduced || document.body.dataset.layout !== 'mainframe') return;
    shown = true;
    const mem = (navigator.deviceMemory || 8) * 1024 * 8;
    // Filled as each line prints, so the scan counts what the first poll found.
    const fill = (line) => line.replace('{v}', alc.version || '').replace('{mem}', String(mem))
      .replace('{n}', String(alc.sessions().filter((card) => !card.exit).length));
    const lines = t.post;
    const out = alc.h('pre', { class: 'mf-post-text' });
    const overlay = alc.h('div', { class: 'mf-post', 'aria-hidden': 'true' }, out, alc.h('p', { class: 'mf-post-skip' }, t.skip));
    document.body.append(overlay);
    let index = 0;
    let timer = 0;
    // The key that skips is swallowed: it must not reach a focused terminal.
    const onKey = (event) => {
      event.preventDefault();
      event.stopPropagation();
      finish();
    };
    const finish = () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey, true);
      overlay.removeEventListener('pointerdown', finish);
      overlay.classList.add('done');
      setTimeout(() => overlay.remove(), 160);
    };
    const step = () => {
      if (index < lines.length) {
        out.textContent += `${fill(lines[index])}\n`;
        index += 1;
        timer = setTimeout(step, 140);
      } else timer = setTimeout(finish, 260);
    };
    window.addEventListener('keydown', onKey, true);
    overlay.addEventListener('pointerdown', finish);
    step();
    mod.onCleanup(() => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey, true);
      overlay.remove();
    });
  }
  // The page sets data-layout as it starts; wait a moment for it.
  let tries = 0;
  const wait = () => {
    if (document.body.dataset.layout) selfTest();
    else if ((tries += 1) < 20) setTimeout(wait, 50);
  };
  wait();
});
