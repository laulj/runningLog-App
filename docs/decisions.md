# Why it is built this way

**One program and one file.** Django serves the screens, the API and the database, which is one SQLite file.
It starts with one command and needs nothing online. SQLite handles few writes at once, so many people using
it together would mean moving to Postgres.

**A run belongs to a calendar day.** The date is stored as the runner picked it, not as a moment in UTC.
The first version stored moments, and a run before 8 AM in Malaysia showed on the day before.

**Whole metres and seconds.** Decimals of a minute don't add up exactly. The screens turn whole numbers into
kilometres, 25:30 and pace.

**A run and its laps are saved as one.** Laps have no owner or address of their own, so they can't end up in
someone else's run, and laps that add up to more than the run are refused.

**The server owns the rules.** Every query starts from the person who is signed in, and the database itself
refuses distances and times of 0. The screens show what the server says beside the field it is about.

**A session cookie, not tokens.** Scripts can't read the cookie, and signing out really ends the session.
Tokens in the browser's storage, as before, can be read by any script that gets into the page.

**Plain Django views, no REST framework.** There are ten addresses, and Django's own forms check what comes
in. It is also how the portfolio repository works.

**React with Vite.** Create React App is no longer maintained. React stays because the calendar, the form
with its laps and the charts all change as you use them.

**Charts are drawn by hand.** Two small charts don't need a chart library, and this way they follow the look
in light and dark.
