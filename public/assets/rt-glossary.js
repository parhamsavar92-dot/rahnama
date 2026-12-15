/* رهنما — واژه‌نامه و نکته‌یاب (rt-glossary.js) — جست‌وجو در نکته‌ها، قاعده‌ها و اشتباه‌های رایج پایه‌های ۷ تا ۹ (داده از assets/notes-g{7,8,9}.json). */
(function () {
  "use strict";
  if (!window.RT || typeof window.RT.register !== "function") return;
  var W = window, D = document, FA = "۰۱۲۳۴۵۶۷۸۹";
  var GRADE_NAME = { "7": "هفتم", "8": "هشتم", "9": "نهم" }, FA_G = { "7": "۷", "8": "۸", "9": "۹" };
  var KINDS = { title: "درس", point: "نکته", formula: "قاعده", mistake: "اشتباه رایج" }, BK = "assets/notes-g";
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function norm(s) { return String(s || "").toLowerCase().replace(/[\u064B-\u0652\u0670\u200c\u200f\u200e]/g, "").replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[أإآا]/g, "ا").replace(/[۰-۹]/g, function (d) { return String(FA.indexOf(d)); }).replace(/\s+/g, " ").trim(); }
  var SELF = (D.currentScript && D.currentScript.src) || "";
  var ROOT = SELF ? SELF.replace(/assets\/rt-glossary\.js.*$/, "") : location.href.replace(/[^\/]*$/, "");
  function url(p) { try { return new URL(String(p || "").replace(/^\/+/, ""), ROOT).href; } catch (e) { return String(p || ""); } }
  var ST = { g: "8", book: "all", kind: "all", q: "" };
  var CACHE = {}, BUSY = {}, EL = null, MSG = null, CNT = null, KP = null, LIST = null, BOOKSEL = null, LAST = [], TOKENS = [], ERR = "";
  /* ---------- بارگذاری تنبل داده ---------- */
  function jsonLoad(g) {
    if (CACHE[g]) return Promise.resolve(CACHE[g]);
    if (BUSY[g]) return BUSY[g];
    var p = BK + g + ".json";
    BUSY[g] = fetch(url(p), { cache: "force-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).catch(function () { return viaScript(p); });
    return BUSY[g];
  }
  function viaScript(p) {
    return new Promise(function (res, rej) {
      var box = W.G8JSON = W.G8JSON || {};
      if (box[p]) return res(box[p]);
      var s = D.createElement("script");
      s.src = url(p) + ".js";
      s.onload = function () { box[p] ? res(box[p]) : rej(new Error("داده در دسترس نیست")); };
      s.onerror = function () { rej(new Error("داده در دسترس نیست")); };
      D.head.appendChild(s);
    });
  }
  function grades() { return ST.g === "all" ? ["7", "8", "9"] : [ST.g]; }
  function say(text) { if (MSG) MSG.textContent = text || ""; }
  function ensure() {
    var need = grades().filter(function (g) { return !CACHE[g]; }), failed = [];
    if (!need.length) { render(); return; }
    say("در حال بارگذاری نکته‌های پایهٔ " + (ST.g === "all" ? "۷ و ۸ و ۹" : GRADE_NAME[ST.g]) + "…");
    Promise.all(need.map(function (g) {
      return jsonLoad(g).then(function (j) { CACHE[g] = j; }, function () { failed.push(GRADE_NAME[g]); delete BUSY[g]; });
    })).then(function () {
      if (failed.length) {
        ERR = "بارگذاری نکته‌های پایهٔ «" + failed.join("» و «") + "» ناموفق بود؛ از دادهٔ پایه‌های دیگر ادامه می‌دهیم.";
        if (ST.g !== "all" && !CACHE[ST.g]) { var back = ["8", "7", "9"].filter(function (g) { return CACHE[g]; })[0]; if (back) ST.g = back; }
      } else say("");
      render();
    });
  }
  /* ---------- جست‌وجو و هایلایت ---------- */
  function hit(t, qt) { for (var i = 0; i < qt.length; i++) if (t.indexOf(qt[i]) < 0) return false; return true; }
  var VARY = { "ی": "یيى", "ي": "یيى", "ى": "یيى", "ک": "کك", "ك": "کك", "آ": "آأإا", "ا": "آأإا", "أ": "آأإا", "إ": "آأإا", "ه": "هۀة", "ة": "هۀة" };
  function ch(c) { if (VARY[c]) return "[" + VARY[c] + "]"; if (/[0-9۰-۹]/.test(c)) return "[0-9۰-۹]"; if ("\\^$.|?*+()[]{}".indexOf(c) >= 0) return "\\" + c; return c; }
  function hl(text, qt) {
    var s = esc(text);
    if (!qt.length) return s;
    try { return s.replace(new RegExp("(" + qt.map(function (t) { return t.split("").map(ch).join(""); }).join("|") + ")", "gi"), "<mark>$1</mark>"); } catch (e) { return s; }
  }
  /* ---------- نمایش ---------- */
  function kpis() {
    var t = { l: 0, p: 0, f: 0, m: 0 };
    Object.keys(CACHE).forEach(function (g) {
      var d = CACHE[g]; if (!d || !d.books) return;
      d.books.forEach(function (b) { (b.lessons || []).forEach(function (L) { t.l++; t.p += (L.points || []).length; t.f += (L.formulas || []).length; t.m += (L.mistakes || []).length; }); });
    });
    function k(v, lab) { return '<div class="ow-card" style="text-align:center"><div style="font-size:1.5rem;font-weight:800">' + fa(v) + '</div><div style="opacity:.7;font-size:.85rem">' + lab + "</div></div>"; }
    return '<div class="ow-grid" style="gap:8px">' + k(t.p, "نکته") + k(t.f, "قاعده") + k(t.m, "اشتباه رایج") + k(t.l, "درس") + "</div>";
  }
  function card(h) {
    var href = "jozve/" + h.g + "/" + h.b.key + ".html";
    var items = h.f.map(function (it) { return '<li style="margin:6px 0;line-height:1.95"><span class="ow-badge" style="margin-inline-end:6px">' + KINDS[it.k] + "</span>" + hl(it.t, TOKENS) + "</li>"; }).join("");
    return '<article class="ow-card" style="margin-bottom:10px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px">' +
      '<a href="' + href + '" style="font-weight:800;font-size:1.05rem;color:inherit;text-decoration:none">' + hl(h.L.t, TOKENS) + " ↗</a>" +
      '<span class="ow-badge">' + esc(h.b.subject) + '</span><span class="ow-badge">' + esc(h.L.n) + "</span>" +
      (h.L.s ? '<span class="ow-badge">' + esc(h.L.s) + "</span>" : "") + '<span class="ow-badge">پایهٔ ' + FA_G[h.g] + "</span></div>" +
      '<ul style="margin:0;padding-inline-start:18px">' + items + "</ul>" +
      '<div class="ow-actions" style="margin-top:8px"><a class="ow-btn ow-btn-sm" href="' + href + '">باز کردن جزوهٔ درس</a></div></article>';
  }
  function fillBooks(books) {
    if (!BOOKSEL) return;
    BOOKSEL.innerHTML = '<option value="all">همهٔ کتاب‌ها</option>' + books.map(function (b) { return '<option value="' + esc(b.key) + '">' + esc(b.subject) + "</option>"; }).join("");
    BOOKSEL.value = ST.book;
  }
  function on(b, yes) { b.setAttribute("aria-pressed", yes ? "true" : "false"); b.style.outline = yes ? "2px solid #6d5efc" : ""; b.style.fontWeight = yes ? "800" : ""; }
  function markBtns() {
    Array.prototype.forEach.call(EL.querySelectorAll("[data-g]"), function (b) { on(b, b.getAttribute("data-g") === ST.g); });
    Array.prototype.forEach.call(EL.querySelectorAll("[data-k]"), function (b) { on(b, b.getAttribute("data-k") === ST.kind); });
  }
  function render() {
    var q = norm(ST.q), qt = q ? q.split(" ").filter(Boolean) : [], books = [], seen = {};
    TOKENS = qt;
    grades().forEach(function (g) {
      var d = CACHE[g]; if (!d || !d.books) return;
      d.books.forEach(function (b) { if (!seen[b.key]) { seen[b.key] = 1; books.push({ key: b.key, subject: b.subject }); } });
    });
    if (ST.book !== "all" && !seen[ST.book]) ST.book = "all";
    fillBooks(books);
    var hits = [], count = 0;
    if (qt.length) grades().forEach(function (g) {
      var d = CACHE[g]; if (!d || !d.books) return;
      d.books.forEach(function (b) {
        if (ST.book !== "all" && b.key !== ST.book) return;
        (b.lessons || []).forEach(function (L) {
          var f = [];
          if (ST.kind === "all" && hit(norm(L.t + " " + L.n + " " + (L.s || "")), qt)) f.push({ k: "title", t: L.t });
          (L.points || []).forEach(function (x) { if (hit(norm(x), qt)) f.push({ k: "point", t: x }); });
          (L.formulas || []).forEach(function (o) { var s = (o.n ? o.n + " — " : "") + o.v; if (hit(norm(s), qt)) f.push({ k: "formula", t: s }); });
          (L.mistakes || []).forEach(function (x) { if (hit(norm(x), qt)) f.push({ k: "mistake", t: x }); });
          if (ST.kind !== "all") f = f.filter(function (it) { return it.k === ST.kind; });
          if (f.length) { hits.push({ g: g, b: b, L: L, f: f }); count += f.length; }
        });
      });
    });
    LAST = hits;
    if (MSG && ERR) { MSG.textContent = ERR; ERR = ""; }
    if (CNT) CNT.textContent = !qt.length ? "واژه‌ای را جست‌وجو کن." : (count ? "\u200F" + fa(count) + " مورد در " + fa(hits.length) + " درس" : "چیزی پیدا نشد.");
    if (KP) KP.innerHTML = kpis();
    if (LIST) LIST.innerHTML = qt.length ? (hits.length ? hits.map(card).join("") : '<div class="ow-note">نتیجه‌ای پیدا نشد؛ واژه یا فیلتر را عوض کن.</div>') : '<div class="ow-note">واژه‌ای بنویس تا در عنوان درس‌ها، نکته‌ها، قاعده‌ها و اشتباه‌های رایج جست‌وجو شود.</div>';
    markBtns();
  }
  /* ---------- کپی و چاپ ---------- */
  function fb(txt, cb) {
    var ta = D.createElement("textarea");
    ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
    D.body.appendChild(ta); ta.select();
    try { D.execCommand("copy"); cb(); } catch (e) { say("کپی نشد؛ متن را دستی انتخاب کن."); }
    D.body.removeChild(ta);
  }
  function copy() {
    if (!LAST.length) { say("چیزی برای کپی نیست."); return; }
    var lines = [];
    LAST.forEach(function (h) {
      lines.push("■ " + h.L.t + " — " + h.b.subject + " پایهٔ " + FA_G[h.g] + (h.L.s ? " — " + h.L.s : ""));
      h.f.forEach(function (it) { lines.push(" - [" + KINDS[it.k] + "] " + it.t); });
    });
    var txt = lines.join("\n");
    function done() { say("\u200F" + fa(LAST.length) + " درس کپی شد."); }
    if (W.navigator && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { fb(txt, done); });
    else fb(txt, done);
  }
  /* ---------- پوسته و رویدادها ---------- */
  function shell() {
    return '<div style="direction:rtl;text-align:right"><div class="ow-card" style="margin-bottom:10px">' +
      '<label class="ow-field" style="display:block"><span style="display:block;margin-bottom:6px;font-weight:700">جست‌وجو در واژه‌ها، نکته‌ها، قاعده‌ها و اشتباه‌های رایج</span>' +
      '<input id="rtgQ" type="search" autocomplete="off" placeholder="مثلاً: قدر مطلق، قرینه، مجموعه…" style="width:100%;box-sizing:border-box;padding:10px 12px;font-size:15px;border:1px solid #cbd5e1;border-radius:12px" /></label>' +
      '<div class="ow-actions" style="margin-top:10px;flex-wrap:wrap"><span class="ow-badge">پایه:</span>' +
      ["7", "8", "9"].map(function (g) { return '<button class="ow-btn ow-btn-sm" data-g="' + g + '">' + FA_G[g] + "</button>"; }).join("") +
      '<button class="ow-btn ow-btn-sm" data-g="all">همه</button></div>' +
      '<div class="ow-actions" style="margin-top:8px;flex-wrap:wrap"><span class="ow-badge">نوع:</span>' +
      '<button class="ow-btn ow-btn-sm" data-k="all">همه</button><button class="ow-btn ow-btn-sm" data-k="point">نکته</button>' +
      '<button class="ow-btn ow-btn-sm" data-k="formula">قاعده</button><button class="ow-btn ow-btn-sm" data-k="mistake">اشتباه رایج</button></div>' +
      '<div class="ow-actions" style="margin-top:8px;flex-wrap:wrap;align-items:center"><label class="ow-field">کتاب: <select id="rtgB" class="ow-btn ow-btn-sm"></select></label>' +
      '<button id="rtgCopy" class="ow-btn ow-btn-sm ow-btn-primary">کپی نتیجه‌ها</button><button id="rtgPrint" class="ow-btn ow-btn-sm">چاپ</button>' +
      '<span class="ow-badge" id="rtgCnt"></span></div><p class="ow-msg" id="rtgMsg" style="margin:8px 0 0"></p></div>' +
      '<div id="rtgKp" style="margin-bottom:10px"></div><div id="rtgList"></div></div>';
  }
  function boot() {
    EL.innerHTML = shell();
    MSG = D.getElementById("rtgMsg"); CNT = D.getElementById("rtgCnt");
    KP = D.getElementById("rtgKp"); LIST = D.getElementById("rtgList"); BOOKSEL = D.getElementById("rtgB");
    var qi = D.getElementById("rtgQ"), t = null;
    qi.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { ST.q = qi.value || ""; render(); }, 160); });
    EL.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-g],[data-k],#rtgCopy,#rtgPrint") : null;
      if (!b) return;
      if (b.hasAttribute("data-g")) { var g = b.getAttribute("data-g"); if (g !== ST.g) { ST.g = g; ST.book = "all"; ensure(); } return; }
      if (b.hasAttribute("data-k")) { ST.kind = b.getAttribute("data-k"); render(); return; }
      if (b.id === "rtgCopy") { copy(); return; }
      if (b.id === "rtgPrint") { try { W.print(); } catch (e2) { } }
    });
    BOOKSEL.addEventListener("change", function () { ST.book = BOOKSEL.value || "all"; render(); });
    var bg = D.body && D.body.getAttribute("data-grade");
    ST.g = GRADE_NAME[bg] ? bg : "8";
    ensure();
  }
  window.RT.register({
    id: "glossary",
    name: "واژه‌نامه و نکته‌یاب",
    icon: "📚",
    desc: "جست‌وجو در همهٔ نکته‌ها، قاعده‌ها و اشتباه‌های رایجِ سه پایه",
    cat: "مطالعه",
    mount: function (el) { if (!el) return; EL = el; ERR = ""; boot(); }
  });
})();
