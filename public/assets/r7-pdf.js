/* ==========================================================================
   رهنما — جعبهٔ ابزار PDF  |  r7-pdf.js  (ویرایش ۵)
   --------------------------------------------------------------------------
   ویرایش PDF در خودِ مرورگر — هیچ فایلی به هیچ سروری نمی‌رود.
   کتابخانه‌ها فقط هنگام نیاز بارگذاری می‌شوند تا صفحه سبک بماند.

     • ادغام چند PDF            • استخراج صفحه‌ها
     • حذف صفحه‌ها              • چرخش صفحه‌ها
     • مرتب‌سازی صفحه‌ها         • شماره‌گذاری صفحه (ارقام فارسی)
     • واترمارک متنی (فارسی، چسبیده و راست‌به‌چپ)
     • تصویر → PDF              • متادیتا و اطلاعات فایل

   ── چه چیزی در این ویرایش درست شد ────────────────────────────────────────
   ۱) متن فارسی واترمارک هیچ‌وقت «چسبیده» نمی‌شد: تابع shaper() تعریف شده
      بود ولی هیچ‌جا صدا زده نمی‌شد، پس کتابخانهٔ شکل‌دهی هرگز بارگذاری
      نمی‌شد و حروف جدا و برعکس روی PDF می‌نشست. حالا قبل از نوشتن متن
      منتظر بارگذاری آن می‌مانیم و اگر بارگذاری نشد، به کاربر می‌گوییم.
   ۲) فونت در یک «حافظهٔ سراسری» نگه داشته می‌شد؛ فونتِ چسبیده به سندِ
      قبلی در سندِ تازه استفاده می‌شد و خروجی دوم خراب می‌شد (یا استثنا
      می‌داد). حالا حافظهٔ فونت به همان سند گره خورده است (WeakMap).
   ۳) واترمارک با چرخش، از مرکز صفحه بیرون می‌زد و متن بلند از کادر
      می‌افتاد. حالا متن به عرض صفحه «کوچک می‌شود» و مرکزِ کادرِ چرخیده
      دقیقاً روی مرکز صفحه می‌نشیند.
   ۴) فایلِ رمزدار با ignoreEncryption باز می‌شد و خروجیِ به‌هم‌ریخته
      می‌داد. حالا پیام روشن می‌دهد که فایل قفل است.
   ۵) اگر مرورگر (یا WebView اپ اندروید) دانلود خودکار را انجام ندهد،
      هیچ راه دومی نبود و کاربر فکر می‌کرد ابزار کار نمی‌کند. حالا بعد از
      هر عملیات یک پیوند «دریافت فایل» هم روی صفحه می‌ماند.
   ۶) نوع تصویر فقط از پسوند نام فایل حدس زده می‌شد؛ WebP/HEIC و فایلِ
      بی‌پسوند خطا می‌داد. حالا از امضای بایت‌های فایل خوانده می‌شود و
      هر چیزی که مرورگر بتواند باز کند، به PNG تبدیل می‌شود.
   ۷) تعداد صفحه‌ها فقط بعد از عملیات معلوم می‌شد؛ حالا به‌محض انتخاب
      فایل، تعداد صفحه و حجم نشان داده می‌شود تا بازهٔ درست را بنویسی.
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  function $(s, r) { return (r || D).querySelector(s); }
  function toast(m) { try { if (W.HK && W.HK.toast) return W.HK.toast(m); } catch (e) { } try { alert(m); } catch (e) { } }
  var BASE = (D.body && D.body.getAttribute("data-base")) || "";

  /* --------------------------------------------------- بارگذاری تنبل کتابخانه‌ها */
  var LOADED = {};
  function script(src) {
    if (LOADED[src]) return LOADED[src];
    LOADED[src] = new Promise(function (res, rej) {
      var s = D.createElement("script");
      s.src = BASE + src; s.async = true;
      s.onload = function () { res(); };
      s.onerror = function () { delete LOADED[src]; rej(new Error("کتابخانهٔ «" + src + "» بارگذاری نشد. اینترنت را بررسی کن یا صفحه را دوباره باز کن.")); };
      D.head.appendChild(s);
    });
    return LOADED[src];
  }
  function lib() {
    if (W.PDFLib) return Promise.resolve(W.PDFLib);
    return script("assets/vendor/pdf-lib.min.js").then(function () {
      if (!W.PDFLib) throw new Error("کتابخانهٔ PDF باز نشد.");
      return W.PDFLib;
    });
  }
  function shaper() {
    if (W.PersianShaper) return Promise.resolve(W.PersianShaper);
    return script("assets/vendor/persian-shaper.js").then(function () { return W.PersianShaper || null; });
  }

  /* ------------------------------------ متن فارسی برای PDF (چسباندن + راست‌به‌چپ) */
  /* حروفِ فارسی/عربی — عمداً «ارقام» فارسی (U+06F0..U+06F9) و عربی
     (U+0660..U+0669) در این بازه نیستند: عدد باید چپ‌به‌راست بماند و
     وارونه نشود (باگ «۱۲» → «۲۱»). */
  var AR_LETTER = "\\u0620-\\u0652\\u066E\\u066F\\u0671-\\u06D3\\u06D5\\u06E5-\\u06EF\\u06FA-\\u06FF" +
    "\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF\\u200C";
  var AR_RUN = new RegExp("[" + AR_LETTER + "]+", "g");
  var AR_TEST = new RegExp("[" + AR_LETTER + "]");
  /* اِعراب و تشدید باید چسبیده به حرفِ خودشان جابه‌جا شوند، وگرنه روی
     حرفِ بعدی می‌نشینند. */
  var MARK = /[\u064B-\u0652\u0653-\u0655\u0670\u06D6-\u06ED]/;

  function normalizeFa(s) {
    return String(s == null ? "" : s)
      .replace(/\u064A/g, "\u06CC")          // ي عربی → ی فارسی
      .replace(/\u0643/g, "\u06A9")          // ك عربی → ک فارسی
      .replace(/\u0640/g, "")                // کشیدگی (تطویل)
      .replace(/[\u200B\u200D\u200E\u200F\uFEFF\u202A-\u202E]/g, "") // نویسه‌های کنترلی
      .replace(/[ \t\u00A0]+/g, " ")         // فاصله‌های تکراری
      .trim();
  }
  function hasFa(s) { return AR_TEST.test(String(s || "")); }

  /* یک «قطعهٔ فارسی» را وارونه می‌کند، ولی هر حرف را با اعرابش یک واحد
     می‌بیند تا اعراب از حرفش جدا نشود. */
  function reverseClusters(run) {
    var cl = [], i = 0;
    while (i < run.length) {
      var base = run[i]; i++;
      var marks = "";
      while (i < run.length && MARK.test(run[i])) { marks += run[i]; i++; }
      cl.push(base + marks);
    }
    var out = "";
    for (var k = cl.length - 1; k >= 0; k--) out += cl[k];
    return out;
  }

  /* ترتیب بصری برای نوشتن با موتور چپ‌به‌راست:
     اول حروف فارسی به شکل چسبیده درمی‌آیند، بعد ترتیب «قطعه‌ها»
     برمی‌گردد و حروفِ هر قطعهٔ فارسی هم برمی‌گردند — نتیجه همان چیزی است
     که چشم فارسی‌خوان انتظار دارد. عدد و لاتین نه وارونه می‌شوند و نه
     جابه‌جا. */
  function bidiVisual(s) {
    var str = String(s);
    if (!hasFa(str)) return str;
    var runs = splitRuns(str);
    var out = "";
    for (var i = runs.length - 1; i >= 0; i--) {
      var r = runs[i];
      out += hasFa(r) ? reverseClusters(r) : r;
    }
    return out;
  }
  function splitRuns(s) {
    var out = [], m, last = 0, re = new RegExp(AR_RUN.source, "g");
    while ((m = re.exec(s))) {
      if (m.index > last) out.push(s.slice(last, m.index));
      out.push(m[0]);
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push(s.slice(last));
    return out;
  }
  function shapeFa(str, sh) {
    var s = normalizeFa(str);
    if (!s) return "";
    if (sh && sh.convertArabic) {
      try { s = sh.convertArabic(s); } catch (e) { }
    }
    return hasFa(s) ? bidiVisual(s) : s;
  }
  function faDigit(n) {
    return String(n).replace(/\d/g, function (d) { return "\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9"[+d]; });
  }
  function faNum(n) { return faDigit(String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u066C")); }

  /* ---------------------------------------------------------------- فونت فارسی */
  var FONT_FILES = { r: "assets/vendor/Vazirmatn-Regular.ttf", b: "assets/vendor/Vazirmatn-Bold.ttf" };
  var FONT_BYTES = {};
  var FONT_OF_DOC = typeof WeakMap === "function" ? new WeakMap() : null;
  var LEGACY_FONT = {};

  function fontBytes(bold) {
    var k = bold ? "b" : "r";
    if (FONT_BYTES[k]) return FONT_BYTES[k];
    FONT_BYTES[k] = fetch(BASE + FONT_FILES[k]).then(function (r) {
      if (!r.ok) throw new Error("فونت فارسی (" + FONT_FILES[k] + ") پیدا نشد.");
      return r.arrayBuffer();
    });
    return FONT_BYTES[k];
  }
  function embedFaFont(doc, P, bold) {
    var k = bold ? "b" : "r";
    var store = FONT_OF_DOC ? (function () {
      var m = FONT_OF_DOC.get(doc); if (!m) { m = {}; FONT_OF_DOC.set(doc, m); } return m;
    })() : LEGACY_FONT;   // فقط برای مرورگرهای خیلی قدیمی
    if (store[k]) return Promise.resolve(store[k]);
    var kit = W.fontkit ? Promise.resolve() : script("assets/vendor/fontkit.umd.min.js");
    return kit.then(function () {
      if (!W.fontkit) throw new Error("کتابخانهٔ فونت باز نشد.");
      if (doc.registerFontkit) doc.registerFontkit(W.fontkit);
      return fontBytes(bold);
    }).then(function (buf) {
      return doc.embedFont(buf, { subset: true });
    }).then(function (f) {
      store[k] = f; return f;
    });
  }

  /* ------------------------------------------------------------------ ابزارها */
  function readFile(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(fr.result); };
      fr.onerror = function () { rej(new Error("خواندن فایل «" + file.name + "» ممکن نشد.")); };
      fr.readAsArrayBuffer(file);
    });
  }
  function sizeFa(bytes) {
    if (bytes < 1024) return faDigit(Math.max(1, Math.round(bytes))) + " بایت";
    if (bytes < 1024 * 1024) return faDigit(Math.round(bytes / 1024)) + " کیلوبایت";
    return faDigit((Math.round(bytes / (1024 * 1024) * 10) / 10)).replace(".", "٫") + " مگابایت";
  }
  function pagesOf(input, total) {
    var out = [], bad = false;
    String(input || "").split(/[,،\s]+/).forEach(function (part) {
      var p = part.trim();
      if (!p) return;
      p = p.replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
      var m = /^(\d+)\s*-\s*(\d+)$/.exec(p);
      if (m) {
        var a = +m[1], b = +m[2];
        if (a > b) { var t = a; a = b; b = t; }
        if (b < 1 || a > total) bad = true;
        for (var i = Math.max(1, a); i <= Math.min(b, total); i++) out.push(i - 1);
      } else if (/^\d+$/.test(p)) {
        var k = +p;
        if (k >= 1 && k <= total) out.push(k - 1); else bad = true;
      } else bad = true;
    });
    var uniq = out.filter(function (v, i, s) { return s.indexOf(v) === i; });
    return { list: uniq, bad: bad };
  }

  /* ------------------------------------------------------------ ذخیرهٔ خروجی */
  var lastUrl = "";
  function clearLink() {
    if (lastUrl) { try { URL.revokeObjectURL(lastUrl); } catch (e) { } lastUrl = ""; }
  }
  function download(bytes, name) {
    var blob = new Blob([bytes], { type: "application/pdf" });
    clearLink();
    var url = URL.createObjectURL(blob);
    lastUrl = url;

    /* راه دوم: اگر مرورگر یا WebView اپ، دانلود خودکار را نادیده بگیرد */
    var box = $("#pdDownload");
    if (box) {
      box.innerHTML = "";
      var a2 = D.createElement("a");
      a2.href = url; a2.download = name; a2.className = "btn btn-sm";
      a2.textContent = "\u2B07 دریافت «" + name + "» (\u200E" + sizeFa(bytes.byteLength) + ")";
      a2.style.marginTop = "8px";
      a2.addEventListener("click", function () { /* لینک عمداً باز می‌ماند */ });
      box.appendChild(a2);
    }

    /* راه اول: دانلود خودکار */
    try {
      var a = D.createElement("a");
      a.href = url; a.download = name; a.rel = "noopener";
      a.style.display = "none";
      D.body.appendChild(a); a.click();
      setTimeout(function () { try { a.remove(); } catch (e) { } }, 4000);
    } catch (e) { toast("دانلود خودکار ممکن نشد؛ از پیوند «دریافت فایل» استفاده کن."); }
    return name;
  }

  function status(msg, kind) {
    var el = $("#pdStatus");
    if (!el) return;
    el.textContent = msg;
    el.className = "hk-status" + (kind ? " " + kind : "");
  }

  var busy = false;
  function withBusy(fn) {
    return function () {
      if (busy) { toast("یک کار در حال انجام است…"); return; }
      busy = true; status("در حال پردازش…");
      var t0 = Date.now();
      Promise.resolve().then(fn)
        .then(function (m) {
          var s = (m || "انجام شد") + " ✅";
          if (Date.now() - t0 > 1200) s += " \u200E(" + faDigit((Date.now() - t0) / 1000 | 0) + " ثانیه)";
          status(s, "ok");
        })
        .catch(function (e) {
          var msg = (e && e.message) ? e.message : String(e);
          if (/encrypt/i.test(msg)) msg = "این فایل با رمز قفل شده است. اول رمزش را بردار، بعد دوباره بیاور.";
          status("خطا: " + msg, "err");
        })
        .then(function () { busy = false; });
    };
  }
  function filesOf(id) { var el = $("#" + id); return el && el.files ? Array.prototype.slice.call(el.files) : []; }
  function one(id) { var f = filesOf(id); return f.length ? f[0] : null; }
  function loadDoc(P, file) {
    return readFile(file).then(function (b) {
      return P.PDFDocument.load(b).catch(function (e) {
        if (/encrypt/i.test(String(e && e.name) + String(e && e.message))) {
          throw new Error("فایل «" + file.name + "» با رمز قفل شده است. اول رمز را بردار.");
        }
        throw new Error("فایل «" + file.name + "» یک PDF سالم نیست (" + ((e && e.message) || e) + ").");
      });
    });
  }

  var T = {};

  /* ---------------------------------------------------------- ادغام چند PDF */
  T.merge = withBusy(function () {
    var fs2 = filesOf("pdMergeFiles");
    if (fs2.length < 2) throw new Error("حداقل دو فایل PDF انتخاب کن.");
    return lib().then(function (P) {
      return P.PDFDocument.create().then(function (out) {
        return fs2.reduce(function (chain, f) {
          return chain.then(function () {
            return loadDoc(P, f).then(function (src) {
              return out.copyPages(src, src.getPageIndices()).then(function (ps) {
                ps.forEach(function (p) { out.addPage(p); });
                return out.getPageCount();
              });
            });
          });
        }, Promise.resolve(0)).then(function () {
          return out.save();
        }).then(function (bytes) {
          download(bytes, "rahnama-adgham-" + fs2.length + "file.pdf");
          return "ادغام شد — " + faNum(fs2.length) + " فایل، " + faNum(out.getPageCount()) + " صفحه";
        });
      });
    });
  });

  /* --------------------------------- استخراج / حذف صفحه‌ها (یک پیاده‌سازی) */
  function pickPages(mode) {
    return function () {
      var f = one("pdPickFile");
      if (!f) throw new Error("یک فایل PDF انتخاب کن.");
      var spec = (($("#pdPickRange") || {}).value) || "";
      if (!String(spec).trim()) throw new Error("شمارهٔ صفحه‌ها را بنویس، مثلاً 1-3,5");
      return lib().then(function (P) {
        return loadDoc(P, f).then(function (src) {
          var total = src.getPageCount();
          var pr = pagesOf(spec, total);
          if (!pr.list.length) throw new Error("هیچ صفحهٔ معتبری در بازه نبود (این فایل " + faNum(total) + " صفحه دارد).");
          var note = pr.bad ? " (شماره‌های بیرون از بازه نادیده گرفته شد)" : "";
          var keep = mode === "keep" ? pr.list : src.getPageIndices().filter(function (i) { return pr.list.indexOf(i) < 0; });
          if (!keep.length) throw new Error("هیچ صفحه‌ای باقی نمی‌ماند؛ بازه را عوض کن.");
          return P.PDFDocument.create().then(function (out) {
            return out.copyPages(src, keep).then(function (ps) {
              ps.forEach(function (p) { out.addPage(p); });
              return out.save();
            });
          }).then(function (bytes) {
            var label = mode === "keep" ? "enteghab" : "hazf";
            download(bytes, "rahnama-" + label + ".pdf");
            return (mode === "keep" ? "استخراج" : "حذف") + " انجام شد — " + faNum(keep.length) + " صفحه" + note;
          });
        });
      });
    };
  }
  T.extract = withBusy(pickPages("keep"));
  T.remove = withBusy(pickPages("drop"));

  /* ---------------------------------------------------------------- چرخش */
  T.rotate = withBusy(function () {
    var f = one("pdRotFile");
    if (!f) throw new Error("یک فایل PDF انتخاب کن.");
    var deg = parseInt((($("#pdRotDeg") || {}).value) || "90", 10);
    var spec = (($("#pdRotRange") || {}).value || "").trim();
    return lib().then(function (P) {
      return loadDoc(P, f).then(function (doc) {
        var total = doc.getPageCount();
        var sel = doc.getPageIndices();
        if (spec) {
          var pr = pagesOf(spec, total);
          if (!pr.list.length) throw new Error("بازهٔ صفحه‌ها معتبر نبود (این فایل " + faNum(total) + " صفحه دارد).");
          sel = pr.list;
        }
        sel.forEach(function (i) {
          var p = doc.getPage(i);
          var cur = p.getRotation().angle || 0;
          p.setRotation(P.degrees(((cur + deg) % 360 + 360) % 360));
        });
        return doc.save().then(function (bytes) {
          download(bytes, "rahnama-charkhesh.pdf");
          return "چرخش " + faDigit(deg) + " درجه روی " + faNum(sel.length) + " صفحه";
        });
      });
    });
  });

  /* ------------------------------------------------------------ مرتب‌سازی */
  T.reorder = withBusy(function () {
    var f = one("pdOrdFile");
    if (!f) throw new Error("یک فایل PDF انتخاب کن.");
    var spec = (($("#pdOrdOrder") || {}).value || "").trim();
    if (!spec) throw new Error("ترتیب تازه را بنویس، مثلاً 3,1,2");
    return lib().then(function (P) {
      return loadDoc(P, f).then(function (src) {
        var total = src.getPageCount();
        var pr = pagesOf(spec, total);
        if (!pr.list.length) throw new Error("ترتیب معتبر نبود (این فایل " + faNum(total) + " صفحه دارد).");
        var order = pr.list.slice();
        src.getPageIndices().forEach(function (i) { if (order.indexOf(i) < 0) order.push(i); });
        return P.PDFDocument.create().then(function (out) {
          return out.copyPages(src, order).then(function (ps) {
            ps.forEach(function (p) { out.addPage(p); });
            return out.save();
          });
        }).then(function (bytes) {
          download(bytes, "rahnama-moratab.pdf");
          return "ترتیب " + faNum(order.length) + " صفحه اعمال شد";
        });
      });
    });
  });

  /* --------------------------------------------------- شماره‌گذاری صفحه */
  T.number = withBusy(function () {
    var f = one("pdNumFile");
    if (!f) throw new Error("یک فایل PDF انتخاب کن.");
    var pos = ($("#pdNumPos") || {}).value || "center";
    var start = parseInt((($("#pdNumStart") || {}).value) || "1", 10);
    if (isNaN(start)) start = 1;
    return lib().then(function (P) {
      return loadDoc(P, f).then(function (doc) {
        return embedFaFont(doc, P, false).then(function (font) {
          var pages = doc.getPages();
          pages.forEach(function (pg, i) {
            var label = faDigit(i + start);
            var size = 11;
            var w = font.widthOfTextAtSize(label, 11);
            var pw = pg.getWidth();
            var x = pos === "right" ? pw - w - 34 : (pos === "left" ? 34 : (pw - w) / 2);
            pg.drawText(label, { x: x, y: 22, size: size, font: font, color: P.rgb(0.25, 0.25, 0.35) });
          });
          return doc.save().then(function (bytes) {
            download(bytes, "rahnama-shomare.pdf");
            return "شماره‌گذاری " + faNum(pages.length) + " صفحه انجام شد";
          });
        });
      });
    });
  });

  /* ------------------------------------------------- واترمارک متنی (فارسی) */
  T.watermark = withBusy(function () {
    var f = one("pdWmFile");
    if (!f) throw new Error("یک فایل PDF انتخاب کن.");
    var text = (($("#pdWmText") || {}).value || "").trim();
    if (!text) throw new Error("متن واترمارک را بنویس.");
    var op = Math.max(0.05, Math.min(0.6, parseFloat((($("#pdWmOpacity") || {}).value) || "0.16") || 0.16));
    var size0 = Math.max(10, Math.min(90, parseInt((($("#pdWmSize") || {}).value) || "44", 10) || 44));

    return Promise.all([lib(), shaper().catch(function () { return null; })]).then(function (r) {
      var P = r[0], sh = r[1];
      var shaped = !!sh;
      var label = shapeFa(text, sh);
      return loadDoc(P, f).then(function (doc) {
        return embedFaFont(doc, P, true).then(function (font) {
          var pages = doc.getPages();
          var rad = -18 * Math.PI / 180;
          var cos = Math.cos(rad), sin = Math.sin(rad);
          pages.forEach(function (pg) {
            var pw = pg.getWidth(), ph = pg.getHeight();
            var size = size0;
            var w = font.widthOfTextAtSize(label, size);
            var maxW = pw * 0.86;
            if (w > maxW) { size = Math.max(8, size * maxW / w); w = font.widthOfTextAtSize(label, size); }
            var h = size * 0.72;
            /* مرکزِ کادرِ چرخیده را روی مرکز صفحه بگذار (نه نقطهٔ شروع متن) */
            var cx = pw / 2, cy = ph / 2;
            var ox = cx - (w / 2) * cos + (h / 2) * sin;
            var oy = cy - (w / 2) * sin - (h / 2) * cos;
            pg.drawText(label, {
              x: ox, y: oy, size: size, font: font,
              color: P.rgb(0.42, 0.36, 0.9), opacity: op, rotate: P.degrees(-18)
            });
          });
          return doc.save().then(function (bytes) {
            download(bytes, "rahnama-vatarmark.pdf");
            return "واترمارک روی " + faNum(pages.length) + " صفحه" + (shaped ? "" : " (بدون چسبیدن حروف — کتابخانهٔ فارسی بارگذاری نشد)");
          });
        });
      });
    });
  });

  /* --------------------------------------------------------- تصویر → PDF */
  function sniff(buf) {
    var b = new Uint8Array(buf);
    if (b.length > 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return "png";
    if (b.length > 3 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return "jpg";
    return "";
  }
  function toPng(bytes, mime) {
    return new Promise(function (res, rej) {
      var blob = new Blob([bytes], { type: mime || "image/*" });
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        try {
          var c = D.createElement("canvas");
          c.width = img.naturalWidth; c.height = img.naturalHeight;
          c.getContext("2d").drawImage(img, 0, 0);
          c.toBlob(function (b2) {
            URL.revokeObjectURL(url);
            if (!b2) return rej(new Error("تبدیل تصویر ممکن نشد."));
            b2.arrayBuffer().then(res).catch(rej);
          }, "image/png");
        } catch (e) { URL.revokeObjectURL(url); rej(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("این تصویر در مرورگر باز نشد (شاید HEIC باشد).")); };
      img.src = url;
    });
  }
  T.images = withBusy(function () {
    var fs2 = filesOf("pdImgFiles");
    if (!fs2.length) throw new Error("حداقل یک تصویر انتخاب کن.");
    return lib().then(function (P) {
      return P.PDFDocument.create().then(function (doc) {
        return fs2.reduce(function (chain, f) {
          return chain.then(function () {
            return readFile(f).then(function (b) {
              var kind = sniff(b);
              if (kind === "png") return doc.embedPng(b);
              if (kind === "jpg") return doc.embedJpg(b);
              return toPng(b, f.type).then(function (png) { return doc.embedPng(png); });
            }).then(function (img) {
              var pw = 595.28, ph = 841.89, m = 24;
              var sc = Math.min((pw - m * 2) / img.width, (ph - m * 2) / img.height);
              var w = img.width * sc, h = img.height * sc;
              var page = doc.addPage([pw, ph]);
              page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
            });
          });
        }, Promise.resolve()).then(function () {
          return doc.save().then(function (bytes) {
            download(bytes, "rahnama-aks.pdf");
            return faNum(fs2.length) + " تصویر در یک PDF چیده شد";
          });
        });
      });
    });
  });

  /* --------------------------------------------------- اطلاعات و متادیتا */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  T.info = withBusy(function () {
    var f = one("pdInfoFile");
    if (!f) throw new Error("یک فایل PDF انتخاب کن.");
    return lib().then(function (P) {
      return loadDoc(P, f).then(function (doc) {
        var title = (($("#pdInfoTitle") || {}).value || "").trim();
        var author = (($("#pdInfoAuthor") || {}).value || "").trim();
        var before = {
          pages: doc.getPageCount(),
          title: doc.getTitle() || "",
          author: doc.getAuthor() || ""
        };
        if (title) doc.setTitle(title);
        if (author) doc.setAuthor(author);
        if (title || author) {
          doc.setProducer("رهنما — جعبهٔ ابزار PDF");
          doc.setCreator("rahnama");
          doc.setModificationDate(new Date());
        }
        var rows = [
          ["تعداد صفحه", faNum(before.pages)],
          ["حجم فایل", sizeFa(f.size)],
          ["عنوان", before.title || "—"],
          ["نویسنده", before.author || "—"],
          ["سازنده", doc.getProducer() || "—"],
          ["نسخهٔ PDF", doc.getVersion ? doc.getVersion() : "—"]
        ];
        var box = $("#pdInfoOut");
        if (box) {
          box.innerHTML = rows.map(function (r) {
            return '<div class="pd-info-row"><b>' + esc(r[0]) + ':</b> <span>' + esc(r[1]) + "</span></div>";
          }).join("");
        }
        if (!title && !author) return "اطلاعات خوانده شد — " + faNum(before.pages) + " صفحه";
        return doc.save().then(function (bytes) {
          download(bytes, "rahnama-metadata.pdf");
          return "متادیتا ذخیره و فایل دانلود شد";
        });
      });
    });
  });

  /* ------------------------------------ پیش‌نمایش فایل‌های انتخابی + تعداد صفحه */
  function showFiles(input) {
    var box = input.parentNode && input.parentNode.querySelector(".pd-files");
    if (!box) return;
    var f = Array.prototype.slice.call(input.files || []);
    if (!f.length) { box.textContent = ""; return; }
    box.textContent = f.map(function (x) { return x.name + " \u200E(" + sizeFa(x.size) + ")"; }).join(" ، ");
    if (!/pdf$/i.test((f[0].type || "") + " ") && !/\.pdf$/i.test(f[0].name)) return;
    var hint = D.createElement("span");
    hint.className = "pd-hint";
    hint.textContent = " … در حال شمردن صفحه‌ها";
    box.appendChild(hint);
    lib().then(function (P) { return loadDoc(P, f[0]); }).then(function (doc) {
      hint.textContent = " — " + faNum(doc.getPageCount()) + " صفحه";
      hint.className = "pd-hint ok";
    }).catch(function (e) {
      hint.textContent = " — " + (e && e.message ? e.message : "قابل خواندن نیست");
      hint.className = "pd-hint err";
    });
  }

  /* ---------------------------------------------------------------- سیم‌کشی */
  function wire() {
    if (!$("#pdStatus")) return false;

    D.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-pd]");
      if (!b) return;
      var k = b.getAttribute("data-pd");
      if (T[k]) { e.preventDefault(); T[k](); }
    });

    D.addEventListener("change", function (e) {
      var i = e.target;
      if (!i || i.type !== "file") return;
      if (!i.parentNode || !i.parentNode.querySelector(".pd-files")) return;
      showFiles(i);
    });

    /* کشیدن و رها کردن فایل روی هر کارت */
    try {
      var cards = D.querySelectorAll(".card");
      Array.prototype.forEach.call(cards, function (card) {
        var input = card.querySelector('input[type="file"]');
        if (!input) return;
        ["dragenter", "dragover"].forEach(function (ev) {
          card.addEventListener(ev, function (e) { e.preventDefault(); card.classList.add("pd-drop"); });
        });
        ["dragleave", "drop"].forEach(function (ev) {
          card.addEventListener(ev, function (e) { e.preventDefault(); card.classList.remove("pd-drop"); });
        });
        card.addEventListener("drop", function (e) {
          var dt = e.dataTransfer;
          if (!dt || !dt.files || !dt.files.length) return;
          try {
            var keep = Array.prototype.slice.call(dt.files).filter(function (f) {
              return input.multiple ? true : f === dt.files[0];
            });
            input.files = dt.files;
            if (!input.multiple && keep.length > 1) {
              var d2 = new DataTransfer();
              d2.items.add(dt.files[0]);
              input.files = d2.files;
            }
          } catch (err) {
            toast("مرورگر اجازهٔ رهاکردن فایل را نداد؛ با دکمهٔ انتخاب فایل امتحان کن.");
            return;
          }
          input.dispatchEvent(new Event("change", { bubbles: true }));
        });
      });
    } catch (e) { }

    return true;
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", wire);
  else wire();
  /* برای آزمون‌های خودکار (tests/pdf-tools.test.mjs) — بدون اثر روی کاربر */
  T._internals = { shapeFa: shapeFa, bidiVisual: bidiVisual, normalizeFa: normalizeFa, faDigit: faDigit, faNum: faNum, sizeFa: sizeFa, pagesOf: pagesOf, sniff: sniff, splitRuns: splitRuns };
  W.R7PDF = T;
})();

