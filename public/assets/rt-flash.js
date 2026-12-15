/* رهنما — کارت‌های هوشمند (فلش‌کارت با تکرار فاصله‌دار) */
(function () {
  if (!window.RT || !window.RT.register) return;
  var DAY = 86400000, LS = "rt:flash";
  var store = {}, curData = null, S = null;
  var KIND_FA = { point: "نکته", formula: "قاعده", mistake: "اشتباه" };
  function fa(v) { return String(v).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function load(g) {
    if (store[g]) return Promise.resolve(store[g]);
    return fetch("assets/notes-g" + g + ".json", { cache: "force-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (j) { store[g] = j; return j; });
  }
  function readLS() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } }
  function writeLS(o) { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) {} }
  function setMsg(el, t) { var m = el.querySelector("#rtfMsg"); if (m) m.textContent = t; }
  function applyGrade(card, k) {
    var all = readLS(), c = all[card.id] || { due: 0, streak: 0 }, now = Date.now(), days;
    if (k === "miss") { c.streak = 0; c.due = now + 10 * 60000; }
    else if (k === "hard") { c.streak = Math.max(1, c.streak || 0); c.due = now + DAY; }
    else { c.streak = (c.streak || 0) + 1; days = c.streak <= 1 ? 3 : (c.streak === 2 ? 7 : 21); c.due = now + days * c.streak * DAY; }
    all[card.id] = c; writeLS(all);
  }
  function buildCards(g, data, books, kinds) {
    var out = [];
    (data.books || []).forEach(function (b) {
      if (!books[b.key]) return;
      var bk = b.key;
      (b.lessons || []).forEach(function (l) {
        var head = ((l.n ? l.n + " — " : "") + (l.t || l.s || "")).trim();
        if (kinds.point) (l.points || []).forEach(function (p, i) {
          out.push({ id: g + ":" + bk + ":" + l.id + ":p" + i, kind: "point", lesson: head, front: "این نکته را یادت هست؟", back: p });
        });
        if (kinds.formula) (l.formulas || []).forEach(function (f, i) {
          out.push({ id: g + ":" + bk + ":" + l.id + ":f" + i, kind: "formula", lesson: head, front: f.n, back: f.v });
        });
        if (kinds.mistake) (l.mistakes || []).forEach(function (m, i) {
          out.push({ id: g + ":" + bk + ":" + l.id + ":m" + i, kind: "mistake", lesson: head, front: "این اشتباه رایج را می‌شناسی؟", back: m });
        });
      });
    });
    return out;
  }
  function selection() {
    var all = buildCards(S.grade, curData, S.books, S.kinds), st = readLS(), now = Date.now(), due = [];
    all.forEach(function (c) { var r = st[c.id]; if (!r || !r.due || r.due <= now) due.push(c); });
    return { all: all, due: due };
  }
  function chip(label, on, attr, val) {
    return '<button class="ow-badge" data-' + attr + '="' + esc(val) + '" style="cursor:pointer;margin:2px;border:1px solid ' +
      (on ? "#6d5efc" : "#d9d9e3") + ";background:" + (on ? "rgba(109,94,252,.14)" : "transparent") +
      ";color:" + (on ? "#4a3fd0" : "#666") + ';">' + esc(label) + "</button>";
  }
  function renderSetup(el) {
    if (!curData) { el.innerHTML = '<div class="ow-card"><div class="ow-note">در حال بارگذاری…</div></div>'; return; }
    var sel = selection();
    var books = (curData.books || []).map(function (b) { return chip(b.subject || b.key, !!S.books[b.key], "book", b.key); }).join("");
    el.innerHTML =
      '<div class="ow-card">' +
        "<h3>کارت‌های هوشمند 🃏</h3>" +
        '<div class="ow-note">فلش‌کارت نکته‌ها، قاعده‌ها و اشتباه‌های رایج با تکرار فاصله‌دار. فقط کارت‌هایی می‌آیند که زمان مرورشان رسیده باشد.</div>' +
        '<div class="ow-field"><label>پایه</label><div class="ow-actions">' +
          [7, 8, 9].map(function (g) { return chip("پایهٔ " + fa(g), S.grade === String(g), "grade", g); }).join("") +
        "</div></div>" +
        '<div class="ow-field"><label>کتاب (چند انتخابی)</label><div class="ow-grid">' + books + "</div></div>" +
        '<div class="ow-field"><label>نوع کارت</label><div class="ow-actions">' +
          ["point", "formula", "mistake"].map(function (k) { return chip(KIND_FA[k], !!S.kinds[k], "kind", k); }).join("") +
        "</div></div>" +
        '<div class="ow-field"><label>تعداد کارت در این دور</label><div class="ow-actions">' +
          [5, 10, 20].map(function (n) { return chip(fa(n) + " کارت", S.count === n, "count", n); }).join("") +
        "</div></div>" +
        '<div class="ow-actions"><span class="ow-badge">آمادهٔ مرور: ' + fa(sel.due.length) + " از " + fa(sel.all.length) + "</span></div>" +
        '<div class="ow-msg" id="rtfMsg"></div>' +
        '<div class="ow-actions"><button class="ow-btn ow-btn-primary" id="rtfStart">شروع دور</button></div>' +
      "</div>";
    Array.prototype.forEach.call(el.querySelectorAll("[data-grade]"), function (b) {
      b.onclick = function () { loadGrade(el, this.getAttribute("data-grade")); };
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-book]"), function (b) {
      b.onclick = function () { var k = this.getAttribute("data-book"); S.books[k] = !S.books[k]; renderSetup(el); };
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-kind]"), function (b) {
      b.onclick = function () { var k = this.getAttribute("data-kind"); S.kinds[k] = !S.kinds[k]; renderSetup(el); };
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-count]"), function (b) {
      b.onclick = function () { S.count = parseInt(this.getAttribute("data-count"), 10) || 10; renderSetup(el); };
    });
    el.querySelector("#rtfStart").onclick = function () { buildRound(el, false); };
  }
  function buildRound(el, forceAll) {
    if (!curData) return;
    var sel = selection();
    if (!sel.all.length) { setMsg(el, "هیچ کارتی با این انتخاب‌ها ساخته نشد؛ کتاب یا نوع کارت را تغییر بده."); return; }
    var pool = forceAll ? sel.all.slice() : sel.due.slice();
    if (!pool.length) {
      el.innerHTML =
        '<div class="ow-card">' +
          "<h3>مرور این دور تمام است ✅</h3>" +
          '<div class="ow-msg">هیچ کارتی الان برای مرور نیست؛ مرور بعدی همهٔ کارت‌ها زمان‌بندی شده است.</div>' +
          '<div class="ow-actions">' +
            '<button class="ow-btn ow-btn-primary" id="rtfAll">همهٔ کارت‌ها را نشان بده</button>' +
            '<button class="ow-btn ow-btn-sm" id="rtfSet">تنظیمات</button>' +
          "</div>" +
        "</div>";
      el.querySelector("#rtfAll").onclick = function () { buildRound(el, true); };
      el.querySelector("#rtfSet").onclick = function () { renderSetup(el); };
      return;
    }
    shuffle(pool);
    S.cards = pool.slice(0, S.count); S.idx = 0; S.knew = 0; S.hard = 0; S.miss = 0;
    renderRound(el);
  }
  function renderRound(el) {
    if (S.idx >= S.cards.length) { renderSummary(el); return; }
    var c = S.cards[S.idx], total = S.cards.length, pct = Math.round((S.idx / total) * 100);
    el.innerHTML =
      '<div class="ow-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<span class="ow-badge">' + KIND_FA[c.kind] + "</span>" +
          '<span class="ow-note">کارت ' + fa(S.idx + 1) + " از " + fa(total) + "</span>" +
        "</div>" +
        '<div style="height:8px;background:#e7e7ef;border-radius:99px;overflow:hidden;margin:8px 0 2px;">' +
          '<div style="height:100%;width:' + pct + '%;background:#6d5efc;"></div>' +
        "</div>" +
        '<div id="rtfCard" class="ow-card" style="cursor:pointer;position:relative;min-height:190px;display:flex;align-items:center;justify-content:center;text-align:center;padding:22px 16px;margin:12px 0;">' +
          '<div id="rtfFront" style="transition:opacity .2s;opacity:1;width:100%;">' +
            '<div class="ow-note">' + esc(c.lesson) + "</div>" +
            '<div style="font-size:1.15rem;font-weight:700;line-height:2;margin-top:6px;">' + esc(c.front) + "</div>" +
          "</div>" +
          '<div id="rtfBack" style="transition:opacity .2s;opacity:0;position:absolute;left:0;right:0;top:0;bottom:0;display:flex;align-items:center;justify-content:center;padding:22px 16px;">' +
            '<div style="font-size:1.08rem;line-height:2;">' + esc(c.back) + "</div>" +
          "</div>" +
          '<div id="rtfHint" class="ow-note" style="position:absolute;left:0;right:0;bottom:6px;">برای دیدن پاسخ، کارت را بزن</div>' +
        "</div>" +
        '<div class="ow-actions" id="rtfRate" style="display:none;">' +
          '<button class="ow-btn ow-btn-sm" data-rate="miss">نمی‌دانستم</button>' +
          '<button class="ow-btn ow-btn-sm" data-rate="hard">سخت بود</button>' +
          '<button class="ow-btn ow-btn-sm ow-btn-primary" data-rate="know">می‌دانستم</button>' +
        "</div>" +
        '<div class="ow-actions">' +
          '<span class="ow-badge">درست: ' + fa(S.knew) + "</span>" +
          '<span class="ow-badge">سخت: ' + fa(S.hard) + "</span>" +
          '<span class="ow-badge">غلط: ' + fa(S.miss) + "</span>" +
        "</div>" +
      "</div>";
    var flipped = false;
    var front = el.querySelector("#rtfFront"), back = el.querySelector("#rtfBack");
    var hint = el.querySelector("#rtfHint"), rate = el.querySelector("#rtfRate");
    el.querySelector("#rtfCard").onclick = function () {
      if (flipped) return;
      flipped = true;
      front.style.opacity = "0"; back.style.opacity = "1";
      hint.textContent = "حالا یکی از دکمه‌های زیر را انتخاب کن";
      rate.style.display = "flex";
    };
    Array.prototype.forEach.call(el.querySelectorAll("[data-rate]"), function (btn) {
      btn.onclick = function () {
        var k = this.getAttribute("data-rate");
        applyGrade(c, k);
        if (k === "know") S.knew++; else if (k === "hard") S.hard++; else S.miss++;
        S.idx++; renderRound(el);
      };
    });
  }
  function renderSummary(el) {
    var total = S.cards.length, pct = total ? Math.round((S.knew / total) * 100) : 0;
    el.innerHTML =
      '<div class="ow-card">' +
        "<h3>پایان این دور 🎉</h3>" +
        '<div style="font-size:2rem;font-weight:800;text-align:center;margin:6px 0;">' + fa(pct) + "٪</div>" +
        '<div class="ow-note" style="text-align:center;">درصد یادگیری</div>' +
        '<div class="ow-grid" style="margin-top:10px;">' +
          '<span class="ow-badge">تعداد کارت: ' + fa(total) + "</span>" +
          '<span class="ow-badge">درست: ' + fa(S.knew) + "</span>" +
          '<span class="ow-badge">سخت: ' + fa(S.hard) + "</span>" +
          '<span class="ow-badge">غلط: ' + fa(S.miss) + "</span>" +
        "</div>" +
        '<div class="ow-note">مرور بعدی هر کارت بر پایهٔ پاسخ تو زمان‌بندی شد: نمی‌دانستم ۱۰ دقیقه، سخت بود ۱ روز و می‌دانستم ۳ تا ۲۱ روز (به‌اندازهٔ زنجیرهٔ درست‌پاسخ‌ها).</div>' +
        '<div class="ow-actions">' +
          '<button class="ow-btn ow-btn-primary" id="rtfAgain">دور دوباره</button>' +
          '<button class="ow-btn ow-btn-sm" id="rtfSet">تنظیمات</button>' +
        "</div>" +
      "</div>";
    el.querySelector("#rtfAgain").onclick = function () { buildRound(el, false); };
    el.querySelector("#rtfSet").onclick = function () { renderSetup(el); };
  }
  function loadGrade(el, g) {
    g = String(g); S.grade = g; curData = null; S.books = {};
    el.innerHTML = '<div class="ow-card"><div class="ow-note">در حال بارگذاری نکته‌های پایهٔ ' + fa(g) + "…</div></div>";
    load(g).then(function (d) {
      curData = d; S.books = {};
      (d.books || []).forEach(function (b) { S.books[b.key] = true; });
      renderSetup(el);
    }).catch(function () {
      el.innerHTML =
        '<div class="ow-card"><h3>کارت‌های هوشمند</h3>' +
        '<div class="ow-msg">بارگذاری نکته‌های پایهٔ ' + fa(g) + " ناموفق بود. اتصال اینترنت را بررسی کن و دوباره تلاش کن.</div>" +
        '<div class="ow-actions"><button class="ow-btn ow-btn-primary" id="rtfRetry">تلاش دوباره</button></div></div>';
      el.querySelector("#rtfRetry").onclick = function () { loadGrade(el, g); };
    });
  }
  window.RT.register({
    id: "flash",
    name: "کارت‌های هوشمند",
    icon: "🃏",
    desc: "فلش‌کارت با تکرار فاصله‌دار و آمار",
    cat: "سنجش",
    mount: function (el) {
      el.dir = "rtl";
      el.style.textAlign = "right";
      S = { grade: "8", books: {}, kinds: { point: true, formula: true, mistake: true }, count: 10, cards: [], idx: 0, knew: 0, hard: 0, miss: 0 };
      loadGrade(el, "8");
    }
  });
})();
