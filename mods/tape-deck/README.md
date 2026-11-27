# tape-deck

A cassette deck for the open session. The label is the session's name; while output is
arriving in the terminal the reels turn, the tape counter runs and the VU meter bounces with
how much is changing. The transport buttons go to the previous session, back to the list
(eject) and to the next session.

- **Where**: widget `tape-deck/deck`, slots `view.right`, `view.left`, `view.top`, `view.bottom`, `float`; the Synthwave layout docks it at `view.right`.
- Reduced motion: still reels and a meter that only steps. Nothing is saved; no options.
