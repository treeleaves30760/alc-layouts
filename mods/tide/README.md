# tide

Quota as a water level (`tide/level`, default slot `list.bottom`; also
`list.top`, docks, `float`). The glass holds what is **left** of the most-used
quota window from `/api/usage` (coral below 20%), with small gauges for up to
three others. With no quota data it shows a still, hatched low level and says
so. Waves roll unless reduced motion is on. No options; refreshes once a minute.
