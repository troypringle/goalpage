# GoalPage — Daily Task & Safelist Tracker
**Created by Troy Pringle** · 100% client-side · no login · no database · no server

GoalPage keeps a marketer's daily traffic routine in one place: 15 priority
slots (9 featured traffic sources + 6 of your own), smart cooldown timers,
a daily streak, a daily action alarm and a progress header.

## Files
```
index.html          clean semantic markup only (no inline CSS or JS)
css/theme.css       pure black · neon purple (ready) · neon green (done)
js/storage.js       persistence engine (localStorage, bookmark link, backup file)
js/app.js           slots, timers, streak, alarm, confetti, Web Audio chime
tools/check.js      logic smoke test: node tools/check.js
```

## Edit your featured sites
Open `js/app.js` — the array is the first thing in the file:

```js
var FEATURED_SITES = [
  { title: "Traffic Site 1", url: "https://example.com", cooldownHours: 24 },
  ...9 entries, slots 1–9 in order
];
```

Featured slots keep their name and link (users can still change the cooldown).
Slots 10–15 are the user's own custom slots.

## How saving works (no login, no database)
| Layer | What it does |
|---|---|
| `localStorage` | Automatic on every change. Close the laptop, come back next month, same browser → identical board, timers still counting. |
| Bookmark link (`#data=`) | The whole setup encoded in a URL. Bookmark it; if the browser is ever cleared, the bookmark restores everything. |
| Backup `.json` | One-click download / restore from the ⚙️ menu in the left sidebar. |

Nothing is ever sent anywhere, so there is no account to create and nothing to
pay for. The trade-off: the board lives in the browser on that computer.
A cleared browser is covered by the bookmark link or a downloaded backup.
Data does not follow a user to a different device — that is the one thing that
would need a database.

## Moving GoalPage to your own site
The project has **no build step** and **no absolute paths**: every link is
relative (`css/theme.css`, `js/app.js`), and the bookmark link is built from
`location.origin + location.pathname`. So you can copy the folder anywhere:

- **Subfolder:** `yoursite.com/goalpage/` — upload `index.html`, `css/`, `js/`.
- **Domain root:** `yoursite.com/` — same files, no changes.
- **Any host:** Netlify, Cloudflare Pages, Hostinger, cPanel — drag the folder in.

Two things to remember when you move:
1. Serve it over **https** (or localhost). The clipboard copy and browser
   notifications need a secure context.
2. A board saved on `troypringle.github.io` stays with that origin. On the new
   domain, users click **Copy Personal Bookmark Link** (or Download Backup) on
   the old site first, then open it on the new one.

## Local preview
```
npx serve .        # or: python -m http.server 8080
```
Double-clicking `index.html` works too, but the clipboard copy is restricted on
`file://`.
