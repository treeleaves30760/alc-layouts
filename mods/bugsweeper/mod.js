// Bug sweeper: an original take on the hidden-cell logic puzzle. The board is
// a source file; some lines hide bugs. Open a cell to read how many bugs touch
// it, flag the ones you are sure of, and ship once every clean cell is open.
// The first cell opened is always clean, so is everything around it.
alc.define('bugsweeper', (mod) => {
  const zh = alc.locale === 'zh-TW';
  const t = zh
    ? {
      title: '除蟲大作戰', levels: { lint: '檢查', review: '審查', release: '發版' }, level: '關卡大小', best: '最佳', none: '—',
      restart: '重新開始', won: '全部修好了！', lost: '踩到 bug 了。', ready: '點任一格開始；第一格一定安全。',
      how: '玩法', left: (n) => `還剩 ${n} 隻蟲`, over: (n) => `多插了 ${n} 面旗`, time: '用時', help: '開格：點一下或 Enter · 插旗：右鍵、長按或 F · 方向鍵移動 · R 重來',
      cell: (r, c, what) => `第 ${r} 列第 ${c} 欄，${what}`, hidden: '未開', flagged: '已插旗', bug: 'bug', near: (n) => (n ? `附近 ${n} 隻 bug` : '安全'),
      open: '打開除蟲大作戰',
    }
    : {
      title: 'Bug sweeper', levels: { lint: 'Lint', review: 'Review', release: 'Release' }, level: 'Board size', best: 'Best', none: '—',
      restart: 'New run', won: 'All bugs found.', lost: 'You opened a bug.', ready: 'Open any cell; the first is always clean.',
      how: 'How to play', left: (n) => `${n} ${n === 1 ? 'bug' : 'bugs'} left`, over: (n) => `${n} ${n === 1 ? 'flag' : 'flags'} too many`, time: 'Time', help: 'Open: click or Enter · Flag: right-click, long-press or F · Arrows move · R restarts',
      cell: (r, c, what) => `Row ${r}, column ${c}, ${what}`, hidden: 'hidden', flagged: 'flagged', bug: 'bug', near: (n) => (n ? `${n} ${n === 1 ? 'bug' : 'bugs'} nearby` : 'clean'),
      open: 'Open Bug sweeper',
    };
  // Three boards of our own: wider than tall, like a page of code, and no
  // wider than 24 columns so the largest still fits the window.
  const LEVELS = {
    lint: { rows: 8, cols: 10, bugs: 11 },
    review: { rows: 12, cols: 14, bugs: 30 },
    release: { rows: 14, cols: 22, bugs: 64 },
  };
  // Best times from the old board sizes do not carry over.
  const bestKey = (level) => `best-v2-${level}`;

  const NS = 'http://www.w3.org/2000/svg';
  /* An original beetle, drawn on a 16px grid. */
  function beetle() {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'bsw-beetle');
    const add = (tag, attrs) => {
      const node = document.createElementNS(NS, tag);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
      svg.append(node);
    };
    add('path', { d: 'M3 6 1 4.5M3 9H.8M3.5 12 1.5 13.5M13 6l2-1.5M13 9h2.2M12.5 12l2 1.5', stroke: 'currentColor', 'stroke-width': 1, fill: 'none' });
    add('ellipse', { cx: 8, cy: 9.5, rx: 5, ry: 5, fill: 'currentColor' });
    add('circle', { cx: 8, cy: 4, r: 2.4, fill: 'currentColor' });
    add('path', { d: 'M8 5v9.5', stroke: 'var(--bsw-seam, #ffffff)', 'stroke-width': 0.9 });
    add('circle', { cx: 5.8, cy: 9, r: 0.9, fill: 'var(--bsw-seam, #ffffff)' });
    add('circle', { cx: 10.2, cy: 11, r: 0.9, fill: 'var(--bsw-seam, #ffffff)' });
    return svg;
  }

  function flagIcon() {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'bsw-flag');
    const pole = document.createElementNS(NS, 'path');
    pole.setAttribute('d', 'M5 2v12M3 14h6');
    pole.setAttribute('stroke', 'currentColor');
    pole.setAttribute('stroke-width', '1.5');
    const cloth = document.createElementNS(NS, 'path');
    cloth.setAttribute('d', 'M5.6 2.5l7 3-7 3z');
    cloth.setAttribute('class', 'bsw-cloth');
    svg.append(pole, cloth);
    return svg;
  }

  /* The game, free of the DOM so its rules read on their own. */
  function newGame(level, random) {
    const { rows, cols, bugs } = LEVELS[level];
    return {
      level, rows, cols, bugs, random: random || Math.random,
      cells: Array.from({ length: rows * cols }, () => ({ bug: false, near: 0, open: false, flag: false })),
      status: 'ready', opened: 0, flags: 0, hit: -1, elapsed: 0,
    };
  }

  function neighbours(game, index) {
    const r = Math.floor(index / game.cols);
    const c = index % game.cols;
    const out = [];
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (!dr && !dc) continue;
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < game.rows && cc >= 0 && cc < game.cols) out.push(rr * game.cols + cc);
      }
    }
    return out;
  }

  function seed(game, first) {
    const safe = new Set([first, ...neighbours(game, first)]);
    const pool = [];
    for (let i = 0; i < game.cells.length; i += 1) if (!safe.has(i)) pool.push(i);
    for (let n = 0; n < game.bugs && pool.length; n += 1) {
      const pick = Math.floor(game.random() * pool.length);
      game.cells[pool[pick]].bug = true;
      pool.splice(pick, 1);
    }
    game.cells.forEach((cell, index) => {
      cell.near = neighbours(game, index).filter((other) => game.cells[other].bug).length;
    });
    game.status = 'playing';
  }

  function reveal(game, index) {
    if (game.status === 'won' || game.status === 'lost') return;
    const cell = game.cells[index];
    // A flagged cell does not open, and does not start the game either.
    if (cell.flag) return;
    if (game.status === 'ready') seed(game, index);
    if (cell.open) {
      // Opening an open number whose flags are all placed opens the rest,
      // and stops at the first bug a wrong flag let through.
      const around = neighbours(game, index);
      if (cell.near && around.filter((other) => game.cells[other].flag).length === cell.near) {
        for (const other of around) {
          if (!game.cells[other].open && !game.cells[other].flag) open(game, other);
          if (game.status === 'lost') break;
        }
      }
    } else open(game, index);
    if (game.status === 'playing' && game.opened === game.cells.length - game.bugs) {
      game.status = 'won';
      for (const each of game.cells) if (each.bug && !each.flag) {
        each.flag = true;
        game.flags += 1;
      }
    }
  }

  function open(game, start) {
    const stack = [start];
    while (stack.length) {
      const index = stack.pop();
      const cell = game.cells[index];
      if (cell.open || cell.flag) continue;
      cell.open = true;
      if (cell.bug) {
        game.status = 'lost';
        game.hit = index;
        return;
      }
      game.opened += 1;
      if (!cell.near) stack.push(...neighbours(game, index));
    }
  }

  function flag(game, index) {
    if (game.status !== 'playing' && game.status !== 'ready') return;
    const cell = game.cells[index];
    if (cell.open) return;
    cell.flag = !cell.flag;
    game.flags += cell.flag ? 1 : -1;
  }

  const clock = (ms) => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const win = mod.addWindow({
    id: 'game',
    title: t.title,
    width: 440,
    height: 560,
    open: false,
    render(root, ctx) {
      let level = mod.local.get('level', 'lint');
      if (!LEVELS[level]) level = 'lint';
      let game = newGame(level);
      let focus = 0;
      let visibleSince = null;

      // The run so far in one line of the theme's own type: bugs left and
      // the time. Not a live region; it changes every second.
      const left = alc.h('span', { class: 'bsw-left' });
      const timer = alc.h('span', { class: 'bsw-time', title: t.time });
      const again = alc.h('button', { type: 'button', class: 'btn small bsw-new', onclick: () => restart() }, t.restart);
      const status = alc.h('p', { class: 'bsw-status', role: 'status' });
      const best = alc.h('span', { class: 'bsw-best' });
      const levels = alc.h('div', { class: 'segmented small bsw-levels', role: 'radiogroup', 'aria-label': t.level });
      const board = alc.h('div', { class: 'bsw-board', role: 'grid', 'aria-label': t.title });
      const wrap = alc.h('div', { class: 'bsw-wrap' }, board);
      root.append(alc.h('div', { class: 'bsw' },
        alc.h('div', { class: 'bsw-top' }, levels, best),
        alc.h('div', { class: 'bsw-bar' }, alc.h('p', { class: 'bsw-line' }, left, alc.h('span', { class: 'bsw-dot', 'aria-hidden': 'true' }, '·'), timer), again),
        wrap,
        status,
        // Folded away, so a small window gives its room to the board.
        alc.h('details', { class: 'bsw-help' }, alc.h('summary', {}, t.how), alc.h('p', {}, t.help))));

      const elapsed = () => game.elapsed + (game.status === 'playing' && visibleSince !== null ? Date.now() - visibleSince : 0);

      function drawLevels() {
        levels.replaceChildren(...Object.keys(LEVELS).map((id) => alc.h('button', {
          type: 'button',
          role: 'radio',
          'aria-checked': String(id === level),
          title: `${LEVELS[id].cols}×${LEVELS[id].rows} · ${LEVELS[id].bugs}`,
          onclick: () => {
            level = id;
            mod.local.set('level', id);
            restart();
          },
        }, t.levels[id])));
        const record = mod.local.get(bestKey(level), null);
        best.textContent = `${t.best} ${typeof record === 'number' ? clock(record) : t.none}`;
      }

      function sizeCells() {
        // Fit the whole board in the window both ways; past 16px a cell
        // stops being tappable, so smaller windows scroll instead.
        const width = wrap.clientWidth || 400;
        const height = wrap.clientHeight || 400;
        const gap = 2;
        const size = Math.max(16, Math.min(32, Math.floor((width - 10 - gap * (game.cols - 1)) / game.cols), Math.floor((height - 10 - gap * (game.rows - 1)) / game.rows)));
        board.style.setProperty('--bsw-cell', `${size}px`);
        board.style.gridTemplateColumns = `repeat(${game.cols}, var(--bsw-cell))`;
      }

      function label(cell, index) {
        const r = Math.floor(index / game.cols) + 1;
        const c = (index % game.cols) + 1;
        const what = cell.open ? (cell.bug ? t.bug : t.near(cell.near)) : cell.flag ? t.flagged : t.hidden;
        return t.cell(r, c, what);
      }

      function draw() {
        // More flags than bugs is a hint, never a negative count.
        const remaining = game.bugs - game.flags;
        left.textContent = remaining >= 0 ? t.left(remaining) : t.over(-remaining);
        left.classList.toggle('over', remaining < 0);
        timer.textContent = clock(elapsed());
        status.textContent = game.status === 'won' ? `${t.won} ${clock(game.elapsed)}` : game.status === 'lost' ? t.lost : game.status === 'ready' ? t.ready : '';
        status.className = `bsw-status ${game.status}`;
        const nodes = board.children;
        if (nodes.length !== game.cells.length) {
          board.replaceChildren(...game.cells.map((_, index) => alc.h('button', { type: 'button', class: 'bsw-cell', role: 'gridcell', 'data-i': String(index), tabindex: '-1' })));
          sizeCells();
        }
        game.cells.forEach((cell, index) => {
          const node = board.children[index];
          const done = game.status === 'lost' || game.status === 'won';
          node.className = `bsw-cell${cell.open ? ' open' : ''}${cell.flag ? ' flagged' : ''}${index === game.hit ? ' hit' : ''}${done && cell.flag && !cell.bug ? ' wrong' : ''}${cell.open && !cell.bug && cell.near ? ` n${cell.near}` : ''}`;
          node.tabIndex = index === focus ? 0 : -1;
          node.setAttribute('aria-label', label(cell, index));
          if (cell.open && cell.bug) node.replaceChildren(beetle());
          else if (game.status === 'lost' && cell.bug && !cell.flag) node.replaceChildren(beetle());
          else if (cell.flag) node.replaceChildren(flagIcon());
          else if (cell.open && cell.near) node.textContent = String(cell.near);
          else node.textContent = '';
        });
      }

      function finish() {
        if (game.status !== 'won' && game.status !== 'lost') return;
        if (visibleSince !== null) game.elapsed += Date.now() - visibleSince;
        visibleSince = null;
        if (game.status === 'won') {
          const key = bestKey(level);
          const record = mod.local.get(key, null);
          if (typeof record !== 'number' || game.elapsed < record) mod.local.set(key, game.elapsed);
          drawLevels();
        }
      }

      function act(index, how) {
        if (game.status === 'won' || game.status === 'lost') return;
        const was = game.status;
        if (how === 'flag') flag(game, index);
        else reveal(game, index);
        // The clock starts with the first cell actually opened.
        if (was === 'ready' && game.status !== 'ready' && !document.hidden) visibleSince = Date.now();
        focus = index;
        finish();
        draw();
      }

      function restart() {
        game = newGame(level);
        focus = 0;
        visibleSince = null;
        board.replaceChildren();
        drawLevels();
        draw();
        sizeCells();
      }

      // Pointer: click opens, right-click flags, a long press flags on touch.
      // A press flags once: Android also sends contextmenu for a long press,
      // which must not flag the cell a second time (and so unflag it).
      let pressTimer = 0;
      let pressed = false;
      let touch = false;
      const pressFlag = (index) => {
        clearTimeout(pressTimer);
        if (pressed) return;
        pressed = true;
        act(index, 'flag');
      };
      board.addEventListener('pointerdown', (event) => {
        const node = event.target.closest('.bsw-cell');
        touch = event.pointerType !== 'mouse';
        pressed = false;
        clearTimeout(pressTimer);
        if (!node || !touch) return;
        pressTimer = setTimeout(() => pressFlag(Number(node.dataset.i)), 450);
      });
      const cancelPress = () => clearTimeout(pressTimer);
      board.addEventListener('pointerup', cancelPress);
      board.addEventListener('pointercancel', cancelPress);
      board.addEventListener('pointerleave', cancelPress);
      board.addEventListener('click', (event) => {
        const node = event.target.closest('.bsw-cell');
        if (!node) return;
        if (pressed) {
          pressed = false;
          return;
        }
        act(Number(node.dataset.i), 'open');
      });
      board.addEventListener('contextmenu', (event) => {
        const node = event.target.closest('.bsw-cell');
        if (!node) return;
        event.preventDefault();
        if (touch) pressFlag(Number(node.dataset.i));
        else act(Number(node.dataset.i), 'flag');
      });
      board.addEventListener('keydown', (event) => {
        const node = event.target.closest('.bsw-cell');
        if (!node) return;
        const index = Number(node.dataset.i);
        let next = index;
        const r = Math.floor(index / game.cols);
        const c = index % game.cols;
        switch (event.key) {
          case 'ArrowLeft': next = r * game.cols + Math.max(0, c - 1); break;
          case 'ArrowRight': next = r * game.cols + Math.min(game.cols - 1, c + 1); break;
          case 'ArrowUp': next = Math.max(0, r - 1) * game.cols + c; break;
          case 'ArrowDown': next = Math.min(game.rows - 1, r + 1) * game.cols + c; break;
          case 'Enter':
          case ' ':
            event.preventDefault();
            act(index, 'open');
            board.children[index].focus();
            return;
          case 'f':
          case 'F':
            event.preventDefault();
            act(index, 'flag');
            board.children[index].focus();
            return;
          case 'r':
          case 'R':
            event.preventDefault();
            restart();
            board.children[0].focus();
            return;
          default:
            return;
        }
        event.preventDefault();
        focus = next;
        draw();
        board.children[next].focus();
      });

      // The clock stops while the tab is hidden: time away is not time played.
      const onVisibility = () => {
        if (game.status !== 'playing') return;
        if (document.hidden) {
          game.elapsed = elapsed();
          visibleSince = null;
        } else visibleSince = Date.now();
      };
      document.addEventListener('visibilitychange', onVisibility);
      ctx.onCleanup(() => document.removeEventListener('visibilitychange', onVisibility));
      const resize = new ResizeObserver(() => sizeCells());
      resize.observe(wrap);
      ctx.onCleanup(() => resize.disconnect());
      ctx.every(1000, () => {
        if (game.status === 'playing') timer.textContent = clock(elapsed());
      });

      drawLevels();
      draw();
      return () => clearTimeout(pressTimer);
    },
  });

  mod.addCommand({ id: 'open', title: t.open, run: () => win.open() });
});
