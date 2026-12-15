/* ==========================================================================
   رهنما — جزوهٔ رهنما (library.js)
   نمایش عمومی جزوه‌هایی که مالک سایت از پنل مالک منتشر کرده است.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var SUBJECTS = {
    "7": { math: "ریاضی", science: "علوم تجربی", farsi: "فارسی", negaresh: "نگارش و انشا", arabic: "عربی", english: "زبان انگلیسی", social: "مطالعات اجتماعی", religion: "پیام‌های آسمان", quran: "آموزش قرآن", tech: "کار و فناوری", art: "فرهنگ و هنر", thinking: "تفکر و سبک زندگی" },
    "8": { math: "ریاضی", science: "علوم تجربی", farsi: "فارسی", negaresh: "نگارش و انشا", arabic: "عربی", english: "زبان انگلیسی", social: "مطالعات اجتماعی", religion: "پیام‌های آسمان", quran: "آموزش قرآن", tech: "کار و فناوری", art: "فرهنگ و هنر", thinking: "تفکر و سبک زندگی" },
    "9": { math: "ریاضی", science: "علوم تجربی", farsi: "فارسی", negaresh: "نگارش و انشا", arabic: "عربی", english: "زبان انگلیسی", social: "مطالعات اجتماعی", religion: "پیام‌های آسمان", quran: "آموزش قرآن", tech: "کار و فناوری", art: "فرهنگ و هنر", defa: "آمادگی دفاعی" }
  };
  var GRD = { "7": "هفتم", "8": "هشتم", "9": "نهم" };
  var LIST = [];

  function api(path, q) {
    return fetch(path + (q ? "?" + new URLSearchParams(q) : ""), { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return { error: "پاسخ نامعتبر" }; }); });
  }
  function bookOptions(grade) {
    var sel = $("#libBook"); if (!sel) return;
    var m = SUBJECTS[grade] || {};
    sel.innerHTML = '<option value="">همه</option>' + Object.keys(m).map(function (k) {
      return '<option value="' + k + '">' + esc(m[k]) + "</option>";
    }).join("");
  }

  function load() {
    var q = { grade: $("#libGrade").value, book: $("#libBook").value, kind: $("#libKind").value, q: $("#libSearch").value.trim() };
    Object.keys(q).forEach(function (k) { if (!q[k]) delete q[k]; });
    $("#libList").innerHTML = '<div class="ow-empty">در حال بارگذاری…</div>';
    api("/api/library/list", q).then(function (j) {
      if (!j.ok) { $("#libList").innerHTML = '<div class="ow-empty">' + esc(j.error || "خطا در بارگذاری") + "</div>"; return; }
      LIST = j.items || [];
      paint(j);
    }).catch(function () {
      $("#libList").innerHTML = '<div class="ow-empty">ارتباط با سرور برقرار نشد.</div>';
    });
  }

  function paint(j) {
    $("#libKpis").innerHTML =
      '<div class="ow-kpi"><b>' + fa(j.published) + "</b><span>جزوهٔ منتشرشده</span></div>" +
      '<div class="ow-kpi"><b>' + fa(j.total) + "</b><span>در این فهرست</span></div>";
    if (!LIST.length) {
      $("#libList").innerHTML = '<div class="ow-empty">هنوز جزوه‌ای منتشر نشده است.<br>مالک سایت می‌تواند از <a href="owner.html">پنل مالک</a> جزوه بسازد و منتشر کند.</div>';
      return;
    }
    $("#libList").innerHTML = LIST.map(function (it) {
      var subj = (SUBJECTS[it.grade] && SUBJECTS[it.grade][it.book]) || it.subject || "";
      return '<article class="ow-item"><div><h4><a href="?id=' + encodeURIComponent(it.id) + '" data-open="' + it.id + '" style="text-decoration:none;color:inherit">' + esc(it.title) + "</a></h4>" +
        '<div class="ow-meta"><b>' + esc(it.kindFa) + "</b> · پایهٔ " + esc(GRD[it.grade] || it.grade) +
        (subj ? " · " + esc(subj) : "") + (it.chapter ? " · فصل: " + esc(it.chapter) : "") +
        (it.lesson ? " · " + esc(it.lesson) : "") +
        "<br>" + esc(it.summary || "") +
        '<br>حدود ' + fa(it.min) + " دقیقه مطالعه · " + fa(it.chars) + " نویسه · " + fa(it.views) + " بازدید" +
        ((it.tags || []).length ? " · " + (it.tags || []).map(function (t) { return esc(t); }).join("، ") : "") +
        "</div></div>" +
        '<div class="ow-item-acts"><button class="ow-btn sm primary" data-open="' + it.id + '">خواندن</button></div></article>';
    }).join("");
  }

  function open(id, push) {
    api("/api/library/get", { id: id }).then(function (r) {
      if (!r.ok) { $("#libList").innerHTML = '<div class="ow-empty">' + esc(r.error || "پیدا نشد.") + "</div>"; return; }
      var it = r.item;
      var subj = (SUBJECTS[it.grade] && SUBJECTS[it.grade][it.book]) || it.subject || "";
      var bodyHtml = it.format === "html"
        ? String(it.body || "").replace(/<script[\s\S]*?<\/script>/gi, "")
        : esc(it.body || "");
      $("#libBody").innerHTML = "<h4>" + esc(it.title) + "</h4>" +
        '<div class="ow-meta"><b>' + esc(it.kindFa) + "</b> · پایهٔ " + esc(GRD[it.grade] || it.grade) +
        (subj ? " · " + esc(subj) : "") + (it.chapter ? " · فصل: " + esc(it.chapter) : "") + (it.lesson ? " · " + esc(it.lesson) : "") +
        "<br>حدود " + fa(it.min) + " دقیقه مطالعه · به‌روزرسانی " + esc(String(it.updatedAt || "").slice(0, 10)) + "</div>" +
        ((it.tags || []).length ? (it.tags || []).map(function (t) { return '<span class="ow-tag">' + esc(t) + "</span>"; }).join("") + "<br>" : "") +
        '<div class="ow-body">' + bodyHtml + "</div>" +
        ((it.files || []).length ? '<div class="ow-note" style="margin-top:14px">پیوست‌ها: ' + (it.files || []).map(function (f) { return esc(f.name); }).join("، ") + "</div>" : "");
      $("#libPermalink").setAttribute("href", "?id=" + encodeURIComponent(it.id));
      $("#libReader").hidden = false;
      if (push !== false) {
        try { history.replaceState(null, "", "?id=" + encodeURIComponent(it.id)); } catch (e) { }
      }
      $("#libReader").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function start() {
    bookOptions($("#libGrade").value);
    $("#libSearch").addEventListener("input", debounce(load, 320));
    $("#libGrade").addEventListener("change", function () { bookOptions(this.value); load(); });
    $("#libBook").addEventListener("change", load);
    $("#libKind").addEventListener("change", load);
    $("#libClose").addEventListener("click", function () {
      $("#libReader").hidden = true;
      try { history.replaceState(null, "", location.pathname); } catch (e) { }
    });
    $("#libPrint").addEventListener("click", function () { W.print(); });
    D.addEventListener("click", function (e) {
      var b = e.target.closest("[data-open]"); if (!b) return;
      e.preventDefault(); open(b.getAttribute("data-open"));
    });
    var id = new URLSearchParams(location.search).get("id");
    load(); if (id) open(id, false);
  }
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); var a = arguments, s = this; t = setTimeout(function () { fn.apply(s, a); }, ms); }; }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
