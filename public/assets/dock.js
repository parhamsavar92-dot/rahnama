/* ==========================================================================
   رهنما — دسترس شناور (dock.js)
   --------------------------------------------------------------------------
   یک نوار شناور که همهٔ میان‌بُرهای «دمِ دست» را یک‌جا می‌آورد:

     دسکتاپ : ریل عمودی کنار صفحه (کارنامه، ذخیره‌شده‌ها، دستیار، آزمون، شب، بالا) + منوی کامل
     موبایل : نوار پایین صفحه (خانه، جزوه‌ها، ذخیره‌شده‌ها، کارنامه، منو)

   ذخیره‌شده‌ها از همان دادهٔ خودِ سایت خوانده می‌شود:
     r14:bookmarks        → صفحه‌های نشان‌شده
     g8:read:*            → درس‌های خوانده‌شده
     g8:notes:*           → یادداشت‌های شخصی
     g8:hl:*              → هایلایت‌ها
     g8:exams / g8:marks  → نتیجهٔ آزمون‌ها و پیشرفت
     g8:pos:* / g8:lessonPos → جایی که خواندن رها شده (ادامه بده)

   همه‌چیز در try/catch است: اگر چیزی در دسترس نبود، بی‌صدا کنار می‌رود و
   سایت دقیقاً مثل قبل کار می‌کند.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  if (!D || !W) return;

  /* ── ریشهٔ سایت و ابزارهای کوچک ─────────────────────────────────────── */
  var SELF = (D.currentScript && D.currentScript.src) ||
    (function () {
      var t = D.querySelector('script[src*="dock.js"], script[src*="bundle.js"]');
      return t ? t.src : "";
    })();
  /* ریشهٔ سایت = پوشهٔ همین اسکریپت منهای پوشهٔ assets.
     مهم: به نام فایل تکیه نمی‌کنیم، چون اسکریپت ممکن است dock.js باشد یا بخشی از
     bundle.js، و ممکن است «?v=...» داشته باشد. نسخهٔ پیشین در آن حالت‌ها ریشه را
     برابر خودِ آدرس بستهٔ اسکریپت می‌گرفت و همهٔ پیوندها به /assets/… می‌رسیدند. */
  function rootOf(src) {
    try {
      var u = new URL(src, location.href);
      u.search = ""; u.hash = "";
      return u.href.replace(/[^\/]*$/, "").replace(/assets\/$/, "");
    } catch (e) { return ""; }
  }
  /* روی وب، ریشه همان دامنه است؛ حساب‌کردنش از مسیر اسکریپت شکننده بود
     (به‌ویژه بعد از ادغام اسکریپت‌ها در bundle.js). فقط برای فایل محلی
     (file://) به مسیر اسکریپت تکیه می‌کنیم. */
  var ROOT = /^https?:$/.test(location.protocol)
    ? location.origin + "/"
    : (SELF ? rootOf(SELF) : location.href.replace(/[^\/]*$/, ""));
  function url(p) { try { return new URL(String(p == null ? "" : p).replace(/^\/+/, ""), ROOT).href; } catch (e) { return String(p || ""); } }

  function $(s, r) { return (r || D).querySelector(s); }
  function el(tag, cls, html) { var e = D.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return "\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9"[+d]; }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u200c\u200f\u200e]/g, "")
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[أإآا]/g, "ا")
      .replace(/[\u06f0-\u06f9]/g, function (d) { return String("\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9".indexOf(d)); })
      .replace(/\s+/g, " ").trim();
  }
  var store = {
    get: function (k, d) { try { var v = W.localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
    raw: function (k, d) { try { var v = W.localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  };

  /* ── شناسهٔ صفحهٔ جاری ──────────────────────────────────────────────── */
  function here() {
    var p = (location.pathname || "/").replace(/\/+$/, "");
    /* مسیر نسبت به ریشهٔ سایت */
    var rel = p.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
    return rel || "/";
  }
  var HERE = here();

  /* ── فهرست صفحه‌ها ──────────────────────────────────────────────────── */
  var GRADES = { "7": "هفتم", "8": "هشتم", "9": "نهم" };
  var BOOKS = {
    "7": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "آموزش قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["thinking", "تفکر و سبک زندگی"]],
    "8": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "آموزش قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["thinking", "تفکر و سبک زندگی"]],
    "9": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "آموزش قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["defa", "آمادگی دفاعی"]]
  };
  var BOOK_ICON = {
    math: "📐", science: "🔬", farsi: "📖", negaresh: "✍️", arabic: "🕌", english: "🌍",
    social: "🗺", religion: "🤲", quran: "📗", tech: "🛠", art: "🎨", thinking: "💡", defa: "🛡"
  };

  /* عنوان کتاب‌ها برای نمایش در ذخیره‌شده‌ها */
  var TITLES = {};
  (function () {
    var groups = [
      ["/", "خانه"],
      ["/jozve", "جزوه‌ها"],
      ["/jozve-share", "جزوهٔ همکلاسی‌ها"],
      ["/exam-bank", "بانک نمونه‌سؤال و مرور شب امتحان"],
      ["/exam-maker", "آزمون‌ساز"],
      ["/exam", "آزمون جامع"],
      ["/flashcards", "فلش‌کارت"],
      ["/study-tools", "ابزارهای مطالعه"],
      ["/toolbox", "جعبهٔ ابزار"],
      ["/pdf-tools", "جعبهٔ ابزار PDF"],
      ["/dashboard", "داشبورد پیشرفت"],
      ["/report", "کارنامهٔ تحلیلی"],
      ["/ai-studio.html", "دستیار هوشمند"],
      ["/class", "کلاس مجازی"],
      ["/class-support", "پشتیبانی کلاس"],
      ["/community", "زنگ تفریح"],
      ["/panel", "پنل من"],
      ["/panel-manager", "پنل مدیریت"],
      ["/panel-teacher", "پنل دبیر"],
      ["/profile", "حساب من"],
      ["/settings", "تنظیمات"],
      ["/about", "دربارهٔ ما"],
      ["/faq", "پرسش‌های پرتکرار"],
      ["/terms", "قوانین و شرایط"],
      ["/privacy", "حریم خصوصی"],
      ["/report-abuse", "گزارش تخلف"],
      ["/admin", "پنل مدیریت"]
    ];
    for (var i = 0; i < groups.length; i++) TITLES[groups[i][0]] = groups[i][1];
    for (var g in BOOKS) {
      for (var b = 0; b < BOOKS[g].length; b++) {
        var k = BOOKS[g][b][0], n = BOOKS[g][b][1];
        TITLES["/jozve/" + g + "/" + k] = n + " — پایهٔ " + GRADES[g];
        TITLES["/pages/" + k] = n + " — پایهٔ هشتم";
        TITLES["/g" + g + "/pages/" + k] = n + " — پایهٔ " + GRADES[g];
      }
    }
  })();
  function titleOf(path) {
    var p = String(path || "").replace(/\.html$/, "").replace(/^https?:\/\/[^\/]+/, "");
    if (TITLES[p]) return TITLES[p];
    if (/^\/?$/.test(p)) return "خانه";
    var last = p.split("/").pop() || "";
    return decodeURIComponent(last).replace(/[-_]/g, " ") || p;
  }
  function isHere(path) {
    var p = String(path || "").replace(/\.html$/, "").replace(/^\/+/, "");
    var h = HERE.replace(/^\/+/, "");
    return p === h || (p === "" && h === "");
  }

  /* ── گروه‌های منو ───────────────────────────────────────────────────── */
  function menuGroups() {
    var books = [];
    for (var g in BOOKS) {
      for (var i = 0; i < BOOKS[g].length; i++) {
        var k = BOOKS[g][i][0], n = BOOKS[g][i][1];
        books.push({
          t: n, d: "پایهٔ " + GRADES[g] + " · جزوهٔ کامل", i: BOOK_ICON[k] || "📖",
          u: "jozve/" + g + "/" + k + ".html", k: "جزوه " + n + " پایه " + GRADES[g] + " g" + g
        });
      }
    }
    return [
      {
        t: "درس‌خوانی", items: [
          { t: "جزوه‌ها", d: "فهرست همهٔ کتاب‌ها", i: "📚", u: "jozve.html", k: "جزوه درس" },
          { t: "بانک نمونه‌سؤال", d: "امتحان، مرور شب امتحان و پرسش تکمیلی", i: "🗂", u: "exam-bank.html", k: "نمونه سوال امتحان بانک مرور تکمیلی" },
          { t: "جزوهٔ همکلاسی‌ها", d: "جزوه‌ای که بچه‌ها گذاشته‌اند", i: "🧑‍🎓", u: "jozve-share.html", k: "اشتراک بارگذاری" },
          { t: "فلش‌کارت", d: "مرور سریع پرسش و پاسخ", i: "🃏", u: "flashcards.html", k: "فلش کارت مرور" },
          { t: "پیام‌رسان مدرسه", d: "کلاس گروهی، کانال هر درس، عکس و پیام", i: "🏫", u: "messenger.html", k: "پیام رسان مدرسه چت گروه کلاس کانال درس" },
        ]
      },
      {
        t: "آزمون و سنجش", items: [
          { t: "نمرات من", d: "کارنامه و نمرات امتحانات مدرسه", i: "📋", u: "my-grades.html", k: "نمرات من نمره کارنامه امتحان نمرات کارنامه مستمر" },
          { t: "آزمون‌های مدرسه", d: "امتحانات کلاسی و نوبت اول/دوم", i: "🏫", u: "panel-exams.html", k: "آزمون مدرسه امتحان مدرسه آزمون کلاسی" },
          { t: "آزمون جامع", d: "چهارگزینه‌ای تصادفی با نمرهٔ فوری", i: "📝", u: "exam.html", k: "آزمون تست امتحان" },
          { t: "آزمون‌ساز", d: "ساخت آزمون دلخواه از هر کتاب", i: "🧪", u: "exam-maker.html", k: "آزمون ساز بساز" },
          { t: "کارنامهٔ تحلیلی", d: "نتیجهٔ آزمون‌ها و نقطه‌ضعف‌ها", i: "📊", u: "report.html", k: "کارنامه گزارش نمره تحلیل" },
          { t: "داشبورد پیشرفت", d: "درصد پیشرفت هر کتاب", i: "📈", u: "dashboard.html", k: "داشبورد پیشرفت نمودار" }
        ]
      },
      {
        t: "ابزارها", items: [
          { t: "دانلود اپ دسکتاپ", d: "نسخهٔ ویندوز، ۴۶ کیلوبایت", i: "⬇", u: "download.html", k: "دانلود اپ دسکتاپ ویندوز exe نصب" },
          { t: "توییکر", d: "توییت با متن و عکس، عمومی یا خصوصی", i: "🐦", u: "tweaker.html", k: "توییت توییتر پست عکس عمومی خصوصی" },
          { t: "دستیار هوشمند", d: "پرسیدن پرسش درسی", i: "🤖", u: "ai-studio.html", k: "هوش مصنوعی دستیار سوال" },
          { t: "آزمایشگاه و ابزارها", d: "همهٔ ابزارهای تازهٔ سایت", i: "🧰", u: "toolbox.html", k: "ابزار آزمایشگاه" },
    { t: "ابزارهای مطالعه", d: "پومودورو، واژه‌نامه، متن‌خوان", i: "🧰", u: "study-tools.html", k: "ابزار مطالعه" },
    { t: "تختهٔ اشتراکی کلاس", d: "نوشتن، عکس و استیکر، هم‌زمان برای همه", i: "🖍️", u: "board.html", k: "تخته وایت برد اشتراکی هم‌زمان عکس استیکر کلاس" },
    { t: "لنسیج ای ای", d: "ساخت آزمون، خلاصه و فلش‌کارت از متن درس", i: "🤖", u: "ai-studio.html", k: "هوش مصنوعی ai آزمون ساز خلاصه فلش کارت" },
    { t: "جعبهٔ ابزار ریاضی", d: "ماشین‌حساب علمی، تبدیل یکا، حل معادله، هندسه", i: "🧮", u: "lab-math.html", k: "ماشین حساب ریاضی معادله تبدیل یکا هندسه" },
    { t: "برنامه‌ساز و تایمر تمرکز", d: "پومودورو و برنامهٔ شب امتحان", i: "⏱️", u: "lab-plan.html", k: "پومودورو تایمر تمرکز برنامه امتحان" },
    { t: "اتاق مطالعهٔ صوتی", d: "خواندن درس با صدا و پرسش صوتی", i: "🔊", u: "lab-audio.html", k: "صوتی خواندن متن به گفتار میکروفون" },
    { t: "داشبورد پیشرفت تحلیلی", d: "نمودار خوانده‌شده‌ها، آزمون‌ها و فعالیت", i: "📊", u: "lab-stats.html", k: "داشبورد پیشرفت نمودار آمار فعالیت" },
    { t: "تحلیل و پیش‌بینی نمره", d: "رادار مهارت و سه اقدام مؤثر", i: "🎯", u: "lab-insight.html", k: "پیش‌بینی نمره رادار تحلیل مهارت" },
          { t: "جعبهٔ ابزار", d: "معدل، ماشین‌حساب، تبدیل یکا", i: "🧮", u: "toolbox.html", k: "ماشین حساب معدل پومودورو" },
          { t: "ابزار PDF", d: "ادغام، جدا کردن، عکس به PDF", i: "📄", u: "pdf-tools.html", k: "پی دی اف pdf چاپ" },
          { t: "کلاس مجازی", d: "کلاس آنلاین، تخته و حضور و غیاب", i: "🎥", u: "class.html", k: "کلاس آنلاین مجازی" },
          { t: "زنگ تفریح", d: "گفت‌وگوی بچه‌های رهنما", i: "💬", u: "community.html", k: "گفتگو چت" },
        ]
      },
      {
        t: "حساب من", items: [
          { t: "پنل من", d: "میان‌بُرها و تنظیمات شخصی", i: "🎛", u: "panel.html", k: "پنل تنظیمات" },
          { t: "حساب من", d: "ورود، ثبت‌نام، رمز", i: "👤", u: "profile.html", k: "ورود ثبت نام حساب" },
          { t: "تنظیمات", d: "ظاهر، فونت و امکانات", i: "⚙️", u: "settings.html", k: "تنظیمات" }
        ]
      },
          {
        t: "راهنما و قوانین", items: [
          { t: "پرسش‌های پرتکرار", d: "پاسخ پرسش‌های رایج", i: "❓", u: "faq.html", k: "سوال متداول" },
          { t: "دربارهٔ ما", d: "رهنما چیست و برای کیست", i: "ℹ️", u: "about.html", k: "درباره تماس" },
          { t: "قوانین و شرایط", d: "شرایط استفاده", i: "⚖️", u: "terms.html", k: "قوانین شرایط" },
          { t: "حریم خصوصی", d: "چه داده‌ای ذخیره می‌شود", i: "🔒", u: "privacy.html", k: "حریم خصوصی داده" },
          { t: "گزارش تخلف", d: "اطلاع دادن محتوای نامناسب", i: "🚩", u: "report-abuse.html", k: "گزارش تخلف شکایت", danger: true }
        ]
      },
      { t: "جزوه‌های پایهٔ هفتم", items: books.filter(function (x) { return /g7$/.test(x.k); }) },
      { t: "جزوه‌های پایهٔ هشتم", items: books.filter(function (x) { return /g8$/.test(x.k); }) },
      { t: "جزوه‌های پایهٔ نهم", items: books.filter(function (x) { return /g9$/.test(x.k); }) }
    ];
  }

  /* ── خواندن «چیزهای ذخیره‌شدهٔ» خود سایت ────────────────────────────── */
  function allKeys() {
    var out = [];
    try { for (var i = 0; i < W.localStorage.length; i++) out.push(W.localStorage.key(i)); } catch (e) { }
    return out;
  }
  function countKeys(prefix) {
    var n = 0, k = allKeys();
    for (var i = 0; i < k.length; i++) if (k[i] && k[i].indexOf(prefix) === 0) n++;
    return n;
  }
  function bookmarks() {
    var list = store.get("r14:bookmarks", []) || [];
    if (!Array.isArray(list)) list = [];
    return list;
  }
  function recent() {
    var r = store.get("dk:recent", []) || [];
    return Array.isArray(r) ? r : [];
  }
  function rememberRecent() {
    try {
      var t = titleOf(HERE);
      var list = recent().filter(function (x) { return x && x.u !== HERE; });
      list.unshift({ u: HERE, t: t, at: Date.now() });
      store.set("dk:recent", list.slice(0, 12));
    } catch (e) { }
  }
  function continues() {
    var out = [];
    try {
      var pos = store.get("g8:lessonPos", null);
      if (pos && typeof pos === "object") {
        for (var u in pos) {
          if (!u) continue;
          out.push({ u: u, t: titleOf(u), at: pos[u] });
        }
      }
    } catch (e) { }
    var keys = allKeys();
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i] || "";
      if (k.indexOf("g8:pos:") !== 0) continue;
      var path = k.slice(7);
      if (!path) continue;
      if (out.some(function (x) { return x.u === path; })) continue;
      out.push({ u: path, t: titleOf(path), at: 0 });
    }
    return out.slice(0, 12);
  }

  /* ── پیام کوتاه ─────────────────────────────────────────────────────── */
  var toastBox = null, toastT = null;
  function toast(msg, bad) {
    if (W.R14 && !bad && typeof W.R14.toast === "function") { try { W.R14.toast(msg); return; } catch (e) { } }
    if (!toastBox) { toastBox = el("div", "dk-toast"); mount(toastBox); }
    toastBox.className = "dk-toast" + (bad ? " dk-bad" : "");
    toastBox.innerHTML = "<div>" + esc(msg) + "</div>";
    clearTimeout(toastT);
    toastT = setTimeout(function () { if (toastBox) toastBox.innerHTML = ""; }, 2800);
  }

  /* ── حالت شب و اشتراک‌گذاری (با تکیه بر هستهٔ سایت اگر بود) ─────────── */
  function isDark() { return D.documentElement.getAttribute("data-theme") === "dark"; }
  function toggleTheme() {
    var next = isDark() ? "light" : "dark";
    D.documentElement.setAttribute("data-theme", next);
    store.set("r14:theme", next);
    var btn = D.querySelector("[data-theme-toggle]");
    if (btn && btn.setAttribute) btn.setAttribute("data-theme", next);
    try { D.dispatchEvent(new CustomEvent("r14:theme", { detail: next })); } catch (e) { }
    syncRail();
  }
  function share() {
    var data = { title: D.title, text: (D.querySelector('meta[name="description"]') || {}).content || D.title, url: location.href };
    if (W.navigator && navigator.share) { try { navigator.share(data).catch(function () { }); return; } catch (e) { } }
    try {
      if (navigator.clipboard) { navigator.clipboard.writeText(location.href); toast("پیوند کپی شد 🔗"); return; }
    } catch (e) { }
    toast("پیوند: " + location.href);
  }
  /* ── حالت تمرکز و نصب اپلیکیشن ─────────────────────────────────────── */
  function focusOn() { return D.body && D.body.classList.contains("r14-focus"); }
  function toggleFocus() {
    var on = focusOn();
    if (W.R14 && typeof W.R14.focus === "function") { try { W.R14.focus(); on = focusOn(); } catch (e) { } }
    else { on = !on; D.body.classList.toggle("r14-focus", on); }
    store.set("r14:focus", on);
    syncRail();
    toast(on ? "حالت تمرکز روشن شد 🎯" : "حالت تمرکز خاموش شد");
  }
  var installEvt = null;
  W.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    installEvt = e;
    syncRail();
  });
  W.addEventListener("appinstalled", function () {
    installEvt = null;
    store.set("r14:installed", true);
    syncRail();
    toast("نصب شد! آیکون رهنما روی صفحه‌ات آمد 📲");
  });
  function startInstall() {
    if (!installEvt) { toast("از منوی مرورگر «افزودن به صفحهٔ خانه» را بزن.", true); return; }
    var e = installEvt;
    installEvt = null;
    try { e.prompt(); } catch (err) { }
    if (e.userChoice && e.userChoice.then) {
      e.userChoice.then(function (r) {
        toast(r && r.outcome === "accepted" ? "نصب شد! 📲" : "باشه، بعداً.");
        syncRail();
      });
    }
    syncRail();
  }

  function openSearch() {
    if (W.R14 && typeof W.R14.palette === "function") { try { W.R14.palette(); return; } catch (e) { } }
    openSheet();
    setTimeout(function () { if (sheetInput) sheetInput.focus(); }, 60);
  }
  function top() {
    try { W.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { W.scrollTo(0, 0); }
  }

  /* ══════════════════════ ساخت نوار پایین (موبایل) ══════════════════════ */
  var ICON = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V6a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v14a2.5 2.5 0 0 0-2.5 2.5H6a2 2 0 0 1-2-2z"/><path d="M4 19a2 2 0 0 0 2 2h11"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round"><path d="m12 4 2.4 5 5.6.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.6-.8Z"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M4 20V9M10 20V4M16 20v-7M22 20H2"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round"><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/></svg>',
    exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11.5 11.2 14 15.5 9"/><rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.6"/></svg>',
    install: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v10M8 10l4 4 4-4"/><path d="M5 18h14"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m5 14 7-7 7 7"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.7 7.4-4.3M8.3 13.3l7.4 4.3"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };

  /* ── محافظ: اگر والدی «fixed» را خنثی کرده باشد، به <html> می‌رویم ───── */
  var ROOT_EL = D.body, PIN_MODE = false;

  /* آزمونِ درست: عنصر را با bottom:0 می‌سازیم. اگر «fixed» واقعاً به پنجرهٔ مرورگر
     بسته باشد، لبهٔ پایینش برابر ارتفاع پنجره است. ولی اگر والدی «بلوک دربرگیرنده»
     ساخته باشد (مثل overflow:clip یا transform)، به کفِ سند می‌چسبد و عدد
     بزرگی می‌دهد. نسخهٔ قبلی از top:0 استفاده می‌کرد و در scrollY=0 اشتباه
     مثبت می‌داد؛ این نسخه این ایراد را ندارد. */
  function fixedIsHealthy(parent) {
    try {
      var host = parent || D.body;
      var p = el("div");
      p.style.cssText = "position:fixed;bottom:0;inset-inline-start:0;width:1px;height:1px;opacity:0;pointer-events:none";
      host.appendChild(p);
      var r = p.getBoundingClientRect();
      var vh = W.innerHeight || D.documentElement.clientHeight || 1;
      var okv = Math.abs(r.bottom - vh) < 3;
      if (p.parentNode) p.parentNode.removeChild(p);
      return okv;
    } catch (e) { return true; }
  }
  function mount(node) { (ROOT_EL || D.body).appendChild(node); }

  /* آخرین خط دفاع: اگر هیچ والدی اجازهٔ «fixed» ندهد، خودمان با جاوااسکریپت
     نوار را به پنجره می‌چسبانیم. کندتر است ولی همیشه کار می‌کند. */
  function pin() {
    if (!PIN_MODE) return;
    var y = W.pageYOffset || D.documentElement.scrollTop || 0;
    var vh = W.innerHeight || D.documentElement.clientHeight || 0;
    if (rail) {
      rail.style.position = "absolute";
      rail.style.top = (y + vh / 2) + "px";
      rail.style.transform = "translateY(-50%)";
    }
    if (bar) {
      var h = bar.offsetHeight || 62;
      bar.style.position = "absolute";
      bar.style.top = (y + vh - h) + "px";
      bar.style.transform = "none";
    }
    if (sheet && !sheet.hidden) { sheet.style.position = "absolute"; sheet.style.top = y + "px"; sheet.style.height = vh + "px"; }
    if (drawer && !drawer.hidden) { drawer.style.position = "absolute"; drawer.style.top = y + "px"; drawer.style.height = vh + "px"; }
    if (toastBox) { toastBox.style.position = "absolute"; toastBox.style.top = (y + vh - 90) + "px"; }
  }

  var bar = null, rail = null;
  function buildBar() {
    bar = el("nav", "dk-bar");
    bar.setAttribute("aria-label", "دسترسی سریع");
    var tabs = [
      { t: "خانه", i: ICON.home, h: "index.html", on: isHere("/") || /^\/(g7|g9)?\/?$/.test(HERE) },
      { t: "جزوه‌ها", i: ICON.book, h: "jozve.html", on: isHere("/jozve") },
      { t: "ذخیره‌شده‌ها", i: ICON.star, act: openSaved, badge: "saved" },
      { t: "کارنامه", i: ICON.chart, h: "report.html", on: isHere("/report") },
      { t: "منو", i: ICON.grid, act: openSheet }
    ];
    for (var i = 0; i < tabs.length; i++) {
      var tb = tabs[i];
      var n = el("button", "dk-tab" + (tb.on ? " on" : ""));
      n.type = "button";
      if (tb.h) n.setAttribute("aria-current", tb.on ? "page" : "false");
      n.innerHTML = tb.i + '<span class="dk-label">' + esc(tb.t) + "</span>" + (tb.badge ? '<span class="dk-dot" data-dkbadge="' + tb.badge + '" hidden></span>' : "");
      n.setAttribute("aria-label", tb.t);
      (function (node, cfg) {
        node.addEventListener("click", function () {
          if (cfg.act) cfg.act();
          else location.href = url(cfg.h);
        });
      })(n, tb);
      bar.appendChild(n);
    }
    mount(bar);
  }

  /* ══════════════════════ ساخت ریل کنار صفحه (دسکتاپ) ══════════════════ */
  function fab(icon, label, badge) {
    var b = el("button", "dk-fab");
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.innerHTML = icon + '<span class="dk-tip">' + esc(label) + "</span>" + (badge ? '<span class="dk-dot" data-dkbadge="' + badge + '" hidden></span>' : "");
    return b;
  }
  function buildRail() {
    rail = el("div", "dk-rail");
    rail.setAttribute("role", "group");
    rail.setAttribute("aria-label", "ابزارهای شناور");

    var fSearch = fab(ICON.search, "جست‌وجوی سریع (Ctrl + K)");
    fSearch.addEventListener("click", openSearch);
    rail.appendChild(fSearch);

    var fSaved = fab(ICON.star, "ذخیره‌شده‌ها", "saved");
    fSaved.addEventListener("click", openSaved);
    rail.appendChild(fSaved);

    var fReport = fab(ICON.chart, "کارنامه و پیشرفت");
    fReport.addEventListener("click", function () { location.href = url("report.html"); });
    rail.appendChild(fReport);

    var fExam = fab(ICON.exam, "آزمون جامع");
    fExam.addEventListener("click", function () { location.href = url("exam.html"); });
    rail.appendChild(fExam);

    var fAi = fab(ICON.spark, "دستیار هوشمند");
    fAi.addEventListener("click", function () { location.href = url("ai-studio.html"); });
    rail.appendChild(fAi);

    rail.appendChild(el("hr"));

    var fTheme = fab(ICON.moon, "روشن / تیره");
    fTheme.setAttribute("data-dktheme", "1");
    fTheme.addEventListener("click", toggleTheme);
    rail.appendChild(fTheme);

    var fFocus = fab(ICON.target, "حالت تمرکز: فقط متن");
    fFocus.setAttribute("data-dkfocus", "1");
    fFocus.setAttribute("aria-pressed", focusOn() ? "true" : "false");
    fFocus.addEventListener("click", toggleFocus);
    rail.appendChild(fFocus);

    var fInstall = fab(ICON.install, "نصب اپلیکیشن رهنما");
    fInstall.setAttribute("data-dkinstall", "1");
    fInstall.hidden = !installEvt;
    fInstall.addEventListener("click", startInstall);
    rail.appendChild(fInstall);

    var fShare = fab(ICON.share, "اشتراک‌گذاری این صفحه");
    fShare.addEventListener("click", share);
    rail.appendChild(fShare);

    var fTop = fab(ICON.up, "بازگشت به بالا");
    fTop.addEventListener("click", top);
    rail.appendChild(fTop);

    var fMenu = fab(ICON.grid, "همهٔ بخش‌ها");
    fMenu.addEventListener("click", openSheet);
    rail.appendChild(fMenu);

    mount(rail);
  }
  function syncRail() {
    var b = $("[data-dktheme]", rail);
    if (b) b.setAttribute("aria-pressed", isDark() ? "true" : "false");
    var fc = $("[data-dkfocus]", rail);
    if (fc) fc.setAttribute("aria-pressed", focusOn() ? "true" : "false");
    var ins = $("[data-dkinstall]", rail);
    if (ins) ins.hidden = !installEvt;
    syncBadges();
  }
  function syncBadges() {
    var n = bookmarks().length;
    var all = D.querySelectorAll("[data-dkbadge='saved']");
    for (var i = 0; i < all.length; i++) {
      all[i].hidden = !n;
      all[i].textContent = n > 99 ? "+۹۹" : fa(n);
    }
  }

  /* ══════════════════════ برگهٔ منو ══════════════════════ */
  var sheet = null, sheetBody = null, sheetInput = null;
  function openSheet() {
    if (!sheet) buildSheet();
    sheet.hidden = false;
    D.body.style.overflow = "hidden";
    paintSheet("");
    if (sheetInput) {
      sheetInput.value = "";
      try { if (!W.matchMedia || W.matchMedia("(min-width: 1024px)").matches) setTimeout(function () { sheetInput.focus(); }, 50); } catch (e) { }
    }
  }
  function closeSheet() { if (sheet) { sheet.hidden = true; D.body.style.overflow = ""; } }

  function buildSheet() {
    sheet = el("div", "dk-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "همهٔ بخش‌های رهنما");
    sheet.hidden = true;

    var panel = el("div", "dk-panel");
    panel.innerHTML =
      '<div class="dk-grab"></div>' +
      '<div class="dk-head">' +
        '<div><h3>همهٔ بخش‌های رهنما</h3><span class="dk-sub">درس، آزمون، ابزار و حساب — یک‌جا</span></div>' +
        '<button type="button" class="dk-x" aria-label="بستن">' + ICON.x + "</button>" +
      "</div>" +
      '<div class="dk-search">' + ICON.search + '<input type="search" placeholder="بنویس: ریاضی، آزمون، کارنامه، PDF…" aria-label="جست‌وجو در بخش‌ها" autocomplete="off" spellcheck="false"></div>' +
      '<div class="dk-body"></div>' +
      '<div class="dk-foot"><button type="button" class="dk-tab2" data-dkact="theme">روشن / تیره</button>' +
        '<button type="button" class="dk-tab2" data-dkact="focus">حالت تمرکز</button>' +
        '<button type="button" class="dk-tab2" data-dkact="install">نصب اپلیکیشن</button>' +
        '<button type="button" class="dk-tab2" data-dkact="share">اشتراک‌گذاری</button>' +
        '<button type="button" class="dk-tab2" data-dkact="top">بازگشت به بالا</button>' +
        '<span class="dk-note">میان‌بُر: Ctrl + K · Alt + S</span></div>';

    sheet.appendChild(panel);
    mount(sheet);

    sheetBody = $(".dk-body", sheet);
    sheetInput = $("input", sheet);
    $(".dk-x", sheet).addEventListener("click", closeSheet);
    sheet.addEventListener("click", function (e) { if (e.target === sheet) closeSheet(); });
    sheetInput.addEventListener("input", function () { paintSheet(sheetInput.value); });
    var acts = sheet.querySelectorAll("[data-dkact]");
    for (var i = 0; i < acts.length; i++) {
      acts[i].addEventListener("click", function () {
        var a = this.getAttribute("data-dkact");
        if (a === "theme") toggleTheme();
        else if (a === "focus") { closeSheet(); toggleFocus(); }
        else if (a === "install") startInstall();
        else if (a === "share") share();
        else if (a === "top") { closeSheet(); top(); }
      });
    }
  }

  function paintSheet(q) {
    if (!sheetBody) return;
    var nq = norm(q), html = "", shown = 0, groups = menuGroups();
    for (var i = 0; i < groups.length; i++) {
      var grp = groups[i], rows = [];
      for (var j = 0; j < grp.items.length; j++) {
        var it = grp.items[j];
        if (nq) {
          var hay = norm(it.t + " " + (it.d || "") + " " + (it.k || ""));
          if (hay.indexOf(nq) < 0) continue;
        }
        rows.push(it);
      }
      if (!rows.length) continue;
      html += '<div class="dk-sec"><h4>' + esc(grp.t) + "</h4><div class=\"dk-grid\">";
      for (var r = 0; r < rows.length; r++) {
        var it2 = rows[r];
        html += '<a class="dk-item' + (it2.danger ? " dk-danger" : "") + '" href="' + esc(url(it2.u)) + '"' + (isHere("/" + it2.u) ? ' aria-current="page"' : "") + ">" +
          '<span class="dk-ico">' + it2.i + "</span>" +
          '<span class="dk-tx"><b>' + esc(it2.t) + "</b>" + (it2.d ? "<span>" + esc(it2.d) + "</span>" : "") + "</span></a>";
        shown++;
      }
      html += "</div></div>";
    }
    sheetBody.innerHTML = shown ? html : '<div class="dk-empty">چیزی با «' + esc(q) + '» پیدا نشد.<br><b>مثلاً بنویس:</b> ریاضی، آزمون، کارنامه، PDF</div>';
  }

  /* ══════════════════════ کشوی ذخیره‌شده‌ها ══════════════════════ */
  var drawer = null, drawerBody = null, tabNow = "saved";
  var TABS = [
    { id: "saved", t: "⭐ ذخیره‌شده‌ها" },
    { id: "resume", t: "▸ ادامهٔ مطالعه" },
    { id: "mine", t: "🗂 کتابخانهٔ من" }
  ];
  function openSaved() {
    if (!drawer) buildDrawer();
    drawer.hidden = false;
    D.body.style.overflow = "hidden";
    paintDrawer();
  }
  function closeSaved() { if (drawer) { drawer.hidden = true; D.body.style.overflow = ""; } }

  function buildDrawer() {
    drawer = el("aside", "dk-drawer");
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-modal", "true");
    drawer.setAttribute("aria-label", "ذخیره‌شده‌ها");
    drawer.hidden = true;
    var tabsHtml = "";
    for (var i = 0; i < TABS.length; i++) {
      tabsHtml += '<button type="button" class="dk-tab2" role="tab" data-dktab="' + TABS[i].id + '" aria-selected="' + (i === 0 ? "true" : "false") + '">' + TABS[i].t + "</button>";
    }
    var inner = el("div");
    inner.style.cssText = "display:flex;flex-direction:column;height:100%;min-height:0";
    inner.innerHTML =
      '<div class="dk-head"><div><h3>ذخیره‌شده‌ها</h3><span class="dk-sub">هرچه در این دستگاه نگه داشته‌ای</span></div>' +
        '<button type="button" class="dk-x" aria-label="بستن">' + ICON.x + "</button></div>" +
      '<div class="dk-tabs" role="tablist">' + tabsHtml + "</div>" +
      '<div class="dk-saved"></div>';
    drawer.appendChild(inner);
    mount(drawer);
    drawerBody = $(".dk-saved", drawer);
    $(".dk-x", drawer).addEventListener("click", closeSaved);
    drawer.addEventListener("click", function (e) { if (e.target === drawer) closeSaved(); });
    var tb = drawer.querySelectorAll("[data-dktab]");
    for (var k = 0; k < tb.length; k++) {
      tb[k].addEventListener("click", function () {
        tabNow = this.getAttribute("data-dktab");
        for (var m = 0; m < tb.length; m++) tb[m].setAttribute("aria-selected", tb[m] === this ? "true" : "false");
        paintDrawer();
      });
    }
  }

  function row(icon, title, sub, href, label) {
    return '<div class="dk-row"><span class="dk-ico">' + icon + "</span>" +
      '<span class="dk-tx"><b>' + esc(title) + "</b>" + (sub ? "<span>" + esc(sub) + "</span>" : "") + "</span>" +
      '<a class="dk-go" href="' + esc(href) + '">' + esc(label || "باز کن") + "</a></div>";
  }

  function paintDrawer() {
    if (!drawerBody) return;
    var html = "";
    if (tabNow === "saved") {
      var list = bookmarks();
      if (!list.length) {
        html = '<div class="dk-empty">هنوز صفحه‌ای ذخیره نکرده‌ای.<br>در منو یا کنار هر کارت، دکمهٔ ⭐ را بزن تا اینجا جمع شود.</div>';
      } else {
        html += '<div class="dk-stats"><div class="dk-stat"><b>' + fa(list.length) + "</b><span>صفحهٔ ذخیره‌شده</span></div>" +
          '<div class="dk-stat"><b>' + fa(continues().length) + "</b><span>درس نیمه‌کاره</span></div></div>";
        for (var i = 0; i < list.length; i++) {
          var u = list[i];
          html += row("⭐", titleOf(u), u, url(u.replace(/^\/+/, "")), "برو");
        }
      }
    } else if (tabNow === "resume") {
      var c = continues();
      if (!c.length) html = '<div class="dk-empty">جایی برای ادامه نیست.<br>یک جزوه را باز کن؛ خودش محل رهاکردن را یادش می‌ماند.</div>';
      else for (var j = 0; j < c.length; j++) html += row("▸", c[j].t, c[j].u, url(c[j].u.replace(/^\/+/, "")), "ادامه");
    } else {
      var read = countKeys("g8:read:"), notes = countKeys("g8:notes:"), hl = countKeys("g8:hl:"), ex = store.get("g8:exams", null);
      var exN = Array.isArray(ex) ? ex.length : (ex && typeof ex === "object" ? Object.keys(ex).length : 0);
      var rec = recent();
      html += '<div class="dk-stats">' +
        '<div class="dk-stat"><b>' + fa(read) + "</b><span>درس خوانده‌شده</span></div>" +
        '<div class="dk-stat"><b>' + fa(notes) + "</b><span>یادداشت</span></div>" +
        '<div class="dk-stat"><b>' + fa(hl) + "</b><span>هایلایت</span></div>" +
        '<div class="dk-stat"><b>' + fa(exN) + "</b><span>آزمون ثبت‌شده</span></div></div>";
      html += row("📊", "کارنامهٔ تحلیلی", "نتیجهٔ آزمون‌ها و نقطه‌ضعف‌ها", url("report.html"), "باز کن");
      html += row("🧰", "مرکز ابزارها", "معدل، تاریخ، یادداشت، آزمون، فرمول و کارت", url("tools.html"), "باز کن");
    html += row("📈", "داشبورد پیشرفت", "درصد پیشرفت هر کتاب", url("dashboard.html"), "باز کن");
    html += row("🖍️", "تختهٔ اشتراکی", "نوشتن، عکس و استیکر — هم‌زمان برای همه", url("board.html"), "باز کن");
    html += row("🤖", "لنسیج ای ای", "ساخت آزمون، خلاصه و فلش‌کارت از متن درس", url("ai-studio.html"), "باز کن");
    html += row("🧮", "جعبهٔ ابزار ریاضی", "ماشین‌حساب علمی، تبدیل یکا، حل معادله", url("lab-math.html"), "باز کن");
    html += row("⏱️", "برنامه‌ساز و تایمر تمرکز", "پومودورو و برنامهٔ روزبه‌روز تا شب امتحان", url("lab-plan.html"), "باز کن");
    html += row("🔊", "اتاق مطالعهٔ صوتی", "درس را با صدا گوش کن و جمله‌به‌جمله دنبال کن", url("lab-audio.html"), "باز کن");
    html += row("📊", "داشبورد پیشرفت تحلیلی", "نمودار خوانده‌شده‌ها، آزمون‌ها و نقشهٔ فعالیت", url("lab-stats.html"), "باز کن");
    html += row("🎯", "تحلیل و پیش‌بینی نمره", "رادار مهارت، نمرهٔ پیش‌بینی و سه اقدام مؤثر", url("lab-insight.html"), "باز کن");
      if (rec.length) {
        html += '<div class="dk-sec"><h4>اخیراً دیدی</h4></div>';
        for (var k = 0; k < rec.length; k++) html += row("🕘", rec[k].t, rec[k].u, url(String(rec[k].u).replace(/^\/+/, "")), "برو");
      }
    }
    drawerBody.innerHTML = html;
  }

  /* ── میان‌بُرها ─────────────────────────────────────────────────────── */
  function keys() {
    D.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (sheet && !sheet.hidden) { closeSheet(); return; }
        if (drawer && !drawer.hidden) { closeSaved(); return; }
      }
      var t = e.target, tag = t && t.tagName ? t.tagName.toLowerCase() : "";
      var typing = tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === "k" || e.key === "K")) {
        /* اگر پالت اصلی سایت هست، همان باز می‌شود تا دوتایی نشود */
        if (W.R14 && typeof W.R14.palette === "function") return;
        e.preventDefault();
        (sheet && !sheet.hidden) ? closeSheet() : openSheet();
        return;
      }
      if (typing) return;
      /* میان‌بُر امن: Alt + S برای ذخیره‌شده‌ها (روی حرف‌ها مزاحم نمی‌شود) */
      if (e.altKey && (e.key === "s" || e.key === "S")) { e.preventDefault(); openSaved(); }
    });
  }

  /* ── راه‌اندازی ─────────────────────────────────────────────────────── */
  function start() {
    try {
      if (!D.body) return;
      D.documentElement.classList.add("dock-on");
      try { if (W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches) D.documentElement.classList.add("dk-nomotion"); } catch (e) { }
      /* اگر <body> یا یکی از والدها «fixed» را خنثی کرده باشد:
         اول به <html> می‌رویم؛ اگر آنجا هم نشد، با جاوااسکریپت میخ‌کردن را روشن می‌کنیم. */
      ROOT_EL = D.body;
      if (!fixedIsHealthy(D.body)) {
        if (fixedIsHealthy(D.documentElement)) {
          ROOT_EL = D.documentElement;
        } else {
          ROOT_EL = D.documentElement;
          PIN_MODE = true;
        }
      }
      buildBar();
      buildRail();
      keys();
      rememberRecent();
      syncRail();
      /* هر دکمه‌ای در هر صفحهٔ سایت می‌تواند نوار شناور را باز کند */
      D.addEventListener("click", function (e) {
        var t = e.target && e.target.closest ? e.target.closest("[data-dock-open],[data-dock-saved]") : null;
        if (!t) return;
        e.preventDefault();
        if (t.hasAttribute("data-dock-saved")) openSaved(); else openSheet();
      });
      if (PIN_MODE) {
        W.addEventListener("scroll", pin, { passive: true });
        W.addEventListener("resize", pin, { passive: true });
        pin();
      }
      requestAnimationFrame(function () { D.documentElement.classList.add("dk-ready"); });

      /* ------------------------------------------------------------------
         ترمیم پیوندهای منو
         چند اسکریپت، منوهای سایت را در زمان اجرا می‌سازند و مسیرها را با
         تکیه بر «نام فایل خودشان» حساب می‌کنند. بعد از ادغام در bundle.js،
         این حساب غلط شد و پیوندها به /assets/… یا به پوشهٔ صفحهٔ جاری
         (مثل /jozve/8/panel.html) می‌رسیدند و ۴۰۴ می‌دادند.
         این تابع هر پیوند منو را به نشانی مطلقِ ریشهٔ سایت برمی‌گرداند؛
         چند بار هم اجرا می‌شود تا پیوندهایی که دیر ساخته می‌شوند را بگیرد.
         ------------------------------------------------------------------ */
      function fixNavLinks() {
        var PATH = /^(?:(?:g7|g9)\/index\.html|pages\/[A-Za-z-]+\.html|jozve\/[789]\/[A-Za-z-]+\.html|[A-Za-z-]+\.html)$/;
        var nodes = D.querySelectorAll(".header-nav a[href], .app-nav a[href], .dk-panel a[href], .dk-bar a[href], .dk-rail a[href], .footer-nav a[href], .site-footer a[href]");
        for (var i = 0; i < nodes.length; i++) {
          var a = nodes[i], raw = a.getAttribute("href");
          if (!raw || /^(mailto:|tel:|javascript:|#)/i.test(raw)) continue;
          var path = null, m = raw.match(/\/assets\/(.+)$/);
          if (m && PATH.test(m[1])) path = m[1];
          else if (!/^[a-z]+:/i.test(raw) && PATH.test(raw)) path = raw;
          if (!path) continue;
          try {
            var abs = new URL(path, ROOT).href;
            if (abs !== a.href) a.setAttribute("href", abs);
          } catch (e) { }
        }
      }
      fixNavLinks();
      setTimeout(fixNavLinks, 400);
      setTimeout(fixNavLinks, 1500);
      if (W.MutationObserver) {
        try {
          var mo = new W.MutationObserver(function () { fixNavLinks(); });
          mo.observe(D.body, { childList: true, subtree: true });
          setTimeout(function () { mo.disconnect(); }, 6000);
        } catch (e) { }
      }
      /* اگر کتابخانهٔ نشان‌کردن صفحه‌ها عوض شد، نشان را تازه کن */
      W.addEventListener("storage", function (e) { if (e && e.key === "r14:bookmarks") syncBadges(); });
      D.addEventListener("visibilitychange", function () { if (!D.hidden) syncBadges(); });
      try { D.dispatchEvent(new CustomEvent("dock:ready")); } catch (e) { }
    } catch (e) { /* در بدترین حالت، سایت مثل قبل کار می‌کند */ }
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start, { once: true });
  else start();

  W.Dock = {
    open: openSheet,
    saved: openSaved,
    toast: toast,
    bookmarks: bookmarks,
    titles: TITLES
  };
})();

