# bugsweeper

**Bug sweeper**, an original hidden-cell logic puzzle: the board is a source
file and some cells hide bugs. Open a cell to see how many bugs touch it, flag
the ones you are sure of, and win by opening every clean cell.

- **Where**: a floating window (`bugsweeper/game`), opened from the palette
  (`Open Bug sweeper`) or the Retro 98 launcher. Windows wait in the header's
  tray on a phone.
- **Play**: click or Enter opens; right-click, a long press or F flags;
  opening a number whose flags are all placed opens the rest (it stops at a
  bug a wrong flag let through); arrows move; R or **New run** starts over.
  The first cell opened and its neighbours are always clean; clicking a
  flagged cell does nothing and does not start the clock.
- **Look**: a status line in the theme's own type ("7 bugs left · 0:42";
  with more flags than bugs it says how many flags too many) and a text
  **New run** button. Tiles, open cells and the numbers all come from the
  theme's tokens (`--raised`, `--code-bg`, `--text`, `--accent`, `--warn`,
  `--danger`, `--ok`, `--muted`), so the game takes on whichever theme it
  sits in.
- **Options**: three boards - Lint 10×8 (11 bugs), Review 14×12 (30),
  Release 22×14 (64). The board and best times are kept on this device
  (`mod.local`); the clock stops while the tab is hidden. zh-TW text follows
  `alc.locale`.
