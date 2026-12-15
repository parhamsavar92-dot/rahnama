/* ==========================================================================
   رهنما — پنل مالک، تب‌های ۱۲ و ۱۳  |  assets/owner-class.js  (نسخهٔ ۹)
   --------------------------------------------------------------------------
   ۱۲ · کلاس مجازی و کدها : کد عمومی همکاران، کد دبیران، کد ناظمان، مدت جلسه،
        بازبودن وایت‌برد برای دانش‌آموزان + تولید کد تصادفی + راهنما
   ۱۳ · اعلان و پیام سراسری : اعلامیهٔ بالای سایت، پیام صندوق پیام،
        گزینه‌های سریع سایت (ثبت‌نام، تعمیر، دستیار هوشمند)
   همه‌چیز از همان مسیرهای امن /api/admin/* ذخیره می‌شود.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  var loaded = false;

  function $(s) { return D.querySelector(s); }
  function val(id) { var e = $(id); return e ? e.value.trim() : ""; }
  function chk(id) { var e = $(id); return !!(e && e.checked); }
  function msg(id, text, ok) {
    var e = $(id); if (!e) return;
    e.textContent = text || "";
    e.style.color = ok === false ? "#b91c1c" : (ok === true ? "#047857" : "");
  }
  function api(path, body) {
    var o = { method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } };
    if (body) { o.headers["content-type"] = "application/json"; o.body = JSON.stringify(body); }
    return fetch("/api/" + path, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || (j && j.error)) throw new Error((j && j.error) || ("خطای سرور (" + r.status + ")"));
        return j || {};
      });
    });
  }
  function randCode(prefix) {
    var abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = "";
    for (var i = 0; i < 6; i++) s += abc.charAt(Math.floor(Math.random() * abc.length));
    return prefix + "-" + s;
  }

  /* ─────────────── بارگذاری تنظیمات ─────────────── */
  function load() {
    msg("#owClsMsg", "در حال بارگذاری…");
    api("admin/settings").then(function (j) {
      var s = j.settings || {};
      var set = function (id, v) { var e = $(id); if (e && v != null) e.value = v; };
      set("#owClsStaff", s.staffCode || "");
      set("#owClsTeach", s.teachCode || "");
      set("#owClsDeputy", s.deputyCode || "");
      set("#owClsMinutes", s.clsMinutes != null ? s.clsMinutes : 60);
      var wb = $("#owClsWbOpen"); if (wb) wb.checked = !!s.clsWbOpen;
      var st = $("#owClsState");
      if (st) {
        var parts = [];
        parts.push("کد دبیر: " + (s.teachCode ? "فعال" : "تعیین نشده (فقط کد عمومی کار می‌کند)"));
        parts.push("کد ناظم: " + (s.deputyCode ? "فعال" : "تعیین نشده"));
        parts.push("کد عمومی همکاران: " + (s.staffCode ? "سفارشی" : "پیش‌فرض RAHNAMA-HAMKARAN"));
        parts.push("مدت جلسه: " + (s.clsMinutes != null ? s.clsMinutes : 60) + " دقیقه");
        st.textContent = parts.join(" · ");
      }
      /* گزینه‌های سریع */
      var reg = $("#owOptReg"); if (reg) reg.checked = s.registrationOpen !== false;
      var mt = $("#owOptMaint"); if (mt) mt.checked = !!s.maintenance;
      var ai = $("#owOptAi"); if (ai) ai.checked = s.aiEnabled !== false;
      msg("#owClsMsg", "");
      loaded = true;
    }).catch(function (e) { msg("#owClsMsg", e.message, false); });
  }

  function saveClass() {
    msg("#owClsMsg", "در حال ذخیره…");
    api("admin/settings", {
      staffCode: val("#owClsStaff"), teachCode: val("#owClsTeach"), deputyCode: val("#owClsDeputy"),
      clsMinutes: +val("#owClsMinutes") || 60, clsWbOpen: chk("#owClsWbOpen")
    }).then(function (j) {
      var s = (j && j.settings) || {};
      msg("#owClsMsg", "ذخیره شد ✓ — همین حالا روی کل سایت اعمال است. کد دبیر: " + (s.teachCode || "—") + " · کد ناظم: " + (s.deputyCode || "—"), true);
      var st = $("#owClsState");
      if (st) st.textContent = "کد عمومی: " + (s.staffCode || "RAHNAMA-HAMKARAN") + " · کد دبیر: " + (s.teachCode || "—") + " · کد ناظم: " + (s.deputyCode || "—");
    }).catch(function (e) { msg("#owClsMsg", e.message, false); });
  }

  /* ─────────────── اعلان و پیام ─────────────── */
  function loadNotify() {
    api("admin/settings").then(function (j) {
      var s = j.settings || {}, a = s.announcement || {};
      var t = $("#owAnnText"); if (t) t.value = a.text || "";
      var lv = $("#owAnnLevel"); if (lv) lv.value = a.level || "info";
      var ac = $("#owAnnActive"); if (ac) ac.checked = !!a.active;
    }).catch(function () { });
  }
  function saveAnnounce(active) {
    msg("#owAnnMsg", "در حال ذخیره…");
    api("admin/announce", { active: active, text: val("#owAnnText"), level: val("#owAnnLevel") || "info", audience: "all" })
      .then(function () { msg("#owAnnMsg", active ? "اعلامیه منتشر شد ✓" : "اعلامیه خاموش شد ✓", true); })
      .catch(function (e) { msg("#owAnnMsg", e.message, false); });
  }
  function sendBroadcast() {
    var title = val("#owBcTitle") || "پیام مدیر", text = val("#owBcText");
    if (!text) { msg("#owBcMsg", "متن پیام را بنویس.", false); return; }
    msg("#owBcMsg", "در حال ارسال…");
    api("admin/broadcast", { title: title, text: text, audience: val("#owBcAud") || "all" })
      .then(function () { msg("#owBcMsg", "پیام به صندوق کاربران ارسال شد ✓", true); var t = $("#owBcText"); if (t) t.value = ""; })
      .catch(function (e) { msg("#owBcMsg", e.message, false); });
  }
  function saveOpts() {
    msg("#owOptMsg", "در حال ذخیره…");
    api("admin/settings", { registrationOpen: chk("#owOptReg"), maintenance: chk("#owOptMaint"), aiEnabled: chk("#owOptAi") })
      .then(function () { msg("#owOptMsg", "ذخیره شد ✓", true); })
      .catch(function (e) { msg("#owOptMsg", e.message, false); });
  }

  /* ─────────────── اتصال ─────────────── */
  function boot() {
    var bind = function (id, fn) { var e = $(id); if (e) e.addEventListener("click", fn); };
    bind("#owClsSave", saveClass);
    bind("#owClsGenStaff", function () { var e = $("#owClsStaff"); if (e) e.value = "HAMKAR-" + randCode("").slice(1); });
    bind("#owClsGenTeach", function () { var e = $("#owClsTeach"); if (e) e.value = randCode("DABIR"); });
    bind("#owClsGenDeputy", function () { var e = $("#owClsDeputy"); if (e) e.value = randCode("NAZEM"); });
    bind("#owAnnSave", function () { saveAnnounce(true); });
    bind("#owAnnClear", function () { saveAnnounce(false); });
    bind("#owBcSend", sendBroadcast);
    bind("#owOptSave", saveOpts);

    D.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest(".ow-tab[data-tab]") : null;
      if (!b) return;
      var t = b.getAttribute("data-tab");
      if (t === "classops" && !loaded) load();
      if (t === "notify") loadNotify();
    });

    /* باز شدن مستقیم با ?tab=classops یا ?tab=notify */
    var pre = new URLSearchParams(W.location.search).get("tab");
    if (pre === "classops") { load(); }
    if (pre === "notify") { loadNotify(); }
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
