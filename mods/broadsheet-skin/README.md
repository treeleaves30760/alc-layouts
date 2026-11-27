# broadsheet-skin

The look of the **Broadsheet** layout: newsprint and ink, serif headlines, hairline column
rules; on the front page the sessions are stories in three ruled columns, the newest one the lead.

- **CSS**: every rule is under `body[data-layout="broadsheet"]`.
- **Widget**: `broadsheet-skin/view-title` (slot `view.top`) sets the open session as a headline with a kicker, a byline and a link back to the front page.
- No options. Text follows `alc.locale`.
