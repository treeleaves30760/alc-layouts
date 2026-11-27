# retro98-skin

The look of the **Retro 98** layout: a teal desktop, bevelled silver windows,
navy title bars, and the header turned into a taskbar along the bottom.

- **CSS**: every rule is under `body[data-layout="retro98"]`, so it does nothing
  under any other layout even while it is switched on.
- **Widgets**: `retro98-skin/launcher` (slot `bar`) opens a menu of the page's
  places and every window; `retro98-skin/list-title` (slot `list.top`) and
  `retro98-skin/view-title` (slot `view.top`) draw the title bars.
- No options. Text follows `alc.locale` (`en`, `zh-TW`).
