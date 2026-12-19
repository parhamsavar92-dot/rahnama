/* ============================================================================
   i18n.js — زبان سایت رهنما: فارسی / English
   ----------------------------------------------------------------------------
   با انتخاب English تمام متن‌های دیده‌شدهٔ سایت (منو، دکمه‌ها، متن صفحه‌ها،
   عنوان‌ها، متن راهنما و جانشین‌ها) انگلیسی می‌شوند — نه فقط چند عبارت ثابت.
   ترجمه یک‌بار از سرویس /api/translate گرفته و در همان دستگاه ذخیره می‌شود؛
   محتوای تازه‌ای که بعداً (با اسکریپت‌ها) به صفحه اضافه شود هم ترجمه می‌شود.
   زبان عربی حذف شده است.
   ========================================================================== */
(function () {
  "use strict";
  if (window.__rhnI18n) return;
  window.__rhnI18n = true;

  var D = document, H = D.documentElement, W = window;
  var KEY = "rhn:lang";
  var LANGS = [
    { id: "fa", short: "فا", name: "فارسی", dir: "rtl" },
    { id: "en", short: "EN", name: "English", dir: "ltr" }
  ];

  /* عبارت‌های پرتکرار رابط؛ ترجمهٔ فوری و بدون نیاز به اینترنت.
     کلید = متن فارسی، مقدار = انگلیسی. */
  var T = {
    "خانه": "Home",
    "لنسیج ای ای": "Rahnama AI",
    "کتاب‌ها": "Books",
    "امتحان": "Exam",
    "جزوه‌ها": "Notes",
    "ابزارها": "Tools",
    "آفلاین": "Offline",
    "برنامه مطالعه": "Study plan",
    "بیشتر": "More",
    "ورود": "Sign in",
    "پنل من": "My panel",
    "کلاس مجازی": "Virtual class",
    "جست‌وجو": "Search",
    "دستیار هوشمند": "AI assistant",
    "شروع از ریاضی": "Start with math",
    "ورود به جزوه‌ها": "Open the notes",
    "بانک نمونه‌سؤال و مرور شب امتحان": "Question bank & exam-night review",
    "پرسش از دستیار هوشمند": "Ask the AI assistant",
    "کامل آنلاین": "Fully online",
    "حالت شب": "Night mode",
    "تنظیمات": "Settings",
    "چاپ": "Print",
    "بالا": "Top",
    "گفتگوی تازه": "New chat",
    "چطور می‌توانم کمکت کنم؟": "How can I help you?",
    "درست، تمرین، خلاصه، برنامه یا پژوهش — بپرس و پاسخ گام‌به‌گام بگیر.": "Homework, practice, summaries, planning or research — ask and get a step-by-step answer.",
    "توضیح قدم‌به‌قدم درس": "Explain a lesson step by step",
    "یک مفهوم سخت را ساده و مرحله‌ای یاد بگیر": "Learn a hard concept simply, step by step",
    "ساخت آزمون و تمرین": "Build a quiz and practice",
    "از هر متن، سؤال استاندارد با پاسخ بساز": "Turn any text into standard questions with answers",
    "خلاصه و جمع‌بندی": "Summary and key points",
    "نکته‌های کلیدی برای مرور شب امتحان": "Key points for exam-night review",
    "برنامهٔ مطالعه": "Study plan",
    "برنامهٔ هفتگی متناسب با وقت و هدف تو": "A weekly plan that fits your time and goal",
    "فرمول‌ها با مثال": "Formulas with examples",
    "فرمول، کاربرد و حل نمونه در یک پاسخ": "Formula, use and a worked example in one answer",
    "زبان و ترجمه": "Language and translation",
    "ترجمهٔ دقیق، تحلیل گرامر و تمرین": "Accurate translation, grammar analysis and practice",
    "منابع از ۵۳۰ درس": "Sources from 530 lessons",
    "جست‌وجوی زندهٔ وب": "Live web search",
    "پاسخ ساختارمند": "Structured answer",
    "حل گام‌به‌گام": "Step-by-step solution",
    "خلاصه و آزمون": "Summary and quiz",
    "لنسیج ای ای ممکن است اشتباه کند؛ منابع را بررسی کن.": "Rahnama AI can make mistakes — check the sources.",
    "مهمان": "Guest",
    "بازگشت به سایت": "Back to the site",
    "گفتگوها": "Chats",
    "جست‌وجو در گفتگوها…": "Search chats…",
    "امروز": "Today",
    "دیروز": "Yesterday",
    "۷ روز گذشته": "Last 7 days",
    "قدیمی‌تر": "Older",
    "منابع وب + دانش سایت": "Web + site knowledge",
    "آنلاین": "Online",
    "در حال اتصال…": "Connecting…",
    "ارسال": "Send",
    "توقف": "Stop",
    "کپی": "Copy",
    "تکرار": "Retry",
    "ویرایش": "Edit",
    "خواندن": "Read aloud",
    "خروجی": "Export",
    "پایهٔ هشتم": "Grade 8"
  };

  var HREF = {
    "index.html": "Home",
    "jozve.html": "Notes",
    "exam.html": "Exams",
    "bank.html": "Question bank",
    "tools.html": "Tools",
    "ai-studio.html": "Rahnama AI",
    "ai.html": "Rahnama AI",
    "study-plan.html": "Study plan",
    "offline.html": "Offline",
    "profile.html": "Profile",
    "panel.html": "My panel",
    "login.html": "Sign in",
    "about.html": "About",
    "contact.html": "Contact",
    "donate.html": "Support",
    "privacy.html": "Privacy"
  };

  var originals = new WeakMap();
  var attrNodes = [];        /* عناصری که ویژگی‌هایشان ترجمه شده */
  var pageNodes = [];        /* گره‌های تغییرداده‌شده برای بازگردانی */
  var done = typeof WeakSet === "function" ? new WeakSet() : null;
  var trSeq = 0;
  var SKIP_TAG = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, NOSCRIPT: 1, SVG: 1, CANVAS: 1, IFRAME: 1 };
  var SKIP_SEL = ".notranslate, [translate='no'], .msg-text, .chat-item, .md, .sug, .sb, #rhnToast";
  var ATTRS = ["placeholder", "aria-label", "title", "alt"];
  var MAX_NODES = 1600;

  function hash(s) { var x = 5381; for (var i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36); }
  function cached(key) { try { return localStorage.getItem("rhn:tr:en:" + key) || ""; } catch (e) { return ""; } }
  function cache(key, val) { try { localStorage.setItem("rhn:tr:en:" + key, val); } catch (e) { } }
  function hasFa(s) { return /[\u0600-\u06FF]/.test(s) && (s.match(/[\u0600-\u06FF]/g) || []).length >= 2; }

  function lang() { try { return localStorage.getItem(KEY) === "en" ? "en" : "fa"; } catch (e) { return "fa"; } }
  function langObj(id) { return id === "en" ? LANGS[1] : LANGS[0]; }

  function revertPage() {
    pageNodes.forEach(function (o) { try { o.n.nodeValue = o.orig; } catch (e) { } });
    pageNodes = [];
  }

  /* همهٔ گره‌های متنی قابل ترجمه در کل صفحه (به‌جز متن‌های کد و ویرایشگرها) */
  function collectNodes() {
    var out = [];
    var w = D.createTreeWalker(D.body || H, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) {
      var raw = n.nodeValue || "";
      var core = raw.replace(/\s+/g, " ").trim();
      if (core.length < 2) continue;
      var p = n.parentElement;
      if (!p) continue;
      if (SKIP_TAG[p.tagName]) continue;
      if (p.closest && p.closest(SKIP_SEL)) continue;
      if (done && done.has(n)) continue;
      if (!hasFa(core)) continue;
      if (T[core]) {
        pushTr(n, raw, T[core]);
        if (done) done.add(n);
        continue;
      }
      out.push({ n: n, raw: raw, core: core });
      if (out.length >= MAX_NODES) break;
    }
    return out;
  }

  /* عناصری که جانشین/عنوان/برچسب فارسی دارند */
  function collectAttrs() {
    var out = [];
    var all = D.querySelectorAll("[placeholder], [aria-label], [title], [alt]");
    for (var i = 0; i < all.length && out.length < 400; i++) {
      var el = all[i];
      if (el.closest && el.closest(SKIP_SEL)) continue;
      for (var k = 0; k < ATTRS.length; k++) {
        var a = ATTRS[k], v = el.getAttribute(a);
        if (!v) continue;
        var core = v.replace(/\s+/g, " ").trim();
        if (!hasFa(core) || core.length < 2) continue;
        if (el.getAttribute("data-tr-" + a) === core) continue;
        if (T[core]) { setAttrTr(el, a, core, T[core]); continue; }
        out.push({ el: el, attr: a, core: core });
      }
    }
    return out;
  }
  function setAttrTr(el, a, from, to) {
    if (attrNodes.indexOf(el) < 0) attrNodes.push(el);
    if (!originals.has(el)) originals.set(el, {});
    var o = originals.get(el);
    if (o["a:" + a] == null) o["a:" + a] = el.getAttribute(a);
    el.setAttribute(a, to);
    el.setAttribute("data-tr-" + a, from);
  }

  function pushTr(n, raw, val) {
    var m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
    var pre = m ? m[1] : "", post = m ? m[3] : "";
    pageNodes.push({ n: n, orig: raw });
    n.nodeValue = pre + val + post;
  }

  function toast(msg) {
    var t = D.getElementById("rhnToast");
    if (!t) {
      t = D.createElement("div");
      t.id = "rhnToast";
      t.className = "rhn-toast";
      (D.body || H).appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(t.__tm);
    t.__tm = setTimeout(function () { t.classList.remove("on"); }, 3200);
  }

  /* ══════════════════════════════════════════════════════════════════
     صف ترجمه: هر متنی که تازه پیدا شود به صف می‌رود و دسته‌دسته (۶۰تایی)
     به /api/translate فرستاده می‌شود. تغییرهای DOM صف را عوض نمی‌کنند و
     پاسخ‌های در راه را باطل نمی‌کنند (پیش‌تر هر تغییر کوچک در صفحه،
     ترجمهٔ در جریان را دور می‌ریخت و هیچ‌وقت اعمال نمی‌شد).
     ══════════════════════════════════════════════════════════════════ */
  var queue = [];
  var queued = typeof WeakSet === "function" ? new WeakSet() : null;
  var pumping = false;
  var gen = 0;                    /* با هر تغییر زبان +۱ می‌شود */
  var retries = 0;

  function enqueue(nav, attrs, title, titleKey, needTitle) {
    nav.forEach(function (it) {
      var key = hash(it.core);
      var hit = cached(key);
      if (hit) { pushTr(it.n, it.raw, hit); if (done) done.add(it.n); return; }
      if (queued && queued.has(it.n)) return;
      if (queued) queued.add(it.n);
      queue.push({ type: "n", n: it.n, raw: it.raw, core: it.core, key: key });
    });
    attrs.forEach(function (at) {
      var key = hash(at.core);
      var hit = cached(key);
      if (hit) { setAttrTr(at.el, at.attr, at.core, hit); return; }
      if (!at.el.__rhnQ) at.el.__rhnQ = {};
      if (at.el.__rhnQ[at.attr + ":" + at.core]) return;
      at.el.__rhnQ[at.attr + ":" + at.core] = 1;
      queue.push({ type: "a", el: at.el, attr: at.attr, core: at.core, key: key });
    });
    if (needTitle) {
      if (!D.__rhnTQ) { D.__rhnTQ = true; queue.push({ type: "t", core: title, key: titleKey }); }
    }
  }

  var inflight = 0;
  var MAXPAR = 4;                 /* چند درخواست هم‌زمان؛ هر دسته ~۲۰ متن است */
  var BATCH = 20;

  function applyOne(b2, j, i) {
    var tr = j.texts[i] || "";
    if (!tr || tr === b2.core) return;      /* ترجمه‌نشده: نه ذخیره، نه اعمال */
    cache(b2.key, tr);
    try {
      if (b2.type === "n") { if (b2.n.nodeValue && b2.n.nodeValue.trim() === b2.core) { pushTr(b2.n, b2.raw, tr); if (done) done.add(b2.n); } }
      else if (b2.type === "a") { if (b2.el.getAttribute(b2.attr) && b2.el.getAttribute(b2.attr).trim() === b2.core) setAttrTr(b2.el, b2.attr, b2.core, tr); }
      else if (b2.type === "t") { D.title = tr; }
    } catch (e) { }
  }

  function pump() {
    if (lang() !== "en") { queue = []; return; }
    while (inflight < MAXPAR && queue.length) {
      var myGen = gen;
      var batch = queue.splice(0, BATCH);
      inflight++;
      (function (batch, myGen) {
        fetch("/api/translate", {
          method: "POST", credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ texts: batch.map(function (b2) { return b2.core; }), to: "en" })
        }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
          inflight--;
          if (myGen !== gen) return;
          if (!j || !Array.isArray(j.texts)) {
            retries++;
            if (retries < 6) { queue = batch.concat(queue); setTimeout(pump, 1500 * Math.min(retries, 4)); }
            return;
          }
          retries = 0;
          batch.forEach(function (b2, i) { applyOne(b2, j, i); });
          setTimeout(pump, 20);
        }).catch(function () {
          inflight--;
          if (myGen !== gen) return;
          retries++;
          if (retries < 6) { queue = batch.concat(queue); setTimeout(pump, 1500 * Math.min(retries, 4)); }
        });
      })(batch, myGen);
    }
  }

  function translatePage(id) {
    if (id !== "en") return;
    var nav = collectNodes();
    var attrs = collectAttrs();
    var title = D.title || "";
    var titleHasFa = hasFa(title);
    var titleKey = titleHasFa ? hash("T:" + title) : "";
    var titleHit = titleHasFa ? cached(titleKey) : "";
    if (titleHit) { D.title = titleHit; titleHasFa = false; }
    enqueue(nav, attrs, title, titleKey, titleHasFa && !cached(titleKey));
    pump();
  }

  /* وقتی اسکریپت‌های سایت محتوای تازه می‌سازند، همان هم انگلیسی شود */
  var mo = null;
  function startObserver() {
    if (mo || !W.MutationObserver) return;
    var timer = null;
    mo = new MutationObserver(function () {
      if (lang() !== "en") return;
      clearTimeout(timer);
      timer = setTimeout(function () { translatePage("en"); }, 450);
    });
    try { mo.observe(D.body || H, { childList: true, subtree: true }); } catch (e) { }
  }

  function apply() {
    var id = lang(), L = langObj(id);
    H.lang = id;
    H.dir = L.dir;
    H.setAttribute("data-rhn-lang", id);
    try { D.body.classList.toggle("rhn-ltr", id === "en"); } catch (e) { }
    try { D.body.classList.toggle("rhn-en", id === "en"); } catch (e) { }

    /* بازگردانی تغییرهای قبلی */
    pageNodes.forEach(function (o) { try { o.n.nodeValue = o.orig; } catch (e) { } });
    pageNodes = [];
    attrNodes.forEach(function (el) {
      var o = originals.get(el);
      if (o) { ATTRS.forEach(function (a) { if (o["a:" + a] != null) el.setAttribute(a, o["a:" + a]); el.removeAttribute("data-tr-" + a); }); }
    });
    attrNodes = [];
    if (done) done = new WeakSet();
    originals = new WeakMap();
    queue = []; if (queued) queued = new WeakSet(); pumping = false; inflight = 0; retries = 0;
    gen++; trSeq++; D.__rhnTQ = false;
    try { document.querySelectorAll('[data-tr-placeholder],[data-tr-aria-label],[data-tr-title],[data-tr-alt]').forEach(function (el) { el.removeAttribute('data-tr-placeholder'); el.removeAttribute('data-tr-aria-label'); el.removeAttribute('data-tr-title'); el.removeAttribute('data-tr-alt'); }); } catch (e) { }

    var btn = D.getElementById("rhnLang");
    if (btn) {
      btn.textContent = L.short;
      var al = id === "en" ? "Switch to Persian" : "Switch to English";
      btn.setAttribute("aria-label", al); btn.title = al;
    }

    if (id !== "en") { if (origTitle != null) D.title = origTitle; document.dispatchEvent(new CustomEvent("rhn:lang", { detail: { lang: id } })); return; }

    /* ۱) همان لحظه: عبارت‌های پرتکرار + همهٔ متن‌های ذخیره‌شده */
    collectNodes(); collectAttrs();
    /* ۲) بقیه از سرویس، دسته‌دسته */
    translatePage("en");
    document.dispatchEvent(new CustomEvent("rhn:lang", { detail: { lang: id } }));
  }

  var origTitle = null;

  function setLang(id, quiet) {
    id = id === "en" ? "en" : "fa";
    try { localStorage.setItem(KEY, id); } catch (e) { }
    apply();
    if (!quiet) toast(id === "en" ? "The whole site is now in English." : "زبان سایت فارسی شد.");
  }

  function cycle() { setLang(lang() === "en" ? "fa" : "en"); }

  function ensureBtn() {
    var existing = D.getElementById("rhnLang");
    if (existing) {
      if (!existing.__rhnBound) {
        existing.__rhnBound = true;
        existing.addEventListener("click", function (e) { e.preventDefault(); cycle(); });
      }
      return;
    }
    var host = D.querySelector(".header-nav") || D.querySelector(".header-inner") || D.querySelector(".topbar");
    if (!host) return;
    var b = D.createElement("button");
    b.id = "rhnLang";
    b.type = "button";
    b.className = "rhn-lang";
    b.textContent = langObj(lang()).short;
    b.addEventListener("click", function (e) { e.preventDefault(); cycle(); });
    var ref = host.querySelector("#themeBtn") || host.querySelector(".tb-spacer") || host.firstChild;
    host.insertBefore(b, ref);
  }

  function boot() {
    if (D.title) origTitle = D.title;
    loadDict();
    apply();
    ensureBtn();
    [300, 900, 2000].forEach(function (ms) { setTimeout(ensureBtn, ms); });
    startObserver();
  }

  /* واژه‌نامهٔ آمادهٔ رابط (assets/ui-en.json): پرتکرارترین عبارت‌های سایت را
     بدون هیچ درخواست شبکه‌ای و حتی وقتی سرویس ترجمه در دسترس نیست انگلیسی می‌کند. */
  var dictLoaded = false;
  function loadDict() {
    if (dictLoaded) return;
    dictLoaded = true;
    try {
      fetch("assets/ui-en.json", { cache: "force-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j) return;
        Object.keys(j).forEach(function (k) { if (!T[k]) T[k] = j[k]; });
        if (lang() === "en") {
          /* متن‌های تازه‌یافته را با واژه‌نامه ترجمه کن */
          collectNodes(); collectAttrs();
        }
      }).catch(function () { });
    } catch (e) { }
  }

  W.rhnLang = { get: lang, set: setLang, cycle: cycle, apply: apply, translate: function () { translatePage(lang()); } };
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
