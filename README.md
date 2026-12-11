# GoalPage — Daily Task & Safelist Tracker
**Created by Troy Pringle** · 100% client-side, no backend, no logins.

## Files
```
index.html          clean semantic markup only
css/theme.css       pure black / neon purple (ready) / neon green (done) theme
js/storage.js       persistence engine (localStorage, PC file, backups, bookmark link)
js/app.js           slots, timers, streak, progress, confetti, Web Audio chime
tools/check.js      logic smoke test: node tools/check.js
```

## Running it
Double-click `index.html`, or serve the folder over http (needed for the
"Link PC Save File" picker and clipboard access):

```
npx serve .          # or: python -m http.server 8080
```

## Saving, four ways
| Layer | Works in | What it does |
|---|---|---|
| localStorage | every browser | automatic, on every change |
| Linked PC file | Chrome, Edge, Opera | silent background writes, "✓ Auto-Saved to PC" |
| Backup .json | every browser | manual Download / Restore |
| Bookmark link | every browser | setup encoded in `#data=` |

**Team templates** strip personal completion timers and streaks, so team
members start clean with the same 15 tasks and cooldowns.

## Team handout
1. Open GoalPage, fill in the 15 tasks and cooldowns.
2. Click **Export Team Template** → send `goalpage-team-template.json`.
3. Each member opens GoalPage and clicks **Import Team Template**.
