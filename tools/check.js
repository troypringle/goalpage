// GoalPage — logic smoke test for js/storage.js under Node.
// Usage: node tools/check.js   (run from the goalpage folder)
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const code = fs.readFileSync(path.join(__dirname, "..", "js", "storage.js"), "utf8");

const SITES = Array.from({ length: 9 }, (_, i) => ({ title: "Traffic Site " + (i + 1), url: "https://site" + (i + 1) + ".com", cooldownHours: 24 }));

const store = {};
const sandbox = {
  console, Date, JSON, Math, Number, String, Array, Object, isFinite,
  TextEncoder, TextDecoder,
  btoa: (s) => Buffer.from(s, "binary").toString("base64"),
  atob: (s) => Buffer.from(s, "base64").toString("binary"),
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  location: { origin: "https://example.test", pathname: "/goalpage/" },
  setTimeout, clearTimeout,
  document: { createElement: () => ({}) },
  URL
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const S = sandbox.GoalPageStorage;
let failures = 0;
function check(label, cond, extra) {
  if (cond) console.log("  ✓ " + label);
  else { failures++; console.log("  ✗ " + label + (extra ? "  →  " + extra : "")); }
}

console.log("\nSlots: 9 featured + 6 custom");
const d = S.defaultTasks(SITES);
check("15 slots", d.length === 15, d.length);
check("first 9 are featured + locked", d.slice(0, 9).every((t) => t.locked === true));
check("#1 is Traffic Site 1", d[0].title === "Traffic Site 1" && d[0].url === "https://site1.com");
check("#9 is Traffic Site 9", d[8].title === "Traffic Site 9");
check("slots 10-15 are blank custom", d.slice(9).every((t) => t.title === "" && t.locked === false));
check("custom start index is 10", S.CUSTOM_START === 10);

console.log("\nFeatured sites come from the config array");
const custom = S.defaultTasks([{ title: "Herculist", url: "herculist.com", cooldownHours: 12 }]);
check("config drives slot 1", custom[0].title === "Herculist" && custom[0].cooldownHours === 12);
check("missing config entries fall back", custom[3].title === "Traffic Site 4");

console.log("\nReady / done / progress");
const tasks = S.defaultTasks(SITES);
const t0 = Date.now();
let p = S.progress(tasks, t0);
check("9 ready, 6 empty → 0%", p.pct === 0 && p.ready === 9 && p.empty === 6, JSON.stringify(p));

tasks[0].lastDone = t0 - 1000;
p = S.progress(tasks, t0);
check("1 of 9 done → 11%", p.pct === 11 && p.done === 1 && p.ready === 8, JSON.stringify(p));

for (let i = 0; i < 9; i++) tasks[i].lastDone = t0 - 1000;
p = S.progress(tasks, t0);
check("all 9 done → 100%", p.pct === 100 && p.ready === 0, JSON.stringify(p));

check("#1 ready after 24h", S.isReady(tasks[0], t0 + 25 * 3600000) === true);
check("#1 not ready before", S.isReady(tasks[0], t0 + 23 * 3600000) === false);

console.log("\nURL helpers");
check("adds https://", S.normUrl("herculist.com") === "https://herculist.com");
check("rejects junk", S.isValidUrl("not a url") === false);
check("host strips www", S.hostOf("https://www.herculist.com/a") === "herculist.com");

console.log("\nlocalStorage round-trip + v1 migration");
const st = S.emptyState(SITES);
st.tasks[0].lastDone = 1234;
st.streak = { count: 3, lastFullDay: "2026-02-10" };
st.alarm = { enabled: true, time: "07:30", message: "Go mail!", lastFiredDay: null };
check("write ok", S.writeLocal(st) === true);
const back = S.readLocal(SITES);
check("tasks restored", back.tasks[0].lastDone === 1234);
check("streak restored", back.streak.count === 3);
check("alarm restored", back.alarm.enabled === true && back.alarm.time === "07:30" && back.alarm.message === "Go mail!");

delete store[S.STORAGE_KEY];
store["goalpage.v1"] = JSON.stringify({ tasks: [{ title: "Old", url: "old.com", cooldownHours: 12, lastDone: 99 }] });
check("old v1 board is NOT imported (slots changed)", S.readLocal(SITES) === null);

console.log("\nAlarm sanitising");
const bad = S.normalizeState({ alarm: { enabled: "yes", time: "99", message: "" } }, SITES);
check("bad time → 09:00", bad.alarm.time === "09:00", bad.alarm.time);
check("empty message → default", bad.alarm.message.indexOf("Time to take action") === 0);
check("enabled coerced to boolean", bad.alarm.enabled === true);

console.log("\nFull share link (setup only, no personal timers)");
const link = "https://example.test/goalpage/#data=" + S.encodeShareable(st);
const decoded = S.decodeShareable(link.slice(link.indexOf("#")), SITES);
check("15 tasks decoded", decoded && decoded.length === 15);
check("titles survive", decoded[0].title === "Traffic Site 1");
check("cooldowns survive", decoded[0].cooldownHours === 24);
check("no personal timers in link", decoded[0].lastDone === null);
check("featured stay locked", decoded[0].locked === true && decoded[9].locked === false);
check("empty payload is null", S.decodeShareable("#nothing", SITES) === null);

console.log("\nShort board code + link");
const stc = S.emptyState(SITES);
const boardCode = S.boardCode(stc);
check("8-character code", boardCode.length === 8, boardCode);
check("no ambiguous characters", !/[0O1I]/.test(boardCode), boardCode);
check("stable once stored on the board", S.boardCode(Object.assign({}, stc, { code: boardCode })) === boardCode);
check("a new board gets its own code", S.newCode().length === 8);
const shortLink = S.boardUrl(Object.assign({}, stc, { code: boardCode }));
check("short link is origin + #b=CODE", shortLink === "https://example.test/goalpage/#b=" + boardCode, shortLink);
check("short link is under 60 chars", shortLink.length < 60, String(shortLink.length));
check("reads code back from hash", S.readCodeFromHash("#b=" + boardCode.toLowerCase()) === boardCode);
check("ignores other hashes", S.readCodeFromHash("#data=abc") === null);
const withCode = S.normalizeState({ tasks: S.defaultTasks(SITES), code: boardCode }, SITES);
check("code survives a round-trip", withCode.code === boardCode);
check("backup keeps the code", S.backupPayload(withCode).code === boardCode);
check("restore brings the code back", S.parseImport(JSON.stringify(S.backupPayload(withCode))).code === boardCode);

console.log("\nTraffic light preference");
check("light on by default", S.emptyState(SITES).lightOn === true);
check("off survives a round-trip", S.normalizeState({ tasks: S.defaultTasks(SITES), lightOn: false }, SITES).lightOn === false);
check("backup keeps the light setting", S.backupPayload(Object.assign(S.emptyState(SITES), { lightOn: false })).lightOn === false);
check("restore brings it back", S.parseImport(JSON.stringify({ tasks: [], lightOn: false })).lightOn === false);

console.log("\nBackup file");
const backup = S.backupPayload(st);
check("backup keeps lastDone", backup.tasks[0].lastDone === 1234);
check("backup keeps streak + alarm", backup.streak.count === 3 && backup.alarm.enabled === true);
check("no team-template kind any more", backup.kind === "goalpage-backup");
const reimported = S.parseImport(JSON.stringify(backup));
check("backup re-imports", reimported.tasks[0].lastDone === 1234 && reimported.streak.count === 3);
check("bare array accepted", S.parseImport(JSON.stringify([{ title: "A", cooldownHours: 5 }])).tasks[0].cooldownHours === 5);
check("junk rejected", (() => { try { S.parseImport('{"nope":1}'); return false; } catch (e) { return true; } })());

console.log("\nSanitising bad task input");
const messy = S.normalizeState({ tasks: [{ title: 5, url: null, cooldownHours: -3, lastDone: "x" }] }, SITES);
check("15 slots always", messy.tasks.length === 15);
check("bad cooldown → 24", messy.tasks[0].cooldownHours === 24);
check("bad lastDone → null", messy.tasks[0].lastDone === null);

console.log("\nDay keys (local calendar)");
const dayTs = new Date(2026, 1, 10, 23, 30).getTime();
check("dayKey format", /^\d{4}-\d{2}-\d{2}$/.test(S.dayKey(dayTs)));
check("yesterday of 2026-02-10", S.yesterdayKey(dayTs) === "2026-02-09");
check("month boundary", S.yesterdayKey(new Date(2026, 2, 1, 9).getTime()) === "2026-02-28");

console.log("\nNo server-only APIs left in storage.js");
check("no File System Access API", code.indexOf("showSaveFilePicker") === -1 && code.indexOf("createWritable") === -1);
check("no team template", code.indexOf("team-template") === -1 && code.indexOf("templatePayload") === -1);

console.log(failures ? "\n" + failures + " check(s) FAILED\n" : "\nAll checks passed.\n");
process.exit(failures ? 1 : 0);
