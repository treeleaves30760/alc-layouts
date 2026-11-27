# radar

A sweeping radar scope: each session is a blip whose bearing and range come from
a hash of its id (so it stays put), round and green while live, an amber diamond
once exited. The beam lights each blip as it passes. Click a blip, or its row in
the legend, to open that session. Widget `radar/scope`: `view.right` by default,
also `list.top`/`list.bottom` (scope beside the legend), `view.left`, `float`. No
options; under reduced motion it draws one still frame.
