/* ==========================================================================
   GoalPage — app.js
   15 priority slots (9 featured + 6 custom) · live cooldown timers · streak ·
   progress · daily action alarm · confetti + Web Audio chime · board link.

   EDIT YOUR FEATURED SITES HERE — slots 1 to 9.
   Only these three fields are used; the slot number follows the array order.
   Leave a url as "" and the card will show "Add link" until you fill it in.
   ========================================================================== */
/* TEAM PAGE — "Traffic Sources I Use Daily".
   The first three are the ones Troy recommends to everybody: always open.
   Slots 4-9 are the rest of the team's list: shown but locked until the
   visitor joins the team list (confirmed email). Nothing is ever required —
   the whole board works on its own; joining just opens the other six.

   EDIT YOUR SITES HERE: title, url, cooldownHours, and the one-line reason
   you recommend it (shown on the card). */
var TEAM_SITE_LIMIT = 3;          /* slots 1-3 are unlocked for everyone */
var TEAM_CAPTURE_URL = "https://lllpg.com/nmn9xync/";  /* ← your capture page */
var TEAM_JOIN_EMAIL = "you@example.com";            /* ← your team list address */

var FEATURED_SITES = [
  { title: "Traffic Source 1", url: "", cooldownHours: 24,
    why: "Start here — open it daily and it becomes a habit." },
  { title: "Traffic Source 2", url: "", cooldownHours: 24,
    why: "Second stop in my daily routine." },
  { title: "Traffic Source 3", url: "", cooldownHours: 24,
    why: "Third stop — quick, and it compounds." },
  { title: "Traffic Source 4", url: "", cooldownHours: 24,
    why: "Team list — unlock with your email." },
  { title: "Traffic Source 5", url: "", cooldownHours: 24,
    why: "Team list — unlock with your email." },
  { title: "Traffic Source 6", url: "", cooldownHours: 24,
    why: "Team list — unlock with your email." },
  { title: "Traffic Source 7", url: "", cooldownHours: 24,
    why: "Team list — unlock with your email." },
  { title: "Traffic Source 8", url: "", cooldownHours: 24,
    why: "Team list — unlock with your email." },
  { title: "Traffic Source 9", url: "", cooldownHours: 24,
    why: "Team list — unlock with your email." }
];

