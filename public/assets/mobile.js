/* ==========================================================================
   رهنما — رفتار موبایل (mobile.js)
   --------------------------------------------------------------------------
   این فایل «هیچ» تغییری در دسکتاپ نمی‌دهد: هر بخش داخل guard عرض موبایل
   اجرا می‌شود و اگر عرض بزرگ شود، اثرهای موبایل پاک می‌شوند.

   کارها:
     ۱. اندازه‌گیری ارتفاع واقعی سربرگ و ست‌کردن --header-h
        (منوی کشویی با همین متغیر جای‌گذاری می‌شود؛ اگر با ارتفاع واقعی
        نخواند، روی محتوا می‌افتد. صفحه‌ها دو نوع سربرگ متفاوت دارند.)
     ۲. اعلام وضعیت باز/بستهٔ منو به صفحه‌خوان (aria-expanded)
     ۳. بستن منو با لمس یک پیوند، با Esc و با لمس بیرون
     ۴. کلاس nav-open روی body برای پردهٔ تاریک پشت منو
     ۵. جلوگیری از بیرون‌زدن افقی ناخواسته در صفحه‌های بلند
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  if (W.__mobReady) return;
  W.__mobReady = true;

  var MQ = W.matchMedia ? W.matchMedia("(max-width: 720px)") : null;
  function isMobile() { return MQ ? MQ.matches : W.innerWidth <= 720; }

  function root() { return D.documentElement; }
  function nav() { return D.querySelector(".header-nav"); }
  function header() { return D.querySelector(".site-header"); }

  /* ------------------------------------------------ ۱. ارتفاع واقعی سربرگ */
  var lastH = -1;
  function setHeaderH() {
    var h = header();
    if (!h || !isMobile()) return;
    var v = Math.round(h.getBoundingClientRect().height);
    if (v > 0 && v !== lastH) {
      lastH = v;
      root().style.setProperty("--header-h", v + "px");
    }
  }

  /* -------------------------------------------------------- ۲. وضعیت منو */
  function syncAria() {
    var n = nav(), t = D.querySelector("[data-nav-toggle]");
    if (!n || !t) return;
    var open = n.classList.contains("open");
    t.setAttribute("aria-expanded", open ? "true" : "false");
    if (D.body) D.body.classList.toggle("nav-open", open && isMobile());
    setHeaderH();
  }

  function closeNav() {
    var n = nav();
    if (n) n.classList.remove("open");
    if (D.body) D.body.classList.remove("nav-open");
    syncAria();
  }

  /* --------------------------------------------------------- ۳. رویدادها */
  D.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-nav-toggle]") : null;
    if (t) { setTimeout(syncAria, 0); return; }
    /* لمس یک پیوند → منو بسته شود */
    var a = e.target.closest ? e.target.closest(".header-nav a") : null;
    if (a && isMobile()) { setTimeout(closeNav, 0); return; }
  }, true);

  D.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && isMobile()) closeNav();
  });

  W.addEventListener("resize", function () {
    clearTimeout(W.__mobT);
    W.__mobT = setTimeout(function () {
      if (isMobile()) { setHeaderH(); syncAria(); }
      else {
        /* خروج از حالت موبایل: اثرها پاک شوند تا دسکتاپ دقیقاً مثل قبل بماند */
        root().style.removeProperty("--header-h");
        lastH = -1;
        closeNav();
      }
    }, 180);
  }, { passive: true });

  if (MQ && MQ.addEventListener) MQ.addEventListener("change", function () { if (isMobile()) { setHeaderH(); syncAria(); } else { root().style.removeProperty("--header-h"); lastH = -1; closeNav(); } });
  else if (MQ && MQ.addListener) MQ.addListener(function () { setHeaderH(); });

  /* --------------------------------- ۵. بستن هر منو/پنل باز با Esc در موبایل */
  D.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !isMobile()) return;
    var open = D.querySelector(".dk-panel:not([hidden]), .dk-sheet:not([hidden])");
    if (open) {
      var x = open.querySelector(".dk-x, [data-close]");
      if (x) x.click();
    }
  });

  function boot() {
    if (isMobile()) { setHeaderH(); syncAria(); }
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
  /* سربرگ ممکن است با فونت/نشان بعد از بارگذاری تغییر قد بدهد */
  W.addEventListener("load", function () { setTimeout(setHeaderH, 250); }, { once: true });
  setTimeout(setHeaderH, 800);
})();
