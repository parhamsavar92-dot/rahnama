/* ==========================================================================
   رهنما — حالت تمرکز کلاس مجازی  |  assets/cls-focus.js  (نسخهٔ ۱)
   --------------------------------------------------------------------------
   خواستهٔ کاربر: هرکس وارد کلاس مجازی می‌شود، «حالت تمرکز» خودکار روشن شود؛
   فقط روی دسکتاپ، در همان لحظه (بدون معطلیِ شبکه)، و هنگام خروج خاموش شود.

   • دسکتاپ چیست؟ نشانگر دقیق (ماوس/ترک‌پد) + پنجرهٔ ≥ ۹۰۰px. روی گوشی و
     تبلت لمسی هیچ کاری نمی‌کند (حتی اگر کاربر دستی روشن کرده باشد، دست
     نمی‌زند).
   • روشن‌شدن هم‌گام است: HKFocus.enter() پیش از هر درخواست شبکه صدا زده
     می‌شود و کلاس‌ها را در همان فراخوانی روی body می‌نشاند؛ پس اثرش در
     همان فریم اول دیده می‌شود. زمان صرف‌شده در state.ms ثبت می‌شود.
   • دو کلاس روی body:
       focus-mode → همان «حالت تمرکز» سراسری سایت (سربرگ، نوار ابزار
                     خواندن، پانویس و دکمهٔ بالا کنار می‌روند).
       cls-focus  → ابزارهای شناور بیرون کلاس (داک، نوار پیشرفت، فب‌ها و
                     دکمهٔ نصب) را هم پنهان می‌کند.
   • خروج: HKFocus.exit() هر دو کلاس را برمی‌دارد. با pagehide هم خاموش
     می‌شود تا بازگشت از حافظهٔ مرورگر (bfcache) تمیز بماند؛ اگر صفحه از
     همان حافظه برگردد و هنوز در اتاق باشیم، دوباره روشن می‌شود.
   • تغییر اندازهٔ پنجره در اتاق: اگر پنجره باریک/لمسی شود خاموش و اگر
     دوباره دسکتاپ شود روشن می‌شود.

   API:  window.HKFocus = { enter, exit, sync, isDesktop, isOn, state }
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  var S = { on: false, want: false, at: 0, ms: 0, device: "desktop" };

  function mm(q) {
    try { return !!(W.matchMedia && W.matchMedia(q).matches); } catch (e) { return false; }
  }

  /* فقط دسکتاپ: پنجرهٔ پهن (≥ ۹۰۰px) + نشانگر لمسیِ خالص نبودن.
     گوشی/تبلت (pointer: coarse و بدون نشانگر دقیق) → false */
  function isDesktop() {
    var w = 0;
    try { w = W.innerWidth || (D.documentElement && D.documentElement.clientWidth) || 0; } catch (e) { w = 0; }
    if (!(w >= 900)) return false;
    if (typeof W.matchMedia !== "function") return true;      /* مرورگر قدیمی: عرض کافی */
    if (mm("(pointer: coarse)") && !mm("(any-pointer: fine)")) return false;
    return true;
  }

  function nowMs() {
    try { if (W.performance && W.performance.now) return W.performance.now(); } catch (e) { }
    return Date.now();
  }
  function body() { try { return D.body || null; } catch (e) { return null; } }

  /* هستهٔ کار: «می‌خواهیم روشن باشد؟» (want) × «دسکتاپ است؟» → اعمال */
  function apply() {
    var b = body();
    var dk = !!S.want && isDesktop();
    S.device = isDesktop() ? "desktop" : "touch";
    if (!b) { S.on = false; return false; }
    if (dk) {
      if (!S.on) {
        var t0 = nowMs();
        b.classList.add("focus-mode");
        b.classList.add("cls-focus");
        S.on = true;
        S.at = Date.now();
        S.ms = Math.round((nowMs() - t0) * 1000) / 1000;
        try {
          if (D.documentElement) D.documentElement.setAttribute("data-cls-focus", "1");
          W.dispatchEvent(new CustomEvent("cls:focus", { detail: { on: true, ms: S.ms } }));
        } catch (e) { }
      }
      return true;
    }
    if (S.on) {
      b.classList.remove("cls-focus");
      b.classList.remove("focus-mode");
      S.on = false;
      try {
        if (D.documentElement) D.documentElement.removeAttribute("data-cls-focus");
        W.dispatchEvent(new CustomEvent("cls:focus", { detail: { on: false } }));
      } catch (e) { }
    }
    return false;
  }

  /* ورود به کلاس: هم‌گام، پیش از هر درخواست شبکه */
  function enter() { S.want = true; return apply(); }

  /* خروج از کلاس (یا پایان جلسه): خاموشی هم‌گام */
  function exit() { S.want = false; return apply(); }

  /* هم‌گام‌سازی با اندازهٔ پنجره (فقط وقتی «خواسته» روشن است) */
  function sync() { return apply(); }

  function isOn() { return !!S.on; }

  try {
    W.addEventListener("resize", function () { if (S.want) apply(); });
    W.addEventListener("orientationchange", function () { if (S.want) apply(); });
    /* خروج از صفحه: خاموش تا در بازگشت از bfcache کلاسِ جاافتاده نماند */
    W.addEventListener("pagehide", function () { if (S.on || S.want) { S.want = false; apply(); } });
    W.addEventListener("pageshow", function (e) {
      if (e && e.persisted) {
        var st = W.HK && W.HK.Class && W.HK.Class.state;
        if (st && st.alive) enter();
      }
    });
  } catch (e) { }

  W.HKFocus = { enter: enter, exit: exit, sync: sync, isDesktop: isDesktop, isOn: isOn, state: S };
})();
