# blueprint-skin

The look of the **Blueprint** layout: deep blue paper, cyan-white linework,
technical lettering, and every pane drawn as a frame with corner marks.

- **CSS**: every rule is under `body[data-layout="blueprint"]`.
- **Widgets**: `blueprint-skin/sheet-head` (slot `list.top`) - the sheet title
  and a dimension line counting sessions; `blueprint-skin/dimension` (slot
  `view.top`) - the session's name and a dimension line giving columns × rows.
- No options. Text follows `alc.locale` (`en`, `zh-TW`).
