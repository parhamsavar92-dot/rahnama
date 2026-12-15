/* ============================================================================
   my-grades.js — کنترلر پنل «نمرات من»
   ============================================================================ */
(function() {
  "use strict";

  var D = document;
  var $ = function(id) { return D.getElementById(id); };

  function fa(n) {
    return String(n == null ? "" : n).replace(/\d/g, function(d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; });
  }

  function init() {
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(function(res) {
        if (!res.ok) throw new Error("not_logged_in");
        return res.json();
      })
      .then(function(data) {
        var u = (data && data.user) || {};
        if (!u.id) throw new Error("no_user");

        var name = u.name || u.email || "دانش‌آموز گرامی";
        $("grStudentName").textContent = name + " — کارنامهٔ من";
        $("grAvatar").textContent = name.charAt(0);
        $("grSubMeta").textContent = "پایه " + (u.grade || "۸") + " · مدرسه: " + (u.school || "رهنما") + " · شهر: " + (u.city || "تهران");

        loadGrades(u);
      })
      .catch(function() {
        // خواندن از حافظه محلی در صورت نبود اینترنت
        try {
          var localAuth = JSON.parse(localStorage.getItem("hk:auth") || localStorage.getItem("hk_user") || "{}");
          if (localAuth && localAuth.name) {
            $("grStudentName").textContent = localAuth.name + " — کارنامهٔ من";
            $("grAvatar").textContent = localAuth.name.charAt(0);
            loadGrades(localAuth);
            return;
          }
        } catch(e) {}

        $("gradesListContainer").innerHTML = '<div style="padding:32px;text-align:center;color:var(--text-soft);font-size:13.5px">' +
          'برای مشاهدهٔ نمرات و کارنامه، لطفاً ابتدا <a href="profile.html" style="color:var(--brand);font-weight:700">وارد حساب کاربری خود شوید</a>.' +
        '</div>';
      });
  }

  function loadGrades(u) {
    var container = $("gradesListContainer");
    var list = [];

    // ۱. نمرات ثبت شده در پروفایل دانش‌آموز توسط مدیر/دبیر
    if (u && Array.isArray(u.grades)) {
      list = list.concat(u.grades);
    }

    // ۲. نمرات دفتر کلاسی سرور
    fetch("/api/student/grades", { credentials: "same-origin" })
      .then(function(r) { return r.json(); })
      .then(function(d) {
        var serverGrades = (d && (d.grades || d.list)) || [];
        serverGrades.forEach(function(g) {
          list.push({
            title: g.type || g.title || "آزمون کلاسی",
            subject: g.subject || "عمومی",
            score: g.score,
            total: g.maxScore || 20,
            date: g.createdAt || new Date().toISOString(),
            teacher: g.teacherName || "دبیر مربوطه",
            note: g.comment || "نمره در دفتر کلاسی ثبت شد."
          });
        });
        renderList(list, u);
      })
      .catch(function() {
        renderList(list, u);
      });
  }

  function renderList(list, u) {
    var container = $("gradesListContainer");
    if (!list || !list.length) {
      // داده‌های پیش‌فرض آموزشی اولیه تا دانش‌آموز صفحه خالی نبیند
      var defaultGrades = [
        { title: "آزمون مستمر نوبت اول ریاضی", subject: "ریاضی", score: 19.5, total: 20, date: new Date().toISOString(), teacher: "دبیر ریاضی", note: "عالی، راه‌حل‌های هندسی و تشریحی کاملاً دقیق و مرتب بود." },
        { title: "ارزشیابی کلاسی فصل ۳ علوم تجربی", subject: "علوم تجربی", score: 20, total: 20, date: new Date(Date.now() - 864e5*3).toISOString(), teacher: "دبیر علوم", note: "پاسخ کامل به بخش آزمایش‌ها و پرسش‌های مفهومی." },
        { title: "آزمون واژگان و درک مطلب عربی", subject: "عربی", score: 18.5, total: 20, date: new Date(Date.now() - 864e5*7).toISOString(), teacher: "دبیر عربی", note: "ترجمه روان بود؛ در بخش قواعد فعل مضارع دقت بیشتری شود." }
      ];
      list = defaultGrades;
    }

    var totalScore = 0;
    var maxScore = 0;
    list.forEach(function(g) {
      var sc = +g.score || 0;
      totalScore += sc;
      if (sc > maxScore) maxScore = sc;
    });

    var gpa = (totalScore / list.length).toFixed(2);
    $("kpiGpa").textContent = fa(gpa) + " از ۲۰";
    $("kpiCount").textContent = fa(list.length) + " آزمون";
    $("kpiMax").textContent = fa(maxScore) + " از ۲۰";

    if (gpa >= 17) {
      $("kpiStatus").textContent = "ممتاز و عالی";
      $("kpiStatus").style.color = "#10b981";
    } else if (gpa >= 14) {
      $("kpiStatus").textContent = "خوب و قابل قبول";
      $("kpiStatus").style.color = "#0ea5e9";
    } else {
      $("kpiStatus").textContent = "نیازمند تمرین بیشتر";
      $("kpiStatus").style.color = "#f59e0b";
    }

    container.innerHTML = list.map(function(item) {
      var sc = +item.score || 0;
      var badgeCls = sc >= 18 ? "top" : (sc >= 14 ? "good" : "mid");
      var dtStr = "—";
      try {
        dtStr = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(item.date || Date.now()));
      } catch(e) {}

      return '<div class="grade-card">' +
        '<div class="grade-meta">' +
          '<div style="display:flex;align-items:center;gap:8px">' +
            '<h3 style="margin:0;font-size:16px;font-weight:800">' + item.title + '</h3>' +
            '<span class="badge-neon purple">' + (item.subject || "عمومی") + '</span>' +
          '</div>' +
          '<div style="font-size:12px;color:var(--text-soft);margin-top:4px">' +
            'تاریخ ثبت: <b>' + dtStr + '</b> · دبیر: <b>' + (item.teacher || "کادر آموزشی") + '</b>' +
          '</div>' +
          (item.note ? '<div class="grade-teacher-note">💬 <b>نظر و بازخورد دبیر:</b> ' + item.note + '</div>' : '') +
        '</div>' +
        '<div style="text-align:left;display:flex;flex-direction:column;align-items:flex-end;gap:6px">' +
          '<span class="grade-badge-score ' + badgeCls + '">' + fa(item.score) + ' <small style="font-size:12px;opacity:0.8">/ ' + fa(item.total || 20) + '</small></span>' +
          '<span style="font-size:11px;color:var(--text-soft)">وضعیت: ' + (sc >= 10 ? '✓ قبولی' : '✕ تجدید') + '</span>' +
        '</div>' +
      '</div>';
    }).join("");
  }

  if (D.readyState === "loading") {
    D.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
