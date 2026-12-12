/* ==========================================================================
   GoalPage — app.js
   15 priority slots (9 featured + 6 custom) · live cooldown timers · streak ·
   progress · daily action alarm · confetti + Web Audio chime · save drawer.

   EDIT YOUR FEATURED SITES HERE — slots 1 to 9.
   Only these three fields are used; the slot number follows the array order.
   Leave a url as "" and the card will show "Add link" until you fill it in.
   ========================================================================== */
var FEATURED_SITES = [
  { title: "Traffic Site 1", url: "", cooldownHours: 24 },
  { title: "Traffic Site 2", url: "", cooldownHours: 24 },
  { title: "Traffic Site 3", url: "", cooldownHours: 24 },
  { title: "Traffic Site 4", url: "", cooldownHours: 24 },
  { title: "Traffic Site 5", url: "", cooldownHours: 24 },
  { title: "Traffic Site 6", url: "", cooldownHours: 24 },
  { title: "Traffic Site 7", url: "", cooldownHours: 24 },
  { title: "Traffic Site 8", url: "", cooldownHours: 24 },
  { title: "Traffic Site 9", url: "", cooldownHours: 24 }
];

(function () {
  "use strict";

  var S = window.GoalPageStorage;
  var SLOTS = S.SLOT_COUNT;
  var FEATURED = S.FEATURED_COUNT;   // 9
  var HOUR = 3600000;
  var TICK_MS = 1000;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var el = {
    featuredList: $("#featuredList"),
    customList: $("#customList"),
    progressMsg: $("#progressMsg"),
    progressPct: $("#progressPct"),
    progressBar: $("#progressBar"),
    progressFill: $("#progressFill"),
    statDone: $("#statDone"),
    statReady: $("#statReady"),
    statEmpty: $("#statEmpty"),
    sideStreak: $("#sideStreak"),
    sideDone: $("#sideDone"),
    sideReady: $("#sideReady"),
    sideEmpty: $("#sideEmpty"),
    sideSaved: $("#sideSaved"),
    streakNote: $("#streakNote"),
    streakCount: $("#streakCount"),
    streakBadge: $("#streakBadge"),
    soundToggle: $("#soundToggle"),
    soundIcon: $("#soundIcon"),
    openAll: $("#openAllBtn"),
    resetDay: $("#resetDayBtn"),

    gearBtn: $("#gearBtn"),
    saveDrawer: $("#saveDrawer"),
    bookmarkBtn: $("#bookmarkBtn"),
    downloadBtn: $("#downloadBtn"),
    restoreBtn: $("#restoreBtn"),
    drawerHint: $("#drawerHint"),
    heroBookmarkBtn: $("#heroBookmarkBtn"),
    fileInput: $("#fileInput"),

    alarmEnabled: $("#alarmEnabled"),
    alarmTime: $("#alarmTime"),
    alarmMessage: $("#alarmMessage"),
    alarmStatus: $("#alarmStatus"),
    testChime: $("#testChimeBtn"),
    enableNotif: $("#enableNotifBtn"),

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
    titleHint: $("#titleHint"),
    urlHint: $("#urlHint"),
    fPreset: $("#fPreset"),
    customTimer: $("#customTimer"),
    fEvery: $("#fEvery"),
    fUnit: $("#fUnit"),
    timerPreview: $("#timerPreview"),

    toast: $("#toast"),
    confetti: $("#confetti")
  };

  var state = null;
  var filter = "all";
  var editingIndex = -1;
  var lastFocused = null;
  var undoStack = [];
  var celebratedAt = 0;
  var soundCtx = null;
  var alarmCheckTimer = null;

  /* ======================================================================
     Persistence — localStorage only, automatic on every change
     ====================================================================== */
  function persist() {
    state.savedAt = Date.now();
    var ok = S.writeLocal(state);
    renderSavedStamp();
    if (!ok) toast("This browser is blocking local saving — copy your bookmark link instead.", "bad");
  }

  function renderSavedStamp() {
    var ts = state.savedAt;
    el.sideSaved.textContent = ts
      ? new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : "—";
  }

  /* ======================================================================
     Time helpers
     ====================================================================== */
  function fmtDuration(ms) {
    if (ms <= 0) return "now";
    var totalMin = Math.ceil(ms / 60000);
    if (totalMin < 60) return totalMin + "m";
    var h = Math.floor(totalMin / 60), m = totalMin % 60;
    if (h < 24) return m ? h + "h " + m + "m" : h + "h";
    var d = Math.floor(h / 24), rh = h % 24;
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
  function touchStreak(isFull) {
    if (!isFull) return;
    var today = S.dayKey();
    var st = state.streak;
    if (st.lastFullDay === today) return;
    st.count = st.lastFullDay === S.yesterdayKey() ? (st.count || 0) + 1 : 1;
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
    var display = streakIsBroken() ? 0 : (state.streak.count || 0);
    el.streakCount.textContent = String(display);
    el.sideStreak.textContent = String(display);
    el.streakNote.textContent = display > 0
      ? "Keep it going — one full day at 100% adds a day."
      : "Hit 100% of today’s goals to start a streak.";
    el.streakBadge.title = display > 0
      ? display + " day" + (display === 1 ? "" : "s") + " in a row at 100%. Miss a day and it restarts."
      : "Hit 100% of today’s goals to start your streak.";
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
    var num = index + 1;
    var filled = S.isFilled(task);
    var locked = !!task.locked && index < FEATURED;

    if (!filled) {
      return '<li class="task" data-state="empty" data-index="' + index + '">' +
        '<span class="task-num">' + num + '</span>' +
        '<div class="task-body"><p class="task-title">Click Edit to add task &amp; link</p></div>' +
        '<div class="task-actions">' +
          '<button class="btn btn-ghost" type="button" data-action="edit" data-index="' + index + '">Edit</button>' +
        '</div></li>';
    }

    var done = S.isCompleted(task, at);
    var host = S.hostOf(task.url);
    var due = S.nextDueAt(task);
    var timerText, timerClass, goLabel, goVariant, hasUrl = !!S.normUrl(task.url);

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

    return '<li class="task" data-state="' + (done ? "done" : "ready") + '" data-index="' + index +
        '" data-locked="' + (locked ? "true" : "false") + '">' +
      '<span class="task-num">' + num + '</span>' +
      '<div class="task-body">' +
        '<p class="task-title" title="' + esc(task.title) + '">' +
          (done ? '<span class="check" aria-hidden="true">✓</span> ' : "") + esc(task.title) +
          (locked ? ' <span class="lock-tag">fixed site</span>' : "") +
        '</p>' +
        '<p class="task-meta">' +
          '<span class="timer ' + timerClass + '">' + timerText + '</span>' +
          '<span class="sep">·</span><span>' + fmtCooldown(task.cooldownHours) + '</span>' +
          (host ? '<span class="sep">·</span><span class="task-host" title="' + esc(S.normUrl(task.url)) + '">' + esc(host) + '</span>' : "") +
        '</p>' +
      '</div>' +
      '<div class="task-actions">' +
        '<button class="task-go" type="button" data-action="go" data-index="' + index + '" data-variant="' +
          (hasUrl ? goVariant : "missing") + '">' + (hasUrl ? goLabel : "Add link") + ' ↗</button>' +
        (done ? '<button class="task-icon undo" type="button" data-action="undo" data-index="' + index +
          '" title="Undo — mark as not done" aria-label="Undo task ' + num + '">↺</button>' : "") +
        '<button class="task-icon" type="button" data-action="edit" data-index="' + index +
          '" title="Edit task" aria-label="Edit task ' + num + '">✎</button>' +
      '</div></li>';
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
    var feat = [], cust = [];
    for (var i = 0; i < state.tasks.length; i++) {
      if (!matchesFilter(state.tasks[i], at)) continue;
      (i < FEATURED ? feat : cust).push(taskRow(state.tasks[i], i, at));
    }
    var empty = '<li class="task-empty-note">Nothing in this view.</li>';
    el.featuredList.innerHTML = feat.length ? feat.join("") : empty;
    el.customList.innerHTML = cust.length ? cust.join("") : empty;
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
    el.statEmpty.textContent = p.empty;
    el.sideDone.textContent = p.done;
    el.sideReady.textContent = p.ready;
    el.sideEmpty.textContent = p.empty;
    el.openAll.disabled = p.ready === 0;
    return p;
  }

  function render(at) {
    at = at || Date.now();
    var p = renderProgress(at);
    renderTasks(at);
    renderStreak(false);
    renderSavedStamp();
    return p;
  }

  /* Live timers: rewrite only the timer text so the list never flickers. */
  function tick() {
    var at = Date.now();
    var p = S.progress(state.tasks, at);
    var becameReady = false;

    for (var i = 0; i < state.tasks.length; i++) {
      var node = el.featuredList.querySelector('[data-index="' + i + '"] .timer') ||
                 el.customList.querySelector('[data-index="' + i + '"] .timer');
      if (!node) continue;
      var task = state.tasks[i];
      if (S.isCompleted(task, at)) {
        var due = S.nextDueAt(task);
        node.textContent = "Resets in " + fmtDuration(due - at) + " · " + fmtClock(due);
        node.classList.add("is-done");
        node.classList.remove("is-ready");
      } else if (node.classList.contains("is-done")) {
        becameReady = true;
      }
    }

    if (becameReady) render(at);
    else {
      renderProgress(at);
      if (p.done > 0 && p.pct >= 100) touchStreak(true);
    }
    checkAlarm();
  }

  /* ======================================================================
     Task actions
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
    if (!url || !S.isValidUrl(url)) {
      toast("Add a destination link for this task first.", "bad");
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
    var at = Date.now(), ready = [];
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
    toast(blocked ? "Opened what the browser allowed — allow pop-ups to open them all."
                  : "Opened " + ready.length + " task" + (ready.length === 1 ? "" : "s") + " in new tabs.",
          blocked ? "bad" : "good");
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
    if (["12", "24", "72", "168"].indexOf(String(hours)) >= 0) {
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
    if (el.fPreset.value !== "custom") return parseInt(el.fPreset.value, 10);
    var n = parseInt(el.fEvery.value, 10);
    if (!isFinite(n) || n < 1) n = 1;
    n = Math.min(n, 999);
    return el.fUnit.value === "days" ? n * 24 : n;
  }

  function updateTimerPreview() {
    el.timerPreview.textContent = "This task becomes ready again " +
      fmtCooldown(readHours()).replace(/^Every /, "every ").replace(" / Daily", "") + " after you complete it.";
  }

  function openEditor(index) {
    editingIndex = index;
    lastFocused = document.activeElement;
    var task = state.tasks[index];
    var locked = !!task.locked && index < FEATURED;

    el.modalEyebrow.textContent = index < FEATURED
      ? "Priority #" + (index + 1) + " · Featured"
      : "Priority #" + (index + 1) + " · Custom";
    el.modalTitle.textContent = S.isFilled(task) ? "Edit task" : "Add a task";
    el.fTitle.value = task.title || "";
    el.fUrl.value = task.url || "";

    /* Featured sites keep their name and link; only the timer is editable. */
    el.fTitle.disabled = locked;
    el.fUrl.disabled = locked;
    el.fTitle.classList.toggle("is-locked", locked);
    el.fUrl.classList.toggle("is-locked", locked);
    el.titleHint.textContent = locked
      ? "Featured site — the name is fixed. You can change the cooldown below."
      : "Short and specific — this is what you’ll see on the card.";
    el.urlHint.textContent = locked
      ? "Featured link — fixed, so your routine stays the same every day."
      : "Without https:// we add it for you.";

    setPresetUI(task.cooldownHours || 24);
    el.clearSlot.hidden = locked || !S.isFilled(task);
    el.scrim.classList.add("is-open");
    document.body.style.overflow = "hidden";
    setTimeout(function () { (locked ? el.fPreset : el.fTitle).focus(); }, 40);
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
    var locked = !!task.locked && editingIndex < FEATURED;

    var title = locked ? task.title : el.fTitle.value.trim();
    var rawUrl = locked ? task.url : el.fUrl.value.trim();

    if (!locked) {
      if (!title && !rawUrl) { toast("Add a task title or a link first.", "bad"); el.fTitle.focus(); return; }
      if (rawUrl && !S.isValidUrl(rawUrl)) { toast("That URL doesn’t look right — check it and try again.", "bad"); el.fUrl.focus(); return; }
    }

    var hours = readHours();
    if (hours !== task.cooldownHours) task.lastDone = null;   // new timer, clean slate
    task.cooldownHours = hours;
    if (!locked) {
      task.title = title || S.hostOf(rawUrl);
      task.url = rawUrl ? S.normUrl(rawUrl) : "";
    }

    var num = editingIndex + 1;
    persist();
    render();
    closeEditor();
    toast("Priority #" + num + " saved.", "good");
  }

  function clearSlot() {
    if (editingIndex < 0) return;
    var index = editingIndex;
    if (index < FEATURED) return;               // featured slots are never cleared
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

  function playChime(customGain) {
    if (state.muted) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      soundCtx = soundCtx || new Ctx();
      if (soundCtx.state === "suspended") soundCtx.resume();

      var t0 = soundCtx.currentTime + 0.02;
      var vol = customGain || 0.16;
      [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, i) {
        var start = t0 + i * 0.11;
        var gain = soundCtx.createGain();
        gain.connect(soundCtx.destination);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

        var osc = soundCtx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = freq;
        osc.connect(gain);
        osc.start(start);
        osc.stop(start + 0.6);

        var harm = soundCtx.createOscillator();
        var hg = soundCtx.createGain();
        harm.type = "sine";
        harm.frequency.value = freq * 2;
        hg.gain.value = 0.25;
        harm.connect(hg); hg.connect(gain);
        harm.start(start);
        harm.stop(start + 0.6);
      });
    } catch (e) { /* audio is a bonus, never an error */ }
  }

  function confettiBurst() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var canvas = el.confetti, ctx = canvas.getContext("2d");
    if (!ctx) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = window.innerWidth, h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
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
        life: 0, ttl: 130 + Math.random() * 70,
        shape: Math.random() < 0.35 ? "circle" : "rect"
      });
    }

    var raf = 0, start = performance.now();
    function frame(now) {
      ctx.clearRect(0, 0, w, h);
      var alive = 0;
      for (var i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        if (p.life > p.ttl) continue;
        alive++;
        p.vy += 0.32; p.vx *= 0.995; p.x += p.vx; p.y += p.vy; p.rot += p.spin; p.life++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p.life / p.ttl);
        ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 12;
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        if (p.shape === "circle") { ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); }
        ctx.restore();
      }
      if (alive > 0 && now - start < 5000) raf = requestAnimationFrame(frame);
      else { cancelAnimationFrame(raf); ctx.clearRect(0, 0, w, h); }
    }
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  function renderSound() {
    el.soundToggle.setAttribute("aria-pressed", String(!state.muted));
    el.soundIcon.textContent = state.muted ? "🔇" : "🔊";
    el.soundToggle.title = state.muted ? "Unmute the celebration chime" : "Mute the celebration chime";
    el.soundToggle.setAttribute("aria-label", el.soundToggle.title);
  }

  /* ======================================================================
     Daily action alarm
     ====================================================================== */
  function renderAlarm() {
    var a = state.alarm;
    el.alarmEnabled.checked = !!a.enabled;
    el.alarmTime.value = a.time;
    el.alarmMessage.value = a.message;
    if (a.enabled) {
      el.alarmStatus.textContent = "Reminder set for " + fmtTime12(a.time) + " every day.";
      el.alarmStatus.classList.add("is-on");
    } else {
      el.alarmStatus.textContent = "Alarm off.";
      el.alarmStatus.classList.remove("is-on");
    }
    if ("Notification" in window && Notification.permission === "granted") {
      el.enableNotif.textContent = "Pop-ups on ✓";
    }
  }

  function fmtTime12(hhmm) {
    var parts = String(hhmm || "09:00").split(":");
    var d = new Date();
    d.setHours(parseInt(parts[0], 10) || 0, parseInt(parts[1], 10) || 0, 0, 0);
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  /* Fires once per calendar day, at or after the chosen time. */
  function checkAlarm() {
    var a = state.alarm;
    if (!a.enabled) return;
    var today = S.dayKey();
    if (a.lastFiredDay === today) return;

    var parts = a.time.split(":");
    var now = new Date();
    var target = new Date(now.getFullYear(), now.getMonth(), now.getDate(),
                          parseInt(parts[0], 10) || 0, parseInt(parts[1], 10) || 0, 0, 0);
    if (now < target) return;

    a.lastFiredDay = today;
    persist();
    fireAlarm();
  }

  function fireAlarm() {
    var msg = state.alarm.message;
    showAlarmBanner(msg);
    playChime(0.22);
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("GoalPage — time to take action", { body: msg, tag: "goalpage-alarm" });
      }
    } catch (e) { /* notification is optional */ }
  }

  var bannerTimer = null;
  function showAlarmBanner(message) {
    var old = $(".alarm-banner");
    if (old) old.remove();

    var banner = document.createElement("div");
    banner.className = "alarm-banner";
    banner.setAttribute("role", "alert");
    banner.innerHTML =
      '<span class="feat-icon" aria-hidden="true">⏰</span>' +
      '<div><p>' + esc(message) + '</p><small>Daily action alarm · GoalPage</small></div>' +
      '<button class="icon-btn" type="button" aria-label="Dismiss reminder">✕</button>';
    document.body.appendChild(banner);
    requestAnimationFrame(function () { banner.classList.add("is-open"); });

    function dismiss() {
      banner.classList.remove("is-open");
      setTimeout(function () { banner.remove(); }, 300);
    }
    banner.querySelector("button").addEventListener("click", dismiss);
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(dismiss, 30000);
  }

  function saveAlarm(patch) {
    Object.keys(patch).forEach(function (k) { state.alarm[k] = patch[k]; });
    state.alarm.message = state.alarm.message.trim() || "Time to take action — your goals won't hit themselves.";
    persist();
    renderAlarm();
    checkAlarm();
  }

  function requestNotifications() {
    if (!("Notification" in window)) { toast("This browser has no notification support — the on-screen alert still works.", ""); return; }
    if (Notification.permission === "granted") { toast("Pop-ups are already on.", "good"); renderAlarm(); return; }
    Notification.requestPermission().then(function (perm) {
      renderAlarm();
      toast(perm === "granted" ? "Pop-ups on — you’ll get a browser alert too." : "Pop-ups stayed off — the on-screen alert still works.",
            perm === "granted" ? "good" : "");
    });
  }

  /* ======================================================================
     Save drawer + bookmark / backup
     ====================================================================== */
  function toast(msg, tone) {
    el.toast.textContent = msg;
    el.toast.dataset.tone = tone || "";
    el.toast.classList.add("is-visible");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.toast.classList.remove("is-visible"); }, 2800);
  }

  function toggleDrawer(force) {
    var open = typeof force === "boolean" ? force : el.saveDrawer.hidden;
    el.saveDrawer.hidden = !open;
    el.gearBtn.setAttribute("aria-expanded", String(open));
    if (open) el.bookmarkBtn.focus();
  }

  async function copyBookmark() {
    var url = S.bookmarkUrl(state);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        toast("Bookmark link copied — save it in your bookmarks.", "good");
        el.drawerHint.textContent = "Copied. Paste it into your bookmarks bar — it restores your setup anywhere.";
        return;
      }
    } catch (e) { /* fall through */ }
    window.prompt("Copy this link and bookmark it:", url);
  }

  function downloadBackup() {
    S.downloadJson(S.backupPayload(state), "goalpage-backup-" + S.fileStamp() + ".json");
    toast("Backup downloaded.", "good");
  }

  function restoreBackup() {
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
        if (!confirm("Replace your current 15 slots, streak and alarm with this backup?")) return;
        state.tasks = parsed.tasks;
        state.streak = parsed.streak;
        state.muted = parsed.muted;
        state.alarm = parsed.alarm;
        undoStack = [];
        celebratedAt = 0;
        persist();
        render();
        renderSound();
        renderAlarm();
        toast("Restored — " + state.tasks.filter(S.isFilled).length + " tasks loaded.", "good");
      } catch (e) {
        toast("That file isn’t a GoalPage backup.", "bad");
      }
      event.target.value = "";
    };
    reader.onerror = function () { toast("That file could not be read.", "bad"); };
    reader.readAsText(file);
  }

  /* ======================================================================
     Events
     ====================================================================== */
  function onListClick(event) {
    var btn = event.target.closest("[data-action]");
    if (!btn) return;
    var index = parseInt(btn.dataset.index, 10);
    var action = btn.dataset.action;
    if (action === "go") { event.preventDefault(); launch(index); }
    else if (action === "edit") { event.preventDefault(); openEditor(index); }
    else if (action === "undo") { event.preventDefault(); undoTask(index); }
  }
  el.featuredList.addEventListener("click", onListClick);
  el.customList.addEventListener("click", onListClick);

  $$(".filters button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      filter = btn.dataset.filter;
      $$(".filters button").forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
      render();
    });
  });

  el.openAll.addEventListener("click", openAllReady);
  el.resetDay.addEventListener("click", resetDay);
  el.soundToggle.addEventListener("click", function () {
    state.muted = !state.muted;
    persist();
    renderSound();
    if (!state.muted) playChime();
    toast(state.muted ? "Sound off." : "Sound on.", "");
  });

  el.gearBtn.addEventListener("click", function () { toggleDrawer(); });
  el.bookmarkBtn.addEventListener("click", copyBookmark);
  el.heroBookmarkBtn.addEventListener("click", copyBookmark);
  el.downloadBtn.addEventListener("click", downloadBackup);
  el.restoreBtn.addEventListener("click", restoreBackup);
  el.fileInput.addEventListener("change", onFileChosen);

  el.alarmEnabled.addEventListener("change", function () {
    saveAlarm({ enabled: el.alarmEnabled.checked });
    toast(el.alarmEnabled.checked ? "Daily reminder on." : "Daily reminder off.", el.alarmEnabled.checked ? "good" : "");
  });
  el.alarmTime.addEventListener("change", function () { saveAlarm({ time: el.alarmTime.value || "09:00" }); });
  el.alarmMessage.addEventListener("change", function () { saveAlarm({ message: el.alarmMessage.value }); });
  el.testChime.addEventListener("click", function () {
    playChime(0.22);
    showAlarmBanner(el.alarmMessage.value || state.alarm.message);
    toast("That’s the reminder you’ll get.", "good");
  });
  el.enableNotif.addEventListener("click", requestNotifications);

  el.form.addEventListener("submit", saveEditor);
  el.modalSave.addEventListener("click", saveEditor);
  el.clearSlot.addEventListener("click", clearSlot);
  el.modalClose.addEventListener("click", closeEditor);
  el.modalCancel.addEventListener("click", closeEditor);
  el.scrim.addEventListener("mousedown", function (e) { if (e.target === el.scrim) closeEditor(); });

  el.fPreset.addEventListener("change", function () {
    el.customTimer.hidden = el.fPreset.value !== "custom";
    updateTimerPreview();
  });
  el.fEvery.addEventListener("input", updateTimerPreview);
  el.fUnit.addEventListener("change", updateTimerPreview);

  document.addEventListener("keydown", function (event) {
    var modalOpen = el.scrim.classList.contains("is-open");
    if (event.key === "Escape") {
      if (modalOpen) { closeEditor(); return; }
      if (!el.saveDrawer.hidden) { toggleDrawer(false); el.gearBtn.focus(); }
    }
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !modalOpen && (event.key === "z" || event.key === "Z")) {
      if (undoStack.length) { event.preventDefault(); undoTask(undoStack[undoStack.length - 1].index); }
    }
  });

  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });

  /* ======================================================================
     Boot
     ====================================================================== */
  function boot() {
    var fromHash = S.decodeShareable(location.hash, FEATURED_SITES);
    var stored = S.readLocal(FEATURED_SITES);

    if (fromHash && fromHash.some(S.isFilled)) {
      if (stored && stored.tasks.some(S.isFilled) &&
          !confirm("This link contains a saved GoalPage setup. Load it and replace the tasks in this browser?")) {
        state = stored;
      } else {
        state = S.emptyState(FEATURED_SITES);
        state.tasks = fromHash;
        S.writeLocal(state);
        if (history.replaceState) history.replaceState(null, "", location.pathname + location.search);
        setTimeout(function () { toast("Setup loaded from your bookmark link.", "good"); }, 400);
      }
    } else {
      state = stored || S.emptyState(FEATURED_SITES);
      if (!stored) S.writeLocal(state);
    }

    state = S.normalizeState(state, FEATURED_SITES);

    renderSound();
    renderAlarm();
    render();
    touchStreak(S.progress(state.tasks).pct >= 100 && S.progress(state.tasks).done > 0);
    render();

    setInterval(tick, TICK_MS);
    alarmCheckTimer = setInterval(checkAlarm, 20000);
    checkAlarm();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
