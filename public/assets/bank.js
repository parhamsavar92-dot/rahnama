/* ==========================================================================
   رهنما — بانک نمونه‌سؤال و مرور شب امتحان (bank.js)
   --------------------------------------------------------------------------
   این صفحه، «مطالب درسی بیشتر» را نشان می‌دهد:
     • مرور شب امتحان هر کتاب (نکات، قواعد، اشتباه‌های رایج)
     • نمونه‌سؤال تشریحی با پاسخ کامل گام‌به‌گام
     • پرسش چهارگزینه‌ای با تصحیح خودکار و توضیح

   داده از assets/bank-g{7,8,9}.json خوانده می‌شود؛ اگر فایل را مستقیم از دیسک
   باز کنید (file://) از نسخهٔ .json.js کنارِ آن استفاده می‌شود.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  if (!D || !W) return;

  var SELF = (D.currentScript && D.currentScript.src) ||
    (function () { var t = D.querySelector('script[src*="bank.js"]'); return t ? t.src : ""; })();
  var ROOT = SELF ? SELF.replace(/assets\/bank\.js.*$/, "") : location.href.replace(/[^\/]*$/, "");
  function url(p) { try { return new URL(String(p || "").replace(/^\/+/, ""), ROOT).href; } catch (e) { return String(p || ""); } }
  function $(s, r) { return (r || D).querySelector(s); }
  function el(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return "\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9"[+d]; }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u200c\u200f\u200e]/g, "")
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[أإآا]/g, "ا")
      .replace(/[\u06f0-\u06f9]/g, function (d) { return String("\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9".indexOf(d)); })
      .replace(/\s+/g, " ").trim();
  }
  var GRADES = { "7": "هفتم", "8": "هشتم", "9": "نهم" };

  function jsonLoad(p) {
    var abs = url(p);
    var viaScript = (location.protocol === "file:");
    if (!viaScript) {
      return fetch(abs).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }).catch(function () { return viaScriptLoad(p, abs); });
    }
    return viaScriptLoad(p, abs);
  }
  function viaScriptLoad(p, abs) {
    return new Promise(function (resolve, reject) {
      var box = W.G8JSON = W.G8JSON || {};
      if (box[p]) { resolve(box[p]); return; }
      var ex = D.querySelector('script[data-bankload="' + p + '"]');
      if (ex) { reject(new Error("داده بارگذاری نشد")); return; }
      var s = D.createElement("script");
      s.src = abs + ".js";
      s.setAttribute("data-bankload", p);
      s.onload = function () { box[p] ? resolve(box[p]) : reject(new Error("داده بارگذاری نشد")); };
      s.onerror = function () { reject(new Error("داده بارگذاری نشد")); };
      D.head.appendChild(s);
    });
  }

  /* ---------- وضعیت ---------- */
  var ST = { grade: (function () { try { var g = localStorage.getItem("hk:grade"); if (g === "7" || g === "9" || g === "8") return g; } catch (e) { } return "8"; })(), view: "all", book: "all", chapter: "all", q: "" };
  var CACHE = {};

  var view = null, box = null, kpis = null, chips = null, searchIn = null, gradeBtns = [], chapRow = null, chapChips = null;

  function boot() {
    view = $("#bkView");
    box = $("#bkWrap");
    kpis = $("#bkKpis");
    chips = $("#bkChips");
    searchIn = $("#bkSearch");
    chapRow = $("#bkChapRow");
    chapChips = $("#bkChapters");
    wireLessons();

    var b = D.body.getAttribute("data-grade") || "8";
    if (!GRADES[b]) b = "8";
    ST.grade = b;

    gradeBtns = Array.prototype.slice.call(D.querySelectorAll("#bkGrade button"));
    gradeBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var g = btn.getAttribute("data-g");
        if (!GRADES[g] || g === ST.grade) return;
        ST.grade = g; ST.book = "all"; ST.chapter = "all";
        ST.chaps = null;
        if (chapRow) chapRow.hidden = true;
        if (chapChips) chapChips.innerHTML = "";
        markGrade(); load();
      });
    });
    markGrade();

    Array.prototype.slice.call(D.querySelectorAll("#bkView button")).forEach(function (btn) {
      btn.addEventListener("click", function () {
        ST.view = btn.getAttribute("data-view") || "all";
        ST.chapter = "all";
        if (chapChips) Array.prototype.slice.call(chapChips.children).forEach(function (x) { x.setAttribute("aria-pressed", x.getAttribute("data-key") === "all" ? "true" : "false"); });
        markView(); render();
      });
    });
    markView();

    if (searchIn) {
      var t = null;
      searchIn.addEventListener("input", function () {
        clearTimeout(t);
        t = setTimeout(function () { ST.q = searchIn.value || ""; render(); }, 180);
      });
    }
    var pb = $("#bkPrint");
    if (pb) pb.addEventListener("click", function () { try { W.print(); } catch (e) { } });

    load();
  }

  function markGrade() {
    gradeBtns.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-g") === ST.grade ? "true" : "false"); });
  }
  function markView() {
    Array.prototype.slice.call(D.querySelectorAll("#bkView button")).forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-view") === ST.view ? "true" : "false");
    });
  }

  function load() {
    if (CACHE[ST.grade]) { build(); return; }
    box.innerHTML = '<div class="bk-load"><i></i><p>در حال آماده‌کردن مطالب…</p></div>';
    var g = ST.grade;
    Promise.all([
      jsonLoad("assets/bank-g" + g + ".json"),
      jsonLoad("assets/notes-g" + g + ".json").catch(function () { return { books: [] }; }),
      jsonLoad("assets/lessons-g" + g + ".json").catch(function () { return { books: [] }; })
    ]).then(function (r) {
      CACHE[g] = { bank: r[0], notes: r[1], lessons: r[2] };
      build();
    }).catch(function () {
      box.innerHTML = '<div class="bk-empty">مطالب این پایه بارگذاری نشد.<br>یک‌بار صفحه را نو کن؛ اگر باز هم نشد، اینترنت را بررسی کن.</div>';
    });
  }

  function totals(j) {
    var t = { books: j.books.length, mcq: 0, desc: 0, points: 0, formulas: 0, mistakes: 0 };
    j.books.forEach(function (b) {
      t.mcq += b.mcq.length; t.desc += b.descriptive.length;
      t.points += b.cheatsheet.points.length;
      t.formulas += b.cheatsheet.formulas.length;
      t.mistakes += b.cheatsheet.mistakes.length;
    });
    return t;
  }

  function build() {
    var M = CACHE[ST.grade];
    var j = M.bank;
    var t = totals(j);
    var nLessons = 0, nPoints = 0, nChapters = 0;
    (M.notes.books || []).forEach(function (b) {
      nLessons += (b.lessons || []).length;
      (b.lessons || []).forEach(function (l) { nPoints += (l.points || []).length; });
    });
    (M.lessons.books || []).forEach(function (b) { nChapters += (b.chapters || []).length; });
    kpis.innerHTML =
      '<div class="bk-kpi"><b>' + fa(t.books) + "</b><span>کتاب درسی</span></div>" +
      '<div class="bk-kpi"><b>' + fa(nChapters) + "</b><span>فصل و بخش</span></div>" +
      '<div class="bk-kpi"><b>' + fa(nLessons) + "</b><span>درس با مرور اختصاصی</span></div>" +
      '<div class="bk-kpi"><b>' + fa(nPoints) + "</b><span>نکتهٔ درسی‌به‌درسی</span></div>" +
      '<div class="bk-kpi"><b>' + fa(t.points) + "</b><span>نکتهٔ مرور کتاب</span></div>" +
      '<div class="bk-kpi"><b>' + fa(t.formulas) + "</b><span>قاعده و فرمول</span></div>" +
      '<div class="bk-kpi"><b>' + fa(t.desc) + "</b><span>پرسش تشریحی</span></div>" +
      '<div class="bk-kpi"><b>' + fa(t.mcq) + "</b><span>پرسش چهارگزینه‌ای</span></div>" +
      '<div class="bk-kpi"><b>' + fa(t.desc + t.mcq) + "</b><span>کل پرسش‌ها</span></div>";

    chips.innerHTML = "";
    chips.appendChild(chip("all", "همهٔ کتاب‌ها"));
    j.books.forEach(function (b) { chips.appendChild(chip(b.key, b.subject)); });
    paintChapters();
    render();
  }

  function chip(key, label) {
    var c = el("button", "bk-chip", esc(label));
    c.type = "button";
    c.setAttribute("data-key", key);
    c.setAttribute("aria-pressed", ST.book === key ? "true" : "false");
    c.addEventListener("click", function () {
      ST.book = key;
      ST.chapter = "all";
      Array.prototype.slice.call(chips.children).forEach(function (x) {
        x.setAttribute("aria-pressed", x.getAttribute("data-key") === key ? "true" : "false");
      });
      paintChapters();
      render();
    });
    return c;
  }

  /* ---------- فصل‌های کتاب انتخاب‌شده ---------- */
  /* یافتن مرور اختصاصی یک درس در notes-gX (لیست تخت کتاب) با تطبیق عنوان یا شمارهٔ درس */
  function findNote(nb, l) {
    if (!nb || !nb.lessons || !nb.lessons.length || !l) return null;
    var t = norm(l.t || "").replace(/\s+/g, "");
    var b = norm(l.b || "").replace(/\s+/g, "");
    var i, nt;
    if (t) {
      for (i = 0; i < nb.lessons.length; i++) {
        nt = norm(nb.lessons[i].t || "").replace(/\s+/g, "");
        if (!nt) continue;
        if (nt === t) return nb.lessons[i];
      }
      for (i = 0; i < nb.lessons.length; i++) {
        nt = norm(nb.lessons[i].t || "").replace(/\s+/g, "");
        if (nt && t.length > 6 && (nt.indexOf(t) === 0 || t.indexOf(nt) === 0)) return nb.lessons[i];
      }
    }
    if (b) {
      for (i = 0; i < nb.lessons.length; i++) {
        if (norm(nb.lessons[i].n || "").replace(/\s+/g, "") === b) return nb.lessons[i];
      }
    }
    return null;
  }

  function paintChapters() {
    if (!chapRow || !chapChips) return;
    var M = CACHE[ST.grade];
    if (!M || ST.book === "all") { chapRow.hidden = true; chapChips.innerHTML = ""; return; }
    var lb = (M.lessons.books || []).filter(function (b) { return b.key === ST.book; })[0];
    var nb = (M.notes.books || []).filter(function (b) { return b.key === ST.book; })[0];
    /* فصل‌ها را از فهرست درس‌ها می‌سازیم و مرور درس‌به‌درس را به آن‌ها می‌چسبانیم */
    var chaps = [];
    if (lb && lb.chapters && lb.chapters.length) {
      lb.chapters.forEach(function (c, i) {
        var key = "c" + (i + 1);
        var lessons = c.lessons.map(function (l, k) {
          return { b: l.b, t: l.t, note: findNote(nb, l) };
        });
        chaps.push({ key: key, s: c.s, lessons: lessons });
      });
    }
    ST.chaps = chaps;
    chapChips.innerHTML = "";
    var all = el("button", "bk-chip", "همهٔ فصل‌ها");
    all.type = "button"; all.setAttribute("data-key", "all");
    all.setAttribute("aria-pressed", "true");
    all.addEventListener("click", function () { setChap("all"); });
    chapChips.appendChild(all);
    chaps.forEach(function (c, i) {
      var n = chaps.length > 9 ? fa(i + 1) + ". " : "";
      /* برچسب کوتاه: اگر فصل یک درس دارد، نام همان درس؛ وگرنه عنوان فصل.
         متن کامل فصل در title می‌ماند تا با نگه‌داشتن انگشت دیده شود. */
      var full = String(c.s || "").trim();
      var one = c.lessons && c.lessons.length === 1 ? String(c.lessons[0].t || "").trim() : "";
      var label = one || full;
      if (label.length > 46) label = label.slice(0, 44).replace(/[\s،,؛;.-]+$/, "") + "…";
      var btn = el("button", "bk-chip", esc(n + label));
      btn.type = "button"; btn.setAttribute("data-key", c.key);
      btn.setAttribute("title", full);
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", function () { setChap(c.key); });
      chapChips.appendChild(btn);
    });
    chapRow.setAttribute("data-count", String(chaps.length));
    chapRow.hidden = !chaps.length;
  }
  function setChap(key) {
    ST.chapter = key;
    Array.prototype.slice.call(chapChips.children).forEach(function (x) {
      x.setAttribute("aria-pressed", x.getAttribute("data-key") === key ? "true" : "false");
    });
    /* مرور درس‌به‌درس تنها نمایی است که محتوای فصل‌به‌فصل دارد؛ اگر کاربر در
       نمای دیگری باشد، با انتخاب فصل خودکار به همان نما می‌رویم تا کلیک بی‌اثر نماند. */
    if (key !== "all" && ST.view !== "lesson") { ST.view = "lesson"; markView(); }
    if (key === "all" && ST.view === "lesson") { ST.view = "all"; markView(); }
    render();
    /* فصل انتخابی را جلوی چشم بیاور */
    if (key !== "all") {
      var d = box.querySelector('.bk-chap[data-chap="' + key + '"]');
      if (d) {
        d.open = true;
        setTimeout(function () { d.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
      }
    }
  }

  /* کلیک روی عنوان هر درس، متن مرورش را باز/بسته می‌کند */
  function wireLessons() {
    box.addEventListener("click", function (e) {
      var h = e.target.closest(".bk-lsn-h"); if (!h || e.target.closest("a")) return;
      var row = h.parentNode;
      var open = row.classList.toggle("open");
      h.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* ---------- نمایش مرور درس‌به‌درس (کتاب → فصل → درس) ---------- */
  function renderLessons(M) {
    var books = (M.lessons.books || []).filter(function (b) { return ST.book === "all" || ST.book === b.key; });
    var noteMap = {};
    (M.notes.books || []).forEach(function (b) { noteMap[b.key] = b; });
    var subj = {};
    M.bank.books.forEach(function (b) { subj[b.key] = b.subject; });

    var out = "", shown = 0, nLesson = 0;
    books.forEach(function (b) {
      var nb = noteMap[b.key];
      var chaps = (ST.chaps && ST.book === b.key) ? ST.chaps : (ST.chaps && ST.book !== "all" ? ST.chaps : null);
      var list = chaps || (b.chapters || []).map(function (c, i) { return { key: "c" + (i + 1), s: c.s, lessons: c.lessons.map(function (l, k) { return { b: l.b, t: l.t, note: null }; }) }; });
      if (ST.book === "all" || !chaps) {
        /* وقتی کتابی انتخاب نشده، فصل‌ها را از دادهٔ raw می‌سازیم و مرور را با ایندکس تطبیق می‌دهیم */
        list = (b.chapters || []).map(function (c, i) {
          return {
            key: "c" + (i + 1), s: c.s,
            lessons: c.lessons.map(function (l, k) {
              return { b: l.b, t: l.t, note: findNote(nb, l) };
            })
          };
        });
      }
      if (!list.length) return;
      var rows = "";
      list.forEach(function (c) {
        /* اگر فصلی انتخاب شده باشد، فقط همان فصل نمایش داده می‌شود */
        if (ST.chapter && ST.chapter !== "all" && c.key !== ST.chapter) return;
        var inner = "";
        c.lessons.forEach(function (l) {
          if (ST.q) {
            var hay = norm((l.t || "") + " " + (l.b || "") + " " + c.s + " " + JSON.stringify(l.note || {}));
            if (hay.indexOf(norm(ST.q)) < 0) return;
          }
          nLesson++;
          var note = l.note;
          inner += '<div class="bk-lsn" data-lsn="' + nLesson + '">' +
            '<button type="button" class="bk-lsn-h" aria-expanded="false">' +
            '<span class="bk-chev" aria-hidden="true">▸</span>' +
            '<span class="bk-n">' + esc(l.b || "") + "</span>" +
            "<span>" + esc(l.t || "") + "</span>" +
            (note ? '<span class="bk-has">مرور دارد</span>' : '<span class="bk-has none">بدون مرور</span>') +
            (note && note.points && note.points.length ? '<span class="bk-cnt">' + fa(note.points.length) + " نکته</span>" : "") +
            "</button><div class=\"bk-lsn-b\">";
          if (note) {
            if (note.points && note.points.length) {
              inner += '<ul class="bk-pts bk-pts-sm">';
              note.points.forEach(function (p) { inner += "<li>" + esc(p) + "</li>"; });
              inner += "</ul>";
            }
            if (note.formulas && note.formulas.length) {
              inner += '<div class="bk-formulas">';
              note.formulas.forEach(function (f) { inner += '<div class="bk-formula"><b>' + esc(f.n) + "</b>" + esc(f.v) + "</div>"; });
              inner += "</div>";
            }
            if (note.mistakes && note.mistakes.length) {
              inner += '<ul class="bk-mistakes">';
              note.mistakes.forEach(function (m) { inner += "<li><b>!</b> " + esc(m) + "</li>"; });
              inner += "</ul>";
            }
          } else {
            inner += '<p class="bk-lsn-x">برای این درس مرور اختصاصی ثبت نشده؛ <a href="' + esc(url(b.url)) + '">جزوهٔ کامل همین درس</a> را ببین.</p>';
          }
          inner += "</div></div>";
        });
        if (!inner) return;
        var openChap = (ST.chapter && ST.chapter !== "all") || list.length <= 3;
        rows += '<details class="bk-chap"' + (openChap ? " open" : "") + ' data-chap="' + esc(c.key) + '"><summary>' + esc(c.s) +
          '<span class="bk-badge">' + fa(c.lessons.length) + " درس</span></summary>" + inner + "</details>";
      });
      if (!rows) return;
      shown++;
      out += '<section class="bk-book"><header class="bk-book-head"><div><h2>' + esc(b.subject || subj[b.key] || b.key) + "</h2>" +
        '<div class="bk-meta">' + fa((b.chapters || []).length) + " فصل · " + fa((b.chapters || []).reduce(function (a, c) { return a + c.lessons.length; }, 0)) + " درس · " +
        (nb && nb.lessons && nb.lessons.length ? fa(nb.lessons.length) + " درس با مرور اختصاصی" : "مرور در سطح کتاب") + "</div></div>" +
        '<a class="bk-open" href="' + esc(url(b.url)) + '">جزوهٔ کامل این کتاب ←</a></header>' +
        '<div class="bk-pane">' + rows + "</div></section>";
    });
    box.innerHTML = shown ? out : '<div class="bk-empty">برای این فیلترها درسی پیدا نشد.</div>';
  }

  function matches(obj) {
    if (!ST.q) return true;
    var nq = norm(ST.q);
    return norm(JSON.stringify(obj)).indexOf(nq) > -1;
  }

  function render() {
    var M = CACHE[ST.grade];
    if (!M) return;
    if (ST.view === "lesson") { renderLessons(M); return; }
    var j = M.bank;
    var out = "", shown = 0, books = j.books.filter(function (b) { return ST.book === "all" || ST.book === b.key; });

    books.forEach(function (b) {
      var cs = b.cheatsheet;
      var pts = cs.points.filter(function (x) { return matches({ t: x }); });
      var fms = cs.formulas.filter(function (x) { return matches(x); });
      var mks = cs.mistakes.filter(function (x) { return matches({ t: x }); });
      var dqs = b.descriptive.filter(function (x) { return matches(x); });
      var mqs = b.mcq.filter(function (x) { return matches(x); });

      var showCheat = ST.view === "all" || ST.view === "cheat";
      var showDesc = ST.view === "all" || ST.view === "desc";
      var showMcq = ST.view === "all" || ST.view === "mcq";

      var hasCheat = showCheat && (pts.length || fms.length || mks.length);
      var hasDesc = showDesc && dqs.length;
      var hasMcq = showMcq && mqs.length;
      if (!hasCheat && !hasDesc && !hasMcq) return;
      shown++;

      var html = '<section class="bk-book"><header class="bk-book-head">' +
        "<div><h2>" + esc(b.subject) + "</h2>" +
        '<div class="bk-meta">مرور ' + fa(pts.length) + " نکته · " + fa(dqs.length) + " تشریحی · " + fa(mqs.length) + " چهارگزینه‌ای</div></div>" +
        '<a class="bk-open" href="' + esc(url(b.url)) + '">جزوهٔ کامل این کتاب ←</a>' +
        "</header>";

      if (hasCheat || hasDesc) {
        html += '<div class="bk-cols">';
        if (hasCheat) {
          html += '<div class="bk-pane"><h3>مرور شب امتحان <span class="bk-badge">' + fa(pts.length) + " نکته</span></h3>";
          if (pts.length) {
            html += '<ul class="bk-pts">';
            pts.forEach(function (x) { html += "<li>" + esc(x) + "</li>"; });
            html += "</ul>";
          }
          if (fms.length) {
            html += '<div class="bk-formulas">';
            fms.forEach(function (f) {
              html += '<div class="bk-formula"><b>' + esc(f.n) + "</b>" + esc(f.v) + "</div>";
            });
            html += "</div>";
          }
          if (mks.length) {
            html += '<h3 style="margin-top:18px">اشتباه‌های رایج <span class="bk-badge">' + fa(mks.length) + "</span></h3><ul class=\"bk-mistakes\">";
            mks.forEach(function (x) { html += "<li><b>!</b> " + esc(x) + "</li>"; });
            html += "</ul>";
          }
          html += "</div>";
        }
        if (hasDesc) {
          html += '<div class="bk-pane"><h3>نمونه‌سؤال تشریحی <span class="bk-badge">با پاسخ کامل</span></h3>';
          dqs.forEach(function (q, i) {
            var lv = q.level === "دشوار" ? "hard" : (q.level === "متوسط" ? "mid" : "");
            html += '<details class="bk-dq"><summary><span class="bk-lv ' + lv + '">' + esc(q.level || "آسان") + "</span><span>" + esc(q.q) + "</span></summary>" +
              '<div class="bk-ans"><b>پاسخ:</b> ' + esc(q.a) + "</div></details>";
          });
          html += '<div class="bk-tools"><button type="button" class="btn btn-sm btn-ghost" data-openall>باز کردن همهٔ پاسخ‌ها</button></div>';
          html += "</div>";
        }
        html += "</div>";
      }

      if (hasMcq) {
        html += '<div class="bk-pane" style="border-top:1px solid var(--r13-hair,var(--border))"><h3>پرسش چهارگزینه‌ای <span class="bk-badge">' + fa(mqs.length) + " پرسش</span></h3>";
        html += '<div class="bk-quizbody">';
        mqs.forEach(function (q, i) {
          html += '<div class="bk-q" data-c="' + q.c + '">' +
            '<p class="bk-qt"><span class="bk-n">' + fa(i + 1) + "</span><span>" + esc(q.q) + "</span></p><div class=\"bk-opts\">";
          q.o.forEach(function (o, k) {
            html += '<button type="button" class="bk-opt" data-k="' + k + '">' + esc(o) + "</button>";
          });
          html += '</div><div class="bk-exp"><b>پاسخ:</b> ' + esc(q.e) + "</div></div>";
        });
        html += "</div>";
        html += '<div class="bk-score"><span>نمرهٔ این بخش:</span><b data-sv>۰</b><span data-st>از ' + fa(mqs.length) + " پرسش</span>" +
          '<button type="button" class="btn btn-sm btn-ghost" data-reset style="margin-inline-start:auto">از نو</button></div>';
        html += "</div>";
      }

      html += "</section>";
      out += html;
    });

    box.innerHTML = shown ? out : '<div class="bk-empty">چیزی با این فیلترها پیدا نشد.<br><b>راهنما:</b> فیلتر کتاب یا جست‌وجو را پاک کن.</div>';
    wireQuiz();
  }

  function wireQuiz() {
    Array.prototype.slice.call(box.querySelectorAll("[data-openall]")).forEach(function (b) {
      b.addEventListener("click", function () {
        var pane = b.closest(".bk-pane");
        Array.prototype.slice.call(pane.querySelectorAll(".bk-dq")).forEach(function (d) { d.open = true; });
      });
    });
    Array.prototype.slice.call(box.querySelectorAll(".bk-q")).forEach(function (q) {
      var c = +q.getAttribute("data-c");
      var done = false;
      var scoreEl = q.closest(".bk-pane") ? q.closest(".bk-pane").querySelector("[data-sv]") : null;
      var totalEl = q.closest(".bk-pane") ? q.closest(".bk-pane").querySelector("[data-st]") : null;
      var opts = Array.prototype.slice.call(q.querySelectorAll(".bk-opt"));
      opts.forEach(function (o) {
        o.addEventListener("click", function () {
          if (done) return;
          done = true;
          var k = +o.getAttribute("data-k");
          opts.forEach(function (x) { x.disabled = true; });
          opts[c].classList.add("ok");
          if (k !== c) o.classList.add("no");
          q.querySelector(".bk-exp").classList.add("on");
          var wrap = q.parentNode;
          var all = Array.prototype.slice.call(wrap.querySelectorAll(".bk-q"));
          var ans = all.filter(function (x) { return x.getAttribute("data-done") === "1"; }).length;
          q.setAttribute("data-done", "1");
          var right = all.filter(function (x) {
            return x.getAttribute("data-done") === "1" && x.querySelector(".bk-opt.no") === null;
          }).length;
          if (scoreEl) scoreEl.textContent = fa(right);
          if (totalEl) totalEl.textContent = "از " + fa(all.length) + " پرسش";
        });
      });
    });
    Array.prototype.slice.call(box.querySelectorAll("[data-reset]")).forEach(function (b) {
      b.addEventListener("click", function () {
        var pane = b.closest(".bk-pane");
        Array.prototype.slice.call(pane.querySelectorAll(".bk-q")).forEach(function (q) {
          q.removeAttribute("data-done");
          q.querySelector(".bk-exp").classList.remove("on");
          Array.prototype.slice.call(q.querySelectorAll(".bk-opt")).forEach(function (o) {
            o.disabled = false; o.classList.remove("ok", "no");
          });
        });
        var sv = pane.querySelector("[data-sv]"); if (sv) sv.textContent = "۰";
      });
    });
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
