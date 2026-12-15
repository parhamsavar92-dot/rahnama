/* ==========================================================================
   نصب اپ (install-app.js)
   --------------------------------------------------------------------------
   سایت با manifest و Service Worker آمادهٔ نصب است؛ این لایه فقط دکمهٔ نصب را
   سر جایش می‌آورد:
     • اگر مرورگر رویداد beforeinstallprompt بدهد، یک دکمهٔ روشن «نصب اپ» می‌آید
       و همان پنجرهٔ نصب سیستم را باز می‌کند.
     • اگر اپ از قبل نصب و در حالت standalone باز شده باشد، هیچ دکمه‌ای نمی‌آید.
     • با باز کردن هر صفحه با «#install» یک کارت راهنما نشان داده می‌شود
       (برای مرورگرهایی که دکمهٔ نصب را در نوار آدرس می‌گذارند).
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  var INSTALL_EVENT = null, BTN = null;

  function standalone() {
    try {
      return (W.matchMedia && (W.matchMedia("(display-mode: standalone)").matches ||
        W.matchMedia("(display-mode: window-controls-overlay)").matches)) ||
        W.navigator.standalone === true;
    } catch (e) { return false; }
  }

  function makeButton() {
    if (BTN) return BTN;
    BTN = D.createElement("button");
    BTN.type = "button";
    BTN.id = "appInstallBtn";
    BTN.textContent = "📥 نصب اپ رهنما";
    BTN.style.cssText = "position:fixed;inset-inline-end:18px;bottom:calc(96px + env(safe-area-inset-bottom,0px));" +
      "z-index:58;padding:10px 16px;border:0;border-radius:999px;font:inherit;font-size:.82rem;font-weight:800;" +
      "cursor:pointer;background:#16a34a;color:#fff;box-shadow:0 10px 26px rgba(22,163,74,.35)";
    BTN.addEventListener("click", function () {
      if (INSTALL_EVENT) {
        INSTALL_EVENT.prompt();
        Promise.resolve(INSTALL_EVENT.userChoice).then(function () {
          INSTALL_EVENT = null;
          if (BTN) BTN.style.display = "none";
        }).catch(function () { });
        return;
      }
      hintCard();
    });
    D.body.appendChild(BTN);
    return BTN;
  }

  function hintCard() {
    if (D.getElementById("appInstallHint")) return;
    var c = D.createElement("div");
    c.id = "appInstallHint";
    c.style.cssText = "position:fixed;inset-inline:0;bottom:0;z-index:120;background:var(--surface,#fff);" +
      "border-top:1px solid var(--border,#e5e7eb);padding:16px 18px calc(16px + env(safe-area-inset-bottom,0px));" +
      "box-shadow:0 -12px 30px rgba(0,0,0,.12);line-height:2;font-size:.88rem";
    c.innerHTML =
      '<b>نصب رهنما روی دسکتاپ</b><br>' +
      '<span style="color:#6b7280">در کروم یا اِج، از نوار آدرس سمت راست روی آیکون <b>⊕ نصب</b> بزن — ' +
      'یا از منوی مرورگر گزینهٔ <b>«نصب رهنما»</b> را انتخاب کن. اپ در پنجرهٔ مستقل با آیکون خودش باز می‌شود.</span>' +
      '<div style="display:flex;gap:10px;margin-top:12px"><button type="button" id="appHintOk" ' +
      'style="padding:9px 16px;border:0;border-radius:10px;background:#6d5efc;color:#fff;font:inherit;font-weight:800;cursor:pointer">فهمیدم</button></div>';
    D.body.appendChild(c);
    var ok = D.getElementById("appHintOk");
    if (ok) ok.addEventListener("click", function () { c.remove(); });
  }

  W.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    INSTALL_EVENT = e;
    if (!standalone()) {
      var b = makeButton();
      b.style.display = "block";
    }
  });

  W.addEventListener("appinstalled", function () {
    INSTALL_EVENT = null;
    if (BTN) BTN.remove();
    BTN = null;
  });

  function boot() {
    if (standalone()) return;
    /* اگر مرورگر رویداد نداد ولی کاربر خواست، راهنما را نشان بده */
    if (String(W.location.hash || "").toLowerCase() === "#install") hintCard();
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();
