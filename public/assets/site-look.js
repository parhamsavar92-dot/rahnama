/* ==========================================================================
   site-look.js — اعمال «ظاهر و فونت» سایت روی همهٔ صفحه‌ها
   --------------------------------------------------------------------------
   مدیر یا مالک از پنل مدیریت (بخش «ظاهر و فونت») این تنظیم‌ها را ذخیره می‌کند.
   این فایل سبک است: ابتدا نسخهٔ کش‌شده در localStorage را فوراً اعمال می‌کند
   (تا صفحه بدون پرش رنگ باز شود)، بعد در پس‌زمینه نسخهٔ تازه را از
   /api/site/look می‌گیرد و اگر عوض شده بود، دوباره اعمال می‌کند.

   اگر هیچ تنظیمی ذخیره نشده باشد، هیچ استایلی اضافه نمی‌شود و ظاهر پیش‌فرض
   سایت دست‌نخورده می‌ماند.
   ========================================================================== */
(function () {
  "use strict";
  var KEY = "rk:look";
  var FONTS = {
    vazir: '"Vazirmatn", "Vazir", "IRANSansX", Tahoma, sans-serif',
    system: 'system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif',
    tahoma: 'Tahoma, Arial, sans-serif',
    serif: '"Noto Naskh Arabic", "Times New Roman", serif'
  };

  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * k)));
    var g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * k)));
    var b = Math.max(0, Math.min(255, Math.round((n & 255) * k)));
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function css(l) {
    var out = [];
    var f = FONTS[l.font];
    if (f) out.push('body,button,input,select,textarea{font-family:' + f + ' !important}');
    if (l.size) out.push('html{font-size:' + l.size + '%}');
    if (l.heading) out.push('h1,h2,h3,h4,.h1,.h2{font-weight:' + l.heading + ' !important}');
    if (l.primary) {
      out.push(':root{--brand:' + l.primary + ';--brand-2:' + shade(l.primary, 0.86) + ';--brand-3:' + shade(l.primary, 1.18) + '}');
      out.push('.btn-primary{background:' + l.primary + ' !important;border-color:' + l.primary + ' !important}');
    }
    if (l.accent) out.push(':root{--accent:' + l.accent + ';--accent-soft:' + l.accent + '22;--accent-ink:' + shade(l.accent, 0.7) + '}');
    if (typeof l.radius === "number") out.push(':root{--radius:' + l.radius + 'px;--radius-lg:' + Math.round(l.radius * 1.35) + 'px;--radius-sm:' + Math.round(l.radius * 0.62) + 'px}');
    if (l.width) out.push('.wrap{max-width:' + l.width + 'px !important}');
    return out.join("\n");
  }

  function apply(l) {
    if (!l || typeof l !== "object") return;
    var s = document.getElementById("rk-look-css");
    if (!s) {
      s = document.createElement("style");
      s.id = "rk-look-css";
      (document.head || document.documentElement).appendChild(s);
    }
    s.textContent = css(l);
    if (l.mode === "light" || l.mode === "dark") {
      document.documentElement.setAttribute("data-theme", l.mode);
    }
  }

  // ۱) نسخهٔ کش‌شده، پیش از هر چیز
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) apply(JSON.parse(raw));
  } catch (e) { }

  // ۲) نسخهٔ تازه از سرور
  function refresh() {
    try {
      fetch("/api/site/look", { credentials: "omit", cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          if (!j || !j.look) return;
          var now = JSON.stringify(j.look);
          if (localStorage.getItem(KEY) !== now) {
            localStorage.setItem(KEY, now);
            apply(j.look);
          }
        })
        .catch(function () { });
    } catch (e) { }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", refresh);
  } else refresh();

  // برای استفادهٔ پنل مدیریت (پیش‌نمایش زنده)
  window.SiteLook = { apply: apply, css: css };
})();
