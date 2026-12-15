/* ==========================================================================
   رهنما — تب «۱۱ · مالکان همکار» در پنل مالک  |  assets/owner-coowners.js
   --------------------------------------------------------------------------
   • فهرست مالک ارشد + مالکان همکار با زمان عضویت و وضعیت
   • افزودن مالک همکار با ایمیل (و نام نمایشی اختیاری)
   • عزل مالک همکار (مالک ارشد قابل حذف نیست)
   سرور همین اجازه‌ها را دوباره بررسی می‌کند؛ این فایل فقط رابط کاربری است.
   ========================================================================== */
(function () {
  "use strict";
  var D = document;

  function $(s) { return D.querySelector(s); }
  function api(p, o) {
    return fetch(p, Object.assign({
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" }
    }, o || {})).then(function (r) {
      return r.json().catch(function () { return { error: "پاسخ سرور خوانا نبود." }; });
    });
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fa(n) { return String(n == null ? "" : n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function fdate(ts) {
    if (!ts) return "—";
    try {
      return new Date(ts).toLocaleDateString("fa-IR", { year: "numeric", month: "2-digit", day: "2-digit" });
    } catch (e) { return "—"; }
  }
  function msg(text, kind) {
    var box = $("#owCoMsg");
    if (!box) return;
    box.textContent = text || "";
    box.className = "ow-msg" + (kind ? " " + kind : "");
  }

  var STATE = { rootEmail: "", coOwners: [], owners: [] };

  function rowHtml(o) {
    var isRoot = !!o.root;
    var initial = String(o.name || o.email || "؟").trim().charAt(0) || "؟";
    return '<div class="ow-opt" style="align-items:flex-start;' +
      (isRoot ? "border-inline-start:4px solid #6d5efc" : "border-inline-start:4px solid #f59e0b") + '">' +
      '<div class="t" style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;width:100%">' +
        '<span style="flex:0 0 38px;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;color:#fff;font-weight:900;' +
          'background:linear-gradient(140deg,' + (isRoot ? "#6d5efc,#4f46e5" : "#f59e0b,#ea580c") + ')">' + esc(initial) + '</span>' +
        '<span style="flex:1 1 200px;min-width:0">' +
          '<b style="display:block;font-size:13px">' + esc(o.name || "بدون نام") +
            (isRoot ? ' <span style="background:#6d5efc;color:#fff;border-radius:99px;padding:1px 7px;font-size:10px">مالک ارشد</span>'
                    : ' <span style="background:#f59e0b;color:#fff;border-radius:99px;padding:1px 7px;font-size:10px">مالک همکار</span>') +
            (o.verified ? ' <span style="color:#1d9bf0;font-size:11px">✔ تأییدشده</span>' : '') +
          '</b>' +
          '<span style="display:block;direction:ltr;text-align:right;font-size:11px;color:var(--muted);word-break:break-all">' + esc(o.email || "—") + '</span>' +
          '<span style="display:block;font-size:11px;color:var(--muted);margin-top:2px">عضویت: ' + fdate(o.createdAt) +
            (o.lastAt ? ' · آخرین ورود: ' + fdate(o.lastAt) : '') + '</span>' +
        '</span>' +
        '<span style="flex:0 0 auto">' +
          (isRoot
            ? '<span class="ow-badge">غیرقابل حذف</span>'
            : '<button class="ow-btn" style="color:#dc2626" data-co-remove="' + esc(o.email || "") + '">عزل مالک</button>') +
        '</span>' +
      '</div></div>';
  }

  function paint() {
    var host = $("#owCoList");
    if (!host) return;
    var owners = (STATE.owners || []).slice();
    if (!owners.length) {
      /* اگر سرور فهرست کاربران مالک را نداده، حداقل ایمیل‌ها را نمایش بده */
      var root = STATE.rootEmail;
      owners = [{ name: root ? "مالک ارشد" : "", email: root, root: true, createdAt: 0 }].concat(
        (STATE.coOwners || []).map(function (em) { return { name: "", email: em, root: false, createdAt: 0 }; })
      );
    }
    owners.sort(function (a, b) { return (b.root ? 1 : 0) - (a.root ? 1 : 0); });
    host.innerHTML = owners.map(rowHtml).join("");

    Array.prototype.slice.call(host.querySelectorAll("[data-co-remove]")).forEach(function (b) {
      b.addEventListener("click", function () { remove(b.getAttribute("data-co-remove"), b); });
    });
  }

  function load() {
    var host = $("#owCoList");
    if (host) host.innerHTML = '<div class="ow-note">در حال بارگذاری…</div>';
    return api("/api/admin/co-owners").then(function (j) {
      if (j && j.error) {
        msg(j.error, "err");
        if (host) host.innerHTML = '<div class="ow-note">فقط مالک سایت به این بخش دسترسی دارد.</div>';
        return;
      }
      STATE.rootEmail = (j && j.rootOwnerEmail) || "";
      STATE.coOwners = (j && j.coOwners) || [];
      STATE.owners = (j && j.owners) || [];
      paint();
    }).catch(function () {
      msg("فهرست مالکان خوانده نشد. اتصال را بررسی کن.", "err");
      if (host) host.innerHTML = '<div class="ow-note">خواندن فهرست مالکان ناموفق بود.</div>';
    });
  }

  function add() {
    var em = ($("#owCoEmail") && $("#owCoEmail").value || "").trim().toLowerCase();
    var nm = ($("#owCoName") && $("#owCoName").value || "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(em)) { msg("ایمیل معتبر نیست.", "err"); return; }
    var btn = $("#owCoAdd");
    if (btn) { btn.disabled = true; btn.textContent = "…"; }
    api("/api/admin/co-owners", { method: "POST", body: JSON.stringify({ email: em, name: nm }) })
      .then(function (j) {
        if (j && j.error) { msg(j.error, "err"); return; }
        msg("مالک همکار «" + em + "» اضافه شد.", "ok");
        if ($("#owCoEmail")) $("#owCoEmail").value = "";
        if ($("#owCoName")) $("#owCoName").value = "";
        load();
      })
      .catch(function () { msg("افزودن مالک همکار ناموفق بود.", "err"); })
      .then(function () { if (btn) { btn.disabled = false; btn.textContent = "♛ افزودن مالک همکار"; } });
  }

  function remove(email, btn) {
    if (!email) return;
    if (!D.defaultView.confirm("دسترسی مالکیت «" + email + "» لغو شود؟ حساب کاربر حذف نمی‌شود و فقط نقشش به مدیر تغییر می‌کند.")) return;
    if (btn) { btn.disabled = true; btn.textContent = "…"; }
    api("/api/admin/co-owners", { method: "DELETE", body: JSON.stringify({ email: email }) })
      .then(function (j) {
        if (j && j.error) { msg(j.error, "err"); if (btn) { btn.disabled = false; btn.textContent = "عزل مالک"; } return; }
        msg("مالکیت «" + email + "» لغو شد.", "ok");
        load();
      })
      .catch(function () {
        msg("عزل مالک ناموفق بود.", "err");
        if (btn) { btn.disabled = false; btn.textContent = "عزل مالک"; }
      });
  }

  function boot() {
    var addBtn = $("#owCoAdd");
    if (addBtn) addBtn.addEventListener("click", add);
    var rel = $("#owCoReload");
    if (rel) rel.addEventListener("click", function () { load(); });
    /* بارگذاری هنگام ورود به تب یا باز شدن با هش */
    D.addEventListener("click", function (e) {
      if (e.target.closest('[data-tab="coowners"]')) setTimeout(load, 60);
    });
    if ((location.hash || "").replace("#", "") === "coowners") setTimeout(load, 120);
    if ($("#owCoList")) load();
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();
