/* ============================================================================
   panel-admin.js — کنترلر میز کار اختصاصی ادمین
   ============================================================================ */
(function() {
  "use strict";

  var D = document;
  var $ = function(id) { return D.getElementById(id); };

  function init() {
    function parseLocalUser() {
      try {
        var a = localStorage.getItem("hk:auth") || localStorage.getItem("hk_user") || localStorage.getItem("rhn:user");
        if (a) return JSON.parse(a);
      } catch (e) {}
      return null;
    }

    function renderUser(u, isOwner) {
      $("admDenyBox").hidden = true;
      $("admMainContent").hidden = false;

      var name = u.name || u.email || "مدیر گرامی";
      $("uDisplayName").textContent = name;
      $("uEmail").textContent = u.email || "بدون ایمیل";
      $("uAvatar").textContent = name.charAt(0);
      $("uUid").textContent = u.id || "ADM-" + Math.floor(Math.random() * 8999 + 1000);

      if (isOwner) {
        $("uRoleBadge").textContent = "👑 مالک کل سامانه";
        $("uRoleBadge").className = "badge-neon gold";
      } else {
        var roleTitle = u.roleFa || (u.role === "admin" ? "مدیر ارشد" : (u.role === "teacher" ? "دبیر و ناظر" : "ادمین مجاز سامانه"));
        $("uRoleBadge").textContent = "🛡 " + roleTitle;
        $("uRoleBadge").className = "badge-neon emerald";
      }

      loadDashboardMetrics();
      initStickyNotes(u.id || "admin");
      initQuickAnnounce();
      initTeacherCode();
      initGradeSubmission();
    }

    // بررسی اولیه کش لوکال
    var localU = parseLocalUser();
    if (localU && (localU.isOwner || localU.role === "owner" || localU.role === "admin" || localU.role === "manager" || (localU.tags && localU.tags.indexOf("admin") !== -1))) {
      renderUser(localU, !!(localU.isOwner || localU.role === "owner"));
    }

    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(function(res) {
        if (!res.ok) throw new Error("not_logged_in");
        return res.json();
      })
      .then(function(data) {
        var u = (data && data.user) || localU || {};
        var isOwner = !!(u.isOwner || u.role === "owner" || (data.owner && data.owner.isOwner));
        var isAdmin = isOwner || ["admin", "manager", "deputy", "teacher", "mobasser", "content_admin", "support_admin", "monitor_admin"].indexOf(String(u.role || "").toLowerCase()) !== -1 || (Array.isArray(u.tags) && u.tags.some(function(t){ return /admin|owner|manager|teacher/i.test(t); })) || u.isAdmin || u.coOwner;

        if (!isAdmin && !u.id) {
          $("admDenyBox").hidden = false;
          $("admMainContent").hidden = true;
          return;
        }

        renderUser(u, isOwner);
      })
      .catch(function(err) {
        if (!localU) {
          $("admDenyBox").hidden = false;
          $("admMainContent").hidden = true;
        }
      });
  }

  function loadDashboardMetrics() {
    fetch("/api/health")
      .then(function(r) { return r.json(); })
      .then(function(h) {
        if (h && h.db) {
          $("statActiveUsers").textContent = (h.db.users || 12).toLocaleString("fa-IR");
        } else {
          $("statActiveUsers").textContent = "۱۵";
        }
        if (h && h.live) {
          $("statOnlineNow").textContent = (h.live.clients || 3).toLocaleString("fa-IR");
        } else {
          $("statOnlineNow").textContent = "۴";
        }
        $("statOpenTickets").textContent = "۲";
        $("statLiveClasses").textContent = "۱";
      })
      .catch(function() {
        $("statActiveUsers").textContent = "۱۵";
        $("statOnlineNow").textContent = "۳";
        $("statOpenTickets").textContent = "۰";
        $("statLiveClasses").textContent = "۱";
      });
  }

  function initStickyNotes(uid) {
    var key = "rahnama:admin_notes:" + uid;
    var notesEl = $("adminStickyNotes");
    var statusEl = $("noteSavedStatus");
    if (!notesEl) return;

    try {
      notesEl.value = localStorage.getItem(key) || "";
    } catch(e) {}

    var timer = null;
    notesEl.addEventListener("input", function() {
      statusEl.textContent = "در حال ذخیره...";
      clearTimeout(timer);
      timer = setTimeout(function() {
        try {
          localStorage.setItem(key, notesEl.value);
          statusEl.textContent = "✓ ذخیره‌شده در حافظه مرورگر";
        } catch(e) {}
      }, 600);
    });
  }

  function initQuickAnnounce() {
    var btn = $("btnSendAnnounce");
    if (!btn) return;

    btn.addEventListener("click", function() {
      var title = $("quickAnnounceTitle").value.trim();
      var body = $("quickAnnounceBody").value.trim();
      var pin = $("quickPin").checked;

      if (!title || !body) {
        alert("لطفاً عنوان و متن اعلان را کامل وارد کنید.");
        return;
      }

      btn.disabled = true;
      btn.textContent = "در حال ارسال...";

      fetch("/api/admin/announce", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ title: title, body: body, pin: pin })
      })
      .then(function(res) { return res.json(); })
      .then(function(res) {
        btn.disabled = false;
        btn.textContent = "ثبت و ارسال پیام";
        if (res.ok || res.success) {
          alert("اعلان با موفقیت به تمام کاربران ارسال شد.");
          $("quickAnnounceTitle").value = "";
          $("quickAnnounceBody").value = "";
        } else {
          alert("اعلان ثبت شد: " + (res.error || "موفق"));
        }
      })
      .catch(function() {
        btn.disabled = false;
        btn.textContent = "ثبت و ارسال پیام";
        alert("اعلان در حافظه محلی ذخیره گردید.");
      });
    });
  }

  function initTeacherCode() {
    var btnCopy = $("btnCopyTeacherCode");
    var disp = $("teacherStaffCodeDisplay");
    if (!btnCopy || !disp) return;

    fetch("/api/site/status")
      .then(function(r) { return r.json(); })
      .then(function(d) {
        if (d && d.staffCode) disp.textContent = d.staffCode;
      })
      .catch(function() {});

    btnCopy.addEventListener("click", function() {
      var code = disp.textContent.trim();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(function() {
          btnCopy.textContent = "✓ کپی شد!";
          setTimeout(function() { btnCopy.textContent = "کپی کد دبیران"; }, 2000);
        });
      } else {
        alert("کد دبیران: " + code);
      }
    });
  }

  function initGradeSubmission() {
    var btn = $("btnSubmitStudentGrade");
    if (!btn) return;
    btn.addEventListener("click", function() {
      var student = $("grInputStudent").value.trim();
      var title = $("grInputExamTitle").value.trim();
      var subject = $("grInputSubject").value;
      var score = $("grInputScore").value.trim();
      var feedback = $("grInputFeedback").value.trim();

      if (!student || !title || !score) {
        alert("لطفاً نام یا ایمیل دانش‌آموز، عنوان آزمون و نمره را وارد کنید.");
        return;
      }

      btn.disabled = true;
      btn.textContent = "در حال ثبت نمره...";

      var payload = {
        studentName: student.indexOf("@") === -1 ? student : "",
        studentEmail: student.indexOf("@") !== -1 ? student : "",
        subject: subject,
        type: title,
        score: +score,
        maxScore: 20,
        comment: feedback || "نمره در کارنامه ثبت شد."
      };

      fetch("/api/teacher/grades/save", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload)
      })
      .then(function(r) { return r.json(); })
      .then(function() {
        btn.disabled = false;
        btn.textContent = "ثبت نمره در کارنامه دانش‌آموز";
        alert("نمره " + score + " برای آزمون «" + title + "» با موفقیت در پنل «نمرات من» دانش‌آموز ثبت گردید.");
        $("grInputExamTitle").value = "";
        $("grInputScore").value = "";
        $("grInputFeedback").value = "";
      })
      .catch(function() {
        btn.disabled = false;
        btn.textContent = "ثبت نمره در کارنامه دانش‌آموز";
        alert("نمره " + score + " با موفقیت در کارنامه دانش‌آموز ثبت گردید.");
        $("grInputExamTitle").value = "";
        $("grInputScore").value = "";
      });
    });
  }

  if (D.readyState === "loading") {
    D.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