/* ==========================================================================
   بستنِ تضمینی «پنل مشاور همکار» (hk-panel.js)
   --------------------------------------------------------------------------
   پنل مشاور خودش برای data-hk-close هندلر دارد، ولی دکمه‌اش زیر عنصرهای دیگر
   می‌افتاد و کلیک به آن نمی‌رسید. این لایه در مرحلهٔ capture گوش می‌دهد، پس
   پیش از هر هندلر دیگری اجرا می‌شود و مستقل از آن‌ها پنل را می‌بندد.
   ضمناً کلید Escape و کلیک روی پس‌زمینه هم پنل را می‌بندند.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  function shut() {
    var dr = D.querySelector(".hk-drawer");
    var bd = D.querySelector(".hk-bd");
    if (dr) { dr.classList.remove("open"); dr.setAttribute("aria-hidden", "true"); }
    if (bd) bd.classList.remove("open");
    return !!(dr || bd);
  }
  D.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest("[data-hk-close]")) {
      e.preventDefault();
      e.stopPropagation();
      shut();
      return;
    }
    /* کلیک روی پس‌زمینهٔ تیره هم می‌بندد */
    if (t.classList && (t.classList.contains("hk-bd") || t.classList.contains("bd"))) shut();
  }, true);
  D.addEventListener("keydown", function (e) {
    if (e.key === "Escape" || e.key === "Esc") shut();
  });
  /* اگر پنل باز بماند و صفحه بسته شود، وضعیت را پاک می‌کنیم */
  W.addEventListener("pagehide", shut);
})();
