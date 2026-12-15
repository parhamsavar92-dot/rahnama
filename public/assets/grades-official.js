/* ============================================================================
   grades-official.js — کارت «نمره‌های رسمی دبیران» در صفحهٔ کارنامه (report.html)
   ----------------------------------------------------------------------------
   همان نمره‌هایی که دبیر در استودیوی دبیر ثبت/ویرایش/حذف می‌کند، این‌جا هم
   دقیقاً از سرور خوانده و نمایش داده می‌شود (با نمایش فوری از حافظهٔ نهانی).
   ============================================================================ */
(function () {
  "use strict";
  var D = document;
  function $(s) { return D.querySelector(s); }
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fmtDate(ts) { try { return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(ts)); } catch (e) { return "—"; } }
  var KEY = "gx:officialGrades:v9";
  var busy = false;

  function paint(d) {
    var host = $("#officialGrades"); if (!host) return;
    var grades = (d && d.grades) || [];
    var sub = $("#officialGradesSummary");
    if (!grades.length) {
      if (sub) sub.textContent = "";
      host.innerHTML = '<div style="padding:16px;text-align:center;color:var(--muted);font-size:.87rem;line-height:2">' +
        'هنوز دبیری برای تو نمره‌ای ثبت نکرده است. به‌محض ثبت در «استودیوی دبیر» همان لحظه این‌جا می‌آید.' +
        (d && d._fromCache ? "" : "") + "</div>";
      return;
    }
    if (sub) sub.textContent = "معدل کل: " + fa(d.overall) + " از ۲۰ · " + fa(d.total) + " نمره در " + fa((d.subjects || []).length) + " درس";
    var rows = "";
    (d.subjects || []).forEach(function (s) {
      var col = s.avg >= 17 ? "#16a34a" : (s.avg >= 12 ? "#d97706" : "#dc2626");
      rows += '<tr style="background:var(--surface-2)"><td colspan="5" style="padding:8px 10px;font-weight:800">' +
        '📚 ' + esc(s.subject) + ' <span style="font-weight:700;font-size:.8rem;color:' + col + '">— معدل ' + fa(s.avg) + ' از ۲۰</span></td></tr>';
      (s.items || []).forEach(function (g) {
        rows += '<tr style="border-top:1px solid var(--border)">' +
          '<td style="padding:8px 10px">' + esc(g.type || "نمره") + "</td>" +
          '<td style="padding:8px 10px;text-align:center"><b style="font-size:1rem;color:' + col + '">' + fa(g.score) + "</b> <small>/ " + fa(g.maxScore || 20) + "</small></td>" +
          '<td style="padding:8px 10px">' + esc(g.teacherName || "دبیر") + "</td>" +
          '<td style="padding:8px 10px">' + fmtDate(g.createdAt) + (g.updatedAt ? " ✎" : "") + "</td>" +
          '<td style="padding:8px 10px">' + esc(g.comment || "—") + "</td></tr>";
      });
    });
    host.innerHTML = '<div style="overflow:auto;border:1px solid var(--border);border-radius:14px">' +
      '<table style="width:100%;border-collapse:collapse;font-size:.86rem;min-width:520px">' +
      '<thead><tr style="background:var(--surface-3,#eef0fa)"><th style="padding:9px 10px;text-align:right">آزمون / نوع</th><th style="padding:9px 10px">نمره</th>' +
      '<th style="padding:9px 10px">دبیر</th><th style="padding:9px 10px">تاریخ</th><th style="padding:9px 10px;text-align:right">توضیح دبیر</th></tr></thead>' +
      "<tbody>" + rows + "</tbody></table></div>" +
      '<p style="font-size:.78rem;color:var(--muted);margin:10px 0 0">این نمره‌ها رسمی و مستقیم از دفتر نمرات مدرسه است؛ ویرایش یا حذف آن توسط دبیر همان لحظه این‌جا اعمال می‌شود.</p>';
  }

  function load() {
    if (busy) return; busy = true;
    fetch("/api/student/grades", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) {
        busy = false;
        if (!d || d.error) throw new Error((d && d.error) || "unavailable");
        paint(d);
        var h0 = $("#officialGrades"); if (h0) h0.setAttribute("data-filled", "1");
        try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data: d })); } catch (e) { }
      })
      .catch(function () {
        busy = false;
        var host = $("#officialGrades");
        if (host && !host.getAttribute("data-filled")) {
          host.innerHTML = '<div style="padding:14px;text-align:center;color:var(--muted);font-size:.86rem">برای دیدن نمره‌های رسمی ابتدا <a href="profile.html" style="color:var(--brand);font-weight:700">وارد حساب</a> شو.</div>';
        }
      });
  }

  function init() {
    var host = $("#officialGrades"); if (!host) return;
    try {
      var c = JSON.parse(localStorage.getItem(KEY) || "null");
      if (c && c.data) { paint(c.data); host.setAttribute("data-filled", "1"); }
    } catch (e) { }
    load();
    var b = $("#officialGradesRefresh"); if (b) b.addEventListener("click", load);
    setInterval(function () { if (!D.hidden) load(); }, 10000);
    D.addEventListener("visibilitychange", function () { if (!D.hidden) load(); });
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", init);
  else init();
})();
