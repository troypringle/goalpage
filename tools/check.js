// GoalPage — quick logic smoke test for js/storage.js under Node.
// Usage: node tools/check.js   (run from the goalpage folder)
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const code = fs.readFileSync(path.join(__dirname, "..", "js", "storage.js"), "utf8");

const store = {};
const sandbox = {
  console,
  Date,
  JSON,
  Math,
  Number,
  String,
  Array,
  Object,
  isFinite,
  TextEncoder,
  TextDecoder,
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

console.log("\nDefaults");
const d = S.defaultTasks();
check("15 slots", d.length === 15, d.length);
check("#1 Herculist 12h", d[0].title === "Send email on Herculist" && d[0].cooldownHours === 12);
check("#2 LeadsLeap 24h", d[1].cooldownHours === 24 && /LeadsLeap/.test(d[1].title));
check("#3 empty", d[2].title === "" && d[2].lastDone === null);
check("blank task is not filled", S.isFilled(d[2]) === false);

console.log("\nReady / done / progress");
const tasks = S.defaultTasks();
const t0 = Date.now();
let p = S.progress(tasks, t0);
check("all 2 filled tasks ready → 0%", p.pct === 0 && p.done === 0 && p.ready === 2, JSON.stringify(p));
check("empty count 13", p.empty === 13, p.empty);

tasks[0].lastDone = t0 - 1000;            // done just now, 12h cooldown
p = S.progress(tasks, t0);
check("one done of two → 50%", p.pct === 50 && p.done === 1 && p.ready === 1, JSON.stringify(p));

tasks[1].lastDone = t0 - 1000;
p = S.progress(tasks, t0);
check("both done → 100%", p.pct === 100 && p.ready === 0, JSON.stringify(p));

const later = t0 + 13 * 3600000;          // 13h later: #1 cooldown over
check("#1 ready again after cooldown", S.isReady(tasks[0], later) === true);
check("#2 still cooling", S.isReady(tasks[1], later) === false);
p = S.progress(tasks, later);
check("after reset 1 of 2 done → 50%", p.pct === 50, JSON.stringify(p));

console.log("\nURL helpers");
check("adds https://", S.normUrl("herculist.com") === "https://herculist.com");
check("keeps http://", S.normUrl("http://x.com") === "http://x.com");
check("empty stays empty", S.normUrl("   ") === "");
check("valid host", S.isValidUrl("leadsleap.com") === true);
check("rejects junk", S.isValidUrl("not a url") === false);
check("host strips www", S.hostOf("https://www.herculist.com/a") === "herculist.com");

console.log("\nLocal storage round-trip");
const st = S.emptyState();
st.tasks[0].lastDone = 1234;
st.streak = { count: 3, lastFullDay: "2026-02-10" };
check("write ok", S.writeLocal(st) === true);
const back = S.readLocal();
check("tasks restored", back.tasks[0].lastDone === 1234);
check("streak restored", back.streak.count === 3 && back.streak.lastFullDay === "2026-02-10");
check("junk storage ignored", (function () {
  store[S.STORAGE_KEY] = "not json";
  return S.readLocal() === null;
})());

console.log("\nBookmark link");
const link = S.bookmarkUrl(st);
check("has #data=", link.indexOf("#data=") > 0);
const decoded = S.decodeShareable(link.slice(link.indexOf("#")));
check("15 tasks decoded", decoded && decoded.length === 15);
check("titles survive", decoded[0].title === "Send email on Herculist");
check("cooldowns survive", decoded[1].cooldownHours === 24);
check("no personal timers in link", decoded[0].lastDone === null);
check("empty payload is null", S.decodeShareable("#nothing") === null);

console.log("\nBackup & template files");
const backup = S.backupPayload(st);
check("backup keeps lastDone", backup.tasks[0].lastDone === 1234);
check("backup keeps streak", backup.streak.count === 3);
const template = S.templatePayload(st);
check("template strips lastDone", template.tasks[0].lastDone === undefined);
check("template strips streak", template.streak === undefined);
check("template kind", template.kind === "goalpage-team-template");

const reimportedBackup = S.parseImport(JSON.stringify(backup));
check("backup re-imports as backup", reimportedBackup.kind === "backup" && reimportedBackup.tasks[0].lastDone === 1234);
const reimportedTemplate = S.parseImport(JSON.stringify(template));
check("template re-imports with no timers",
  reimportedTemplate.kind === "template" && reimportedTemplate.tasks.every((t) => t.lastDone === null));
check("bare array accepted", S.parseImport(JSON.stringify([{ title: "A", url: "a.com", cooldownHours: 5 }])).tasks[0].cooldownHours === 5);
check("junk rejected", (function () {
  try { S.parseImport('{"nope":1}'); return false; } catch (e) { return true; }
})());

console.log("\nSanitising bad input");
const messy = S.normalizeState({ tasks: [{ title: 5, url: null, cooldownHours: -3, lastDone: "x" }] });
check("15 slots always", messy.tasks.length === 15);
check("bad cooldown → 24", messy.tasks[0].cooldownHours === 24);
check("bad lastDone → null", messy.tasks[0].lastDone === null);
check("non-string title → ''", messy.tasks[0].title === "");

console.log("\nDay keys (local calendar)");
const dayTs = new Date(2026, 1, 10, 23, 30).getTime();
check("dayKey format", /^\d{4}-\d{2}-\d{2}$/.test(S.dayKey(dayTs)), S.dayKey(dayTs));
check("yesterday of 2026-02-10", S.yesterdayKey(dayTs) === "2026-02-09", S.yesterdayKey(dayTs));
check("month boundary", S.yesterdayKey(new Date(2026, 2, 1, 9).getTime()) === "2026-02-28");

console.log("\nFile System API detection");
check("unsupported in this sandbox", S.supportsFileSystem() === false);

console.log(failures ? "\n" + failures + " check(s) FAILED\n" : "\nAll checks passed.\n");
process.exit(failures ? 1 : 0);
