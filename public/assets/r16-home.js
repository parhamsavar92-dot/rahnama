/* ==========================================================================
   رهنما — هم‌ترازی صفحهٔ اصلی پایه‌ها  |  r16-home.js
   --------------------------------------------------------------------------
   منوی «کتاب‌ها» را از لایهٔ ارتقا (enhance) می‌سازد، اما آن لایه نام پایه و
   شمار درس‌ها را ثابت برای هشتم نوشته بود. این فایل بعد از ساخت منو، همان
   منو را با پایهٔ همین صفحه و دادهٔ grades.json هم‌تراز می‌کند.
   ========================================================================== */
(function () {
  "use strict";

  var body = document.body;
  if (!body) return;

  var g = body.getAttribute("data-grade") || "8";
  if (["7", "8", "9"].indexOf(g) === -1) g = "8";
  var BASE = body.getAttribute("data-base") || "";
  var NAMES = { "7": "هفتم", "8": "هشتم", "9": "نهم" };

  var GROUPS = [
    { t: "ریاضی و علوم", ks: ["math", "science", "tech"] },
    { t: "زبان و ادبیات", ks: ["farsi", "negaresh", "arabic", "english"] },
    { t: "علوم اجتماعی و دینی", ks: ["social", "religion", "quran"] },
    { t: "هنر و مهارت زندگی", ks: ["art", "thinking", "defa"] }
  ];

  function fa(n) {
    return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; });
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c];
    });
  }

  /* «خانه» باید خانهٔ همین پایه باشد، نه صفحهٔ پایهٔ هشتم */
  function fixHomeLink(nav) {
    var first = nav.querySelector("a");
    if (first && /خانه/.test(first.textContent || "")) {
      first.setAttribute("href", "./index.html");
      if (g !== "8") first.setAttribute("aria-label", "خانهٔ پایهٔ " + NAMES[g]);
    }
  }

  function relabel(btn) {
    var chev = btn.querySelector(".chev");
    btn.textContent = "کتاب‌های " + (NAMES[g] || NAMES["8"]) + " ";
    if (chev) btn.appendChild(chev);
  }

  function gridHtml(books) {
    var out = '<div class="mega-grid">';
    GROUPS.forEach(function (grp) {
      var items = books.filter(function (b) { return grp.ks.indexOf(b.key) > -1; });
      if (!items.length) return;
      out += '<div class="mega-col"><h5>' + esc(grp.t) + "</h5>";
      items.forEach(function (b) {
        out +=
          '<a class="mega-item" href="./pages/' + encodeURIComponent(b.key) + '.html" style="--mc:' + esc(b.color) + '">' +
          '<span class="mi">' + esc(String(b.name).charAt(0)) + "</span>" +
          "<span>" + esc(b.name) + "<small>" + fa(b.lessons) + " درس</small></span></a>";
      });
      out += "</div>";
    });
    return out + "</div>";
  }

  function rebuild(nav, data) {
    var panel = nav.querySelector(".mega-panel");
    if (!panel) return;
    var books = (data.books || []).filter(function (b) { return b.g === g; });
    var old = panel.querySelector(".mega-grid");
    if (!books.length || !old) return;

    var holder = document.createElement("div");
    holder.innerHTML = gridHtml(books);
    var fresh = holder.firstChild;
    old.parentNode.replaceChild(fresh, old);

    /* ستون‌های خالی گروه‌های بدون کتاب (مثلاً «تفکر» در نهم) حذف شده‌اند */
    panel.querySelectorAll(".mega-col").forEach(function (col) {
      if (!col.querySelector(".mega-item")) col.remove();
    });
  }

  function run() {
    var nav = document.querySelector(".header-nav");
    if (!nav) return;
    fixHomeLink(nav);
    var btn = nav.querySelector(".mega-btn");
    if (!btn) return;
    relabel(btn);
    if (nav.dataset.r16) return;
    nav.dataset.r16 = "1";

    fetch(BASE + "assets/grades.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d) rebuild(nav, d); })
      .catch(function () { /* در حالت آفلاین، منو همان می‌ماند */ });
  }

  function boot() {
    setTimeout(run, 520);
    setTimeout(run, 1500); /* پس از ساخت منو توسط لایهٔ ارتقا */
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
