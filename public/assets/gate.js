/* ==========================================================================
   رهنما — دروازهٔ ثبت‌نام  |  assets/gate.js
   --------------------------------------------------------------------------
   تا کاربر حساب نساخته، محتوای درس باز نمی‌شود. اما اگر بک‌اند در دسترس
   نباشد (اینترنت قطع یا حالت محلی) قفل نمی‌کند، چون در آن حالت هیچ‌کس
   نمی‌تواند وارد شود و سایت کاملاً می‌خوابد.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.__HK_GATE__) return;
  W.__HK_GATE__ = true;

  var HERE = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  /* صفحه‌های آزاد: هم با پسوند و هم بدون پسوند (مسیر تمیز /register) */
  var FREE = {
    "register.html": 1, "register": 1, "profile.html": 1, "profile": 1,
    "privacy.html": 1, "privacy": 1, "terms.html": 1, "terms": 1,
    "404.html": 1, "404": 1, "offline.html": 1, "offline": 1,
    "server-status.html": 1, "server-status": 1, "index.html": 0,
    "panel-admin.html": 1, "panel-admin": 1,
    "admin.html": 1, "admin": 1, "admins.html": 1, "admins": 1,
    "owner.html": 1, "owner": 1, "hub.html": 1, "hub": 1,
    "panel.html": 1, "panel": 1, "panel-manager.html": 1, "panel-manager": 1,
    "panel-teacher.html": 1, "panel-teacher": 1, "panel-mobasser.html": 1, "panel-mobasser": 1,
    "panel-exams.html": 1, "panel-exams": 1, "dashboard.html": 1, "dashboard": 1,
    "my-grades.html": 1, "my-grades": 1,
    "ai-studio.html": 1, "ai-studio": 1, "ai.html": 1, "ai": 1
  };
  if (FREE[HERE]) return;
  if (D.body && D.body.hasAttribute("data-no-gate")) return;
  /* اگر بعد از اجرا هم data-no-gate اضافه شد، دروازه برداشته شود. */
  D.addEventListener("DOMContentLoaded", function () {
    if (D.body && D.body.hasAttribute("data-no-gate")) allow();
  });

  var NEXT = location.pathname + location.search + location.hash;
  var enc = encodeURIComponent(NEXT);

  function api(path, opt) {
    return fetch(path, Object.assign({
      credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json" }
    }, opt || {})).then(function (r) { return r.json(); });
  }

  function allow() {
    D.documentElement.classList.remove("gate-wait");
    D.documentElement.classList.add("gate-pass");
    var el = D.getElementById("hk-gate");
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function lock(regOpen) {
    D.documentElement.classList.remove("gate-wait");
    D.documentElement.classList.add("gate-lock");
    if (D.getElementById("hk-gate")) return;

    var css = '' +
      'html.gate-wait body{visibility:hidden}' +
      'html.gate-lock{overflow:hidden}' +
      '#hk-gate{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;' +
      'padding:22px;background:radial-gradient(120% 100% at 50% 0%,#eef0ff 0%,#f7f8fc 45%,#ffffff 100%);' +
      'font-family:Vazirmatn,system-ui,sans-serif;direction:rtl}' +
      '#hk-gate .g-card{width:100%;max-width:520px;background:#fff;border:1px solid #e8eaf6;border-radius:26px;' +
      'padding:30px 26px;box-shadow:0 30px 80px -40px rgba(16,18,42,.45);text-align:center}' +
      '#hk-gate .g-mark{width:58px;height:58px;border-radius:18px;margin:0 auto 14px;display:grid;place-items:center;' +
      'color:#fff;font-weight:800;font-size:22px;background:linear-gradient(135deg,#5b54f5,#8b5cf6);' +
      'box-shadow:0 16px 30px -14px rgba(91,84,245,.8)}' +
      '#hk-gate h2{margin:0 0 8px;font-size:20px;color:#141633}' +
      '#hk-gate p{margin:0 0 18px;color:#5f6584;font-size:13px;line-height:2}' +
      '#hk-gate ul{list-style:none;padding:0;margin:0 0 20px;text-align:right;display:grid;gap:8px}' +
      '#hk-gate li{font-size:12.5px;color:#3d4361;background:#f6f7fd;border:1px solid #eceefb;border-radius:11px;' +
      'padding:9px 12px;display:flex;gap:8px;align-items:center}' +
      '#hk-gate li b{color:#5b54f5}' +
      '#hk-gate .g-cta{display:block;width:100%;padding:14px;border:0;border-radius:13px;font:inherit;font-weight:800;' +
      'font-size:14px;color:#fff;background:linear-gradient(135deg,#5b54f5,#8b5cf6);cursor:pointer;text-decoration:none;' +
      'box-shadow:0 16px 30px -16px rgba(91,84,245,.9)}' +
      '#hk-gate .g-alt{display:block;margin-top:10px;padding:12px;border-radius:12px;border:1px solid #e2e5f5;' +
      'background:#fff;color:#2b3050;font-weight:700;font-size:13px;text-decoration:none}' +
      '#hk-gate .g-fine{margin-top:14px;font-size:11px;color:#8b91ad;line-height:1.9}' +
      '#hk-gate .g-fine a{color:#5b54f5;text-decoration:none}' +
      '@media(max-width:480px){#hk-gate .g-card{padding:24px 18px;border-radius:22px}}';

    var st = D.createElement("style");
    st.id = "hk-gate-css";
    st.textContent = css;
    D.head.appendChild(st);

    var box = D.createElement("div");
    box.id = "hk-gate";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "g-title");
    box.innerHTML =
      '<div class="g-card">' +
      '<div class="g-mark">ره</div>' +
      '<h2 id="g-title">برای ورود به رهنما حساب بساز</h2>' +
      '<p>ثبت‌نام یک دقیقه‌ای است و بعد از آن همهٔ جزوه‌ها، آزمون‌ها و کلاس‌ها برایت باز می‌شود.</p>' +
      '<ul>' +
      '<li><b>◆</b><span>۶۴۵ درس و بیش از ۶٬۰۰۰ نکته برای پایه‌های هفتم، هشتم و نهم</span></li>' +
      '<li><b>◆</b><span>پیشرفت، مرور فاصله‌دار و کارنامه روی حساب خودت ذخیره می‌شود</span></li>' +
      '<li><b>◆</b><span>همه‌چیز بین گوشی و رایانه هم‌زمان همگام است</span></li>' +
      '</ul>' +
      '<a class="g-cta" href="register.html?next=' + enc + '">ساخت حساب رایگان</a>' +
      (regOpen ? '' : '<p style="margin:12px 0 0;color:#b42318">ثبت‌نام تازه فعلاً بسته است؛ اگر حساب داری وارد شو.</p>') +
      '<a class="g-alt" href="register.html?tab=login&next=' + enc + '">حساب دارم — ورود</a>' +
      '<div class="g-fine">با ادامه، <a href="terms.html">قوانین</a> و <a href="privacy.html">حریم خصوصی</a> را می‌پذیری.</div>' +
      '</div>';
    (D.body || D.documentElement).appendChild(box);
    var cta = box.querySelector(".g-cta");
    if (cta) cta.focus({ preventScroll: true });

    W.addEventListener("hk:auth", function (e) {
      if (e && e.detail) allow();
    });
  }

  D.documentElement.classList.add("gate-wait");
  setTimeout(function () {
    if (D.documentElement.classList.contains("gate-wait")) D.documentElement.classList.remove("gate-wait");
  }, 2500);

  Promise.all([
    api("/api/__status").catch(function () { return null; }),
    api("/api/auth/me").catch(function () { return null; }),
    api("/api/site/status").catch(function () { return null; })
  ]).then(function (res) {
    var st = res[0], me = res[1], site = res[2];
    if (st && st.me && !me) me = { user: st.me };
    if (!st || st.server !== "d1" || st.db && st.db.ok === false) { allow(); return; }
    if (me && me.user) {
      /* هم‌ترازی «پایهٔ فعال» با پایهٔ حساب: اگر کاربر قبلاً پایه انتخاب
         نکرده باشد، داده‌های سایت با پایهٔ ثبت‌نامش باز می‌شود. */
      try {
        var g = String((me.user && me.user.grade) || "");
        if (g === "7" || g === "8" || g === "9") {
          localStorage.setItem("hk:grade", g);
          localStorage.setItem("g8:grade", g);
        }
      } catch (e) { }
      allow(); return;
    }
    if (site && site.registrationOpen === false) { lock(false); return; }
    lock(true);
  }).catch(function () { allow(); });
})();
