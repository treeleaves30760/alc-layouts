# ticker

A ticker tape of token usage from `/api/usage/history`: each day's tokens with ▲/▼ against
the day before, the period's totals, and the busiest models. It pauses under the pointer or
keyboard focus, stands still under reduced motion (scroll it by hand), and says so when there
is no history yet.

- **Where**: widget `ticker/tape`, slots `list.top`, `list.bottom`, `view.top`, `view.bottom`, `bar`.
- **Option**: `days` - how many days of history (3-30, default 14). Fetched only once a tape is placed, then every 10 minutes (shared by every tape); nothing saved.
