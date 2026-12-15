/* رهنما ۷.۶ — اتصال دستیار به دادهٔ سایت */
(function () {
  var W = window, D = document;
  if (W.__HK_AI_CTX__) return;
  W.__HK_AI_CTX__ = 1;

  function ls(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }

  function readLessons() {
    var n = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && /^g\d:read:/.test(k) && ls(k, "") === "1") n++;
      }
    } catch (e) { }
    return n;
  }

  function exams() {
    try {
      var a = JSON.parse(ls("g8:exams", "[]")) || [];
      return a.slice(-5).map(function (x) {
        return (x.subject || x.title || "آزمون") + ": " + (x.score != null ? x.score : x.pct != null ? x.pct + "%" : "—");
      });
    } catch (e) { return []; }
  }

  function build() {
    var grade = ls("hk:grade", "8");
    var gFa = grade === "7" ? "هفتم" : grade === "9" ? "نهم" : "هشتم";
    var h = D.querySelector("h1");
    var page = (h && h.textContent ? h.textContent : D.title || "").trim().slice(0, 120);
    var lines = [
      "تو دستیار آموزشی «رهنما» هستی. فارسی، دقیق و کوتاه جواب بده.",
      "پایهٔ فعال کاربر: " + gFa + " (پایه " + grade + ").",
      "صفحهٔ جاری: " + page + ".",
      "تعداد درس خوانده‌شده: " + readLessons() + ".",
    ];
    var ex = exams();
    if (ex.length) lines.push("نتیجهٔ آزمون‌های اخیر: " + ex.join(" | ") + ".");
    lines.push("اگر پاسخ به محتوای کتاب درسی مربوط است، در سطح همان پایه توضیح بده و از ادعای عددی یا منبع ساختگی پرهیز کن.");
    return lines.join("\n");
  }

  var of = W.fetch;
  W.fetch = function (input, init) {
    try {
      var url = typeof input === "string" ? input : (input && input.url) || "";
      if (url.indexOf("/api/ai/chat/completions") >= 0 && init && typeof init.body === "string") {
        var b = JSON.parse(init.body);
        if (b && b.messages && !b.__hkctx) {
          b.messages = [{ role: "system", content: build() }].concat(b.messages);
          b.__hkctx = 1;
          init = Object.assign({}, init, { body: JSON.stringify(b) });
        }
      }
    } catch (e) { }
    return of.apply(this, arguments.length > 1 ? [input, init] : [input]);
  };

  try { D.documentElement.setAttribute("data-ai-ctx", "on"); } catch (e) { }
})();
