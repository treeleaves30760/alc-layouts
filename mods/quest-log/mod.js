// Quest log: to-dos as quests. Accept one, complete it for XP, level up.
// State is { quests: [{ id, text, done, at }], xp } in mod.save, so it follows
// the operator to every page; a viewer link reads it but cannot change it.
alc.define('quest-log', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? {
      title: '任務日誌', full: (n) => `最多 ${n} 個進行中的任務，先完成或放棄一個吧。`, badge: '任務', open: '打開任務日誌', placeholder: '新任務…', accept: '接受', complete: '完成', abandon: '放棄',
      active: '進行中', cleared: '已完成', none: '目前沒有任務。寫下一個吧！', lv: 'LV', xp: 'XP', next: (n) => `距離升級還有 ${n} XP`,
      gained: (n) => `+${n} XP`, levelUp: (n) => `升級了！現在 LV ${n}`, viewer: '唯讀連結：可以看，不能改。', saveFailed: '任務沒有存到。',
      quest: (text) => `任務：${text}`, completeQuest: (text) => `完成任務：${text}`, abandonQuest: (text) => `放棄任務：${text}`,
    }
    : {
      title: 'Quest log', full: (n) => `${n} active quests is the most; complete or abandon one first.`, badge: 'Quests', open: 'Open quest log', placeholder: 'A new quest…', accept: 'Accept', complete: 'Complete', abandon: 'Abandon',
      active: 'Active', cleared: 'Cleared', none: 'No quests yet. Write one down!', lv: 'LV', xp: 'XP', next: (n) => `${n} XP to next level`,
      gained: (n) => `+${n} XP`, levelUp: (n) => `Level up! Now LV ${n}`, viewer: 'Read-only link: you can look, not change.', saveFailed: 'The quest log was not saved.',
      quest: (text) => `Quest: ${text}`, completeQuest: (text) => `Complete quest: ${text}`, abandonQuest: (text) => `Abandon quest: ${text}`,
    };
  const XP_PER_QUEST = 10;
  const XP_PER_LEVEL = 50;
  const KEEP_CLEARED = 10;
  // Hard caps, applied on every load and save: the log lives in settings.json,
  // and a file past its size limit would stop every settings save on the page.
  const MAX_ACTIVE = 50;
  const MAX_CLEARED = 50;
  const MAX_TEXT = 120;

  const clip = (text) => {
    const chars = Array.from(text.trim());
    return chars.length > MAX_TEXT ? chars.slice(0, MAX_TEXT).join('') : chars.join('');
  };

  function clean(raw) {
    const all = Array.isArray(raw && raw.quests) ? raw.quests.filter((q) => q && typeof q.text === 'string' && q.text.trim() && q.id) : [];
    const tidy = all.map((q) => ({
      id: String(q.id).slice(0, 40),
      text: clip(q.text),
      done: q.done === true,
      at: Number.isFinite(q.at) ? q.at : 0,
    }));
    // The oldest active quests and the newest cleared ones are kept.
    const keepActive = new Set(tidy.filter((q) => !q.done).slice(0, MAX_ACTIVE));
    const keepCleared = new Set(tidy.filter((q) => q.done).slice(-MAX_CLEARED));
    const quests = tidy.filter((q) => keepActive.has(q) || keepCleared.has(q));
    const xp = Number.isFinite(raw && raw.xp) ? Math.min(1e9, Math.max(0, Math.floor(raw.xp))) : 0;
    return { quests, xp };
  }

  let state = clean(mod.state);
  const listeners = new Set();
  const changed = () => listeners.forEach((fn) => fn());

  async function commit(next) {
    state = clean(next);
    changed();
    try {
      await mod.save(state);
    } catch (error) {
      alc.toast(t.saveFailed, 'error');
    }
  }

  // Another page (or this one after a reload) may have saved a newer log.
  alc.on('settings', (settings) => {
    const saved = settings && settings.modSettings && settings.modSettings['quest-log'];
    if (saved && JSON.stringify(clean(saved)) !== JSON.stringify(state)) {
      state = clean(saved);
      changed();
    }
  });

  const levelOf = (xp) => 1 + Math.floor(xp / XP_PER_LEVEL);
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* A small original scroll, on a 16px grid, in pixel steps. */
  function scroll() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'ql-scroll');
    svg.setAttribute('shape-rendering', 'crispEdges');
    const rect = (x, y, w, h, fill) => {
      const node = document.createElementNS(NS, 'rect');
      for (const [key, value] of Object.entries({ x, y, width: w, height: h, fill })) node.setAttribute(key, String(value));
      svg.append(node);
    };
    rect(3, 2, 10, 12, '#16113a');
    rect(4, 3, 8, 10, '#fff4d6');
    rect(2, 2, 2, 3, '#c98a2b');
    rect(12, 11, 2, 3, '#c98a2b');
    rect(5, 5, 6, 1, '#16113a');
    rect(5, 7, 6, 1, '#16113a');
    rect(5, 9, 4, 1, '#16113a');
    return svg;
  }

  function draw(root, ctx) {
    const canEdit = alc.canType;
    const wrap = alc.h('div', { class: 'ql' });
    root.append(wrap);
    let burst = null;

    function render() {
      const lv = levelOf(state.xp);
      const into = state.xp % XP_PER_LEVEL;
      const active = state.quests.filter((q) => !q.done);
      const cleared = state.quests.filter((q) => q.done).slice(-KEEP_CLEARED).reverse();
      const input = alc.h('input', { class: 'ql-input', type: 'text', maxlength: MAX_TEXT, placeholder: t.placeholder, 'aria-label': t.placeholder, disabled: !canEdit });
      const add = () => {
        const text = clip(input.value);
        if (!text || !canEdit) return;
        if (active.length >= MAX_ACTIVE) {
          alc.toast(t.full(MAX_ACTIVE), 'error');
          return;
        }
        commit({ ...state, quests: [...state.quests, { id: `q${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`, text, done: false, at: Date.now() }] })
          .then(() => {
            const next = wrap.querySelector('.ql-input');
            if (next) next.focus();
          });
      };
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          add();
        }
      });
      const complete = (quest) => {
        const before = levelOf(state.xp);
        const xp = state.xp + XP_PER_QUEST;
        const up = levelOf(xp) > before ? levelOf(xp) : 0;
        burst = { id: quest.id, up };
        const rest = state.quests.map((q) => (q.id === quest.id ? { ...q, done: true, at: Date.now() } : q));
        // Only the last few cleared quests are kept.
        const done = rest.filter((q) => q.done);
        const drop = new Set(done.slice(0, Math.max(0, done.length - KEEP_CLEARED)).map((q) => q.id));
        commit({ quests: rest.filter((q) => !drop.has(q.id)), xp });
        if (up) alc.toast(t.levelUp(up));
      };
      const abandon = (quest) => commit({ ...state, quests: state.quests.filter((q) => q.id !== quest.id) });

      const gain = burst ? alc.h('div', { class: `ql-gain${reduced() ? ' still' : ''}`, role: 'status' }, burst.up ? `${t.gained(XP_PER_QUEST)} · ${t.levelUp(burst.up)}` : t.gained(XP_PER_QUEST)) : null;
      burst = null;

      wrap.replaceChildren(...[
        alc.h('div', { class: 'ql-hero' },
          scroll(),
          alc.h('span', { class: 'ql-lv' }, `${t.lv} ${lv}`),
          alc.h('span', { class: 'ql-meter', role: 'img', 'aria-label': t.next(XP_PER_LEVEL - into) },
            alc.h('span', { style: { width: `${Math.round((into / XP_PER_LEVEL) * 100)}%` } })),
          alc.h('span', { class: 'ql-xp' }, `${state.xp} ${t.xp}`)),
        gain,
        canEdit
          ? alc.h('div', { class: 'ql-add' }, input, alc.h('button', { type: 'button', class: 'btn small accent ql-accept', onclick: add }, t.accept))
          : alc.h('p', { class: 'ql-note' }, t.viewer),
        alc.h('div', { class: 'ql-head' }, `${t.active} · ${active.length}`),
        active.length
          ? alc.h('ul', { class: 'ql-list' }, ...active.map((quest) => alc.h('li', { class: 'ql-quest', 'data-id': quest.id },
            alc.h('span', { class: 'ql-bullet', 'aria-hidden': 'true' }),
            alc.h('span', { class: 'ql-text', title: quest.text }, quest.text),
            alc.h('button', { type: 'button', class: 'btn small ql-done', disabled: !canEdit, 'aria-label': t.completeQuest(quest.text), onclick: () => complete(quest) }, t.complete),
            alc.h('button', { type: 'button', class: 'btn small ql-drop', disabled: !canEdit, 'aria-label': t.abandonQuest(quest.text), title: t.abandon, onclick: () => abandon(quest) }, '×'))))
          : alc.h('p', { class: 'ql-empty' }, t.none),
        cleared.length ? alc.h('div', { class: 'ql-head' }, `${t.cleared} · ${cleared.length}`) : null,
        cleared.length
          ? alc.h('ul', { class: 'ql-list cleared' }, ...cleared.map((quest) => alc.h('li', { class: 'ql-quest done', 'data-id': quest.id },
            alc.h('span', { class: 'ql-bullet', 'aria-hidden': 'true' }),
            alc.h('span', { class: 'ql-text', title: quest.text }, quest.text),
            alc.h('span', { class: 'ql-reward' }, t.gained(XP_PER_QUEST)))))
          : null,
      ].filter(Boolean));
    }

    render();
    listeners.add(render);
    ctx.onCleanup(() => listeners.delete(render));
  }

  const win = mod.addWindow({
    id: 'log',
    title: t.title,
    icon: 'star',
    width: 360,
    height: 420,
    render: draw,
  });

  mod.addCommand({ id: 'open', title: t.open, run: () => win.open() });

  mod.addWidget({
    id: 'badge',
    title: t.title,
    description: zh ? '標題列上的任務數，點一下打開任務日誌。' : 'Open quests in the header; opens the quest log.',
    icon: 'star',
    slots: ['bar', 'view.top', 'view.bottom', 'list.top', 'list.bottom'],
    render(root, ctx) {
      const count = alc.h('span', { class: 'ql-count' });
      const lv = alc.h('span', { class: 'ql-badge-lv' });
      const button = alc.h('button', { type: 'button', class: 'ql-badge', onclick: () => win.open() }, scroll(), alc.h('span', { class: 'ql-badge-label' }, t.badge), count, lv);
      root.append(button);
      const update = () => {
        const open = state.quests.filter((q) => !q.done).length;
        count.textContent = String(open);
        lv.textContent = `${t.lv} ${levelOf(state.xp)}`;
        button.setAttribute('aria-label', `${t.open} (${open})`);
      };
      update();
      listeners.add(update);
      ctx.onCleanup(() => listeners.delete(update));
    },
  });
});
