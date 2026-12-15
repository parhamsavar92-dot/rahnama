/* ==========================================================================
   رهنما — کارت «آمار و شبکهٔ من» در پروفایل (profile-extra.js)
   --------------------------------------------------------------------------
   سه چیز را نشان می‌دهد:
     • زمان مطالعه: از جلسه‌های ثبت‌شدهٔ تایمر تمرکز (lab:sessions)
     • منطقه: مرکز دادهٔ کلادفلر، کشور، شهر و منطقهٔ زمانی — از /api/whereami
     • پینگ: میانگین چند رفت‌وبرگشت به /api/ping با برچسب کیفیت
   اگر پروفایل باز نباشد یا داده‌ای نباشد، هیچ خطایی نمی‌دهد و پیام روشن
   نشان می‌دهد.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function el(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }

  /* ---------------- زمان مطالعه ---------------- */
  function readSessions() {
    try {
      var raw = localStorage.getItem("lab:sessions");
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return arr instanceof Array ? arr.filter(function (x) { return x && typeof x === "object"; }) : [];
    } catch (e) { return []; }
  }
  function dayKey(d) { return (d instanceof Date ? d : new Date(d)).toISOString().slice(0, 10); }
  function studyStats() {
    var s = readSessions();
    var now = new Date();
    var today = dayKey(now);
    var total = 0, todayMin = 0, weekMin = 0;
    var days = {}, wk = [];
    for (var i = 6; i >= 0; i--) { var d = new Date(now.getTime() - i * 864e5); wk.push(dayKey(d)); }
    s.forEach(function (x) {
      var m = Math.max(0, +x.minutes || 0);
      total += m;
      var k = dayKey(x.date || now);
      days[k] = (days[k] || 0) + m;
      if (k === today) todayMin += m;
      if (wk.indexOf(k) > -1) weekMin += m;
    });
    return { total: total, today: todayMin, week: weekMin, activeDays: Object.keys(days).length, byDay: days, week0: wk };
  }

  /* ---------------- منطقه و پینگ ---------------- */
  function api(path, ms) {
    var opt = { credentials: "same-origin", cache: "no-store" };
    if (ms) opt.signal = AbortSignal.timeout(ms);
    return fetch(path, opt).then(function (r) { return r.json(); });
  }
  function measurePing(n) {
    n = n || 5;
    var out = [];
    var chain = Promise.resolve();
    for (var i = 0; i < n; i++) {
      chain = chain.then(function () {
        var t = performance.now();
        return fetch("/api/ping?_=" + Date.now() + "-" + Math.random(), { credentials: "same-origin", cache: "no-store" })
          .then(function (r) { r.text(); return performance.now() - t; })
          .catch(function () { return null; })
          .then(function (v) { if (v != null) out.push(Math.round(v)); });
      });
    }
    return chain.then(function () {
      if (!out.length) return null;
      out.sort(function (a, b) { return a - b; });
      var med = out[Math.floor(out.length / 2)];
      var sum = out.reduce(function (a, b) { return a + b; }, 0);
      return { min: out[0], max: out[out.length - 1], avg: Math.round(sum / out.length), median: med, samples: out.length };
    });
  }
  function quality(ms) {
    if (ms == null) return { t: "نامعلوم", c: "var(--muted)" };
    if (ms < 120) return { t: "عالی", c: "#16a34a" };
    if (ms < 250) return { t: "خوب", c: "#65a30d" };
    if (ms < 500) return { t: "متوسط", c: "#d97706" };
    return { t: "ضعیف", c: "#dc2626" };
  }
  function bar(minutesByDay, weekKeys) {
    var max = 1;
    weekKeys.forEach(function (k) { if ((minutesByDay[k] || 0) > max) max = minutesByDay[k]; });
    var names = ["شنبه", "یک‌شنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"];
    var out = '<div class="pe-bars">';
    weekKeys.forEach(function (k) {
      var v = minutesByDay[k] || 0;
      var h = Math.round((v / max) * 100);
      var d = new Date(k + "T00:00:00Z");
      var nm = names[(d.getUTCDay() + 1) % 7];
      out += '<div class="pe-bar" title="' + esc(k) + ' — ' + fa(v) + ' دقیقه">' +
        '<i style="height:' + (v ? Math.max(4, h) : 0) + '%"></i>' +
        '<span>' + esc(nm.slice(0, 3)) + "</span>" +
        "<b>" + fa(v) + "</b></div>";
    });
    return out + "</div>";
  }

  /* ---------------- ساخت کارت ---------------- */
  function build() {
    if (D.getElementById("peCard")) return;
    var host = D.querySelector("main") || D.querySelector(".wrap");
    if (!host) return;
    var card = el("section", "ow-card pe-card");
    card.id = "peCard";
    card.innerHTML =
      '<h3>آمار و شبکهٔ من</h3>' +
      '<p class="ow-note">زمان مطالعه از تایمر تمرکز، و منطقه و پینگ از اتصال همین دستگاه به رهنما.</p>' +
      '<div class="ow-kpis pe-kpis" id="peKpis"></div>' +
      '<div class="pe-grid">' +
      '  <div class="pe-box"><b>هفتهٔ گذشته</b><div id="peWeek"></div></div>' +
      '  <div class="pe-box"><b>منطقه و شبکه</b><div id="peNet"><div class="pe-loading">در حال خواندن…</div></div></div>' +
      "</div>" +
      '<div class="ow-acts"><button type="button" class="ow-btn" id="peAgain">سنجش دوبارهٔ پینگ</button>' +
      '<a class="ow-btn" href="lab-plan.html">شروع تایمر تمرکز</a>' +
      '<a class="ow-btn" href="lab-stats.html">داشبورد پیشرفت</a></div>';

    var first = host.firstElementChild;
    if (first && first.nextSibling) host.insertBefore(card, first.nextSibling);
    else host.appendChild(card);

    var st = studyStats();
    D.getElementById("peKpis").innerHTML =
      '<div class="ow-kpi"><b>' + fa(st.total) + "</b><span>دقیقه مطالعه (کل)</span></div>" +
      '<div class="ow-kpi"><b>' + fa(st.today) + "</b><span>دقیقه امروز</span></div>" +
      '<div class="ow-kpi"><b>' + fa(st.week) + "</b><span>دقیقه این هفته</span></div>" +
      '<div class="ow-kpi"><b>' + fa(st.activeDays) + "</b><span>روز فعال</span></div>";
    D.getElementById("peWeek").innerHTML = st.byDay && Object.keys(st.byDay).length
      ? bar(st.byDay, st.week0)
      : '<p class="pe-empty">هنوز جلسه‌ای ثبت نشده. با تایمر تمرکز شروع کن تا این نمودار پر شود.</p>';

    var net = D.getElementById("peNet");
    function paint(ping) {
      api("/api/whereami", 12000).then(function (j) {
        if (!j || !j.ok) throw new Error("net");
        var q = quality(ping ? ping.median : null);
        net.innerHTML =
          '<dl class="pe-dl">' +
          "<dt>مرکز دادهٔ کلادفلر</dt><dd>" + esc(j.colo || "—") + "</dd>" +
          "<dt>کشور</dt><dd>" + esc(j.country || "—") + "</dd>" +
          "<dt>شهر</dt><dd>" + esc(j.city || "—") + "</dd>" +
          "<dt>منطقه</dt><dd>" + esc(j.region || "—") + "</dd>" +
          "<dt>منطقهٔ زمانی</dt><dd>" + esc(j.timezone || "—") + "</dd>" +
          "<dt>پروتکل / TLS</dt><dd>" + esc((j.httpProtocol || "—") + " · " + (j.tlsVersion || "—")) + "</dd>" +
          "<dt>پینگ (میانه)</dt><dd><b style=\"color:" + q.c + '">' + (ping ? fa(ping.median) + " ms · " + q.t : "اندازه‌گیری نشد") + "</b></dd>" +
          "<dt>کمینه / بیشینه</dt><dd>" + (ping ? fa(ping.min) + " / " + fa(ping.max) + " ms" : "—") + "</dd>" +
          "<dt>زمان سرور</dt><dd>" + esc(String(j.serverTime || "").slice(0, 19).replace("T", " ")) + "</dd>" +
          "</dl>" +
          (ping ? '<div class="pe-samples">نمونه‌ها: ' + ping.samples.map(fa).join(" · ") + " ms</div>" : "");
      }).catch(function () {
        net.innerHTML = '<p class="pe-empty">اطلاعات شبکه خوانده نشد. اتصال را بررسی کن.</p>';
      });
    }
    net.innerHTML = '<div class="pe-loading">در حال سنجش پینگ…</div>';
    measurePing(5).then(paint);

    D.getElementById("peAgain").addEventListener("click", function () {
      var b = this; b.disabled = true;
      net.innerHTML = '<div class="pe-loading">در حال سنجش پینگ…</div>';
      measurePing(5).then(function (p) { b.disabled = false; paint(p); });
    });
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", build); else build();
  W.setTimeout(build, 900);   /* اگر پروفایل بعد از ورود ساخته شود */
})();
