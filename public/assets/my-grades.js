/* ============================================================================
   my-grades.js (نسخهٔ ۹) — کارنامهٔ رسمی «نمرات من»
   ----------------------------------------------------------------------------
   • فقط نمره‌های واقعی که دبیر در استودیوی دبیر ثبت کرده نشان داده می‌شود
     (هیچ نمرهٔ نمونه/ساختگی‌ای وجود ندارد).
   • نمایش فوری از حافظهٔ نهانی، سپس تازه‌سازی از سرور؛ هر ۸ ثانیه و با
     برگشتن به این تب هم خودکار تازه می‌شود تا نمرهٔ تازه‌ثبت‌شده سریع بیاید.
   • نمایش گروه‌بندی‌شده بر اساس درس + معدل هر درس + معدل کل + جدول رسمی.
   ============================================================================ */
(function () {
  "use strict";
  var D = document;
  var $ = function (id) { return D.getElementById(id); };
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var CACHE_KEY = "gx:myGrades:v9";
  var GR_FA = { "7": "هفتم", "8": "هشتم", "9": "نهم" };
  var timer = 0, loading = false, lastUser = null;

  function fmtDate(ts) {
    try { return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(ts)); } catch (e) { return "—"; }
  }
  function fmtTime(ts) {
    try { return new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(ts)); } catch (e) { return ""; }
  }
  function readCache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); } catch (e) { return null; } }
  function writeCache(u, d) { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), user: { name: u.name || "", grade: u.grade || "", school: u.school || "", city: u.city || "" }, data: d })); } catch (e) { } }

  function paintHeader(u) {
    var name = (u && (u.name || u.email)) || "دانش‌آموز گرامی";
    if ($("grStudentName")) $("grStudentName").textContent = name + " — کارنامهٔ من";
    if ($("grAvatar")) $("grAvatar").textContent = name.trim().charAt(0) || "ن";
    if ($("grSubMeta")) {
      $("grSubMeta").textContent = "پایهٔ " + (GR_FA[u && u.grade] || (u && u.grade) || "—") +
        " · مدرسه: " + ((u && u.school) || "رهنما") + " · شهر: " + ((u && u.city) || "—");
    }
  }

  function gradeRowHTML(g) {
    var sc = +g.score || 0, mx = +g.maxScore || 20;
    var pct = mx ? (sc / mx) * 20 : sc;
    var badgeCls = pct >= 18 ? "top" : (pct >= 14 ? "good" : "mid");
    return '<div class="grade-card">' +
      '<div class="grade-meta">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<h3 style="margin:0;font-size:15.5px;font-weight:800">' + esc(g.type || "نمره") + ' — ' + esc(g.subject || "عمومی") + '</h3>' +
          '<span class="badge-neon purple">' + esc(g.subject || "عمومی") + '</span>' +
        '</div>' +
        '<div style="font-size:12px;color:var(--text-soft);margin-top:4px">' +
          'تاریخ ثبت: <b>' + fmtDate(g.createdAt) + '</b> · دبیر: <b>' + esc(g.teacherName || "کادر آموزشی") + '</b>' +
          (g.updatedAt ? ' · <span title="ویرایش‌شده">✎ ویرایش‌شده ' + fmtDate(g.updatedAt) + '</span>' : '') +
        '</div>' +
        (g.comment ? '<div class="grade-teacher-note">💬 <b>نظر و بازخورد دبیر:</b> ' + esc(g.comment) + '</div>' : '') +
      '</div>' +
      '<div style="text-align:left;display:flex;flex-direction:column;align-items:flex-end;gap:6px">' +
        '<span class="grade-badge-score ' + badgeCls + '">' + fa(sc) + ' <small style="font-size:12px;opacity:.8">/ ' + fa(mx) + '</small></span>' +
        '<span style="font-size:11px;color:var(--text-soft)">وضعیت: ' + (pct >= 10 ? "✓ قبولی" : "✕ نیاز به جبران") + '</span>' +
      '</div>' +
    '</div>';
  }

  function paint(d, u, fromCache) {
    var container = $("gradesListContainer");
    if (!container) return;
    var grades = (d && d.grades) || [];
    var subjects = (d && d.subjects) || [];
    var overall = +(d && d.overall) || 0;
    var total = +(d && d.total) || grades.length;

    var gpaEl = $("kpiGpa"); if (gpaEl) gpaEl.textContent = total ? fa(overall) + " از ۲۰" : "—";
    if ($("kpiCount")) $("kpiCount").textContent = fa(total) + " نمره";
    var best = 0, bestMax = 0;
    grades.forEach(function (g) { var s = +g.score || 0; if (s > best) best = s; });
    if ($("kpiMax")) $("kpiMax").textContent = total ? fa(best) + " از ۲۰" : "—";
    var stEl = $("kpiStatus");
    if (stEl) {
      if (!total) { stEl.textContent = "در انتظار ثبت"; stEl.style.color = "var(--text-soft)"; }
      else if (overall >= 17) { stEl.textContent = "ممتاز و عالی"; stEl.style.color = "#10b981"; }
      else if (overall >= 14) { stEl.textContent = "خوب و قابل قبول"; stEl.style.color = "#0ea5e9"; }
      else if (overall >= 10) { stEl.textContent = "قابل قبول"; stEl.style.color = "#f59e0b"; }
      else { stEl.textContent = "نیاز به تمرین بیشتر"; stEl.style.color = "#f59e0b"; }
    }

    var meta = $("grSubMeta");
    if (meta) {
      var header = "پایهٔ " + (GR_FA[u && u.grade] || (u && u.grade) || "—") + " · مدرسه: " + ((u && u.school) || "رهنما") + " · شهر: " + ((u && u.city) || "—");
      meta.textContent = header + (fromCache ? " · نمایش نسخهٔ ذخیره‌شده" : " · به‌روزرسانی " + fmtTime(Date.now()));
    }

    if (!total) {
      container.innerHTML = '<div style="padding:30px 18px;text-align:center;color:var(--text-soft);font-size:13.5px;line-height:2.1">' +
        '<div style="font-size:34px;line-height:1">📭</div>' +
        '<b style="font-size:15px;color:var(--text)">هنوز نمره‌ای برای تو ثبت نشده است</b><br>' +
        'به‌محض این‌که دبیر در «استودیوی دبیر» نمره‌ات را ثبت کند، همین‌جا (بدون نیاز به کار خاصی) نمایش داده می‌شود.' +
        '</div>';
      return;
    }

    var out = "";
    /* خلاصهٔ درس‌ها */
    out += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">' + subjects.map(function (s) {
      var col = s.avg >= 17 ? "#16a34a" : (s.avg >= 12 ? "#d97706" : "#dc2626");
      return '<span style="display:inline-flex;align-items:center;gap:6px;background:var(--surface-2);border:1px solid var(--border);border-radius:11px;padding:6px 11px;font-size:12.5px">' +
        esc(s.subject) + ' <b style="color:' + col + '">' + fa(s.avg) + '</b> <small style="color:var(--muted)">(' + fa(s.count) + ' نمره)</small></span>';
    }).join("") + "</div>";

    /* گروه‌بندی بر اساس درس */
    subjects.forEach(function (s) {
      var col = s.avg >= 17 ? "#16a34a" : (s.avg >= 12 ? "#d97706" : "#dc2626");
      out += '<div style="margin-bottom:18px">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px">' +
          '<h3 style="margin:0;font-size:16px;font-weight:800">📚 ' + esc(s.subject) + '</h3>' +
          '<span style="font-size:12.5px;font-weight:800;color:' + col + ';background:color-mix(in srgb,' + col + ' 12%,transparent);border-radius:9px;padding:3px 9px">معدل ' + fa(s.avg) + ' از ۲۰</span>' +
          '<span style="font-size:12px;color:var(--muted)">' + fa(s.count) + ' نمره</span>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:9px">' + s.items.map(gradeRowHTML).join("") + '</div>' +
      '</div>';
    });

    /* جدول رسمی کارنامه */
    out += '<div style="margin-top:22px">' +
      '<h3 style="margin:0 0 8px;font-size:16px;font-weight:800">🧾 جدول رسمی کارنامه</h3>' +
      '<div style="overflow:auto;border:1px solid var(--border);border-radius:14px">' +
      '<table style="width:100%;border-collapse:collapse;font-size:13px;min-width:460px">' +
      '<thead><tr style="background:var(--surface-2)">' +
        '<th style="text-align:right;padding:10px 12px">درس</th><th style="padding:10px 12px">تعداد نمره</th><th style="padding:10px 12px">معدل (از ۲۰)</th><th style="padding:10px 12px">وضعیت</th></tr></thead><tbody>' +
      subjects.map(function (s) {
        var ok = s.avg >= 10;
        return '<tr style="border-top:1px solid var(--border)"><td style="padding:10px 12px;font-weight:700">' + esc(s.subject) + '</td>' +
          '<td style="padding:10px 12px;text-align:center">' + fa(s.count) + '</td>' +
          '<td style="padding:10px 12px;text-align:center;font-weight:800">' + fa(s.avg) + '</td>' +
          '<td style="padding:10px 12px;text-align:center;color:' + (ok ? "#16a34a" : "#dc2626") + ';font-weight:700">' + (ok ? "✓ قبول" : "نیاز به جبران") + '</td></tr>';
      }).join("") +
      '<tr style="border-top:2px solid var(--border);background:var(--surface-2)"><td style="padding:10px 12px;font-weight:800">معدل کل</td>' +
        '<td style="padding:10px 12px;text-align:center">' + fa(total) + '</td>' +
        '<td style="padding:10px 12px;text-align:center;font-weight:800">' + fa(overall) + '</td>' +
        '<td style="padding:10px 12px;text-align:center">' + (overall >= 10 ? "✓ قبول" : "نیاز به جبران") + '</td></tr>' +
      "</tbody></table></div>" +
      '<p style="font-size:11.5px;color:var(--muted);margin:8px 0 0">این کارنامه از نمره‌های ثبت‌شدهٔ دبیران در سامانه‌ی رهنما ساخته شده است؛ هر ویرایش یا حذف توسط دبیر همان لحظه این‌جا اعمال می‌شود.</p>' +
      "</div>";

    container.innerHTML = out;
  }

  function fetchGrades(u) {
    return fetch("/api/student/grades", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) {
        if (!d || d.error) throw new Error((d && d.error) || "grades_unavailable");
        paint(d, u || { name: d.name, grade: d.grade, school: d.school, city: d.city }, false);
        writeCache(u || { name: d.name, grade: d.grade, school: d.school, city: d.city }, d);
        return d;
      });
  }

  function tick() {
    if (loading || D.hidden) return;
    loading = true;
    fetchGrades(lastUser).catch(function () { }).then(function () { loading = false; });
  }

  function init() {
    /* ۱) نمایش فوری از حافظهٔ نهانی */
    var c = readCache();
    if (c && c.data) { lastUser = c.user || {}; paintHeader(lastUser); paint(c.data, lastUser, true); }

    /* ۲) کاربر و نمره‌های تازه از سرور */
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
      .then(function (res) { if (!res.ok) throw new Error("not_logged_in"); return res.json(); })
      .then(function (data) {
        var u = (data && (data.user || data)) || {};
        if (!u.id) throw new Error("no_user");
        lastUser = u;
        paintHeader(u);
        return fetchGrades(u);
      })
      .catch(function () {
        if (c && c.data) return; /* نسخهٔ ذخیره‌شده همین‌جا هست */
        var box = $("gradesListContainer");
        if (box) box.innerHTML = '<div style="padding:32px;text-align:center;color:var(--text-soft);font-size:13.5px;line-height:2">' +
          'برای مشاهدهٔ نمرات و کارنامه، لطفاً ابتدا <a href="profile.html" style="color:var(--brand);font-weight:700">وارد حساب کاربری خود شوید</a>.' +
          "</div>";
      });

    /* ۳) تازه‌سازی خودکار سریع */
    if (timer) clearInterval(timer);
    timer = setInterval(tick, 8000);
    D.addEventListener("visibilitychange", function () { if (!D.hidden) tick(); });
    window.addEventListener("focus", tick);
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", init);
  else init();
})();
