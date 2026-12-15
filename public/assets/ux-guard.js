/* ==========================================================================
   نگهبان تجربهٔ کاربری (ux-guard.js)
   --------------------------------------------------------------------------
   سه کار، همه در یک جا تا هر سطحی از سایت پوشش داده شود:

   ۱) گزینه‌های مدیریتی برای کاربر عادی ساخته نشوند.
      لینک پنل مالک/مدیریت/دبیر ممکن است از چند جا بیاید: منوی زمان اجرا
      (hk-auth)، نوار ابزار پنل‌ها (panel-plus) یا خود HTML. به‌جای گشتن در
      همه، این‌جا بعد از فهمیدن نقش کاربر، لینک‌های بی‌ربط را از DOM برمی‌داریم.

   ۲) پنل مشاور روی موبایل قفل نشود.
      دکمهٔ شناور مشاور در گوشهٔ پایین است و همان‌جا انگشت کاربر می‌افتد، پس
      ناخواسته باز می‌شد. تا ۱٫۲ ثانیهٔ نخست کلیک‌ها نادیده گرفته می‌شوند و
      یک دکمهٔ «بستن» همیشه بالای پنل گذاشته می‌شود؛ پنل روی موبایل
      اسکرول‌پذیر و کوتاه‌تر از صفحه می‌شود تا راه خروج گم نشود.

   ۳) اگر شبکه نبود یا نقش معلوم نشد، هیچ‌چیز حذف نمی‌شود (محافظه‌کارانه).
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  var ROLE = null, IS_OWNER = false, KNOWN = false;

  var ALLOW = {
    "admin.html": function () { return IS_OWNER; },
    "panel-manager.html": function () { return IS_OWNER || ROLE === "admin" || ROLE === "deputy"; },
    "panel-teacher.html": function () { return IS_OWNER || ROLE === "teacher"; },
    "owner.html": function () { return IS_OWNER; },
    /* «مشاورهٔ آنلاین» به‌درخواست مالک کامل برداشته شد؛ اگر پیوندی در منوی
       زمان اجرا جا مانده باشد، این‌جا پنهان می‌شود تا صفحهٔ ۴۰۴ باز نشود. */
    "consult.html": function () { return false; }
  };

  function hideRestricted() {
    if (!KNOWN) return;
    try {
      var links = D.querySelectorAll('a[href]');
      for (var i = 0; i < links.length; i++) {
        var a = links[i];
        var href = (a.getAttribute("href") || "").replace(/^.*\//, "").replace(/[?#].*$/, "");
        var fn = ALLOW[href];
        if (!fn) continue;
        if (fn()) continue;
        /* لینک بی‌ربط: هم خودش هم کارت/گزینهٔ دور و برش برداشته می‌شود */
        var box = a.closest(".pn-quick, li, .ow-card, .tool-card, .dk-item");
        if (box && box !== a && box.querySelectorAll("a").length === 1) box.style.display = "none";
        else a.style.display = "none";
      }
    } catch (e) { }
  }

  /* ---------- قفل‌نشدن پنل مشاور روی موبایل ---------- */
  var openedAt = 0;
  function guardFab() {
    var fab = D.querySelector(".hk-fab");
    if (!fab) return;
    if (fab.getAttribute("data-ux") === "1") return;
    fab.setAttribute("data-ux", "1");
    /* در ثانیهٔ‌های نخست پس از بارگذاری، ضربه‌های ناخواسته را بی‌اثر کن */
    fab.addEventListener("click", function (e) {
      if (Date.now() - openedAt < 1200) {
        e.preventDefault();
        e.stopImmediatePropagation();
      } else { slowClose(); }
    }, true);
  }

  function dressDrawer() {
    var dr = D.querySelector(".hk-drawer");
    if (!dr) return;
    if (W.innerWidth <= 720) {
      dr.style.maxHeight = "88vh";
      dr.style.overflowY = "auto";
      dr.style.webkitOverflowScrolling = "touch";
    }
    if (dr.querySelector("[data-ux-close]")) return;
    var b = D.createElement("button");
    b.type = "button";
    b.setAttribute("data-ux-close", "1");
    b.textContent = "✕ بستن مشاوره";
    b.style.cssText = "position:sticky;top:0;z-index:5;display:block;width:100%;margin:0 0 8px;padding:11px 14px;" +
      "border:0;border-radius:12px;font:inherit;font-size:.9rem;font-weight:800;cursor:pointer;" +
      "background:#eef1ff;color:#3b3b8f";
    b.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation(); closeDrawer();
    });
    dr.insertBefore(b, dr.firstChild);
  }

  /* هر قفلِ اسکرولی که پنل روی body/html گذاشته باشد آزاد می‌شود؛
     وگرنه اگر پنل بسته شود، صفحه «قفل» می‌ماند و کاربر نمی‌تواند اسکرول کند. */
  function releaseLock() {
    try { if (D.body) D.body.style.overflow = ""; } catch (e) { }
    try { D.documentElement.style.overflowY = ""; } catch (e) { }
    try { D.documentElement.classList.remove("hk-lock", "modal-open", "no-scroll"); } catch (e) { }
    try { if (D.body) D.body.classList.remove("hk-lock", "modal-open", "no-scroll"); } catch (e) { }
  }

  function closeDrawer() {
    var dr = D.querySelector(".hk-drawer");
    if (dr) {
      dr.classList.remove("open");
      dr.setAttribute("aria-hidden", "true");
    }
    /* ▼ رفع باگ: پس‌زمینهٔ واقعی پنل کلاس «hk-backdrop» دارد، نه «hk-bd».
       پیش‌تر فقط «hk-bd» پاک می‌شد و پردهٔ تیره باز می‌ماند و کلیک‌ها را
       می‌گرفت. */
    var bds = D.querySelectorAll(".hk-backdrop, .hk-bd, .hk-bd.open");
    for (var i = 0; i < bds.length; i++) bds[i].classList.remove("open");
    releaseLock();
  }

  /* اگر پنل باز بماند و کاربر گیر کند، پس از چند ثانیه خودش راه خروج را می‌سازد */
  function slowClose() {
    setTimeout(dressDrawer, 350);
  }

  /* در بارگذاری تازه، هیچ پنلی نباید باز باشد. اگر نسخهٔ کهنهٔ سایت
     (از حافظهٔ نهان) پنل را خودکار باز کرده باشد، همین‌جا بسته می‌شود و
     قفل اسکرول آزاد می‌گردد — کاربر بدون هیچ کاری به محتوای سایت می‌رسد. */
  var firstPass = true;
  function forceClosed() {
    var dr = D.querySelector(".hk-drawer");
    if (!dr) return;
    var bd = D.querySelector(".hk-backdrop.open, .hk-bd.open");
    if (dr.classList.contains("open") || bd) closeDrawer();
    if (firstPass) { dr.setAttribute("aria-hidden", "true"); releaseLock(); }
  }

  function watch() {
    var dr = D.querySelector(".hk-drawer");
    if (firstPass) { forceClosed(); firstPass = false; }
    if (dr && dr.classList.contains("open")) dressDrawer();
    guardFab();
  }

  function whoAmI() {
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(function (r) { return r.json().catch(function () { return null; }); })
      .then(function (j) {
        var u = j && (j.user || j.me);
        if (!u) { ROLE = null; IS_OWNER = false; }
        else { ROLE = u.role || "student"; IS_OWNER = !!(u.isOwner || u.role === "owner"); }
        KNOWN = true;
        hideRestricted();
      })
      .catch(function () { });
  }

  function boot() {
    openedAt = Date.now();
    whoAmI();
    var n = 0;
    var t = setInterval(function () {
      watch();
      hideRestricted();
      if (++n > 12) clearInterval(t);
    }, 1000);
    try {
      new MutationObserver(function () { watch(); }).observe(D.documentElement, { childList: true, subtree: true });
    } catch (e) { }
    D.addEventListener("click", function (e) {
      var t2 = e.target;
      if (t2 && t2.closest && t2.closest("[data-hk-close]")) setTimeout(closeDrawer, 30);
    }, true);
    D.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();
