/* ============================================================================
   i18n.js — گزینهٔ تغییر زبان سایت رهنما
   رابط کاربری (منو، دکمه‌ها، استودیوی هوش) را به فارسی/انگلیسی/عربی می‌برد.
   درس‌ها و جزوه‌ها فارسی می‌مانند؛ زبان پاسخ دستیار هم با همین گزینه عوض می‌شود.
   ========================================================================== */
(function () {
  "use strict";
  if (window.__rhnI18n) return;
  window.__rhnI18n = true;

  var D = document, H = D.documentElement, W = window;
  var KEY = "rhn:lang";
  var LANGS = [
    { id: "fa", short: "فا", name: "فارسی", dir: "rtl" },
    { id: "en", short: "EN", name: "English", dir: "ltr" },
    { id: "ar", short: "ع", name: "العربية", dir: "rtl" }
  ];

  /* متن‌های ثابت رابط — کلید = متن فارسی فعلی */
  var T = {
    "خانه": ["Home", "الرئيسية"],
    "لنسیج ای ای": ["Lensij AI", "لنجيج ذكاء"],
    "کتاب‌ها": ["Books", "الكتب"],
    "امتحان": ["Exam", "الامتحان"],
    "جزوه‌ها": ["Notes", "الملخصات"],
    "ابزارها": ["Tools", "الأدوات"],
    "آفلاین": ["Offline", "دون اتصال"],
    "برنامه مطالعه": ["Study plan", "خطة الدراسة"],
    "بیشتر": ["More", "المزيد"],
    "ورود": ["Sign in", "تسجيل الدخول"],
    "پنل من": ["My panel", "لوحتي"],
    "کلاس مجازی": ["Virtual class", "الصف الافتراضي"],
    "جست‌وجو": ["Search", "بحث"],
    "دستیار هوشمند": ["AI assistant", "المساعد الذكي"],
    "شروع از ریاضی": ["Start with math", "ابدأ بالرياضيات"],
    "ورود به جزوه‌ها": ["Open the notes", "افتح الملخصات"],
    "بانک نمونه‌سؤال و مرور شب امتحان": ["Question bank & exam-night review", "بنك الأسئلة ومراجعة ليلة الامتحان"],
    "پرسش از دستیار هوشمند": ["Ask the AI assistant", "اسأل المساعد الذكي"],
    "کلاس مجازی": ["Virtual class", "الصف الافتراضي"],
    "کامل آنلاین": ["Fully online", "متصل بالكامل"],
    "حالت شب": ["Night mode", "الوضع الليلي"],
    "تنظیمات": ["Settings", "الإعدادات"],
    "چاپ": ["Print", "طباعة"],
    "بالا": ["Top", "أعلى"],

    /* استودیوی هوش */
    "گفتگوی تازه": ["New chat", "محادثة جديدة"],
    "چطور می‌توانم کمکت کنم؟": ["How can I help you?", "كيف يمكنني مساعدتك؟"],
    "درست، تمرین، خلاصه، برنامه یا پژوهش — بپرس و پاسخ گام‌به‌گام بگیر.": ["Homework, practice, summaries, planning or research — ask and get a step-by-step answer.", "الواجب، التدريب، الملخصات، التخطيط أو البحث — اسأل واحصل على إجابة خطوة بخطوة."],
    "توضیح قدم‌به‌قدم درس": ["Explain a lesson step by step", "اشرح درساً خطوة بخطوة"],
    "یک مفهوم سخت را ساده و مرحله‌ای یاد بگیر": ["Learn a hard concept simply, step by step", "تعلّم مفهوماً صعباً ببساطة وخطوة بخطوة"],
    "ساخت آزمون و تمرین": ["Build a quiz and practice", "أنشئ اختباراً وتدريباً"],
    "از هر متن، سؤال استاندارد با پاسخ بساز": ["Turn any text into standard questions with answers", "حوّل أي نص إلى أسئلة قياسية مع الإجابات"],
    "خلاصه و جمع‌بندی": ["Summary and key points", "الملخص والنقاط الأساسية"],
    "نکته‌های کلیدی برای مرور شب امتحان": ["Key points for exam-night review", "النقاط الأساسية لمراجعة ليلة الامتحان"],
    "برنامهٔ مطالعه": ["Study plan", "خطة الدراسة"],
    "برنامهٔ هفتگی متناسب با وقت و هدف تو": ["A weekly plan that fits your time and goal", "خطة أسبوعية تناسب وقتك وهدفك"],
    "فرمول‌ها با مثال": ["Formulas with examples", "الصيغ مع أمثلة"],
    "فرمول، کاربرد و حل نمونه در یک پاسخ": ["Formula, use and a worked example in one answer", "الصيغة والاستخدام ومثال محلول في إجابة واحدة"],
    "زبان و ترجمه": ["Language and translation", "اللغة والترجمة"],
    "ترجمهٔ دقیق، تحلیل گرامر و تمرین": ["Accurate translation, grammar analysis and practice", "ترجمة دقيقة وتحليل نحوي وتدريب"],
    "منابع از ۵۳۰ درس": ["Sources from 530 lessons", "مصادر من 530 درساً"],
    "جست‌وجوی زندهٔ وب": ["Live web search", "بحث حي على الويب"],
    "پاسخ ساختارمند": ["Structured answer", "إجابة منظمة"],
    "حل گام‌به‌گام": ["Step-by-step solution", "حل خطوة بخطوة"],
    "خلاصه و آزمون": ["Summary and quiz", "ملخص واختبار"],
    "پیامت را بنویس… (Enter برای ارسال، Shift+Enter خط تازه)": ["Write your message… (Enter to send, Shift+Enter for a new line)", "اكتب رسالتك… (Enter للإرسال، Shift+Enter لسطر جديد)"],
    "لنسیج ای ای ممکن است اشتباه کند؛ منابع را بررسی کن.": ["Lensij AI can make mistakes — check the sources.", "قد يخطئ لنجيج ذكاء — تحقق من المصادر."],
    "مهمان": ["Guest", "زائر"],
    "بازگشت به سایت": ["Back to the site", "العودة إلى الموقع"],
    "گفتگوها": ["Chats", "المحادثات"],
    "جست‌وجو در گفتگوها…": ["Search chats…", "ابحث في المحادثات…"],
    "امروز": ["Today", "اليوم"],
    "دیروز": ["Yesterday", "أمس"],
    "۷ روز گذشته": ["Last 7 days", "آخر 7 أيام"],
    "قدیمی‌تر": ["Older", "أقدم"],
    "منابع وب + دانش سایت": ["Web + site knowledge", "الويب + معرفة الموقع"],
    "آنلاین": ["Online", "متصل"],
    "در حال اتصال…": ["Connecting…", "جارٍ الاتصال…"],
    "ارسال": ["Send", "إرسال"],
    "توقف": ["Stop", "إيقاف"],
    "کپی": ["Copy", "نسخ"],
    "تکرار": ["Retry", "إعادة"],
    "ویرایش": ["Edit", "تعديل"],
    "خواندن": ["Read aloud", "قراءة"],
    "خروجی": ["Export", "تصدير"],
    "پایهٔ هشتم": ["Grade 8", "الصف الثامن"]
  };

  /* نگاشت مسیر لینک‌ها — مستقل از متن، برای همهٔ صفحه‌ها */
  var HREF = {
    "index.html": ["Home", "الرئيسية"],
    "jozve.html": ["Notes", "الملخصات"],
    "exam.html": ["Exams", "الامتحانات"],
    "bank.html": ["Question bank", "بنك الأسئلة"],
    "tools.html": ["Tools", "الأدوات"],
    "ai-studio.html": ["AI lab", "مختبر الذكاء"],
    "ai-studio.html": ["Lensij AI", "لنجيج ذكاء"],
    "ai.html": ["Lensij AI", "لنجيج ذكاء"],
    "study-plan.html": ["Study plan", "خطة الدراسة"],
    "offline.html": ["Offline", "دون اتصال"],
    "profile.html": ["Profile", "الملف"],
    "panel.html": ["My panel", "لوحتي"],
    "login.html": ["Sign in", "تسجيل الدخول"],
    "about.html": ["About", "حول"],
    "contact.html": ["Contact", "اتصال"],
    "donate.html": ["Support", "الدعم"],
    "privacy.html": ["Privacy", "الخصوصية"]
  };

  var originals = new WeakMap();
  var pageNodes = [];
  var trSeq = 0;
  var SKIP = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, OPTION: 1, SVG: 1, NOSCRIPT: 1 };

  function hash(s) {
    var x = 5381;
    for (var i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0;
    return (x >>> 0).toString(36);
  }
  function revertPage() {
    pageNodes.forEach(function (o) { try { o.n.nodeValue = o.orig; } catch (e) { } });
    pageNodes = [];
  }
  function collectNodes() {
    var roots = [
      document.querySelector("main"),
      document.querySelector(".site-header"),
      document.querySelector(".site-footer"),
      document.querySelector(".topbar")
    ].filter(Boolean);
    if (!roots.length) roots = [document.body];
    var out = [], seen = new Set();
    roots.forEach(function (root) {
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      var n;
      while ((n = walker.nextNode())) {
        if (seen.has(n)) continue;
        var p = n.parentElement;
        if (!p || SKIP[p.tagName]) continue;
        if (p.closest("[data-rhn-i18n], .notranslate, .msg-text, .chat-item, .sug, .sb, .md")) continue;
        var raw = n.nodeValue || "";
        var core = raw.trim();
        if (core.length < 4 || core.length > 500) continue;
        if (!/[\u0600-\u06FF]/.test(core)) continue;
        if ((core.match(/[\u0600-\u06FF]/g) || []).length < 3) continue;
        out.push(n); seen.add(n);
        if (out.length >= 140) break;
      }
    });
    return out;
  }
  function cached(lang, key) {
    try { return localStorage.getItem("rhn:tr:" + lang + ":" + key) || ""; } catch (e) { return ""; }
  }
  function cache(lang, key, val) {
    try { localStorage.setItem("rhn:tr:" + lang + ":" + key, val); } catch (e) { }
  }
  function translatePage(lang) {
    if (lang === "fa") return;
    var nodes = collectNodes();
    if (!nodes.length) return;
    var token = ++trSeq;
    var todo = [];
    nodes.forEach(function (n) {
      var raw = n.nodeValue || "";
      var m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
      if (!m) return;
      var core = m[2];
      if (!core) return;
      var hit = cached(lang, hash(core));
      if (hit) {
        pageNodes.push({ n: n, orig: raw });
        n.nodeValue = m[1] + hit + m[3];
      } else {
        todo.push({ n: n, pre: m[1], post: m[3], core: core, key: hash(core) });
      }
    });
    if (!todo.length) return;

    var index = 0;
    var failed = 0;
    toast(lang === "en" ? "Translating the page…" : "جارٍ ترجمة الصفحة…");
    function next() {
      if (token !== trSeq) return;
      if (index >= todo.length) {
        if (failed && !pageNodes.length) toast(lang === "en" ? "Auto-translation is unavailable right now." : "الترجمة التلقائية غير متاحة الآن.");
        return;
      }
      var batch = todo.slice(index, index + 40);
      index += batch.length;
      fetch("/api/translate", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts: batch.map(function (b) { return b.core; }), to: lang })
      }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (token !== trSeq) return;
        if (!j || !Array.isArray(j.texts)) { failed++; return next(); }
        batch.forEach(function (b, i) {
          var tr = j.texts[i] || b.core;
          pageNodes.push({ n: b.n, orig: b.pre + b.core + b.post });
          b.n.nodeValue = b.pre + tr + b.post;
          cache(lang, b.key, tr);
        });
        next();
      }).catch(function () { failed++; next(); });
    }
    next();
  }
  var ORIG_TITLE = D.title;
  var TITLE_MAP = {
    "index.html": ["Rahnama — Complete guides for grades 7, 8 & 9", "رهنما — ملخصات كاملة للصفوف 7 و8 و9"],
    "ai-studio.html": ["Lensij AI — your all-in-one assistant", "لنجيج ذكاء — مساعدك الشامل"],
    "jozve.html": ["Notes and lesson guides", "الملخصات وأدلة الدروس"]
  };

  function lang() {
    try { return localStorage.getItem(KEY) || "fa"; } catch (e) { return "fa"; }
  }
  function langObj(id) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].id === id) return LANGS[i];
    return LANGS[0];
  }
  function pick(id) { return id === "en" ? 0 : id === "ar" ? 1 : -1; }

  function setText(el, value) {
    if (!el) return;
    if (!originals.has(el)) originals.set(el, { text: el.textContent, ph: el.getAttribute("placeholder") });
    el.textContent = value;
  }
  function setPh(el, value) {
    if (!el) return;
    if (!originals.has(el)) originals.set(el, { text: el.textContent, ph: el.getAttribute("placeholder") });
    el.setAttribute("placeholder", value);
  }

  function apply() {
    var id = lang(), L = langObj(id), idx = pick(id);
    H.lang = id;
    H.dir = L.dir;
    H.setAttribute("data-rhn-lang", id);
    revertPage();
    try { document.body.classList.toggle("rhn-ltr", id === "en"); } catch (e) { }

    /* ۱) بازگردانی متن‌های قبلی */
    document.querySelectorAll("[data-rhn-i18n]").forEach(function (el) {
      var o = originals.get(el);
      if (o) {
        if (o.text != null) el.textContent = o.text;
        if (o.ph != null) el.setAttribute("placeholder", o.ph);
      }
      el.removeAttribute("data-rhn-i18n");
      originals.delete(el);
    });

    var btn = D.getElementById("rhnLang");
    if (btn) {
      btn.textContent = L.short;
      var al = id === "en" ? "Change language" : id === "ar" ? "تغيير اللغة" : "تغيير زبان";
      btn.setAttribute("aria-label", al); btn.title = al;
    }
    if (idx === -1) { document.title = ORIG_TITLE; return; }

    var scope = document.querySelectorAll(
      ".header-nav a, .site-footer a, .site-footer h4, .site-footer p, .header-inner .brand span, " +
      ".new-chat, .sb-sec, .sb-search input, .sb-links a, .tb-title, .welcome h1, .w-sub, .sug b, .sug p, " +
      ".cap, .w-caps span, .w-card b, .w-card span:not(.w-ico), .foot-note, .sb-user b, .btn, .tb-chip, .pn-quick a"
    );

    scope.forEach(function (el) {
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
        var ph = (el.getAttribute("placeholder") || "").replace(/\s+/g, " ").trim();
        if (T[ph]) {
          el.setAttribute("data-rhn-i18n", "1");
          setPh(el, T[ph][idx]);
        }
        return;
      }
      /* عناصری که آیکون یا ساختار داخلی دارند دست‌نخورده می‌مانند */
      if (el.children && el.children.length) return;
      var raw = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!raw) return;
      if (T[raw]) {
        el.setAttribute("data-rhn-i18n", "1");
        setText(el, T[raw][idx]);
        return;
      }
      if (el.tagName === "A" && el.getAttribute("href")) {
        var file = el.getAttribute("href").split("?")[0].split("#")[0].split("/").pop();
        if (HREF[file]) {
          el.setAttribute("data-rhn-i18n", "1");
          setText(el, HREF[file][idx]);
        }
      }
    });

    /* ۲) عنوان صفحه‌های اصلی */
    var titleMap = {
      "index.html": ["Rahnama — Complete guides for grades 7, 8 & 9", "رهنما — ملخصات كاملة للصفوف 7 و8 و9"],
      "ai-studio.html": ["Lensij AI — your all-in-one assistant", "لنجيج ذكاء — مساعدك الشامل"],
      "jozve.html": ["Notes and lesson guides", "الملخصات وأدلة الدروس"]
    };
    var f = location.pathname.split("/").pop() || "index.html";
    if (titleMap[f]) document.title = titleMap[f][idx];

    translatePage(id);

    var btn = D.getElementById("rhnLang");
    if (btn) {
      btn.textContent = L.short;
      btn.setAttribute("aria-label", id === "en" ? "Change language" : id === "ar" ? "تغيير اللغة" : "تغییر زبان");
      btn.title = btn.getAttribute("aria-label");
    }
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

  function setLang(id, quiet) {
    try { localStorage.setItem(KEY, id); } catch (e) { }
    apply();
    if (!quiet) {
      var msg = id === "en" ? "Interface language: English. Lessons stay in Persian."
        : id === "ar" ? "لغة الواجهة: العربية. الدروس تبقى بالفارسية."
          : "زبان سایت فارسی شد.";
      toast(msg);
    }
    document.dispatchEvent(new CustomEvent("rhn:lang", { detail: { lang: id } }));
  }

  function cycle() {
    var order = ["fa", "en", "ar"], i = order.indexOf(lang());
    setLang(order[(i + 1) % order.length]);
  }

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
    apply();
    ensureBtn();
    [300, 900, 2000].forEach(function (ms) { setTimeout(ensureBtn, ms); });
  }

  W.rhnLang = { get: lang, set: setLang, cycle: cycle, apply: apply };
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
