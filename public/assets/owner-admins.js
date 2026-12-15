/* ==========================================================================
   رهنما — مدیریت ادمین‌ها از داخل پنل مالک  |  assets/owner-admins.js
   --------------------------------------------------------------------------
   تب «۱۰ · ادمین‌ها و تگ‌ها» در owner.html:
     • جست‌وجوی کاربر و انتخاب نقش + تگ ادمین
     • فهرست ادمین‌های فعلی با تغییر سریع نقش/تگ
     • لینک مستقیم به پنل ادمین (که هیچ دادهٔ حساسی نمی‌بیند)
   فقط مالک سایت به این عملیات دسترسی دارد؛ سرور هم همین را بررسی می‌کند.
   ========================================================================== */
(function () {
  "use strict";
  var D = document;
  var ROLES = [["student", "دانش‌آموز"], ["teacher", "دبیر"], ["deputy", "ناظم"], ["mobasser", "مبصر"], ["admin", "مدیر"], ["owner", "مالک همکار"]];
  var TAGS = ["ادمین ارشد (مالک همکار)", "ادمین کل", "ادمین محتوا", "ادمین آزمون", "ادمین گزارش", "ادمین پشتیبانی", "ناظم سایت", "سرگروه کلاسی"];

  function $(s) { return D.querySelector(s); }
  /* همین بخش هم در پنل مالک و هم در پنل مدیریت استفاده می‌شود. */
  function el(a, b) { return D.getElementById(a) || D.getElementById(b); }
  function api(p, o) {
    return fetch(p, Object.assign({
      credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json" }
    }, o || {})).then(function (r) { return r.json(); });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function roleSel(cur) {
    return ROLES.map(function (r) {
      return '<option value="' + r[0] + '"' + (r[0] === cur ? " selected" : "") + ">" + r[1] + "</option>";
    }).join("");
  }
  function tagSel(cur) {
    var o = '<option value="">بدون تگ</option>';
    TAGS.concat(cur ? [cur] : []).filter(function (v, i, a) { return a.indexOf(v) === i; })
      .forEach(function (t) {
        o += '<option value="' + esc(t) + '"' + (t === cur ? " selected" : "") + ">" + esc(t) + "</option>";
      });
    return o;
  }
  function apply(id, btn) {
    var r = D.getElementById("ar-" + id), t = D.getElementById("at-" + id);
    if (btn) { btn.disabled = true; btn.textContent = "…"; }
    var selectedRole = r ? r.value : undefined;
    api("/api/console/admins", {
      method: "POST",
      body: JSON.stringify({ id: id, role: selectedRole, tag: t ? t.value : undefined })
    }).then(function (j) {
      if (j && j.error) {
        alert(j.error);
        if (btn) { btn.disabled = false; btn.textContent = "ثبت"; }
        return;
      }
      if (selectedRole === "owner" && j && j.user && j.user.email) {
        api("/api/admin/co-owners", {
          method: "POST",
          body: JSON.stringify({ email: j.user.email })
        }).catch(function () {});
      }
      if (btn) { btn.textContent = "✓ ثبت شد"; }
      load();
    }).catch(function () {
      if (btn) { btn.disabled = false; btn.textContent = "ثبت"; }
    });
  }
  function load() {
    var tb = el("owAdmList", "admPickList");
    if (!tb) return;
    api("/api/console/admins").then(function (j) {
      var st = (j && j.staff) || [];
      if (!st.length) {
        tb.innerHTML = '<tr><td colspan="4" class="ow-note">هنوز ادمینی تعیین نشده است. از جست‌وجوی بالا شروع کن.</td></tr>';
        return;
      }
      tb.innerHTML = st.map(function (u) {
        return "<tr><td>" + esc(u.name) +
          "<br><span style='font-size:11px;color:var(--muted)'>" + esc(u.email) + "</span></td>" +
          "<td><select class='os-select' id='ar-" + esc(u.id) + "'>" + roleSel(u.role) + "</select></td>" +
          "<td><select class='os-select' id='at-" + esc(u.id) + "'>" + tagSel(u.tag || "") + "</select></td>" +
          "<td><button class='ow-btn' data-save='" + esc(u.id) + "'>ثبت</button></td></tr>";
      }).join("");
      tb.querySelectorAll("[data-save]").forEach(function (b) {
        b.onclick = function () { apply(b.getAttribute("data-save"), b); };
      });
    }).catch(function () {
      tb.innerHTML = '<tr><td colspan="4" class="ow-note">فقط مالک سایت به این بخش دسترسی دارد.</td></tr>';
    });
  }
  function find() {
    var q = (el("owAdmQ", "admPickQ").value || "").trim();
    api("/api/console/users?q=" + encodeURIComponent(q)).then(function (j) {
      var host = el("owAdmResults", "admPickResults");
      var list = ((j && j.users) || []).filter(function (u) { return u.role !== "owner"; }).slice(0, 6);
      if (!list.length) { host.innerHTML = '<div class="ow-note">کاربری با این مشخصات پیدا نشد.</div>'; return; }
      host.innerHTML = list.map(function (u) {
        return "<div class='os-row' style='justify-content:space-between;border:1px solid var(--border);border-radius:12px;padding:8px 10px;margin-bottom:8px'>" +
          "<div style='font-size:12.5px'><b>" + esc(u.name) + "</b><br><span style='color:var(--muted);font-size:11px'>" + esc(u.email) + "</span></div>" +
          "<div class='os-row' style='gap:6px'>" +
          "<select class='os-select' id='ar-" + esc(u.id) + "'>" + roleSel(u.role === "student" ? "admin" : u.role) + "</select>" +
          "<select class='os-select' id='at-" + esc(u.id) + "'>" + tagSel(u.adminTag || "") + "</select>" +
          "<button class='ow-btn primary' data-save='" + esc(u.id) + "'>ادمین کن</button></div></div>";
      }).join("");
      host.querySelectorAll("[data-save]").forEach(function (b) {
        b.onclick = function () { apply(b.getAttribute("data-save"), b); };
      });
    });
  }

  var btn = el("owAdmFind", "admPickFind");
  if (btn) btn.onclick = find;
  var q = el("owAdmQ", "admPickQ");
  if (q) q.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); find(); } });
  D.addEventListener("click", function (e) {
    if (e.target.closest('[data-tab="admins"]') || e.target.closest('[data-nav="admins"]')) setTimeout(load, 40);
  });
  load();
})();
