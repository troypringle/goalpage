/* ==========================================================================
   GoalPage — storage.js
   No-login, no-server persistence. Nothing is ever sent anywhere: every
   visitor's setup lives in their own browser.

   Two layers, and that is all:
     1. localStorage      — automatic on every change (the "log back in and
                            everything is there" experience)
     2. Backup / bookmark — one-click .json copy, or the whole setup encoded
                            in a URL, so a cleared browser can be restored

   Everything here is origin-relative and uses no absolute paths, so the same
   files run unchanged from github.io/goalpage, yoursite.com/goalpage or
   yoursite.com/ — see README.
   ========================================================================== */
(function (global) {
  "use strict";

  var KEY = "goalpage.v3";
  var CODE_LEN = 8;
  var CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // no 0/O/1/I
  var LEGACY_KEYS = [];   // v1 boards had different slots — start clean
  var BACKUP_KIND = "goalpage-backup";
  var SLOT_COUNT = 15;

  /* ---------- small utils ---------- */
  function nowMs() { return Date.now(); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  /* Local calendar day key, e.g. "2026-02-14" (local time, not UTC). */
  function dayKey(ts) {
    var d = new Date(ts == null ? nowMs() : ts);
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function yesterdayKey(fromTs) {
    var d = new Date(fromTs == null ? nowMs() : fromTs);
    d.setDate(d.getDate() - 1);
    return dayKey(d.getTime());
  }

  function normUrl(raw) {
    var u = String(raw == null ? "" : raw).trim();
    if (!u) return "";
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u = "https://" + u;
    return u;
  }

  function hostOf(raw) {
    try { return new URL(normUrl(raw)).hostname.replace(/^www\./, ""); } catch (e) { return ""; }
  }

  function isValidUrl(raw) {
    if (!raw) return false;
    try { var u = new URL(normUrl(raw)); return !!u.hostname && u.hostname.indexOf(".") > 0; } catch (e) { return false; }
  }

  /* ---------- slots ----------
     15 slots: 1-9 are the featured traffic sources, 10-15 are the user's own.
     Featured slots keep their title and URL (they are the routine); the user
     can still change the cooldown on every one of them. */
  var FEATURED_COUNT = 9;
  var CUSTOM_START = 10;      // 1-based slot number of the first custom slot

  function blankTask() {
    return { title: "", url: "", cooldownHours: 24, lastDone: null, locked: false };
  }

  function featuredTask(site) {
    return { title: site.title, url: site.url, cooldownHours: site.cooldownHours, lastDone: null, locked: true };
  }

  function sanitizeTask(raw) {
    var t = raw && typeof raw === "object" ? raw : {};
    var hours = Number(t.cooldownHours);
    if (!isFinite(hours) || hours <= 0) hours = 24;
    var lastDone = Number(t.lastDone);
    return {
      title: typeof t.title === "string" ? t.title.slice(0, 90) : "",
      url: typeof t.url === "string" ? t.url.slice(0, 500) : "",
      /* where a non-member joins the site (your affiliate link) */
      affUrl: typeof t.affUrl === "string" ? t.affUrl.slice(0, 500) : "",
      /* a short note shown under the title, like a bookmark card */
      blurb: typeof t.blurb === "string" ? t.blurb.slice(0, 160) : "",
      cooldownHours: clamp(hours, 1, 24 * 365),
      lastDone: isFinite(lastDone) && lastDone > 0 ? lastDone : null,
      locked: !!t.locked
    };
  }

  function sanitizeTasks(list) {
    var out = [];
    var arr = Array.isArray(list) ? list : [];
    for (var i = 0; i < SLOT_COUNT; i++) out.push(sanitizeTask(arr[i]));
    return out;
  }

  function sanitizeStreak(raw) {
    var s = raw && typeof raw === "object" ? raw : {};
    var count = Number(s.count);
    var lastFullDay = typeof s.lastFullDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.lastFullDay)
      ? s.lastFullDay : null;
    return { count: isFinite(count) && count > 0 ? Math.floor(count) : 0, lastFullDay: lastFullDay };
  }

  function sanitizeAlarm(raw) {
    var a = raw && typeof raw === "object" ? raw : {};
    var t = typeof a.time === "string" && /^\d{2}:\d{2}$/.test(a.time) ? a.time : "09:00";
    return {
      enabled: !!a.enabled,
      time: t,
      message: typeof a.message === "string" && a.message.trim()
        ? a.message.slice(0, 160)
        : "Time to take action — your goals won't hit themselves.",
      lastFiredDay: typeof a.lastFiredDay === "string" ? a.lastFiredDay : null
    };
  }

  /* ---------- defaults ---------- */
  function defaultTasks(featuredSites) {
    var out = [];
    for (var i = 0; i < SLOT_COUNT; i++) {
      if (i < FEATURED_COUNT) {
        var site = (featuredSites && featuredSites[i]) || { title: "Traffic Site " + (i + 1), url: "", cooldownHours: 24 };
        out.push(featuredTask(site));
      } else {
        out.push(blankTask());
      }
    }
    return out;
  }

  function emptyState(featuredSites) {
    return {
      version: 2,
      app: "GoalPage",
      tasks: defaultTasks(featuredSites),
      streak: { count: 0, lastFullDay: null },
      muted: false,
      lightOn: true,
      hintsOn: true,
      alarm: sanitizeAlarm(null),
      savedAt: nowMs()
    };
  }

  /* Accepts a state object or a backup file. */
  function normalizeState(raw, featuredSites) {
    var src = raw && typeof raw === "object" ? raw : {};
    if (src.data && typeof src.data === "object" && Array.isArray(src.data.tasks)) src = src.data;
    var base = emptyState(featuredSites);
    return {
      version: 2,
      app: "GoalPage",
      tasks: Array.isArray(src.tasks) ? sanitizeTasks(src.tasks) : base.tasks,
      streak: sanitizeStreak(src.streak),
      muted: !!src.muted,
      lightOn: src.lightOn !== false,
      alarm: sanitizeAlarm(src.alarm),
      code: typeof src.code === "string" && src.code.length === CODE_LEN ? src.code : null,
      savedAt: nowMs()
    };
  }

  /* ---------- task maths ---------- */
  function isFilled(task) {
    return !!(task && (String(task.title).trim() || String(task.url).trim()));
  }

  function nextDueAt(task) {
    return (task.lastDone || 0) + task.cooldownHours * 3600000;
  }

  function isReady(task, at) {
    var t = at == null ? nowMs() : at;
    return isFilled(task) && nextDueAt(task) <= t;
  }

  function isCompleted(task, at) {
    var t = at == null ? nowMs() : at;
    return isFilled(task) && nextDueAt(task) > t;
  }

  function progress(tasks, at) {
    var t = at == null ? nowMs() : at;
    var done = 0, ready = 0, empty = 0;
    for (var i = 0; i < tasks.length; i++) {
      var task = tasks[i];
      if (!isFilled(task)) { empty++; continue; }
      if (nextDueAt(task) > t) done++;
      else ready++;
    }
    var total = done + ready;
    return {
      done: done,
      ready: ready,
      waiting: ready,
      empty: empty,
      total: total,
      pct: total > 0 ? Math.round((done / total) * 100) : 0
    };
  }

  /* ---------- localStorage ---------- */
  function hasLocalStorage() {
    try {
      var k = "__goalpage_test__";
      localStorage.setItem(k, "1");
      localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  }

  function readLocal(featuredSites) {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.tasks)) return normalizeState(parsed, featuredSites);
      }
      for (var i = 0; i < LEGACY_KEYS.length; i++) {
        var old = localStorage.getItem(LEGACY_KEYS[i]);
        if (!old) continue;
        var prev = JSON.parse(old);
        if (prev && Array.isArray(prev.tasks)) {
          var migrated = normalizeState(prev, featuredSites);
          writeLocal(migrated);
          return migrated;
        }
      }
      return null;
    } catch (e) { return null; }
  }

  function writeLocal(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) { return false; }
  }

  /* ---------- bookmark link (#data=base64) ----------
     The setup only: no completion timers, no streak, so a link can be shared
     and still restores exactly what the user configured. */
  function toBase64Url(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function fromBase64Url(b64) {
    var s = String(b64).replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function encodeShareable(state) {
    return toBase64Url(JSON.stringify({
      v: 2,
      t: state.tasks.map(function (t) { return [String(t.title || ""), String(t.url || ""), t.cooldownHours, String(t.affUrl || ""), String(t.blurb || "")]; })
    }));
  }

  function decodeShareable(hash, featuredSites) {
    var h = String(hash || "").replace(/^#/, "");
    var m = h.match(/(?:^|&)data=([^&]+)/);
    if (!m) return null;
    try {
      var payload = JSON.parse(fromBase64Url(decodeURIComponent(m[1])));
      var rows = Array.isArray(payload && payload.t) ? payload.t : [];
      var tasks = [];
      for (var i = 0; i < SLOT_COUNT; i++) {
        var r = rows[i];
        if (r) {
          tasks.push(sanitizeTask({
            title: r[0],
            url: r[1],
            cooldownHours: r[2],
            affUrl: r[3],
            blurb: r[4],
            locked: i < FEATURED_COUNT
          }));
        } else {
          tasks.push(i < FEATURED_COUNT
            ? featuredTask(featuredSites[i] || { title: "Traffic Site " + (i + 1), url: "", cooldownHours: 24 })
            : blankTask());
        }
      }
      return tasks;
    } catch (e) { return null; }
  }

  /* Origin-relative on purpose: the same code works on github.io, your own
     domain, a subfolder, or a local file. */
  function newCode() {
    var out = "";
    var buf = new Uint8Array(CODE_LEN);
    if (global.crypto && global.crypto.getRandomValues) global.crypto.getRandomValues(buf);
    else for (var j = 0; j < CODE_LEN; j++) buf[j] = Math.floor(Math.random() * 256);
    for (var i = 0; i < CODE_LEN; i++) out += CODE_ALPHABET.charAt(buf[i] % CODE_ALPHABET.length);
    return out;
  }

  function boardCode(state) {
    if (state && typeof state.code === "string" && state.code.length === CODE_LEN) return state.code;
    return newCode();
  }

  /* A short, memorable link: the origin already belongs to this site, so the
     hash only carries an 8-character board code. */
  function boardUrl(state) {
    return location.origin + location.pathname + "#b=" + boardCode(state);
  }

  function readCodeFromHash(hash) {
    var m = String(hash || "").replace(/^#/, "").match(/(?:^|&)(?:b|code)=([A-Za-z0-9]{4,16})/);
    return m ? m[1].toUpperCase() : null;
  }

  /* ---------- backup file ---------- */
  function backupPayload(state) {
    return {
      kind: BACKUP_KIND,
      app: "GoalPage",
      by: "Troy Pringle",
      version: 2,
      exportedAt: new Date(nowMs()).toISOString(),
      tasks: clone(state.tasks),
      streak: clone(state.streak),
      muted: !!state.muted,
      lightOn: state.lightOn !== false,
      alarm: clone(state.alarm),
      code: boardCode(state)
    };
  }

  function fileStamp() {
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + "-" + pad2(d.getHours()) + pad2(d.getMinutes());
  }

  function parseImport(text) {
    var data = JSON.parse(String(text));
    var tasks;
    if (Array.isArray(data)) tasks = sanitizeTasks(data);
    else if (data && Array.isArray(data.tasks)) tasks = sanitizeTasks(data.tasks);
    else throw new Error("This file has no task list.");
    return {
      tasks: tasks,
      streak: sanitizeStreak(data && data.streak),
      muted: !!(data && data.muted),
      lightOn: !(data && data.lightOn === false),
      alarm: sanitizeAlarm(data && data.alarm),
      code: typeof (data && data.code) === "string" && data.code.length === CODE_LEN ? data.code : null
    };
  }

  function downloadJson(obj, filename) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }

  /* ---------- public API ---------- */
  global.GoalPageStorage = {
    SLOT_COUNT: SLOT_COUNT,
    FEATURED_COUNT: FEATURED_COUNT,
    CUSTOM_START: CUSTOM_START,
    STORAGE_KEY: KEY,

    emptyState: emptyState,
    defaultTasks: defaultTasks,
    blankTask: blankTask,
    featuredTask: featuredTask,
    normalizeState: normalizeState,
    sanitizeTask: sanitizeTask,
    clone: clone,

    hasLocalStorage: hasLocalStorage,
    readLocal: readLocal,
    writeLocal: writeLocal,

    isFilled: isFilled,
    isReady: isReady,
    isCompleted: isCompleted,
    nextDueAt: nextDueAt,
    progress: progress,
    dayKey: dayKey,
    yesterdayKey: yesterdayKey,

    normUrl: normUrl,
    hostOf: hostOf,
    isValidUrl: isValidUrl,

    encodeShareable: encodeShareable,
    decodeShareable: decodeShareable,
    boardUrl: boardUrl,
    boardCode: boardCode,
    newCode: newCode,
    readCodeFromHash: readCodeFromHash,
    CODE_LEN: CODE_LEN,

    backupPayload: backupPayload,
    parseImport: parseImport,
    downloadJson: downloadJson,
    fileStamp: fileStamp
  };
})(window);
