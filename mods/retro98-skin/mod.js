// Retro 98 skin: the taskbar's launcher and the title bars over the session
// list and the terminal. The look itself is mod.css, scoped to
// body[data-layout="retro98"]; these widgets are placed by the layout.
alc.define('retro98-skin', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? { launch: '啟動', sessions: 'Session', usage: '用量', studio: '工作室', settings: '設定', windows: '視窗', none: '沒有視窗', back: '回到 session 清單', list: 'Session 清單', menu: '啟動選單' }
    : { launch: 'Launch', sessions: 'Sessions', usage: 'Usage', studio: 'Studio', settings: 'Settings', windows: 'Windows', none: 'No windows', back: 'Back to sessions', list: 'Sessions', menu: 'Launch menu' };

  // A small original mark: a window with a prompt in it, on a 16px grid.
  const NS = 'http://www.w3.org/2000/svg';
  function mark(size) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'r98-mark');
    const parts = [
      ['rect', { x: 1, y: 2, width: 14, height: 12, fill: '#4c1830' }],
      ['rect', { x: 1, y: 2, width: 14, height: 3, fill: '#8e3d4c' }],
      ['rect', { x: 2, y: 6, width: 12, height: 7, fill: '#000000' }],
      ['path', { d: 'M4 8l2 1.5L4 11', stroke: '#00ff66', 'stroke-width': 1.2, fill: 'none' }],
      ['rect', { x: 7.5, y: 10.4, width: 3, height: 1, fill: '#c6c3bc' }],
      ['rect', { x: 12, y: 3, width: 2, height: 1, fill: '#ffffff' }],
    ];
    for (const [tag, attrs] of parts) {
      const node = document.createElementNS(NS, tag);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
      svg.append(node);
    }
    return svg;
  }

  /* The taskbar's launcher: the page's places, then every window. */
  mod.addWidget({
    id: 'launcher',
    title: t.launch,
    description: zh ? '工作列上的啟動選單。' : 'The taskbar\'s launch menu.',
    icon: 'grid',
    slots: ['bar'],
    render(root, ctx) {
      const button = alc.h('button', { type: 'button', class: 'r98-launch', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, mark(16), alc.h('span', {}, t.launch));
      const menu = alc.h('div', { class: 'r98-menu', role: 'menu', 'aria-label': t.menu, hidden: true });
      root.append(button, menu);

      const item = (label, run, extra) => alc.h('button', {
        type: 'button',
        role: 'menuitem',
        class: `r98-item${extra ? ` ${extra}` : ''}`,
        onclick: () => {
          close();
          run();
        },
      }, label);

      function fill() {
        const pages = [
          ['sessions', t.sessions],
          ['usage', t.usage],
          ['studio', t.studio],
          ['settings', t.settings],
        ];
        const windows = alc.widgets()
          .filter((widget) => (widget.slots || []).includes('float'))
          .map((widget) => [widget.key, widget.title]);
        // Windows from addWindow are not widgets; the ones this layout ships
        // are known by name, and openWindow ignores one that is not there.
        if (!windows.some(([key]) => key === 'bugsweeper/game')) windows.unshift(['bugsweeper/game', zh ? '除蟲大作戰' : 'Bug sweeper']);
        menu.replaceChildren(
          alc.h('div', { class: 'r98-menu-side', 'aria-hidden': 'true' }, alc.h('span', {}, 'alc')),
          alc.h('div', { class: 'r98-menu-items' },
            ...pages.map(([id, label]) => item(label, () => alc.open(id))),
            alc.h('div', { class: 'r98-sep', role: 'separator' }),
            alc.h('div', { class: 'r98-menu-head' }, t.windows),
            ...(windows.length ? windows.map(([key, label]) => item(label, () => alc.openWindow(key))) : [alc.h('div', { class: 'r98-empty' }, t.none)])));
      }

      function open() {
        fill();
        menu.hidden = false;
        button.setAttribute('aria-expanded', 'true');
        button.classList.add('on');
        const first = menu.querySelector('[role="menuitem"]');
        if (first) first.focus();
      }

      function close() {
        menu.hidden = true;
        button.setAttribute('aria-expanded', 'false');
        button.classList.remove('on');
      }

      button.addEventListener('click', () => (menu.hidden ? open() : close()));
      const outside = (event) => {
        if (!menu.hidden && !root.contains(event.target)) close();
      };
      const keys = (event) => {
        if (menu.hidden) return;
        const items = [...menu.querySelectorAll('[role="menuitem"]')];
        const at = items.indexOf(document.activeElement);
        if (event.key === 'Escape') {
          close();
          button.focus();
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const step = event.key === 'ArrowDown' ? 1 : -1;
          items[(at + step + items.length) % items.length].focus();
        }
      };
      document.addEventListener('pointerdown', outside);
      document.addEventListener('keydown', keys);
      ctx.onCleanup(() => {
        document.removeEventListener('pointerdown', outside);
        document.removeEventListener('keydown', keys);
      });
    },
  });

  function captionButton(label, glyph, run) {
    return alc.h('button', { type: 'button', class: 'r98-caption', title: label, 'aria-label': label, onclick: run }, glyph);
  }

  /* The title bar over the session list. */
  mod.addWidget({
    id: 'list-title',
    title: zh ? '清單標題列' : 'List title bar',
    description: zh ? 'Session 清單上方的標題列。' : 'A title bar over the session list.',
    icon: 'grid',
    slots: ['list.top'],
    render(root, ctx) {
      const count = alc.h('span', { class: 'r98-count' });
      root.append(alc.h('div', { class: 'r98-titlebar' }, mark(14), alc.h('span', { class: 'r98-title' }, t.list), count));
      const update = () => {
        const live = alc.sessions().filter((card) => !card.exit).length;
        count.textContent = `— ${live}`;
      };
      update();
      ctx.on('sessions', update);
    },
  });

  /* The title bar over the terminal: the session's name, the agent, and a
   * button back to the list. */
  mod.addWidget({
    id: 'view-title',
    title: zh ? '終端機標題列' : 'Terminal title bar',
    description: zh ? '終端機上方的標題列。' : 'A title bar over the terminal.',
    icon: 'terminal',
    slots: ['view.top'],
    render(root, ctx) {
      const card = ctx.session();
      const name = card ? card.name : '';
      const agent = card ? [card.agent, card.model].filter(Boolean).join(' · ') : '';
      root.append(alc.h('div', { class: 'r98-titlebar' },
        mark(14),
        alc.h('span', { class: 'r98-title', title: name }, name || '—'),
        agent ? alc.h('span', { class: 'r98-sub' }, `— ${agent}`) : null,
        alc.h('span', { class: 'r98-spacer' }),
        captionButton(t.back, '×', () => alc.open('sessions'))));
    },
  });
});
