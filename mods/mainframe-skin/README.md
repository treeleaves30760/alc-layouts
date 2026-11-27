# mainframe-skin

The look of the **Mainframe** layout: green phosphor on black, every label in monospace
capitals, frames drawn as double rules, scanlines in the chrome only (never over the terminal).

- **CSS**: every rule is under `body[data-layout="mainframe"]`.
- **Widgets**: `mainframe-skin/list-title` (slot `list.top`) and `mainframe-skin/view-title` (slot `view.top`) draw the `╡ LABEL ╞═══` frame headings.
- **Self-test**: a short power-on self-test once per page load; any key or click skips it; none under reduced motion. No options; text follows `alc.locale`.
