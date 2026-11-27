# sysop

A system monitor drawn with block characters: a job table of the running sessions
(click a row to open it), quota bars from `/api/usage`, a load trace of the session
count and the uptime of the oldest session.

- **Where**: widget `sysop/monitor`, any slot but `bar` and `card`; the Mainframe layout puts it in `list.bottom`.
- **Option**: `phosphor` - `green` (default), `amber` or `white`. Nothing is saved; the load trace starts with the page.
