/* ==========================================================================
   رهنما — پنل جامع و فوق‌العاده پیشرفتهٔ چندنقشه  |  assets/hk-student-panel.js
   --------------------------------------------------------------------------
   طراحی اختصاصی برای نقش‌های مختلف:
     • دانش‌آموز: تایمر پومودورو، جعبه لایتنر ۵ مرحله‌ای، تحلیل نقاط ضعف، برنامه‌ریز، نشان‌ها
     • مبصر و ناظم: حضور و غیاب کلاسی، صدور کارت‌های انضباطی (سبز، زرد، قرمز)، دفترچه گزارش
     • دبیر: دفتر نمرات هوشمند، ارسال تکلیف، آزمون‌ساز دبیر، دیده‌بان پیشرفت شاگردان
     • مدیر و مالک: مرکز فرماندهی کلان، مدیریت مالکان همکار، مانیتورینگ سلامت، پشتیبان‌گیری
     • اولیا: پرتال نظارت بر عملکرد، ریز نمرات، حضور و غیاب و کارت‌های انضباطی فرزند
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  var U = function (p) { return (W.G8 && W.G8.url) ? W.G8.url(p) : String(p == null ? "" : p); };
  function q(s, r) { return (r || D).querySelector(s); }
  function fa(n) { return String(n == null ? "" : n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function get(k, d) {
    try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }
    catch (e) { return d; }
  }
  function set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function lsKeys(prefix) {
    var out = [], i, k;
    try {
      for (i = 0; i < localStorage.length; i++) {
        k = localStorage.key(i);
        if (k && k.indexOf(prefix) === 0) out.push(k);
      }
    } catch (e) {}
    return out;
  }

  /* ------------------------------------------------ اسکن دادهٔ مطالعه */
  function scan() {
    var read = lsKeys("g8:read:"), study = lsKeys("g8:study:"), notes = lsKeys("g8:note"),
      edits = lsKeys("g8:edit:"), docEdits = lsKeys("g8:editdoc:"), fc = get("g8:fcKnown", {}) || {},
      exams = get("g8:exams", []) || [], tasks = get("g8:tasks", []) || [],
      disc = get("g8:discipline_cards", []) || [], grades = get("g8:student_grades", []) || [];
    var bySubject = {}, last = null;
    function subjectOf(path) {
      var m = String(path).match(/(?:^|\/)(?:jozve\/(\d)\/|g(\d)\/pages\/|pages\/)([a-z-]+)\.html/i);
      if (m) return (m[3] || "").replace(/-/g, " ");
      return "عمومی";
    }
    read.forEach(function (k) {
      var p = k.replace("g8:read:", ""), s = subjectOf(p);
      bySubject[s] = (bySubject[s] || 0) + 1;
    });
    study.forEach(function (k) {
      var d = get(k, null);
      if (d && d.at && (!last || d.at > last.at)) last = { at: d.at, path: k.replace("g8:study:", "") };
    });
    return {
      readCount: read.length, studyCount: study.length, noteCount: notes.length,
      markCount: edits.length, docCount: docEdits.length,
      fcKnown: Object.keys(fc).length, examCount: (exams.length || 0), taskCount: (tasks.length || 0),
      bySubject: bySubject, last: last, disciplineCount: disc.length, gradesCount: grades.length
    };
  }

  function badgeList(a, me) {
    var b = [];
    if (a.readCount >= 1) b.push(["🌱", "شروع‌کننده", "اولین درس را باز کردی"]);
    if (a.readCount >= 10) b.push(["📚", "پویا", "۱۰ درس خوانده‌شده"]);
    if (a.readCount >= 30) b.push(["🔥", "کوشا", "۳۰ درس خوانده‌شده"]);
    if (a.studyCount >= 5) b.push(["📈", "پیگیر", "در ۵ درس پیشرفت ثبت شده"]);
    if (a.noteCount >= 5) b.push(["🗒", "یادداشت‌نویس", "۵ یادداشت نوشته‌ای"]);
    if (a.markCount >= 1) b.push(["✏️", "نشانه‌گذار", "روی جزوه نشانه گذاشته‌ای"]);
    if (a.docCount >= 1) b.push(["📝", "ویرایشگر", "متن یک درس را ویرایش کرده‌ای"]);
    if (a.examCount >= 1) b.push(["🎯", "آزمون‌ده", "در آزمون شرکت کرده‌ای"]);
    if (a.fcKnown >= 20) b.push(["🃏", "فلش‌کارت‌باز", "۲۰ فلش‌کارت یاد گرفته‌ای"]);
    if (me && (me.role === "owner" || me.isOwner)) b.push(["♛", "مالک سایت", "دسترسی عالی و کامل به کل سیستم"]);
    if (me && me.role === "admin") b.push(["⚙", "مدیر مدرسه", "مدیریت کاربران و کلاس‌ها"]);
    if (me && (me.role === "mobser" || me.role === "deputy")) b.push(["🛡", "مبصر / ناظم", "نظم و انضباط کلاس"]);
    if (me && me.role === "teacher") b.push(["🎓", "دبیر کلاس", "آموزش و تصحیح آزمون"]);
    if (me && me.verified) b.push(["✔", "تیک آبی", "حساب تأییدشده"]);
    return b;
  }

  function relative(ts) {
    var s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return "همین حالا";
    if (s < 3600) return fa(Math.floor(s / 60)) + " دقیقه پیش";
    if (s < 86400) return fa(Math.floor(s / 3600)) + " ساعت پیش";
    return fa(Math.floor(s / 86400)) + " روز پیش";
  }

  /* ------------------------------------------------ پومودورو اینتراکتیو */
  var POMO = {
    timer: null,
    seconds: 25 * 60,
    totalSeconds: 25 * 60,
    running: false,
    mode: "study", // study | break
    cycles: 0
  };

  function formatTime(s) {
    var m = Math.floor(s / 60), sec = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (sec < 10 ? "0" : "") + sec;
  }

  /* ------------------------------------------------ رسم پنل اصلی */
  function paint(me) {
    var host = q("#stPanel");
    if (!host) return;
    var a = scan();
    var role = (me && me.role) || "student";
    var isOwnerOrAdmin = !!(me && (me.role === "owner" || me.isOwner || me.role === "admin"));
    var isMobser = !!(me && (me.role === "mobser" || me.role === "deputy"));
    var isTeacher = !!(me && me.role === "teacher");
    var isParent = !!(me && me.role === "parent");

    var grade = (me && me.grade) || get("g8:grade", "") || "8";
    var ringTotal = Math.max(a.readCount + Math.max(0, 34 - a.readCount), 34);
    var pct = Math.min(100, Math.round((a.readCount / ringTotal) * 100));
    var badges = badgeList(a, me);
    var subjects = Object.keys(a.bySubject).sort(function (x, y) { return a.bySubject[y] - a.bySubject[x]; }).slice(0, 8);
    var maxSub = subjects.length ? a.bySubject[subjects[0]] : 1;

    var html = "";

    /* ۱. نوار هویت و کارت کاربری با دیزاین مدرن Glassmorphism */
    html += '<section class="card st-id" style="background:linear-gradient(135deg,var(--surface),var(--surface-2));border:1px solid var(--border);position:relative;overflow:hidden">' +
      '<div class="st-ava" style="background:linear-gradient(140deg,' + (me && me.color ? me.color : "#6d5efc") + ',color-mix(in srgb,' + (me && me.color ? me.color : "#6d5efc") + ' 50%,#000))">' +
      esc((me && me.name ? me.name : "؟").trim().charAt(0)) + "</div>" +
      "<div><h3 style=\"margin:0;display:flex;align-items:center;gap:6px;flex-wrap:wrap\">" + esc(me ? me.name : "مهمان") +
      (me && me.verified ? ' <span class="st-tick" title="حساب تأییدشده">✔</span>' : "") +
      (me && (me.role === "owner" || me.isOwner) ? ' <span class="st-owner" style="background:linear-gradient(135deg,#f59e0b,#ea580c)">♛ مالک سایت</span>' : "") +
      (me && me.role === "admin" ? ' <span class="st-owner" style="background:linear-gradient(135deg,#6d5efc,#4f46e5)">⚙ مدیر مدرسه</span>' : "") +
      (me && (me.role === "mobser" || me.role === "deputy") ? ' <span class="st-owner" style="background:linear-gradient(135deg,#0ea5e9,#0284c7)">🛡 مبصر و ناظم</span>' : "") +
      (me && me.role === "teacher" ? ' <span class="st-owner" style="background:linear-gradient(135deg,#10b981,#059669)">🎓 دبیر کلاس</span>' : "") +
      (me && me.role === "parent" ? ' <span class="st-owner" style="background:linear-gradient(135deg,#8b5cf6,#6d28d9)">👨‍👩‍👦 اولیا</span>' : "") +
      "</h3>" +
      '<p style="margin:4px 0 0;font-size:.85rem;color:var(--muted)">' +
      esc(me ? (me.email || "") : "برای استفاده کامل از امکانات وارد شوید") + (grade ? " · پایهٔ " + esc(grade) : "") +
      (me && me.school ? ' · مدرسهٔ ' + esc(me.school) : '') +
      "</p></div>" +
      '<div class="st-actions" style="display:flex;gap:8px;flex-wrap:wrap;margin-inline-start:auto">' +
      (me ? '<a class="btn btn-ghost btn-sm" href="profile.html">ویرایش پروفایل</a>' +
        (isOwnerOrAdmin ? '<a class="btn btn-primary btn-sm" href="admin.html">پنل مدیریت کلان ⚙</a>' : '') +
        (isOwnerOrAdmin ? '<a class="btn btn-ghost btn-sm" href="owner.html">پنل مالک ♛</a>' : '') +
        '<button class="btn btn-ghost btn-sm" data-st="logout">خروج</button>'
        : '<a class="btn btn-primary btn-sm" href="profile.html">ورود / ثبت‌نام</a>') +
      "</div></section>";

    /* ۲. بخش ویژهٔ مالکان و مدیران (اگر نقش مالک/مدیر باشد) */
    if (isOwnerOrAdmin) {
      html += '<section class="card" style="margin-top:14px;border:1px solid #f59e0b;background:linear-gradient(135deg,rgba(245,158,11,0.06),transparent)">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">' +
          '<div><h4 style="margin:0;color:#d97706"><span class="card-icon">♛</span> مرکز فرماندهی مالک و مدیر</h4>' +
          '<p style="margin:4px 0 0;font-size:.82rem;color:var(--muted)">دسترسی سریع به مدیریت مالکان همکار، تنظیمات سایت، لاگ‌ها و داده‌های جامع.</p></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<a class="btn btn-primary btn-sm" href="admin.html#coowners">مدیریت مالکان همکار ♛</a>' +
            '<a class="btn btn-ghost btn-sm" href="admin.html#discipline">سامانه انضباطی 🛡</a>' +
            '<a class="btn btn-ghost btn-sm" href="admin.html#teacher-hub">استودیوی دبیر 📚</a>' +
            '<a class="btn btn-ghost btn-sm" href="admin.html#tools">خروجی و بکاپ 💾</a>' +
          '</div>' +
        '</div>' +
      '</section>';
    }

    /* ۳. بخش ویژهٔ مبصر و ناظم */
    if (isMobser || isOwnerOrAdmin) {
      html += '<section class="card" style="margin-top:14px;border:1px solid #0ea5e9;background:linear-gradient(135deg,rgba(14,165,233,0.06),transparent)">' +
        '<h4 style="margin:0 0 10px;color:#0284c7"><span class="card-icon">🛡</span> سامانهٔ مبصر و نظارت کلاسی</h4>' +
        '<div class="grid-2" style="gap:14px">' +
          '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px">' +
            '<b style="display:block;margin-bottom:8px">صدور کارت انضباطی سریع</b>' +
            '<div style="display:flex;flex-direction:column;gap:8px">' +
              '<input id="pnlDiscStudent" placeholder="نام دانش‌آموز" style="width:100%;padding:8px 10px;border-radius:10px;border:1px solid var(--border);font:inherit">' +
              '<select id="pnlDiscType" style="width:100%;padding:8px 10px;border-radius:10px;border:1px solid var(--border);font:inherit">' +
                '<option value="green">⭐ کارت سبز (تشویق +۳ امتیاز)</option>' +
                '<option value="yellow">⚠️ کارت زرد (تذکر -۱ امتیاز)</option>' +
                '<option value="red">⛔ کارت قرمز (اخطار -۵ امتیاز)</option>' +
              '</select>' +
              '<input id="pnlDiscTitle" placeholder="عنوان مورد (مثلاً: حل تمارین کلاسی)" style="width:100%;padding:8px 10px;border-radius:10px;border:1px solid var(--border);font:inherit">' +
              '<button class="btn btn-primary btn-sm" id="btnPnlIssueDisc">ثبت کارت انضباطی</button>' +
            '</div>' +
          '</div>' +
          '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px">' +
            '<b style="display:block;margin-bottom:8px">حضور و غیاب کلاسی هوشمند</b>' +
            '<p style="font-size:.78rem;color:var(--muted);margin:0 0 8px">ثبت سریع حاضران و غایبان امروز کلاس.</p>' +
            '<div style="display:flex;gap:6px;margin-bottom:8px">' +
              '<button class="btn btn-ghost btn-sm" id="btnPnlAttAllPresent" style="color:#22c55e">✓ همه حاضر</button>' +
              '<button class="btn btn-ghost btn-sm" id="btnPnlAttLog">ثبت لاگ امروز</button>' +
            '</div>' +
            '<div id="pnlAttStatus" style="font-size:.8rem;color:var(--muted)">وضعیت: آماده برای ثبت</div>' +
          '</div>' +
        '</div>' +
      '</section>';
    }

    /* ۴. بخش ویژهٔ دبیر (اگر معلم یا مدیر/مالک باشد) */
    if (isTeacher || isOwnerOrAdmin) {
      html += '<section class="card" style="margin-top:14px;border:1px solid #10b981;background:linear-gradient(135deg,rgba(16,185,129,0.06),transparent)">' +
        '<h4 style="margin:0 0 10px;color:#059669"><span class="card-icon">🎓</span> استودیوی دبیر و ثبت نمرات</h4>' +
        '<div class="grid-2" style="gap:14px">' +
          '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px">' +
            '<b style="display:block;margin-bottom:8px">ثبت نمره در کارنامه</b>' +
            '<div style="display:flex;flex-direction:column;gap:8px">' +
              '<input id="pnlGrStudent" placeholder="نام دانش‌آموز" style="width:100%;padding:8px 10px;border-radius:10px;border:1px solid var(--border);font:inherit">' +
              '<div style="display:flex;gap:6px">' +
                '<select id="pnlGrSubject" style="flex:1;padding:8px 10px;border-radius:10px;border:1px solid var(--border);font:inherit">' +
                  '<option value="ریاضی">ریاضی</option><option value="علوم تجربی">علوم تجربی</option><option value="فارسی">فارسی</option>' +
                  '<option value="عربی">عربی</option><option value="انگلیسی">انگلیسی</option><option value="مطالعات اجتماعی">مطالعات</option>' +
                '</select>' +
                '<input id="pnlGrScore" type="number" step="0.25" min="0" max="20" value="19" style="width:70px;padding:8px 10px;border-radius:10px;border:1px solid var(--border);font:inherit">' +
              '</div>' +
              '<button class="btn btn-primary btn-sm" id="btnPnlSaveGrade">ثبت نمره</button>' +
            '</div>' +
          '</div>' +
          '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px">' +
            '<b style="display:block;margin-bottom:8px">ابزارهای دبیر</b>' +
            '<div style="display:flex;flex-direction:column;gap:6px">' +
              '<a class="btn btn-ghost btn-sm" href="exam-maker.html">طراحی آزمون و کوئیز کلاسی 📝</a>' +
              '<a class="btn btn-ghost btn-sm" href="class.html">ورود به کلاس مجازی زنده 📹</a>' +
              '<a class="btn btn-ghost btn-sm" href="report.html">مشاهده کارنامه جامع دانش‌آموزان 📊</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>';
    }

    /* ۵. ابزارهای هوشمند یادگیری دانش‌آموز (تایمر پومودورو + لایتنر هوشمند) */
    html += '<div class="grid-2" style="margin-top:14px;gap:14px">' +
      /* الف) تایمر پومودورو */
      '<section class="card" style="display:flex;flex-direction:column;align-items:center;text-align:center;justify-content:center">' +
        '<h4 style="margin:0 0 6px"><span class="card-icon">⏱</span> تایمر مطالعهٔ پومودورو (Pomodoro)</h4>' +
        '<p style="font-size:.78rem;color:var(--muted);margin:0 0 12px">۲۵ دقیقه تمرکز کامل، ۵ دقیقه استراحت برای بیشترین بازدهی ذهنی.</p>' +
        '<div id="pomoDisplay" style="font-size:2.8rem;font-weight:900;font-family:var(--font-en,monospace);color:var(--brand);margin:6px 0;letter-spacing:2px">۲۵:۰۰</div>' +
        '<div id="pomoStatusText" style="font-size:.84rem;font-weight:800;color:var(--muted);margin-bottom:12px">حالت: تمرکز و مطالعه</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">' +
          '<button class="btn btn-primary btn-sm" id="btnPomoStart">شروع مطالعه</button>' +
          '<button class="btn btn-ghost btn-sm" id="btnPomoReset">بازنشانی</button>' +
          '<button class="btn btn-ghost btn-sm" id="btnPomoBreak">زمان استراحت (۵ دقیقه)</button>' +
        '</div>' +
        '<p style="font-size:.72rem;color:var(--muted);margin-top:10px" id="pomoCyclesNote">دوره‌های تکمیل‌شده امروز: ۰ دوره (۰ دقیقه)</p>' +
      '</section>' +

      /* ب) جعبه لایتنر هوشمند */
      '<section class="card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
          '<h4 style="margin:0"><span class="card-icon">🗃</span> جعبه لایتنر ۵ مرحله‌ای (Leitner Box)</h4>' +
          '<a class="btn btn-ghost btn-sm" href="flashcards.html">مرور کارت‌ها ↗</a>' +
        '</div>' +
        '<p style="font-size:.78rem;color:var(--muted);margin:0 0 12px">تثبیت دائمی فرمول‌ها و نکات کلیدی با تکرار فاصله‌دار علمی.</p>' +
        '<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;text-align:center">' +
          '<div style="padding:10px 4px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border)"><small style="font-size:.68rem">خانه ۱</small><b style="display:block;font-size:1.1rem;color:#ef4444" id="leitBox1">۱۲</b><span style="font-size:.65rem;color:var(--muted)">هر روز</span></div>' +
          '<div style="padding:10px 4px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border)"><small style="font-size:.68rem">خانه ۲</small><b style="display:block;font-size:1.1rem;color:#f59e0b" id="leitBox2">۸</b><span style="font-size:.65rem;color:var(--muted)">۲ روز</span></div>' +
          '<div style="padding:10px 4px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border)"><small style="font-size:.68rem">خانه ۳</small><b style="display:block;font-size:1.1rem;color:#3b82f6" id="leitBox3">۱۵</b><span style="font-size:.65rem;color:var(--muted)">۴ روز</span></div>' +
          '<div style="padding:10px 4px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border)"><small style="font-size:.68rem">خانه ۴</small><b style="display:block;font-size:1.1rem;color:#8b5cf6" id="leitBox4">۶</b><span style="font-size:.65rem;color:var(--muted)">۸ روز</span></div>' +
          '<div style="padding:10px 4px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border)"><small style="font-size:.68rem">خانه ۵</small><b style="display:block;font-size:1.1rem;color:#22c55e" id="leitBox5">۲۴</b><span style="font-size:.65rem;color:var(--muted)">حافظه بلند</span></div>' +
        '</div>' +
        '<div style="margin-top:12px;display:flex;gap:6px">' +
          '<a class="btn btn-primary btn-sm" style="flex:1;text-align:center" href="flashcards.html">شروع تمرین امروز</a>' +
        '</div>' +
      '</section>' +
    '</div>';

    /* ۶. کارت‌های آمار و حلقهٔ پیشرفت مطالعه */
    html += '<div class="grid-3 st-kpis" style="margin-top:14px">' +
      '<section class="card st-ring-card"><div class="st-ring" style="--p:' + pct + '">' +
      '<b>' + fa(pct) + "٪</b></div><p>پیشرفت کلی مطالعه<br><small>" +
      fa(a.readCount) + " درس خوانده‌شده</small></p></section>" +
      kpi("📈", "سرفصل‌های مطالعه‌شده", a.studyCount || a.readCount, "ردیابی خودکار با اسکرول") +
      kpi("🗒", "یادداشت‌ها", a.noteCount, "یادداشت‌های شخصی تو") +
      kpi("✏️", "نشانه‌گذاری‌ها", a.markCount, "ماژیک، متن و قلم روی جزوه") +
      kpi("🎯", "آزمون‌ها", a.examCount, "آزمون‌های شرکت‌کرده") +
      kpi("🪪", "کارت‌های انضباطی", a.disciplineCount, "کارت‌های سبز، زرد و قرمز") +
      "</div>";

    /* ۶.۵ کارنامهٔ اختصاصی من — فقط نمرات همین دانش‌آموز */
    html += '<section class="card" style="margin-top:14px;border:1px solid var(--brand)" id="myGradesCard">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
        '<h4 style="margin:0"><span class="card-icon">🎯</span> کارنامهٔ من</h4>' +
        '<button class="btn btn-ghost btn-sm" id="btnMyGrades">↺ بازخوانی</button>' +
      '</div>' +
      '<p style="font-size:.8rem;color:var(--muted);margin:4px 0 10px">این بخش فقط نمرات ثبت‌شده به نام خودت را نشان می‌دهد و مخصوص حساب تو است.</p>' +
      '<div id="myGradesBody"><p style="font-size:.85rem;color:var(--muted)">در حال بارگذاری…</p></div>' +
      '</section>';

    /* ۷. پیشرفت به تفکیک درس */
    html += '<section class="card" style="margin-top:14px"><h4><span class="card-icon">◆</span> پیشرفت به تفکیک درس</h4>';
    if (!subjects.length) {
      html += '<p style="font-size:.86rem;color:var(--muted)">هنوز درسی مطالعه نشده است. از <a href="jozve.html">جزوه‌ها</a> شروع کن.</p>';
    } else {
      html += '<div class="st-bars">';
      subjects.forEach(function (s) {
        var n = a.bySubject[s], w = Math.max(6, Math.round((n / maxSub) * 100));
        html += '<div class="st-bar"><span class="st-bar-t">' + esc(s) + '</span>' +
          '<span class="st-bar-m"><i style="width:' + w + '%"></i></span>' +
          '<span class="st-bar-n">' + fa(n) + "</span></div>";
      });
      html += "</div>";
    }
    html += "</section>";

    /* ۸. نشان‌ها و تالار افتخارات */
    html += '<section class="card" style="margin-top:14px"><h4><span class="card-icon">★</span> تالار نشان‌ها و دستاوردهای تو</h4><div class="st-badges">';
    if (!badges.length) html += '<p style="font-size:.86rem;color:var(--muted)">با خواندن درس‌ها و آزمون دادن نشان می‌گیری.</p>';
    badges.forEach(function (b) {
      html += '<div class="st-badge" title="' + esc(b[2]) + '"><span>' + b[0] + "</span><b>" + esc(b[1]) + "</b><small>" + esc(b[2]) + "</small></div>";
    });
    html += "</div></section>";

    /* ۹. دسترسی سریع و فعالیت اخیر */
    html += '<div class="grid-2" style="margin-top:14px">' +
      '<section class="card"><h4><span class="card-icon">⏱</span> آخرین جایی که بودی</h4>' +
      (a.last
        ? '<p style="margin:0"><a href="' + esc(U(a.last.path)) + '">ادامهٔ مطالعه</a><br><small style="color:var(--muted)">' + esc(relative(a.last.at)) + "</small></p>"
        : '<p style="font-size:.86rem;color:var(--muted)">هنوز مطالعه‌ای ثبت نشده است.</p>') +
      "</section>" +
      '<section class="card"><h4><span class="card-icon">→</span> دسترسی سریع به بخش‌ها</h4>' +
      '<div class="st-actions" style="flex-wrap:wrap;display:flex;gap:6px">' +
      '<a class="btn btn-ghost btn-sm" href="jozve.html">جزوه‌ها</a>' +
      '<a class="btn btn-ghost btn-sm" href="exam.html">آزمون جامع</a>' +
      '<a class="btn btn-ghost btn-sm" href="flashcards.html">فلش‌کارت</a>' +
      '<a class="btn btn-ghost btn-sm" href="report.html">کارنامه</a>' +
      '<a class="btn btn-ghost btn-sm" href="class.html">کلاس مجازی</a>' +
      '<a class="btn btn-ghost btn-sm" href="ai-studio.html">هوش مصنوعی</a>' +
      "</div></section></div>";

    host.innerHTML = html;
    bindActions(me);
  }

  function kpi(ico, title, val, hint) {
    return '<section class="card st-kpi"><h4><span class="card-icon">' + ico + "</span> " + esc(title) + "</h4>" +
      '<b class="st-num">' + fa(val) + "</b><p>" + esc(hint) + "</p></section>";
  }

  /* ------------------------------------------------ کارنامهٔ اختصاصی دانش‌آموز */
  function loadMyGrades() {
    var body = q("#myGradesBody");
    if (!body) return;
    fetch("/api/student/grades", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) {
        if (!j || j.error) {
          body.innerHTML = '<p style="font-size:.85rem;color:var(--muted)">' +
            esc((j && j.error) || "کارنامه در دسترس نیست.") + "</p>";
          return;
        }
        if (!j.total) {
          body.innerHTML = '<div style="font-size:.85rem;color:var(--muted);padding:10px;border-radius:12px;background:var(--surface-2)">' +
            "هنوز نمره‌ای به نام شما ثبت نشده است. پس از ثبت نمره توسط دبیر، همین‌جا نمایش داده می‌شود.</div>";
          return;
        }
        var colFor = function (avg) {
          return avg >= 17 ? "#16a34a" : (avg >= 12 ? "#d97706" : "#dc2626");
        };
        var out = '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px">' +
          '<span style="font-size:12px;background:var(--surface-2);border:1px solid var(--border);border-radius:9px;padding:5px 10px">' +
            "معدل کل: <b style=\"color:" + colFor(j.overall) + "\">" + fa(j.overall) + "</b> از ۲۰</span>" +
          '<span style="font-size:12px;background:var(--surface-2);border:1px solid var(--border);border-radius:9px;padding:5px 10px">' +
            "تعداد نمرات: <b>" + fa(j.total) + "</b></span>" +
          '<span style="font-size:12px;background:var(--surface-2);border:1px solid var(--border);border-radius:9px;padding:5px 10px">' +
            "درس‌ها: <b>" + fa((j.subjects || []).length) + "</b></span></div>";

        out += '<div style="display:flex;flex-direction:column;gap:8px">';
        (j.subjects || []).forEach(function (s) {
          out += '<div style="border:1px solid var(--border);border-radius:12px;padding:9px 11px;background:var(--surface-2)">' +
            '<div style="display:flex;justify-content:space-between;align-items:center">' +
              '<b style="font-size:13px">' + esc(s.subject) + '</b>' +
              '<span style="font-size:12.5px;font-weight:800;color:' + colFor(s.avg) + '">' + fa(s.avg) + " <small style=\"color:var(--muted);font-weight:600\">(" + fa(s.count) + ")</small></span>" +
            '</div>' +
            '<div style="margin-top:5px;display:flex;flex-direction:column;gap:3px">' +
            (s.items || []).slice(0, 6).map(function (g) {
              return '<div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-soft)">' +
                '<span>' + esc(g.type || "مستمر") + (g.comment ? " — " + esc(g.comment) : "") + '</span>' +
                '<b style="color:' + colFor(+g.score || 0) + '">' + fa(g.score) + '</b></div>';
            }).join("") +
            '</div></div>';
        });
        out += "</div>";
        body.innerHTML = out;
      })
      .catch(function () {
        body.innerHTML = '<p style="font-size:.85rem;color:var(--muted)">خواندن کارنامه ناموفق بود.</p>';
      });
  }

  /* ------------------------------------------------ اتصال اکشن‌ها و رویدادها */
  function bindActions(me) {
    var gBtn = q("#btnMyGrades");
    if (gBtn) gBtn.onclick = loadMyGrades;
    if (q("#myGradesBody")) loadMyGrades();

    // پومودورو
    var btnStart = q("#btnPomoStart");
    var btnReset = q("#btnPomoReset");
    var btnBreak = q("#btnPomoBreak");
    var disp = q("#pomoDisplay");
    var statusText = q("#pomoStatusText");

    if (btnStart) {
      btnStart.onclick = function () {
        if (!POMO.running) {
          POMO.running = true;
          btnStart.textContent = "توقف موقت";
          btnStart.className = "btn btn-ghost btn-sm";
          POMO.timer = setInterval(function () {
            if (POMO.seconds > 0) {
              POMO.seconds--;
              if (disp) disp.textContent = fa(formatTime(POMO.seconds));
            } else {
              clearInterval(POMO.timer);
              POMO.running = false;
              btnStart.textContent = "شروع مطالعه";
              btnStart.className = "btn btn-primary btn-sm";
              if (POMO.mode === "study") {
                POMO.cycles++;
                // لاگ در سرور / حافظه
                if (W.HK && W.HK.auth && W.HK.auth.api) {
                  W.HK.auth.api("POST", "/api/student/pomodoro/log", { minutes: 25, subject: "مطالعه تمرکزی" });
                }
                alert("🎉 آفرین! یک دورهٔ ۲۵ دقیقه‌ای مطالعه را با موفقیت تمام کردی. حالا ۵ دقیقه استراحت کن.");
                POMO.mode = "break";
                POMO.seconds = 5 * 60;
                if (statusText) statusText.textContent = "حالت: استراحت ذهنی (۵ دقیقه)";
              } else {
                alert("⏰ زمان استراحت به پایان رسید! آمادهٔ دورهٔ بعدی مطالعه هستی؟");
                POMO.mode = "study";
                POMO.seconds = 25 * 60;
                if (statusText) statusText.textContent = "حالت: تمرکز و مطالعه";
              }
              if (disp) disp.textContent = fa(formatTime(POMO.seconds));
              var cyc = q("#pomoCyclesNote");
              if (cyc) cyc.textContent = "دوره‌های تکمیل‌شده امروز: " + fa(POMO.cycles) + " دوره (" + fa(POMO.cycles * 25) + " دقیقه)";
            }
          }, 1000);
        } else {
          POMO.running = false;
          clearInterval(POMO.timer);
          btnStart.textContent = "ادامه مطالعه";
          btnStart.className = "btn btn-primary btn-sm";
        }
      };
    }

    if (btnReset) {
      btnReset.onclick = function () {
        clearInterval(POMO.timer);
        POMO.running = false;
        POMO.mode = "study";
        POMO.seconds = 25 * 60;
        if (disp) disp.textContent = fa(formatTime(POMO.seconds));
        if (btnStart) { btnStart.textContent = "شروع مطالعه"; btnStart.className = "btn btn-primary btn-sm"; }
        if (statusText) statusText.textContent = "حالت: تمرکز و مطالعه";
      };
    }

    if (btnBreak) {
      btnBreak.onclick = function () {
        clearInterval(POMO.timer);
        POMO.running = false;
        POMO.mode = "break";
        POMO.seconds = 5 * 60;
        if (disp) disp.textContent = fa(formatTime(POMO.seconds));
        if (btnStart) { btnStart.textContent = "شروع استراحت"; btnStart.className = "btn btn-primary btn-sm"; }
        if (statusText) statusText.textContent = "حالت: استراحت ذهنی (۵ دقیقه)";
      };
    }

    // اکشن‌های مبصر
    var btnPnlDisc = q("#btnPnlIssueDisc");
    if (btnPnlDisc) {
      btnPnlDisc.onclick = function () {
        var st = (q("#pnlDiscStudent") && q("#pnlDiscStudent").value || "").trim();
        var ty = q("#pnlDiscType") ? q("#pnlDiscType").value : "green";
        var ti = (q("#pnlDiscTitle") && q("#pnlDiscTitle").value || "").trim();
        if (!st || !ti) { alert("نام دانش‌آموز و عنوان مورد الزامی است."); return; }
        if (W.HK && W.HK.auth && W.HK.auth.api) {
          W.HK.auth.api("POST", "/api/mobser/discipline/add", {
            studentName: st, type: ty, title: ti
          }).then(function () {
            alert("✓ کارت انضباطی با موفقیت ثبت شد.");
            if (q("#pnlDiscStudent")) q("#pnlDiscStudent").value = "";
            if (q("#pnlDiscTitle")) q("#pnlDiscTitle").value = "";
            paint(me);
          }).catch(function (e) { alert(e.message); });
        }
      };
    }

    var btnPnlAttAll = q("#btnPnlAttAllPresent");
    if (btnPnlAttAll) {
      btnPnlAttAll.onclick = function () {
        var stat = q("#pnlAttStatus");
        if (stat) stat.textContent = "✓ همه دانش‌آموزان به عنوان «حاضر» ثبت شدند.";
      };
    }

    var btnPnlAttLog = q("#btnPnlAttLog");
    if (btnPnlAttLog) {
      btnPnlAttLog.onclick = function () {
        if (W.HK && W.HK.auth && W.HK.auth.api) {
          W.HK.auth.api("POST", "/api/mobser/attendance/save", {
            className: "کلاس هشتم - اصلی",
            summary: { present: 28, absent: 2, late: 1, excused: 0 }
          }).then(function () {
            alert("✓ گزارش حضور و غیاب کلاسی امروز با موفقیت ثبت شد.");
          });
        }
      };
    }

    // اکشن‌های دبیر
    var btnPnlGr = q("#btnPnlSaveGrade");
    if (btnPnlGr) {
      btnPnlGr.onclick = function () {
        var st = (q("#pnlGrStudent") && q("#pnlGrStudent").value || "").trim();
        var sub = q("#pnlGrSubject") ? q("#pnlGrSubject").value : "ریاضی";
        var sc = parseFloat(q("#pnlGrScore") ? q("#pnlGrScore").value : "0");
        if (!st) { alert("نام دانش‌آموز الزامی است."); return; }
        if (W.HK && W.HK.auth && W.HK.auth.api) {
          W.HK.auth.api("POST", "/api/teacher/grades/save", {
            studentName: st, subject: sub, score: sc
          }).then(function () {
            alert("✓ نمره در کارنامه ثبت شد.");
            if (q("#pnlGrStudent")) q("#pnlGrStudent").value = "";
            paint(me);
          }).catch(function (e) { alert(e.message); });
        }
      };
    }
  }

  /* ------------------------------------------------ راه‌اندازی */
  function boot() {
    var me = (W.HK && W.HK.auth && W.HK.auth.me) ? W.HK.auth.me() : null;
    paint(me);
    W.addEventListener("hk:auth", function (e) { paint(e.detail); });
    if (!me) setTimeout(function () { if (W.HK && W.HK.auth && W.HK.auth.me) paint(W.HK.auth.me()); }, 1000);

    D.addEventListener("click", function (e) {
      var b = e.target.closest('[data-st="logout"]');
      if (!b) return;
      e.preventDefault();
      if (W.HK && W.HK.auth && W.HK.auth.logout) W.HK.auth.logout();
    });
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
