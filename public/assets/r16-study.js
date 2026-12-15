/* ==========================================================================
   رهنما — شمارندهٔ زمان ماندن در جزوه  |  assets/r16-study.js
   --------------------------------------------------------------------------
   چرا این فایل؟
   «درس‌خوان‌ها» باید بر پایهٔ زمانِ واقعیِ ماندن در جزوه ساخته شود، نه
   عددی که کسی دستی وارد می‌کند. این اسکریپت:
     • فقط روی صفحه‌هایی کار می‌کند که واقعاً محتوای درسی دارند
       (article.lesson یا نشانی‌های jozve/lesson/reader)؛
     • فقط وقتی صفحه در دید است و کاربر در ۳ دقیقهٔ اخیر کاری کرده
       (اسکرول/کلیک/کلید) ثانیه می‌شمارد؛
     • هر ۳۰ ثانیه یک‌بار ضربان می‌فرستد و در لحظهٔ بستن صفحه باقی‌مانده را
       با sendBeacon می‌فرستد؛ سرور هم هر ضربان را حداکثر ۹۰ ثانیه حساب
       می‌کند تا با دست‌کاری ساعت مرورگر زمان الکی جمع نشود.
   بدون ورود به حساب، هیچ چیزی فرستاده نمی‌شود.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.__HK_STUDY_TRACK__) return;
  W.__HK_STUDY_TRACK__ = true;

  var path = String(location.pathname || "");
  var hasLesson = !!D.querySelector("article.lesson, .jozve-body, #jozveBody, .lesson-layout");
  var looksStudy = /jozve|lesson|reader|library|g7|g8|g9/i.test(path);
  if (!hasLesson && !looksStudy) return;

  /* شناسهٔ همان چیزی که کاربر می‌خواند: اگر صفحه data-jozve-id دارد همان،
     وگرنه مسیر + پارامترها (هر درس/جزوه شناسهٔ یکتای خودش را دارد). */
  function itemId() {
    var el = D.querySelector("[data-jozve-id]");
    if (el && el.getAttribute("data-jozve-id")) return String(el.getAttribute("data-jozve-id")).slice(0, 80);
    var t = D.querySelector("article.lesson h1, h1");
    var k = (t && t.textContent ? t.textContent.trim().slice(0, 40) : "");
    return (path + (location.search || "") + "|" + k).slice(0, 80);
  }
  var ITEM = itemId();

  var logged = null;          /* null = هنوز معلوم نیست، false = مهمان */
  var acc = 0;                /* ثانیه‌های حساب‌شدهٔ ارسال‌نشده */
  var lastTick = 0;
  var lastActive = Date.now();
  var timer = null;

  ["scroll", "click", "keydown", "touchstart", "pointermove"].forEach(function (ev) {
    W.addEventListener(ev, function () { lastActive = Date.now(); }, { passive: true });
  });

  function visible() {
    return D.visibilityState === "visible" && !D.hidden && (D.hasFocus ? D.hasFocus() : true);
  }

  function post(secs, beacon) {
    if (!secs || secs < 5 || logged !== true) return;
    var body = JSON.stringify({ item: ITEM, seconds: Math.min(90, Math.round(secs)) });
    if (beacon && navigator.sendBeacon) {
      try { navigator.sendBeacon("/api/study/heartbeat", new Blob([body], { type: "application/json" })); return; } catch (e) {}
    }
    try {
      fetch("/api/study/heartbeat", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-HK": "1" },
        body: body, keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }

  function tick() {
    var now = Date.now();
    if (!lastTick) { lastTick = now; return; }
    var dt = Math.round((now - lastTick) / 1000);
    lastTick = now;
    if (dt <= 0 || dt > 120) return;                   /* خواب/تعلیق */
    if (!visible()) return;
    if (now - lastActive > 180000) return;             /* ۳ دقیقه بی‌حرکت */
    acc += Math.min(dt, 60);
    if (acc >= 30) { post(acc, false); acc = 0; }
  }

  function start() {
    if (timer) return;
    lastTick = Date.now();
    timer = setInterval(tick, 5000);
  }
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  D.addEventListener("visibilitychange", function () {
    if (D.visibilityState === "hidden") { post(acc, true); acc = 0; stop(); }
    else { lastTick = Date.now(); start(); }
  });
  W.addEventListener("pagehide", function () { post(acc, true); acc = 0; });
  W.addEventListener("beforeunload", function () { post(acc, true); acc = 0; });

  /* فقط کاربر واردشده می‌شمارد؛ مهمان هیچ درخواستی نمی‌فرستد. */
  fetch("/api/auth/me", { credentials: "same-origin" })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      logged = !!(j && j.user && !j.user.local);
      if (logged) start();
    })
    .catch(function () { logged = false; });

  W.HKStudy = {
    item: function () { return ITEM; },
    flush: function () { post(acc, true); acc = 0; },
    pending: function () { return acc; }
  };
})();
