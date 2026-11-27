# party

Each session is a **party member**: a 12×12 pixel portrait drawn on a canvas
and seeded by a hash of the session id (the same session always gets the same
face), its class (the agent), LV (grows with time running), an EXP bar to the
next level and a status word (working / ended). Widget `party/member`, slot
`card` only. No options; text follows `alc.locale`.
