/* ==========================================================================
   رهنما — هستهٔ ساخت فلش‌کارت  |  fc-core.js
   --------------------------------------------------------------------------
   چرا این فایل جدا شده است؟
   پیش‌تر ساخت کارت‌ها داخل study.js بود و آزمون‌پذیر نبود؛ همین باعث شد
   چند اشکال واقعی دیده نشود:
     • پرسش‌های مبهم مثل «نکتهٔ کلیدی را کامل کن» که پاسخ را لو می‌داد یا
       با متن کارت جور نبود.
     • کارت‌های تکراری از نکته‌های مشترک چند درس.
     • کارت‌هایی که «پرسش» و «پاسخ»شان یکی بود (مثل تعریف‌های خالی).
     • جفت‌های تمرینی (۳x + ۵x → ۳x و ۵x) مثل یک واژهٔ واژه‌نامه پرسیده
       می‌شدند و بی‌معنا بودند.
   اینجا یک تابع خالص و بدون DOM است: ورودی دادهٔ دروس، خروجی فهرست کارت.
   هم در مرورگر (window.HKFC) و هم در Node (require) کار می‌کند تا آزمون
   خودکار داشته باشد. آزمون: tests/flashcards.test.mjs
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HKFC = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ارقام فارسی/عربی و عملگرها: نشانهٔ اینکه متن یک عبارت ریاضی است،
     نه یک واژهٔ واژه‌نامه. */
  var EXPR = /[0-9\u06F0-\u06F9\u0660-\u0669+\-*/×÷=<>^²³√|]/;

  function clean(s) {
    return String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  }

  function isExpression(s) {
    return EXPR.test(clean(s));
  }

  function normKey(s) {
    return clean(s)
      .replace(/\u200c/g, " ")
      .replace(/[يى]/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[.,،؛:!؟?()"'«»\[\]{}]/g, " ")
      .replace(/[۰-۹]/g, function (d) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); })
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  /* کوتاه‌کردن متن برای نمایش در صورت کارت */
  function clip(s, n) {
    var t = clean(s);
    return t.length > n ? t.slice(0, n - 1) + "…" : t;
  }

  /* یک واژهٔ واژه‌نامه را داخل نکته پیدا می‌کند و جای خالی می‌سازد.
     بلندترین واژه برنده است تا «قدر مطلق» بر «عدد» ترجیح داده شود. */
  var WORD_CH = /[\u0621-\u064A\u066E-\u06D3\u200c]/;

  /* همهٔ جاهایی که واژه به‌صورت «کلمهٔ مستقل» آمده است، نه داخل کلمهٔ
     مرکب. نمونهٔ واقعی: «مَثَل» داخل «مثل‌نویسی» گرفته می‌شد و پرسش
     بی‌معنا می‌شد؛ «ـانِ» هم پسوند داخل «یَکتُبانِ» بود. */
  function occurrences(text, term) {
    var out = [], from = 0;
    for (;;) {
      var i = text.indexOf(term, from);
      if (i < 0) break;
      var before = i > 0 ? text.charAt(i - 1) : "";
      var after = text.charAt(i + term.length);
      if ((!before || !WORD_CH.test(before)) && (!after || !WORD_CH.test(after))) out.push(i);
      from = i + 1;
    }
    return out;
  }

  function clozeFromPoint(point, terms) {
    var p = clean(point);
    if (p.length < 18) return null;
    var best = null;
    (terms || []).forEach(function (t) {
      var term = clean(t && t[0]);
      if (!term || term.length < 4 || isExpression(term)) return;
      if (!occurrences(p, term).length) return;
      if (!best || term.length > best.length) best = term;
    });
    if (!best) return null;
    /* همهٔ تکرارهای واژه خالی می‌شوند؛ وگرنه اگر همان واژه دو بار در جمله
       آمده باشد، پاسخ در متن پرسش لو می‌رود. */
    var pos = occurrences(p, best);
    var masked = p;
    for (var i = pos.length - 1; i >= 0; i--) {
      masked = masked.slice(0, pos[i]) + "………" + masked.slice(pos[i] + best.length);
    }
    if (masked.indexOf("………") === -1) return null;
    return { q: "جای خالی را پر کن: " + masked, a: best, kind: "cloze" };
  }

  /* وقتی واژهٔ واژه‌نامه‌ای در نکته نیست، ابتدای همان جمله را به‌عنوان
     سرنخ می‌دهیم و بقیه را باید دانش‌آموز کامل کند. سرنخ دقیقاً از متن
     خودِ جزوه گرفته می‌شود، پس هیچ محتوایی ساخته نمی‌شود. */
  function cueFromPoint(point) {
    var p = clean(point);
    if (p.length < 40) return null;
    var words = p.split(" ");
    if (words.length < 6) return null;
    var target = Math.max(14, Math.round(p.length * 0.45));
    var head = "";
    for (var i = 0; i < words.length - 2; i++) {
      head += (i ? " " : "") + words[i];
      if (head.length >= target) break;
    }
    if (head.length < 12 || head.length >= p.length - 6) return null;
    return { q: "کامل کن: «" + head + " …»", a: p, kind: "complete" };
  }

  /* الگوی «اصطلاح: توضیح» داخل خودِ نکته */
  function splitPair(text) {
    var t = clean(text);
    var m = /^([^:：]{3,42})[:：]\s*(.{3,})$/.exec(t);
    if (!m) return null;
    return { q: "«" + clean(m[1]) + "» یعنی چه؟", a: clean(m[2]), kind: "pair" };
  }

  /* ساخت کارت از یک درس */
  function cardsOfLesson(lesson, kind) {
    var out = [];
    var title = clean(lesson.t) || clean(lesson.id);
    var id = clean(lesson.id);
    var book = clean(lesson.b);
    var terms = (lesson.terms || []).filter(function (t) {
      if (!t) return false;
      var a = clean(t[0]), b = clean(t[1]);
      /* تعریف‌های توخالی («هیچ»، «—»، تک‌حرفی) کارت بی‌معنا می‌سازند.
         نمونهٔ واقعی: «۲x + ۳y» با پاسخ «هیچ» به‌صورت تمرین پرسیده می‌شد. */
      if (!a || !b || b.length < 2) return false;
      if (/^(هیچ|ندارد|خیر|نه|—|-)$/.test(b)) return false;
      return normKey(a) !== normKey(b);
    });
    var pts = (lesson.pts || []).map(clean).filter(function (p) { return p.length >= 18; });

    if (kind !== "points") {
      terms.forEach(function (t, i) {
        var term = clean(t[0]), def = clean(t[1]);
        var expr = isExpression(term);
        /* در دادهٔ جزوه‌ها، جفت‌های ریاضی معمولاً «کدام جمله‌ها متشابه‌اند؟»
           هستند (پاسخ: «۴a و ۲a»)، نه حاصل ساده‌سازی. اگر پاسخ فهرستوار
           بود، پرسش را همان‌گونه می‌نویسیم تا پاسخ و پرسش هم‌خوان باشند. */
        var listAnswer = /\sو\s/.test(def) && !/^[^ ]+$/.test(def);
        out.push({
          k: book + ":" + id + ":t" + i,
          q: expr
            ? (listAnswer ? "در «" + term + "» کدام جمله‌ها متشابه‌اند؟" : "ساده/حل کن: " + term)
            : "«" + term + "» یعنی چه؟",
          a: def,
          tag: title,
          kind: expr ? "exercise" : "term",
          lesson: title,
          book: book
        });
      });
    }

    if (kind !== "terms") {
      pts.forEach(function (p, i) {
        var made = clozeFromPoint(p, terms) || splitPair(p) || cueFromPoint(p);
        if (made) {
          out.push({
            k: book + ":" + id + ":p" + i,
            q: made.q,
            a: made.a,
            tag: title,
            kind: made.kind || "cloze",
            lesson: title,
            book: book
          });
        } else {
          /* بدون واژهٔ واژه‌نامه و بدون ساختار «اصطلاح: توضیح»، کارت را
             جعل نمی‌کنیم: یک کارت یادآوری صادقانه با متن کامل نکته. */
          out.push({
            k: book + ":" + id + ":p" + i,
            q: "یک نکتهٔ کلیدی از درس «" + title + "» را بازگو کن.",
            a: p,
            tag: title,
            kind: "recall",
            lesson: title,
            book: book
          });
        }
      });
    }

    return out;
  }

  /* حذف کارت‌های تکراری (نکته‌های مشترک چند درس) با نگه‌داشتن اولی */
  function dedupe(cards) {
    var seen = {};
    var out = [];
    (cards || []).forEach(function (c) {
      if (!c || !clean(c.q) || !clean(c.a)) return;
      if (normKey(c.q) === normKey(c.a)) return;
      var key = normKey(c.a) + "|" + normKey(c.q).slice(0, 60);
      if (seen[key]) return;
      seen[key] = 1;
      out.push(c);
    });
    return out;
  }

  function buildCards(lessons, opts) {
    opts = opts || {};
    var book = clean(opts.book);
    var kind = opts.kind === "terms" || opts.kind === "points" ? opts.kind : "all";
    var list = (lessons || []).filter(function (l) { return l && (!book || clean(l.b) === book); });
    var cards = [];
    list.forEach(function (l) { cards = cards.concat(cardsOfLesson(l, kind)); });
    return dedupe(cards);
  }

  function shuffle(list, rng) {
    var a = (list || []).slice();
    var r = typeof rng === "function" ? rng : Math.random;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* فیلتر کارت‌های «یاد نگرفته» — کلید ذخیره‌سازی همان قالب قدیمی است
     (book|cardKey) تا پیشرفت قبلی کاربران از دست نرود. */
  function onlyUnknown(cards, knownMap) {
    var known = knownMap || {};
    return (cards || []).filter(function (c) { return !known[c.book + "|" + c.k]; });
  }

  function stats(cards, knownMap) {
    var known = knownMap || {};
    var total = (cards || []).length, done = 0;
    (cards || []).forEach(function (c) { if (known[c.book + "|" + c.k]) done++; });
    return { total: total, known: done, left: total - done };
  }

  function kindLabel(kind) {
    return {
      term: "واژه‌نامه",
      exercise: "تمرین",
      pair: "پرسش و پاسخ",
      cloze: "جای خالی",
      complete: "کامل‌کردن جمله",
      recall: "بازگویی نکته"
    }[kind] || "کارت";
  }

  return {
    clean: clean,
    clip: clip,
    normKey: normKey,
    isExpression: isExpression,
    clozeFromPoint: clozeFromPoint,
    buildCards: buildCards,
    dedupe: dedupe,
    shuffle: shuffle,
    onlyUnknown: onlyUnknown,
    stats: stats,
    kindLabel: kindLabel
  };
});