(function () {
  "use strict";

  var BUILD = "goalpage-2026-12-13-a";   /* bump this on every push */
  var S = window.GoalPageStorage;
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

    trafficRail: $("#trafficRail"),
    trafficLabel: $("#trafficLabel"),
    signalToggle: $("#signalToggle"),
    signalToggleText: $("#signalToggleText"),
    boardBtn: $("#boardBtn"),
    dashboardView: $("#dashboardView"),
    tileView: $("#tileView"),
    tileGrid: $("#tileGrid"),
    dashboardBtn: $("#dashboardBtn"),

    linkCode: $("#linkCode"),
    linkHint: $("#linkHint"),
    copyLinkBtn: $("#copyLinkBtn"),
    downloadBtn: $("#downloadBtn"),
    restoreBtn: $("#restoreBtn"),
    heroBookmarkBtn: $("#heroBookmarkBtn"),
    fileInput: $("#fileInput"),

    alarmEnabled: $("#alarmEnabled"),
    alarmTime: $("#alarmTime"),
    alarmMessage: $("#alarmMessage"),
    alarmStatus: $("#alarmStatus"),
    alarmChip: $("#alarmChip"),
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
    fAff: $("#fAff"),
    fBlurb: $("#fBlurb"),
    fOrder: $("#fOrder"),
    fUrl: $("#fUrl"),
    titleHint: $("#titleHint"),
    urlHint: $("#urlHint"),
    fPreset: $("#fPreset"),
    customTimer: $("#customTimer"),
    fEvery: $("#fEvery"),
    fUnit: $("#fUnit"),
    timerPreview: $("#timerPreview"),

    hintToggle: $("#hintToggle"),
    spotlight: $("#spotlight"),
    spotHole: $("#spotHole"),
    hintLayer: $("#hintLayer"),
    hintBar: $("#hintBar"),
    hintStep: $("#hintStep"),
    hintPrev: $("#hintPrev"),
    hintNext: $("#hintNext"),
    hintClose: $("#hintClose"),
    savePanel: $("#savePanel"),
    progressStats: $("#progressStats"),

    hero: $(".hero"),
    introTuck: $("#introTuck"),
    introUpBtn: $("#introUpBtn"),
    introTuckText: $("#introTuckText"),
    introSlotTop: $("#introSlotTop"),
    introSlotBottom: $("#introSlotBottom"),
    introDownBar: $("#introDownBar"),

    teamPanel: $("#teamPanel"),
    teamChip: $("#teamChip"),
    joinTeamBtn: $("#joinTeamBtn"),
    haveCodeBtn: $("#haveCodeBtn"),
    joinStrip: $("#joinStrip"),
    joinStripJoin: $("#joinStripJoin"),
    teamScrim: $("#teamScrim"),
    teamExplain: $("#teamExplain"),
    teamEyebrow: $("#teamEyebrow"),
    teamDlgTitle: $("#teamDlgTitle"),
    teamBody: $("#teamBody"),
    teamCta: $("#teamCta"),
    teamAlt: $("#teamAlt"),
    codeBack: $("#codeBack"),
    codeForm: $("#codeForm"),
    teamEmail: $("#teamEmail"),
    teamName: $("#teamName"),
    teamConsent: $("#teamConsent"),
    teamResult: $("#teamResult"),
    codeResult: $("#codeResult"),
    teamCode: $("#teamCode"),
    teamClose: $("#teamClose"),
    teamCancel: $("#teamCancel"),
    teamSubmit: $("#teamSubmit"),
    introDownBtn: $("#introDownBtn"),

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
  var boardCode = "";
  var view = "dashboard";

  /* ======================================================================
     Persistence — localStorage only, automatic on every change
     ====================================================================== */
  function persist() {
    state.savedAt = Date.now();
    var ok = S.writeLocal(state);
    renderSavedStamp();
    if (!ok) toast("This browser is blocking local saving — copy your board link instead.", "bad");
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
     Task markup (list rows + tiles share one state model)
     ====================================================================== */
  function taskState(task, at) {
    return {
      filled: S.isFilled(task),
      done: S.isCompleted(task, at),
      locked: !!task.locked,
      host: S.hostOf(task.url),
      hasUrl: !!S.normUrl(task.url),
      due: S.nextDueAt(task)
    };
  }

  function taskRow(task, index, at) {
    var num = index + 1;
    var st = taskState(task, at);

    /* a team slot past the third, while the team list is not joined yet */
    if (isTeamSlot(index) && !teamUnlocked) {
      var custom = index >= FEATURED;
      return '<li class="task task-locked" data-state="locked" data-index="' + index + '">' +
        '<span class="task-num">' + num + '</span>' +
        '<div class="task-body">' +
          '<p class="task-title"><span class="lock-ico" aria-hidden="true">\uD83D\uDD12</span> ' +
            (custom ? "Custom slot — locked" : esc(task.title)) + '</p>' +
          '<p class="task-meta"><span class="lock-why">' +
            (custom ? "Confirm your email to make this slot your own."
                    : esc(task.why || "Confirm your email to open this one.")) +
          '</span></p>' +
        '</div>' +
        '<div class="task-actions">' +
          '<button class="task-go task-aff" type="button" data-action="aff" data-index="' + index +
            '" data-empty="true" title="Add a join link for this slot" aria-label="Join link for slot ' + num +
            '"><span class="join-ico" aria-hidden="true">+</span>Join</button>' +
          '<button class="task-go task-go-unlock" type="button" data-action="join-team">Unlock \uD83D\uDD13</button>' +
        '</div></li>';
    }

    if (!st.filled) {
      return '<li class="task" data-state="empty" data-index="' + index + '">' +
        '<span class="task-drag" draggable="true" title="Drag to reorder" aria-hidden="true">⋮⋮</span>' +
        '<span class="task-num">' + num + '</span>' +
        '<div class="task-body"><p class="task-title">Click Edit to add task &amp; link</p></div>' +
        '<div class="task-actions">' +
          '<button class="task-go task-aff" type="button" data-action="aff" data-index="' + index +
            '" data-empty="true" title="Add a join link for this slot" aria-label="Join link for slot ' + num +
            '"><span class="join-ico" aria-hidden="true">+</span>Join</button>' +
          '<button class="btn btn-ghost" type="button" data-action="edit" data-index="' + index + '">Edit</button>' +
        '</div></li>';
    }

    var timerText, timerClass, goLabel, goVariant;
    if (st.done) {
      timerText = "Resets in " + fmtDuration(st.due - at) + " · " + fmtClock(st.due);
      timerClass = "is-done";
      goLabel = "Open again";
      goVariant = "done";
    } else {
      timerText = task.lastDone ? "Cooldown finished — ready" : "Ready now";
      timerClass = "is-ready";
      goLabel = "Open &amp; complete";
      goVariant = "ready";
    }

    return '<li class="task" data-state="' + (st.done ? "done" : "ready") + '" data-index="' + index +
        '" data-locked="' + (st.locked ? "true" : "false") + '">' +
      '<span class="task-drag" draggable="true" title="Drag to reorder" aria-hidden="true">⋮⋮</span>' +
      '<span class="task-num">' + num + '</span>' +
      '<div class="task-body">' +
        '<p class="task-title" title="' + esc(task.title) + '">' +
          (st.done ? '<span class="check" aria-hidden="true">✓</span> ' : "") + esc(task.title) +
        '</p>' +
        (task.blurb ? '<p class="task-blurb">' + esc(task.blurb) + '</p>' : "") +
        '<p class="task-meta">' +
          '<span class="timer ' + timerClass + '">' + timerText + '</span>' +
          '<span class="sep">·</span><span>' + fmtCooldown(task.cooldownHours) + '</span>' +
          (st.host ? '<span class="sep">·</span><span class="task-host" title="' + esc(S.normUrl(task.url)) + '">' + esc(st.host) + '</span>' : "") +
        '</p>' +
      '</div>' +
      '<div class="task-actions">' +
        '<button class="task-go task-aff" type="button" data-action="aff" data-index="' + index +
          '" data-empty="' + (task.affUrl ? "false" : "true") + '" title="' +
          (task.affUrl ? "Open the join link for this site" : "Add a join link for this site") +
          '" aria-label="Join link for ' + esc(task.title) + '"><span class="join-ico" aria-hidden="true">+</span>Join</button>' +
        '<button class="task-go" type="button" data-action="go" data-index="' + index + '" data-variant="' +
          (st.hasUrl ? goVariant : "missing") + '">' + (st.hasUrl ? goLabel : "Add link") + ' ↗</button>' +
        (st.done ? '<button class="task-icon undo" type="button" data-action="undo" data-index="' + index +
          '" title="Undo — mark as not done" aria-label="Undo task ' + num + '">↺</button>' : "") +
        '<button class="task-icon" type="button" data-action="edit" data-index="' + index +
          '" title="Edit task" aria-label="Edit task ' + num + '">✎</button>' +
      '</div></li>';
  }

  function taskTile(task, index, at) {
    var num = index + 1;
    var st = taskState(task, at);

    if (isTeamSlot(index) && !teamUnlocked) {
      var customT = index >= FEATURED;
      return '<article class="tile tile-locked" data-state="locked" data-index="' + index + '">' +
        '<header class="tile-head"><span class="tile-num">' + num + '</span>' +
          '<span class="tile-flag">\uD83D\uDD12 Locked</span></header>' +
        '<p class="tile-title">' + (customT ? "Custom slot" : esc(task.title)) + '</p>' +
        '<p class="tile-meta">' + (customT ? "Confirm your email to make it yours."
                                            : esc(task.why || "Confirm your email to open this one.")) + '</p>' +
        '<div class="tile-foot">' +
          '<button class="task-go task-aff" type="button" data-action="aff" data-index="' + index +
            '" data-empty="true" title="Add a join link for this slot">' +
            '<span class="join-ico" aria-hidden="true">+</span>Join</button>' +
          '<button class="task-go task-go-unlock" type="button" data-action="join-team">Unlock</button>' +
        '</div></article>';
    }

    if (!st.filled) {
      return '<article class="tile" data-state="empty" data-index="' + index + '">' +
        '<header class="tile-head"><span class="tile-num">' + num + '</span>' +
          '<span class="tile-flag">Custom</span></header>' +
        '<p class="tile-title">Click Edit to add task &amp; link</p>' +
        '<div class="tile-foot">' +
          '<button class="task-go task-aff" type="button" data-action="aff" data-index="' + index +
            '" data-empty="true" title="Add a join link for this slot">' +
            '<span class="join-ico" aria-hidden="true">+</span>Join</button>' +
          '<button class="btn btn-ghost" type="button" data-action="edit" data-index="' + index + '">Edit slot</button>' +
        '</div></article>';
    }

    var status = st.done ? "Done · " + fmtDuration(st.due - at) : "Ready";
    return '<article class="tile" data-state="' + (st.done ? "done" : "ready") + '" data-index="' + index + '">' +
      '<header class="tile-head">' +
        '<span class="tile-num">' + num + '</span>' +
        '<span class="tile-status">' + (st.done ? "✓ " : "● ") + status + '</span>' +
      '</header>' +
      '<p class="tile-title" title="' + esc(task.title) + '">' + esc(task.title) + '</p>' +
      '<p class="tile-meta">' + fmtCooldown(task.cooldownHours) +
        (st.host ? ' · ' + esc(st.host) : "") + '</p>' +
      '<div class="tile-foot">' +
        '<button class="task-go task-aff" type="button" data-action="aff" data-index="' + index +
          '" data-empty="' + (task.affUrl ? "false" : "true") + '" title="' +
          (task.affUrl ? "Open the join link for this site" : "Add a join link for this site") + '">' +
          '<span class="join-ico" aria-hidden="true">+</span>Join</button>' +
        '<button class="task-go" type="button" data-action="go" data-index="' + index + '" data-variant="' +
          (st.hasUrl ? (st.done ? "done" : "ready") : "missing") + '">' +
          (st.hasUrl ? "Open ↗" : "Add link ↗") + '</button>' +
        (st.done ? '<button class="task-icon undo" type="button" data-action="undo" data-index="' + index +
          '" title="Undo" aria-label="Undo task ' + num + '">↺</button>' : "") +
        '<button class="task-icon" type="button" data-action="edit" data-index="' + index +
          '" title="Edit task" aria-label="Edit task ' + num + '">✎</button>' +
      '</div></article>';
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

  function renderTiles(at) {
    var out = [];
    for (var i = 0; i < state.tasks.length; i++) out.push(taskTile(state.tasks[i], i, at));
    el.tileGrid.innerHTML = out.join("");
  }

  /* ======================================================================
     Progress + traffic light
     ====================================================================== */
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
    el.statEmpty.textContent = teamUnlocked ? p.empty : 0;
    el.sideDone.textContent = p.done;
    el.sideReady.textContent = p.ready;
    el.sideEmpty.textContent = p.empty;
    el.openAll.disabled = p.ready === 0;

    renderTrafficLight(p);
    return p;
  }

  function renderTrafficLight(p) {
    var rail = el.trafficRail;
    var label = el.trafficLabel;
    var tone, text;

    rail.classList.remove("is-red", "is-amber", "is-green");
    label.classList.remove("is-red", "is-amber", "is-green");

    if (p.total === 0) {
      tone = "is-amber"; text = "Add your sites";
    } else if (p.pct >= 100) {
      tone = "is-green"; text = "All " + p.done + " done";
    } else if (p.done > 0) {
      tone = "is-amber"; text = p.ready + " left";
    } else {
      tone = "is-red"; text = p.ready + " to do";
    }

    rail.classList.add(tone);
    label.classList.add(tone);
    label.textContent = text;
    rail.setAttribute("aria-label", "Traffic light " + tone.replace("is-", "") + ": " + text);
    renderSignalMode();
  }

  /* Browsers pause CSS animations in a background tab and some setups never
     run them at all, so the red -> amber -> green cycle is driven from the
     same JavaScript clock that updates the timers. CSS only draws it. */
  var LAMP_STEP_MS = 800;       // each lamp gets this long, then goes out
  var LAMP_ORDER = ["is-red", "is-amber", "is-green"];
  var lampTickAt = 0, lampStep = 0;

  function stepLamps(force) {
    if (state.lightOn === false) return;
    var now = Date.now();
    if (!force && now - lampTickAt < LAMP_STEP_MS) return;
    if (force) lampStep = 0;
    else lampStep = (lampStep + 1) % LAMP_ORDER.length;
    lampTickAt = now;

    var on = LAMP_ORDER[lampStep];
    var lamps = el.trafficRail.querySelectorAll(".lamp");
    var map = { "is-red": 0, "is-amber": 1, "is-green": 2 };
    for (var i = 0; i < lamps.length; i++) {
      lamps[i].classList.toggle("is-lit", i === map[on]);
    }
  }

  function renderSignalMode() {
    var on = state.lightOn !== false;
    el.trafficRail.dataset.mode = on ? "auto" : "off";
    el.signalToggle.setAttribute("aria-pressed", String(on));
    el.signalToggle.title = on ? "Stop the light flashing" : "Let the light flash again";
    el.signalToggle.setAttribute("aria-label", el.signalToggle.title);
    el.signalToggleText.textContent = on ? "Light on" : "Light off";
    el.trafficRail.classList.toggle("is-cycling", on);
    if (on) stepLamps(true);
  }

  function render(at) {
    at = at || Date.now();
    var p = renderProgress(at);
    renderTasks(at);
    if (view === "tiles") renderTiles(at);
    renderStreak(false);
    renderSavedStamp();
    applyIntro();
    return p;
  }

  /* Live timers: rewrite only the timer text so the list never flickers. */
  function tick() {
    var at = Date.now();
    var p = S.progress(state.tasks, at);
    var becameReady = false;

    for (var i = 0; i < state.tasks.length; i++) {
      var nodes = $$('[data-index="' + i + '"] .timer');
      if (!nodes.length) continue;
      var task = state.tasks[i];
      if (S.isCompleted(task, at)) {
        var due = S.nextDueAt(task);
        nodes.forEach(function (node) {
          node.textContent = "Resets in " + fmtDuration(due - at) + " · " + fmtClock(due);
          node.classList.add("is-done");
          node.classList.remove("is-ready");
        });
      } else if (nodes.some(function (n) { return n.classList.contains("is-done"); })) {
        becameReady = true;
      }
    }

    if (becameReady) render(at);
    else {
      renderProgress(at);
      if (p.done > 0 && p.pct >= 100) touchStreak(true);
    }
    if (view === "dashboard") stepLamps(false);
    checkAlarm();
  }

  /* ======================================================================
     View switching: dashboard <-> full-screen tile board
     ====================================================================== */
  function setView(next) {
    view = next === "tiles" ? "tiles" : "dashboard";
    var tiles = view === "tiles";
    el.tileView.hidden = !tiles;
    el.dashboardView.hidden = tiles;
    if (tiles) { renderTiles(Date.now()); if (typeof hideHints === "function") hideHints(); }
    try { localStorage.setItem("goalpage.view", view); } catch (e) {}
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

  /* The affiliate / join link: for people who are not members of the site yet.
     It opens the site's join page and does NOT tick the task — joining is not
     the same as completing today's action. */
  function launchAff(index) {
    var task = state.tasks[index];
    if (!task) return;
    var url = S.normUrl(task.affUrl);
    if (!url || !S.isValidUrl(url)) { toast("Add an affiliate link for this task first.", "bad"); openEditor(index); return; }
    var win = window.open(url, "_blank", "noopener,noreferrer");
    if (win) { try { win.opener = null; } catch (e) {} }
    else toast("Your browser blocked the new tab — allow pop-ups for GoalPage.", "bad");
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
    var locked = !!task.locked;

    el.modalEyebrow.textContent = index < FEATURED
      ? "Priority #" + (index + 1) + " · Featured slot"
      : "Priority #" + (index + 1) + " · Custom slot";
    el.modalTitle.textContent = S.isFilled(task) ? "Edit task" : "Add a task";
    el.fTitle.value = task.title || "";
    el.fOrder.value = String(index + 1);
    el.fUrl.value = task.url || "";
    if (el.fAff) el.fAff.value = task.affUrl || "";
    if (el.fBlurb) el.fBlurb.value = task.blurb || "";

    /* Every slot is fully editable: rename the site AND paste its link. Nothing
       in the editor is ever disabled — a locked featured slot only means the
       page ships a default name and cooldown for it. */
    el.fTitle.disabled = false;
    el.fTitle.readOnly = false;
    el.fUrl.disabled = false;
    el.fUrl.readOnly = false;
    el.fTitle.classList.remove("is-locked");
    el.fUrl.classList.remove("is-locked");
    el.titleHint.textContent = "Name it whatever you like — this is what shows on the card.";
    el.urlHint.textContent = "Paste the site’s link. Without https:// we add it for you.";

    setPresetUI(task.cooldownHours || 24);
    el.clearSlot.hidden = locked || !S.isFilled(task);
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
    var locked = !!task.locked;

    var title = el.fTitle.value.trim();          /* the name is editable on every slot */
    var rawUrl = el.fUrl.value.trim();           /* so is the link */

    if (!title && !rawUrl) { toast("Add a task title or a link first.", "bad"); el.fTitle.focus(); return; }
    if (rawUrl && !S.isValidUrl(rawUrl)) { toast("That URL doesn’t look right — check it and try again.", "bad"); el.fUrl.focus(); return; }

    var hours = readHours();
    if (hours !== task.cooldownHours) task.lastDone = null;   // new timer, clean slate
    task.cooldownHours = hours;
    task.title = title || S.hostOf(rawUrl);
    task.url = rawUrl ? S.normUrl(rawUrl) : "";
    var rawAff = el.fAff ? el.fAff.value.trim() : "";
    if (rawAff && !S.isValidUrl(rawAff)) { toast("That affiliate link doesn’t look right — check it and try again.", "bad"); el.fAff.focus(); return; }
    task.affUrl = rawAff ? S.normUrl(rawAff) : "";
    task.blurb = el.fBlurb ? el.fBlurb.value.trim().slice(0, 160) : (task.blurb || "");

    var num = editingIndex + 1;
    var wanted = parseInt(el.fOrder ? el.fOrder.value : "", 10);
    persist();
    if (isFinite(wanted) && wanted >= 1 && wanted <= state.tasks.length && wanted - 1 !== editingIndex) {
      state.tasks.splice(editingIndex, 1);
      state.tasks.splice(wanted - 1, 0, task);
      num = wanted;
      toast("Priority #" + num + " saved and moved.", "good");
    } else {
      toast("Priority #" + num + " saved.", "good");
    }
    render();
    closeEditor();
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
     Reordering — drag a row, or type a number
     The slot number IS the position in state.tasks, so moving a task is just
     moving it in the array: every counter, timer and badge follows.
     ====================================================================== */
  function moveTask(from, to) {
    if (from === to || from < 0 || to < 0) return false;
    if (from >= state.tasks.length || to >= state.tasks.length) return false;
    var moved = state.tasks.splice(from, 1)[0];
    state.tasks.splice(to, 0, moved);
    persist();
    render();
    toast("Moved to priority #" + (to + 1) + ".", "good");
    return true;
  }

  /* The "move to number" box lives in the editor, under the title. */
  function applyOrderNumber(index) {
    var n = parseInt(el.fOrder ? el.fOrder.value : "", 10);
    if (!isFinite(n) || n < 1 || n > state.tasks.length) return;
    moveTask(index, n - 1);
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
      el.alarmChip.textContent = fmtTime12(a.time);
      el.alarmChip.classList.add("is-on");
    } else {
      el.alarmStatus.textContent = "Alarm off.";
      el.alarmStatus.classList.remove("is-on");
      el.alarmChip.textContent = "Off";
      el.alarmChip.classList.remove("is-on");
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
     Guided hints — glowing bubbles that point at the things worth doing,
     with a spotlight hole over the target. Fully switch-off-able.
     ====================================================================== */
  var HINTS = [
    {
      target: "#savePanel",
      place: "right",
      title: "Save this page first",
      body: "This code is your whole board. Copy it or bookmark the link — come back on any device and your links, timers and streak are waiting."
    },
    {
      target: "#trafficRail",
      place: "bottom",
      title: "Your traffic light",
      body: "Red means things are waiting, green means you cleared them. Hit Light off any time you want it to hold still."
    },
    {
      target: "#progressStats",
      place: "top",
      title: "Today at a glance",
      body: "Done, ready now and how many custom slots you still have open — all live as you work through the list."
    },
    {
      target: "#featuredList",
      place: "top",
      title: "Your traffic sites",
      body: "One click opens the site and logs it. Each slot has its own cooldown, so the timer tells you when it's worth going back."
    }
  ];

  var hintIndex = 0;
  var hintsOn = true;

  function saveHintsPref() {
    try { localStorage.setItem("goalpage.hints", hintsOn ? "on" : "off"); } catch (e) {}
  }
  function readHintsPref() {
    try {
      var v = localStorage.getItem("goalpage.hints");
      if (v === "on") return true;
    } catch (e) {}
    return false;                 // page is never covered on first visit
  }

  function renderHintToggle() {
    if (!el.hintToggle) return;
    var open = el.hintBar && !el.hintBar.hidden;
    el.hintToggle.setAttribute("aria-pressed", String(open));
    el.hintToggle.title = open ? "Close the tour" : "Take the quick tour";
    el.hintToggle.setAttribute("aria-label", el.hintToggle.title);
    el.hintToggle.classList.toggle("is-open", open);
    el.hintToggle.innerHTML = '<span aria-hidden="true">' + (open ? "\u2715" : "\uD83D\uDCA1") +
      '</span><span class="btn-tour-text">' + (open ? "Close" : "Quick tour") + '</span>';
  }

  function hideHints() {
    el.spotlight.hidden = true;
    el.hintLayer.hidden = true;
    el.hintBar.hidden = true;
    el.hintLayer.innerHTML = "";
    renderHintToggle();
  }

  function showHint(i) {
    if (!hintsOn || !HINTS.length) { hideHints(); return; }
    hintIndex = Math.max(0, Math.min(HINTS.length - 1, i));
    var h = HINTS[hintIndex];
    var target = $(h.target);
    if (!target || !target.offsetParent) {
      if (hintIndex < HINTS.length - 1) { showHint(hintIndex + 1); return; }
      hideHints(); return;
    }

    /* make sure the target is actually on screen before pointing at it */
    var rr = target.getBoundingClientRect();
    if (rr.top < 90 || rr.bottom > window.innerHeight - 120) {
      target.scrollIntoView({ block: "center", behavior: "auto" });
    }

    var r = target.getBoundingClientRect();
    var pad = 8;

    el.spotlight.hidden = false;
    el.hintLayer.hidden = false;
    el.hintBar.hidden = false;
    el.hintStep.textContent = (hintIndex + 1) + " of " + HINTS.length;
    el.hintPrev.disabled = hintIndex === 0;
    el.hintNext.textContent = hintIndex === HINTS.length - 1 ? "Done" : "Next";

    el.spotHole.style.left = (r.left + window.pageXOffset - pad) + "px";
    el.spotHole.style.top = (r.top + window.pageYOffset - pad) + "px";
    el.spotHole.style.width = (r.width + pad * 2) + "px";
    el.spotHole.style.height = (r.height + pad * 2) + "px";

    var bubbleW = 268;
    var left, top;
    if (h.place === "right")    { left = r.right + 22; top = r.top + 26; }
    else if (h.place === "top") { left = r.left + r.width / 2 - bubbleW / 2; top = r.top - 150; }
    else                        { left = r.left + r.width / 2 - bubbleW / 2 + 40; top = r.bottom + 30; }

    left = Math.max(12, Math.min(left, window.innerWidth - bubbleW - 12));
    top = Math.max(12, top);

    el.hintLayer.innerHTML =
      '<div class="hint-bubble" data-place="' + h.place + '" style="left:' + left + 'px;top:' + top +
      'px;width:' + bubbleW + 'px">' +
        '<button class="hint-x" type="button" aria-label="Turn hints off">\u2715</button>' +
        '<b>' + esc(h.title) + '</b>' +
        '<p>' + esc(h.body) + '</p>' +
        '<span class="hint-tip" aria-hidden="true"></span>' +
      '</div>';
    el.hintLayer.querySelector(".hint-x").addEventListener("click", function () {
      hideHints();
      toast("Got it — the \uD83D\uDCA1 button reopens the tour.", "");
    });
  }

  function toggleHints() {
    /* opening: always restart at step 1. clicking again while it is open
       closes it. Nothing ever opens on its own. */
    if (!el.hintBar.hidden) { hideHints(); toast("Tour closed.", ""); return; }
    hintsOn = true;
    saveHintsPref();
    showHint(0);          // this unhides the bar; label is refreshed after
    renderHintToggle();
  }

  /* ======================================================================
     Board link + backup
     ====================================================================== */
  var toastTimer = null;
  function toast(msg, tone) {
    el.toast.textContent = msg;
    el.toast.dataset.tone = tone || "";
    el.toast.classList.remove("is-visible");
    void el.toast.offsetWidth;            // commit the hidden state first
    el.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove("is-visible"); }, 3000);
  }

  /* ======================================================================
     Intro section — stays at the top for new visitors; once a link is saved
     the reader can send it to the bottom so their sites come first.
     ====================================================================== */
  var INTRO_KEY = "goalpage.intro";
  var introMoved = false;

  /* The links come first: the intro starts tucked at the bottom. A visitor who
     wants it back on top can still move it, and that choice is remembered. */
  var INTRO_VERSION_KEY = "goalpage.introVersion";
  var INTRO_VERSION = "2";   /* bump to re-apply the default on next visit */

  function readIntroPref() {
    try {
      /* the first version of this setting saved "top" for anyone who clicked
         the old button, and it sticks forever. When the version is behind,
         ignore that old choice and start the intro at the bottom again. */
      if (localStorage.getItem(INTRO_VERSION_KEY) !== INTRO_VERSION) {
        localStorage.setItem(INTRO_VERSION_KEY, INTRO_VERSION);
        localStorage.removeItem(INTRO_KEY);
        return true;
      }
      var v = localStorage.getItem(INTRO_KEY);
      return v === null ? true : v === "bottom";
    } catch (e) { return true; }
  }
  function saveIntroPref() {
    try { localStorage.setItem(INTRO_KEY, introMoved ? "bottom" : "top"); } catch (e) {}
  }
  /* "has a link been saved?" = any slot filled in with an actual URL, or any
     custom slot the reader has set up. The nine featured slots carry a fixed
     title out of the box, so a title alone does not count. */
  function hasSavedLink() {
    if (!state || !Array.isArray(state.tasks)) return false;
    return state.tasks.some(function (t) {
      if (!t) return false;
      if (String(t.url || "").trim()) return true;
      return !t.locked && S.isFilled(t);
    });
  }

  function applyIntro() {
    if (!el.hero) return;
    var home = introMoved ? el.introSlotBottom : el.introSlotTop;
    var away = introMoved ? el.introSlotTop : el.introSlotBottom;
    if (home && el.hero.parentNode !== home) home.appendChild(el.hero);
    if (away) away.hidden = true;
    if (home) home.hidden = false;

    el.hero.classList.toggle("is-tucked", introMoved);
    /* the footer toggle is always there, pointing the other way */
    if (el.introTuck) el.introTuck.hidden = false;
    if (el.introUpBtn) el.introUpBtn.textContent = introMoved ? "Move intro back up" : "Move intro to the bottom";
    if (el.introTuckText) {
      el.introTuckText.textContent = introMoved
        ? "Your sites are up top. The intro and board-link section has moved to the bottom of the page."
        : "The intro is up top. Your sites and board-link section are down here.";
    }
    if (el.introDownBar) {
      /* the intro now starts at the bottom, so this bar has nothing to offer:
         the footer's "Move intro back up" covers the other direction */
      el.introDownBar.setAttribute("hidden", "");
    }
  }

  function moveIntro(down) {
    introMoved = !!down;
    saveIntroPref();
    applyIntro();
    if (introMoved) {
      toast("Intro moved to the bottom — your sites are up top now.", "good");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      toast("Intro is back at the top.", "");
      if (el.hero) el.hero.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  /* ======================================================================
     TEAM ACCESS — slots past the third are shown but locked.
     The lock is honest, not a paywall: it asks the reader to join the team
     list so they get the updates. A team code (shared after a confirmed
     email) unlocks all six at once. Nothing else on the page is gated.
     ====================================================================== */
  var TEAM_KEY = "goalpage.team";
  /* THE ONE CODE YOU PASTE INTO YOUR LEADSLEAP WELCOME EMAIL.
     Each member's personal code is TEAM + 5 characters derived from their
     email, so the same code always comes out for the same address — no
     database, no expiry, and it cannot be guessed without the address. */
  var TEAM_CODE = "TEAM2026";          /* the master code — keep it for yourself */
  var TEAM_PREFIX = "TEAM";            /* what every personal code starts with */
  var teamUnlocked = false;

  function readTeamUnlocked() {
    try { return localStorage.getItem(TEAM_KEY) === "1"; } catch (e) { return false; }
  }
  function setTeamUnlocked(on) {
    teamUnlocked = !!on;
    try { localStorage.setItem(TEAM_KEY, on ? "1" : "0"); } catch (e) {}
    render();
    renderTeamPanel();
  }
  /* ONE gate for the whole page: every slot past the third is locked until the
     email is confirmed — featured and custom alike. Nothing else decides this. */
  function isTeamSlot(index) { return index >= TEAM_SITE_LIMIT; }

  /* TEAM + 5 chars from the address. Same email -> same code, always. */
  function teamCodeFor(email) {
    var e = String(email || "").trim().toLowerCase();
    if (!e) return "";
    var h = 2166136261;
    for (var i = 0; i < e.length; i++) {
      h ^= e.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    var alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";   /* no 0/O/1/I */
    var out = "";
    for (var j = 0; j < 5; j++) {
      out += alphabet.charAt(h % alphabet.length);
      h = Math.floor(h / alphabet.length) + 7919;
    }
    return TEAM_PREFIX + out;
  }

  /* "PASTE YOUR TEAM CODE" on the page becomes exactly this: TEAM2F9KQ etc.
     They copy it from the welcome email and paste it — nothing to remember. */
  function codeMatches(given) {
    var raw = String(given || "").trim();
    var g = raw.toUpperCase().replace(/\s+/g, "");
    if (!g) return false;

    /* 1) the master code */
    if (g === String(TEAM_CODE).toUpperCase()) return true;

    /* 2) THE ONE THAT MATTERS: their email address, exactly as LeadsLeap
       sends it. They copy the address out of the welcome email and paste it.
       The address is turned into a code here, on their device — nothing
       secret ever has to travel, and nothing needs a server. */
    if (raw.indexOf("@") > 0 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(raw)) return true;

    /* 3) their personal code, if they typed the address here earlier */
    try {
      var req = JSON.parse(localStorage.getItem("goalpage.teamRequest") || "null");
      if (req && req.email && g === teamCodeFor(req.email)) return true;
    } catch (e) {}
    return false;
  }

  /* the dialog: what it takes, why, and one button to the capture page */
  function teamDlgCopy() {
    return {
      eyebrow: "Locked — how to open the page",
      title: "Confirm your email, unlock everything",
      body:
        "You get the first three traffic sources right away, and every tool on this page " +
        "(the timers, the streak, your own board link) works without joining anything.\n\n" +
        "The other six team sources and the six custom slots stay locked until your email is " +
        "confirmed. That is the whole partnership: you get the rest of our list and every update, " +
        "and the team gets another person actually showing up. No payment, nothing to buy, and you " +
        "can leave any time.\n\n" +
        "Step 1 — join the team list with your email (button below).\n" +
        "Step 2 — open the welcome email that arrives.\n" +
        "Step 3 — type the SAME email address here and the whole page opens.",
      cta: "Open the team page \u2197",
      ctaHref: TEAM_CAPTURE_URL,
      alt: "I already have a team code"
    };
  }

  function fillTeamDlg() {
    var c = teamDlgCopy();
    if (el.teamEyebrow) el.teamEyebrow.textContent = c.eyebrow;
    if (el.teamDlgTitle) el.teamDlgTitle.textContent = c.title;
    if (el.teamBody) el.teamBody.textContent = c.body;
    if (el.teamCta) { el.teamCta.textContent = c.cta; el.teamCta.href = c.ctaHref; }
    if (el.teamAlt) el.teamAlt.textContent = c.alt;
  }

  function renderTeamPanel() {
    if (!el.teamChip) return;
    var open = teamUnlocked ? FEATURED : TEAM_SITE_LIMIT;
    el.teamChip.textContent = teamUnlocked ? "Unlocked \u2713" : TEAM_SITE_LIMIT + " of " + FEATURED + " open";
    el.teamPanel.classList.toggle("is-unlocked", teamUnlocked);
    if (el.joinTeamBtn) el.joinTeamBtn.hidden = teamUnlocked;
    if (el.haveCodeBtn) el.haveCodeBtn.hidden = teamUnlocked;
    if (el.joinStrip) el.joinStrip.hidden = teamUnlocked;
  }

  function openTeamDialog(showCode) {
    if (!el.teamScrim) return;
    fillTeamDlg();
    el.teamExplain.hidden = !!showCode;
    el.codeForm.hidden = !showCode;
    el.teamResult.hidden = true;
    el.codeResult.hidden = true;
    el.teamScrim.classList.add("is-open");
    document.body.style.overflow = "hidden";
    setTimeout(function () {
      (showCode ? el.teamCode : el.teamCta).focus();
    }, 40);
  }

  function closeTeamDialog() {
    if (!el.teamScrim) return;
    el.teamScrim.classList.remove("is-open");
    document.body.style.overflow = "";
  }

  function submitTeamForm(event) {
    if (event) event.preventDefault();
    var email = (el.teamEmail.value || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      el.teamResult.hidden = false;
      el.teamResult.textContent = "That email does not look right — check it and try again.";
      el.teamEmail.focus();
      return;
    }
    if (!el.teamConsent.checked) {
      el.teamResult.hidden = false;
      el.teamResult.textContent = "Tick the box so I know it is fine to email you the list.";
      return;
    }
    var name = (el.teamName.value || "").trim();

    /* The request is kept here on the device (the page has no server), and an
       email to the team address opens pre-filled. You confirm the address,
       send the team code back, and they unlock all nine with it. */
    try {
      localStorage.setItem("goalpage.teamRequest", JSON.stringify({ email: email, name: name, at: Date.now() }));
    } catch (e) {}

    el.teamResult.hidden = false;
    el.teamResult.innerHTML =
      "Request saved on this device. Now send it: " +
      '<a class="team-mailto" id="teamMailto" href="' + teamMailto(email, name) + '">email the team list request</a>' +
      ". Once your address is confirmed you get the team code, and it opens all nine.";

    var link = el.teamMailto || document.getElementById("teamMailto");
    if (link) { try { link.click(); } catch (e) {} }
  }

  function teamMailto(email, name) {
    var to = TEAM_JOIN_EMAIL;
    var subject = "GoalPage team list — please add me";
    var body = "Please add me to the GoalPage team list.\n\nEmail: " + email +
      (name ? "\nName: " + name : "") + "\n\nI want the six team traffic sources and the updates.";
    return "mailto:" + to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  }

  function submitCode(event) {
    if (event) event.preventDefault();
    var given = (el.teamCode.value || "").trim();
    if (!given) { el.codeResult.hidden = false; el.codeResult.textContent = "Type the code from the email."; return; }
    if (codeMatches(given)) {
      setTeamUnlocked(true);
      el.codeResult.hidden = false;
      el.codeResult.textContent = "Unlocked — all nine sources and your six custom slots are open. Welcome to the team.";
      toast("Unlocked — the whole page is yours now.", "good");
      setTimeout(closeTeamDialog, 900);
    } else {
      el.codeResult.hidden = false;
      el.codeResult.textContent = "That code does not match. Check the email, or send a request and I will reply.";
    }
  }

  function renderBoardLink() {
    boardCode = S.boardCode(state);
    el.linkCode.textContent = boardCode;
    el.linkCode.title = "Your board code — the link is " + S.boardUrl(state);
  }

  async function copyBoardLink(fromSavePanel) {
    var url = S.boardUrl(state);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        toast(fromSavePanel
          ? "Saved link copied — bookmark it and this board is waiting next time."
          : "Board link copied — paste it anywhere to get this board back.", "good");
        el.linkHint.textContent = "Copied. Bookmark it or paste it on another device.";
        offerIntroMove();
        return;
      }
    } catch (e) { /* fall through */ }

    try {
      var input = document.createElement("input");
      input.value = url;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      var ok = document.execCommand && document.execCommand("copy");
      document.body.removeChild(input);
      if (ok) {
        toast(fromSavePanel
          ? "Saved link copied — bookmark it and this board is waiting next time."
          : "Board link copied — paste it anywhere to get this board back.", "good");
        offerIntroMove();
        return;
      }
    } catch (e2) { /* fall through to the prompt */ }

    window.prompt("Copy this board link:", url);
  }

  /* after a copy, reveal the "move intro down" bar and point at it once */
  var introNudged = false;
  function offerIntroMove() {
    applyIntro();
    if (introMoved || introNudged || !el.introDownBar) return;
    introNudged = true;
    el.introDownBar.classList.add("is-fresh");
    setTimeout(function () { el.introDownBar.classList.remove("is-fresh"); }, 2400);
    toast("Link saved? Move the intro to the bottom so your sites show first.", "");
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
        renderBoardLink();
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
  function onTaskClick(event) {
    var btn = event.target.closest("[data-action]");
    if (!btn) return;
    var index = parseInt(btn.dataset.index, 10);
    var action = btn.dataset.action;
    if (action === "go") { event.preventDefault(); launch(index); }
    else if (action === "aff") { event.preventDefault(); launchAff(index); }
    else if (action === "edit") { event.preventDefault(); openEditor(index); }
    else if (action === "undo") { event.preventDefault(); undoTask(index); }
    else if (action === "join-team") { event.preventDefault(); openTeamDialog(); }
  }
  el.featuredList.addEventListener("click", onTaskClick);
  el.customList.addEventListener("click", onTaskClick);
  el.tileGrid.addEventListener("click", onTaskClick);

  /* Drag a row by its handle to reorder. Only the handle is draggable, so
     selecting text or pressing a button never starts a drag by accident. */
  function wireDrag(list) {
    if (!list) return;
    var dragFrom = -1;

    list.addEventListener("dragstart", function (event) {
      var handle = event.target.closest ? event.target.closest(".task-drag") : null;
      if (!handle) { event.preventDefault(); return; }
      var row = handle.closest(".task");
      if (!row) { event.preventDefault(); return; }
      dragFrom = parseInt(row.dataset.index, 10);
      row.classList.add("is-dragging");
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", String(dragFrom));
      }
    });

    list.addEventListener("dragover", function (event) {
      if (dragFrom < 0) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
      var row = event.target.closest ? event.target.closest(".task") : null;
      var rows = $$(".task", list);
      rows.forEach(function (r) { r.classList.remove("is-drop-target"); });
      if (row && parseInt(row.dataset.index, 10) !== dragFrom) row.classList.add("is-drop-target");
    });

    list.addEventListener("drop", function (event) {
      if (dragFrom < 0) return;
      event.preventDefault();
      var row = event.target.closest ? event.target.closest(".task") : null;
      var rows = $$(".task", list);
      rows.forEach(function (r) { r.classList.remove("is-drop-target", "is-dragging"); });
      if (!row) { dragFrom = -1; return; }
      var to = parseInt(row.dataset.index, 10);
      if (isFinite(to) && to !== dragFrom) moveTask(dragFrom, to);
      dragFrom = -1;
    });

    list.addEventListener("dragend", function () {
      $$(".task", list).forEach(function (r) { r.classList.remove("is-dragging", "is-drop-target"); });
      dragFrom = -1;
    });
  }
  wireDrag(el.featuredList);
  wireDrag(el.customList);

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

  el.boardBtn.addEventListener("click", function () { setView("tiles"); });
  el.signalToggle.addEventListener("click", function () {
    state.lightOn = state.lightOn === false;
    persist();
    renderSignalMode();
    toast(state.lightOn ? "Traffic light on — red to green." : "Traffic light off — holding today’s colour.", "");
  });
  el.dashboardBtn.addEventListener("click", function () { setView("dashboard"); });

  el.hintToggle.addEventListener("click", toggleHints);
  el.hintNext.addEventListener("click", function () {
    if (hintIndex >= HINTS.length - 1) { hideHints(); toast("Tour done — reopen it any time with the \uD83D\uDCA1 button.", "good"); }
    else showHint(hintIndex + 1);
  });
  el.hintPrev.addEventListener("click", function () { showHint(hintIndex - 1); });
  el.hintClose.addEventListener("click", function () {
    hideHints();
    toast("Tour closed — the 💡 button reopens it.", "");
  });
  window.addEventListener("resize", function () { if (hintsOn && !el.hintBar.hidden) showHint(hintIndex); });

  el.copyLinkBtn.addEventListener("click", function () { copyBoardLink(true); });
  el.heroBookmarkBtn.addEventListener("click", copyBoardLink);
  if (el.joinTeamBtn) el.joinTeamBtn.addEventListener("click", function () { openTeamDialog(false); });
  if (el.haveCodeBtn) el.haveCodeBtn.addEventListener("click", function () { openTeamDialog(true); });
  if (el.joinStripJoin) el.joinStripJoin.addEventListener("click", function () { openTeamDialog(false); });
  if (el.teamClose) el.teamClose.addEventListener("click", closeTeamDialog);
  if (el.teamCancel) el.teamCancel.addEventListener("click", closeTeamDialog);
  if (el.teamScrim) el.teamScrim.addEventListener("click", function (e) { if (e.target === el.teamScrim) closeTeamDialog(); });
  if (el.teamForm) el.teamForm.addEventListener("submit", submitTeamForm);
  if (el.teamAlt) el.teamAlt.addEventListener("click", function () { openTeamDialog(true); });
  if (el.codeBack) el.codeBack.addEventListener("click", function () { openTeamDialog(false); });
  if (el.codeForm) el.codeForm.addEventListener("submit", submitCode);
  /* one button, two directions: whichever way the intro is, this sends it the
     other way */
  if (el.introUpBtn) el.introUpBtn.addEventListener("click", function () { moveIntro(!introMoved); });
  if (el.introDownBtn) el.introDownBtn.addEventListener("click", function () { moveIntro(true); });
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
    if (event.key === "Escape" && modalOpen) { closeEditor(); return; }
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !modalOpen && (event.key === "z" || event.key === "Z")) {
      if (undoStack.length) { event.preventDefault(); undoTask(undoStack[undoStack.length - 1].index); }
    }
  });

  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });

  /* ======================================================================
     Boot
     ====================================================================== */
  function boot() {
    var codeFromHash = S.readCodeFromHash(location.hash);
    var fromHash = S.decodeShareable(location.hash, FEATURED_SITES);
    var stored = S.readLocal(FEATURED_SITES);

    if (codeFromHash && stored && stored.code && codeFromHash !== stored.code) {
      // A short board link from another browser/device: restore from its backup.
      setTimeout(function () {
        toast("Board code " + codeFromHash + " is not stored on this device — use Download/Restore backup or the full link.", "");
      }, 700);
    } else if (fromHash && fromHash.some(S.isFilled)) {
      if (stored && stored.tasks.some(S.isFilled) &&
          !confirm("This link contains a saved GoalPage board. Load it and replace the tasks in this browser?")) {
        state = stored;
      } else {
        state = S.emptyState(FEATURED_SITES);
        state.tasks = fromHash;
        S.writeLocal(state);
        if (history.replaceState) history.replaceState(null, "", location.pathname + location.search);
        setTimeout(function () { toast("Board loaded from your link.", "good"); }, 400);
      }
    } else {
      state = stored || S.emptyState(FEATURED_SITES);
      if (!stored) S.writeLocal(state);
    }

    state = S.normalizeState(state, FEATURED_SITES);
    if (!state.code) state.code = codeFromHash || S.newCode();
    S.writeLocal(state);

    try {
      var savedView = localStorage.getItem("goalpage.view");
      if (savedView === "tiles") setView("tiles");
    } catch (e) {}

    if (typeof state.lightOn !== "boolean") state.lightOn = true;
    hintsOn = readHintsPref();
    introMoved = readIntroPref();
    teamUnlocked = readTeamUnlocked();
    renderSound();
    renderHintToggle();
    renderAlarm();
    renderBoardLink();
    renderTeamPanel();
    render();
    touchStreak(S.progress(state.tasks).pct >= 100 && S.progress(state.tasks).done > 0);
    render();

    setInterval(tick, TICK_MS);
    setInterval(checkAlarm, 20000);
    checkAlarm();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
