# telemetry

A strip of three readouts, best in `view.top` (also `view.bottom`, `list.*`):
tokens per minute across today's hours (`/api/usage/history`, a sparkline with
this hour marked), the fullest quota window as an arc (`/api/usage`, amber from
80%), and the open session's viewers with the live session count. A readout with
no data says so instead of showing a number. No options; refreshes once a minute.
