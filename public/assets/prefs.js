/* ==========================================================================
   رهنما — موتور گزینه‌های سایت (prefs.js)
   --------------------------------------------------------------------------
   یک لایهٔ ترجیحات سراسری که روی «هر» صفحه اجرا می‌شود و ظاهر/رفتار سایت را
   با همان انتخاب‌های کاربر هم‌آهنگ می‌کند. همه چیز در localStorage می‌ماند و
   هیچ داده‌ای به سرور نمی‌رود.

   برای افزودن گزینهٔ تازه فقط یک ردیف به SCHEMA اضافه کن و در prefs.css
   (یا در همین فایل، بخش applyExtra) به آن واکنش بده. صفحهٔ options.html
   خودش از همین SCHEMA واسط کاربری می‌سازد، پس هیچ‌جای دیگری تغییر لازم نیست.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window, KEY = "rahnama.prefs.v1";
  if (W.RP && W.RP.__ready) return;
  var H = D.documentElement;

  /* ---------------------------------------------------------------- پیش‌فرض‌ها */
  var DEFAULT = {
    theme: "auto",    /* پوسته */
    fs: 100,          /* اندازهٔ متن (درصد) */
    lh: 200,          /* ارتفاع خط (درصد) */
    font: "system",   /* قلم */
    accent: "",       /* رنگ لهجهٔ دلخواه */
    radius: "normal", /* گردی گوشه‌ها */
    readw: 74,        /* عرض ستون خواندن (ch) */
    compact: false,   /* حالت جمع‌وجور */
    contrast: false,  /* تضاد بالا */
    motion: "auto",   /* حرکت‌ها */
    focus: false,     /* حالت تمرکز (پنهان‌کردن حاشیه‌ها) */
    ruler: false,     /* خط‌کش خواندن */
    autoNight: false, /* شب خودکار */
    nightFrom: 20,
    nightTo: 7,
    sticky: true,     /* نوار بالا چسبان */
    digits: "auto",   /* رقم‌ها: auto | fa | en */
    smooth: true,     /* اسکرول نرم */
    cards: "md",      /* اندازهٔ کارت‌ها */
    links: false,     /* زیرِ پیوندها خط بکش */
    sound: false,     /* صدای کلیک */
    imgDim: true,     /* تیره‌کردن تصویر در شب */
    hideFooter: false,
    bigTouch: false,  /* دکمه‌های بزرگ‌تر لمسی */
    motionCareful: true,
    saveFlash: true,  /* تشویق هنگام ثبت */
    announce: true    /* اعلان مرورگر */
  };

  /* -------------------------------------------------------------------- اسکیما */
  /* هر ردیف: id، برچسب، گروه، نوع، توضیح، مقادیر */
  var SCHEMA = [
    { id: "fs", g: "خواندن", t: "range", label: "اندازهٔ متن", min: 85, max: 135, step: 5, suffix: "٪", hint: "برای چشم‌های خسته یا صفحهٔ کوچک." },
    { id: "lh", g: "خواندن", t: "range", label: "فاصلهٔ خطوط", min: 150, max: 260, step: 10, suffix: "٪", hint: "فاصلهٔ بیشتر، خواندنِ متن‌های بلند را آسان‌تر می‌کند." },
    { id: "readw", g: "خواندن", t: "range", label: "پهنای ستون متن", min: 58, max: 96, step: 2, suffix: "ch", hint: "باریک‌تر = چشم راحت‌تر روی خط می‌ماند." },
    { id: "font", g: "خواندن", t: "select", label: "قلم", opts: [["system", "پیش‌فرض"], ["serif", "کتابی (سریف)"], ["mono", "تک‌عرض"], ["wide", "درشت‌نما"]], hint: "اگر قلم سیستم‌ات را دوست نداری." },
    { id: "cards", g: "خواندن", t: "select", label: "اندازهٔ کارت‌ها", opts: [["sm", "کوچک"], ["md", "معمولی"], ["lg", "بزرگ"]] },
    { id: "links", g: "خواندن", t: "check", label: "زیر پیوندها خط بکش", hint: "برای تشخیص آسان‌تر پیوندها." },

    { id: "theme", g: "ظاهر", t: "select", label: "پوسته", opts: [["auto", "خودکار"], ["light", "روشن"], ["dark", "تیره"]], hint: "حالت پرونده‌ای سایت را بازنویسی می‌کند.", __external: true },
    { id: "accent", g: "ظاهر", t: "color", label: "رنگ لهجه", hint: "دکمه‌ها، نشان‌ها و پیوندهای فعال." },
    { id: "radius", g: "ظاهر", t: "select", label: "گردی گوشه‌ها", opts: [["sharp", "تیز"], ["normal", "معمولی"], ["soft", "نرم"]] },
    { id: "contrast", g: "ظاهر", t: "check", label: "تضاد بالا", hint: "متن پررنگ‌تر و مرزهای واضح‌تر." },
    { id: "compact", g: "ظاهر", t: "check", label: "حالت جمع‌وجور", hint: "فاصله‌های کمتر؛ محتوای بیشتر روی صفحه." },
    { id: "sticky", g: "ظاهر", t: "check", label: "نوار بالا چسبان" },
    { id: "links2", g: "ظاهر", t: "spacer" },

    { id: "motion", g: "حرکت و صدا", t: "select", label: "حرکت‌ها", opts: [["auto", "خودکار"], ["on", "همیشه"], ["off", "خاموش"]] },
    { id: "smooth", g: "حرکت و صدا", t: "check", label: "اسکرول نرم" },
    { id: "sound", g: "حرکت و صدا", t: "check", label: "صدای کلیک", hint: "بازخورد صوتی کوتاه روی دکمه‌ها." },
    { id: "announce", g: "حرکت و صدا", t: "check", label: "اعلان مرورگر", hint: "برای یادآورهای مطالعه و زمان‌بندی؛ اجازهٔ مرورگر لازم است." },

    { id: "focus", g: "تمرکز", t: "check", label: "حالت تمرکز", hint: "حاشیه‌ها، پانویس و منوهای شناور پنهان می‌شوند." },
    { id: "ruler", g: "تمرکز", t: "check", label: "خط‌کش خواندن", hint: "نواری که خط جاری را دنبال می‌کند." },
    { id: "hideFooter", g: "تمرکز", t: "check", label: "پنهان‌کردن پانویس" },
    { id: "autoNight", g: "تمرکز", t: "check", label: "شبِ خودکار", hint: "در بازهٔ زمانی زیر خودش تیره می‌شود." },
    { id: "nightFrom", g: "تمرکز", t: "hour", label: "شب از ساعت", min: 0, max: 23 },
    { id: "nightTo", g: "تمرکز", t: "hour", label: "تا ساعت", min: 0, max: 23 },

    { id: "digits", g: "دسترس‌پذیری", t: "select", label: "رقم‌ها", opts: [["auto", "خودکار"], ["fa", "فارسی (۱۲۳)"], ["en", "لاتین (123)"]] },
    { id: "bigTouch", g: "دسترس‌پذیری", t: "check", label: "دکمه‌های بزرگ‌تر", hint: "برای لمس با انگشت یا صفحهٔ لمسی." },
    { id: "motionCareful", g: "دسترس‌پذیری", t: "check", label: "احترام به تنظیم کاهش حرکت سیستم" }
  ];

  /* --------------------------------------------------------------- پیش‌تنظیم‌ها */
  var PRESETS = [
    { id: "balanced", name: "متعادل", desc: "حالت پیشنهادی برای بیشتر کاربران.", v: {} },
    { id: "eyes", name: "چشم‌راحت", desc: "متن درشت، خطوط بازتر، تضاد بالا.", v: { fs: 115, lh: 230, contrast: true, cards: "lg", links: true } },
    { id: "cram", name: "شبِ امتحان", desc: "جمع‌وجور و پرحجم برای مرور سریع.", v: { fs: 92, lh: 170, compact: true, cards: "sm", motion: "off" } },
    { id: "calm", name: "آرام", desc: "بدون حرکت و صدا، فقط متن.", v: { motion: "off", sound: false, focus: true, smooth: false, accent: "#2f855a" } },
    { id: "nightowl", name: "شب‌زنده", desc: "تیره با شبِ خودکار و تصویرهای کم‌نور.", v: { autoNight: true, theme: "dark", imgDim: true, accent: "#8b7cff" } },
    { id: "teacher", name: "دبیر", desc: "برای نمایش روی ویدئوپروژکتور کلاس.", v: { fs: 125, lh: 215, contrast: true, bigTouch: true, sticky: true, hideFooter: true } }
  ];

  /* ------------------------------------------------------------------ ذخیره/خواندن */
  function load() {
    var o = {}, raw = null;
    try { raw = W.localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (raw) { try { o = JSON.parse(raw) || {}; } catch (e) { o = {}; } }
    var v = {};
    for (var k in DEFAULT) v[k] = (k in o) ? o[k] : DEFAULT[k];
    return v;
  }
  var V = load();

  function save() {
    try { W.localStorage.setItem(KEY, JSON.stringify(V)); } catch (e) { /* حافظهٔ خصوصی */ }
  }

  /* -------------------------------------------------------------------- اعمال */
  function num(x, d) { var n = parseInt(x, 10); return isNaN(n) ? d : n; }

  /* بازهٔ شب (برای شبِ خودکار و نشانهٔ data-rp-night) */
  function nightNow() {
    var h = new Date().getHours(), a = num(V.nightFrom, 20), b = num(V.nightTo, 7);
    return a <= b ? (h >= a && h < b) : (h >= a || h < b);
  }
  function preferDark() {
    try { return !!(W.matchMedia && W.matchMedia("(prefers-color-scheme: dark)").matches); } catch (e) { return false; }
  }
  /* پوسته: با تنظیم «خودکار» از شبِ خودکار وگرنه از سلیقهٔ سیستم پیروی می‌کند.
     نتیجه در کلید مشترک g8:theme هم نوشته می‌شود تا دکمهٔ روشن/تیرهٔ سربرگ
     و این موتور هرگز با هم نجنگند. */
  function applyTheme() {
    /* اگر استودیوی ظاهر (r15) فعال است، حالت روشن/تیره فقط با انتخاب
       کاربر تعیین می‌شود؛ حالت تیرهٔ سیستم‌عامل نباید سایت را تیره کند. */
    if (W.__r15Mode) { H.setAttribute("data-theme", W.__r15Mode); return; }
    var t = V.theme || "auto", dark;
    if (t === "auto") dark = V.autoNight ? nightNow() : preferDark();
    else dark = t === "dark";
    H.setAttribute("data-theme", dark ? "dark" : "light");
    H.setAttribute("data-rp-theme", t);
    try { W.localStorage.setItem("g8:theme", dark ? "dark" : "light"); } catch (e) { }
  }
  /* اگر کاربر دکمهٔ روشن/تیرهٔ سربرگ را زد، انتخابش را به گزینهٔ پوسته منتقل کن */
  function watchToggle() {
    D.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-theme-toggle]") : null;
      if (!b) return;
      setTimeout(function () {
        var now = H.getAttribute("data-theme") === "dark" ? "dark" : "light";
        if (V.theme !== now) { V.theme = now; save(); }
        applyTheme();
      }, 0);
    }, true);
  }

  function apply() {
    var r = H.style;

    /* اندازهٔ متن و خط — هم روی ریشه هم روی کادرهای متن */
    r.setProperty("--rp-fs", (num(V.fs, 100) / 100) + "rem");
    r.setProperty("--rp-lh", (num(V.lh, 200) / 100));
    r.setProperty("--rp-readw", num(V.readw, 74) + "ch");
    if (num(V.fs, 100) !== 100) H.style.fontSize = (num(V.fs, 100) / 100 * 100) + "%";
    else r.removeProperty("font-size");

    /* رنگ لهجه */
    if (V.accent) { r.setProperty("--brand", V.accent); r.setProperty("--rp-accent", V.accent); }
    else { r.removeProperty("--brand"); r.removeProperty("--rp-accent"); }

    /* قلم */
    if (V.font === "serif") r.setProperty("--rp-font", '"Vazirmatn", "Noto Naskh Arabic", "Iranian Sans", serif');
    else if (V.font === "mono") r.setProperty("--rp-font", '"Cascadia Mono", "Consolas", "Courier New", ui-monospace, monospace');
    else if (V.font === "wide") r.setProperty("--rp-font", '"Vazirmatn", "Tahoma", "Segoe UI", sans-serif');
    else r.removeProperty("--rp-font");

    /* نشانه‌های وضعیت — CSS از همین‌ها می‌خواند */
    var flags = ["compact", "contrast", "focus", "ruler", "hideFooter", "bigTouch", "links", "sticky", "imgDim"];
    flags.forEach(function (f) { H.setAttribute("data-rp-" + f.toLowerCase(), (V[f] ? "1" : "0")); });
    H.setAttribute("data-rp-radius", V.radius || "normal");
    H.setAttribute("data-rp-cards", V.cards || "md");
    H.setAttribute("data-rp-motion", reduceMotion() ? "off" : (V.motion === "on" ? "on" : "auto"));
    H.setAttribute("data-rp-digits", V.digits || "auto");
    H.setAttribute("data-rp-smooth", V.smooth ? "1" : "0");
    H.setAttribute("data-rp-night", nightNow() ? "1" : "0");
    applyTheme();
    applySound();
    applyRuler();
    digits(function () { });
    try {
      D.documentElement.style.scrollBehavior = V.smooth ? "smooth" : "auto";
      D.body && (D.body.style.scrollBehavior = V.smooth ? "smooth" : "auto");
    } catch (e) { }
  }

  function reduceMotion() {
    if (V.motion === "off") return true;
    if (V.motion === "on") return false;
    if (!V.motionCareful) return false;
    try { return W.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }

  /* ------------------------------------------------------------------- خط‌کش */
  var rulerEl = null;
  function applyRuler() {
    if (!V.ruler) { if (rulerEl && rulerEl.parentNode) rulerEl.parentNode.removeChild(rulerEl); rulerEl = null; hideRuler(); return; }
    if (rulerEl) return;
    rulerEl = D.createElement("div");
    rulerEl.className = "rp-ruler";
    rulerEl.setAttribute("aria-hidden", "true");
    (D.body || D.documentElement).appendChild(rulerEl);
    D.addEventListener("mousemove", moveRuler, { passive: true });
  }
  function moveRuler(e) {
    if (!rulerEl) return;
    rulerEl.style.opacity = "1";
    rulerEl.style.transform = "translateY(" + Math.max(0, e.clientY - 16) + "px)";
  }
  function hideRuler() { if (rulerEl) rulerEl.style.opacity = "0"; }

  /* --------------------------------------------------------------------- صدا */
  var AC = null;
  function applySound() {
    if (D.__rpSound) return; D.__rpSound = 1;
    D.addEventListener("click", function (e) {
      if (!V.sound) return;
      var t = e.target && e.target.closest ? e.target.closest("button, .ow-btn, a.header-nav a, .dk-menu a") : null;
      if (!t) return;
      try {
        AC = AC || new (W.AudioContext || W.webkitAudioContext)();
        var o = AC.createOscillator(), g = AC.createGain();
        o.type = "sine"; o.frequency.value = 620;
        g.gain.setValueAtTime(0.0001, AC.currentTime);
        g.gain.exponentialRampToValueAtTime(0.06, AC.currentTime + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.12);
        o.connect(g); g.connect(AC.destination);
        o.start(); o.stop(AC.currentTime + 0.13);
      } catch (err) { /* مرورگر اجازه نداد */ }
    }, true);
  }

  /* ------------------------------------------------------------------ رقم‌ها */
  var FAST = "۰۱۲۳۴۵۶۷۸۹";
  function faDigits(s) { return String(s).replace(/[0-9]/g, function (d) { return FAST[+d]; }); }
  function enDigits(s) { return String(s).replace(/[۰-۹٠-٩]/g, function (d) { var i = FAST.indexOf(d); return i < 0 ? "0" : String(i); }); }
  function toDigits(txt) { return V.digits === "fa" ? faDigits(txt) : (V.digits === "en" ? enDigits(txt) : txt); }

  var SKIP = { INPUT: 1, TEXTAREA: 1, SELECT: 1, SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, OPTION: 1 };
  function convertNode(root) {
    if (V.digits === "auto") return;
    var walker;
    try { walker = D.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false); } catch (e) { return; }
    var n, list = [];
    while ((n = walker.nextNode())) {
      var p = n.parentNode;
      if (!p || SKIP[p.nodeName] || (p.closest && p.closest("[data-rp-nodigits]"))) continue;
      if (/[0-9۰-۹]/.test(n.nodeValue)) list.push(n);
    }
    list.forEach(function (t) {
      var v = V.digits === "fa" ? faDigits(t.nodeValue) : enDigits(t.nodeValue);
      if (v !== t.nodeValue) t.nodeValue = v;
    });
  }
  var dTimer = null;
  function digits(root) {
    if (V.digits === "auto") return;
    if (dTimer) clearTimeout(dTimer);
    dTimer = setTimeout(function () { try { convertNode(root || D.body || H); } catch (e) { } }, 60);
  }
  function watchDigits() {
    if (!W.MutationObserver || D.__rpMo) return; D.__rpMo = 1;
    var mo = new W.MutationObserver(function (recs) {
      if (V.digits === "auto") return;
      for (var i = 0; i < recs.length; i++) {
        var added = recs[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          if (added[j].nodeType === 3 || added[j].nodeType === 1) digits(added[j]);
        }
      }
    });
    mo.observe(D.documentElement, { childList: true, subtree: true });
  }

  /* ------------------------------------------------------------------ اعلان‌ها */
  function askNotify(ok) {
    try {
      if (!W.Notification) return ok && ok(false);
      if (Notification.permission === "granted") return ok && ok(true);
      Notification.requestPermission().then(function (p) { ok && ok(p === "granted"); });
    } catch (e) { ok && ok(false); }
  }
  function notify(title, body) {
    try { if (W.Notification && Notification.permission === "granted") new Notification(title, { body: body || "", icon: "/assets/icon.svg" }); } catch (e) { }
  }

  /* ------------------------------------------------------------------ چرخهٔ شب */
  function tick() {
    var n = nightNow();
    if ((n ? "1" : "0") !== H.getAttribute("data-rp-night")) { H.setAttribute("data-rp-night", n ? "1" : "0"); if ((V.theme || "auto") === "auto") applyTheme(); }
  }
  setInterval(tick, 60000);

  /* ---------------------------------------------------------------------- API */
  function set(k, v, quiet) {
    V[k] = v; save(); apply();
    if (!quiet) { try { W.dispatchEvent(new CustomEvent("rp:change", { detail: { key: k, value: v, all: V } })); } catch (e) { } }
  }
  function reset() { V = JSON.parse(JSON.stringify(DEFAULT)); save(); apply(); }
  function usePreset(id) {
    var p = PRESETS.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    V = JSON.parse(JSON.stringify(DEFAULT));
    for (var k in p.v) V[k] = p.v[k];
    save(); apply();
  }
  function exportJSON() { return JSON.stringify(V, null, 2); }
  function importJSON(txt) {
    try {
      var o = JSON.parse(txt), n = 0;
      for (var k in DEFAULT) if (k in o) { V[k] = o[k]; n++; }
      save(); apply(); return n;
    } catch (e) { return -1; }
  }

  W.RP = {
    __ready: true, SCHEMA: SCHEMA, PRESETS: PRESETS, DEFAULT: DEFAULT,
    get: function (k) { return k ? V[k] : V; },
    set: set, reset: reset, preset: usePreset, exportJSON: exportJSON, importJSON: importJSON,
    apply: apply, fa: faDigits, en: enDigits, toDigits: toDigits, notify: notify, askNotify: askNotify,
    reduceMotion: reduceMotion, theme: function (t) { set("theme", t); }, flash: flash,
    nightNow: nightNow, preferDark: preferDark, keyboard: true
  };

  apply();
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", function () { apply(); watchDigits(); });
  else { try { watchDigits(); digits(); } catch (e) { } }

  watchToggle();

  /* ------------------------------------------------- میان‌بُرهای صفحه‌کلید */
  D.addEventListener("keydown", function (e) {
    if (!e.altKey || e.ctrlKey || e.metaKey) return;
    var k = String(e.key || "").toLowerCase();
    /* Alt+P — گزینه‌های سایت */
    if (k === "p" || k === "پ") { e.preventDefault(); location.href = "options.html"; return; }
    /* Alt+T — روشن/تیره */
    if (k === "t" || k === "ت") {
      e.preventDefault();
      var b = D.querySelector("[data-theme-toggle]");
      if (b) b.click(); else set("theme", H.getAttribute("data-theme") === "dark" ? "light" : "dark");
      return;
    }
    /* Alt+R — خط‌کش خواندن */
    if (k === "r" || k === "ر") { e.preventDefault(); set("ruler", !V.ruler); flash("خط‌کش خواندن " + (V.ruler ? "روشن" : "خاموش")); return; }
    /* Alt+F — حالت تمرکز */
    if (k === "f" || k === "ف") { e.preventDefault(); set("focus", !V.focus); flash("حالت تمرکز " + (V.focus ? "روشن" : "خاموش")); return; }
    /* Alt+D — رقم‌های فارسی */
    if (k === "d" || k === "د") { e.preventDefault(); set("digits", V.digits === "fa" ? "auto" : "fa"); flash("رقم‌ها: " + (V.digits === "fa" ? "فارسی" : "خودکار")); return; }
  });

  /* پیام کوتاه روی صفحه برای میان‌بُرها */
  var flashEl = null, flashT = null;
  function flash(msg) {
    try {
      if (!flashEl) {
        flashEl = D.createElement("div");
        flashEl.setAttribute("role", "status");
        flashEl.style.cssText = "position:fixed;inset-block-end:84px;inset-inline-start:50%;transform:translateX(50%);z-index:9998;" +
          "background:rgba(20,22,40,.92);color:#fff;padding:9px 16px;border-radius:999px;font-size:.86rem;" +
          "pointer-events:none;transition:opacity .25s ease";
        (D.body || H).appendChild(flashEl);
      }
      flashEl.textContent = msg; flashEl.style.opacity = "1";
      if (flashT) clearTimeout(flashT);
      flashT = setTimeout(function () { if (flashEl) flashEl.style.opacity = "0"; }, 1600);
    } catch (e) { }
  }
})();
