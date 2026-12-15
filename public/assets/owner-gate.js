/* ==========================================================================
   نگهبان صفحه‌های مدیریتی (owner-gate.js)
   --------------------------------------------------------------------------
   پنل مدیریت روی سرور فقط برای مالک سایت باز است. اگر کسی با نشانی مستقیم
   وارد شود و مالک نباشد، پیش‌تر صفحه نیمه‌کاره و خطاهای ۴۰۳ می‌دید. این لایه
   پیش از هر چیز بررسی می‌کند و در صورت نبود دسترسی، به‌جای صفحهٔ شکسته یک
   کارت روشن با راه بازگشت نشان می‌دهد.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  function card(title, text, links) {
    var main = D.querySelector("main") || D.body;
    var box = D.createElement("section");
    box.className = "wrap";
    box.style.padding = "28px 0";
    box.innerHTML =
      '<div class="ow-card">' +
      "<h1 style=\"margin:0 0 8px;font-size:1.3rem\">" + title + "</h1>" +
      '<p class="ow-note" style="line-height:2">' + text + "</p>" +
      '<p class="ow-actions" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">' +
      links.map(function (l) { return '<a class="ow-btn ow-btn-primary" href="' + l[1] + '">' + l[0] + "</a>"; }).join("") +
      "</p></div>";
    main.innerHTML = "";
    main.appendChild(box);
  }
  function run() {
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(function (r) { return r.json().catch(function () { return null; }); })
      .then(function (j) {
        var u = j && (j.user || j.me);
        if (u && (u.isOwner || u.role === "owner" || u.role === "admin" || (u.tags && u.tags.indexOf("admin") !== -1) || u.coOwner)) return;   /* مالک یا ادمین است — دست نزن */
        if (!u) {
          card("برای دیدن این صفحه وارد حساب شو",
            "این بخش مدیریتی است و نیازمند حساب کاربری با دسترسی مدیریت است.",
            [["ورود به حساب", "profile.html"], ["میز کار ادمین", "panel-admin.html"], ["خانه", "index.html"]]);
        } else {
          card("دسترسی به این بخش محدود است",
            "برای دسترسی به پنل‌های مدیریتی باید حساب شما تگ ادمین یا نقش مدیریت داشته باشد.",
            [["میز کار ادمین", "panel-admin.html"], ["پنل من", "panel.html"], ["پروفایل", "profile.html"]]);
        }
      })
      .catch(function () { /* اگر شبکه نبود، کاری نمی‌کنیم */ });
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", run); else run();
})();
