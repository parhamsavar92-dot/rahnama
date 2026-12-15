/* ==========================================================================
   رهنما — ابزار مطالعهٔ هوشمند  |  lab-plan.js
   زبانهٔ ۱: تایمر تمرکز پومودورو (حلقهٔ پیشرفت، بُوق Web Audio بدون فایل صوتی،
   اعلان رومیزی، ثبت جلسه‌ها در localStorage، نمودار هفت‌روزه).
   زبانهٔ ۲: برنامه‌ساز شب امتحان بر پایهٔ درس‌های پایهٔ ۷، ۸ و ۹ با توزیع وزنی
   فصل‌ها، بودجهٔ دقیقهٔ روزانه، روز «مرور نهایی» و تیک‌های ماندگار.
   کلیدها: lab:sessions · lab:plan · r14:focus (حالت تمرکز خودِ سایت)
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document, FA = "۰۱۲۳۴۵۶۷۸۹", AR = "٠١٢٣٤٥٦٧٨٩";
  var K_SES = "lab:sessions", K_PLAN = "lab:plan", K_FOCUS = "r14:focus";
  var MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  var WD = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه", "شنبه"];
  var WDS = ["ی", "د", "س", "چ", "پ", "ج", "ش"];
  var U = {}, reduced = false, DATA = {}, PICK = [], PLAN = null, DONE = {}, mem = {};
  var RANGES = { cfgFocus: [1, 180], cfgShort: [1, 60], cfgLong: [1, 120], cfgCycles: [1, 12], pDays: [1, 60], pMinutes: [10, 720] };

  /* ---------- کمکی‌های عمومی ---------- */
  function $(id) { return D.getElementById(id); }
  function fa(v) { return String(v).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function toLatin(v) {
    return String(v == null ? "" : v).replace(/[۰-۹]/g, function (d) { return String(FA.indexOf(d)); }).replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); });
  }
  /* هم رقم فارسی/عربی و هم لاتین پذیرفته می‌شود */
  function num(v, def) {
    var n = parseFloat(toLatin(v).replace(/[٫،,]/g, ".").replace(/[^\d.\-]/g, ""));
    return isFinite(n) ? n : def;
  }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function ready(fn) { if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", fn); else fn(); }
  function kpi(b, s) { return '<div class="ow-kpi"><b>' + b + '</b><span>' + s + "</span></div>"; }

  /* ---------- تاریخ ---------- */
  function startOfToday() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function dateKey(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function weekStart() {                     /* شنبه، آغاز هفتهٔ ایرانی */
    var x = startOfToday();
    x.setDate(x.getDate() - ((x.getDay() + 1) % 7));
    return x;
  }
  function toJalali(gy, gm, gd) {            /* میلادی → شمسی */
    var gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    var jy = gy <= 1600 ? 0 : 979;
    gy -= gy <= 1600 ? 621 : 1600;
    var gy2 = gm > 2 ? gy + 1 : gy;
    var days = 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) - 80 + gd + gdm[gm - 1];
    jy += 33 * Math.floor(days / 12053); days %= 12053;
    jy += 4 * Math.floor(days / 1461); days %= 1461;
    if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
    var jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
    return [jy, jm, 1 + (days < 186 ? days % 31 : (days - 186) % 30)];
  }
  function faDate(d) {
    var j = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    return WD[d.getDay()] + " " + fa(j[2]) + " " + MONTHS[j[1] - 1] + " " + fa(j[0]);
  }

  /* ---------- ذخیره‌سازی بی‌خطر (بدون localStorage هم کار می‌کند) ---------- */
  function lsGet(k, def) {
    try {
      var raw = W.localStorage.getItem(k);
      if (raw !== null && raw !== undefined) return JSON.parse(raw);
    } catch (e) { }
    return (k in mem) ? mem[k] : def;
  }
  function lsSet(k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { mem[k] = v; } }
  function lsDel(k) { try { W.localStorage.removeItem(k); } catch (e) { } delete mem[k]; }

  /* ---------- خواندن دادهٔ JSON: وب با fetch، فایل محلی با نسخهٔ .json.js ---------- */
  var ROOT = (function () {
    var src = (D.currentScript && D.currentScript.src) || "", t = D.querySelector('script[src*="lab-plan.js"]');
    if (!src && t) src = t.src;
    try {
      var u = new URL(src, location.href); u.search = ""; u.hash = "";
      return u.href.replace(/[^\/]*$/, "").replace(/assets\/$/, "");
    } catch (e) { return ""; }
  })();
  function url(p) {
    var s = String(p == null ? "" : p).replace(/^\/+/, "");
    try { return new URL(s, ROOT).href; } catch (e) { return s; }
  }
  function jsonViaScript(p, abs) {
    return new Promise(function (resolve, reject) {
      var box = W.G8JSON = W.G8JSON || {};
      if (box[p]) { resolve(box[p]); return; }
      var s = D.createElement("script");
      s.src = abs + ".js";
      s.onload = function () { box[p] ? resolve(box[p]) : reject(new Error("data")); };
      s.onerror = function () { reject(new Error("data")); };
      D.head.appendChild(s);
    });
  }
  function jsonLoad(p) {
    var abs = url(p);
    if (location.protocol === "file:") return jsonViaScript(p, abs);
    return fetch(abs).then(function (r) {
      if (!r.ok) throw new Error("http");
      return r.json();
    }).catch(function () { return jsonViaScript(p, abs); });
  }

  /* ---------- پیام درون‌صفحه ---------- */
  function msg(el, text, kind, ms) {
    if (!el) return;
    el.textContent = text || "";
    el.className = "ow-msg" + (kind ? " " + kind : "");
    el.hidden = !text;
    if (el._t) W.clearTimeout(el._t);
    if (text && ms) el._t = W.setTimeout(function () { el.hidden = true; }, ms);
  }

  /* ========================================================================
     زبانه‌ها (با پیمایش کلیدهای جهت‌دار)
     ======================================================================== */
  function wireTabs() {
    if (!U.tabs) return;
    var tabs = [].slice.call(U.tabs.querySelectorAll(".ow-tab"));
    function show(name, focusIt) {
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-tab") === name;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        if (on && focusIt) { try { t.focus(); } catch (e) { } }
      });
      [].forEach.call(D.querySelectorAll(".ow-pane"), function (p) {
        p.setAttribute("data-on", p.getAttribute("data-pane") === name ? "1" : "0");
      });
      if (name === "planner") renderPlan();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { show(t.getAttribute("data-tab")); });
      t.addEventListener("keydown", function (e) {
        var n = -1;
        if (e.key === "ArrowLeft") n = i + 1;          /* در RTL چپ = زبانهٔ بعدی */
        else if (e.key === "ArrowRight") n = i - 1;
        else if (e.key === "Home") n = 0;
        else if (e.key === "End") n = tabs.length - 1;
        if (n < 0 || n >= tabs.length) return;
        e.preventDefault();
        show(tabs[n].getAttribute("data-tab"), true);
      });
    });
  }

  /* ========================================================================
     تایمر تمرکز (پومودورو)
     ======================================================================== */
  var T = { focus: 25, short: 5, long: 15, cycles: 4, phase: "focus", cycle: 1, remain: 1500, total: 1500, running: false, endAt: 0, iv: 0, ctx: null, len: 0, ring: null, title: "" };

  function phaseMinutes(p) { return p === "focus" ? T.focus : (p === "short" ? T.short : T.long); }
  function phaseLabel(p) { return p === "focus" ? "زمان تمرکز" : (p === "short" ? "استراحت کوتاه" : "استراحت بلند"); }
  function mmss(sec) { sec = Math.max(0, Math.round(sec)); return pad2(Math.floor(sec / 60)) + ":" + pad2(sec % 60); }

  function initRing() {
    T.ring = $("labRingProg");
    if (!T.ring) return;
    T.len = 2 * Math.PI * (parseFloat(T.ring.getAttribute("r")) || 62);
    T.ring.style.strokeDasharray = T.len.toFixed(2);
    T.ring.style.strokeDashoffset = "0";
    if (reduced) T.ring.style.transition = "none";   /* احترام به prefers-reduced-motion */
  }
  function drawRing() {
    if (!T.ring || !T.len) return;
    T.ring.style.strokeDashoffset = (T.len * (1 - clamp(T.total ? T.remain / T.total : 0, 0, 1))).toFixed(2);
  }
  function drawTimer() {
    if (U.time) U.time.textContent = fa(mmss(T.remain));
    if (U.phase) U.phase.textContent = phaseLabel(T.phase);
    if (U.cycle) U.cycle.textContent = "چرخهٔ " + fa(T.cycle) + " از " + fa(T.cycles);
    if (U.ring) U.ring.setAttribute("data-break", T.phase === "focus" ? "0" : "1");
    drawRing();
  }
  function setTitle() {
    if (!T.title) T.title = D.title;
    D.title = T.running ? (fa(mmss(T.remain)) + " — " + phaseLabel(T.phase) + " | رهنما") : T.title;
  }
  function readCfg() {
    T.focus = Math.round(clamp(num(U.cfgFocus && U.cfgFocus.value, 25), 1, 180));
    T.short = Math.round(clamp(num(U.cfgShort && U.cfgShort.value, 5), 1, 60));
    T.long = Math.round(clamp(num(U.cfgLong && U.cfgLong.value, 15), 1, 120));
    T.cycles = Math.round(clamp(num(U.cfgCycles && U.cfgCycles.value, 4), 1, 12));
    if (U.cfgFocus) U.cfgFocus.value = String(T.focus);
    if (U.cfgShort) U.cfgShort.value = String(T.short);
    if (U.cfgLong) U.cfgLong.value = String(T.long);
    if (U.cfgCycles) U.cfgCycles.value = String(T.cycles);
    if (T.cycle > T.cycles) T.cycle = T.cycles;
  }
  function setPhase(phase, autoStart) {
    T.phase = phase;
    T.total = Math.max(60, Math.round(phaseMinutes(phase) * 60));
    T.remain = T.total;
    drawTimer(); setTitle();
    if (autoStart) startTimer();
  }
  function startTimer() {
    if (T.running) return;
    if (T.remain <= 0) T.remain = T.total;
    T.running = true;
    T.endAt = Date.now() + T.remain * 1000;
    if (T.iv) W.clearInterval(T.iv);
    T.iv = W.setInterval(tick, 250);
    unlockAudio();
    drawTimer(); setTitle();
    if (U.live) U.live.textContent = "در حال اجرا — " + phaseLabel(T.phase) + " تا " + fa(mmss(T.remain));
  }
  function pauseTimer() {
    if (!T.running) return;
    T.remain = Math.max(0, Math.round((T.endAt - Date.now()) / 1000));
    T.running = false;
    if (T.iv) { W.clearInterval(T.iv); T.iv = 0; }
    drawTimer(); setTitle();
    if (U.live) U.live.textContent = "توقف موقت — " + phaseLabel(T.phase) + " در " + fa(mmss(T.remain)) + " باقی‌مانده";
  }
  function tick() {
    if (!T.running) return;
    var left = Math.max(0, Math.round((T.endAt - Date.now()) / 1000));
    if (left !== T.remain) { T.remain = left; drawTimer(); setTitle(); }
    if (left <= 0) completePhase();
  }
  function completePhase() {
    if (T.iv) { W.clearInterval(T.iv); T.iv = 0; }
    var finished = T.phase;
    T.running = false;
    if (finished === "focus") recordSession(T.focus);
    beep(finished === "focus" ? 3 : 2);
    notify(finished === "focus" ? "جلسهٔ تمرکز تمام شد" : "زمان استراحت تمام شد",
      finished === "focus" ? "حالا کمی استراحت کن." : "برگرد سر مطالعه.");
    advance(finished, true);                       /* جابه‌جایی خودکار مرحله */
  }
  function advance(from, autoStart) {
    var next;
    if (from === "focus") next = (T.cycle >= T.cycles) ? "long" : "short";
    else {
      if (from === "long") T.cycle = 1; else T.cycle = Math.min(T.cycles, T.cycle + 1);
      next = "focus";
    }
    setPhase(next, autoStart);
    if (U.live) U.live.textContent = "مرحلهٔ تازه: " + phaseLabel(next) + " — " + fa(Math.round(T.total / 60)) + " دقیقه";
  }
  function resetTimer() {
    if (T.iv) { W.clearInterval(T.iv); T.iv = 0; }
    T.running = false;
    T.cycle = 1;
    setPhase("focus", false);
    if (U.live) U.live.textContent = "تایمر بازنشانی شد.";
  }
  function skipPhase() {
    var wasRunning = T.running;
    if (T.iv) { W.clearInterval(T.iv); T.iv = 0; }
    T.running = false;
    advance(T.phase, wasRunning);                  /* بدون ثبت جلسه، فقط ردکردن */
    if (U.live) U.live.textContent = "مرحله رد شد؛ جلسه‌ای ثبت نشد.";
  }

  /* ---------- بُوق با Web Audio (بدون فایل صوتی) ---------- */
  function unlockAudio() {
    try {
      var AC = W.AudioContext || W.webkitAudioContext;
      if (!AC) return;
      if (!T.ctx) T.ctx = new AC();
      if (T.ctx.state === "suspended" && T.ctx.resume) T.ctx.resume();
    } catch (e) { }
  }
  function beep(times) {
    try {
      unlockAudio();
      if (!T.ctx) return;
      var t0 = T.ctx.currentTime + 0.02, n = Math.max(1, times || 1);
      for (var i = 0; i < n; i++) {
        var at = t0 + i * 0.24, o = T.ctx.createOscillator(), g = T.ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(i % 2 ? 660 : 880, at);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.2, at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.19);
        o.connect(g); g.connect(T.ctx.destination);
        o.start(at); o.stop(at + 0.22);
      }
    } catch (e) { }
  }

  /* ---------- اعلان رومیزی: اجازه فقط با کلیک کاربر ---------- */
  function notify(title, body) {
    try {
      if (typeof W.Notification === "undefined" || W.Notification.permission !== "granted") return;
      new W.Notification(title, { body: body || "", dir: "rtl", lang: "fa", tag: "rahnama-lab" });
    } catch (e) { }
  }
  function askNotify() {
    try {
      if (typeof W.Notification === "undefined") { msg(U.tmsg, "این مرورگر اعلان رومیزی ندارد؛ بُوق پایان هر مرحله کار می‌کند.", "info", 6000); return; }
      if (W.Notification.permission === "granted") { msg(U.tmsg, "اعلان رومیزی از قبل فعال است.", "good", 4000); return; }
      if (W.Notification.permission === "denied") { msg(U.tmsg, "اجازهٔ اعلان رد شده است؛ از تنظیمات مرورگر اجازه بده.", "bad", 7000); return; }
      var done = function (res) {
        res = String(res || (W.Notification && W.Notification.permission) || "");
        msg(U.tmsg, res === "granted" ? "اعلان رومیزی فعال شد." : "اجازهٔ اعلان داده نشد؛ بُوق همچنان کار می‌کند.", res === "granted" ? "good" : "info", 5000);
      };
      var p = W.Notification.requestPermission(done);
      if (p && p.then) p.then(done).catch(function () { });
    } catch (e) { }
  }

  /* ---------- حالت تمرکز سایت (کلاس r14-focus) ---------- */
  function focusSupported() {
    try {
      for (var i = 0; i < D.styleSheets.length; i++) {
        var rules = null;
        try { rules = D.styleSheets[i].cssRules; } catch (e) { rules = null; }
        if (!rules) continue;
        for (var j = 0; j < rules.length; j++) {
          var sel = rules[j] && rules[j].selectorText;
          if (sel && sel.indexOf("r14-focus") >= 0) return true;
        }
      }
    } catch (e) { }
    return false;
  }
  function initFocusSwitch() {
    if (!U.focusSw) return;
    var on = false;
    try { on = D.body.classList.contains("r14-focus"); } catch (e) { on = false; }
    U.focusSw.setAttribute("aria-pressed", on ? "true" : "false");
    if (!focusSupported()) {                     /* صفحه استایل حالت تمرکز ندارد */
      U.focusSw.setAttribute("title", "استایل حالت تمرکز در این صفحه پیدا نشد.");
      return;
    }
    U.focusSw.addEventListener("click", function () {
      var next = U.focusSw.getAttribute("aria-pressed") !== "true";
      try { D.body.classList.toggle("r14-focus", next); } catch (e) { }
      lsSet(K_FOCUS, next);
      U.focusSw.setAttribute("aria-pressed", next ? "true" : "false");
      msg(U.tmsg, next ? "حالت تمرکز روشن شد." : "حالت تمرکز خاموش شد.", "info", 3000);
    });
  }

  /* ========================================================================
     جلسه‌ها، آمار و نمودار هفت‌روزه
     ======================================================================== */
  function sessions() { var r = lsGet(K_SES, []); return Array.isArray(r) ? r : []; }
  function recordSession(minutes) {
    var rows = sessions(), mins = Math.round(clamp(num(minutes, T.focus), 1, 600));
    rows.push({
      date: dateKey(new Date()), minutes: mins,
      subject: (U.subject && U.subject.value || "").trim() || "مطالعهٔ آزاد",
      lesson: (U.lesson && U.lesson.value || "").trim() || "—"
    });
    if (rows.length > 800) rows = rows.slice(-800);
    lsSet(K_SES, rows);
    renderStats();
    if (U.live) U.live.textContent = "جلسهٔ " + fa(mins) + " دقیقه‌ای ثبت شد. آمار به‌روز شد.";
  }
  function hours(total) { return total < 60 ? fa(total) + " دقیقه" : fa(Math.floor(total / 60)) + " ساعت و " + fa(total % 60) + " دقیقه"; }
  function last7() {
    var out = [], t = startOfToday(), tk = dateKey(t), rows = sessions();
    for (var i = 6; i >= 0; i--) {
      var d = addDays(t, -i), k = dateKey(d), m = 0;
      rows.forEach(function (r) { if (r && r.date === k) m += (num(r.minutes, 0) || 0); });
      out.push({ key: k, min: Math.round(m), label: WDS[d.getDay()], isToday: k === tk });
    }
    return out;
  }
  function renderStats() {
    var rows = sessions(), today = dateKey(startOfToday()), ws = dateKey(weekStart());
    var todayMin = 0, weekMin = 0, total = 0, bySub = {};
    rows.forEach(function (r) {
      if (!r || typeof r !== "object") return;
      var m = Math.round(num(r.minutes, 0) || 0);
      total += m;
      if (r.date === today) todayMin += m;
      if (r.date && r.date >= ws) weekMin += m;
      var s = String(r.subject || "مطالعهٔ آزاد");
      bySub[s] = (bySub[s] || 0) + m;
    });
    var days = last7(), week7 = days.reduce(function (a, d) { return a + d.min; }, 0), left = planDaysLeft();
    if (U.heroKpis) U.heroKpis.innerHTML = kpi(fa(todayMin) + " دقیقه", "تمرکز امروز") + kpi(fa(weekMin) + " دقیقه", "این هفته") +
      kpi(fa(rows.length), "جلسهٔ ثبت‌شده") + kpi(left === null ? "—" : fa(left) + " روز", "تا امتحان");
    if (U.stats) U.stats.innerHTML = kpi(fa(todayMin) + " دقیقه", "مجموع امروز") + kpi(fa(weekMin) + " دقیقه", "مجموع این هفته") +
      kpi(hours(total), "مجموع کل") + kpi(fa(Math.round(week7 / 7)) + " دقیقه", "میانگین ۷ روز");
    if (U.subjects) {
      var keys = Object.keys(bySub).sort(function (a, b) { return bySub[b] - bySub[a]; });
      U.subjects.innerHTML = keys.length ? keys.map(function (k) {
        var pct = total ? Math.round(bySub[k] / total * 100) : 0;
        return '<div class="ow-opt"><div class="t"><b>' + esc(k) + "</b><span>" + fa(bySub[k]) + " دقیقه · " + fa(pct) +
          '% از تمرکز ثبت‌شده</span></div><div style="width:74px"><div class="lab-prog"><i style="width:' + pct + '%"></i></div></div></div>';
      }).join("") : '<div class="ow-note">هنوز جلسه‌ای ثبت نشده است.</div>';
    }
    if (U.chart) renderChart(days);
  }
  function renderChart(days) {
    var max = Math.max.apply(null, days.map(function (d) { return d.min; }).concat([30]));
    var w = 320, h = 148, pad = 24, base = h - 22, top = 26, bw = (w - pad * 2) / 7;
    var p = ['<svg class="lab-chart" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="نمودار دقیقه‌های مطالعهٔ هفت روز گذشته">'];
    p.push('<line x1="' + pad + '" y1="' + base + '" x2="' + (w - pad) + '" y2="' + base + '" stroke="currentColor" stroke-opacity=".16"/>');
    days.forEach(function (d, i) {
      var bh = Math.max(3, Math.round((base - top) * (d.min / max)));
      var x = pad + i * bw + bw * 0.17, y = base - bh, cx = x + bw * 0.33;
      p.push('<rect class="bar' + (d.isToday ? " today" : "") + (d.min ? "" : " bar-empty") + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) +
        '" width="' + (bw * 0.66).toFixed(1) + '" height="' + bh + '" rx="3"/>');
      p.push('<text class="v" x="' + cx.toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" text-anchor="middle">' + fa(d.min) + "</text>");
      p.push('<text x="' + cx.toFixed(1) + '" y="' + (h - 8) + '" text-anchor="middle">' + d.label + "</text>");
    });
    p.push("</svg>");
    U.chart.innerHTML = p.join("") + '<div class="ow-note" style="margin-top:6px">مجموع هفت روز گذشته: ' +
      hours(days.reduce(function (a, d) { return a + d.min; }, 0)) + "</div>";
  }
  function wipeSessions() {
    if (!W.confirm("همهٔ جلسه‌های ثبت‌شدهٔ تمرکز پاک شود؟")) return;
    lsDel(K_SES); renderStats();
    msg(U.tmsg, "آمار تمرین پاک شد.", "info", 4000);
  }

  /* ========================================================================
     برنامه‌ساز شب امتحان
     ======================================================================== */
  function planDaysLeft() {
    if (!PLAN || !PLAN.examDate) return null;
    var e = parseDate(PLAN.examDate);
    return e ? Math.max(0, Math.round((e - startOfToday()) / 86400000)) : null;
  }
  function findBook(books, key) {
    for (var i = 0; i < books.length; i++) if (books[i].key === key) return books[i];
    return books[0] || null;
  }
  function chapterOf(g, bookKey, idx, books) {
    var book = findBook(books, bookKey), ch = book && (book.chapters || [])[idx];
    if (!ch) return null;
    return {
      id: g + "|" + book.key + "|" + idx, g: g, book: book.key, subject: book.subject || book.key,
      chapter: ch.s || ("فصل " + (idx + 1)),
      lessons: (ch.lessons || []).map(function (l) { return { b: l.b || "", t: l.t || "" }; })
    };
  }
  function currentBook() {
    var d = DATA[U.grade && U.grade.value];
    return (d && d.books && d.books.length) ? findBook(d.books, U.book && U.book.value) : null;
  }
  function renderBooks() {
    if (!U.book) return;
    var d = DATA[U.grade && U.grade.value];
    U.book.innerHTML = (d && d.books && d.books.length)
      ? d.books.map(function (b) {
        return '<option value="' + esc(b.key) + '">' + esc(b.subject || b.key) + " — " + fa((b.chapters || []).length) + " فصل</option>";
      }).join("")
      : '<option value="">کتابی بارگذاری نشد</option>';
    renderChapters();
  }
  function renderChapters() {
    if (!U.chapters) return;
    var g = U.grade && U.grade.value, d = DATA[g], book = currentBook();
    if (!book) { U.chapters.innerHTML = '<div class="lab-chk-empty">فهرست فصل‌های این کتاب در دسترس نیست.</div>'; return; }
    var q = ((U.search && U.search.value) || "").trim(), rows = [];
    (book.chapters || []).forEach(function (ch, i) {
      var id = g + "|" + book.key + "|" + i, title = ch.s || ("فصل " + fa(i + 1));
      if (q && title.indexOf(q) < 0) return;
      var on = PICK.some(function (c) { return c.id === id; });
      rows.push('<label><input type="checkbox" value="' + esc(id) + '"' + (on ? " checked" : "") + "><span>" + esc(title) +
        "<em>" + fa((ch.lessons || []).length) + " درس · " + esc(book.subject || "") + "</em></span></label>");
    });
    U.chapters.innerHTML = rows.length ? rows.join("") : '<div class="lab-chk-empty">فصلی با این جست‌وجو پیدا نشد.</div>';
  }
  function pickAdd(id) {
    var parts = String(id).split("|"), d = DATA[parts[0]];
    var c = d ? chapterOf(parts[0], parts[1], parseInt(parts[2], 10), d.books) : null;
    if (!c || PICK.some(function (x) { return x.id === c.id; })) return;
    PICK.push(c);
    renderPicked(); renderPlan(); savePlan();
  }
  function pickRemove(id) {
    PICK = PICK.filter(function (c) { return c.id !== id; });
    renderChapters(); renderPicked(); renderPlan(); savePlan();
  }
  /* همهٔ فصل‌های کتاب یا فقط فصل‌های نشان‌داده‌شدهٔ جست‌وجو */
  function addChapters(all) {
    var g = U.grade && U.grade.value, d = DATA[g], book = currentBook();
    if (!book) return;
    var q = ((U.search && U.search.value) || "").trim();
    (book.chapters || []).forEach(function (ch, i) {
      if (!all && q && (ch.s || "").indexOf(q) < 0) return;
      var c = chapterOf(g, book.key, i, d.books);
      if (c && !PICK.some(function (x) { return x.id === c.id; })) PICK.push(c);
    });
    renderChapters(); renderPicked(); renderPlan(); savePlan();
  }
  function renderPicked() {
    if (!U.picked) return;
    if (U.pickedCount) U.pickedCount.textContent = fa(PICK.length);
    U.picked.innerHTML = PICK.length ? PICK.map(function (c) {
      return '<div class="lab-chip"><div><b>پایهٔ ' + fa(c.g) + " · " + esc(c.subject) + " — " + esc(c.chapter) + "</b><span>" +
        fa(c.lessons.length) + ' درس</span></div><button class="ow-btn sm" data-unpick="' + esc(c.id) +
        '" aria-label="برداشتن ' + esc(c.chapter) + '">برداشتن</button></div>';
    }).join("") : '<div class="ow-note">هنوز فصلی انتخاب نشده است.</div>';
  }

  /* ---------- ساخت برنامه‌ی روزبه‌روز ---------- */
  function build() {
    var perDay = Math.round(num(U.pmin && U.pmin.value, 0)), wantDays = Math.round(num(U.pdays && U.pdays.value, 0));
    var examD = parseDate(U.exam && U.exam.value);
    if (!PICK.length) { msg(U.pmsg, "دست‌کم یک فصل را تیک بزن.", "bad"); return; }
    if (!examD) { msg(U.pmsg, "تاریخ امتحان را انتخاب کن.", "bad"); return; }
    if (perDay < 10) { msg(U.pmsg, "دقیقهٔ مطالعهٔ روزانه باید دست‌کم ۱۰ باشد.", "bad"); return; }
    if (wantDays < 1) { msg(U.pmsg, "تعداد روزهای مطالعه باید دست‌کم ۱ باشد.", "bad"); return; }
    var today = startOfToday(), gap = Math.round((examD - today) / 86400000);
    if (gap <= 0) { msg(U.pmsg, "تاریخ امتحان باید بعد از امروز باشد.", "bad"); return; }

    var notes = [], reviewOffset = gap - 1, maxStudy = Math.max(0, reviewOffset);
    var studyDays = Math.min(wantDays, maxStudy);
    if (studyDays < wantDays) notes.push("فرصت باقی‌مانده کمتر از روزهای درخواستی بود؛ برنامه کوتاه شد.");
    var startDate = addDays(today, Math.max(0, maxStudy - studyDays));
    if (maxStudy > studyDays) notes.push("برنامه از " + faDate(startDate) + " شروع می‌شود تا درست پیش از امتحان تمام شود.");

    /* برآورد دقیقهٔ هر درس از روی بودجهٔ کل روزها */
    var totalLessons = PICK.reduce(function (a, c) { return a + Math.max(1, c.lessons.length); }, 0);
    var unit = Math.round(clamp(studyDays ? (studyDays * perDay) / totalLessons : perDay, 5, 30));
    var queues = PICK.map(function (c) { return { c: c, list: c.lessons.slice(), take: 0, total: Math.max(1, c.lessons.length) }; });

    var days = [], d, i;
    for (d = 0; d < studyDays; d++) {
      var left = perDay, items = [];
      for (;;) {
        var pick = null, best = Infinity;
        for (i = 0; i < queues.length; i++) {                    /* فصل با کمترین پیشرفت نسبی = وزن‌دهی بر پایهٔ شمار درس‌ها */
          var q = queues[i];
          if (!q.list.length) continue;
          var prog = q.take / q.total;
          if (prog < best) { best = prog; pick = q; }
        }
        if (!pick) break;
        if (items.length && left - unit < 0) break;              /* بودجهٔ روزانه پر شد */
        var lesson = pick.list.shift(); pick.take++; left -= unit;
        var last = items[items.length - 1];
        if (last && last.q === pick) last.lessons.push(lesson);
        else items.push({ q: pick, lessons: [lesson] });
      }
      days.push({
        date: dateKey(addDays(startDate, d)), kind: "study", title: "روز " + fa(d + 1), minutes: items.length * unit,
        items: items.map(function (it) {
          return { subject: it.q.c.subject, chapter: it.q.c.chapter, lessons: it.lessons, minutes: it.lessons.length * unit };
        })
      });
    }
    /* درس‌های جامانده به «مرور نهایی» (روز پیش از امتحان) می‌روند */
    var leftover = [];
    queues.forEach(function (q) { q.list.forEach(function (l) { leftover.push({ q: q, l: l }); }); });
    var reviewItems = PICK.map(function (c) { return { subject: c.subject, chapter: c.chapter, lessons: [], minutes: 0 }; });
    leftover.forEach(function (x) {
      var it = reviewItems.filter(function (r) { return r.chapter === x.q.c.chapter && r.subject === x.q.c.subject; })[0];
      if (it) it.lessons.push(x.l);
    });
    if (leftover.length) notes.push(fa(leftover.length) + " درس با بودجهٔ فعلی جا نمی‌شد؛ به روز «مرور نهایی» منتقل شد.");
    days.push({ date: dateKey(addDays(today, reviewOffset)), kind: "review", title: "مرور نهایی", minutes: 0, items: reviewItems });

    var keep = {};
    days.forEach(function (x) { keep[x.date] = !!DONE[x.date]; });
    DONE = keep;
    PLAN = { examDate: dateKey(examD), dailyMinutes: perDay, studyDays: studyDays, unit: unit, startDate: dateKey(startDate), days: days, notes: notes };
    savePlan(); renderPlan(); renderStats();
    msg(U.pmsg, "برنامه ساخته شد: " + fa(days.length) + " روز، از " + faDate(startDate) + " تا " + faDate(examD) +
      (notes.length ? " — " + notes[0] : ""), "good", 9000);
  }
  function clearPlan() {
    PLAN = null; DONE = {}; lsDel(K_PLAN);
    renderPlan(); renderStats();
    msg(U.pmsg, "برنامه و تیک‌های آن پاک شد.", "info", 4000);
  }
  function savePlan() { lsSet(K_PLAN, { plan: PLAN, done: DONE, picked: PICK }); }
  function loadPlan() {
    var s = lsGet(K_PLAN, null);
    if (!s || typeof s !== "object") return;
    if (Array.isArray(s.picked)) PICK = s.picked.filter(function (c) { return c && c.id && c.lessons; });
    if (s.plan && s.plan.days && s.plan.days.length) PLAN = s.plan;
    if (s.done && typeof s.done === "object") DONE = s.done;
  }
  function renderPlan() {
    var n = PLAN ? PLAN.days.length : 0;
    var doneN = PLAN ? PLAN.days.filter(function (x) { return DONE[x.date]; }).length : 0;
    var pct = n ? Math.round(doneN / n * 100) : 0, left = planDaysLeft();
    if (U.prog) U.prog.style.width = pct + "%";
    if (U.progWrap) U.progWrap.setAttribute("aria-valuenow", String(pct));
    if (U.planStats) U.planStats.innerHTML = kpi(fa(pct) + "%", "پیشرفت برنامه") +
      kpi(left === null ? "—" : fa(left) + " روز", "تا امتحان") + kpi(fa(PICK.length), "فصل انتخاب‌شده") +
      kpi(PLAN ? fa(PLAN.dailyMinutes) + " دقیقه" : "—", "بودجهٔ روزانه");
    if (!U.days) return;
    if (!PLAN) { U.days.innerHTML = '<div class="ow-note">هنوز برنامه‌ای ساخته نشده است. فصل‌ها را انتخاب کن و «ساخت برنامه» را بزن.</div>'; return; }
    var note = PLAN.notes.length ? '<div class="ow-msg info">' + PLAN.notes.map(esc).join("<br>") + "</div>" : "";
    U.days.innerHTML = note + PLAN.days.map(function (x) {
      var on = !!DONE[x.date], dd = parseDate(x.date);
      var items = x.items.map(function (it) {
        var ls = it.lessons.length ? " (" + it.lessons.map(function (l) { return esc(l.b || ""); }).join("، ") + ")" : "";
        return "<li><b>" + esc(it.subject) + " — " + esc(it.chapter) + "</b><span>" + ls +
          (it.minutes ? " · " + fa(it.minutes) + " دقیقه" : " · مرور") + "</span></li>";
      }).join("");
      return '<article class="lab-day" data-date="' + x.date + '" data-done="' + (on ? 1 : 0) + '">' +
        '<header><label class="lab-done"><input type="checkbox" data-day="' + x.date + '"' + (on ? " checked" : "") +
        "> انجام شد</label><b>" + esc(x.title) + '</b><span class="lab-tag' + (x.kind === "review" ? " gold" : "") + '">' +
        (x.minutes ? fa(x.minutes) + " دقیقه" : "مرور") + '</span><span class="ow-note" style="margin:0">' +
        esc(dd ? faDate(dd) : "") + "</span></header><ul>" + (items || "<li>—</li>") + "</ul></article>";
    }).join("");
  }
  function planText() {
    var L = ["برنامهٔ مطالعهٔ شب امتحان — رهنما", "تاریخ امتحان: " + PLAN.examDate, "روزهای مطالعه: " + fa(PLAN.studyDays),
      "دقیقهٔ مطالعهٔ روزانه: " + fa(PLAN.dailyMinutes), "برآورد هر درس: " + fa(PLAN.unit) + " دقیقه",
      "فصل‌های انتخاب‌شده: " + fa(PICK.length), ""];
    PLAN.days.forEach(function (x) {
      L.push("■ " + x.title + " — " + x.date + " (" + (x.minutes ? fa(x.minutes) + " دقیقه" : "مرور") + ")" + (DONE[x.date] ? " [انجام شد]" : ""));
      x.items.forEach(function (it) {
        L.push("   • " + it.subject + " — " + it.chapter +
          (it.lessons.length ? " [" + it.lessons.map(function (l) { return l.b; }).join("، ") + "]" : "") +
          (it.minutes ? " — " + fa(it.minutes) + " دقیقه" : ""));
      });
      L.push("");
    });
    if (PLAN.notes.length) L.push("یادداشت‌ها: " + PLAN.notes.join(" | "));
    return L.join("\n");
  }
  function saveFile() {
    if (!PLAN) { msg(U.pmsg, "اول برنامه را بساز.", "bad"); return; }
    var fmt = (U.format && U.format.value) === "json" ? "json" : "txt";
    var body = fmt === "json" ? JSON.stringify({ plan: PLAN, done: DONE }, null, 2) : planText();
    try {
      var blob = new Blob([fmt === "txt" ? "\ufeff" + body : body], { type: (fmt === "json" ? "application/json" : "text/plain") + ";charset=utf-8" });
      var u = URL.createObjectURL(blob), a = D.createElement("a");
      a.href = u; a.download = "rahnama-exam-plan-" + PLAN.examDate + "." + fmt;
      D.body.appendChild(a); a.click();
      W.setTimeout(function () { URL.revokeObjectURL(u); if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
      msg(U.pmsg, "فایل «" + a.download + "» آمادهٔ دانلود شد.", "good", 6000);
    } catch (e) { msg(U.pmsg, "ساخت فایل ممکن نشد؛ از دکمهٔ چاپ استفاده کن.", "bad"); }
  }
  function fillDatalists() {
    var subs = [], les = [];
    Object.keys(DATA).forEach(function (g) {
      (DATA[g].books || []).forEach(function (b) {
        subs.push("پایهٔ " + g + " · " + (b.subject || b.key));
        (b.chapters || []).forEach(function (ch) { les.push(ch.s || ""); });
      });
    });
    if (U.subjList) U.subjList.innerHTML = subs.slice(0, 40).map(function (s) { return '<option value="' + esc(s) + '"></option>'; }).join("");
    if (U.lesList) U.lesList.innerHTML = les.slice(0, 60).map(function (s) { return '<option value="' + esc(s) + '"></option>'; }).join("");
  }
  function loadLessons() {
    return Promise.all(["assets/lessons-g7.json", "assets/lessons-g8.json", "assets/lessons-g9.json"].map(function (f) {
      return jsonLoad(f).then(function (d) { return d; }, function () { return null; });
    })).then(function (res) {
      res.forEach(function (d) { if (d && d.books) DATA[String(d.g || "8")] = d; });
      fillDatalists(); renderBooks(); renderChapters(); renderPicked(); renderPlan();
      var ok = Object.keys(DATA).length;
      if (!ok) msg(U.pmsg, "فهرست درس‌ها خوانده نشد؛ اتصال یا فایل‌های lessons-g*.json را بررسی کن.", "bad");
      else if (!PLAN) msg(U.pmsg, "فهرست درس‌ها آماده است (" + fa(ok) + " پایه). فصل‌ها را تیک بزن و «ساخت برنامه» را بزن.", "info", 8000);
    });
  }

  /* ========================================================================
     سیم‌کشی کنترل‌ها و راه‌اندازی
     ======================================================================== */
  function wireTimer() {
    var start = $("labStart"), pause = $("labPause"), reset = $("labReset"), skip = $("labSkip");
    if (start) start.addEventListener("click", function () { startTimer(); });
    if (pause) pause.addEventListener("click", pauseTimer);
    if (reset) reset.addEventListener("click", resetTimer);
    if (skip) skip.addEventListener("click", skipPhase);
    var nb = $("labNotify"), wipe = $("labWipe");
    if (nb) nb.addEventListener("click", askNotify);
    if (wipe) wipe.addEventListener("click", wipeSessions);
    [U.cfgFocus, U.cfgShort, U.cfgLong, U.cfgCycles].forEach(function (el) {
      if (!el) return;
      el.addEventListener("change", function () {
        if (T.running) { msg(U.tmsg, "تغییر مدت‌ها پس از بازنشانی اعمال می‌شود.", "info", 4000); return; }
        readCfg(); setPhase(T.phase, false);
      });
    });
  }
  /* ورودی‌های عددی: رقم فارسی و لاتین را می‌پذیرند و در پایان محدوده می‌شوند */
  function wireNums() {
    [].forEach.call(D.querySelectorAll("input[data-num]"), function (el) {
      var rg = RANGES[el.id] || [0, 100000];
      el.addEventListener("input", function () {
        var v = toLatin(el.value).replace(/[^\d]/g, "");
        if (v !== el.value) el.value = v;
      });
      el.addEventListener("blur", function () {
        if (el.value !== "") el.value = String(Math.round(clamp(num(el.value, rg[0]), rg[0], rg[1])));
      });
    });
  }
  function wirePlanner() {
    if (U.chapters) U.chapters.addEventListener("change", function (e) {
      var t = e.target;
      if (t && t.type === "checkbox") { if (t.checked) pickAdd(t.value); else pickRemove(t.value); }
    });
    if (U.picked) U.picked.addEventListener("click", function (e) {
      var b = (e.target && e.target.closest) ? e.target.closest("[data-unpick]") : null;
      if (b) pickRemove(b.getAttribute("data-unpick"));
    });
    if (U.days) U.days.addEventListener("change", function (e) {
      var t = e.target, k = t && t.getAttribute ? t.getAttribute("data-day") : null;
      if (k === null) return;
      if (t.checked) DONE[k] = true; else delete DONE[k];
      savePlan();
      var card = U.days.querySelector('.lab-day[data-date="' + k + '"]');
      if (card) card.setAttribute("data-done", t.checked ? "1" : "0");
      renderPlan();
    });
    if (U.grade) U.grade.addEventListener("change", function () { renderBooks(); renderPicked(); });
    if (U.book) U.book.addEventListener("change", renderChapters);
    if (U.search) U.search.addEventListener("input", renderChapters);
    if (U.exam) U.exam.addEventListener("change", function () { updateExamHint(); renderPlan(); });
    var a1 = $("pAll"), a2 = $("pNone"), a3 = $("pForce"), bd = $("pBuild"), cl = $("pClear");
    var pr = $("pPrint"), sv = $("pSave"), ad = $("pAllDone"), nd = $("pNoDone");
    if (a1) a1.addEventListener("click", function () { addChapters(true); });
    if (a3) a3.addEventListener("click", function () { addChapters(false); });
    if (a2) a2.addEventListener("click", function () { PICK = []; renderChapters(); renderPicked(); renderPlan(); savePlan(); });
    if (bd) bd.addEventListener("click", build);
    if (cl) cl.addEventListener("click", clearPlan);
    if (pr) pr.addEventListener("click", function () { W.print(); });
    if (sv) sv.addEventListener("click", saveFile);
    if (ad) ad.addEventListener("click", function () {
      if (PLAN) PLAN.days.forEach(function (x) { DONE[x.date] = true; });
      savePlan(); renderPlan();
    });
    if (nd) nd.addEventListener("click", function () { DONE = {}; savePlan(); renderPlan(); });
  }
  function updateExamHint() {
    if (!U.examHint) return;
    var d = parseDate(U.exam && U.exam.value);
    U.examHint.textContent = d ? ("معادل شمسی: " + faDate(d)) : "تاریخ امتحان را از تقویم انتخاب کن؛ معادل شمسی همین‌جا نشان داده می‌شود.";
  }
  function onLeave(e) {
    if (!T.running) return;
    var t = "تایمر تمرکز در حال اجراست؛ اگر صفحه را ببندی این مرحله از دست می‌رود.";
    e.preventDefault(); e.returnValue = t; return t;
  }

  ready(function () {
    U = {
      tabs: $("labTabs"), time: $("labTime"), phase: $("labPhase"), cycle: $("labCycle"), ring: $("labRing"),
      live: $("labLive"), tmsg: $("labTMsg"), pmsg: $("labPMsg"), stats: $("labStats"), subjects: $("labSubjects"),
      chart: $("labChartBox"), heroKpis: $("labHeroKpis"), planStats: $("labPlanStats"), days: $("pDays2"),
      prog: $("labProg"), progWrap: $("labProgWrap"), picked: $("pPicked"), pickedCount: $("pickedCount"),
      chapters: $("pChapters"), grade: $("pGrade"), book: $("pBook"), search: $("pSearch"), exam: $("pExam"),
      examHint: $("pExamHint"), pdays: $("pDays"), pmin: $("pMinutes"), format: $("pFormat"),
      cfgFocus: $("cfgFocus"), cfgShort: $("cfgShort"), cfgLong: $("cfgLong"), cfgCycles: $("cfgCycles"),
      subject: $("labSubject"), lesson: $("labLesson"), subjList: $("labSubjectList"), lesList: $("labLessonList"),
      focusSw: $("labFocus")
    };
    try { var mq = W.matchMedia("(prefers-reduced-motion: reduce)"); reduced = !!(mq && mq.matches); } catch (e) { reduced = false; }
    try { D.body.setAttribute("data-lab-motion", reduced ? "off" : "on"); } catch (e) { }
    T.title = D.title;
    initRing(); initFocusSwitch(); readCfg();
    setPhase("focus", false);
    wireTabs(); wireNums(); wireTimer(); wirePlanner();
    if (U.exam && !U.exam.value) { try { U.exam.value = dateKey(addDays(startOfToday(), 7)); } catch (e) { } }
    updateExamHint();
    loadPlan();
    renderPicked(); renderPlan(); renderStats();
    loadLessons();
    W.addEventListener("beforeunload", onLeave);
  });
})();
