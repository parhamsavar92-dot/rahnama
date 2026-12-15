/* rt-timedquiz.js — «آزمون زمان‌دار» برای سایت رهنما (RTL) */
(function () {
  if (!window.RT) return;
  if (!window.RT.tools) window.RT.tools = [];
  if (typeof window.RT.register !== "function") return;

  var D = "۰۱۲۳۴۵۶۷۸۹", LAST = "rt:quizLast", CACHE = {};
  function pd(n) { return String(n).replace(/[0-9]/g, function (d) { return D[+d]; }); }
  function bankUrl(g) { return "assets/bank-g" + g + ".json"; }
  function loadBank(g) {
    if (CACHE[g]) return Promise.resolve(CACHE[g]);
    return fetch(bankUrl(g)).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (j) { CACHE[g] = j; return j; });
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function readLast() { try { return JSON.parse(localStorage.getItem(LAST)); } catch (e) { return null; } }
  function writeLast(o) { try { localStorage.setItem(LAST, JSON.stringify(o)); } catch (e) {} }

  window.RT.register({
    id: "timedquiz", name: "آزمون زمان‌دار", icon: "⏱",
    desc: "آزمون با تایمر، نمره و مرور غلط‌ها", cat: "سنجش",
    mount: function (el) {
      el.setAttribute("dir", "rtl"); el.setAttribute("lang", "fa");
      el.style.direction = "rtl"; el.style.textAlign = "right";
      var st = { grade: "8", bank: null, books: {}, total: 10, per: 60, qs: [], idx: 0, answered: false, results: [], timer: null, remaining: 0 };
      function clearTimer() { if (st.timer) { clearInterval(st.timer); st.timer = null; } }

      function lastBox() {
        var L = readLast(); if (!L) return "";
        return '<div class="ow-note" style="margin-bottom:8px">آخرین نتیجه — پایه ' + pd(L.g) + " · نمره " + pd(L.score) + " از ۲۰ · درست " + pd(L.correct) + " · غلط " + pd(L.wrong) + " · بی‌پاسخ " + pd(L.blank) + " · " + pd(L.percent) + "٪</div>";
      }

      function renderSetup(msg) {
        clearTimer();
        var gopts = ["7", "8", "9"].map(function (g) { return '<option value="' + g + '"' + (g === st.grade ? " selected" : "") + ">پایه " + pd(g) + "</option>"; }).join("");
        var books = st.bank ? st.bank.books : null;
        var bh = books && books.length ? books.map(function (bk) {
          return '<label for="tq-bk-' + bk.key + '" class="ow-field" style="display:flex;gap:8px;align-items:center;cursor:pointer"><input id="tq-bk-' + bk.key + '" type="checkbox" data-bk="' + bk.key + '"' + (st.books[bk.key] ? " checked" : "") + "><span>" + bk.subject + ' <span class="ow-badge">' + pd((bk.mcq || []).length) + "</span></span></label>";
        }).join("") : '<div class="ow-note">کتابی در دسترس نیست.</div>';
        var topts = [5, 10, 15, 20].map(function (v) { return '<option value="' + v + '"' + (v === st.total ? " selected" : "") + ">" + pd(v) + " پرسش</option>"; }).join("");
        var popts = [45, 60, 90].map(function (v) { return '<option value="' + v + '"' + (v === st.per ? " selected" : "") + ">" + pd(v) + " ثانیه</option>"; }).join("");
        el.innerHTML =
          '<div class="ow-card">' +
            '<div class="ow-actions" style="justify-content:space-between;align-items:center"><h3 style="margin:0">⏱ آزمون زمان‌دار</h3><span class="ow-badge">سنجش</span></div>' +
            lastBox() + (msg ? '<div class="ow-msg">' + msg + "</div>" : "") +
            '<div class="ow-field"><label>پایه</label><select id="tq-grade" class="ow-field">' + gopts + "</select></div>" +
            '<div class="ow-note">کتاب‌ها (چند انتخابی):</div>' +
            '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">' + bh + "</div>" +
            '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">' +
              '<div class="ow-field"><label>تعداد پرسش</label><select id="tq-total" class="ow-field">' + topts + "</select></div>" +
              '<div class="ow-field"><label>زمان هر پرسش</label><select id="tq-per" class="ow-field">' + popts + "</select></div>" +
            "</div>" +
            '<div class="ow-actions"><button class="ow-btn ow-btn-primary" id="tq-start">شروع آزمون</button></div>' +
          "</div>";
        var gs = el.querySelector("#tq-grade"); if (gs) gs.addEventListener("change", function () { selectGrade(gs.value); });
        el.querySelectorAll("[data-bk]").forEach(function (cb) { cb.addEventListener("change", function () { st.books[cb.getAttribute("data-bk")] = cb.checked; }); });
        var ts = el.querySelector("#tq-total"); if (ts) ts.addEventListener("change", function () { st.total = +ts.value; });
        var ps = el.querySelector("#tq-per"); if (ps) ps.addEventListener("change", function () { st.per = +ps.value; });
        var go = el.querySelector("#tq-start"); if (go) go.addEventListener("click", startQuiz);
      }

      function selectGrade(g) {
        st.grade = g; st.bank = null; st.books = {};
        renderSetup("در حال بارگذاری پرسش‌های پایه " + pd(g) + " …");
        loadBank(g).then(function (j) {
          st.bank = j; st.books = {};
          (j.books || []).forEach(function (bk) { st.books[bk.key] = true; });
          renderSetup();
        }).catch(function () {
          renderSetup("بارگذاری پرسش‌ها ناموفق بود. مسیر «assets/bank-g" + pd(g) + ".json» یا اتصال شبکه را بررسی کنید.");
        });
      }

      function startQuiz() {
        if (!st.bank) { renderSetup("در حال بارگذاری…"); return; }
        var pool = [];
        (st.bank.books || []).forEach(function (bk) {
          if (!st.books[bk.key]) return;
          (bk.mcq || []).forEach(function (m) { pool.push({ q: m.q, o: m.o || [], c: m.c, e: m.e || "", subject: bk.subject }); });
        });
        if (!pool.length) { renderSetup("حداقل یک کتاب دارای پرسش را انتخاب کنید."); return; }
        shuffle(pool);
        st.qs = pool.slice(0, Math.min(st.total, pool.length));
        st.idx = 0; st.results = []; st.answered = false;
        renderQuestion();
      }

      function renderQuestion() {
        clearTimer();
        var q = st.qs[st.idx]; st.answered = false;
        var opts = (q.o || []).map(function (op, i) { return '<button class="ow-btn" data-i="' + i + '" style="text-align:right">' + pd(i + 1) + ". " + op + "</button>"; }).join("");
        el.innerHTML =
          '<div class="ow-card">' +
            '<div class="ow-actions" style="justify-content:space-between;align-items:center"><h3 style="margin:0">⏱ آزمون زمان‌دار</h3><span class="ow-badge">پرسش ' + pd(st.idx + 1) + " از " + pd(st.qs.length) + "</span></div>" +
            '<div style="height:8px;background:#eee;border-radius:6px;overflow:hidden;margin:10px 0"><div id="tq-bar" style="height:100%;width:100%;background:#2f855a"></div></div>' +
            '<div class="ow-actions" style="justify-content:space-between"><span class="ow-badge" id="tq-clock">' + pd(st.per) + ' ثانیه</span><span class="ow-note">' + q.subject + "</span></div>" +
            '<p style="font-weight:700;margin:10px 0">' + q.q + "</p>" +
            '<div class="ow-grid" style="grid-template-columns:1fr">' + opts + "</div>" +
            '<div id="tq-fb"></div>' +
            '<div class="ow-actions" style="margin-top:10px"><button class="ow-btn ow-btn-sm" id="tq-end">پایان و نمره</button></div>' +
          "</div>";
        el.querySelectorAll("[data-i]").forEach(function (b) { b.addEventListener("click", function () { choose(+b.getAttribute("data-i")); }); });
        var end = el.querySelector("#tq-end"); if (end) end.addEventListener("click", finish);
        startTimer();
      }

      function startTimer() {
        var total = st.per; st.remaining = total;
        var bar = el.querySelector("#tq-bar"), clock = el.querySelector("#tq-clock");
        function paint() {
          if (clock) clock.textContent = pd(Math.max(0, Math.ceil(st.remaining))) + " ثانیه";
          if (bar) bar.style.width = (st.remaining / total * 100) + "%";
        }
        paint();
        st.timer = setInterval(function () {
          st.remaining -= 0.2;
          if (st.remaining <= 0) { st.remaining = 0; paint(); clearTimer(); timeUp(); return; }
          paint();
        }, 200);
      }

      function record(sel) {
        var q = st.qs[st.idx];
        st.results.push({ q: q.q, o: q.o, c: q.c, e: q.e, subject: q.subject, sel: sel });
      }
      function timeUp() { if (st.answered) return; st.answered = true; record(null); next(); }

      function choose(i) {
        if (st.answered) return;
        st.answered = true; clearTimer();
        var q = st.qs[st.idx]; record(i);
        var right = i === q.c;
        el.querySelectorAll("[data-i]").forEach(function (b) {
          var bi = +b.getAttribute("data-i"); b.disabled = true;
          if (bi === q.c) { b.style.background = "#c6f6d5"; b.style.borderColor = "#2f855a"; }
          if (bi === i && !right) { b.style.background = "#fed7d7"; b.style.borderColor = "#c53030"; }
        });
        var fb = el.querySelector("#tq-fb"), more = st.idx + 1 < st.qs.length;
        fb.innerHTML =
          '<div class="ow-note" style="margin:8px 0">' + (right ? "✅ پاسخ درست" : "❌ پاسخ نادرست") + "</div>" +
          (q.e ? '<div class="ow-note">توضیح: ' + q.e + "</div>" : "") +
          '<div class="ow-actions" style="margin-top:8px"><button class="ow-btn ow-btn-primary" id="tq-next">' + (more ? "بعدی" : "پایان و نمره") + "</button></div>";
        var nx = fb.querySelector("#tq-next"); if (nx) nx.addEventListener("click", next);
      }

      function next() { clearTimer(); if (st.idx + 1 < st.qs.length) { st.idx++; renderQuestion(); } else finish(); }

      function finish() {
        clearTimer();
        var total = st.results.length, correct = 0, wrong = 0, blank = 0, wrongs = [];
        st.results.forEach(function (r) {
          if (r.sel === null || r.sel === undefined) blank++;
          else if (r.sel === r.c) correct++;
          else { wrong++; wrongs.push(r); }
        });
        var score = total ? Math.round((correct / total) * 20 * 10) / 10 : 0;
        var percent = total ? Math.round((correct / total) * 100) : 0;
        var res = { g: st.grade, score: score, correct: correct, wrong: wrong, blank: blank, percent: percent, total: total, at: new Date().toISOString() };
        writeLast(res);
        renderResult(res, wrongs);
      }

      function renderResult(res, wrongs) {
        clearTimer();
        var rev = wrongs.length ? wrongs.map(function (r) {
          return '<div class="ow-card" style="border:1px solid #eee;margin-bottom:8px">' +
            '<p style="margin:0 0 6px;font-weight:700">' + r.q + "</p>" +
            '<div class="ow-note">پاسخ شما: ' + pd(r.sel + 1) + ". " + r.o[r.sel] + "</div>" +
            '<div class="ow-note">پاسخ درست: ' + pd(r.c + 1) + ". " + r.o[r.c] + "</div>" +
            (r.e ? '<div class="ow-note">توضیح: ' + r.e + "</div>" : "") + "</div>";
        }).join("") : '<div class="ow-note">پاسخ غلطی ثبت نشد. آفرین!</div>';
        el.innerHTML =
          '<div class="ow-card">' +
            '<div class="ow-actions" style="justify-content:space-between;align-items:center"><h3 style="margin:0">📊 نتیجه آزمون</h3><span class="ow-badge">پایه ' + pd(res.g) + "</span></div>" +
            '<div class="ow-grid" style="grid-template-columns:repeat(2,1fr);gap:8px;margin:10px 0">' +
              '<div class="ow-card"><div class="ow-note">نمره</div><div style="font-size:1.6rem;font-weight:800">' + pd(res.score) + " / ۲۰</div></div>" +
              '<div class="ow-card"><div class="ow-note">درصد</div><div style="font-size:1.6rem;font-weight:800">' + pd(res.percent) + "٪</div></div>" +
            "</div>" +
            '<div class="ow-actions" style="gap:8px">' +
              '<span class="ow-badge">درست ' + pd(res.correct) + "</span>" +
              '<span class="ow-badge">غلط ' + pd(res.wrong) + "</span>" +
              '<span class="ow-badge">بی‌پاسخ ' + pd(res.blank) + "</span>" +
              '<span class="ow-badge">از ' + pd(res.total) + "</span>" +
            "</div>" +
            '<h3 style="margin:16px 0 8px">مرور غلط‌ها</h3>' + rev +
            '<div class="ow-actions" style="margin-top:12px"><button class="ow-btn ow-btn-primary" id="tq-again">آزمون دوباره</button><button class="ow-btn" id="tq-setup">تنظیمات جدید</button></div>' +
          "</div>";
        var ag = el.querySelector("#tq-again"); if (ag) ag.addEventListener("click", startQuiz);
        var su = el.querySelector("#tq-setup"); if (su) su.addEventListener("click", function () { renderSetup(); });
      }

      selectGrade("8");
    }
  });
})();
