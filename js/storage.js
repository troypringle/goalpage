/* ==========================================================================
   GoalPage — storage.js
   Client-side persistence engine. No backend, no accounts, nothing sent
   anywhere: everything stays on the visitor's own computer.

   Layers, from most to least durable:
     1. localStorage            — automatic, every change (baseline)
     2. Linked PC file          — File System Access API, silent background writes
     3. Downloaded backup .json — manual, for browsers without the FS API
     4. Bookmark link (#data=)  — setup only, survives browser storage wipes
     5. Team template .json     — tasks + timers, no personal completion data
   ========================================================================== */
(function (global) {
  "use strict";

  var KEY = "goalpage.v1";
  var FILE_NAME = "goalpage-save.json";
  var TEMPLATE_KIND = "goalpage-team-template";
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

  /* ---------- task model ---------- */
  var DEFAULT_TASKS = [
    { title: "Send email on Herculist", url: "https://herculist.com", cooldownHours: 12 },
    { title: "Send email on LeadsLeap to current leads", url: "https://leadsleap.com", cooldownHours: 24 }
  ];

  function blankTask() {
    return { title: "", url: "", cooldownHours: 24, lastDone: null };
  }

  function defaultTasks() {
    var out = [];
    for (var i = 0; i < SLOT_COUNT; i++) {
      var d = DEFAULT_TASKS[i];
      out.push(d
        ? { title: d.title, url: d.url, cooldownHours: d.cooldownHours, lastDone: null }
        : blankTask());
    }
    return out;
  }

  function sanitizeTask(raw) {
    var t = raw && typeof raw === "object" ? raw : {};
    var hours = Number(t.cooldownHours);
    if (!isFinite(hours) || hours <= 0) hours = 24;
    var lastDone = Number(t.lastDone);
    return {
      title: typeof t.title === "string" ? t.title.slice(0, 90) : "",
      url: typeof t.url === "string" ? t.url.slice(0, 500) : "",
      cooldownHours: clamp(hours, 1, 24 * 365),
      lastDone: isFinite(lastDone) && lastDone > 0 ? lastDone : null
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
    return {
      count: isFinite(count) && count > 0 ? Math.floor(count) : 0,
      lastFullDay: lastFullDay
    };
  }

  function emptyState() {
    return {
      version: 1,
      app: "GoalPage",
      tasks: defaultTasks(),
      streak: { count: 0, lastFullDay: null },
      muted: false,
      savedAt: nowMs()
    };
  }

  /* Accepts a state object, a backup file, or a team template. */
  function normalizeState(raw) {
    var src = raw && typeof raw === "object" ? raw : {};
    if (src.data && typeof src.data === "object" && Array.isArray(src.data.tasks)) src = src.data;
    var base = emptyState();
    return {
      version: 1,
      app: "GoalPage",
      tasks: Array.isArray(src.tasks) ? sanitizeTasks(src.tasks) : base.tasks,
      streak: sanitizeStreak(src.streak),
      muted: !!src.muted,
      savedAt: nowMs()
    };
  }

  /* ---------- task maths (shared by app.js) ---------- */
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
      else ready++;   // never opened yet, or its cooldown has run out
    }
    var total = done + ready;
    var pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done: done, ready: ready, waiting: ready, empty: empty, total: total, pct: pct };
  }

  /* ---------- localStorage layer ---------- */
  function hasLocalStorage() {
    try {
      var k = "__goalpage_test__";
      localStorage.setItem(k, "1");
      localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  }

  function readLocal() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.tasks)) return null;
      return normalizeState(parsed);
    } catch (e) { return null; }
  }

  function writeLocal(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- URL hash layer (#data=base64) ---------- */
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

  /* Only the setup travels in a link — no personal completion timers. */
  function encodeShareable(state) {
    var payload = {
      v: 1,
      t: state.tasks.map(function (t) {
        return [String(t.title || ""), String(t.url || ""), t.cooldownHours];
      })
    };
    return toBase64Url(JSON.stringify(payload));
  }

  function decodeShareable(hash) {
    var h = String(hash || "").replace(/^#/, "");
    var m = h.match(/(?:^|&)data=([^&]+)/);
    if (!m) return null;
    try {
      var payload = JSON.parse(fromBase64Url(decodeURIComponent(m[1])));
      var rows = Array.isArray(payload && payload.t) ? payload.t : [];
      var tasks = [];
      for (var i = 0; i < SLOT_COUNT; i++) {
        var r = rows[i];
        tasks.push(r
          ? sanitizeTask({ title: r[0], url: r[1], cooldownHours: r[2], lastDone: null })
          : blankTask());
      }
      return tasks;
    } catch (e) { return null; }
  }

  function bookmarkUrl(state) {
    var base = location.origin + location.pathname;
    return base + "#data=" + encodeShareable(state);
  }

  /* ---------- file payloads ---------- */
  function backupPayload(state) {
    return {
      kind: BACKUP_KIND,
      app: "GoalPage",
      by: "Troy Pringle",
      version: 1,
      exportedAt: new Date(nowMs()).toISOString(),
      tasks: clone(state.tasks),
      streak: clone(state.streak),
      muted: !!state.muted
    };
  }

  function templatePayload(state) {
    return {
      kind: TEMPLATE_KIND,
      app: "GoalPage",
      by: "Troy Pringle",
      version: 1,
      exportedAt: new Date(nowMs()).toISOString(),
      tasks: state.tasks.map(function (t) {
        return { title: t.title, url: t.url, cooldownHours: t.cooldownHours };
      })
    };
  }

  function fileStamp() {
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + "-" + pad2(d.getHours()) + pad2(d.getMinutes());
  }

  /* Parse any GoalPage JSON the user picks. Throws on junk. */
  function parseImport(text) {
    var data = JSON.parse(String(text));
    var kind = data && data.kind;
    var tasks;
    if (Array.isArray(data)) tasks = sanitizeTasks(data);
    else if (data && Array.isArray(data.tasks)) tasks = sanitizeTasks(data.tasks);
    else throw new Error("This file has no task list.");

    var isTemplate = kind === TEMPLATE_KIND;
    if (isTemplate) {
      // A team template never carries personal completion state.
      tasks = tasks.map(function (t) { return { title: t.title, url: t.url, cooldownHours: t.cooldownHours, lastDone: null }; });
    }
    return {
      kind: isTemplate ? "template" : "backup",
      tasks: tasks,
      streak: isTemplate ? { count: 0, lastFullDay: null } : sanitizeStreak(data && data.streak),
      muted: isTemplate ? false : !!(data && data.muted)
    };
  }

  /* ---------- File System Access API ---------- */
  function supportsFileSystem() {
    return typeof global.showSaveFilePicker === "function" && typeof global.showOpenFilePicker === "function";
  }

  var PICKER_TYPES = [{
    description: "GoalPage save file",
    accept: { "application/json": [".json"] }
  }];

  /* Kept in memory only — the browser remembers the permission itself. */
  var fileHandle = null;
  var fileTimer = null;
  var filePending = null;
  var listeners = [];

  function emit(evt) {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](evt); } catch (e) { /* a bad listener must not break saving */ }
    }
  }

  function onChange(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  function fileName() {
    return fileHandle ? fileHandle.name : "";
  }

  async function ensurePermission(handle, write) {
    if (!handle || typeof handle.queryPermission !== "function") return true;
    var opts = { mode: write ? "readwrite" : "read" };
    if ((await handle.queryPermission(opts)) === "granted") return true;
    return (await handle.requestPermission(opts)) === "granted";
  }

  async function writeFile(state) {
    if (!fileHandle) return;
    try {
      if (!(await ensurePermission(fileHandle, true))) {
        emit({ type: "file-error", message: "Permission to write the save file was declined." });
        return;
      }
      var w = await fileHandle.createWritable();
      await w.write(JSON.stringify(backupPayload(state), null, 2));
      await w.close();
      emit({ type: "file-saved", name: fileHandle.name, at: nowMs() });
    } catch (e) {
      emit({ type: "file-error", message: (e && e.message) || "Could not write the save file." });
    }
  }

  /* Debounced: many quick edits (e.g. ticking several tasks) = one write. */
  function queueFileWrite(state) {
    if (!fileHandle) return;
    filePending = state;
    clearTimeout(fileTimer);
    emit({ type: "file-saving", name: fileHandle.name });
    fileTimer = setTimeout(function () {
      var s = filePending;
      filePending = null;
      if (s) writeFile(s);
    }, 350);
  }

  async function linkFile(state) {
    if (!supportsFileSystem()) throw new Error("This browser cannot auto-save to a file.");
    var handle = await global.showSaveFilePicker({
      suggestedName: FILE_NAME,
      types: PICKER_TYPES,
      excludeAcceptAllOption: false
    });
    fileHandle = handle;
    await writeFile(state);
    emit({ type: "file-linked", name: handle.name });
    return handle.name;
  }

  async function loadFile() {
    if (!supportsFileSystem()) throw new Error("This browser cannot open a file directly.");
    var handles = await global.showOpenFilePicker({ types: PICKER_TYPES, multiple: false });
    var handle = handles[0];
    if (!handle) throw new Error("No file chosen.");
    if (!(await ensurePermission(handle, true))) throw new Error("Read permission was declined.");
    var file = await handle.getFile();
    var parsed = parseImport(await file.text());
    fileHandle = handle;
    emit({ type: "file-linked", name: handle.name });
    return parsed;
  }

  function unlinkFile() {
    fileHandle = null;
    clearTimeout(fileTimer);
    filePending = null;
    emit({ type: "file-unlinked" });
  }

  function linkedFileName() { return fileName(); }

  /* ---------- manual download (fallback path) ---------- */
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
    STORAGE_KEY: KEY,

    // state
    emptyState: emptyState,
    defaultTasks: defaultTasks,
    blankTask: blankTask,
    normalizeState: normalizeState,
    sanitizeTask: sanitizeTask,
    clone: clone,

    // local layer
    hasLocalStorage: hasLocalStorage,
    readLocal: readLocal,
    writeLocal: writeLocal,

    // maths
    isFilled: isFilled,
    isReady: isReady,
    isCompleted: isCompleted,
    nextDueAt: nextDueAt,
    progress: progress,
    dayKey: dayKey,
    yesterdayKey: yesterdayKey,

    // urls
    normUrl: normUrl,
    hostOf: hostOf,
    isValidUrl: isValidUrl,

    // share / bookmark
    encodeShareable: encodeShareable,
    decodeShareable: decodeShareable,
    bookmarkUrl: bookmarkUrl,

    // files
    backupPayload: backupPayload,
    templatePayload: templatePayload,
    parseImport: parseImport,
    downloadJson: downloadJson,
    fileStamp: fileStamp,

    // File System Access API
    supportsFileSystem: supportsFileSystem,
    linkFile: linkFile,
    loadFile: loadFile,
    unlinkFile: unlinkFile,
    linkedFileName: linkedFileName,
    queueFileWrite: queueFileWrite,
    onChange: onChange
  };
})(window);
