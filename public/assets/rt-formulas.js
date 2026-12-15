/* فرمول‌نامهٔ رهنما — همهٔ قاعده‌ها و فرمول‌های سه پایه در یک صفحه */
(function () {
  "use strict";
  window.RT = window.RT || { tools: [], register: function (t) { this.tools.push(t); } };
  var RT = window.RT;
  if (!RT || typeof RT.register !== "function") return;

  var GRADES = ["7", "8", "9"];
  var FA_D = "۰۱۲۳۴۵۶۷۸۹";
  var KEY_LABEL = { math: "ریاضی", science: "علوم تجربی", farsi: "فارسی", negaresh: "نگارش و انشا",
    arabic: "عربی", english: "زبان انگلیسی", social: "مطالعات اجتماعی", religion: "پیام‌های آسمان",
    quran: "آموزش قرآن", tech: "کار و فناوری", art: "فرهنگ و هنر", thinking: "تفکر و سبک زندگی" };

  function fa(v) { return String(v == null ? "" : v).replace(/[0-9]/g, function (d) { return FA_D[+d]; }); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function gradeLabel(g) { return "پایهٔ " + fa(g); }
  function bookLabel(b) { return (b && b.subject) || KEY_LABEL[b && b.key] || (b && b.key) || "کتاب"; }
  function isRead(g, lessonId) {
    try {
      if (localStorage.getItem("g8:read:" + g + ":" + lessonId)) return true;
      if (localStorage.getItem("g8:read:" + g + ":" + lessonId + ":done")) return true;
    } catch (e) {}
    return false; }
  function loadGrade(g) { return fetch("assets/notes-g" + g + ".json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function (data) { return { g: g, data: data }; }); }
  function build(sets) {
    var out = [];
    sets.forEach(function (set) {
      var books = (set.data && set.data.books) || [];
      books.forEach(function (b) {
        var bl = bookLabel(b);
        (b.lessons || []).forEach(function (ls) {
          var lid = ls.id || ls.n || "";
          (ls.formulas || []).forEach(function (f) {
            if (!f || !f.v) return;
            out.push({ name: f.n || "—", value: f.v, grade: set.g, bookKey: b.key || "", book: bl,
              lessonId: lid, lessonName: ls.n || "", lessonTitle: ls.t || "",
              chapter: ls.s || "", read: isRead(set.g, lid) });
          });
        });
      });
    });
    return out;
  }
  function match(r, st) {
    if ((st.grade && r.grade !== st.grade) || (st.book && r.bookKey !== st.book) || (st.unseen && r.read)) return false;
    if (st.q) {
      var hay = (r.name + " " + r.value + " " + r.book + " " + r.lessonName + " " + r.lessonTitle +
        " " + r.chapter + " " + gradeLabel(r.grade)).toLowerCase();
      if (hay.indexOf(st.q) === -1) return false;
    }
    return true; }
  function kpi(label, val, sub) {
    return '<div class="ow-card" style="text-align:center;padding:12px">' +
      '<div style="font-size:26px;font-weight:800">' + fa(val) + '</div>' +
      '<div style="opacity:.75;font-size:13px">' + esc(label) + (sub ? '<br>' + esc(sub) : "") + '</div></div>'; }
  function copyText(list) {
    var lines = ["فرمول‌نامهٔ رهنما — " + fa(list.length) + " فرمول", ""];
    list.forEach(function (r) {
      lines.push("• " + r.name + ": " + r.value + "  [" + gradeLabel(r.grade) + " • " + r.book + " • " + r.lessonName + "]");
    });
    return lines.join("\n"); }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", "");
      ta.style.position = "fixed"; ta.style.top = "-2000px";
      document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta);
    } catch (e) {} }
  function flash(btn, txt) {
    var old = btn.getAttribute("data-old") || btn.textContent;
    btn.setAttribute("data-old", old); btn.textContent = txt;
    setTimeout(function () { btn.textContent = old; }, 1600); }

  function renderResults(el, st) {
    var box = el.querySelector("#rtf-results"), cnt = el.querySelector("#rtf-count");
    var list = st.all.filter(function (r) { return match(r, st); });
    st.view = list;
    cnt.textContent = "نتایج: " + fa(list.length) + " فرمول از " + fa(st.all.length);
    if (!list.length) {
      box.innerHTML = '<div class="ow-msg" style="padding:14px">فرمولی با این جست‌وجو و پالایه‌ها پیدا نشد.</div>';
      return;
    }
    var groups = [], map = {};
    list.forEach(function (r) {
      var gk = gradeLabel(r.grade) + " • " + r.book;
      if (!map[gk]) { map[gk] = { title: gk, items: [] }; groups.push(map[gk]); }
      map[gk].items.push(r);
    });
    box.innerHTML = groups.map(function (grp) {
      var rows = grp.items.map(function (r) {
        var meta = r.lessonName + (r.chapter ? " • " + r.chapter : "") + (r.lessonTitle ? " — " + r.lessonTitle : "");
        var rb = r.read ? ' <span class="ow-badge">دیده‌شده</span>' : "";
        return '<div style="border:1px solid #e4e4e4;border-radius:12px;padding:8px 10px;margin:6px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:baseline">' +
          '<b style="white-space:nowrap">' + esc(r.name) + ':</b>' +
          '<span style="flex:1;min-width:150px">' + esc(r.value) + '</span>' +
          '<span style="font-size:12px;opacity:.6;width:100%">' + esc(meta) + rb + '</span></div>';
      }).join("");
      return '<h3 style="margin:16px 0 6px;font-size:16px;font-weight:800">' + esc(grp.title) +
        ' <span class="ow-badge">' + fa(grp.items.length) + '</span></h3>' +
        '<div class="ow-card" style="padding:4px 10px">' + rows + '</div>';
    }).join("");
  }

  function renderShell(el, st, warn) {
    var books = [], seen = {}, nBooks = 0, nLessons = 0, lb = {}, ll = {};
    st.all.forEach(function (r) {
      if (r.bookKey && !seen[r.bookKey]) { seen[r.bookKey] = 1; books.push({ key: r.bookKey, label: r.book }); }
      if (!lb[r.grade + "|" + r.bookKey]) { lb[r.grade + "|" + r.bookKey] = 1; nBooks++; }
      if (!ll[r.grade + "|" + r.lessonId]) { ll[r.grade + "|" + r.lessonId] = 1; nLessons++; }
    });
    var opts = books.map(function (b) {
      return '<option value="' + esc(b.key) + '">' + esc(b.label) + "</option>";
    }).join("");
    var gopts = GRADES.map(function (g) { return '<option value="' + g + '">' + gradeLabel(g) + "</option>"; }).join("");

    el.innerHTML =
      (warn ? '<div class="ow-note" style="padding:10px;margin-bottom:10px">' + esc(warn) + '</div>' : "") +
      '<div class="ow-grid" style="margin-bottom:12px">' +
        kpi("تعداد کل قاعده‌ها", st.all.length, "قاعده و فرمول") +
        kpi("تعداد کتاب‌ها", nBooks, "در سه پایه") +
        kpi("تعداد درس‌ها", nLessons, "درس") +
      '</div>' +
      '<div class="ow-card" style="padding:12px">' +
        '<div class="ow-field"><label>جست‌وجو در فرمول‌ها</label>' +
          '<input id="rtf-q" class="ow-field" type="search" placeholder="نام قاعده یا متن فرمول…" ' +
          'style="width:100%;padding:10px;border:1px solid #ddd;border-radius:10px"></div>' +
        '<div class="ow-grid" style="margin-top:10px">' +
          '<div class="ow-field"><label>پایه</label>' +
            '<select id="rtf-grade" class="ow-field"><option value="">همهٔ پایه‌ها</option>' + gopts + '</select></div>' +
          '<div class="ow-field"><label>کتاب</label>' +
            '<select id="rtf-book" class="ow-field"><option value="">همهٔ کتاب‌ها</option>' + opts + '</select></div>' +
        '</div>' +
        '<div class="ow-actions" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px">' +
          '<button id="rtf-unseen" class="ow-btn ow-btn-sm" type="button">فقط درس‌های دیده‌نشده</button>' +
          '<button id="rtf-copy" class="ow-btn ow-btn-sm ow-btn-primary" type="button">کپی همهٔ فرمول‌ها</button>' +
          '<button id="rtf-print" class="ow-btn ow-btn-sm" type="button">چاپ</button>' +
          '<span id="rtf-count" class="ow-badge"></span>' +
        '</div>' +
      '</div>' +
      '<div id="rtf-results" style="margin-top:14px"></div>';

    var upd = function () { renderResults(el, st); };
    el.querySelector("#rtf-q").addEventListener("input", function () { st.q = this.value.trim().toLowerCase(); upd(); });
    el.querySelector("#rtf-grade").addEventListener("change", function () { st.grade = this.value; upd(); });
    el.querySelector("#rtf-book").addEventListener("change", function () { st.book = this.value; upd(); });
    var ub = el.querySelector("#rtf-unseen");
    ub.addEventListener("click", function () {
      st.unseen = !st.unseen;
      ub.className = "ow-btn ow-btn-sm" + (st.unseen ? " ow-btn-primary" : "");
      upd();
    });
    el.querySelector("#rtf-print").addEventListener("click", function () { window.print(); });
    el.querySelector("#rtf-copy").addEventListener("click", function () {
      var btn = this, list = st.view && st.view.length ? st.view : st.all, text = copyText(list);
      var done = function () { flash(btn, "کپی شد ✓"); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
      } else { fallbackCopy(text); done(); }
    });
    upd();
  }

  RT.register({
    id: "formulas",
    name: "فرمول‌نامه",
    icon: "📐",
    desc: "همهٔ قاعده‌ها و فرمول‌های سه پایه در یک صفحه",
    cat: "مطالعه",
    mount: function (el) {
      if (!el) return;
      el.innerHTML = '<div class="ow-note" style="padding:12px">در حال بارگذاری فرمول‌ها…</div>';
      var st = { q: "", grade: "", book: "", unseen: false, all: [], view: [] };
      Promise.allSettled(GRADES.map(loadGrade)).then(function (res) {
        var ok = [];
        res.forEach(function (r) { if (r.status === "fulfilled" && r.value) ok.push(r.value); });
        if (!ok.length) {
          el.innerHTML = '<div class="ow-msg" style="padding:14px">بارگذاری فرمول‌ها ناموفق بود. ' +
            'اتصال اینترنت را بررسی کنید و صفحه را دوباره باز کنید.</div>';
          return;
        }
        st.all = build(ok);
        var warn = ok.length < GRADES.length ?
          "توجه: دادهٔ برخی پایه‌ها بارگذاری نشد؛ فقط فرمول‌های موجود پایه‌های دیگر نمایش داده می‌شوند." : "";
        renderShell(el, st, warn);
      }).catch(function () {
        el.innerHTML = '<div class="ow-msg" style="padding:14px">خطا در خواندن دادهٔ فرمول‌ها. لطفاً دوباره تلاش کنید.</div>';
      });
    }
  });
})();
