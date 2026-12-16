/* ==========================================================================
   رهنما — لایهٔ تجربهٔ حرفه‌ای  |  assets/plus.js
   --------------------------------------------------------------------------
   سه چیز را به همهٔ صفحه‌ها اضافه می‌کند (بدون دست‌زدن به ۱۳۰ فایل HTML):
     ۱) سوییچ پایه: هفتم / هشتم / نهم — تا سایت فقط «هشتمی» نباشد.
     ۲) نشان وضعیت همگانی: «زنده» اگر بک‌اند مشترک وصل است، «محلی» اگر نه.
     ۳) پالت فرمان (Ctrl/⌘ + K): جست‌وجوی صفحه‌ها و درس‌ها، تغییر پوسته،
        پرش سریع بین پایه‌ها.

   همه‌چیز تدافعی نوشته شده: اگر عنصری نبود یا داده‌ای نیامد، صفحه سالم
   می‌ماند.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.__HK_PLUS__) return;
  W.__HK_PLUS__ = 1;

  /* ------------------------------------------------------------ ابزارها */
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
  function fa(n) {
    return String(n == null ? "" : n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; });
  }
  function rootPath() {
    /* مسیر نسبی به ریشهٔ سایت، از عمق فعلی */
    var p = location.pathname.replace(/\/[^\/]*$/, "/");
    var depth = (p.match(/\//g) || []).length - 1;
    var pre = "";
    for (var i = 0; i < Math.max(0, depth); i++) pre += "../";
    return pre || "";
  }
  function gradeOf() {
    var p = location.pathname;
    if (/\/g7\//.test(p)) return "7";
    if (/\/g9\//.test(p)) return "9";
    var g = "";
    try { g = localStorage.getItem("hk:grade") || ""; } catch (e) { }
    return (g === "7" || g === "9") ? g : "8";
  }
  function gradeHome(g) {
    return rootPath() + (g === "7" ? "g7/index.html" : g === "9" ? "g9/index.html" : "index.html");
  }
  function kbFile(g) {
    return rootPath() + "assets/" + (g === "7" ? "kb-g7.json" : g === "9" ? "kb-g9.json" : "kb.json");
  }

  /* ---------------------------------------------------------------- CSS */
  var CSS = ""
    + ".hk-plus{display:flex;align-items:center;gap:8px;margin-inline-start:6px}"
    + "[hidden]{display:none !important}"
    + ".hk-seg{display:inline-flex;background:var(--surface-2,#f2f3f8);border:1px solid var(--border,#e5e7ef);"
    + "border-radius:999px;padding:3px;gap:2px}"
    + ".hk-seg a{display:grid;place-items:center;min-width:30px;height:26px;border-radius:999px;font:800 12px/1 inherit;"
    + "color:var(--muted,#6b7280);text-decoration:none;padding:0 7px;transition:.18s}"
    + ".hk-seg a:hover{background:rgba(127,127,127,.12);color:var(--text,#111)}"
    + ".hk-seg a.on{background:var(--brand,#5b5bd6);color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.18)}"
    + ".hk-back{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--border,#e5e7ef);"
    + "background:var(--surface,#fff);border-radius:999px;padding:4px 10px;font:800 11.5px/1 inherit;cursor:pointer;"
    + "color:var(--muted,#6b7280);text-decoration:none;white-space:nowrap}"
    + ".hk-back .d{width:8px;height:8px;border-radius:50%;background:#f59e0b;box-shadow:0 0 0 3px rgba(245,158,11,.18)}"
    + ".hk-back[data-mode=server]{color:#0f766e;border-color:rgba(16,185,129,.35);background:rgba(16,185,129,.10)}"
    + ".hk-back[data-mode=server] .d{background:#10b981;box-shadow:0 0 0 3px rgba(16,185,129,.2)}"
    + ".hk-kbd{display:inline-flex;align-items:center;gap:3px;border:1px solid var(--border,#e5e7ef);border-radius:8px;"
    + "padding:2px 6px;font:700 10.5px/1.5 ui-monospace,monospace;color:var(--muted,#6b7280);background:var(--surface-2,#f6f7fb);cursor:pointer}"
    + "@media(max-width:760px){.hk-plus{gap:5px}.hk-seg a{min-width:26px;height:24px;padding:0 5px}}"
    /* پالت */
    + ".hk-cmdk{position:fixed;inset:0;z-index:10000;display:none;align-items:flex-start;justify-content:center;"
    + "padding:12vh 14px 24px;background:rgba(6,10,18,.55);backdrop-filter:blur(6px)}"
    + ".hk-cmdk.open{display:flex}"
    + ".hk-cmdk-panel{width:min(680px,100%);background:var(--surface,#fff);border:1px solid var(--border,#e5e7ef);"
    + "border-radius:20px;box-shadow:0 30px 90px rgba(0,0,0,.45);overflow:hidden;color:var(--text,#111)}"
    + ".hk-cmdk-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--border,#eceef5)}"
    + ".hk-cmdk-head svg{width:18px;height:18px;color:var(--muted,#6b7280);flex:none}"
    + ".hk-cmdk input{flex:1;border:0;background:transparent;outline:none;font:600 15px/1.7 inherit;color:inherit;padding:4px}"
    + ".hk-cmdk-list{max-height:52vh;overflow:auto;padding:8px}"
    + ".hk-cmdk-group{font:800 11px/1 inherit;color:var(--muted,#6b7280);padding:10px 10px 6px;letter-spacing:.02em}"
    + ".hk-cmdk-item{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;cursor:pointer;"
    + "font:600 13.5px/1.6 inherit;color:var(--text,#111)}"
    + ".hk-cmdk-item small{display:block;font:500 11.5px/1.6 inherit;color:var(--muted,#6b7280);margin-top:2px}"
    + ".hk-cmdk-item .ic{width:28px;height:28px;border-radius:9px;display:grid;place-items:center;flex:none;"
    + "background:var(--surface-2,#f3f4f9);color:var(--brand,#5b5bd6);font-weight:900;font-size:12px}"
    + ".hk-cmdk-item.on{background:var(--accent-soft,rgba(91,91,214,.12))}"
    + ".hk-cmdk-item.on .ic{background:var(--brand,#5b5bd6);color:#fff}"
    + ".hk-cmdk-foot{display:flex;gap:12px;padding:9px 14px;border-top:1px solid var(--border,#eceef5);"
    + "font:600 11px/1 inherit;color:var(--muted,#6b7280);flex-wrap:wrap}"
    + ".hk-cmdk-empty{padding:26px 10px;text-align:center;color:var(--muted,#6b7280);font-size:13px}";

  function injectCss() {
    if (D.getElementById("hk-plus-css")) return;
    var s = el("style");
    s.id = "hk-plus-css";
    s.textContent = CSS;
    (D.head || D.documentElement).appendChild(s);
  }

  /* -------------------------------------------------- ۱) سوییچ پایه و نشان */
  var BADGE_AT = 0, BADGE_TIMER = 0, BADGE_MO = null;

  /* نوار بالای سایت توسط اسکریپت‌های دیگر (r15/dock) بازساخته می‌شود و
     محتوای آن پاک می‌شود. پس نشان و دکمه را «قفل» نمی‌کنیم؛ هر بار که نوار
     عوض شد دوباره می‌نشانیم. */
  function ensureHeader() {
    var nav = D.querySelector(".header-nav") || D.querySelector(".header-inner");
    if (!nav) return;
    if (nav.querySelector(".hk-plus")) return;
    buildHeader(nav);
  }

  function buildHeader(nav) {
    if (!nav) nav = D.querySelector(".header-nav") || D.querySelector(".header-inner");
    if (!nav) return;

    var wrap = el("div", "hk-plus");
    /* سوییچ پایه از قبل در سایت هست (grade-tab)؛ این‌جا تکرارش نمی‌کنیم. */
    var chip = el("a", "hk-back", '<span class="d"></span><span class="t">بررسی…</span>');
    chip.href = rootPath() + "server-status.html";
    chip.title = "وضعیت دادهٔ همگانی";

    var kbd = el("button", "hk-kbd hk-kbd-icon",
      '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>');
    kbd.type = "button";
    kbd.title = "جست‌وجو";
    kbd.setAttribute("aria-label", "جست‌وجو");
    kbd.style.cssText = "width:38px;height:38px;padding:0;display:inline-grid;place-items:center;border-radius:12px;flex:0 0 38px";
    kbd.addEventListener("click", function () { openPalette(); });

    /* نشان «زنده/محلی» (وضعیت سرور) از نوار بالا برداشته شد؛ فقط ذره‌بین جست‌وجو می‌ماند. */
    wrap.appendChild(kbd);

    /* پیش از دکمهٔ پوسته/حساب، اگر بود */
    var anchor = nav.querySelector("[data-theme-toggle]") || nav.querySelector(".hdr-user") || null;
    if (anchor) nav.insertBefore(wrap, anchor); else nav.appendChild(wrap);

    function paint(mode) {
      chip.setAttribute("data-mode", mode === "server" ? "server" : "local");
      chip.querySelector(".t").textContent = mode === "server" ? "زنده" : "محلی";
      chip.title = mode === "server"
        ? "متصل به سرور مشترک — دادهٔ همهٔ کاربران یکی است و بدون رفرش تازه می‌شود"
        : "بدون سرور مشترک — داده‌ها فقط روی همین مرورگر ذخیره می‌شوند";
    }
    BADGE_PAINT = paint;
    paint((W.HK && W.HK.backend && W.HK.backend.mode) || "");
    setTimeout(function () { paint((W.HK && W.HK.backend && W.HK.backend.mode) || ""); }, 1200);
  }
  var BADGE_PAINT = null;
  W.addEventListener("hk:backend", function (e) {
    var m = e && e.detail && e.detail.mode;
    if (BADGE_PAINT) { try { BADGE_PAINT(m); } catch (err) { } }
  });

  /* --------------------------------------------------------- ۲) پالت فرمان */
  var PAGES = [
    ["خانه", "index.html", "خانه اصلی"],
    ["داشبورد", "dashboard.html", "پیشرفت مطالعه"],
    ["جزوه‌ها", "jozve.html", "همهٔ درس‌ها"],
    ["بانک سؤال", "exam-bank.html", "نمونه سؤال"],
    ["آزمون جامع", "exam.html", "آزمون"],
    ["فلش‌کارت", "flashcards.html", "مرور"],
    ["کارنامه", "report.html", "نتیجه"],
    ["کلاس مجازی", "class.html", "کلاس آنلاین"],
    ["پیام‌رسان", "messenger.html", "گفت‌وگو"],
    ["زنگ تفریح", "community.html", "شبکهٔ اجتماعی"],
    ["دستیار هوشمند", "ai.html", "هوش مصنوعی"],
    ["ابزارهای مطالعه", "study-tools.html", "ابزار"],
    ["آزمون‌ساز", "exam-maker.html", "ساخت آزمون"],
    ["تنظیمات", "settings.html", "پوسته و حساب"],
    ["پروفایل", "profile.html", "حساب کاربری"],
    ["پشتیبانی", "support.html", "کمک"],
    ["وضعیت سرور", "server-status.html", "همگانی؟"]
  ];

  var palette = null, inputEl = null, listEl = null, items = [], active = 0, lessons = [], lessonsFor = "";

  function buildPalette() {
    if (palette) return palette;
    palette = el("div", "hk-cmdk");
    palette.innerHTML = ''
      + '<div class="hk-cmdk-panel" role="dialog" aria-modal="true" aria-label="جست‌وجوی سریع">'
      + '  <div class="hk-cmdk-head">'
      + '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>'
      + '    <input type="search" placeholder="جست‌وجوی صفحه، درس یا فرمان…" autocomplete="off" spellcheck="false">'
      + '  </div>'
      + '  <div class="hk-cmdk-list"></div>'
      + '  <div class="hk-cmdk-foot"><span>↑ ↓ جابه‌جایی</span><span>Enter رفتن</span><span>Esc بستن</span><span>Ctrl/⌘ K</span></div>'
      + '</div>';
    (D.body || D.documentElement).appendChild(palette);
    inputEl = palette.querySelector("input");
    listEl = palette.querySelector(".hk-cmdk-list");
    palette.addEventListener("click", function (e) { if (e.target === palette) closePalette(); });
    inputEl.addEventListener("input", render);
    inputEl.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter") { e.preventDefault(); go(); }
      else if (e.key === "Escape") { closePalette(); }
    });
    return palette;
  }

  function loadLessons() {
    var g = gradeOf();
    if (lessonsFor === g) return Promise.resolve(lessons);
    lessonsFor = g;
    return fetch(kbFile(g), { cache: "force-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (kb) {
        var arr = (kb && kb.lessons) || [];
        lessons = arr.map(function (l) {
          return {
            t: l.t, b: l.b, id: l.id, badge: l.badge, s: l.s,
            href: rootPath() + (g === "7" ? "g7/" : g === "9" ? "g9/" : "") + "pages/" + l.b + ".html#" + l.id
          };
        });
        return lessons;
      })
      .catch(function () { lessons = []; return lessons; });
  }

  function baseItems() {
    var g = gradeOf();
    var out = [];
    PAGES.forEach(function (p) {
      out.push({ kind: "page", label: p[0], sub: p[2], href: rootPath() + p[1], ic: "ص" });
    });
    out.push({ kind: "act", label: "پایهٔ هفتم", sub: "رفتن به صفحهٔ پایهٔ هفتم", href: gradeHome("7"), ic: "۷" });
    out.push({ kind: "act", label: "پایهٔ هشتم", sub: "رفتن به صفحهٔ پایهٔ هشتم", href: gradeHome("8"), ic: "۸" });
    out.push({ kind: "act", label: "پایهٔ نهم", sub: "رفتن به صفحهٔ پایهٔ نهم", href: gradeHome("9"), ic: "۹" });
    out.push({
      kind: "act", label: "تغییر پوسته (روشن/تیره)", sub: "Alt + D", ic: "◐",
      run: function () { var t = D.querySelector("[data-theme-toggle]"); if (t) t.click(); }
    });
    out.push({ kind: "act", label: "وضعیت دادهٔ همگانی", sub: "بررسی اتصال بک‌اند", href: rootPath() + "server-status.html", ic: "✓" });
    return out;
  }

  function render() {
    var q = (inputEl.value || "").trim().toLowerCase();
    var all = baseItems();
    var pool = all.slice();
    var lg = [];
    if (q) {
      pool = all.filter(function (x) {
        return (x.label + " " + (x.sub || "")).toLowerCase().indexOf(q) > -1;
      });
      lg = lessons.filter(function (l) {
        return (l.t + " " + (l.s || "") + " " + (l.badge || "")).toLowerCase().indexOf(q) > -1;
      }).slice(0, 8);
    } else {
      lg = lessons.slice(0, 5);
    }
    items = pool.slice(0, 8).concat(lg.map(function (l) {
      return { kind: "lesson", label: l.t, sub: (l.badge ? l.badge + " — " : "") + (l.s || ""), href: l.href, ic: "د" };
    }));
    active = 0;
    var html = "";
    if (pool.length) {
      html += '<div class="hk-cmdk-group">صفحه‌ها و فرمان‌ها</div>';
      pool.slice(0, 8).forEach(function (x, i) {
        html += itemHtml(x, i);
      });
    }
    if (lg.length) {
      html += '<div class="hk-cmdk-group">درس‌ها</div>';
      lg.forEach(function (l, i) {
        html += itemHtml({
          kind: "lesson", label: l.t, sub: (l.badge ? l.badge + " — " : "") + (l.s || ""), href: l.href, ic: "د"
        }, pool.slice(0, 8).length + i);
      });
    }
    if (!html) html = '<div class="hk-cmdk-empty">چیزی پیدا نشد. نام درس یا صفحه را دیگرگونه بنویس.</div>';
    listEl.innerHTML = html;
    Array.prototype.forEach.call(listEl.querySelectorAll(".hk-cmdk-item"), function (n, i) {
      n.addEventListener("mouseenter", function () { setActive(i); });
      n.addEventListener("click", function () { setActive(i); go(); });
    });
    setActive(0);
  }

  function itemHtml(x, i) {
    return '<div class="hk-cmdk-item" data-i="' + i + '"><span class="ic">' + esc(x.ic || "•") + '</span>'
      + '<span><span>' + esc(x.label) + '</span>' + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</span></div>';
  }

  function setActive(i) {
    active = i;
    Array.prototype.forEach.call(listEl.querySelectorAll(".hk-cmdk-item"), function (n, k) {
      n.classList.toggle("on", k === i);
      if (k === i) { try { n.scrollIntoView({ block: "nearest" }); } catch (e) { } }
    });
  }
  function move(d) {
    var n = listEl.querySelectorAll(".hk-cmdk-item").length;
    if (!n) return;
    setActive((active + d + n) % n);
  }
  function go() {
    var x = items[active];
    if (!x) return;
    if (x.run) { closePalette(); x.run(); return; }
    if (x.href) location.href = x.href;
  }
  function openPalette() {
    buildPalette();
    palette.classList.add("open");
    inputEl.value = "";
    render();
    setTimeout(function () { try { inputEl.focus(); } catch (e) { } }, 30);
    loadLessons().then(render);
  }
  function closePalette() {
    if (palette) palette.classList.remove("open");
  }

  /* ------------------------------------------------------------ ۳) کلیدها */
  /* سایت پیش‌تر سه پالت جدا داشت (hk-cmd، cmdk، r14-pal) و Ctrl+K هر سه را
     هم‌زمان باز می‌کرد. این‌جا در مرحلهٔ capture می‌گیریم و انتشار را متوقف
     می‌کنیم تا فقط یک پالت باز شود. */
  function hideOtherPalettes() {
    [".hk-cmd", ".cmdk", ".r14-pal"].forEach(function (sel) {
      Array.prototype.forEach.call(D.querySelectorAll(sel), function (n) {
        n.classList.remove("open", "on", "show");
        n.style.display = "none";
      });
    });
  }
  function bindKeys() {
    W.addEventListener("keydown", function (e) {
      var key = e.key || "";
      if ((e.ctrlKey || e.metaKey) && (key === "k" || key === "K")) {
        e.preventDefault();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        e.stopPropagation();
        hideOtherPalettes();
        if (palette && palette.classList.contains("open")) closePalette(); else openPalette();
        return;
      }
      if (key === "Escape") {
        closePalette();
        setTimeout(hideOtherPalettes, 40);
      }
    }, true);

    D.addEventListener("keydown", function (e) {
      var tag = (e.target && e.target.tagName || "").toLowerCase();
      var typing = tag === "input" || tag === "textarea" || tag === "select" || (e.target && e.target.isContentEditable);
      if (e.key === "Escape") { closePalette(); return; }
      if (typing) return;
      if (e.altKey && (e.key === "d" || e.key === "D")) {
        var t = D.querySelector("[data-theme-toggle]");
        if (t) { e.preventDefault(); t.click(); }
      }
      if (e.altKey && (e.key === "7" || e.key === "8" || e.key === "9")) {
        e.preventDefault();
        try { localStorage.setItem("hk:grade", e.key); } catch (er) { }
        location.href = gradeHome(e.key);
      }
      if (e.key === "/" && !typing) { e.preventDefault(); openPalette(); }
    });
  }

  function boot() {
    injectCss();
    ensureHeader();
    bindKeys();
    /* نشان را زنده نگه می‌داریم: هر بازسازی نوار بالا، دوباره نصب می‌شود. */
    try {
      BADGE_MO = new MutationObserver(function () {
        var now = Date.now();
        if (now - BADGE_AT < 200) return;
        BADGE_AT = now;
        ensureHeader();
      });
      BADGE_MO.observe(D.body, { childList: true, subtree: true });
    } catch (e) { }
    BADGE_TIMER = setInterval(ensureHeader, 2500);
    setTimeout(function () { clearInterval(BADGE_TIMER); }, 30000);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
