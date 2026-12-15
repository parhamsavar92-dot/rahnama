/* ============================================================================
   ai-pro.js — «گزینه‌های فوق‌پیشرفتهٔ» دستیار رهنما
   ----------------------------------------------------------------------------
   این فایل روی ai-studio.js سوار می‌شود و بدون دست‌زدن به منطق گفتگو،
   کنترل‌های تازه را اضافه می‌کند:

     ۱) پنل گزینه‌ها با ۱۶ «حالت پاسخ» (معلم، سقراطی، آزمون‌ساز، کارت‌ساز،
        خلاصه‌ساز، فرمول‌نویس، گام‌به‌گام، مترجم، برنامه‌ریز، مربی آزمون،
        ساده‌ساز، تحلیل دوطرفه، پژوهشگر، یادداشت‌بردار، برنامه‌نویس، واژه‌آموز)
     ۲) عمق، طول، قالب، لحن و زبان پاسخ + ارقام/قالب‌بندی
     ۳) کنترل منبع: وب روشن/خاموش، «فقط منابع سایت»، «حالت سخت‌گیر»
     ۴) تنظیم دقیق: دما (خلاقیت) و سقف پاسخ و تعداد آیتم آزمون/کارت
     ۵) ۸ پیش‌تنظیم آمادهٔ یک‌کلیکی (شب امتحان، حل تمرین، آزمون آزمایشی…)
     ۶) کتابخانهٔ ۳۲ پرامپت آماده با جست‌وجو
     ۷) ۱۴ دستور سریع با «/» و منوی پیشنهاد
     ۸) میان‌برهای صفحه‌کلید و «حالت تمرکز»
     ۹) دکمه‌های پیام: ساده‌تر، عمیق‌تر، ادامه، فلش‌کارت

   همهٔ گزینه‌ها در localStorage می‌مانند و به بدنهٔ درخواست (/api/ai) اضافه
   می‌شوند؛ سرور خودش دوباره اعتبارسنجی و محدود می‌کند.
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  if (W.RhnAI) return;

  var KEY = "r15:aiopts:v1";

  /* ---------------------------------------------------------------- داده‌ها */
  var DEF = {
    mode: "teacher", depth: "balanced", length: "medium", format: "plain",
    tone: "friendly", lang: "auto", strict: false, siteOnly: false, noWeb: false,
    temperature: 0.35, maxTokens: 3000, count: 6, focus: false
  };

  var MODES = [
    { id: "teacher", em: "🎓", label: "معلم خصوصی", desc: "شهود، تعریف، مثال، جمع‌بندی" },
    { id: "socratic", em: "🤔", label: "پرسشگر سقراطی", desc: "با سؤال راهنمایی می‌کند" },
    { id: "quiz", em: "📝", label: "آزمون‌ساز", desc: "چهارگزینه‌ای با کلید پاسخ" },
    { id: "flashcards", em: "🗂", label: "کارت‌ساز", desc: "پرسش و پاسخ کوتاه" },
    { id: "summary", em: "✂️", label: "خلاصه‌ساز", desc: "فشرده و نکته‌وار" },
    { id: "stepbystep", em: "🪜", label: "حل گام‌به‌گام", desc: "مرحله‌دار با بررسی درستی" },
    { id: "formula", em: "🧮", label: "فرمول‌نویس", desc: "فرمول با معنی هر نماد" },
    { id: "translate", em: "🌍", label: "مترجم", desc: "ترجمه + نکتهٔ گرامری" },
    { id: "plan", em: "🗓", label: "برنامه‌ریز", desc: "جدول روزبه‌روز" },
    { id: "exam_coach", em: "🎯", label: "مربی آزمون", desc: "تله‌ها و مدیریت زمان" },
    { id: "simplify", em: "🫧", label: "ساده‌ساز", desc: "زبان ساده و تشبیه" },
    { id: "debate", em: "⚖️", label: "تحلیل دوطرفه", desc: "موافق، مخالف، جمع‌بندی" },
    { id: "research", em: "🔎", label: "پژوهشگر", desc: "منبع‌دار و شفاف" },
    { id: "notes", em: "📒", label: "یادداشت‌بردار", desc: "روش کرنل" },
    { id: "essay", em: "✍️", label: "انشا و نگارش", desc: "پرورش موضوع و بندنویسی" },
    { id: "vocab", em: "📖", label: "واژه‌آموز", desc: "معنی، مثال، آزمون" }
  ];
  var DEPTHS = [
    { id: "fast", label: "سریع", desc: "کوتاه و مستقیم" },
    { id: "balanced", label: "متعادل", desc: "حالت معمول" },
    { id: "deep", label: "عمیق", desc: "نقشهٔ فکر + لایهٔ پیشرفته" }
  ];
  var LENGTHS = [
    { id: "short", label: "کوتاه", desc: "≈۱۲۰ واژه" },
    { id: "medium", label: "متوسط", desc: "۲۵۰–۵۵۰ واژه" },
    { id: "long", label: "مفصل", desc: "۷۰۰–۱۲۰۰ واژه" }
  ];
  var FORMATS = [
    { id: "plain", label: "پاراگراف", desc: "روان و زیرعنوان‌دار" },
    { id: "bullets", label: "فهرست", desc: "بولت‌های کوتاه" },
    { id: "table", label: "جدول", desc: "مقایسه و جمع‌بندی" },
    { id: "steps", label: "مراحل", desc: "۱، ۲، ۳ …" }
  ];
  var TONES = [
    { id: "friendly", label: "دوستانه" },
    { id: "teacher", label: "معلمانه" },
    { id: "formal", label: "رسمی" },
    { id: "playful", label: "شاد" }
  ];
  var LANGS = [
    { id: "auto", label: "خودکار" },
    { id: "fa", label: "فارسی" },
    { id: "en", label: "انگلیسی" },
    { id: "ar", label: "عربی" }
  ];

  var PRESETS = [
    { label: "🌙 شب امتحان", set: { mode: "summary", depth: "fast", length: "short", format: "bullets" } },
    { label: "🪜 حل تمرین ریاضی", set: { mode: "stepbystep", depth: "deep", length: "medium", format: "steps" } },
    { label: "🧠 یادگیری عمیق", set: { mode: "teacher", depth: "deep", length: "long", format: "table" } },
    { label: "📝 آزمون آزمایشی", set: { mode: "quiz", depth: "balanced", length: "medium", format: "plain", count: 10 } },
    { label: "🗂 حفظ سریع", set: { mode: "flashcards", depth: "fast", length: "short", count: 12 } },
    { label: "🌍 ترجمهٔ متن", set: { mode: "translate", depth: "balanced", length: "medium", format: "plain" } },
    { label: "🗓 برنامهٔ مطالعه", set: { mode: "plan", depth: "balanced", length: "medium", format: "table" } },
    { label: "📚 فقط از جزوهٔ سایت", set: { mode: "teacher", siteOnly: true, strict: true, format: "bullets" } }
  ];

  var LIB = [
    { g: "ریاضی", t: "توضیح یک مفهوم ریاضی", d: "با مثال عددی و اشتباه رایج", p: "مفهوم «...» را برای دانش‌آموز پایهٔ ... توضیح بده؛ از شهود شروع کن، بعد تعریف دقیق، بعد یک مثال حل‌شده و در پایان دو اشتباه رایج." },
    { g: "ریاضی", t: "حل مسئلهٔ کلامی", d: "داده‌ها، راهبرد، حل", p: "این مسئلهٔ کلامی را حل کن و هر مرحله را توضیح بده: ..." },
    { g: "ریاضی", t: "تمرین سطح‌بندی‌شده", d: "آسان تا چالشی", p: "از مبحث «...» ۶ تمرین بده: دو آسان، دو متوسط، دو چالشی — با پاسخ کوتاه در پایان." },
    { g: "ریاضی", t: "پیدا کردن خطای محاسبه", d: "کجای حل غلط است", p: "این حل را بررسی کن، اولین خطای محاسبه را پیدا کن و توضیح بده چرا غلط است: ..." },
    { g: "علوم", t: "آزمایش ساده با وسایل خانه", d: "قابل انجام در خانه", p: "برای مفهوم «...» یک آزمایش ساده با وسایل خانه طراحی کن: وسایل، مراحل، چه چیزی را مشاهده کنیم و چرا." },
    { g: "علوم", t: "تفاوت دو مفهوم علمی", d: "جدول مقایسه", p: "تفاوت «...» و «...» را در یک جدول سه‌ستونی (ویژگی، اولی، دومی) توضیح بده و یک مثال برای هرکدام بزن." },
    { g: "علوم", t: "چرخه یا فرایند علمی", d: "مرحله‌به‌مرحله", p: "فرایند «...» را مرحله‌به‌مرحله توضیح بده و بگو در هر مرحله چه چیزی تغییر می‌کند." },
    { g: "فارسی", t: "تحلیل آرایه‌های ادبی", d: "بیت به بیت", p: "آرایه‌های ادبی این بیت را پیدا کن و برای هرکدام توضیح کوتاه بده: ..." },
    { g: "فارسی", t: "معنی و مفهوم شعر", d: "زبان ساده", p: "این بیت را به زبان ساده معنی کن، بعد مفهوم و پیام اصلی‌اش را بگو: ..." },
    { g: "فارسی", t: "انشا با ساختار", d: "مقدمه، بدنه، نتیجه", p: "یک انشای کوتاه دربارهٔ «...» بنویس با مقدمهٔ جذاب، سه بند بدنه و نتیجه‌گیری؛ لحن مناسب پایهٔ ..." },
    { g: "فارسی", t: "دستور زبان", d: "نقش کلمه‌ها", p: "در این جمله نقش دستوری هر کلمه را مشخص کن و توضیح بده: ..." },
    { g: "عربی", t: "ترجمهٔ متن عربی", d: "واژه‌به‌واژه + روان", p: "این متن عربی را اول واژه‌به‌واژه و بعد روان ترجمه کن: ..." },
    { g: "عربی", t: "قواعد و صرف فعل", d: "با جدول", p: "صرف فعل «...» را در زمان‌های ... در جدول بنویس و یک مثال برای هر صیغه بزن." },
    { g: "مطالعات", t: "خط زمان رویدادها", d: "ترتیب تاریخی", p: "رویدادهای «...» را به ترتیب زمانی با سال و یک جملهٔ توضیح فهرست کن." },
    { g: "مطالعات", t: "علت و پیامد", d: "زنجیرهٔ علت‌ها", p: "علت‌ها و پیامدهای «...» را در دو ستون بنویس و زنجیرهٔ علت و معلولی را توضیح بده." },
    { g: "دینی", t: "پیام آیه یا حدیث", d: "معنی + پیام", p: "معنی این آیه/حدیث را بگو و سه پیام کاربردی برای زندگی روزمره از آن استخراج کن: ..." },
    { g: "انگلیسی", t: "گرامر با مثال", d: "قاعده + تمرین", p: "قاعدهٔ «...» را با سه مثال و سه تمرین (با پاسخ) توضیح بده." },
    { g: "انگلیسی", t: "واژه‌های تازه در جمله", d: "کاربرد واقعی", p: "برای این ۱۰ واژه یک جملهٔ ساده و یک جملهٔ پیشرفته بساز: ..." },
    { g: "مهارت مطالعه", t: "برنامهٔ ۷ روزه", d: "قابل اجرا", p: "برای آزمون «...» یک برنامهٔ ۷ روزه بده: روز، موضوع، مدت، کار مشخص و معیار انجام." },
    { g: "مهارت مطالعه", t: "روش مرور فعال", d: "تکنیک یادگیری", p: "برای این فصل سه تکنیک مرور فعال پیشنهاد بده و بگو هرکدام چقدر وقت می‌برد: ..." },
    { g: "مهارت مطالعه", t: "غلبه بر فراموشی", d: "تکرار فاصله‌دار", p: "برای حفظ کردن «...» یک جدول تکرار فاصله‌دار ۱۴ روزه بساز." },
    { g: "عمومی", t: "خلاصهٔ هر متن", d: "کوتاه و دقیق", p: "این متن را خلاصه کن: سه خط لبّ مطلب، پنج نکتهٔ کلیدی، یک جدول جمع‌بندی.\n\n" },
    { g: "عمومی", t: "سؤال‌های احتمالی آزمون", d: "پیش‌بینی سؤال", p: "از این فصل ۱۰ سؤال احتمالی آزمون بساز (۴ تشریحی، ۴ چهارگزینه‌ای، ۲ کاربردی) با پاسخ." },
    { g: "عمومی", t: "مقایسهٔ دو گزینه", d: "جدول تصمیم", p: "«...» و «...» را در جدول مقایسه کن (معیار، اولی، دومی، کدام بهتر و چرا)." },
    { g: "عمومی", t: "توضیح برای کلاس", d: "ارائهٔ ۳ دقیقه‌ای", p: "یک ارائهٔ ۳ دقیقه‌ای دربارهٔ «...» بنویس: شروع جذاب، سه نکتهٔ اصلی، پایان‌بندی." },
    { g: "عمومی", t: "پاسخ به سؤال چندبخشی", d: "هیچ بخشی جا نیفتد", p: "این سؤال چند بخش دارد؛ برای هر بخش زیرعنوان بگذار و کامل پاسخ بده: ..." },
    { g: "عمومی", t: "رفع اشتباه مفهومی", d: "باور غلط رایج", p: "دربارهٔ «...» سه باور غلط رایج را بگو، هرکدام را رد کن و درستش را توضیح بده." },
    { g: "عمومی", t: "ساخت فلش‌کارت", d: "قابل چاپ", p: "از این متن ۱۵ فلش‌کارت بساز (پرسش ← پاسخ کوتاه) و در پایان جدول دوستونی بده:\n\n" },
    { g: "عمومی", t: "آزمون چهارگزینه‌ای", d: "با کلید پاسخ", p: "از این متن ۱۰ سؤال چهارگزینه‌ای بساز با کلید پاسخ و توضیح یک‌خطی:\n\n" },
    { g: "عمومی", t: "انشا و پرورش موضوع", d: "مقدمه، بدنه و نتیجه", p: "یک انشای شیوا و جذاب دربارهٔ «...» بنویس؛ با مقدمهٔ گیرا، سه بند بدنه با آرایه‌های ادبی و بند نتیجه‌گیری آموزنده." },
    { g: "عمومی", t: "ترجمه + تحلیل", d: "متن انگلیسی", p: "این متن انگلیسی را ترجمه کن، ساختار گرامری جمله‌های سخت را توضیح بده و ۵ واژهٔ کلیدی را جدا کن:\n\n" },
    { g: "عمومی", t: "پرسش سقراطی", d: "یادگیری با سؤال", p: "دربارهٔ «...» فقط با پرسش راهنمایی کن؛ پاسخ را نگو تا خودم کشف کنم." }
  ];

  var SLASH = [
    { c: "خلاصه", d: "خلاصهٔ متن", t: "این متن را خلاصه کن: سه خط لبّ مطلب، بعد نکته‌های کلیدی و یک جدول جمع‌بندی.\n\n" },
    { c: "آزمون", d: "ساخت آزمون", t: "از این متن ۱۰ سؤال چهارگزینه‌ای با کلید پاسخ و توضیح کوتاه بساز:\n\n" },
    { c: "فلش‌کارت", d: "کارت پرسش/پاسخ", t: "از این متن ۱۵ فلش‌کارت بساز (پرسش ← پاسخ کوتاه) و جدول پایانی بده:\n\n" },
    { c: "ترجمه", d: "ترجمهٔ دقیق", t: "این متن را ترجمه کن، نکته‌های گرامری را توضیح بده و ۵ واژهٔ کلیدی را جدا کن:\n\n" },
    { c: "برنامه", d: "برنامهٔ مطالعه", t: "برای این هدف یک برنامهٔ مطالعهٔ هفتگی بده (روز، موضوع، مدت، کار مشخص، معیار انجام):\n\n" },
    { c: "فرمول", d: "فرمول و نمادها", t: "فرمول‌های این مبحث را با معنی هر نماد، واحد و یک مثال عددی بنویس:\n\n" },
    { c: "ساده", d: "ساده‌تر توضیح بده", t: "این را طوری توضیح بده که یک دانش‌آموز پایهٔ ششم هم بفهمد؛ با یک تشبیه روزمره:\n\n" },
    { c: "عمیق", d: "عمیق‌تر", t: "این موضوع را عمیق‌تر توضیح بده: لایه‌های علمی، استثناها، ارتباط با درس‌های دیگر و یک مثال پیشرفته:\n\n" },
    { c: "مقایسه", d: "جدول مقایسه", t: "این دو را در جدول مقایسه کن (معیار، اولی، دومی، نتیجه):\n\n" },
    { c: "انشا", d: "انشا و نگارش خلاق", t: "یک انشای شیوا و جذاب دربارهٔ این موضوع بنویس (مقدمه، بدنه، نتیجه‌گیری و آرایه‌ها):\n\n" },
    { c: "سقراطی", d: "با سؤال راهنمایی کن", t: "این موضوع را با روش سقراطی یاد بده: فقط پرسش بپرس و راهنمایی کوچک بده، پاسخ نهایی را نگو:\n\n" },
    { c: "جدول", d: "خروجی جدولی", t: "این مطلب را در یک جدول حداکثر چهارستونی جمع‌بندی کن:\n\n" },
    { c: "واژه", d: "واژه‌آموزی", t: "این واژه‌ها را با معنی، تلفظ، مثال در جمله و مترادف/متضاد توضیح بده و در پایان آزمون جای‌خالی بگذار:\n\n" }
  ];

  /* ---------------------------------------------------------------- وضعیت */
  var S = load();
  var ONESHOT = null;
  var SERVER = { modes: [], limits: null };

  function clone(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }
  function load() {
    var o = clone(DEF);
    try {
      var raw = W.localStorage.getItem(KEY);
      if (raw) {
        var j = JSON.parse(raw);
        for (var k in DEF) if (j[k] !== undefined) o[k] = j[k];
      }
    } catch (e) { }
    /* مقادیر بیرون از بازه را برگردان */
    o.temperature = Math.max(0, Math.min(1, Number(o.temperature) || 0.35));
    o.maxTokens = Math.max(400, Math.min(8000, Number(o.maxTokens) || 3000));
    o.count = Math.max(3, Math.min(15, Math.round(Number(o.count) || 6)));
    return o;
  }
  function save() {
    try { W.localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
  }
  function payload() {
    var o = ONESHOT ? Object.assign({}, S, ONESHOT) : S;
    return {
      mode: o.mode, depth: o.depth, length: o.length, format: o.format, tone: o.tone,
      lang: o.lang, count: o.count, strict: !!o.strict, siteOnly: !!o.siteOnly,
      noWeb: !!(o.noWeb || o.siteOnly), temperature: o.temperature, maxTokens: o.maxTokens
    };
  }
  function fa(n) { return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function el(tag, cls, html) {
    var e = D.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function modeOf(id) { for (var i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i]; return MODES[0]; }
  function labelOf(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label; return id; }

  /* --------------------------------------------------------- نوار گزینه‌ها */
  function refresh() {
    var wrap = D.querySelector(".composer-wrap");
    if (!wrap) return;
    var box = D.getElementById("optChips");
    if (!box) {
      box = el("div", "opt-chips");
      box.id = "optChips";
      box.setAttribute("aria-label", "گزینه‌های فعال دستیار");
      var note = wrap.querySelector(".c-note");
      if (note && note.parentNode === wrap) wrap.insertBefore(box, note);
      else wrap.appendChild(box);
    }
    var m = modeOf(S.mode);
    var items = [];
    items.push({ k: "mode", txt: m.em + " " + m.label, on: true, lead: true });
    items.push({ k: "depth", txt: "عمق: " + labelOf(DEPTHS, S.depth) });
    items.push({ k: "length", txt: "طول: " + labelOf(LENGTHS, S.length) });
    items.push({ k: "format", txt: "قالب: " + labelOf(FORMATS, S.format) });
    items.push({ k: "tone", txt: "لحن: " + labelOf(TONES, S.tone) });
    if (S.lang !== "auto") items.push({ k: "lang", txt: "زبان: " + labelOf(LANGS, S.lang) });
    if (S.siteOnly) items.push({ k: "siteOnly", txt: "فقط منابع سایت", on: true, flag: true });
    if (S.strict) items.push({ k: "strict", txt: "سخت‌گیر", on: true, flag: true });
    if (S.noWeb && !S.siteOnly) items.push({ k: "noWeb", txt: "بدون وب", on: true, flag: true });
    if (S.mode === "quiz" || S.mode === "flashcards" || S.mode === "vocab") {
      items.push({ k: "count", txt: fa(S.count) + " مورد" });
    }

    box.innerHTML = items.map(function (it) {
      return '<button type="button" class="ochip' + (it.on ? " on" : "") + (it.lead ? " lead" : "") +
        '" data-ochip="' + it.k + '">' + it.txt +
        (it.flag ? '<span class="x" data-ochip-del="' + it.k + '">✕</span>' : "") + "</button>";
    }).join("");

    var btn = D.getElementById("optsBtn");
    if (btn) {
      var armed = S.mode !== DEF.mode || S.siteOnly || S.strict || S.noWeb || S.lang !== "auto";
      btn.classList.toggle("armed", armed);
    }
    try { D.body.classList.toggle("rhn-focus", !!S.focus); } catch (e) { }
  }

  /* ---------------------------------------------------------- ساخت پنل */
  var sheet = null, mask = null, bodyBox = null, activeTab = "set";

  function chipGroup(list, cur, key, cols) {
    return list.map(function (o) {
      return '<button type="button" class="opt-pick' + (cur === o.id ? " on" : "") + '" data-set="' + key + '" data-val="' + o.id + '">' +
        (o.em ? '<span class="em">' + o.em + "</span>" : "") +
        "<b>" + o.label + "</b>" + (o.desc ? "<small>" + o.desc + "</small>" : "") + "</button>";
    }).join("");
  }
  function seg(list, cur, key) {
    return list.map(function (o) {
      return '<button type="button" class="' + (cur === o.id ? "on" : "") + '" data-set="' + key + '" data-val="' + o.id + '">' + o.label + "</button>";
    }).join("");
  }

  function renderBody() {
    if (!bodyBox) return;
    if (activeTab === "lib") return renderLib();
    if (activeTab === "keys") return renderKeys();

    var modeCard = modeOf(S.mode);
    var limit = SERVER.limits || { temperature: [0, 1], maxTokens: [400, 8000], count: [3, 15] };
    bodyBox.innerHTML =
      '<div class="opt-sec">' +
        '<h4>⚡ پیش‌تنظیم آماده <span class="hint">یک کلیک، چند گزینه با هم</span></h4>' +
        '<div class="opt-presets">' + PRESETS.map(function (p, i) {
          return '<button type="button" data-preset="' + i + '">' + p.label + "</button>";
        }).join("") + "</div>" +
      "</div>" +

      '<div class="opt-sec">' +
        '<h4>🎛 حالت پاسخ <span class="hint">' + modeCard.desc + "</span></h4>" +
        '<div class="opt-grid">' + chipGroup(MODES, S.mode, "mode") + "</div>" +
      "</div>" +

      '<div class="opt-sec">' +
        '<h4>🧠 عمق پاسخ</h4>' +
        '<div class="opt-seg" data-seg="depth">' + seg(DEPTHS, S.depth, "depth") + "</div>" +
      "</div>" +

      '<div class="opt-sec">' +
        '<h4>📏 طول پاسخ</h4>' +
        '<div class="opt-seg" data-seg="length">' + seg(LENGTHS, S.length, "length") + "</div>" +
      "</div>" +

      '<div class="opt-sec">' +
        '<h4>🧱 قالب خروجی</h4>' +
        '<div class="opt-grid four">' + chipGroup(FORMATS, S.format, "format") + "</div>" +
      "</div>" +

      '<div class="opt-sec">' +
        '<h4>🗣 لحن</h4>' +
        '<div class="opt-grid four">' + chipGroup(TONES, S.tone, "tone") + "</div>" +
      "</div>" +

      '<div class="opt-sec">' +
        '<h4>🌐 زبان پاسخ</h4>' +
        '<div class="opt-seg" data-seg="lang">' + seg(LANGS, S.lang, "lang") + "</div>" +
      "</div>" +

      '<div class="opt-sec">' +
        '<h4>📚 منبع و دقت</h4>' +
        row("جست‌وجوی زندهٔ وب", "منابع جهانی و ویکی‌پدیا", "web", !S.noWeb && !S.siteOnly) +
        row("فقط منابع سایت رهنما", "پاسخ فقط از جزوه‌های خود سایت", "siteOnly", S.siteOnly) +
        row("حالت سخت‌گیر (بدون حدس)", "هر جا مطمئن نبود، صریح می‌گوید", "strict", S.strict) +
      "</div>" +

      '<div class="opt-sec">' +
        '<h4>⚙️ تنظیم دقیق</h4>' +
        '<div class="opt-row"><span class="lbl">خلاقیت (دما)<small>پایین = دقیق‌تر، بالا = متنوع‌تر</small></span>' +
          '<input type="range" class="opt-range" id="optTemp" min="' + limit.temperature[0] + '" max="' + limit.temperature[1] +
          '" step="0.05" value="' + S.temperature + '"><span class="opt-val" id="optTempV">' + fa(S.temperature.toFixed(2)).replace(".", "٫") + "</span></div>" +
        '<div class="opt-row"><span class="lbl">سقف طول پاسخ<small>تعداد توکن؛ بیشتر = پاسخ بلندتر</small></span>' +
          '<input type="range" class="opt-range" id="optTok" min="' + limit.maxTokens[0] + '" max="' + limit.maxTokens[1] +
          '" step="100" value="' + S.maxTokens + '"><span class="opt-val" id="optTokV">' + fa(S.maxTokens) + "</span></div>" +
        '<div class="opt-row"><span class="lbl">تعداد آیتم آزمون/کارت<small>فقط در حالت آزمون‌ساز، کارت‌ساز و واژه‌آموز</small></span>' +
          '<input type="range" class="opt-range" id="optCnt" min="' + limit.count[0] + '" max="' + limit.count[1] +
          '" step="1" value="' + S.count + '"><span class="opt-val" id="optCntV">' + fa(S.count) + "</span></div>" +
      "</div>" +

      '<div class="opt-sec">' +
        '<h4>🖥 نمایش</h4>' +
        row("حالت تمرکز", "نوار گفتگوها پنهان می‌شود", "focus", S.focus) +
      "</div>";

    bodyBox.querySelectorAll("[data-set]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-set"), v = b.getAttribute("data-val");
        S[k] = v;
        if (k === "mode") {
          if (v === "summary") { S.length = "short"; S.format = "bullets"; }
          if (v === "quiz" || v === "flashcards" || v === "vocab") S.format = "plain";
          if (v === "stepbystep" || v === "plan") S.format = "steps";
        }
        commit();
        renderBody();
      });
    });
    bodyBox.querySelectorAll("[data-preset]").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = PRESETS[+b.getAttribute("data-preset")];
        if (!p) return;
        Object.assign(S, p.set);
        commit(); renderBody();
        toast("پیش‌تنظیم «" + p.label.replace(/^\S+\s/, "") + "» اعمال شد");
      });
    });
    bodyBox.querySelectorAll("[data-sw]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-sw");
        if (k === "web") { S.noWeb = !S.noWeb; if (!S.noWeb) S.siteOnly = false; }
        else S[k] = !S[k];
        if (k === "siteOnly" && S.siteOnly) S.noWeb = false;
        commit(); renderBody();
      });
    });
    var t = bodyBox.querySelector("#optTemp");
    if (t) t.addEventListener("input", function () {
      S.temperature = +t.value;
      var v = bodyBox.querySelector("#optTempV");
      if (v) v.textContent = fa(S.temperature.toFixed(2)).replace(".", "٫");
      commit(true);
    });
    var tk = bodyBox.querySelector("#optTok");
    if (tk) tk.addEventListener("input", function () {
      S.maxTokens = +tk.value;
      var v = bodyBox.querySelector("#optTokV");
      if (v) v.textContent = fa(S.maxTokens);
      commit(true);
    });
    var cn = bodyBox.querySelector("#optCnt");
    if (cn) cn.addEventListener("input", function () {
      S.count = +cn.value;
      var v = bodyBox.querySelector("#optCntV");
      if (v) v.textContent = fa(S.count);
      commit(true);
    });
  }

  function row(title, sub, key, on) {
    return '<div class="opt-row"><span class="lbl">' + title + "<small>" + sub + "</small></span>" +
      '<button type="button" class="opt-sw' + (on ? " on" : "") + '" data-sw="' + key + '" role="switch" aria-checked="' + (on ? "true" : "false") + '" aria-label="' + title + '"></button></div>';
  }

  function renderLib(q) {
    var query = String(q == null ? (D.getElementById("libSearch") || {}).value || "" : q).trim();
    var groups = {}, order = [];
    LIB.forEach(function (it) {
      var hay = (it.t + " " + it.d + " " + it.g + " " + it.p).toLowerCase();
      if (query && hay.indexOf(query.toLowerCase()) < 0) return;
      if (!groups[it.g]) { groups[it.g] = []; order.push(it.g); }
      groups[it.g].push(it);
    });
    var html = '<input type="search" class="lib-search" id="libSearch" placeholder="جست‌وجو در ۳۲ پرامپت آماده…" value="' + escapeAttr(query) + '">';
    if (!order.length) html += '<div class="lib-empty">چیزی پیدا نشد. واژهٔ دیگری امتحان کن.</div>';
    order.forEach(function (g) {
      html += '<div class="lib-group"><b>' + g + "</b>" + groups[g].map(function (it) {
        return '<button type="button" class="lib-item" data-lib="' + escapeAttr(it.p) + '">' + it.t + "<small>" + it.d + "</small></button>";
      }).join("") + "</div>";
    });
    bodyBox.innerHTML = html;
    var s = bodyBox.querySelector("#libSearch");
    if (s) {
      s.addEventListener("input", function () { var v = s.value; renderLib(v); var s2 = bodyBox.querySelector("#libSearch"); if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); } });
    }
    bodyBox.querySelectorAll("[data-lib]").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = b.getAttribute("data-lib");
        if (!W.AIStudio) return;
        W.AIStudio.setInput(p);
        closeSheet();
      });
    });
  }

  function renderKeys() {
    var rows = [
      ["Enter", "ارسال پیام"], ["Shift + Enter", "خط تازه"], ["Esc", "توقف پاسخ / بستن پنل"],
      ["Ctrl + Enter", "ارسال از هر جای کادر"], ["Ctrl + ,", "بازکردن پنل گزینه‌ها"],
      ["Ctrl + B", "نمایش/پنهان‌کردن فهرست گفتگوها"], ["Ctrl + K", "گفتگوی تازه"],
      ["/", "منوی دستورهای سریع"], ["Ctrl + P", "خروجی مارک‌داون گفتگو"]
    ];
    bodyBox.innerHTML =
      '<div class="opt-sec"><h4>⌨️ میان‌برهای صفحه‌کلید</h4><div class="kbd-list">' +
      rows.map(function (r) { return '<div class="kbd-row"><span>' + r[0] + "</span><span>" + r[1] + "</span></div>"; }).join("") +
      "</div></div>" +
      '<div class="opt-sec"><h4>💡 نکته‌های کارآمد</h4>' +
      '<div class="kbd-list">' +
      '<div class="kbd-row"><span>/</span><span>با تایپ «/» در کادر نوشتن، ۱۴ دستور آماده باز می‌شود.</span></div>' +
      '<div class="kbd-row"><span>🎛</span><span>«حالت پاسخ» را عوض کن تا یک پاسخ با ساختار تازه بگیرد.</span></div>' +
      '<div class="kbd-row"><span>🪄</span><span>روی هر پاسخ، «ساده‌تر» یا «عمیق‌تر» را بزن تا همان جواب بازنویسی شود.</span></div>' +
      '<div class="kbd-row"><span>📚</span><span>«فقط منابع سایت» را روشن کن تا فقط از جزوه‌های رهنما جواب بدهد.</span></div>' +
      "</div></div>";
  }

  function commit(silent) {
    save(); refresh();
    if (!silent) { /* پنل باز می‌ماند؛ فقط نوار به‌روز می‌شود */ }
  }
  function toast(m) {
    try { if (W.HK && W.HK.toast) return W.HK.toast(m); } catch (e) { }
    var t = el("div", "", m);
    t.style.cssText = "position:fixed;bottom:18px;inset-inline-start:50%;transform:translateX(-50%);background:#111827;color:#fff;padding:9px 14px;border-radius:12px;font:700 .8rem Vazirmatn,sans-serif;z-index:120;box-shadow:0 12px 30px -18px #000";
    D.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 1900);
  }
  function escapeAttr(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function build() {
    if (sheet) return;
    mask = el("div", "opt-sheet-mask");
    mask.id = "optMask";
    sheet = el("aside", "opt-sheet");
    sheet.id = "optSheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "گزینه‌های دستیار");
    sheet.innerHTML =
      '<div class="opt-head"><div><h3>گزینه‌های دستیار</h3><small id="optHeadSub">رفتار پاسخ را دقیق تنظیم کن</small></div>' +
        '<button class="opt-x" id="optClose" aria-label="بستن">✕</button></div>' +
      '<div class="opt-tabs">' +
        '<button class="opt-tab on" data-tab="set">تنظیمات</button>' +
        '<button class="opt-tab" data-tab="lib">کتابخانه</button>' +
        '<button class="opt-tab" data-tab="keys">میان‌بر</button>' +
      "</div>" +
      '<div class="opt-body" id="optBody"></div>' +
      '<div class="opt-foot"><button class="btn" id="optReset">بازنشانی</button>' +
        '<button class="btn primary" id="optDone">تمام</button></div>';
    D.body.appendChild(mask);
    D.body.appendChild(sheet);
    bodyBox = sheet.querySelector("#optBody");

    sheet.querySelectorAll(".opt-tab").forEach(function (b) {
      b.addEventListener("click", function () {
        activeTab = b.getAttribute("data-tab");
        sheet.querySelectorAll(".opt-tab").forEach(function (x) { x.classList.toggle("on", x === b); });
        renderBody();
      });
    });
    sheet.querySelector("#optClose").addEventListener("click", closeSheet);
    sheet.querySelector("#optDone").addEventListener("click", closeSheet);
    sheet.querySelector("#optReset").addEventListener("click", function () {
      for (var k in DEF) S[k] = DEF[k];
      commit(); renderBody(); toast("گزینه‌ها به حالت پیش‌فرض برگشت");
    });
    mask.addEventListener("click", closeSheet);
  }

  function openSheet(tab) {
    build();
    if (tab) {
      activeTab = tab;
      sheet.querySelectorAll(".opt-tab").forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-tab") === tab); });
    }
    mask.classList.add("on");
    sheet.classList.add("open");
    renderBody();
    var f = sheet.querySelector("[data-set].on");
    if (f && f.focus) try { f.focus({ preventScroll: true }); } catch (e) { }
  }
  function closeSheet() {
    if (!sheet) return;
    mask.classList.remove("on");
    sheet.classList.remove("open");
  }

  /* ---------------------------------------------------------- دکمهٔ پیام‌ها */
  function quick(act, m) {
    if (!m || m.role !== "assistant" || !W.AIStudio) return;
    if (W.AIStudio.isBusy()) { toast("یک پاسخ در حال آمدن است…"); return; }
    var body = String(m.content || "").slice(0, 6000);
    var head = "";
    if (act === "simplify") {
      ONESHOT = { mode: "simplify", depth: "fast", length: "short", format: "bullets" };
      head = "این پاسخ را ساده‌تر و کوتاه‌تر بازنویسی کن؛ جمله‌های کوتاه، یک تشبیه روزمره و بدون اصطلاح تخصصی. پاسخ تازه:\n\n";
    } else if (act === "deepen") {
      ONESHOT = { mode: "teacher", depth: "deep", length: "long", format: "plain" };
      head = "این پاسخ را عمیق‌تر کن: لایه‌های علمی، استثناها، یک مثال دوم و ارتباط با درس‌های دیگر را اضافه کن:\n\n";
    } else if (act === "continue") {
      ONESHOT = { depth: "deep", length: "medium" };
      head = "ادامهٔ همین پاسخ را بنویس؛ از جایی که قطع شد با جزئیات بیشتر و یک مثال تازه:\n\n";
    } else if (act === "cards") {
      ONESHOT = { mode: "flashcards", length: "short", count: Math.max(6, S.count) };
      head = "از این پاسخ فلش‌کارت بساز (پرسش ← پاسخ کوتاه) و در پایان جدول دوستونی بده:\n\n";
    } else return;

    W.AIStudio.send(head + body);
    ONESHOT = null;
  }

  /* ------------------------------------------------------- کتابخانه/منو */
  function buildSlashMenu() {
    var wrap = D.querySelector(".composer-wrap");
    if (!wrap || D.getElementById("slashMenu")) return;
    var box = el("div", "slash-menu");
    box.id = "slashMenu";
    box.setAttribute("role", "listbox");
    box.innerHTML = SLASH.map(function (s, i) {
      return '<button type="button" class="slash-item" role="option" data-slash="' + i + '">' +
        "<code>/" + s.c + "</code><span>" + s.c + "</span><small>" + s.d + "</small></button>";
    }).join("");
    wrap.appendChild(box);
    box.addEventListener("mousedown", function (e) {
      var b = e.target.closest("[data-slash]");
      if (!b) return;
      e.preventDefault();
      applySlash(+b.getAttribute("data-slash"));
    });
  }
  var slashIdx = 0, slashOpen = false;

  function slashState() {
    var input = D.getElementById("input");
    if (!input) return null;
    var v = input.value;
    var m = /^\/([^\s\/]*)$/.exec(v);
    if (!m) return null;
    return { q: m[1], input: input };
  }
  function showSlash() {
    var st = slashState();
    var box = D.getElementById("slashMenu");
    if (!box) return;
    if (!st) { box.classList.remove("on"); slashOpen = false; return; }
    var q = st.q.toLowerCase();
    var items = SLASH.map(function (s, i) { return { s: s, i: i }; })
      .filter(function (x) { return !q || x.s.c.indexOf(q) > -1 || x.s.d.indexOf(q) > -1; });
    if (!items.length) { box.classList.remove("on"); slashOpen = false; return; }
    if (slashIdx >= items.length) slashIdx = 0;
    box.innerHTML = items.map(function (x, k) {
      return '<button type="button" class="slash-item' + (k === slashIdx ? " on" : "") + '" role="option" data-slash="' + x.i + '">' +
        "<code>/" + x.s.c + "</code><span>" + x.s.c + "</span><small>" + x.s.d + "</small></button>";
    }).join("");
    box.classList.add("on");
    slashOpen = true;
  }
  function applySlash(i) {
    var s = SLASH[i];
    if (!s || !W.AIStudio) return;
    W.AIStudio.setInput(s.t);
    var box = D.getElementById("slashMenu");
    if (box) box.classList.remove("on");
    slashOpen = false;
  }

  /* --------------------------------------------------------------- رویدادها */
  function bind() {
    /* دکمهٔ پنل در نوار بالا */
    var bar = D.querySelector(".topbar");
    if (bar && !D.getElementById("optsBtn")) {
      var b = el("button", "tb-btn rhn-opts-btn");
      b.id = "optsBtn";
      b.type = "button";
      b.title = "گزینه‌های دستیار";
      b.setAttribute("aria-label", "گزینه‌های دستیار");
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg><span class="dot"></span>';
      b.addEventListener("click", function () { openSheet("set"); });
      var before = D.getElementById("exportBtn");
      if (before && before.parentNode) before.parentNode.insertBefore(b, before);
      else bar.appendChild(b);
    }

    buildSlashMenu();

    D.addEventListener("keydown", function (e) {
      var input = D.getElementById("input");
      var typing = input && D.activeElement === input;

      /* منوی / */
      if (typing && slashOpen) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          var box = D.getElementById("slashMenu");
          var n = box ? box.querySelectorAll(".slash-item").length : 0;
          if (n) {
            slashIdx = (slashIdx + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
            e.preventDefault(); e.stopPropagation();
            var st = slashState(); slashIdx = Math.max(0, slashIdx); showSlash();
            return;
          }
        }
        if (e.key === "Escape") { var bb = D.getElementById("slashMenu"); if (bb) bb.classList.remove("on"); slashOpen = false; e.stopPropagation(); return; }
        if (e.key === "Enter" || e.key === "Tab") {
          var st2 = slashState();
          if (st2) {
            var q = st2.q.toLowerCase();
            var items = SLASH.map(function (s, i) { return { s: s, i: i }; })
              .filter(function (x) { return !q || x.s.c.indexOf(q) > -1 || x.s.d.indexOf(q) > -1; });
            var pick = items[Math.min(slashIdx, items.length - 1)];
            if (pick) {
              e.preventDefault(); e.stopPropagation();
              applySlash(pick.i);
              return;
            }
          }
        }
      }

      if (e.ctrlKey || e.metaKey) {
        var k = String(e.key || "").toLowerCase();
        if (k === "," || e.key === ",") { e.preventDefault(); openSheet("set"); return; }
        if (k === "p") { e.preventDefault(); if (W.AIStudio) W.AIStudio.exportChat(); return; }
      }
      if (e.key === "Escape") { closeSheet(); }
    }, true);

    D.addEventListener("input", function (e) {
      if (e.target && e.target.id === "input") { slashIdx = 0; showSlash(); }
    }, true);

    D.addEventListener("click", function (e) {
      var c = e.target.closest && e.target.closest("[data-ochip]");
      if (c) {
        var del = e.target.closest("[data-ochip-del]");
        if (del) {
          var k = del.getAttribute("data-ochip-del");
          S[k] = false;
          commit(); renderBody();
          return;
        }
        openSheet("set");
      }
    });
  }

  /* ------------------------------------------- خواندن توانایی‌ها از سرور */
  function loadCapabilities() {
    fetch("/api/ai/options", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j) return;
        if (j.limits) SERVER.limits = j.limits;
        if (Array.isArray(j.modes) && j.modes.length) {
          var byId = {};
          j.modes.forEach(function (m) { byId[m.id] = m.label; });
          MODES.forEach(function (m) { if (byId[m.id]) m.label = byId[m.id]; });
        }
        if (sheet && sheet.classList.contains("open")) renderBody();
      })
      .catch(function () { });
  }

  /* --------------------------------------- ردیف حالت‌ها در صفحهٔ خوش‌آمد */
  function welcomeRow() {
    var w = D.getElementById("welcome");
    if (!w || D.getElementById("wModeRow")) return;
    var row = el("div", "w-mode-row");
    row.id = "wModeRow";
    row.innerHTML = '<span class="w-mode-lbl">حالت پاسخ:</span>' +
      MODES.slice(0, 8).map(function (m) {
        return '<button type="button" data-wmode="' + m.id + '"' + (S.mode === m.id ? ' class="on"' : "") + ">" +
          m.em + " " + m.label + "</button>";
      }).join("") +
      '<button type="button" data-wmode="__more" class="more">همهٔ ۱۶ حالت ←</button>';
    w.appendChild(row);
    row.addEventListener("click", function (e) {
      var b = e.target.closest("[data-wmode]");
      if (!b) return;
      var id = b.getAttribute("data-wmode");
      if (id === "__more") { openSheet("set"); return; }
      S.mode = id;
      commit();
      row.querySelectorAll("[data-wmode]").forEach(function (x) {
        x.classList.toggle("on", x.getAttribute("data-wmode") === id);
      });
      var input = D.getElementById("input");
      if (input) input.focus();
    });
  }

  /* ------------------------------------------------------------- راه‌اندازی */
  function start() {
    bind();
    refresh();
    welcomeRow();
    loadCapabilities();
    if (S.focus) D.body.classList.add("rhn-focus");
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start);
  else start();

  W.RhnAI = {
    state: S, payload: payload, refresh: refresh, quick: quick,
    open: openSheet, close: closeSheet,
    reset: function () { for (var k in DEF) S[k] = DEF[k]; commit(); },
    modes: MODES, library: LIB, slash: SLASH
  };
})();
