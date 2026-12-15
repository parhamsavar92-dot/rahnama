/* ==========================================================================
   رهنما — ابزارهای مشترک پنل‌ها (panel-plus.js)
   --------------------------------------------------------------------------
   یک نوار یکدست به بالای همهٔ پنل‌های سایت اضافه می‌کند: میان‌بُر همهٔ بخش‌ها،
   جست‌وجوی سریع، حالت شب، چاپ و بازگشت به بالا. هر صفحه می‌تواند با
   <body data-panel-plus="off"> خاموشش کند.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;

  function ready(fn) { if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", fn); else fn(); }

  ready(function () {
    if (D.body && D.body.getAttribute("data-panel-plus") === "off") return;
    if (D.querySelector(".pn-bar")) return;

    var main = D.querySelector("main") || D.querySelector(".wrap");
    if (!main) return;

    var LINKS = [
      ["owner.html", "پنل مالک"],
      ["library.html", "جزوهٔ رهنما"],
      ["panel.html", "پنل من"],
      ["admin.html", "مدیریت سایت"],
      ["panel-manager.html", "پنل مدیر"],
      ["panel-teacher.html", "پنل دبیر"],
      ["dashboard.html", "داشبورد"],
      ["report.html", "کارنامه"],
      ["exam-bank.html", "بانک نمونه‌سؤال"],
      ["exam-maker.html", "آزمون‌ساز"],
      ["jozve.html", "جزوه‌ها"],
      ["flashcards.html", "فلش‌کارت"],
      ["study-tools.html", "ابزارهای مطالعه"],
      ["toolbox.html", "جعبهٔ ابزار"],
      ["pdf-tools.html", "ابزار PDF"],
      ["settings.html", "تنظیمات"]];

    var here = location.pathname.replace(/^.*\//, "");
    var bar = D.createElement("div");
    bar.className = "pn-bar";
    bar.setAttribute("role", "navigation");
    bar.setAttribute("aria-label", "ابزارهای پنل");

    var html = '<span class="pn-title">ابزارهای پنل</span><div class="pn-quick">';
    LINKS.forEach(function (l) {
      var cur = l[0] === here ? ' style="color:var(--brand);border-color:color-mix(in srgb,var(--brand) 45%,var(--border))"' : "";
      html += '<a href="' + l[0] + '"' + cur + (l[0] === here ? ' aria-current="page"' : "") + ">" + l[1] + "</a>";
    });
    html += "</div>";
    bar.innerHTML = html;

    var acts = D.createElement("div");
    acts.className = "pn-quick";
    acts.style.marginInlineStart = "auto";
    acts.innerHTML =
      '<a href="#" data-pp="saved">ذخیره‌شده‌ها</a>' +
      '<a href="#" data-pp="menu">همهٔ بخش‌ها</a>' +
      '<a href="#" data-pp="theme">حالت شب</a>' +
      '<a href="#" data-pp="print">چاپ</a>' +
      '<a href="#" data-pp="top">بالا</a>';
    bar.appendChild(acts);

    if (main.firstChild) main.insertBefore(bar, main.firstChild); else main.appendChild(bar);

    bar.addEventListener("click", function (e) {
      var a = e.target.closest("[data-pp]"); if (!a) return;
      e.preventDefault();
      var k = a.getAttribute("data-pp");
      if (k === "saved") { var s = D.querySelector("[data-dock-saved]"); if (s) s.click(); }
      else if (k === "menu") { var m = D.querySelector("[data-dock-open]"); if (m) m.click(); }
      else if (k === "theme") { var t = D.querySelector("[data-theme-toggle]"); if (t) t.click(); }
      else if (k === "print") W.print();
      else if (k === "top") W.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
})();
