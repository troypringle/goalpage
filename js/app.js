/* ==========================================================================
   GoalPage — app.js
   15 task slots · live cooldown timers · streak maths · progress header ·
   confetti + Web Audio chime on 100% · wiring for the storage engine.
   ========================================================================== */
(function () {
  "use strict";

  var S = window.GoalPageStorage;
  var SLOTS = S.SLOT_COUNT;
  var HOUR = 3600000;
  var TICK_MS = 1000;

  /* ---------- dom ---------- */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var el = {
    list: $("#taskList"),
    progressMsg: $("#progressMsg"),
    progressPct: $("#progressPct"),
    progressBar: $("#progressBar"),
    progressFill: $("#progressFill"),
    statDone: $("#statDone"),
    statReady: $("#statReady"),
    statWaiting: $("#statWaiting"),
    statEmpty: $("#statEmpty"),
    streakCount: $("#streakCount"),
    streakBadge: $("#streakBadge"),
    soundToggle: $("#soundToggle"),
    soundIcon: $("#soundIcon"),
    openAll: $("#openAllBtn"),
    resetDay: $("#resetDayBtn"),
    startOver: $("#startOverBtn"),

    saveBadge: $("#saveBadge"),
    saveHint: $("#saveHint"),
    fallbackNote: $("#fallbackNote"),
    linkFile: $("#linkFileBtn"),
    loadFile: $("#loadFileBtn"),
    unlinkFile: $("#unlinkFileBtn"),
    download: $("#downloadBtn"),
    restore: $("#restoreBtn"),
    bookmark: $("#bookmarkBtn"),
    exportTemplate: $("#exportTemplateBtn"),
    importTemplate: $("#importTemplateBtn"),
    fileInput: $("#fileInput"),

    scrim: $("#scrim"),
    modalEyebrow: $("#modalEyebrow"),
    modalTitle: $("#modalTitle"),
    modalClose: $("#modalClose"),
    modalCancel: $("#modalCancel"),
    modalSave: $("#modalSave"),
    clearSlot: $("#clearSlotBtn"),
    form: $("#taskForm"),
    fTitle: $("#fTitle"),
    fUrl: $("#fUrl"),
    fPreset: $("#fPreset"),
    customTimer: $("#customTimer"),
    fEvery: $("#fEvery"),
    fUnit: $("#fUnit"),
    timerPreview: $("#timerPreview"),

    toast: $("#toast"),
    confetti: $("#confetti")
  };

  /* ---------- state ---------- */
  var state = null;
  var filter = "all";
  var editingIndex = -1;
  var lastFocused = null;
  var undoStack = [];            // { index, prevLastDone }
  var celebratedAt = 0;          // avoids double-firing the 100% party
  var importMode = "backup";     // "backup" | "template"
  var soundCtx = null;

  /* ======================================================================
     Persistence
     ====================================================================== */
  function persist(opts) {
    state.savedAt = Date.now();
    var ok = S.writeLocal(state);
    S.queueFileWrite(state);
    if (opts && opts.warn && !ok) {
      toast("This browser blocked local saving — use Download PC Backup.", "bad");
    }
  }

  function setSaveBadge(mode, text) {
    el.saveBadge.dataset.state = mode;
    el.saveBadge.textContent = text;
  }

  function renderSaveState() {
    var supports = S.supportsFileSystem();
    var linked = !!S.linkedFileName();

    el.linkFile.hidden = !supports;
    el.loadFile.hidden = !supports;
    el.unlinkFile.hidden = !(supports && linked);
    el.fallbackNote.hidden = supports;

    if (linked) {
      setSaveBadge("pc", "✓ Auto-Saved to PC");
      el.saveHint.textContent = "Live auto-save is on: " + S.linkedFileName() +
        " is updated in the background after every change.";
    } else if (supports) {
      setSaveBadge("local", "Saved in this browser");
      el.saveHint.textContent = "Click “Link PC Save File” to also keep a live copy on your computer.";
    } else {
      setSaveBadge("local", "Saved in this browser");
      el.saveHint.textContent = "Tip: press “Copy Personal Bookmark Link” and bookmark it as a spare copy of your setup.";
    }
  }

  S.onChange(function (evt) {
    if (evt.type === "file-saving") setSaveBadge("saving", "Saving to PC…");
    else if (evt.type === "file-saved") { setSaveBadge("pc", "✓ Auto-Saved to PC"); renderSaveState(); }
    else if (evt.type === "file-linked") renderSaveState();
    else if (evt.type === "file-unlinked") renderSaveState();
    else if (evt.type === "file-error") {
      setSaveBadge("error", "PC save failed");
      toast(evt.message || "Could not write the PC save file.", "bad");
    }
  });

  /* ======================================================================
     Time helpers
     ====================================================================== */
  function fmtDuration(ms) {
    if (ms <= 0) return "now";
    var totalMin = Math.ceil(ms / 60000);
    if (totalMin < 60) return totalMin + "m";
    var h = Math.floor(totalMin / 60);
    var m = totalMin % 60;
    if (h < 24) return m ? h + "h " + m + "m" : h + "h";
    var d = Math.floor(h / 24);
    var rh = h % 24;
    return rh ? d + "d " + rh + "h" : d + "d";
  }

  function fmtCooldown(hours) {
    if (hours % 24 === 0) return hours === 24 ? "Every 24 hours / Daily" : "Every " + (hours / 24) + " days";
    return "Every " + hours + " hours";
  }

  function fmtClock(ts) {
    return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function esc(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ======================================================================
     Streak
     ====================================================================== */
  /* Called every time the board is 100% (done > 0 and nothing ready).
     Counts at most once per calendar day; a missed day breaks the chain. */
  function touchStreak(isFull) {
    if (!isFull) return;
    var today = S.dayKey();
    var st = state.streak;
    if (st.lastFullDay === today) return;

    if (st.lastFullDay === S.yesterdayKey()) st.count = (st.count || 0) + 1;
    else st.count = 1;

    st.lastFullDay = today;
    persist();
    renderStreak(true);
  }

  function streakIsBroken() {
    var st = state.streak;
    if (!st.count) return false;
    if (!st.lastFullDay) return true;
    return st.lastFullDay !== S.dayKey() && st.lastFullDay !== S.yesterdayKey();
  }

  function renderStreak(pop) {
    var st = state.streak;
    var display = streakIsBroken() ? 0 : (st.count || 0);
    el.streakCount.textContent = String(display);
    el.streakBadge.title = display > 0
      ? display + " day" + (display === 1 ? "" : "s") + " in a row at 100%. Miss a day and it starts again."
      : "Hit 100% of today's goals to start your streak.";
    if (pop) {
      el.streakBadge.classList.remove("is-pop");
      void el.streakBadge.offsetWidth;
      el.streakBadge.classList.add("is-pop");
    }
  }

  /* ======================================================================
     Rendering
     ====================================================================== */
  function taskRow(task, index, at) {
    var filled = S.isFilled(task);
    var ready = S.isReady(task, at);
    var done = S.isCompleted(task, at);
    var num = index + 1;

    if (!filled) {
      return '<li class="task" data-state="empty" data-index="' + index + '">' +
        '<span class="task-num">' + num + '</span>' +
        '<div class="task-body">' +
          '<p class="task-title">Click Edit to add task &amp; link</p>' +
        '</div>' +
        '<div class="task-actions">' +
          '<button class="btn btn-ghost" type="button" data-action="edit" data-index="' + index + '">Edit</button>' +
        '</div>' +
      '</li>';
    }

    var host = S.hostOf(task.url);
    var due = S.nextDueAt(task);
    var timerText, timerClass, goLabel, goVariant;

    if (done) {
      timerText = "Resets in " + fmtDuration(due - at) + " · " + fmtClock(due);
      timerClass = "is-done";
      goLabel = "Open again";
      goVariant = "done";
    } else {
      timerText = task.lastDone ? "Cooldown finished — ready" : "Ready now";
      timerClass = "is-ready";
      goLabel = "Open &amp; complete";
      goVariant = "ready";
    }

    var hasUrl = !!S.normUrl(task.url);

    return '<li class="task" data-state="' + (done ? "done" : "ready") + '" data-index="' + index + '">' +
      '<span class="task-num">' + num + '</span>' +
      '<div class="task-body">' +
        '<p class="task-title" title="' + esc(task.title) + '">' +
          (done ? '<span class="check" aria-hidden="true">✓</span> ' : "") + esc(task.title) +
        '</p>' +
        '<p class="task-meta">' +
          '<span class="timer ' + timerClass + '" data-timer="' + index + '">' + timerText + '</span>' +
          '<span class="sep">·</span><span>' + fmtCooldown(task.cooldownHours) + '</span>' +
          (host ? '<span class="sep">·</span><span class="task-host" title="' + esc(S.normUrl(task.url)) + '">' + esc(host) + '</span>' : "") +
        '</p>' +
      '</div>' +
      '<div class="task-actions">' +
        '<button class="task-go" type="button" data-action="go" data-index="' + index + '" data-variant="' +
          (hasUrl ? goVariant : "missing") + '">' + (hasUrl ? goLabel : "Add link") + ' ↗</button>' +
        (done
          ? '<button class="task-icon undo" type="button" data-action="undo" data-index="' + index +
            '" title="Undo — mark as not done" aria-label="Undo task ' + num + '">↺</button>'
          : "") +
        '<button class="task-icon" type="button" data-action="edit" data-index="' + index +
          '" title="Edit task" aria-label="Edit task ' + num + '">✎</button>' +
      '</div>' +
    '</li>';
  }

  function matchesFilter(task, at) {
    if (filter === "all") return true;
    var filled = S.isFilled(task);
    if (filter === "empty") return !filled;
    if (filter === "ready") return filled && S.isReady(task, at);
    if (filter === "done") return filled && S.isCompleted(task, at);
    return true;
  }

  function renderTasks(at) {
    var rows = [];
    for (var i = 0; i < state.tasks.length; i++) {
      if (matchesFilter(state.tasks[i], at)) rows.push(taskRow(state.tasks[i], i, at));
    }
    el.list.innerHTML = rows.length
      ? rows.join("")
      : '<li class="task-empty-note">Nothing in this view — switch to “All 15”.</li>';
  }

  function renderProgress(at) {
    var p = S.progress(state.tasks, at);

    if (p.done === 0) {
      el.progressMsg.textContent = "0% completed today.";
      el.progressMsg.classList.remove("is-active");
    } else if (p.pct >= 100) {
      el.progressMsg.textContent = "Wow, great job! You have done 100% of your goals today. 🔥";
      el.progressMsg.classList.add("is-active");
    } else {
      el.progressMsg.textContent = "Wow, great job! You have done " + p.pct + "% of your goals today.";
      el.progressMsg.classList.add("is-active");
    }

    el.progressPct.innerHTML = p.pct + "<small>%</small>";
    el.progressPct.classList.toggle("is-active", p.done > 0);
    el.progressFill.style.width = p.pct + "%";
    el.progressBar.setAttribute("aria-valuenow", String(p.pct));

    el.statDone.textContent = p.done;
    el.statReady.textContent = p.ready;
    el.statWaiting.textContent = p.waiting;
    el.statEmpty.textContent = p.empty;

    el.openAll.disabled = p.ready === 0;

    return p;
  }

  function render(at) {
    at = at || Date.now();
    var p = renderProgress(at);
    renderTasks(at);
    renderStreak(false);
    return p;
  }

  /* Live timers: update text in place so the list never flickers. */
  function tick() {
    var at = Date.now();
    var p = S.progress(state.tasks, at);

    var becameReady = false;
    for (var i = 0; i < state.tasks.length; i++) {
      var task = state.tasks[i];
      var node = el.list.querySelector('[data-timer="' + i + '"]');
      if (!node) continue;
      if (S.isCompleted(task, at)) {
        var due = S.nextDueAt(task);
        node.textContent = "Resets in " + fmtDuration(due - at) + " · " + fmtClock(due);
        node.classList.add("is-done");
        node.classList.remove("is-ready");
      } else if (node.classList.contains("is-done")) {
        becameReady = true;
      }
    }

    if (becameReady) render(at);          // flip purple back on
    else {
      renderProgress(at);
      if (p.done > 0 && p.pct >= 100) touchStreak(true);
    }
  }

  /* ======================================================================
     Actions
     ====================================================================== */
  function completeTask(index, opts) {
    var task = state.tasks[index];
    if (!task || !S.isFilled(task)) return;

    undoStack.push({ index: index, prevLastDone: task.lastDone });
    if (undoStack.length > 30) undoStack.shift();

    task.lastDone = Date.now();
    persist();

    var p = render();
    checkCelebration(p);

    if (!opts || !opts.silent) {
      toast("✓ Marked complete — resets in " + fmtDuration(task.cooldownHours * HOUR) + ".", "good");
    }
  }

  function launch(index) {
    var task = state.tasks[index];
    if (!task) return;

    var url = S.normUrl(task.url);
    if (!url) {
      toast("Add a destination link for this task first.", "bad");
      openEditor(index);
      return;
    }
    if (!S.isValidUrl(url)) {
      toast("That link doesn’t look like a web address.", "bad");
      openEditor(index);
      return;
    }

    var win = window.open(url, "_blank", "noopener,noreferrer");
    if (win) { try { win.opener = null; } catch (e) {} }
    else toast("Your browser blocked the new tab — allow pop-ups for GoalPage.", "bad");

    completeTask(index);
  }

  function undoTask(index) {
    var task = state.tasks[index];
    if (!task) return;
    var entry = null;
    for (var i = undoStack.length - 1; i >= 0; i--) {
      if (undoStack[i].index === index) { entry = undoStack.splice(i, 1)[0]; break; }
    }
    task.lastDone = entry ? entry.prevLastDone : null;
    persist();
    render();
    toast("↺ Undone — back to ready.", "");
  }

  function openAllReady() {
    var at = Date.now();
    var ready = [];
    for (var i = 0; i < state.tasks.length; i++) if (S.isReady(state.tasks[i], at)) ready.push(i);
    if (!ready.length) { toast("Nothing is ready right now.", ""); return; }

    var blocked = 0;
    ready.forEach(function (i) {
      var url = S.normUrl(state.tasks[i].url);
      if (!url) return;
      var w = window.open(url, "_blank", "noopener,noreferrer");
      if (w) { try { w.opener = null; } catch (e) {} } else blocked++;
      completeTask(i, { silent: true });
    });
    toast(blocked
      ? "Opened what the browser allowed — allow pop-ups to open them all."
      : "Opened " + ready.length + " task" + (ready.length === 1 ? "" : "s") + " in new tabs.", blocked ? "bad" : "good");
  }

  function startOver() {
    if (!confirm("Start over? This clears all 15 slots (titles, links and timers) and puts back the two example tasks.")) return;
    state.tasks = S.defaultTasks();
    state.streak = { count: 0, lastFullDay: null };
    undoStack = [];
    celebratedAt = 0;
    persist();
    render();
    toast("Back to a fresh GoalPage with the two example tasks.", "good");
  }

  function resetDay() {
    var any = state.tasks.some(function (t) { return !!t.lastDone; });
    if (!any) { toast("Nothing to reset today.", ""); return; }
    if (!confirm("Clear today’s completions on all 15 slots? Titles, links and timers stay.")) return;
    state.tasks.forEach(function (t) { t.lastDone = null; });
    undoStack = [];
    celebratedAt = 0;
    persist();
    render();
    toast("Day reset — every filled task is ready again.", "");
  }

  /* ======================================================================
     Editor
     ====================================================================== */
  function setPresetUI(hours) {
    var known = ["12", "24", "72", "168"];
    if (known.indexOf(String(hours)) >= 0) {
      el.fPreset.value = String(hours);
      el.customTimer.hidden = true;
    } else {
      el.fPreset.value = "custom";
      el.customTimer.hidden = false;
      var isDays = hours % 24 === 0;
      el.fUnit.value = isDays ? "days" : "hours";
      el.fEvery.value = isDays ? hours / 24 : hours;
    }
    updateTimerPreview();
  }

  function readHours() {
    var v = el.fPreset.value;
    if (v !== "custom") return parseInt(v, 10);
    var n = parseInt(el.fEvery.value, 10);
    if (!isFinite(n) || n < 1) n = 1;
    n = Math.min(n, 999);
    return el.fUnit.value === "days" ? n * 24 : n;
  }

  function updateTimerPreview() {
    var h = readHours();
    el.timerPreview.textContent = "This task becomes ready again " +
      fmtCooldown(h).replace(/^Every /, "every ").replace(" / Daily", "") + " after you complete it.";
  }

  function openEditor(index) {
    editingIndex = index;
    lastFocused = document.activeElement;
    var task = state.tasks[index];

    el.modalEyebrow.textContent = "Priority #" + (index + 1);
    el.modalTitle.textContent = S.isFilled(task) ? "Edit task" : "Add a task";
    el.fTitle.value = task.title || "";
    el.fUrl.value = task.url || "";
    setPresetUI(task.cooldownHours || 24);
    el.clearSlot.hidden = !S.isFilled(task);
    el.scrim.classList.add("is-open");
    document.body.style.overflow = "hidden";
    setTimeout(function () { el.fTitle.focus(); }, 40);
  }

  function closeEditor() {
    el.scrim.classList.remove("is-open");
    document.body.style.overflow = "";
    editingIndex = -1;
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  function saveEditor(event) {
    if (event) event.preventDefault();
    if (editingIndex < 0) return;
    var task = state.tasks[editingIndex];

    var title = el.fTitle.value.trim();
    var rawUrl = el.fUrl.value.trim();

    if (!title && !rawUrl) {
      toast("Add a task title or a link first.", "bad");
      el.fTitle.focus();
      return;
    }
    if (rawUrl && !S.isValidUrl(rawUrl)) {
      toast("That URL doesn’t look right — check it and try again.", "bad");
      el.fUrl.focus();
      return;
    }

    var url = rawUrl ? S.normUrl(rawUrl) : "";
    var hours = readHours();
    var timerChanged = hours !== task.cooldownHours;

    task.title = title || S.hostOf(url);
    task.url = url;
    task.cooldownHours = hours;
    if (timerChanged) task.lastDone = null;   // new timer = clean slate

    persist();
    render();
    closeEditor();
    toast("Priority #" + (editingIndex + 1) + " saved.", "good");
  }

  function clearSlot() {
    if (editingIndex < 0) return;
    var index = editingIndex;
    if (!confirm("Clear Priority #" + (index + 1) + "? Its title, link and timer are removed.")) return;
    state.tasks[index] = S.blankTask();
    persist();
    render();
    closeEditor();
    toast("Slot cleared.", "");
  }

  /* ======================================================================
     Celebration — confetti + Web Audio chime
     ====================================================================== */
  function checkCelebration(p) {
    if (p.done > 0 && p.pct >= 100) {
      touchStreak(true);
      if (Date.now() - celebratedAt > 6000) {
        celebratedAt = Date.now();
        confettiBurst();
        playChime();
        toast("100% — every goal done today. Great job!", "good");
      }
    }
  }

  function playChime() {
    if (state.muted) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      soundCtx = soundCtx || new Ctx();
      if (soundCtx.state === "suspended") soundCtx.resume();

      var t0 = soundCtx.currentTime + 0.02;
      var notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6

      notes.forEach(function (freq, i) {
        var start = t0 + i * 0.11;
        var gain = soundCtx.createGain();
        gain.connect(soundCtx.destination);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

        [1, 2].forEach(function (mult, k) {
          var osc = soundCtx.createOscillator();
          osc.type = k === 0 ? "triangle" : "sine";
          osc.frequency.value = freq * mult;
          var g = k === 0 ? gain : null;
          if (g) { osc.connect(g); }
          else {
            var hg = soundCtx.createGain();
            hg.gain.value = 0.25;
            hg.connect(gain);
            osc.connect(hg);
          }
          osc.start(start);
          osc.stop(start + 0.6);
        });
      });
    } catch (e) { /* audio is a bonus, never an error */ }
  }

  function confettiBurst() {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    var canvas = el.confetti;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = window.innerWidth, h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var colors = ["#39FF14", "#B026FF", "#8CFF5E", "#D77BFF", "#FFFFFF"];
    var pieces = [];
    var count = Math.min(220, Math.round(w / 5));

    for (var i = 0; i < count; i++) {
      pieces.push({
        x: w / 2 + (Math.random() - 0.5) * w * 0.55,
        y: h * 0.32 + (Math.random() - 0.5) * 60,
        vx: (Math.random() - 0.5) * 11,
        vy: -Math.random() * 13 - 3,
        size: 4 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.3,
        color: colors[(Math.random() * colors.length) | 0],
        life: 0,
        ttl: 130 + Math.random() * 70,
        shape: Math.random() < 0.35 ? "circle" : "rect"
      });
    }

    var raf = 0;
    var start = performance.now();

    function frame(now) {
      var elapsed = now - start;
      ctx.clearRect(0, 0, w, h);

      var alive = 0;
      for (var i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        if (p.life > p.ttl) continue;
        alive++;

        p.vy += 0.32;              // gravity
        p.vx *= 0.995;             // drag
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.spin;
        p.life++;

        var alpha = Math.max(0, 1 - p.life / p.ttl);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        ctx.restore();
      }

      if (alive > 0 && elapsed < 5000) {
        raf = requestAnimationFrame(frame);
      } else {
        cancelAnimationFrame(raf);
        ctx.clearRect(0, 0, w, h);
      }
    }
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  function renderSound() {
    el.soundToggle.setAttribute("aria-pressed", String(!state.muted));
    el.soundIcon.textContent = state.muted ? "🔇" : "🔊";
    el.soundToggle.title = state.muted ? "Unmute the 100% celebration chime" : "Mute the 100% celebration chime";
    el.soundToggle.setAttribute("aria-label", el.soundToggle.title);
  }

  /* ======================================================================
     Save & backup wiring
     ====================================================================== */
  function toast(msg, tone) {
    el.toast.textContent = msg;
    el.toast.dataset.tone = tone || "";
    el.toast.classList.add("is-visible");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.toast.classList.remove("is-visible"); }, 2800);
  }

  async function onLinkFile() {
    if (!S.supportsFileSystem()) return;
    try {
      var name = await S.linkFile(state);
      renderSaveState();
      toast("Linked to " + name + " — auto-saving from now on.", "good");
    } catch (e) {
      if (e && (e.name === "AbortError" || e.name === "NotAllowedError")) return;
      toast((e && e.message) || "Could not link that file.", "bad");
    }
  }

  async function onLoadFile() {
    if (!S.supportsFileSystem()) return;
    try {
      var parsed = await S.loadFile();
      applyImport(parsed);
      persist();
      render();
      renderSaveState();
      toast("Loaded from your PC — auto-save resumed.", "good");
    } catch (e) {
      if (e && (e.name === "AbortError" || e.name === "NotAllowedError")) return;
      toast((e && e.message) || "That file could not be read.", "bad");
    }
  }

  function applyImport(parsed) {
    state.tasks = parsed.tasks;
    state.streak = parsed.streak || { count: 0, lastFullDay: null };
    if (typeof parsed.muted === "boolean") state.muted = parsed.muted;
    undoStack = [];
    celebratedAt = 0;
  }

  function onDownload() {
    S.downloadJson(S.backupPayload(state), "goalpage-backup-" + S.fileStamp() + ".json");
    toast("Backup downloaded.", "good");
  }

  function onRestore() {
    importMode = "backup";
    el.fileInput.value = "";
    el.fileInput.click();
  }

  function onImportTemplate() {
    importMode = "template";
    el.fileInput.value = "";
    el.fileInput.click();
  }

  function onFileChosen(event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = S.parseImport(reader.result);
        var label = importMode === "template" || parsed.kind === "template"
          ? "team template (no personal completion data)"
          : "backup (tasks, timers and streak)";
        if (!confirm("Replace your current 15 slots with this " + label + "?")) return;
        applyImport(parsed);
        persist();
        render();
        renderSound();
        toast("Imported — " + state.tasks.filter(S.isFilled).length + " tasks loaded.", "good");
      } catch (e) {
        toast("That file isn’t a GoalPage backup or template.", "bad");
      }
      event.target.value = "";
    };
    reader.onerror = function () { toast("That file could not be read.", "bad"); };
    reader.readAsText(file);
  }

  async function onBookmark() {
    var url = S.bookmarkUrl(state);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        toast("Bookmark link copied — paste it in your bookmarks.", "good");
        return;
      }
    } catch (e) { /* fall through to prompt */ }
    window.prompt("Copy this link and bookmark it:", url);
  }

  function onExportTemplate() {
    S.downloadJson(S.templatePayload(state), "goalpage-team-template.json");
    toast("Team template downloaded — share it with your team.", "good");
  }

  /* ======================================================================
     Events
     ====================================================================== */
  el.list.addEventListener("click", function (event) {
    var btn = event.target.closest("[data-action]");
    if (!btn) return;
    var index = parseInt(btn.dataset.index, 10);
    var action = btn.dataset.action;

    if (action === "go") { event.preventDefault(); launch(index); }
    else if (action === "edit") { event.preventDefault(); openEditor(index); }
    else if (action === "undo") { event.preventDefault(); undoTask(index); }
  });

  $$(".filters button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      filter = btn.dataset.filter;
      $$(".filters button").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      render();
    });
  });

  el.openAll.addEventListener("click", openAllReady);
  el.resetDay.addEventListener("click", resetDay);
  el.startOver.addEventListener("click", startOver);

  el.soundToggle.addEventListener("click", function () {
    state.muted = !state.muted;
    persist();
    renderSound();
    if (!state.muted) playChime();
    toast(state.muted ? "Sound off." : "Sound on.", "");
  });

  el.linkFile.addEventListener("click", onLinkFile);
  el.loadFile.addEventListener("click", onLoadFile);
  el.unlinkFile.addEventListener("click", function () {
    S.unlinkFile();
    renderSaveState();
    toast("PC save file unlinked. Your browser copy is still saving.", "");
  });
  el.download.addEventListener("click", onDownload);
  el.restore.addEventListener("click", onRestore);
  el.bookmark.addEventListener("click", onBookmark);
  el.exportTemplate.addEventListener("click", onExportTemplate);
  el.importTemplate.addEventListener("click", onImportTemplate);
  el.fileInput.addEventListener("change", onFileChosen);

  el.form.addEventListener("submit", saveEditor);
  el.modalSave.addEventListener("click", saveEditor);
  el.clearSlot.addEventListener("click", clearSlot);
  el.modalClose.addEventListener("click", closeEditor);
  el.modalCancel.addEventListener("click", closeEditor);
  el.scrim.addEventListener("mousedown", function (event) {
    if (event.target === el.scrim) closeEditor();
  });

  el.fPreset.addEventListener("change", function () {
    el.customTimer.hidden = el.fPreset.value !== "custom";
    updateTimerPreview();
  });
  el.fEvery.addEventListener("input", updateTimerPreview);
  el.fUnit.addEventListener("change", updateTimerPreview);

  document.addEventListener("keydown", function (event) {
    var modalOpen = el.scrim.classList.contains("is-open");

    if (event.key === "Escape" && modalOpen) { closeEditor(); return; }

    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !modalOpen &&
        (event.key === "z" || event.key === "Z")) {
      if (undoStack.length) {
        event.preventDefault();
        undoTask(undoStack[undoStack.length - 1].index);
      }
    }
  });

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) tick();
  });

  /* ======================================================================
     Boot
     ====================================================================== */
  function boot() {
    var fromHash = S.decodeShareable(location.hash);
    var stored = S.readLocal();

    if (fromHash && fromHash.some(S.isFilled)) {
      // A shared / bookmarked setup: tasks and timers only.
      if (stored && stored.tasks.some(S.isFilled) &&
          !confirm("This link contains a saved GoalPage setup. Load it and replace the tasks in this browser?")) {
        state = stored;
      } else {
        state = S.emptyState();
        state.tasks = fromHash;
        S.writeLocal(state);
        if (history.replaceState) history.replaceState(null, "", location.pathname + location.search);
        setTimeout(function () { toast("Setup loaded from your bookmark link.", "good"); }, 300);
      }
    } else {
      state = stored || S.emptyState();
      if (!stored) S.writeLocal(state);
    }

    state = S.normalizeState(state);
    if (!S.hasLocalStorage()) {
      setTimeout(function () { toast("This browser blocks local saving — use Download PC Backup.", "bad"); }, 600);
    }

    renderSound();
    renderSaveState();
    render();
    touchStreak(S.progress(state.tasks).pct >= 100 && S.progress(state.tasks).done > 0);
    render();

    setInterval(tick, TICK_MS);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
