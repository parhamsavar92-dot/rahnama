/* ابزار ۱۸ — دفتر نمره و کارنامه */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc, S = RT.store("grades");
  var D = S.get({ students: [], cols: [{ n: "میان‌ترم", w: 1 }, { n: "پایان‌ترم", w: 2 }], data: {}, pass: 10, scale: 20 });

  function save() { S.set(D); }
  function n2(x) { return fa(Math.round(x * 100) / 100).replace(/\./g, "٫"); }
  function avg(si) {
    var sum = 0, wsum = 0, miss = 0;
    D.cols.forEach(function (c, ci) {
      var v = D.data[si + ":" + ci];
      if (v == null || v === "") { miss++; return; }
      sum += (+v) * (c.w || 1); wsum += (c.w || 1);
    });
    return wsum ? { v: sum / wsum, miss: miss } : { v: null, miss: miss };
  }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr));align-items:start">' +
      "<div>" +
      '<label class="ow-field"><span>نام دانش‌آموزان (هر خط یک نام)</span>' +
      '<textarea id="gdS" style="min-block-size:150px"></textarea></label>' +
      '<label class="ow-field" style="margin-top:8px"><span>ستون‌های نمره — «نام × ضریب» در هر خط</span>' +
      '<textarea id="gdC" style="min-block-size:90px"></textarea></label>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">' +
      RT.field("gdPass", "نمرهٔ قبولی", 'type="number" step="any" value="' + D.pass + '"') +
      RT.field("gdScale", "بیشینهٔ نمره", 'type="number" step="any" value="' + D.scale + '"') +
      "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button type="button" class="ow-btn ow-btn-primary ow-btn-sm" id="gdGo">ساختن جدول</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="gdCsv">خروجی CSV</button>' +
      "</div>" +
      '<div id="gdStats" class="ow-kpis" style="margin-top:12px"></div>' +
      '<div id="gdChart" style="margin-top:10px"></div>' +
      "</div>" +
      '<div style="grid-column:span 2;min-inline-size:100%">' +
      '<div id="gdTbl" style="overflow:auto"></div>' +
      '<p class="ow-note" style="margin-top:8px">نمرهٔ خالی در میانگین شمرده نمی‌شود؛ ضریب هر ستون وزن آن را تعیین می‌کند.</p>' +
      "</div></div>";

    function $(i) { return document.getElementById(i); }

    function syncInputs() { $("gdS").value = D.students.join("\n"); $("gdC").value = D.cols.map(function (c) { return c.n + " × " + c.w; }).join("\n"); }

    function readInputs() {
      D.students = $("gdS").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
      var cols = $("gdC").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) {
        var m = x.split(/[×x*]/);
        return { n: (m[0] || "نمره").trim(), w: m[1] ? (+m[1].trim() || 1) : 1 };
      });
      D.cols = cols.length ? cols : [{ n: "نمره", w: 1 }];
      D.pass = +$("gdPass").value || 10; D.scale = +$("gdScale").value || 20;
      save();
    }

    function render() {
      var rows = D.students.map(function (nm, si) {
        var a = avg(si);
        return {
          nm: nm, si: si, a: a,
          cells: D.cols.map(function (c, ci) {
            var v = D.data[si + ":" + ci];
            return '<input data-c="' + si + ":" + ci + '" type="number" step="any" style="inline-size:74px;padding:5px 6px" value="' + (v == null ? "" : esc(v)) + '">';
          })
        };
      }).sort(function (p, q) { return (q.a.v == null ? -1 : q.a.v) - (p.a.v == null ? -1 : p.a.v); });

      $("gdTbl").innerHTML = D.students.length ? RT.table(
        ["رتبه", "نام"].concat(D.cols.map(function (c) { return esc(c.n) + " <small>×" + fa(c.w) + "</small>"; })).concat(["میانگین", "وضعیت"]),
        rows.map(function (r, i) {
          var pass = r.a.v != null && r.a.v >= D.pass;
          return [fa(i + 1), "<b>" + esc(r.nm) + "</b>"].concat(r.cells).concat([
            r.a.v == null ? "—" : "<b>" + n2(r.a.v) + "</b>" + (r.a.miss ? ' <small class="ow-note">(' + fa(r.a.miss) + " خالی)</small>" : ""),
            r.a.v == null ? '<span class="ow-note">ناقص</span>' : (pass ? '<span style="color:#16a34a">قبول</span>' : '<span style="color:#dc2626">نیاز به تلاش</span>')
          ]);
        })
      ) : '<p class="ow-note">نام‌ها را بنویس و «ساختن جدول» را بزن.</p>';

      var vals = D.students.map(function (_, si) { return avg(si).v; }).filter(function (v) { return v != null; });
      if (vals.length) {
        var sum = vals.reduce(function (a, b) { return a + b; }, 0);
        var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
        var sd = Math.sqrt(vals.reduce(function (a, b) { return a + (b - sum / vals.length) * (b - sum / vals.length); }, 0) / vals.length);
        var passN = vals.filter(function (v) { return v >= D.pass; }).length;
        $("gdStats").innerHTML = [
          ["میانگین کلاس", n2(sum / vals.length)], ["بیشترین", n2(mx)], ["کمترین", n2(mn)],
          ["انحراف معیار", n2(sd)], ["قبولی", fa(passN) + " از " + fa(vals.length)]
        ].map(function (x) { return '<div class="ow-kpi"><b>' + x[1] + "</b><span>" + esc(x[0]) + "</span></div>"; }).join("");

        /* بافت‌نگار چهارده‌خانه‌ای */
        var bins = 5, step = (D.scale) / bins, counts = [];
        for (var b = 0; b < bins; b++) counts.push(0);
        vals.forEach(function (v) { var i = Math.min(bins - 1, Math.max(0, Math.floor(v / step))); counts[i]++; });
        var maxC = Math.max.apply(null, counts) || 1, W = 520, H = 130, bw = W / bins;
        var bars = counts.map(function (c, i) {
          var h = c / maxC * (H - 26);
          return '<rect x="' + (i * bw + 6) + '" y="' + (H - 20 - h) + '" width="' + (bw - 12) + '" height="' + h +
            '" rx="4" fill="color-mix(in srgb, var(--brand,#6d5efc) ' + (35 + i * 12) + '%, #fff)"></rect>' +
            '<text x="' + (i * bw + bw / 2) + '" y="' + (H - 24 - h) + '" text-anchor="middle" font-size="11" fill="currentColor">' + fa(c) + "</text>" +
            '<text x="' + (i * bw + bw / 2) + '" y="' + (H - 5) + '" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity=".6">' +
            fa((Math.round(i * step * 10) / 10).toString().replace(".", "٫")) + "</text>";
        }).join("");
        $("gdChart").innerHTML = '<div class="ow-card"><b style="font-size:.92rem">پخش نمره‌ها</b>' +
          '<svg viewBox="0 0 ' + W + " " + H + '" style="inline-size:100%;block-size:auto" role="img" aria-label="بافت‌نگار نمره‌ها">' + bars + "</svg></div>";
      } else {
        $("gdStats").innerHTML = "";
        $("gdChart").innerHTML = "";
      }
    }

    $("gdTbl").addEventListener("input", function (e) {
      var i = e.target.closest("input[data-c]");
      if (!i) return;
      var k = i.getAttribute("data-c");
      if (i.value === "") delete D.data[k]; else D.data[k] = +i.value;
      save();
      clearTimeout(mount._t); mount._t = setTimeout(render, 400);
    });
    $("gdGo").addEventListener("click", function () { readInputs(); render(); RT.toast("جدول ساخته شد"); });
    $("gdCsv").addEventListener("click", function () {
      var head = ["نام"].concat(D.cols.map(function (c) { return c.n; })).concat(["میانگین", "وضعیت"]);
      var rows = D.students.map(function (nm, si) {
        var a = avg(si);
        return [nm].concat(D.cols.map(function (c, ci) { var v = D.data[si + ":" + ci]; return v == null ? "" : v; }))
          .concat([a.v == null ? "" : Math.round(a.v * 100) / 100, a.v == null ? "" : (a.v >= D.pass ? "قبول" : "نیاز به تلاش")]);
      });
      var csv = "\ufeff" + [head].concat(rows).map(function (r) {
        return r.map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(",");
      }).join("\n");
      RT.download("nomre.csv", csv, "text/csv;charset=utf-8");
    });

    if (!D.students.length) D.students = [];
    syncInputs(); render();
  }

  RT.register({
    id: "grades", name: "دفتر نمره و کارنامه", icon: "📋", cat: "دبیر",
    desc: "ستون‌های نمره با ضریب، میانگین وزنی، رتبه‌بندی، میانگین و انحراف معیار کلاس، پخش نمره‌ها و خروجی CSV.",
    mount: mount
  });
})();
