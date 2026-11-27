# lifegrid

Conway's Game of Life as a page background (`mod.addBackground`, value `lifegrid/life`),
drawn in characters: `█` lives, `▓` is newborn, `·` has just died. About three
generations a second; it reseeds when the colony dies out or settles.

- **Where**: Studio → Background, or a layout's `"background": {"kind": "mod", "value": "lifegrid/life"}`.
- One still frame under reduced motion; stops while the tab is hidden. No options, nothing saved.
