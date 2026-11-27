# flapboard

A split-flap board (`flapboard/board`): one row per session showing its name,
agent, state (`LIVE`, `OPEN` for the one on screen, `EXIT`) and age or exit
code, one character per flap. A changed value flips through the drum to its new
letters; under reduced motion or in a hidden tab it changes at once. Click a row
to open the session. Fits `list.top` (default), docks, `view.top` or `float`;
below ~470px wide it drops the agent column. No options.
