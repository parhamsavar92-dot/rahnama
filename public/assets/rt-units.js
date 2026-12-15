/* ابزار ۲۱ — مبدل یکاها و اندازه‌ها */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc;

  var G = {
    "طول": { m: 1, "کیلومتر": 1000, "سانتی‌متر": 0.01, "میلی‌متر": 0.001, "میکرون": 1e-6, "اینچ": 0.0254, "فوت": 0.3048, "یارد": 0.9144, "مایل": 1609.344, "فرسخ": 6000 },
    "سطح": { "متر مربع": 1, "کیلومتر مربع": 1e6, "سانتی‌متر مربع": 1e-4, "هکتار": 10000, "جریب فرنگی": 4046.856, "اینچ مربع": 0.00064516, "فوت مربع": 0.09290304 },
    "حجم": { "لیتر": 1, "میلی‌لیتر": 0.001, "متر مکعب": 1000, "سانتی‌متر مکعب": 0.001, "گالن آمریکایی": 3.785412, "گالن انگلیسی": 4.54609, "قوطی": 0.355 },
    "جرم": { "کیلوگرم": 1, "گرم": 0.001, "میلی‌گرم": 1e-6, "تن": 1000, "پوند": 0.45359237, "اونس": 0.02834952, "من": 3, "سیر": 0.075 },
    "زمان": { "ثانیه": 1, "دقیقه": 60, "ساعت": 3600, "روز": 86400, "هفته": 604800, "ماه (۳۰ روز)": 2592000, "سال": 31557600 },
    "سرعت": { "متر بر ثانیه": 1, "کیلومتر بر ساعت": 0.2777778, "مایل بر ساعت": 0.44704, "گره": 0.5144444 },
    "داده": { "بایت": 1, "کیلوبایت": 1024, "مگابایت": 1048576, "گیگابایت": 1073741824, "ترابایت": 1099511627776, "بیت": 0.125 }
  };

  function fmt(x) {
    if (!isFinite(x)) return "—";
    var a = Math.abs(x);
    var s;
    if (a !== 0 && (a < 1e-4 || a >= 1e9)) s = x.toExponential(4);
    else s = String(Math.round(x * 1e6) / 1e6);
    return fa(s).replace(/\./g, "٫").replace(/e\+?/i, " × ۱۰^");
  }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">' +
      '<label class="ow-field"><span>گروه یکا</span><select id="utG">' +
      Object.keys(G).map(function (k) { return '<option>' + esc(k) + "</option>"; }).join("") + "</select></label>" +
      '<label class="ow-field"><span>از</span><select id="utA"></select></label>' +
      '<label class="ow-field"><span>به</span><select id="utB"></select></label>' +
      '<label class="ow-field"><span>مقدار</span><input id="utV" type="number" step="any" value="1"></label>' +
      "</div>" +
      '<div id="utOut" style="margin-top:14px"></div>' +
      '<h4 style="margin:18px 0 8px;font-size:.95rem">دما</h4>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr 1fr;gap:8px">' +
      '<label class="ow-field"><span>سلسیوس</span><input id="utC" type="number" step="any" value="25"></label>' +
      '<label class="ow-field"><span>فارنهایت</span><input id="utF" type="number" step="any"></label>' +
      '<label class="ow-field"><span>کلوین</span><input id="utK" type="number" step="any"></label>' +
      "</div>";

    function $(i) { return document.getElementById(i); }
    function opts(sel) {
      var g = G[$("utG").value];
      $("utA").innerHTML = Object.keys(g).map(function (k) { return "<option>" + esc(k) + "</option>"; }).join("");
      $("utB").innerHTML = Object.keys(g).map(function (k, i) { return "<option" + (i === 1 ? " selected" : "") + ">" + esc(k) + "</option>"; }).join("");
      run();
    }
    function run() {
      var g = G[$("utG").value], a = $("utA").value, b = $("utB").value, v = +$("utV").value || 0;
      var base = v * g[a], out = base / g[b];
      var rows = Object.keys(g).map(function (k) {
        var x = base / g[k];
        return [esc(k), "<b>" + fmt(x) + "</b>"];
      });
      $("utOut").innerHTML =
        '<div class="ow-card"><b style="font-size:1.05rem">' + fmt(v) + " " + esc(a) + " = " + fmt(out) + " " + esc(b) + "</b>" +
        '<p class="ow-note" style="margin:6px 0 0">رابطه: ۱ ' + esc(a) + " = " + fmt(g[a] / g[b]) + " " + esc(b) + "</p></div>" +
        '<div style="margin-top:10px">' + RT.table(["یکا", "مقدار برابر"], rows) + "</div>";
    }

    function temp(which) {
      var c;
      if (which === "C") c = +$("utC").value;
      else if (which === "F") c = ((+$("utF").value) - 32) * 5 / 9;
      else c = (+$("utK").value) - 273.15;
      if (isNaN(c)) return;
      $("utC").value = which === "C" ? $("utC").value : Math.round(c * 100) / 100;
      $("utF").value = which === "F" ? $("utF").value : Math.round((c * 9 / 5 + 32) * 100) / 100;
      $("utK").value = which === "K" ? $("utK").value : Math.round((c + 273.15) * 100) / 100;
    }

    $("utG").addEventListener("change", opts);
    ["utA", "utB", "utV"].forEach(function (i) { $(i).addEventListener("input", run); $(i).addEventListener("change", run); });
    ["utC", "utF", "utK"].forEach(function (i) { $(i).addEventListener("input", function () { temp(i.slice(-1)); }); });
    opts(); temp("C");
  }

  RT.register({
    id: "units", name: "مبدل یکاها", icon: "📏", cat: "ریاضی",
    desc: "هفت گروه یکا — طول، سطح، حجم، جرم، زمان، سرعت و داده — با جدول همهٔ برابرها و مبدل دما (سلسیوس، فارنهایت، کلوین).",
    mount: mount
  });
})();
