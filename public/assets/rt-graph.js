/* ابزار ۱۴ — رسم نمودار تابع */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc;
  var COLORS = ["#6d5efc", "#e0489b", "#0ea5a4", "#f59e0b", "#2563eb", "#16a34a"];

  function safe(src) {
    /* فقط نویسه‌های مجاز ریاضی؛ جلوگیری از اجرای کد */
    if (!/^[0-9xX+\-*/^().,\s a-z]*$/i.test(src)) return null;
    var t = src.toLowerCase()
      .replace(/\^/g, "**")
      .replace(/\bpi\b/g, "Math.PI")
      .replace(/\be\b/g, "Math.E")
      .replace(/\bln\s*\(/g, "Math.log(")
      .replace(/\blog\s*\(/g, "Math.log10(")
      .replace(/\bsqrt\s*\(/g, "Math.sqrt(")
      .replace(/\babs\s*\(/g, "Math.abs(")
      .replace(/\bsin\s*\(/g, "Math.sin(")
      .replace(/\bcos\s*\(/g, "Math.cos(")
      .replace(/\btan\s*\(/g, "Math.tan(")
      .replace(/\bexp\s*\(/g, "Math.exp(")
      .replace(/\bfloor\s*\(/g, "Math.floor(")
      .replace(/\bceil\s*\(/g, "Math.ceil(")
      .replace(/\bround\s*\(/g, "Math.round(");
    if (/[a-z]/i.test(t.replace(/math\.[a-z0-9]+/g, "").replace(/x/g, ""))) return null;
    try {
      var f = new Function("x", "return (" + t + ");");
      f(1);
      return f;
    } catch (e) { return null; }
  }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));align-items:start">' +
      "<div>" +
      '<label class="ow-field"><span>تابع‌ها (هر خط یک تابع از x)</span>' +
      '<textarea id="grIn" style="min-block-size:96px">x^2 - 3\nsin(x)\n1/x</textarea></label>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr 1fr 1fr;gap:6px;margin-top:8px">' +
      RT.field("grX1", "x از", 'type="number" step="any" value="-8"') +
      RT.field("grX2", "x تا", 'type="number" step="any" value="8"') +
      RT.field("grY1", "y از", 'type="number" step="any" value="-6"') +
      RT.field("grY2", "y تا", 'type="number" step="any" value="6"') +
      "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button type="button" class="ow-btn ow-btn-primary ow-btn-sm" id="grGo">رسم کن</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="grPng">دانلود تصویر</button>' +
      '</div><div id="grTab" style="margin-top:10px"></div></div>' +
      "<div>" +
      '<canvas id="grCv" width="640" height="440" style="inline-size:100%;block-size:auto;border:1px solid #e6e8f0;border-radius:12px;background:#fff"></canvas>' +
      '<p class="ow-note" style="margin-top:8px">نویسندگان مجاز: x، اعداد، + − × ÷ ^ ( ) و توابع sin، cos، tan، sqrt، abs، log، ln، exp، floor، ceil، round، pi، e</p>' +
      "</div></div>";

    function $(i) { return document.getElementById(i); }

    function draw() {
      var lines = ($("grIn").value || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
      var x1 = +$("grX1").value, x2 = +$("grX2").value, y1 = +$("grY1").value, y2 = +$("grY2").value;
      if (!(x2 > x1)) x2 = x1 + 1;
      if (!(y2 > y1)) y2 = y1 + 1;
      var cv = $("grCv"), g = cv.getContext("2d");
      var W = cv.width, H = cv.height;
      function px(x) { return (x - x1) / (x2 - x1) * W; }
      function py(y) { return H - (y - y1) / (y2 - y1) * H; }

      g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
      /* شبکه */
      function step(lo, hi) {
        var span = hi - lo, raw = span / 10, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
        var m = raw / p;
        return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
      }
      var sx = step(x1, x2), sy = step(y1, y2), i;
      g.strokeStyle = "#eef0f7"; g.lineWidth = 1;
      for (i = Math.ceil(x1 / sx) * sx; i <= x2; i += sx) { g.beginPath(); g.moveTo(px(i), 0); g.lineTo(px(i), H); g.stroke(); }
      for (i = Math.ceil(y1 / sy) * sy; i <= y2; i += sy) { g.beginPath(); g.moveTo(0, py(i)); g.lineTo(W, py(i)); g.stroke(); }
      /* محورها */
      g.strokeStyle = "#8b93b8"; g.lineWidth = 1.6;
      if (y1 <= 0 && y2 >= 0) { g.beginPath(); g.moveTo(0, py(0)); g.lineTo(W, py(0)); g.stroke(); }
      if (x1 <= 0 && x2 >= 0) { g.beginPath(); g.moveTo(px(0), 0); g.lineTo(px(0), H); g.stroke(); }
      /* برچسب */
      g.fillStyle = "#5a6488"; g.font = "11px sans-serif";
      g.fillText("x = " + rt(x2, 1), W - 60, py(0) > 14 ? py(0) - 6 : 12);
      g.fillText("y = " + rt(y2, 1), px(0) < W - 60 ? px(0) + 6 : 6, 12);

      var table = [];
      lines.forEach(function (expr, li) {
        var f = safe(expr);
        var col = COLORS[li % COLORS.length];
        if (!f) { table.push([esc(expr), '<span style="color:#dc2626">نویسندهٔ نامعتبر</span>', "—"]); return; }
        g.strokeStyle = col; g.lineWidth = 2.2; g.beginPath();
        var pen = false, hit = 0;
        for (var k = 0; k <= W; k++) {
          var xv = x1 + (x2 - x1) * k / W, yv;
          try { yv = f(xv); } catch (e) { yv = NaN; }
          if (typeof yv !== "number" || !isFinite(yv) || yv > (y2 - y1) * 30 + y2 || yv < y1 - (y2 - y1) * 30) { pen = false; continue; }
          hit++;
          var X = k, Y = py(yv);
          if (!pen) { g.moveTo(X, Y); pen = true; } else g.lineTo(X, Y);
        }
        g.stroke();
        /* صفر تابع در بازه */
        var zeros = [];
        var prevX = x1, prevY = f(x1);
        for (var s = 1; s <= 400; s++) {
          var cx = x1 + (x2 - x1) * s / 400, cy = f(cx);
          if (isFinite(prevY) && isFinite(cy) && prevY !== 0 && (prevY < 0) !== (cy < 0)) {
            zeros.push(rt(cx - (cx - prevX) * cy / (cy - prevY), 3));
          }
          prevX = cx; prevY = cy;
        }
        table.push(["<span style=\"color:" + col + "\">●</span> <span dir=\"ltr\">" + esc(expr) + "</span>",
          f(0) >= y1 && f(0) <= y2 ? rt(f(0), 3) : "بیرون بازه",
          zeros.length ? zeros.slice(0, 4).join(" ، ") : "ندارد"]);
      });

      $("grTab").innerHTML = RT.table(["تابع", "مقدار در x = 0", "صفرهای بازه"], table);
    }
    function rt(x, d) {
      if (!isFinite(x)) return "—";
      var r = Math.round(x * Math.pow(10, d)) / Math.pow(10, d);
      return fa(r).replace(/\./g, "٫").replace(/-/g, "−");
    }

    $("grGo").addEventListener("click", draw);
    $("grPng").addEventListener("click", function () {
      try {
        var a = document.createElement("a");
        a.href = $("grCv").toDataURL("image/png");
        a.download = "nemudar.png"; a.click();
      } catch (e) { RT.toast("دانلود تصویر نشد", true); }
    });
    ["grX1", "grX2", "grY1", "grY2"].forEach(function (i) { $(i).addEventListener("change", draw); });
    draw();
  }

  RT.register({
    id: "graph", name: "رسم نمودار تابع", icon: "📈", cat: "ریاضی",
    desc: "چند تابع را هم‌زمان رسم کن، بازهٔ x و y را عوض کن، مقدار در صفر و صفرهای تابع را ببین و تصویر نمودار را دانلود کن.",
    mount: mount
  });
})();
