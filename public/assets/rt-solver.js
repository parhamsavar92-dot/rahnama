/* ابزار ۱۳ — حسابگر معادله و جبر */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc;

  function n2(x) {
    if (!isFinite(x)) return "بی‌پاسخ";
    var r = Math.round(x * 100000) / 100000;
    return fa(r).replace(/\./g, "٫");
  }
  function root(t, a, b, c) {
    /* √t به شکل دقیق اگر مربع کامل باشد */
    if (t < 0) return null;
    var s = Math.sqrt(t);
    if (Math.abs(s - Math.round(s)) < 1e-9) return { k: 1, r: Math.round(s), a: a, b: b };
    return { k: 0, v: s, a: a, b: b };
  }
  function quadStr(a, b, c) {
    var s = "";
    if (a) s += (a === 1 ? "" : a === -1 ? "−" : n2(a)) + "x²";
    if (b) s += (s ? (b > 0 ? " + " : " − ") : (b < 0 ? "−" : "")) + (Math.abs(b) === 1 ? "" : n2(Math.abs(b))) + "x";
    if (c) s += (s ? (c > 0 ? " + " : " − ") : (c < 0 ? "−" : "")) + n2(Math.abs(c));
    return s || "۰";
  }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));align-items:start">' +
      "<div>" +
      "<h4 style=\"margin:0 0 6px;font-size:.95rem\">معادلهٔ درجهٔ دوم — ax² + bx + c = 0</h4>" +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr 1fr;gap:8px">' +
      RT.field("qA", "a", 'type="number" step="any" value="1"') +
      RT.field("qB", "b", 'type="number" step="any" value="-3"') +
      RT.field("qC", "c", 'type="number" step="any" value="2"') +
      "</div>" +
      '<button type="button" class="ow-btn ow-btn-sm ow-btn-primary" id="qGo" style="margin-top:8px">حل کن</button>' +
      '<div id="qOut" style="margin-top:12px"></div>' +
      "</div>" +
      "<div>" +
      '<h4 style="margin:0 0 6px;font-size:.95rem">گاه‌شمار جبر</h4>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px">' +
      RT.field("lA", "a", 'type="number" step="any" value="48"') +
      RT.field("lB", "b", 'type="number" step="any" value="18"') +
      "</div>" +
      '<h4 style="margin:12px 0 6px;font-size:.95rem">دستگاه دو معادله</h4>' +
      '<p class="ow-note" style="margin:0 0 6px">a₁x + b₁y = c₁ و a₂x + b₂y = c₂</p>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr 1fr;gap:6px">' +
      RT.field("s1", "a₁", 'type="number" step="any" value="2"') +
      RT.field("s2", "b₁", 'type="number" step="any" value="3"') +
      RT.field("s3", "c₁", 'type="number" step="any" value="12"') +
      RT.field("s4", "a₂", 'type="number" step="any" value="1"') +
      RT.field("s5", "b₂", 'type="number" step="any" value="-1"') +
      RT.field("s6", "c₂", 'type="number" step="any" value="1"') +
      "</div>" +
      '<button type="button" class="ow-btn ow-btn-sm ow-btn-primary" id="sGo" style="margin-top:8px">حل دستگاه</button>' +
      '<div id="sOut" style="margin-top:10px"></div>' +
      "</div></div>";

    function $(i) { return document.getElementById(i); }

    function doQuad() {
      var a = +$("qA").value, b = +$("qB").value, c = +$("qC").value;
      if (!a) {
        if (!b) { $("qOut").innerHTML = '<p class="ow-note">ضریب a و b هر دو صفرند؛ معادله یا همیشه درست است یا هرگز.</p>'; return; }
        return $("qOut").innerHTML = '<div class="ow-card"><b>درجهٔ اول</b><p class="ow-note">' + quadStr(0, b, c) +
          " = ۰ ⟹ x = " + n2(-c / b) + "</p></div>";
      }
      var d = b * b - 4 * a * c, out = "";
      out += '<div class="ow-card"><b>معادله:</b> <span dir="ltr">' + quadStr(a, b, c) + " = 0</span></div>";
      out += '<div class="ow-kpis" style="margin-top:8px"><div class="ow-kpi"><b>' + n2(d) + "</b><span>دلتا (Δ = b²−4ac)</span></div>" +
        '<div class="ow-kpi"><b>' + n2(-b / (2 * a)) + "</b><span>محور تقارن (x = −b/2a)</span></div>" +
        '<div class="ow-kpi"><b>' + n2(c - b * b / (4 * a)) + "</b><span>رأس (کمینه/بیشینه)</span></div></div>";
      if (d > 0) {
        var r = Math.sqrt(d);
        out += '<div class="ow-card" style="margin-top:8px"><b>دو ریشهٔ حقیقی</b><p class="ow-note">x₁ = ' + n2((-b + r) / (2 * a)) +
          " و x₂ = " + n2((-b - r) / (2 * a)) + "</p>";
        /* تجزیه اگر ریشه‌ها گویا باشند */
        var x1 = (-b + r) / (2 * a), x2 = (-b - r) / (2 * a);
        if (Math.abs(x1 - Math.round(x1 * 1e6) / 1e6) < 1e-6 && Math.abs(x2 - Math.round(x2 * 1e6) / 1e6) < 1e-6) {
          out += '<p class="ow-note">تجزیه: <span dir="ltr">' + n2(a) + "(x − " + n2(x1) + ")(x − " + n2(x2) + ")</span></p>";
        }
        out += "</div>";
      } else if (d === 0) {
        out += '<div class="ow-card" style="margin-top:8px"><b>یک ریشهٔ مضاعف</b><p class="ow-note">x = ' + n2(-b / (2 * a)) + "</p></div>";
      } else {
        var im = Math.sqrt(-d) / (2 * a);
        out += '<div class="ow-card" style="margin-top:8px"><b>ریشهٔ حقیقی ندارد</b><p class="ow-note">در دستگاه اعداد حقیقی جوابی نیست؛ در اعداد مختلط: ' +
          n2(-b / (2 * a)) + " ± " + n2(Math.abs(im)) + "i</p></div>";
      }
      $("qOut").innerHTML = out;
    }

    function doNum() {
      var a = Math.abs(+$("lA").value) | 0, b = Math.abs(+$("lB").value) | 0;
      function gcd(x, y) { while (y) { var t = x % y; x = y; y = t; } return x; }
      var g = gcd(a, b), l = g ? a / g * b : 0;
      function factor(n) {
        if (n < 2) return "—";
        var o = [], d = 2;
        while (d * d <= n) { while (n % d === 0) { o.push(d); n /= d; } d++; }
        if (n > 1) o.push(n);
        return o.join(" × ");
      }
      $("qOut").innerHTML += '<div class="ow-card" style="margin-top:10px"><b>ب.م.م و ک.م.م</b>' +
        '<p class="ow-note">ب.م.م(' + fa(a) + "، " + fa(b) + ") = <b>" + fa(g) + "</b> · ک.م.م = <b>" + fa(l) + "</b></p>" +
        '<p class="ow-note">تجزیه: ' + fa(a) + " = " + factor(a) + " · " + fa(b) + " = " + factor(b) + "</p>" +
        '<p class="ow-note">' + fa(a) + " = " + fa(String(a / g)) + " × " + fa(g) + " · " + fa(b) + " = " + fa(String(b / g)) + " × " + fa(g) + "</p></div>";
    }

    function doSys() {
      var a1 = +$("s1").value, b1 = +$("s2").value, c1 = +$("s3").value;
      var a2 = +$("s4").value, b2 = +$("s5").value, c2 = +$("s6").value;
      var det = a1 * b2 - a2 * b1;
      if (!det) {
        /* بررسی سازگاری */
        var same = Math.abs(a1 * c2 - a2 * c1) < 1e-9 && Math.abs(b1 * c2 - b2 * c1) < 1e-9;
        return $("sOut").innerHTML = '<p class="ow-note">' + (same ? "دستگاه بی‌شمار پاسخ دارد (دو خط بر هم منطبق‌اند)." : "دستگاه پاسخ ندارد (دو خط موازی‌اند).") + "</p>";
      }
      var x = (c1 * b2 - c2 * b1) / det, y = (a1 * c2 - a2 * c1) / det;
      $("sOut").innerHTML = '<div class="ow-kpis"><div class="ow-kpi"><b>' + n2(x) + "</b><span>x</span></div>" +
        '<div class="ow-kpi"><b>' + n2(y) + "</b><span>y</span></div>" +
        '<div class="ow-kpi"><b>' + n2(det) + "</b><span>دترمینان</span></div></div>" +
        '<p class="ow-note" style="margin-top:8px">روش کرامر: x = Δx/Δ و y = Δy/Δ. اگر دترمینان صفر باشد دستگاه یا بی‌پاسخ است یا بی‌شمار پاسخ.</p>';
    }

    $("qGo").addEventListener("click", function () { $("qOut").innerHTML = ""; doQuad(); doNum(); });
    $("sGo").addEventListener("click", doSys);
    $("qGo").click();
  }

  RT.register({
    id: "solver", name: "حسابگر معادله و جبر", icon: "🧮", cat: "ریاضی",
    desc: "حل معادلهٔ درجهٔ دوم با دلتا، رأس و محور تقارن، تجزیهٔ گویا، ب.م.م و ک.م.م با تجزیهٔ اول، و دستگاه دو معادله با روش کرامر.",
    mount: mount
  });
})();
