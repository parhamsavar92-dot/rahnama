/* ابزار ۱۲ — جعبهٔ لایتنر و واژگان زبان */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc, S = RT.store("vocab");
  var BOX = [1, 2, 4, 7, 15, 30];          /* فاصلهٔ روزها برای هر خانه */
  var D = { cards: S.get({ cards: [] }).cards || [], lang: "en" };
  var cur = null, revealed = false;

  function today() { return new Date().toISOString().slice(0, 10); }
  function addDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function due(c) { return !c.due || c.due <= today(); }
  function save() { S.set({ cards: D.cards }); }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));align-items:start">' +
      "<div>" +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px">' +
      RT.field("vcA", "واژه (انگلیسی)", 'placeholder="book"') +
      RT.field("vcB", "معنی (فارسی)", 'placeholder="کتاب"') +
      "</div>" +
      '<button type="button" class="ow-btn ow-btn-sm ow-btn-primary" id="vcAdd" style="margin-top:8px">افزودن کارت</button>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
      '<button type="button" class="ow-btn ow-btn-sm" id="vcBulk">افزودن دسته‌ای</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="vcDl">پشتیبان</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="vcClear" style="color:#dc2626">پاک‌کردن همه</button>' +
      "</div>" +
      '<div id="vcStats" class="ow-kpis" style="margin-top:12px"></div>' +
      '<h4 style="margin:12px 0 6px;font-size:.95rem">فهرست کارت‌ها</h4>' +
      '<div id="vcList" style="max-block-size:260px;overflow:auto"></div>' +
      "</div>" +
      "<div>" +
      '<div class="ow-card" id="vcQuiz" style="text-align:center;min-block-size:250px;display:grid;place-items:center"></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px" id="vcBtns"></div>' +
      '<p class="ow-note" style="margin-top:10px">هر کارت در شش خانه می‌چرخد؛ هر بار که درست جواب بدهی یک خانه بالا می‌رود و دیرتر تکرار می‌شود.</p>' +
      "</div></div>";

    function $(i) { return document.getElementById(i); }
    function pick() {
      var list = D.cards.filter(due);
      cur = list.length ? list[Math.floor(Math.random() * list.length)] : null;
      revealed = false; paint();
    }
    function paint() {
      var n = D.cards.length, du = D.cards.filter(due).length;
      var bx = [0, 0, 0, 0, 0, 0];
      D.cards.forEach(function (c) { bx[Math.min(5, c.box || 0)]++; });
      $("vcStats").innerHTML = [
        ["کارت", n], ["امروز نوبت", du], ["خانهٔ ۶ (مسلط)", bx[5]], ["در شبانه‌روز", D.cards.filter(function (c) { return c.at === today(); }).length]
      ].map(function (x) { return '<div class="ow-kpi"><b>' + fa(x[1]) + "</b><span>" + esc(x[0]) + "</span></div>"; }).join("");

      $("vcList").innerHTML = D.cards.length ? D.cards.slice().reverse().slice(0, 60).map(function (c, i) {
        return '<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #eef0f7">' +
          '<b dir="auto" style="flex:1">' + esc(c.a) + "</b><span class=\"ow-note\" style=\"flex:1\" dir=\"auto\">" + esc(c.b) + "</span>" +
          '<span class="ow-badge">' + fa((c.box || 0) + 1) + "</span>" +
          '<button type="button" class="ow-btn ow-btn-sm" data-del="' + esc(c.id) + '">✕</button></div>';
      }).join("") : '<p class="ow-note">هنوز کارتی نداری. از فرم بالا اضافه کن یا «افزودن دسته‌ای» را بزن.</p>';

      if (!cur) {
        $("vcQuiz").innerHTML = '<div><div style="font-size:2.4rem">🎉</div><p class="ow-note">کارتی برای امروز نماده. فردا برگرد<br>یا کارت تازه اضافه کن.</p></div>';
        $("vcBtns").innerHTML = '<button type="button" class="ow-btn ow-btn-sm" id="vcRestart">مرور آزاد همهٔ کارت‌ها</button>';
        var r = $("vcRestart"); if (r) r.addEventListener("click", function () { D.cards.forEach(function (c) { c.due = today(); }); save(); pick(); });
        return;
      }
      $("vcQuiz").innerHTML = revealed
        ? '<div><div class="ow-note">' + esc(cur.a) + '</div><div style="font-size:1.6rem;font-weight:800;margin-top:6px" dir="auto">' + esc(cur.b) + "</div>" +
        '<div class="ow-note" style="margin-top:8px">خانهٔ ' + fa((cur.box || 0) + 1) + " · " + esc(cur.ex || "") + "</div></div>"
        : '<div><div class="ow-note">این واژه را معنی کن</div><div style="font-size:1.7rem;font-weight:800;margin-top:8px" dir="auto">' + esc(cur.a) + "</div></div>";

      $("vcBtns").innerHTML = revealed
        ? '<button type="button" class="ow-btn ow-btn-sm ow-btn-primary" id="vcGood">می‌دانستم ✓</button>' +
        '<button type="button" class="ow-btn ow-btn-sm" id="vcBad">نمی‌دانستم ✕</button>' +
        '<button type="button" class="ow-btn ow-btn-sm" id="vcSkip">رد کردن</button>'
        : '<button type="button" class="ow-btn ow-btn-sm ow-btn-primary" id="vcShow">نمایش پاسخ</button>';

      var g = $("vcGood");
      if (g) g.addEventListener("click", function () { grade(true); });
      var b = $("vcBad");
      if (b) b.addEventListener("click", function () { grade(false); });
      var s = $("vcSkip");
      if (s) s.addEventListener("click", function () { pick(); });
      var sh = $("vcShow");
      if (sh) sh.addEventListener("click", function () { revealed = true; paint(); });
    }
    function grade(ok) {
      if (!cur) return;
      if (ok) { cur.box = Math.min(5, (cur.box || 0) + 1); cur.due = addDays(BOX[cur.box]); }
      else { cur.box = 0; cur.due = today(); }
      cur.at = today(); save(); RT.beep(ok ? 720 : 320, 180); pick();
    }

    function add(a, b, ex) {
      a = (a || "").trim(); b = (b || "").trim();
      if (!a || !b) return false;
      D.cards.push({ id: "c" + Date.now() + Math.random().toString(36).slice(2, 6), a: a, b: b, ex: ex || "", box: 0, due: today() });
      save(); return true;
    }
    $("vcAdd").addEventListener("click", function () {
      if (!add($("vcA").value, $("vcB").value)) return RT.toast("هر دو کادر لازم است", true);
      $("vcA").value = ""; $("vcB").value = ""; RT.toast("کارت افزوده شد"); paint();
    });
    $("vcA").addEventListener("keydown", function (e) { if (e.key === "Enter") $("vcAdd").click(); });
    $("vcB").addEventListener("keydown", function (e) { if (e.key === "Enter") $("vcAdd").click(); });

    $("vcBulk").addEventListener("click", function () {
      var t = prompt("هر خط یک کارت، با خط تیره جدا کن:\nbook - کتاب\nwater - آب");
      if (!t) return;
      var n = 0;
      t.split("\n").forEach(function (ln) {
        var m = ln.split(/\s*[-–—|,]\s*/);
        if (m.length >= 2 && add(m[0], m.slice(1).join(" "))) n++;
      });
      RT.toast(fa(n) + " کارت افزوده شد"); paint();
    });
    $("vcDl").addEventListener("click", function () {
      RT.download("vocab.json", JSON.stringify(D.cards, null, 2), "application/json");
    });
    $("vcList").addEventListener("click", function (e) {
      var b = e.target.closest("[data-del]"); if (!b) return;
      D.cards = D.cards.filter(function (c) { return c.id !== b.getAttribute("data-del"); });
      save(); pick();
    });
    $("vcClear").addEventListener("click", function () {
      if (!confirm("همهٔ کارت‌ها پاک شود؟")) return;
      D.cards = []; save(); pick();
    });
    pick();
  }

  RT.register({
    id: "vocab", name: "جعبهٔ لایتنر واژگان", icon: "🃏", cat: "زبان",
    desc: "واژه‌های زبان را در شش خانه با تکرار فاصله‌دار حفظ کن: یک روز، دو روز، چهار، هفت، پانزده و سی روز. با افزودن دسته‌ای و پشتیبان.",
    mount: mount
  });
})();
