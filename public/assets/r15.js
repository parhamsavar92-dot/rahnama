/* ============================================================================
   r15.js — استودیوی ظاهر رهنما
   رنگ، حالت، چگالی، گوشه‌ها و اندازهٔ متن را کاربر خودش انتخاب می‌کند.
   انتخاب‌ها در localStorage می‌مانند و روی همهٔ صفحه‌ها اعمال می‌شوند.
   ========================================================================== */
(function () {
  "use strict";
  if (window.__r15) return;
  window.__r15 = true;

  var D = document, H = D.documentElement, W = window;
  var K = {
    accent: "r15:accent.v2",
    mode: "r15:mode.v2",
    density: "r15:density.v2",
    radius: "r15:radius.v2",
    fs: "r15:fs.v2"
  };

  var PALETTES = [
    { id: "ink", name: "مشکی", c: "#111827" },
    { id: "graphite", name: "گرافیتی", c: "#475569" },
    { id: "ocean", name: "اقیانوسی", c: "#2563eb" },
    { id: "sky", name: "آسمانی", c: "#0369a1" },
    { id: "teal", name: "فیروزه‌ای", c: "#0f766e" },
    { id: "emerald", name: "زمردی", c: "#047857" },
    { id: "lime", name: "لیمویی", c: "#4d7c0f" },
    { id: "amber", name: "کهربایی", c: "#b45309" },
    { id: "coral", name: "مرجانی", c: "#c2410c" },
    { id: "rose", name: "گلبهی", c: "#be123c" },
    { id: "cocoa", name: "کاکائویی", c: "#78350f" },
    { id: "indigo", name: "نیلی", c: "#3730a3" }
  ];

  function get(k, def) {
    try { var v = W.localStorage.getItem(k); return v === null ? def : v; } catch (e) { return def; }
  }
  function set(k, v) {
    try { W.localStorage.setItem(k, v); } catch (e) { }
  }

  var S = {
    accent: get(K.accent, "ocean"),
    mode: get(K.mode, "light"),
    density: get(K.density, "comfortable"),
    radius: get(K.radius, "round"),
    fs: get(K.fs, "1")
  };
  if (!PALETTES.some(function (p) { return p.id === S.accent; })) S.accent = "ocean";

  function paint() {
    H.setAttribute("data-accent", S.accent);
    H.setAttribute("data-theme", S.mode === "dark" ? "dark" : "light");
    W.__r15Mode = S.mode === "dark" ? "dark" : "light";
    H.setAttribute("data-r15-density", S.density);
    H.setAttribute("data-r15-radius", S.radius);
    H.style.setProperty("--r15-fs", S.fs);
    var meta = D.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", S.mode === "dark" ? "#0b0d12" : "#ffffff");
    /* هم‌گام‌سازی با لایه‌های قدیمی تم */
    set("g8:theme", S.mode === "dark" ? "dark" : "light");
    set("r14:theme", S.mode === "dark" ? "dark" : "light");
  }

  function save() {
    set(K.accent, S.accent);
    set(K.mode, S.mode);
    set(K.density, S.density);
    set(K.radius, S.radius);
    set(K.fs, S.fs);
  }

  /* ---------- ساخت پنل ---------- */
  var back, sheet, built = false;

  function build() {
    if (built) return;
    built = true;

    back = D.createElement("div");
    back.className = "r15-sheet-back";
    back.setAttribute("data-r15-close", "");

    sheet = D.createElement("div");
    sheet.className = "r15-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "استودیوی ظاهر");

    var sw = PALETTES.map(function (p) {
      return '<button class="r15-sw" data-r15-accent="' + p.id + '" title="' + p.name + '" aria-label="' + p.name +
        '" style="background:' + p.c + '" aria-pressed="false"></button>';
    }).join("");

    sheet.innerHTML =
      '<button class="r15-x" data-r15-close aria-label="بستن">✕</button>' +
      '<h3>🎨 استودیوی ظاهر</h3>' +
      '<p class="r15-sub">رنگ، حالت و اندازهٔ سایت را خودت انتخاب کن. انتخاب‌ها روی همهٔ صفحه‌ها می‌مانند.</p>' +
      '<div class="r15-group"><b>رنگ سایت</b><div class="r15-swatches">' + sw + '</div></div>' +
      '<div class="r15-group"><b>حالت</b><div class="r15-seg" data-r15-group="mode">' +
        '<button data-r15-mode="light">روشن</button><button data-r15-mode="dark">تیره</button>' +
      '</div></div>' +
      '<div class="r15-group"><b>چگالی صفحه</b><div class="r15-seg" data-r15-group="density">' +
        '<button data-r15-density="comfortable">راحت</button><button data-r15-density="compact">فشرده</button>' +
      '</div></div>' +
      '<div class="r15-group"><b>گوشه‌ها</b><div class="r15-seg" data-r15-group="radius">' +
        '<button data-r15-radius="sharp">تیز</button><button data-r15-radius="round">گرد</button><button data-r15-radius="soft">نرم</button>' +
      '</div></div>' +
      '<div class="r15-group"><b>اندازهٔ متن</b><div class="r15-seg" data-r15-group="fs">' +
        '<button data-r15-fs="0.94">کوچک</button><button data-r15-fs="1">معمولی</button><button data-r15-fs="1.08">بزرگ</button>' +
      '</div></div>' +
      '<button class="r15-reset" data-r15-reset>بازگشت به ظاهر پیش‌فرض سفید</button>';

    D.body.appendChild(back);
    D.body.appendChild(sheet);

    sheet.addEventListener("click", function (e) {
      var t = e.target.closest("[data-r15-accent]");
      if (t) { S.accent = t.getAttribute("data-r15-accent"); paint(); save(); sync(); return; }
      t = e.target.closest("[data-r15-mode]");
      if (t) { S.mode = t.getAttribute("data-r15-mode"); paint(); save(); sync(); return; }
      t = e.target.closest("[data-r15-density]");
      if (t) { S.density = t.getAttribute("data-r15-density"); paint(); save(); sync(); return; }
      t = e.target.closest("[data-r15-radius]");
      if (t) { S.radius = t.getAttribute("data-r15-radius"); paint(); save(); sync(); return; }
      t = e.target.closest("[data-r15-fs]");
      if (t) { S.fs = t.getAttribute("data-r15-fs"); paint(); save(); sync(); return; }
      if (e.target.closest("[data-r15-reset]")) {
        S = { accent: "ocean", mode: "light", density: "comfortable", radius: "round", fs: "1" };
        paint(); save(); sync();
        return;
      }
      if (e.target.closest("[data-r15-close]")) close();
    });
    back.addEventListener("click", close);
    D.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
    });
  }

  function sync() {
    if (!sheet) return;
    sheet.querySelectorAll("[data-r15-accent]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-r15-accent") === S.accent ? "true" : "false");
    });
    [["mode", "r15Mode"], ["density", "r15Density"], ["radius", "r15Radius"], ["fs", "r15Fs"]].forEach(function (pair) {
      var g = sheet.querySelector('[data-r15-group="' + pair[0] + '"]');
      if (!g) return;
      g.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-" + pair[0]) === String(S[pair[0]]) ? "true" : "false");
      });
    });
  }

  function open() {
    build(); sync();
    back.classList.add("on"); sheet.classList.add("on");
  }
  function close() {
    if (!sheet) return;
    back.classList.remove("on"); sheet.classList.remove("on");
  }

  /* ---------- دکمه‌ها ---------- */
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.6-3.2 2 2 0 0 1 1.6-3.2H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3z"/><circle cx="7.5" cy="10.5" r="1.1"/><circle cx="10.5" cy="7" r="1.1"/><circle cx="15" cy="8.5" r="1.1"/></svg>';

  function mount() {
    if (D.body.getAttribute("data-r15-nobtn") === "1") return;
    var nav = D.querySelector(".header-nav") || D.querySelector(".header-inner");
    if (nav && !D.getElementById("r15ThemeBtn")) {
      var b = D.createElement("button");
      b.id = "r15ThemeBtn";
      b.type = "button";
      b.className = "r15-theme-btn";
      b.setAttribute("aria-label", "استودیوی ظاهر و رنگ سایت");
      b.setAttribute("title", "رنگ و ظاهر سایت");
      b.innerHTML = ICON;
      b.addEventListener("click", open);
      nav.insertBefore(b, nav.firstChild);
    }
    /* دکمهٔ شناور لنسیج ای ای: همیشه بالاتر از بقیه و مستقیم به استودیو */
    if (!D.getElementById("lensijFab")) {
      var meS = D.querySelector('script[src*="r15.js"]');
      var baseS = meS ? meS.src.split("?")[0].replace(/assets\/r15\.js$/, "") : "";
      var fa = D.createElement("a");
      fa.id = "lensijFab";
      fa.className = "lensij-fab";
      fa.href = baseS + "ai-studio.html";
      fa.title = "لنسیج ای ای — دستیار هوشمند";
      fa.setAttribute("aria-label", "باز کردن لنسیج ای ای");
      fa.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/><path d="M18.5 15.5l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z"/></svg><span class="lf-txt">لنسیج ای ای</span>';
      (D.body || H).appendChild(fa);
    }
    if (!D.getElementById("r15Fab")) {
      var f = D.createElement("button");
      f.id = "r15Fab";
      f.type = "button";
      f.setAttribute("aria-label", "تغییر رنگ سایت");
      f.setAttribute("title", "تغییر رنگ سایت");
      f.innerHTML = ICON + '<span class="r15-dot"></span>';
      f.addEventListener("click", open);
      D.body.appendChild(f);
    }
  }



  /* گزینهٔ زبان سایت: مستقل بارگذاری می‌شود تا روی همهٔ صفحه‌ها کار کند */
  function loadI18n() {
    if (D.getElementById("rhnI18nScript")) return;
    var me = D.querySelector('script[src*="r15.js"]');
    var base = me ? me.src.split("?")[0].replace(/r15\.js$/, "") : "assets/";
    var s = D.createElement("script");
    s.id = "rhnI18nScript";
    s.src = base + "i18n.js?v=9";
    s.defer = true;
    D.head.appendChild(s);
  }
  function boot() {
    paint();
    mount();
    [400, 1200, 2400].forEach(function (ms) { setTimeout(mount, ms); });
    loadI18n();
    /* برخی لایه‌های قدیمی تم را از تنظیمات سیستم می‌گیرند؛ دو بار دوباره
       اعمال می‌کنیم تا پیش‌فرضِ سفیدِ کاربر حفظ شود. */
    setTimeout(paint, 350);
    setTimeout(paint, 1200);
    /* لایه‌های قدیمی تم (prefs.js) از حالت سیستم‌عامل تبعیت می‌کنند و
       سایت سفید را تیره می‌کنند. استودیو مرجع است: هر تغییر بیرونی را
       بی‌درنگ به انتخاب کاربر برمی‌گردانیم. */
    new MutationObserver(function () {
      var cur = H.getAttribute("data-theme") === "dark" ? "dark" : "light";
      if (cur !== S.mode) H.setAttribute("data-theme", S.mode);
    }).observe(H, { attributes: true, attributeFilter: ["data-theme"] });

    /* کلیک روی دکمهٔ قدیمی روشن/تیره = تغییر صریح کاربر */
    D.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-theme-toggle]") : null;
      if (!b) return;
      S.mode = S.mode === "dark" ? "light" : "dark";
      save(); sync();
    }, true);

    D.addEventListener("keydown", function (e) {
      if (e.shiftKey && (e.key === "T" || e.key === "t") && !/input|textarea|select/i.test((e.target.tagName || ""))) {
        open();
      }
    });
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();

  W.rhnTheme = {
    open: open,
    close: close,
    set: function (accent) { if (!PALETTES.some(function (p) { return p.id === accent; })) return; S.accent = accent; paint(); save(); sync(); },
    mode: function (m) { S.mode = m === "dark" ? "dark" : "light"; paint(); save(); sync(); },
    density: function (v) { if (["comfortable", "compact"].indexOf(v) < 0) return; S.density = v; paint(); save(); sync(); },
    radius: function (v) { if (["sharp", "round", "soft"].indexOf(v) < 0) return; S.radius = v; paint(); save(); sync(); },
    fs: function (v) { v = String(v); if (["0.94", "1", "1.08"].indexOf(v) < 0) return; S.fs = v; paint(); save(); sync(); },
    reset: function () { S = { accent: "ocean", mode: "light", density: "comfortable", radius: "round", fs: "1" }; paint(); save(); sync(); },
    state: function () { return { accent: S.accent, mode: S.mode, density: S.density, radius: S.radius, fs: String(S.fs) }; },
    palettes: PALETTES
  };
})();
