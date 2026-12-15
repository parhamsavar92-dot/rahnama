/* ==========================================================================
   رهنما — لایهٔ «گزینه‌های پیشرفته» (options-plus.js)
   --------------------------------------------------------------------------
   یک لایهٔ مستقل روی همهٔ صفحه‌های سایت:
     • ۴۰ گزینهٔ تازه (تایپوگرافی، پوسته، حرکت، مطالعه، صدا، دسترس‌پذیری، چیدمان)
     • پنل «ابزارهای مطالعه»: پومودورو، پیمایش خودکار، خواندن با صدا،
       ذخیرهٔ صفحه و آمار روزانه
     • نوار پیشرفت مطالعه، زمان تقریبی خواندن، برجسته‌سازی پاراگراف،
       خواندن بایونیک و راهنمای میان‌بُرها

   همه‌چیز فقط در localStorage همین مرورگر می‌ماند و هیچ داده‌ای به سرور نمی‌رود.
   این فایل به prefs.js وابسته نیست و اگر آن هم نبود کار می‌کند.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  if (W.OPL && W.OPL.__ready) return;
  var H = D.documentElement;
  var KEY = "rahnama.plus.v1";
  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function $(s, r) { return (r || D).querySelector(s); }
  function el(tag, cls, txt) {
    var n = D.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  /* ------------------------------------------------------------ پیش‌فرض‌ها */
  var DEFAULT = {
    pspace: 100, wspace: 100, lspace: 0, align: "right", hw: "700", hgap: 100,
    hl: false, bionic: false, progress: true, readtime: true,
    bg: "default", cards: "default", brd: "default", header: "default",
    speed: "normal", lift: true, fadein: true,
    dock: true, pomo: true, pomoWork: 25, pomoBreak: 5, goal: 60,
    autoscroll: 0, bookmark: true, stats: true,
    tts: true, ttsRate: 1, beep: true,
    cursor: false, underline: false, notrans: false, keyhelp: true,
    hideheader: false, hidefooter: false, hidefab: false, hidedock: false, wide: false,
    /* ---- گزینه‌های نسخهٔ ۲ (خوانایی، تمرکز، چاپ) ---- */
    fsize: 100, lineh: 160, simplefont: false, contrast: "none", focusmode: false,
    ruler: false, stickyheader: false, bignav: false, warm: false, printmode: false
  };

  /* ---------------------------------------------------------------- اسکیما */
  var SCHEMA = [
    /* خواندن */
    { k: "pspace", g: "خواندن حرفه‌ای", t: "range", l: "فاصلهٔ پاراگراف‌ها", min: 60, max: 180, step: 10, d: 100, suffix: "٪", h: "پاراگراف‌ها از هم بازتر یا جمع‌تر شوند." },
    { k: "wspace", g: "خواندن حرفه‌ای", t: "range", l: "فاصلهٔ کلمه‌ها", min: 85, max: 130, step: 5, d: 100, suffix: "٪", h: "کمی بازتر، برای چشم‌های خسته بهتر است." },
    { k: "lspace", g: "خواندن حرفه‌ای", t: "range", l: "فاصلهٔ حروف", min: 0, max: 3, step: 0.5, d: 0, suffix: "px", h: "برای خواندن کسانی که حروف را به هم می‌چسبانند." },
    { k: "align", g: "خواندن حرفه‌ای", t: "select", l: "تراز متن", d: "right", opts: [["right", "راست‌چین (پیش‌فرض)"], ["justify", "دو طرف هم‌تراز"]], h: "هم‌ترازِ دوطرفه شبیه کتاب است." },
    { k: "hw", g: "خواندن حرفه‌ای", t: "select", l: "ضخامت عنوان‌ها", d: "700", opts: [["500", "نازک"], ["700", "معمولی"], ["800", "ضخیم"]], h: "عنوان‌های پررنگ‌تر، پیدا کردن بخش‌ها را آسان می‌کند." },
    { k: "hgap", g: "خواندن حرفه‌ای", t: "range", l: "فاصلهٔ عنوان‌ها", min: 60, max: 160, step: 10, d: 100, suffix: "٪", h: "نفسِ بیشتر بین بخش‌ها." },
    { k: "hl", g: "خواندن حرفه‌ای", t: "check", l: "برجسته‌سازی پاراگراف زیر نشانگر", d: false, h: "همان پاراگرافی که می‌خوانی، آرام روشن می‌شود." },
    { k: "bionic", g: "خواندن حرفه‌ای", t: "check", l: "خواندن بایونیک", d: false, h: "بخش آغازین هر کلمه پررنگ می‌شود؛ برای تمرکز روی خط." },
    { k: "readtime", g: "خواندن حرفه‌ای", t: "check", l: "زمان تقریبی مطالعه", d: true, h: "بالای هر صفحه، مدت خواندن حساب می‌شود." },

    /* پوسته */
    { k: "bg", g: "رنگ و کارت‌ها", t: "select", l: "رنگ پس‌زمینه", d: "default", opts: [["default", "پیش‌فرض سایت"], ["cream", "کرمِ کاغذی"], ["mint", "سبزِ آرام"], ["snow", "سفیدِ سرد"], ["sand", "شنی"]], h: "رنگ کاغذ مطالعه؛ در حالت تیره هم هماهنگ می‌شود." },
    { k: "cards", g: "رنگ و کارت‌ها", t: "select", l: "سبک کارت‌ها", d: "default", opts: [["default", "پیش‌فرض"], ["flat", "تخت و ساده"], ["depth", "سایهٔ عمیق"], ["glass", "شیشه‌ای"]], h: "ظاهر کادرها و بخش‌های صفحه." },
    { k: "brd", g: "رنگ و کارت‌ها", t: "select", l: "قاب کارت‌ها", d: "default", opts: [["default", "پیش‌فرض"], ["none", "بی‌قاب"], ["strong", "قاب پررنگ"]], h: "خط دور کارت‌ها." },
    { k: "header", g: "رنگ و کارت‌ها", t: "select", l: "ارتفاع نوار بالا", d: "default", opts: [["default", "معمولی"], ["slim", "باریک"], ["large", "بلند"]], h: "نوار بالای سایت چقدر جا بگیرد." },

    /* حرکت */
    { k: "speed", g: "حرکت و صفحه", t: "select", l: "سرعت انیمیشن‌ها", d: "normal", opts: [["instant", "فوری (بدون انیمیشن)"], ["fast", "سریع"], ["normal", "معمولی"], ["slow", "کند"]], h: "همهٔ گذارها و انیمیشن‌های سایت." },
    { k: "lift", g: "حرکت و صفحه", t: "check", l: "بلند شدن کارت‌ها با نشانگر", d: true, h: "بازخورد لمسی/ماوسی روی کارت‌ها." },
    { k: "fadein", g: "حرکت و صفحه", t: "check", l: "ورود نرم صفحه", d: true, h: "صفحه آرام ظاهر می‌شود، نه ناگهانی." },
    { k: "progress", g: "حرکت و صفحه", t: "check", l: "نوار پیشرفت مطالعه", d: true, h: "نوار باریک بالای صفحه، میزان خواندن را نشان می‌دهد." },

    /* مطالعه */
    { k: "dock", g: "حالت مطالعه", t: "check", l: "پنل شناور ابزارهای مطالعه", d: true, h: "دکمهٔ کوچک کنار صفحه با تایمر، پیمایش و صدا." },
    { k: "pomo", g: "حالت مطالعه", t: "check", l: "تایمر پومودورو", d: true, h: "۲۵ دقیقه کار، ۵ دقیقه استراحت." },
    { k: "pomoWork", g: "حالت مطالعه", t: "range", l: "طول تمرکز (دقیقه)", min: 10, max: 60, step: 5, d: 25, suffix: "دقیقه" },
    { k: "pomoBreak", g: "حالت مطالعه", t: "range", l: "طول استراحت (دقیقه)", min: 3, max: 20, step: 1, d: 5, suffix: "دقیقه" },
    { k: "goal", g: "حالت مطالعه", t: "range", l: "هدف مطالعهٔ روزانه", min: 15, max: 240, step: 15, d: 60, suffix: "دقیقه", h: "آمار امروز را با همین هدف می‌سنجیم." },
    { k: "autoscroll", g: "حالت مطالعه", t: "range", l: "سرعت پیمایش خودکار", min: 0, max: 5, step: 1, d: 0, suffix: "", h: "صفر یعنی خاموش؛ با دکمهٔ پنل هم روشن/خاموش می‌شود." },
    { k: "bookmark", g: "حالت مطالعه", t: "check", l: "ذخیرهٔ صفحهٔ جاری", d: true, h: "دکمهٔ ستاره برای برگشتن سریع به این صفحه." },
    { k: "stats", g: "حالت مطالعه", t: "check", l: "شمارش زمان مطالعه", d: true, h: "فقط روی همین دستگاه؛ برای سنجش با هدف روزانه." },

    /* صدا */
    { k: "tts", g: "صدا و گفتار", t: "check", l: "خواندن متن با صدا", d: true, h: "دکمهٔ «بخوان» در پنل مطالعه؛ از صدای فارسی مرورگر استفاده می‌کند." },
    { k: "ttsRate", g: "صدا و گفتار", t: "range", l: "سرعت خواندن صوتی", min: 0.6, max: 1.8, step: 0.1, d: 1, suffix: "×" },
    { k: "beep", g: "صدا و گفتار", t: "check", l: "صدای پایان تایمر", d: true, h: "یک بوق کوتاه، بدون نیاز به فایل صوتی." },

    /* دسترس‌پذیری */
    { k: "cursor", g: "دسترس‌پذیری", t: "check", l: "نشانگر بزرگ", d: false, h: "مکان‌نمای ماوس درشت‌تر و پرکنتراست‌تر." },
    { k: "underline", g: "دسترس‌پذیری", t: "check", l: "خط زیر همهٔ پیوندها", d: false, h: "تشخیص پیوند از متن ساده." },
    { k: "notrans", g: "دسترس‌پذیری", t: "check", l: "حذف شفافیت و بلور", d: false, h: "برای دستگاه‌های کند یا چشم‌های حساس." },
    { k: "keyhelp", g: "دسترس‌پذیری", t: "check", l: "راهنمای میان‌بُرها با کلید ؟", d: true, h: "هر جا کلید «؟» را بزنی، فهرست میان‌بُرها باز می‌شود." },

    /* چیدمان */
    { k: "wide", g: "چیدمان صفحه", t: "check", l: "عرض پهن", d: false, h: "محتوا روی نمایشگر بزرگ پهن‌تر می‌شود." },
    { k: "hideheader", g: "چیدمان صفحه", t: "check", l: "پنهان‌کردن نوار بالا", d: false },
    { k: "hidefooter", g: "چیدمان صفحه", t: "check", l: "پنهان‌کردن پانویس", d: false },
    { k: "hidefab", g: "چیدمان صفحه", t: "check", l: "پنهان‌کردن دکمهٔ دستیار", d: false },
    { k: "hidedock", g: "چیدمان صفحه", t: "check", l: "پنهان‌کردن نوار پایین", d: false },

    /* ---- گزینه‌های نسخهٔ ۲ ---- */
    { k: "fsize", g: "خوانایی و تمرکز", t: "range", l: "اندازهٔ متن پایه", min: 90, max: 130, step: 5, d: 100, suffix: "٪", h: "کل متن سایت بزرگ‌تر یا کوچک‌تر می‌شود (برای نمایشگر بزرگ یا چشم خسته)." },
    { k: "lineh", g: "خوانایی و تمرکز", t: "range", l: "فاصلهٔ خطوط", min: 140, max: 220, step: 10, d: 160, suffix: "٪", h: "خط‌های بازتر، خواندن پاراگراف‌های بلند را راحت می‌کند." },
    { k: "simplefont", g: "خوانایی و تمرکز", t: "check", l: "فونت سادهٔ خوانا", d: false, h: "به فونت پیش‌فرض دستگاه برمی‌گردد؛ اگر فونت سایت روی دستگاه درست نمایش داده نشود، این را روشن کن." },
    { k: "contrast", g: "خوانایی و تمرکز", t: "select", l: "کنتراست متن", d: "none", opts: [["none", "معمولی"], ["high", "بالا (پررنگ‌تر)"]], h: "متن پررنگ‌تر و خواناتر، مناسب پروژکتور و نور شدید." },
    { k: "focusmode", g: "خوانایی و تمرکز", t: "check", l: "حالت تمرکز", d: false, h: "نوار بالا، پانویس و حاشیه‌ها پنهان می‌شوند و فقط متن می‌ماند." },
    { k: "ruler", g: "خوانایی و تمرکز", t: "check", l: "خط‌کش مطالعه", d: false, h: "یک خط نازک زیر نشانگر ماوس، خط جاری خواندن را نگه می‌دارد." },
    { k: "stickyheader", g: "چیدمان و چاپ", t: "check", l: "نوار بالای چسبان", d: false, h: "منو هنگام اسکرول بالای صفحه می‌ماند." },
    { k: "bignav", g: "چیدمان و چاپ", t: "check", l: "دکمه‌ها و پیوندهای بزرگ‌تر", d: false, h: "هدف لمس بزرگ‌تر؛ مناسب گوشی و تبلت." },
    { k: "warm", g: "چیدمان و چاپ", t: "check", l: "پردهٔ گرم شبانه", d: false, h: "لایهٔ نرم نارنجی روی صفحه، برای مطالعهٔ شبانه و چشم کمتر خسته." },
    { k: "printmode", g: "چیدمان و چاپ", t: "check", l: "حالت چاپ تمیز", d: false, h: "هنگام چاپ، منو و دکمه‌های شناور حذف می‌شوند و متن سیاه روی سفید می‌ماند." }
  ];

  var PRESETS = [
    { id: "sharp", n: "حواس‌جمع", d: "بدون حاشیه، متن درشت‌تر، پومودورو روشن.", v: { speed: "fast", hl: true, progress: true, dock: true, pomo: true, cards: "flat", hidefab: true, hideheader: false } },
    { id: "calm", n: "آرامِ شب", d: "بدون انیمیشن، کاغذ کرم، صدای کم.", v: { speed: "instant", fadein: false, lift: false, bg: "cream", cards: "flat", beep: false } },
    { id: "teacher", n: "دبیر", d: "برای ویدئوپروژکتور: پهن، پرکنتراست، بدون نوار پایین.", v: { wide: true, hw: "800", hgap: 120, lspace: 0.5, hidefooter: true, progress: true } },
    { id: "speed", n: "تندخوان", d: "پاراگراف جمع، بایونیک، پیمایش خودکار.", v: { pspace: 70, compact: true, bionic: true, autoscroll: 2, readtime: true } }
  ];

  /* ------------------------------------------------------------ ذخیره/خواندن */
  function load(key, def) {
    var raw = null;
    try { raw = W.localStorage.getItem(key); } catch (e) { raw = null; }
    var o = {};
    if (raw) { try { o = JSON.parse(raw) || {}; } catch (e) { o = {}; } }
    var v = {};
    for (var k in def) v[k] = (k in o) ? o[k] : def[k];
    return v;
  }
  function persist() {
    try { W.localStorage.setItem(KEY, JSON.stringify(V)); } catch (e) { }
  }
  var V = load(KEY, DEFAULT);

  /* ------------------------------------------------------------------ اعمال */
  function attr(name, on) {
    if (on) H.setAttribute("data-opl-" + name, "1");
    else H.removeAttribute("data-opl-" + name);
  }
  function variant(name, v, def) {
    if (v && v !== def) H.setAttribute("data-opl-" + name, v);
    else H.removeAttribute("data-opl-" + name);
  }
  function num(x, d) { var n = parseFloat(x); return isNaN(n) ? d : n; }

  function apply() {
    var r = H.style;
    r.setProperty("--opl-lspace", num(V.lspace, 0) + "px");
    r.setProperty("--opl-wspace", V.wspace === 100 ? "normal" : (num(V.wspace, 100) - 100) / 100 + "em");
    r.setProperty("--opl-pf", num(V.pspace, 100) / 100);
    r.setProperty("--opl-hg", num(V.hgap, 100) / 100);

    attr("pspace", num(V.pspace, 100) !== 100);
    attr("hgap", num(V.hgap, 100) !== 100);
    variant("align", V.align, "right");
    variant("hw", V.hw, "700");
    variant("bg", V.bg, "default");
    variant("cards", V.cards, "default");
    variant("brd", V.brd, "default");
    variant("header", V.header, "default");
    variant("speed", V.speed, "normal");

    attr("hl", V.hl);
    attr("lift", V.lift);
    attr("cursor", V.cursor);
    attr("underline", V.underline);
    attr("notrans", V.notrans);
    attr("hideheader", V.hideheader);
    attr("hidefooter", V.hidefooter);
    attr("hidefab", V.hidefab);
    attr("hidedock", V.hidedock);
    attr("wide", V.wide);
    attr("dock", V.dock);

    if (V.fadein) H.classList.add("opl-fade"); else H.classList.remove("opl-fade");

    syncProgress();
    syncReadTime();
    syncBionic();
    syncHighlight();
    syncPanel();
    syncAutoscroll();
    applyExtra();
  }

  /* ------------------------------------------------- گزینه‌های نسخهٔ ۲ (اعمال) */
  var extraCssDone = false, rulerEl = null, rulerBound = false;

  function injectExtraCss() {
    if (extraCssDone || !D.head) return;
    extraCssDone = true;
    var st = D.createElement("style");
    st.id = "opl-extra-css";
    st.textContent = [
      'html[data-opl-simplefont] body,html[data-opl-simplefont] p,html[data-opl-simplefont] li,html[data-opl-simplefont] h1,html[data-opl-simplefont] h2,html[data-opl-simplefont] h3{font-family:Tahoma,"Segoe UI",system-ui,sans-serif!important;letter-spacing:.2px}',
      'html[data-opl-contrast="high"] body{text-shadow:0 0 .32px currentColor;font-weight:500}',
      'html[data-opl-contrast="high"] p,html[data-opl-contrast="high"] li,html[data-opl-contrast="high"] td{color:inherit}',
      'html[data-opl-focusmode] header,html[data-opl-focusmode] .site-footer,html[data-opl-focusmode] footer{display:none!important}',
      'html[data-opl-focusmode] main{max-inline-size:84ch;margin-inline:auto}',
      'html[data-opl-stickyheader] header{position:sticky;top:0;z-index:60;backdrop-filter:blur(8px)}',
      'html[data-opl-bignav] .header-nav a,html[data-opl-bignav] .header-nav button,html[data-opl-bignav] .btn{min-block-size:44px;display:inline-flex;align-items:center}',
      'html[data-opl-warm] body::after{content:"";position:fixed;inset:0;background:#ffb86b;opacity:.07;pointer-events:none;z-index:9998}',
      'html[data-opl-printmode] #opl-dock,html[data-opl-printmode] .opl-fab{display:none!important}',
      '@media print{html[data-opl-printmode] header,html[data-opl-printmode] footer,html[data-opl-printmode] nav,html[data-opl-printmode] .btn{display:none!important}html[data-opl-printmode] body{background:#fff!important;color:#000!important}}'
    ].join("\n");
    D.head.appendChild(st);
  }

  function syncRuler() {
    if (!V.ruler) {
      if (rulerEl) { rulerEl.style.display = "none"; }
      return;
    }
    if (!rulerEl && D.body) {
      rulerEl = el("div", "");
      rulerEl.setAttribute("aria-hidden", "true");
      rulerEl.style.cssText = "position:fixed;inset-inline:0;block-size:2px;background:rgba(37,99,235,.5);pointer-events:none;z-index:9997;display:none";
      D.body.appendChild(rulerEl);
    }
    if (!rulerBound) {
      rulerBound = true;
      D.addEventListener("mousemove", function (e) {
        if (!rulerEl || !V.ruler) return;
        rulerEl.style.display = "block";
        rulerEl.style.top = (e.clientY - 1) + "px";
      }, { passive: true });
      D.addEventListener("mouseleave", function () { if (rulerEl) rulerEl.style.display = "none"; });
    }
  }

  function applyExtra() {
    injectExtraCss();
    var r = H.style;
    var lh = num(V.lineh, 160);
    /* فقط وقتی کاربر از پیش‌فرض فاصله گرفت، خط‌ها را بازنویسی می‌کنیم؛
       در حالت پیش‌فرض استایل خود سایت دست‌نخورده می‌ماند. */
    try {
      D.querySelectorAll("p,li,td,.lead").forEach(function (n) {
        if (lh === 160) { if (n.style.lineHeight) n.style.lineHeight = ""; }
        else n.style.lineHeight = String(lh / 100);
      });
    } catch (e) { }
    if (lh !== 160) r.setProperty("--opl-lh", lh / 100); else r.removeProperty("--opl-lh");
    var fs = num(V.fsize, 100);
    if (fs !== 100) r.fontSize = fs + "%"; else r.removeProperty("font-size");
    attr("simplefont", V.simplefont);
    attr("focusmode", V.focusmode);
    attr("stickyheader", V.stickyheader);
    attr("bignav", V.bignav);
    attr("warm", V.warm);
    attr("printmode", V.printmode);
    variant("contrast", V.contrast, "none");
    syncRuler();
  }

  function set(k, v) {
    V[k] = v;
    persist();
    apply();
    try { W.dispatchEvent(new CustomEvent("opl:change", { detail: { key: k, value: v } })); } catch (e) { }
  }

  /* --------------------------------------------------------- صفحهٔ گزینه‌ها */
  function isOptionsPage() { return !!$("#opGroups"); }

  function renderOptions() {
    var wrap = $("#opGroups");
    if (!wrap) return;

    var groups = [];
    SCHEMA.forEach(function (r) { if (groups.indexOf(r.g) < 0) groups.push(r.g); });

    var banner = el("div", "opl-banner");
    banner.innerHTML = "<b>" + fa(SCHEMA.length) + " گزینهٔ تازه</b><span>در همین صفحه، پایین‌تر — بدون بارگذاری دوباره. " +
      "همهٔ این‌ها روی همهٔ صفحه‌های سایت اثر می‌گذارند.</span>";
    var presetBox = el("div", "opl-mini");
    PRESETS.forEach(function (p) {
      var b = el("button", "", p.n);
      b.type = "button";
      b.title = p.d;
      b.addEventListener("click", function () {
        for (var i = 0; i < SCHEMA.length; i++) {
          var k = SCHEMA[i].k;
          if (k in p.v) V[k] = p.v[k]; else if (k in DEFAULT) V[k] = DEFAULT[k];
        }
        persist(); apply(); paintPlus(); toast("پیش‌تنظیم «" + p.n + "» اعمال شد");
      });
      presetBox.appendChild(b);
    });
    banner.appendChild(presetBox);
    var resetB = el("button", "", "بازنشانی گزینه‌های تازه");
    resetB.type = "button";
    resetB.style.cssText = "border:0;background:none;color:#dc2626;font-family:inherit;font-weight:800;font-size:.78rem;cursor:pointer";
    resetB.addEventListener("click", function () {
      V = JSON.parse(JSON.stringify(DEFAULT));
      persist(); apply(); paintPlus(); toast("گزینه‌های تازه بازنشانی شد");
    });
    banner.appendChild(resetB);

    var frag = D.createDocumentFragment();
    frag.appendChild(banner);

    groups.forEach(function (g, gi) {
      var rows = SCHEMA.filter(function (r) { return r.g === g; });
      var sec = el("section", "op-group");
      sec.setAttribute("data-opl-group", gi);
      var head = el("div", "op-ghead");
      head.innerHTML = "<h2>" + esc(g) + "</h2><span class=\"op-count\">" + fa(rows.length) + " گزینه</span>";
      var body = el("div", "op-gbody");
      body.innerHTML = rows.map(rowHTML).join("");
      head.addEventListener("click", function () { body.hidden = !body.hidden; });
      sec.appendChild(head);
      sec.appendChild(body);
      frag.appendChild(sec);
    });

    wrap.appendChild(frag);

    wrap.addEventListener("input", onPlusChange);
    wrap.addEventListener("change", onPlusChange);
    paintPlus();
  }

  function rowHTML(r) {
    var lbl = '<div class="op-lbl"><b>' + esc(r.l) + '</b>' + (r.h ? '<span>' + esc(r.h) + '</span>' : '') + '</div>';
    var ctl = "";
    if (r.t === "range") {
      ctl = '<div class="op-ctl"><input type="range" data-pk="' + r.k + '" min="' + r.min + '" max="' + r.max +
        '" step="' + (r.step || 1) + '"><span class="op-val" data-pv="' + r.k + '"></span></div>';
    } else if (r.t === "check") {
      ctl = '<div class="op-ctl"><label class="op-sw"><input type="checkbox" data-pk="' + r.k +
        '" aria-label="' + esc(r.l) + '"><i aria-hidden="true"></i></label></div>';
    } else if (r.t === "select") {
      ctl = '<div class="op-ctl"><label class="ow-field" style="min-inline-size:190px"><span class="rp-sr">' +
        esc(r.l) + '</span><select data-pk="' + r.k + '">' +
        (r.opts || []).map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + "</option>"; }).join("") +
        "</select></label></div>";
    }
    return '<div class="op-row" data-prow="' + r.k + '">' + lbl + ctl + "</div>";
  }

  function fmtVal(r, v) {
    if (r.t === "range") {
      var s = (Math.round(num(v, 0) * 10) / 10);
      return fa(String(s).replace(".", "٫")) + (r.suffix ? " " + r.suffix : "");
    }
    return "";
  }

  function paintPlus() {
    var wrap = $("#opGroups");
    if (!wrap) return;
    SCHEMA.forEach(function (r) {
      var inp = wrap.querySelector('[data-pk="' + r.k + '"]');
      var v = V[r.k];
      if (inp) {
        if (r.t === "check") inp.checked = !!v;
        else inp.value = v;
      }
      var out = wrap.querySelector('[data-pv="' + r.k + '"]');
      if (out) out.textContent = fmtVal(r, v);
    });
  }

  function onPlusChange(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var k = t.getAttribute("data-pk");
    if (!k) return;
    var r = SCHEMA.filter(function (x) { return x.k === k; })[0];
    if (!r) return;
    var v;
    if (r.t === "check") v = !!t.checked;
    else if (r.t === "range") v = parseFloat(t.value);
    else v = t.value;
    set(k, v);
    var out = $("#opGroups").querySelector('[data-pv="' + k + '"]');
    if (out) out.textContent = fmtVal(r, v);
  }

  /* ---------------------------------------------------------- نوار پیشرفت */
  var progEl = null;
  function syncProgress() {
    if (V.progress) {
      if (!progEl) {
        progEl = el("div", "opl-prog");
        progEl.setAttribute("aria-hidden", "true");
        (D.body || H).appendChild(progEl);
        onScrollProgress();
      }
    } else if (progEl && progEl.parentNode) {
      progEl.parentNode.removeChild(progEl);
      progEl = null;
    }
  }
  var rafScroll = 0;
  function onScrollProgress() {
    if (rafScroll) return;
    rafScroll = requestAnimationFrame(function () {
      rafScroll = 0;
      if (!progEl) return;
      var h = D.documentElement;
      var max = (h.scrollHeight - h.clientHeight) || 1;
      var p = Math.min(1, Math.max(0, (W.pageYOffset || h.scrollTop || 0) / max));
      progEl.style.inlineSize = (p * 100).toFixed(2) + "%";
    });
  }

  /* -------------------------------------------------------- زمان مطالعه */
  function contentRoot() {
    return $("main") || $("[role='main']") || $(".content") || D.body;
  }
  var rtEl = null;
  function syncReadTime() {
    if (!V.readtime) { if (rtEl && rtEl.parentNode) rtEl.parentNode.removeChild(rtEl); rtEl = null; return; }
    if (rtEl) return;
    var root = contentRoot();
    if (!root) return;
    var txt = (root.innerText || root.textContent || "").replace(/\s+/g, " ");
    var words = txt ? txt.split(" ").length : 0;
    if (words < 60) return;
    var mins = Math.max(1, Math.round(words / 190));
    rtEl = el("div", "opl-rt", "حدود " + fa(mins) + " دقیقه مطالعه");
    rtEl.setAttribute("data-opl-keep", "1");
    rtEl.title = fa(words) + " کلمه";
    var first = root.firstElementChild;
    if (first && first.parentNode === root) root.insertBefore(rtEl, first);
    else root.appendChild(rtEl);
  }

  /* --------------------------------------------------- برجسته‌سازی پاراگراف */
  var hlBound = false, hlCur = null;
  function syncHighlight() {
    if (!V.hl || hlBound) { if (hlCur) { hlCur.classList.remove("opl-hl"); hlCur = null; } return; }
    hlBound = true;
    D.addEventListener("pointerover", function (e) {
      if (!V.hl) return;
      var p = e.target && e.target.closest ? e.target.closest("main p") : null;
      if (p === hlCur) return;
      if (hlCur) hlCur.classList.remove("opl-hl");
      hlCur = p;
      if (p && p.textContent && p.textContent.length > 40) p.classList.add("opl-hl");
    }, { passive: true });
  }

  /* ------------------------------------------------------- خواندن بایونیک */
  var biNodes = [];
  function syncBionic() {
    if (!V.bionic) { restoreBionic(); return; }
    var root = $("main");
    if (!root || root.getAttribute("data-opl-bi") === "1") return;
    root.setAttribute("data-opl-bi", "1");
    var walker, n, list = [], guard = 0;
    try { walker = D.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false); } catch (e) { return; }
    while ((n = walker.nextNode()) && guard < 2500) {
      var p = n.parentNode;
      if (!p) continue;
      if (/^(SCRIPT|STYLE|CODE|PRE|TEXTAREA|INPUT|SELECT|OPTION|SVG|KBD|NOSCRIPT)$/.test(p.nodeName)) continue;
      if (p.closest && p.closest(".opl-panel,.opl-keys,.opl-launch,[data-opl-keep]")) continue;
      if (!/\S/.test(n.nodeValue) || n.nodeValue.length < 12) continue;
      list.push(n); guard++;
    }
    list.forEach(function (t) {
      var parts = t.nodeValue.split(/(\s+)/), html = "";
      for (var i = 0; i < parts.length; i++) {
        var w = parts[i];
        if (!w || !w.trim()) { html += esc(w); continue; }
        var cut = Math.max(1, Math.ceil(w.length * 0.45));
        html += "<b>" + esc(w.slice(0, cut)) + "</b>" + esc(w.slice(cut));
      }
      var span = D.createElement("span");
      span.className = "opl-bi";
      span.innerHTML = html;
      t.parentNode.replaceChild(span, t);
      biNodes.push(span);
    });
  }
  function restoreBionic() {
    for (var i = 0; i < biNodes.length; i++) {
      var s = biNodes[i];
      if (s && s.parentNode) s.parentNode.replaceChild(D.createTextNode(s.textContent), s);
    }
    biNodes = [];
    var root = $("main");
    if (root) root.removeAttribute("data-opl-bi");
  }

  /* ------------------------------------------------------------------ آمار */
  var STAT_KEY = "rahnama.plus.stats";
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  var stats = load(STAT_KEY, { d: today(), s: 0 });
  if (stats.d !== today()) { stats = { d: today(), s: 0 }; }
  function addSecond() {
    stats.s++;
    try { W.localStorage.setItem(STAT_KEY, JSON.stringify(stats)); } catch (e) { }
    var out = $("[data-opl-minutes]");
    if (out) paintStats();
  }
  function minutesToday() { return Math.round(stats.s / 60); }
  function paintStats() {
    var m = minutesToday(), goal = num(V.goal, 60);
    var pct = Math.min(100, Math.round(m / goal * 100));
    var t = $("[data-opl-minutes]");
    if (t) t.textContent = fa(m) + " از " + fa(goal) + " دقیقه";
    var b = $("[data-opl-goalbar]");
    if (b) b.style.inlineSize = pct + "%";
  }

  /* ------------------------------------------------------ ذخیرهٔ صفحه‌ها */
  var SAVE_KEY = "rahnama.plus.saved";
  function savedList() {
    var a = [];
    try { a = JSON.parse(W.localStorage.getItem(SAVE_KEY) || "[]") || []; } catch (e) { a = []; }
    return a;
  }
  function isSaved(u) {
    var a = savedList();
    for (var i = 0; i < a.length; i++) if (a[i].u === u) return true;
    return false;
  }
  function toggleSaved() {
    var u = location.pathname + location.search;
    var a = savedList(), idx = -1;
    for (var i = 0; i < a.length; i++) if (a[i].u === u) { idx = i; break; }
    if (idx >= 0) { a.splice(idx, 1); toast("از ذخیره‌ها برداشته شد"); }
    else { a.unshift({ u: u, t: D.title || u, d: Date.now() }); a = a.slice(0, 200); toast("این صفحه ذخیره شد"); }
    try { W.localStorage.setItem(SAVE_KEY, JSON.stringify(a)); } catch (e) { }
    var b = $("[data-opl-save]");
    if (b) {
      b.classList.toggle("on", isSaved(u));
      b.textContent = isSaved(u) ? "★ ذخیره‌شده" : "☆ ذخیرهٔ صفحه";
    }
  }

  /* ------------------------------------------------------- خواندن با صدا */
  var speaking = false, utterQueue = [];
  function speakStart() {
    if (!W.speechSynthesis) { toast("مرورگر خواندن صوتی را پشتیبانی نمی‌کند"); return; }
    var root = $("main") || D.body;
    var txt = (root.innerText || "").replace(/\s+/g, " ").trim();
    if (!txt) return;
    var chunks = txt.match(/[^.!?؟।\n]{1,180}[.!?؟।]?/g) || [txt.slice(0, 400)];
    W.speechSynthesis.cancel();
    utterQueue = chunks;
    speaking = true;
    syncTtsBtn();
    var voice = null, vs = W.speechSynthesis.getVoices() || [];
    for (var i = 0; i < vs.length; i++) { if (/fa|persian/i.test(vs[i].lang || "")) { voice = vs[i]; break; } }
    var next = function () {
      if (!speaking || !utterQueue.length) { speaking = false; syncTtsBtn(); return; }
      var part = utterQueue.shift();
      var u = new SpeechSynthesisUtterance(part);
      u.lang = voice ? voice.lang : "fa-IR";
      if (voice) u.voice = voice;
      u.rate = num(V.ttsRate, 1);
      u.onend = next;
      u.onerror = function () { speaking = false; syncTtsBtn(); };
      W.speechSynthesis.speak(u);
    };
    next();
  }
  function speakStop() {
    speaking = false;
    try { W.speechSynthesis.cancel(); } catch (e) { }
    syncTtsBtn();
  }
  function syncTtsBtn() {
    var b = $("[data-opl-tts]");
    if (!b) return;
    b.textContent = speaking ? "■ توقف خواندن" : "▶ بخوان";
    b.classList.toggle("on", speaking);
  }

  /* --------------------------------------------------------- پیمایش خودکار */
  var asTimer = 0;
  function syncAutoscroll() {
    var on = num(V.autoscroll, 0) > 0;
    if (on && !asTimer) {
      asTimer = setInterval(function () {
        var speed = num(V.autoscroll, 0);
        if (!speed) return;
        var before = W.pageYOffset;
        W.scrollBy(0, speed);
        if (W.pageYOffset === before && (W.innerHeight + W.pageYOffset) >= D.documentElement.scrollHeight - 4) {
          set("autoscroll", 0);
          toast("به پایان صفحه رسیدیم");
        }
      }, 90);
    } else if (!on && asTimer) {
      clearInterval(asTimer); asTimer = 0;
    }
    var b = $("[data-opl-as]");
    if (b) {
      b.textContent = on ? "■ پیمایش" : "▼ پیمایش خودکار";
      b.classList.toggle("on", on);
    }
  }

  /* ------------------------------------------------------------ پومودورو */
  var pomoState = { left: 0, mode: "work", running: false, timer: 0 };
  function pomoReset() {
    pomoState.mode = "work";
    pomoState.left = Math.round(num(V.pomoWork, 25) * 60);
    pomoPaint();
  }
  function pomoPaint() {
    var t = $("[data-opl-pomo]");
    if (!t) return;
    var m = Math.floor(pomoState.left / 60), s = pomoState.left % 60;
    t.textContent = fa(("0" + m).slice(-2)) + ":" + fa(("0" + s).slice(-2));
    var l = $("[data-opl-pomolabel]");
    if (l) l.textContent = pomoState.mode === "work" ? "تمرکز" : "استراحت";
    var b = $("[data-opl-pomobtn]");
    if (b) {
      b.textContent = pomoState.running ? "توقف" : "شروع";
      b.classList.toggle("on", pomoState.running);
    }
  }
  function beep(times) {
    if (!V.beep) return;
    try {
      var AC = new (W.AudioContext || W.webkitAudioContext)();
      for (var i = 0; i < (times || 1); i++) {
        (function (i) {
          var o = AC.createOscillator(), g = AC.createGain();
          o.type = "sine"; o.frequency.value = 720;
          var at = AC.currentTime + i * 0.24;
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(0.09, at + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
          o.connect(g); g.connect(AC.destination);
          o.start(at); o.stop(at + 0.2);
        })(i);
      }
    } catch (e) { }
  }
  function pomoStart() {
    if (pomoState.running) { pomoStop(); return; }
    if (pomoState.left <= 0) pomoReset();
    pomoState.running = true;
    pomoPaint();
    pomoState.timer = setInterval(function () {
      if (!pomoState.running) return;
      pomoState.left--;
      if (pomoState.left <= 0) {
        beep(2);
        var wasWork = pomoState.mode === "work";
        pomoState.mode = wasWork ? "break" : "work";
        pomoState.left = Math.round(num(wasWork ? V.pomoBreak : V.pomoWork, wasWork ? 5 : 25) * 60);
        toast(wasWork ? "استراحت شروع شد — از جایت بلند شو" : "برگشت به تمرکز");
        try {
          if (W.Notification && Notification.permission === "granted") {
            new Notification(wasWork ? "وقت استراحت" : "وقت تمرکز", { body: wasWork ? "چند دقیقه استراحت کن." : "دوباره شروع کن!" });
          }
        } catch (e) { }
      }
      pomoPaint();
    }, 1000);
  }
  function pomoStop() {
    pomoState.running = false;
    if (pomoState.timer) { clearInterval(pomoState.timer); pomoState.timer = 0; }
    pomoPaint();
  }

  /* ---------------------------------------------------------- پنل مطالعه */
  var panel = null, launch = null;
  var panelSig = "";
  function panelWanted() { return !!V.dock; }
  function syncPanel() {
    var sig = [V.pomo ? 1 : 0, V.tts ? 1 : 0, V.bookmark ? 1 : 0, V.stats ? 1 : 0].join("");
    if (!panelWanted()) {
      if (panel) panel.hidden = true;
      if (launch) launch.hidden = true;
      return;
    }
    if (launch && panel && sig === panelSig) { launch.hidden = false; return; }
    destroyPanel();
    buildPanel();
    panelSig = sig;
  }
  function destroyPanel() {
    speakStop();
    pomoStop();
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    if (launch && launch.parentNode) launch.parentNode.removeChild(launch);
    panel = null; launch = null;
  }
  function buildPanel() {
    if (!D.body) return;
    launch = el("button", "opl-launch");
    launch.type = "button";
    launch.setAttribute("aria-label", "ابزارهای مطالعه");
    launch.innerHTML = '<span class="opl-launch-ico">◈</span><span>ابزارهای مطالعه</span>';
    launch.addEventListener("click", function () {
      panel.hidden = !panel.hidden;
      if (!panel.hidden) { pomoPaint(); paintStats(); syncTtsBtn(); }
    });

    panel = el("div", "opl-panel");
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "ابزارهای مطالعه");

    var head = el("div", "opl-phead");
    head.innerHTML = "<span>ابزارهای مطالعه</span>";
    var x = el("button", "opl-x", "×");
    x.type = "button";
    x.setAttribute("aria-label", "بستن");
    x.addEventListener("click", function () { panel.hidden = true; });
    head.appendChild(x);
    panel.appendChild(head);

    if (V.pomo) {
      var c1 = el("div", "opl-card");
      c1.innerHTML = '<h4><span>پومودورو</span><small data-opl-pomolabel>تمرکز</small></h4>' +
        '<div class="opl-time" data-opl-pomo>۰۰:۰۰</div>';
      var row1 = el("div", "opl-mini");
      var b1 = el("button", "", "شروع");
      b1.type = "button";
      b1.setAttribute("data-opl-pomobtn", "1");
      b1.addEventListener("click", pomoStart);
      var b2 = el("button", "", "از نو");
      b2.type = "button";
      b2.addEventListener("click", function () { pomoStop(); pomoReset(); });
      row1.appendChild(b1); row1.appendChild(b2);
      c1.appendChild(row1);
      panel.appendChild(c1);
      pomoReset();
    }

    var c2 = el("div", "opl-card");
    c2.innerHTML = '<h4><span>ابزارهای متن</span><small>همین صفحه</small></h4>';
    var row2 = el("div", "opl-mini");
    if (num(V.autoscroll, 0) >= 0) {
      var asBtn = el("button", "", "▼ پیمایش خودکار");
      asBtn.type = "button";
      asBtn.setAttribute("data-opl-as", "1");
      asBtn.addEventListener("click", function () { set("autoscroll", num(V.autoscroll, 0) > 0 ? 0 : 2); });
      row2.appendChild(asBtn);
    }
    if (V.tts) {
      var ttsBtn = el("button", "", "▶ بخوان");
      ttsBtn.type = "button";
      ttsBtn.setAttribute("data-opl-tts", "1");
      ttsBtn.addEventListener("click", function () { speaking ? speakStop() : speakStart(); });
      row2.appendChild(ttsBtn);
    }
    if (V.bookmark) {
      var sv = el("button", "", isSaved(location.pathname + location.search) ? "★ ذخیره‌شده" : "☆ ذخیرهٔ صفحه");
      sv.type = "button";
      sv.setAttribute("data-opl-save", "1");
      if (isSaved(location.pathname + location.search)) sv.classList.add("on");
      sv.addEventListener("click", toggleSaved);
      row2.appendChild(sv);
    }
    c2.appendChild(row2);
    panel.appendChild(c2);

    if (V.stats) {
      var c3 = el("div", "opl-card");
      c3.innerHTML = '<h4><span>امروز</span><small data-opl-minutes>۰ دقیقه</small></h4><div class="opl-bar"><i data-opl-goalbar></i></div>';
      panel.appendChild(c3);
      paintStats();
    }

    var foot = el("div", "opl-card");
    foot.innerHTML = '<small>همه‌چیز روی همین دستگاه است. برای تنظیم دقیق‌تر: ' +
      '<a href="' + rel("options.html") + '">صفحهٔ گزینه‌ها</a> (Alt + P)</small>';
    panel.appendChild(foot);

    D.body.appendChild(launch);
    D.body.appendChild(panel);
  }

  /* آدرس نسبی برای صفحه‌های داخل زیرپوشه */
  function rel(name) {
    var p = location.pathname;
    var dir = p.slice(0, p.lastIndexOf("/") + 1) || "/";
    var n = (dir.match(/\//g) || []).length - 1;
    var pre = "";
    for (var i = 0; i < Math.max(0, n); i++) pre += "../";
    return pre + name;
  }

  /* --------------------------------------------------------- میان‌بُرها */
  var keysEl = null;
  function buildKeys() {
    if (keysEl) { keysEl.hidden = false; return; }
    keysEl = el("div", "opl-keys");
    var box = el("div", "opl-keys-in");
    box.innerHTML = "<h3>میان‌بُرهای صفحه‌کلید</h3><dl>" +
      "<dt><kbd>Alt</kbd> + <kbd>P</kbd></dt><dd>صفحهٔ گزینه‌ها</dd>" +
      "<dt><kbd>Alt</kbd> + <kbd>T</kbd></dt><dd>روشن / تیره</dd>" +
      "<dt><kbd>Alt</kbd> + <kbd>R</kbd></dt><dd>خط‌کش خواندن</dd>" +
      "<dt><kbd>Alt</kbd> + <kbd>F</kbd></dt><dd>حالت تمرکز</dd>" +
      "<dt><kbd>Alt</kbd> + <kbd>D</kbd></dt><dd>رقم‌های فارسی</dd>" +
      "<dt><kbd>Alt</kbd> + <kbd>S</kbd></dt><dd>ذخیره‌شده‌ها</dd>" +
      "<dt><kbd>Ctrl</kbd> + <kbd>K</kbd></dt><dd>جست‌وجوی ابزارها</dd>" +
      "<dt><kbd>؟</kbd></dt><dd>همین راهنما</dd>" +
      "<dt><kbd>Esc</kbd></dt><dd>بستن پنجره‌ها</dd>" +
      "</dl>";
    keysEl.appendChild(box);
    keysEl.addEventListener("click", function (e) {
      if (e.target === keysEl || (e.target.closest && e.target.closest(".opl-x"))) keysEl.hidden = true;
    });
    D.body.appendChild(keysEl);
  }

  /* ------------------------------------------------------------------ پیام */
  var toastEl = null, toastT = 0;
  function toast(msg) {
    if (!D.body) return;
    if (!toastEl) {
      toastEl = el("div", "opl-toast");
      toastEl.setAttribute("role", "status");
      D.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    if (toastT) clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove("show"); }, 2200);
  }

  /* -------------------------------------------------------------- راه‌اندازی */
  function bindGlobal() {
    W.addEventListener("scroll", onScrollProgress, { passive: true });
    W.addEventListener("resize", onScrollProgress, { passive: true });

    D.addEventListener("keydown", function (e) {
      var t = e.target, tag = t && t.tagName ? t.tagName.toLowerCase() : "";
      var typing = tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable);
      if (e.key === "Escape" && keysEl && !keysEl.hidden) { keysEl.hidden = true; return; }
      if (typing) return;
      if (V.keyhelp && (e.key === "?" || (e.shiftKey && e.key === "/"))) {
        e.preventDefault();
        buildKeys();
      }
    });

    if (V.stats) {
      setInterval(function () {
        if (D.visibilityState === "visible") addSecond();
      }, 1000);
    }

    try {
      if (W.speechSynthesis && W.speechSynthesis.getVoices) W.speechSynthesis.getVoices();
    } catch (e) { }
  }

  function init() {
    apply();
    bindGlobal();
    if (isOptionsPage()) {
      /* options.js اول اجرا می‌شود چون زودتر در صفحه است؛ همین‌جا بخش‌های تازه را می‌چسبانیم */
      if (D.getElementById("opGroups").children.length) renderOptions();
      else setTimeout(function () { renderOptions(); }, 60);
    }
  }

  W.OPL = {
    __ready: true,
    DEFAULT: DEFAULT, SCHEMA: SCHEMA, PRESETS: PRESETS,
    get: function (k) { return k ? V[k] : V; },
    set: set,
    toast: toast,
    stats: function () { return { minutes: minutesToday(), goal: num(V.goal, 60) }; },
    saved: savedList
  };

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", init);
  else init();
})();
