/* ==========================================================================
   رهنما — پوستهٔ سیستم نسخهٔ ۷  |  assets/os.js
   --------------------------------------------------------------------------
   یک لایهٔ مشترک که به همهٔ صفحه‌ها اضافه می‌شود و چهار درد همیشگی را
   برطرف می‌کند:
     ۱) «واقعاً زنده‌ام یا محلی؟» — نشان وضعیت با سه حالت روشن و دلیل دقیق.
     ۲) «اعلان‌ها را کجا ببینم؟» — مرکز اعلان با شمارندهٔ خوانده‌نشده.
     ۳) «چشمم اذیت می‌شود / فونت کوچک است» — تنظیمات خوانایی که ذخیره
        می‌شود و روی همهٔ دستگاه‌ها می‌آید.
     ۴) «نسخهٔ قدیمی در کش مانده» — پیشنهاد به‌روزرسانی و پاک‌سازی کش.
   همه‌چیز تدافعی است: اگر سروری نبود، هیچ صفحه‌ای نمی‌شکند.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.HKOS && W.HKOS.__v) return;

  /* ------------------------------------------------------------ ابزار */
  function el(tag, cls, html) {
    var n = D.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fa(n) { return String(n == null ? "" : n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function root() {
    var p = location.pathname.replace(/\/[^\/]*$/, "/");
    var depth = (p.match(/\//g) || []).length - 1;
    var pre = "";
    for (var i = 0; i < Math.max(0, depth); i++) pre += "../";
    return pre;
  }
  var R = root();
  var API = "";
  try {
    var c = W.RAHNAMA_CONFIG || {};
    API = String(c.apiBase || "").replace(/\/+$/, "");
  } catch (e) { API = ""; }
  function apiUrl(p) { return API + p; }
  function api(path, opt) {
    var o = Object.assign({
      credentials: API ? "include" : "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" }
    }, opt || {});
    return fetch(apiUrl(path), o).then(function (r) {
      return r.json().catch(function () { return null; });
    }).catch(function () { return null; });
  }
  function ls(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }

  /* ------------------------------------------------------------ وضعیت */
  var S = {
    status: "unknown", at: 0, detail: "", me: null, flags: {},
    notes: { items: [], unread: 0 }, version: "", latest: "", prefs: ls("os:prefs", null) || {}
  };

  /* ------------------------------------------------------------ توست */
  function toastBox() {
    var b = D.getElementById("os-toasts");
    if (!b) { b = el("div"); b.id = "os-toasts"; (D.body || D.documentElement).appendChild(b); }
    return b;
  }
  function toast(msg, kind, ms) {
    try {
      var t = el("div", "os-toast " + (kind || ""), esc(msg));
      toastBox().appendChild(t);
      setTimeout(function () { try { t.remove(); } catch (e) { } }, ms || 3800);
    } catch (e) { }
  }

  /* ------------------------------------------------------------ تنظیمات خوانایی */
  var PREF_DEF = { fontScale: 100, lineHeight: 1.8, contrast: "normal", motion: "on", theme: "auto" };
  function prefs() {
    var p = {};
    for (var k in PREF_DEF) p[k] = (S.prefs && S.prefs[k] != null) ? S.prefs[k] : PREF_DEF[k];
    return p;
  }
  function applyPrefs(p, save) {
    p = p || prefs();
    try {
      D.documentElement.style.setProperty("--os-font-scale", (p.fontScale || 100) + "%");
      D.documentElement.setAttribute("data-os-contrast", p.contrast === "high" ? "high" : "normal");
      D.documentElement.setAttribute("data-os-motion", p.motion === "off" ? "off" : "on");
      if (p.lineHeight) D.documentElement.style.setProperty("--os-line-height", String(p.lineHeight));
      var st = D.getElementById("os-pref-style");
      if (!st) { st = el("style"); st.id = "os-pref-style"; D.head.appendChild(st); }
      st.textContent = "article, article *{line-height:" + (p.lineHeight || 1.8) + "}";
      if (p.theme === "dark") D.documentElement.setAttribute("data-theme", "dark");
      else if (p.theme === "light") D.documentElement.setAttribute("data-theme", "light");
    } catch (e) { }
    S.prefs = p;
    if (save !== false) lsSet("os:prefs", p);
  }

  /* ------------------------------------------------------------ بررسی اتصال */
  function probe() {
    var t0 = Date.now();
    return fetch(apiUrl("/api/__status"), { credentials: API ? "include" : "same-origin", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var ms = Date.now() - t0;
        if (j && j.server === "d1") {
          S.status = "live";
          S.latest = String(j.version || "");
          S.detail = "متصل به سرور مرکزی · " + fa(ms) + " میلی‌ثانیه" +
            (j.db && j.db.ok === false ? " · هشدار: دیتابیس پاسخ نداد" : "") +
            (j.db && j.db.users != null ? " · " + fa(j.db.users) + " کاربر" : "");
          if (j.db && j.db.ok === false) S.status = "local";
        } else if (j) {
          S.status = "local";
          S.detail = "سرور پاسخ داد ولی دیتابیس مشترک در دسترس نیست؛ داده‌ها موقتاً روی همین مرورگر می‌مانند.";
        } else {
          S.status = "down";
          S.detail = "سرور پاسخ نداد؛ سایت در حالت محلی کار می‌کند.";
        }
        S.at = Date.now();
        return S.status;
      })
      .catch(function () {
        S.status = "down";
        S.detail = "اتصال به سرور برقرار نشد؛ سایت در حالت محلی کار می‌کند.";
        S.at = Date.now();
        return "down";
      })
      .then(function (st) { paintStatus(); updateVersionHint(); return st; });
  }

  function paintStatus() {
    var list = D.querySelectorAll("[data-os-status]");
    if (!list.length) return;
    var txt = S.status === "live" ? "زنده" : (S.status === "local" ? "محلی" : "بی‌اتصال");
    Array.prototype.forEach.call(list, function (n) {
      n.setAttribute("data-s", S.status);
      n.title = S.detail || "";
      n.innerHTML = '<i class="dot"></i><span>' + txt + "</span>";
    });
  }

  function updateVersionHint() {
    if (!S.latest) return;
    var seen = ls("os:seen-version", "");
    if (!seen) { lsSet("os:seen-version", S.latest); S.version = S.latest; return; }
    if (seen !== S.latest) {
      S.version = seen;
      toast("نسخهٔ تازهٔ سایت (" + fa(S.latest) + ") آماده است. برای دیدن تغییرها یک‌بار بارگذاری کن.", "ok", 9000);
    }
  }

  /* ------------------------------------------------------------ اعلان‌ها */
  function loadNotes() {
    return api("/api/notify", { method: "GET" }).then(function (j) {
      if (j && j.items) { S.notes = { items: j.items, unread: +j.unread || 0 }; paintBell(); }
    });
  }
  function paintBell() {
    var badges = D.querySelectorAll("[data-os-bell-badge]");
    Array.prototype.forEach.call(badges, function (b) {
      if (S.notes.unread > 0) { b.textContent = S.notes.unread > 9 ? "۹+" : fa(S.notes.unread); b.hidden = false; }
      else b.hidden = true;
    });
    var list = D.getElementById("os-note-list");
    if (list && list.getAttribute("data-open") === "1") renderNotes(list);
  }
  function renderNotes(host) {
    if (!S.notes.items.length) {
      host.innerHTML = '<div class="os-empty"><b>اعلانی نیست</b>هر وقت خبری باشد، همین‌جا می‌بینی.</div>';
      return;
    }
    host.innerHTML = S.notes.items.map(function (n) {
      var ic = n.level === "ok" ? "✓" : n.level === "warn" ? "!" : n.level === "danger" ? "×" : "i";
      var d = new Date(n.t || Date.now());
      var when = fa(d.toLocaleDateString("fa-IR")) + " · " + fa(("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2));
      return '<div class="os-note lvl-' + esc(n.level) + (n.read ? "" : " unread") + '">' +
        '<span class="os-note-ic">' + ic + "</span><div><b>" + esc(n.title) + "</b>" +
        (n.body ? "<p>" + esc(n.body) + "</p>" : "") +
        "<time>" + when + (n.byName ? " · " + esc(n.byName) : "") + "</time></div></div>";
    }).join("");
  }
  function markAllRead() {
    var ids = S.notes.items.filter(function (n) { return !n.read; }).map(function (n) { return n.id; });
    if (!ids.length) return Promise.resolve();
    return api("/api/notify/read", { method: "POST", body: JSON.stringify({ ids: ids }) }).then(function () {
      S.notes.items.forEach(function (n) { n.read = true; });
      S.notes.unread = 0;
      paintBell();
      var l = D.getElementById("os-note-list"); if (l) renderNotes(l);
    });
  }

  /* ------------------------------------------------------------ شیت‌ها */
  function sheet(id, title, html) {
    var s = D.getElementById(id);
    if (!s) {
      s = el("div", "os-sheet");
      s.id = id;
      s.innerHTML = '<div class="os-sheet-in" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
        '<div class="os-sheet-head"><h2>' + esc(title) + '</h2><button class="os-x" type="button" aria-label="بستن">×</button></div>' +
        '<div class="os-sheet-body"></div></div>';
      (D.body || D.documentElement).appendChild(s);
      s.addEventListener("click", function (e) { if (e.target === s) closeSheet(id); });
      s.querySelector(".os-x").addEventListener("click", function () { closeSheet(id); });
    }
    if (html != null) s.querySelector(".os-sheet-body").innerHTML = html;
    return s;
  }
  function openSheet(id) {
    var s = D.getElementById(id);
    if (!s) return;
    s.classList.add("open");
    D.documentElement.style.overflow = "hidden";
    var f = s.querySelector("button,a,input,select,textarea");
    if (f) try { f.focus({ preventScroll: true }); } catch (e) { }
  }
  function closeSheet(id) {
    var s = D.getElementById(id);
    if (s) s.classList.remove("open");
    D.documentElement.style.overflow = "";
  }
  D.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      ["os-notes", "os-prefs", "os-help"].forEach(function (id) {
        var s = D.getElementById(id);
        if (s && s.classList.contains("open")) closeSheet(id);
      });
    }
  });

  /* ------------------------------------------------------------ پنل اعلان */
  function openNotes() {
    var s = sheet("os-notes", "مرکز اعلان",
      '<div class="os-row" style="justify-content:space-between;margin-bottom:10px">' +
      '<span class="os-chip info" id="os-note-count">—</span>' +
      '<span class="os-row"><button class="os-btn os-btn-sm" id="os-note-read">خواندن همه</button>' +
      '<button class="os-btn os-btn-sm os-btn-ghost" id="os-note-refresh">تازه‌سازی</button></span></div>' +
      '<div id="os-note-list" data-open="1"></div>');
    var list = s.querySelector("#os-note-list");
    renderNotes(list);
    var cnt = s.querySelector("#os-note-count");
    if (cnt) cnt.textContent = S.notes.unread ? fa(S.notes.unread) + " خوانده‌نشده" : "همه خوانده شده";
    s.querySelector("#os-note-read").onclick = function () { markAllRead().then(function () { toast("همه خوانده شد", "ok"); openNotes(); }); };
    s.querySelector("#os-note-refresh").onclick = function () { loadNotes().then(function () { openNotes(); }); };
    openSheet("os-notes");
    if (!S.notes.items.length) loadNotes().then(function () { openNotes(); });
  }

  /* ------------------------------------------------------------ تنظیمات خوانایی */
  function openPrefs() {
    var p = prefs();
    var html =
      '<div class="os-field"><label class="os-label" for="os-fs">اندازهٔ متن: <b id="os-fs-v">' + fa(p.fontScale) + '%</b></label>' +
      '<input class="os-input" id="os-fs" type="range" min="85" max="140" step="5" value="' + p.fontScale + '"></div>' +
      '<div class="os-field"><label class="os-label" for="os-lh">فاصلهٔ خطوط: <b id="os-lh-v">' + fa(p.lineHeight) + '</b></label>' +
      '<input class="os-input" id="os-lh" type="range" min="1.4" max="2.6" step="0.1" value="' + p.lineHeight + '"></div>' +
      '<div class="os-field"><label class="os-label">کنتراست</label>' +
      '<select class="os-select" id="os-ct"><option value="normal"' + (p.contrast !== "high" ? " selected" : "") + '>معمولی</option>' +
      '<option value="high"' + (p.contrast === "high" ? " selected" : "") + '>بالا (متن پررنگ‌تر)</option></select></div>' +
      '<div class="os-field"><label class="os-label">انیمیشن</label>' +
      '<select class="os-select" id="os-mt"><option value="on"' + (p.motion !== "off" ? " selected" : "") + '>روشن</option>' +
      '<option value="off"' + (p.motion === "off" ? " selected" : "") + '>خاموش (آرام‌تر)</option></select></div>' +
      '<div class="os-field"><label class="os-label">پوسته</label>' +
      '<select class="os-select" id="os-th">' +
      '<option value="auto"' + (p.theme === "auto" ? " selected" : "") + '>خودکار سایت</option>' +
      '<option value="light"' + (p.theme === "light" ? " selected" : "") + '>روشن</option>' +
      '<option value="dark"' + (p.theme === "dark" ? " selected" : "") + '>تیره</option></select></div>' +
      '<div class="os-row" style="justify-content:flex-end;margin-top:6px">' +
      '<button class="os-btn os-btn-ghost" id="os-pr-reset">بازگشت به پیش‌فرض</button>' +
      '<button class="os-btn os-btn-primary" id="os-pr-save">ذخیره روی حساب</button></div>' +
      '<p style="font-size:11.5px;color:var(--os-mute);margin-top:10px">این تنظیم‌ها روی همین دستگاه فوراً ذخیره می‌شوند؛ با «ذخیره روی حساب» روی همهٔ دستگاه‌هایت هم می‌آیند.</p>';
    var s = sheet("os-prefs", "خوانایی و نمایش", html);
    var fs = s.querySelector("#os-fs"), lh = s.querySelector("#os-lh");
    fs.oninput = function () {
      s.querySelector("#os-fs-v").textContent = fa(fs.value) + "%";
      applyPrefs(Object.assign(prefs(), { fontScale: +fs.value }));
    };
    lh.oninput = function () {
      s.querySelector("#os-lh-v").textContent = fa(lh.value);
      applyPrefs(Object.assign(prefs(), { lineHeight: +lh.value }));
    };
    s.querySelector("#os-ct").onchange = function (e) { applyPrefs(Object.assign(prefs(), { contrast: e.target.value })); };
    s.querySelector("#os-mt").onchange = function (e) { applyPrefs(Object.assign(prefs(), { motion: e.target.value })); };
    s.querySelector("#os-th").onchange = function (e) { applyPrefs(Object.assign(prefs(), { theme: e.target.value })); };
    s.querySelector("#os-pr-reset").onclick = function () { applyPrefs(Object.assign({}, PREF_DEF)); openPrefs(); toast("به حالت پیش‌فرض برگشت", "ok"); };
    s.querySelector("#os-pr-save").onclick = function () {
      var p2 = prefs();
      applyPrefs(p2);
      api("/api/os/prefs", { method: "POST", body: JSON.stringify(p2) }).then(function (j) {
        toast(j && j.ok ? "تنظیم‌ها روی حساب ذخیره شد" : "ذخیره شد؛ برای همگام‌سازی وارد حساب شو", j && j.ok ? "ok" : "warn");
      });
    };
    openSheet("os-prefs");
  }

  /* ------------------------------------------------------------ داک */
  var NAV = [
    { href: "index.html", label: "خانه", icon: '<path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>' },
    { href: "hub.html", label: "مرکز فرمان", icon: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 8h6V4h-6z"/>' },
    { href: "srs.html", label: "مرور فاصله‌دار", icon: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>' },
    { href: "insight.html", label: "تحلیل یادگیری", icon: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="m7 15 4-5 3 3 5-7"/>' },
    { href: "focus.html", label: "اتاق تمرکز", icon: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' },
    { href: "console.html", label: "کنسول مدیریت", icon: '<path d="M4 6h16v12H4z"/><path d="m8 10 2 2-2 2"/><path d="M13 14h3"/>' }
  ];
  /* ── ادغام در داک رسمی ────────────────────────────────────────────────
     سایت یک داک رسمی دارد (ریل کناری در دسکتاپ، نوار پایین در موبایل) که
     خودش ساخته می‌شود. پیش‌تر لایهٔ ۷ یک داک دوم می‌ساخت و صفحه دو ناوبری
     داشت. حالا فقط دو دکمهٔ «اعلان» و «خوانایی» به همان داک اضافه می‌شود؛
     اگر صفحه‌ای داک رسمی نداشت، داک کوچک خودمان ساخته می‌شود. */
  var BELL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg>';
  var AA_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h10M4 17h13"/></svg>';

  function makeBtn(kind) {
    var b = el("button");
    b.type = "button";
    b.className = "dk-fab os-dk-" + kind;
    b.setAttribute("aria-label", kind === "bell" ? "اعلان‌ها" : "خوانایی و نمایش");
    b.title = kind === "bell" ? "اعلان‌ها" : "خوانایی و نمایش";
    b.style.position = "relative";
    b.innerHTML = '<span class="os-fab-ic" style="display:grid;place-items:center;width:20px;height:20px">' +
      (kind === "bell" ? BELL_SVG : AA_SVG) + "</span>" +
      (kind === "bell" ? '<span class="os-badge" data-os-bell-badge hidden style="position:absolute;top:-2px;inset-inline-end:-2px;min-width:16px;height:16px;padding:0 4px;border-radius:99px;background:var(--err,#dc2626);color:#fff;font-size:9.5px;font-weight:800;display:grid;place-items:center;line-height:1">0</span>' : "");
    b.onclick = kind === "bell" ? openNotes : openPrefs;
    return b;
  }

  /* ── زنگ اعلان کنار پروفایل در سربرگ ──────────────────────────────────
     همان مرکز اعلان را باز می‌کند؛ شمارندهٔ خوانده‌نشده با data-os-bell-badge
     به‌طور خودکار توسط paintBell تازه می‌شود. */
  /* ── حذف منوی «کتاب‌های هشتم» از نوار بالا ─────────────────────────── */
  function removeMegaMenu() {
    var all = D.querySelectorAll(".header-nav .mega-wrap, header .mega-wrap");
    for (var i = 0; i < all.length; i++) { try { all[i].remove(); } catch (e) { } }
  }

  function ensureHeaderBell() {
    var nav = D.querySelector(".header-nav") || D.querySelector(".header-inner");
    if (!nav) return;
    var acc0 = nav.querySelector(".hk-account:not(.hk-admin-link)") || nav.querySelector(".hk-account");
    var b = D.getElementById("os-head-bell");
    if (b && b.parentNode === nav) {
      if (acc0 && b.nextSibling !== acc0) nav.insertBefore(b, acc0);
      return;
    }
    if (b && b.parentNode) { try { b.parentNode.removeChild(b); } catch (e) { } }
    b = el("button", "os-head-bell");
    b.id = "os-head-bell";
    b.type = "button";
    b.title = "اعلان‌ها";
    b.setAttribute("aria-label", "اعلان‌ها");
    b.innerHTML = BELL_SVG + '<span class="os-badge" data-os-bell-badge hidden>0</span>';
    b.onclick = openNotes;
    var acc = nav.querySelector(".hk-account:not(.hk-admin-link)") || nav.querySelector(".hk-account");
    if (acc && acc.parentNode === nav) nav.insertBefore(b, acc);
    else nav.appendChild(b);
    try { paintBell(); } catch (e) { }
  }

  function ensureDkButtons() {
    ["dk-rail", "dk-bar"].forEach(function (cls) {
      var host = D.querySelector("." + cls);
      if (!host) return;
      if (!host.querySelector(".os-dk-bell")) host.appendChild(makeBtn("bell"));
      if (!host.querySelector(".os-dk-aa")) host.appendChild(makeBtn("aa"));
    });
    if (D.querySelector(".dk-rail") || D.querySelector(".dk-bar")) {
      var od = D.getElementById("os-dock");
      if (od) od.style.display = "none";
    }
  }

  function buildDock() {
    if (D.body && D.body.getAttribute("data-os-nodock") === "1") return;
    ensureDkButtons();
    if (D.querySelector(".dk-rail") || D.querySelector(".dk-bar")) return;
    if (D.getElementById("os-dock")) return;
    var d = el("nav", "os-dock");
    d.id = "os-dock";
    d.setAttribute("aria-label", "دسترسی سریع رهنما");
    var cur = (location.pathname.split("/").pop() || "index.html");
    var html = "";
    NAV.forEach(function (it) {
      if (it.href === "console.html") return;
      html += '<a href="' + R + it.href + '" title="' + it.label + '" aria-label="' + it.label + '"' +
        (cur === it.href ? ' aria-current="page"' : "") + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + it.icon + "</svg></a>";
    });
    html += '<button type="button" id="os-bell-btn" title="اعلان‌ها" aria-label="اعلان‌ها">' + BELL_SVG +
      '<span class="os-badge" data-os-bell-badge hidden>0</span></button>' +
      '<button type="button" id="os-pref-btn" title="خوانایی" aria-label="تنظیمات خوانایی">' + AA_SVG + "</button>";
    d.innerHTML = html;
    (D.body || D.documentElement).appendChild(d);
    try { D.body && D.body.classList.add("os-has-dock"); } catch (e) { }
    d.querySelector("#os-bell-btn").onclick = openNotes;
    d.querySelector("#os-pref-btn").onclick = openPrefs;
  }

  /* ── نشان وضعیت در سربرگ ────────────────────────────────────────────────
     اگر صفحه خودش جای نشان را ندارد، یک نشان کوچک در انتهای ناوبری سربرگ
     گذاشته می‌شود تا وضعیت «زنده/محلی» همیشه در دید باشد. */
  function ensureStatusSlot() {
    if (D.querySelector("[data-os-status]")) return;
    var host = D.querySelector(".header-inner .header-nav") || D.querySelector(".header-inner");
    if (!host) return;
    var b = el("button");
    b.type = "button";
    b.className = "os-status os-status-head";
    b.setAttribute("data-os-status", "");
    b.setAttribute("data-s", "unknown");
    b.style.marginInlineStart = "6px";
    b.innerHTML = '<i class="dot"></i><span>…</span>';
    b.onclick = function () { if (S.status !== "live") probe(); if (window.HK) window.HK.toast && window.HK.toast(S.detail || "", S.status === "live" ? "ok" : "warn", 6000); };
    host.appendChild(b);
  }


  /* ── دروازهٔ ثبت‌نام ──────────────────────────────────────────────────────
     سایت عمومی است ولی تجربهٔ شخصی (پیشرفت، نشان، کارنامه، هم‌گامی) فقط با
     حساب ممکن است. این دروازه یک لایهٔ تمام‌صفحه نشان می‌دهد و کاربر را به
     صفحهٔ ثبت‌نام می‌برد؛ هیچ ریدایرکت اجباری در کار نیست تا چرخهٔ
     «رفرش پشت‌سرهم» که قبلاً رخ می‌داد تکرار نشود.

     خاموش‌کردن: در config.js مقدار requireSignup را false کنید، یا روی
     <body data-no-gate="1"> بگذارید. */
  function gateAllowed() {
    try {
      /* اگر دروازهٔ رسمی نسخهٔ ۷ (gate.js) بارگذاری شده، این نسخهٔ قدیمی
         دوباره لایه نمی‌سازد تا هرگز دو پنجرهٔ ثبت‌نام روی هم نیفتد. */
      if (W.__HK_GATE__) return false;
      if (location.pathname.indexOf("register.html") > -1) return false;
      /* صفحهٔ حساب، خودش فرم ورود/ثبت‌نام دارد؛ روی آن دروازه نمی‌گذاریم. */
      if (location.pathname.indexOf("profile.html") > -1) return false;
      if (D.body && D.body.getAttribute("data-no-gate") === "1") return false;
      var cfg = W.RAHNAMA_CONFIG || {};
      if (cfg.requireSignup === false) return false;
      return true;
    } catch (e) { return false; }
  }

  function showGate() {
    if (D.getElementById("os-gate")) return;
    var here = location.pathname + location.search;
    var q = "?next=" + encodeURIComponent(here);
    var g = el("div", "os-gate");
    g.id = "os-gate";
    g.setAttribute("role", "dialog");
    g.setAttribute("aria-modal", "true");
    g.setAttribute("aria-labelledby", "os-gate-title");
    g.innerHTML =
      '<div class="os-gate-card">' +
        '<div class="os-gate-logo"><span class="mk">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v15.5H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M8 8h8M8 12h5"/></svg>' +
        "</span><b>رهنما</b></div>" +
        '<h2 id="os-gate-title">برای ادامه، حساب بساز</h2>' +
        '<p class="os-gate-sub">یک حساب کوچک، همه‌چیز را شخصی می‌کند: پیشرفت مطالعه، نشان‌ها، کارنامه و هم‌گامی بین گوشی و رایانه.</p>' +
        '<ul class="os-gate-list">' +
          "<li>پیشرفت و نشان‌هایت گم نمی‌شود</li>" +
          "<li>کلاس، تخته و پیام‌رسان هم‌زمان</li>" +
          "<li>کارنامه و تحلیل ضعف‌ها</li>" +
        "</ul>" +
        '<a class="os-btn os-btn-primary os-gate-cta" href="' + R + "register.html" + q + '">ساخت حساب — نیم دقیقه</a>' +
        '<a class="os-btn os-gate-alt" href="' + R + "register.html?mode=login&next=" + encodeURIComponent(here) + '">حساب دارم، وارد می‌شوم</a>' +
        '<div class="os-gate-foot">اطلاعات خصوصی‌ات پیش خودت می‌ماند · <a href="' + R + 'privacy.html">حریم خصوصی</a></div>' +
      "</div>";
    (D.body || D.documentElement).appendChild(g);
    try { D.documentElement.style.overflow = "hidden"; } catch (e) { }
  }

  function maybeGate() {
    if (!gateAllowed()) return;
    try {
      fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { if (!(j && j.user)) showGate(); })
        .catch(function () { /* سرور در دسترس نیست: قفل نکن */ });
    } catch (e) { }
  }

  /* ------------------------------------------------------------ تلمتری خطا */
  var sent = 0, seen = {};
  function report(msg, extra) {
    try {
      if (!msg || sent > 8) return;
      var key = String(msg).slice(0, 90);
      if (seen[key]) return;
      seen[key] = 1; sent++;
      api("/api/os/errors", {
        method: "POST",
        body: JSON.stringify(Object.assign({ msg: key, url: location.pathname }, extra || {}))
      });
    } catch (e) { }
  }
  W.addEventListener("error", function (e) {
    report((e && e.message) || "script error", { line: e && e.lineno, col: e && e.colno, stack: e && e.error && e.error.stack });
  });
  W.addEventListener("unhandledrejection", function (e) {
    var r = e && e.reason;
    report((r && (r.message || String(r))) || "promise rejection", { stack: r && r.stack });
  });

  /* ------------------------------------------------------------ API عمومی (نسخهٔ ۹.۴.۳) */
  W.OS = {
    getPrefs: prefs,
    setPrefs: function (patch) {
      var p = Object.assign({}, prefs(), patch || {});
      applyPrefs(p);
      api("/api/os/prefs", { method: "POST", body: JSON.stringify(p) }).catch(function () { });
      return p;
    },
    resetPrefs: function () {
      var p = Object.assign({}, PREF_DEF);
      applyPrefs(p);
      api("/api/os/prefs", { method: "POST", body: JSON.stringify(p) }).catch(function () { });
      return p;
    },
    loadNotes: loadNotes,
    openNotes: openNotes,
    notes: function () { return { items: S.notes.items.slice(), unread: S.notes.unread }; }
  };

  /* ------------------------------------------------------------ نصب */
  function boot() {
    applyPrefs(prefs(), false);
    buildDock();
    ensureHeaderBell();
    setInterval(ensureHeaderBell, 2500);
    removeMegaMenu();
    setInterval(removeMegaMenu, 1500);
    paintStatus();
    setInterval(ensureDkButtons, 2000);
    setTimeout(maybeGate, 350);
    probe();
    setInterval(probe, 45000);
    D.addEventListener("visibilitychange", function () { if (!D.hidden) probe(); });
    W.addEventListener("online", function () { toast("اتصال برگشت", "ok"); probe(); });
    W.addEventListener("offline", function () { toast("اتصال قطع شد؛ تغییرها روی همین دستگاه می‌مانند", "warn", 5000); });
    loadNotes();
    setInterval(loadNotes, 30000);
    W.addEventListener("focus", function () { if (D.visibilityState !== "hidden") loadNotes(); });
    /* اعلان زنده: اگر لایهٔ live فعال است، به رویداد notify گوش بده */
    try {
      if (W.HK && W.HK.live && W.HK.live.on) {
        W.HK.live.on("notify", function () { loadNotes(); });
        W.HK.live.on("settings", function () { loadNotes(); });
        W.HK.live.on("admin", function () { loadNotes(); });
      }
    } catch (e) { }
  }

  /* اسکیپ‌لینک برای صفحه‌خوان‌ها */
  function skipLink() {
    try {
      if (D.getElementById("os-skip")) return;
      var a = el("a", "os-skip", "رفتن به محتوای اصلی");
      a.id = "os-skip";
      a.href = "#os-main";
      (D.body || D.documentElement).insertBefore(a, D.body && D.body.firstChild);
      var m = D.querySelector("main");
      if (m && !m.id) m.id = "os-main";
    } catch (e) { }
  }

  W.HKOS = {
    __v: 7, api: api, toast: toast, probe: probe,
    prefs: prefs, applyPrefs: applyPrefs, openNotes: openNotes, openPrefs: openPrefs,
    markAllRead: markAllRead, report: report,
    state: S,
    get status() { return S.status; }
  };

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", function () { skipLink(); boot(); });
  else { skipLink(); boot(); }
})();


/* ==========================================================================
   دکمهٔ «ابزارها» — نوار شلوغ ابزارها را جمع می‌کند
   --------------------------------------------------------------------------
   نوار .pn-bar گاهی بعد از os.js ساخته می‌شود، پس تا ۱۰ ثانیه صبر می‌کنیم
   و بعد دکمه را کنار ناوبری سربرگ می‌گذاریم. هیچ ابزاری حذف نمی‌شود؛ فقط
   تا وقتی لازم نشده دیده نمی‌شود.
   ========================================================================== */
(function () {
  var tries = 0;
  function make() {
    if (document.querySelector(".os-tools-btn")) return true;
    var bar = document.querySelector(".pn-bar");
    var host = document.querySelector(".header-inner") || document.querySelector(".site-header .wrap");
    if (!bar || !host) return false;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "os-tools-btn";
    b.setAttribute("aria-expanded", "false");
    b.innerHTML = "\uD83E\uDDF0 <span>ابزارها</span>";
    b.addEventListener("click", function (e) {
      e.stopPropagation();
      var on = document.documentElement.classList.toggle("pn-show");
      b.setAttribute("aria-expanded", on ? "true" : "false");
    });
    document.addEventListener("click", function (e) {
      if (!document.documentElement.classList.contains("pn-show")) return;
      if (e.target.closest(".pn-bar") || e.target.closest(".os-tools-btn")) return;
      document.documentElement.classList.remove("pn-show");
      b.setAttribute("aria-expanded", "false");
    });
    var nav = host.querySelector(".header-nav");
    if (nav && nav.parentNode) nav.parentNode.insertBefore(b, nav);
    else host.appendChild(b);
    return true;
  }
  (function tick() {
    if (make()) return;
    if (tries++ < 40) setTimeout(tick, 250);
  })();
})();
