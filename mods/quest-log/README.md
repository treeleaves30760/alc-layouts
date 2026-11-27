# quest-log

To-dos as **quests**, in a floating window (`quest-log/log`): type a quest and
accept it (Enter), complete it to gain 10 XP (every 50 XP is a level), give up
on one with ×. Cleared quests stay below, the last ten. Saved with `mod.save`
(synced; a viewer link sees the log but cannot change it). Also a header
widget `quest-log/badge` (slot `bar`) showing the open quests, and a palette
command. Text follows `alc.locale`.

Limits, applied when the log is loaded and saved: 50 active quests (a 51st is
refused with a note), 50 cleared ones, 120 characters a quest. The log lives
in `settings.json`, so it has to stay small.
