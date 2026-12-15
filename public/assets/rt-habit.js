/* ابزار ۲۰ — ردیاب عادت هفتگی */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc, S = RT.store("habit");
  var D = S.get({ habits: [], days: 30 });
  var WDAY = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

  function dayKey(d) { return d.toISOString().slice(0, 10); }
  function lastDays(n) {
    var out = [], t = new Date();
    for (var i = n - 1; i >= 0; i--) { var d = new Date(t); d.setDate(t.getDate() - i); out.push(d); }
    return out;
  }
  function save() { S.set(D); }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr));align-items:start">' +
      "<div>" +
      '<div class="ow-grid" style="grid-template-columns:1fr 120px;gap:8px">' +
      RT.field("hbName", "عادت تازه", 'placeholder="مثلاً: ۲۰ دقیقه کتاب خواندن"') +
      RT.field("hbGoal", "هدف روزانه", 'type="number" min="1" value="1"') +
      "</div>" +
      '<button type="button" class="ow-btn ow-btn-primary ow-btn-sm" id="hbAdd" style="margin-top:8px">افزودن عادت</button>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">' +
      '<label class="ow-field"><span>نمایش چند روز</span><select id="hbDays"><option value="7">۷ روز</option><option value="14">۱۴ روز</option><option value="30">۳۰ روز</option></select></label>' +
      '<label class="ow-field"><span>کار</span><select id="hbAct"><option value="">—</option><option value="csv">خروجی CSV</option><option value="reset">پاک‌کردن نشانه‌ها</option></select></label>' +
      "</div>" +
      '<div id="hbStats" class="ow-kpis" style="margin-top:12px"></div>' +
      '<p class="ow-note" style="margin-top:10px">روی هر خانه بزن تا ثبت شود. زنجیره یعنی چند روز پشت‌سرهم انجام داده‌ای.</p>' +
      "</div>" +
      '<div style="grid-column:span 2;min-inline-size:100%"><div id="hbList"></div></div></div>';

    function $(i) { return document.getElementById(i); }

    function streak(h) {
      var n = 0, d = new Date();
      for (;;) {
        var k = dayKey(d);
        if (h.m && h.m[k]) { n++; d.setDate(d.getDate() - 1); } else break;
        if (n > 400) break;
      }
      return n;
    }

    function paint() {
      var days = lastDays(D.days);
      var now = new Date();
      $("hbDays").value = String(D.days);

      $("hbStats").innerHTML = [
        ["عادت‌ها", D.habits.length],
        ["بهترین زنجیره", D.habits.length ? fa(Math.max.apply(null, D.habits.map(streak))) : fa(0)],
        ["امروز انجام‌شده", fa(D.habits.filter(function (h) { return h.m && h.m[dayKey(now)]; }).length)],
        ["مجموع نشانه‌ها", fa(D.habits.reduce(function (a, h) { return a + Object.keys(h.m || {}).length; }, 0))]
      ].map(function (x) { return '<div class="ow-kpi"><b>' + x[1] + "</b><span>" + esc(x[0]) + "</span></div>"; }).join("");

      $("hbList").innerHTML = D.habits.length ? D.habits.map(function (h, hi) {
        var cells = days.map(function (d) {
          var k = dayKey(d), on = !!(h.m && h.m[k]), isToday = k === dayKey(now);
          return '<button type="button" data-h="' + hi + '" data-k="' + k + '" title="' + esc(k) +
            '" style="inline-size:30px;block-size:30px;border-radius:9px;border:0;cursor:pointer;' +
            'background:' + (on ? "var(--brand,#6d5efc)" : "color-mix(in srgb, var(--brand,#6d5efc) 12%, #eef0f7)") +
            (isToday ? ";outline:2px solid var(--brand,#6d5efc);outline-offset:2px" : "") + '"></button>';
        }).join("");
        var total = Object.keys(h.m || {}).length, goal = h.goal || 1;
        return '<div class="ow-card" style="margin-bottom:8px">' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<b style="font-size:.95rem">' + esc(h.n) + "</b>" +
          '<span class="ow-badge">' + fa(streak(h)) + " روز پیاپی</span>" +
          '<span class="ow-note">' + fa(total) + " بار از " + fa(goal) + " هدف روزانه</span>" +
          '<span style="flex:1"></span>' +
          '<button type="button" class="ow-btn ow-btn-sm" data-hdel="' + hi + '" style="color:#dc2626">حذف</button>' +
          "</div>" +
          '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:8px">' + cells + "</div>" +
          '<div class="ow-note" style="margin-top:6px;font-size:.74rem">' + (days[0] ? fa(dayKey(days[0])) : "") + " تا امروز</div></div>";
      }).join("") : '<p class="ow-note">هنوز عادتی نساخته‌ای. یکی اضافه کن — مثلاً «۲۰ دقیقه ریاضی».</p>';
    }

    $("hbAdd").addEventListener("click", function () {
      var n = $("hbName").value.trim(); if (!n) return RT.toast("نام عادت را بنویس", true);
      D.habits.push({ n: n, goal: +$("hbGoal").value || 1, m: {} });
      $("hbName").value = ""; save(); paint(); RT.toast("افزوده شد");
    });
    $("hbList").addEventListener("click", function (e) {
      var c = e.target.closest("[data-h]"), d = e.target.closest("[data-hdel]");
      if (d) { D.habits.splice(+d.getAttribute("data-hdel"), 1); save(); return paint(); }
      if (!c) return;
      var h = D.habits[+c.getAttribute("data-h")], k = c.getAttribute("data-k");
      if (!h) return;
      h.m = h.m || {};
      if (h.m[k]) delete h.m[k]; else { h.m[k] = 1; RT.beep(700, 160); }
      save(); paint();
    });
    $("hbDays").addEventListener("change", function () { D.days = +this.value; save(); paint(); });
    $("hbAct").addEventListener("change", function () {
      var v = this.value; this.value = "";
      if (v === "reset") {
        if (!confirm("همهٔ نشانه‌های عادت‌ها پاک شود؟")) return;
        D.habits.forEach(function (h) { h.m = {}; }); save(); paint();
      } else if (v === "csv") {
        var days = lastDays(D.days);
        var head = ["عادت"].concat(days.map(function (d) { return dayKey(d); }));
        var rows = D.habits.map(function (h) {
          return [h.n].concat(days.map(function (d) { return h.m && h.m[dayKey(d)] ? 1 : 0; }));
        });
        var csv = "\ufeff" + [head].concat(rows).map(function (r) {
          return r.map(function (x) { return '"' + String(x) + '"'; }).join(",");
        }).join("\n");
        RT.download("adat.csv", csv, "text/csv;charset=utf-8");
      }
    });
    paint();
  }

  RT.register({
    id: "habit", name: "ردیاب عادت هفتگی", icon: "🌱", cat: "کار و زندگی",
    desc: "عادت‌های روزانه را با شبکهٔ سی‌روزه ثبت کن، زنجیرهٔ روزهای پیاپی را ببین و خروجی CSV بگیر.",
    mount: mount
  });
})();
