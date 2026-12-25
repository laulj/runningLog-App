# Copied components and look

These files come from two private repositories of the same owner, cut down to the rules this app uses.

| From | What |
| --- | --- |
| shared-ui 0.3.48 | `js/` and, in `css/`, tokens, base, button, field, segmented, pill, card, table, disclosure, bottom-nav, toast, popover |
| ui-design-kit | The Signboard look (`signboard.css`, `fonts/`) and `look`, `frame`, `pages`, `values`, `structures`, `site` |

Don't change them for this app: what is its own belongs in `src/app.css`. To bring in a newer version, copy
the files again.

`js/toast.js` and `js/presence.js` follow UI SDK, under the Apache License in `js/LICENSE-ui-sdk`. The fonts
are under the licence in `css/fonts/LICENSE.txt`.
