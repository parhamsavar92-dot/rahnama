/* ابزار ۱۵ — هندسه و حجم */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc;

  function f(x) {
    if (!isFinite(x)) return "—";
    var r = Math.round(x * 10000) / 10000;
    return fa(r).replace(/\./g, "٫");
  }

  /* هر شکل: ورودی‌ها و توابع محاسبه */
  var SHAPES = {
    square: ["مربع", [["a", "ضلع"]], function (v) { var a = v.a; return [["محیط", f(4 * a), "P = ۴a"], ["مساحت", f(a * a), "S = a²"], ["قطر", f(a * Math.SQRT2), "d = a√۲"]]; }],
    rect: ["مستطیل", [["a", "طول"], ["b", "عرض"]], function (v) { var a = v.a, b = v.b; return [["محیط", f(2 * (a + b)), "P = ۲(a+b)"], ["مساحت", f(a * b), "S = ab"], ["قطر", f(Math.sqrt(a * a + b * b)), "d = √(a²+b²)"]]; }],
    circle: ["دایره", [["r", "شعاع"]], function (v) { var r = v.r; return [["محیط", f(2 * Math.PI * r), "P = ۲πr"], ["مساحت", f(Math.PI * r * r), "S = πr²"], ["قطر", f(2 * r), "d = ۲r"]]; }],
    tri: ["مثلث (سه ضلع)", [["a", "ضلع a"], ["b", "ضلع b"], ["c", "ضلع c"]], function (v) {
      var a = v.a, b = v.b, c = v.c;
      if (a + b <= c || a + c <= b || b + c <= a) return [["—", "این سه ضلع مثلث نمی‌سازند", "نابرابری مثلث"]]; 
      var s = (a + b + c) / 2, S = Math.sqrt(s * (s - a) * (s - b) * (s - c));
      return [["محیط", f(a + b + c), "P = a+b+c"], ["مساحت", f(S), "S = √(s(s−a)(s−b)(s−c))"], ["نیم‌محیط", f(s), "s = P/۲"], ["شعاع محاطی", f(S / s), "r = S/s"]];
    }],
    trap: ["ذوزنقه", [["a", "قاعدهٔ بزرگ"], ["b", "قاعدهٔ کوچک"], ["h", "ارتفاع"]], function (v) { var a = v.a, b = v.b, h = v.h; return [["مساحت", f((a + b) / 2 * h), "S = (a+b)h/۲"], ["خط میانی", f((a + b) / 2), "m = (a+b)/۲"]]; }],
    cube: ["مکعب", [["a", "یال"]], function (v) { var a = v.a; return [["حجم", f(a * a * a), "V = a³"], ["سطح", f(6 * a * a), "A = ۶a²"], ["قطر فضایی", f(a * Math.sqrt(3)), "d = a√۳"]]; }],
    box: ["مکعب مستطیل", [["a", "طول"], ["b", "عرض"], ["c", "ارتفاع"]], function (v) { var a = v.a, b = v.b, c = v.c; return [["حجم", f(a * b * c), "V = abc"], ["سطح", f(2 * (a * b + a * c + b * c)), "A = ۲(ab+ac+bc)"], ["قطر", f(Math.sqrt(a * a + b * b + c * c)), "d = √(a²+b²+c²)"]]; }],
    cyl: ["استوانه", [["r", "شعاع"], ["h", "ارتفاع"]], function (v) { var r = v.r, h = v.h; return [["حجم", f(Math.PI * r * r * h), "V = πr²h"], ["مساحت جانبی", f(2 * Math.PI * r * h), "A = ۲πrh"], ["سطح کل", f(2 * Math.PI * r * (r + h)), "A = ۲πr(r+h)"]]; }],
    sph: ["کره", [["r", "شعاع"]], function (v) { var r = v.r; return [["حجم", f(4 / 3 * Math.PI * r * r * r), "V = ۴πr³/۳"], ["سطح", f(4 * Math.PI * r * r), "A = ۴πr²"], ["محیط دایرهٔ بزرگ", f(2 * Math.PI * r), "P = ۲πr"]]; }],
    cone: ["مخروط", [["r", "شعاع قاعده"], ["h", "ارتفاع"]], function (v) { var r = v.r, h = v.h, l = Math.sqrt(r * r + h * h); return [["حجم", f(Math.PI * r * r * h / 3), "V = πr²h/۳"], ["مولد", f(l), "l = √(r²+h²)"], ["سطح جانبی", f(Math.PI * r * l), "A = πrl"], ["سطح کل", f(Math.PI * r * (r + l)), "A = πr(r+l)"]]; }],
    prism: ["منشور (قاعدهٔ چندضلعی منتظم)", [["n", "تعداد ضلع قاعده"], ["a", "ضلع قاعده"], ["h", "ارتفاع"]], function (v) {
      var n = Math.max(3, Math.round(v.n)), a = v.a, h = v.h;
      var area = n * a * a / (4 * Math.tan(Math.PI / n));
      var per = n * a;
      return [["مساحت قاعده", f(area), "A = na²/(۴tan(π/n))"], ["محیط قاعده", f(per), "P = na"], ["حجم", f(area * h), "V = A·h"], ["سطح جانبی", f(per * h), "A = P·h"], ["سطح کل", f(2 * area + per * h), "A = ۲A+Ph"]];
    }]
  };

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr));align-items:start">' +
      "<div>" +
      '<label class="ow-field"><span>شکل</span><select id="gsSel">' +
      Object.keys(SHAPES).map(function (k) { return '<option value="' + k + '">' + esc(SHAPES[k][0]) + "</option>"; }).join("") +
      "</select></label>" +
      '<div id="gsIn" class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"></div>' +
      '<button type="button" class="ow-btn ow-btn-primary ow-btn-sm" id="gsGo" style="margin-top:10px">محاسبه</button>' +
      '<h4 style="margin:16px 0 6px;font-size:.95rem">قضیهٔ فیثاغورس</h4>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px">' +
      RT.field("pyA", "ضلع a", 'type="number" step="any"') +
      RT.field("pyB", "ضلع b", 'type="number" step="any"') +
      "</div>" +
      '<button type="button" class="ow-btn ow-btn-sm" id="pyGo" style="margin-top:8px">یافتن وتر</button>' +
      '<div id="pyOut"></div>' +
      "</div>" +
      "<div>" +
      '<div id="gsOut" style="display:grid;gap:8px"></div>' +
      '<div id="gsDraw" style="margin-top:10px"></div>' +
      "</div></div>";

    function $(i) { return document.getElementById(i); }
    function keys() { return SHAPES[$("gsSel").value][1]; }

    function inputs() {
      $("gsIn").innerHTML = keys().map(function (k) {
        return RT.field("gs_" + k[0], k[1], 'type="number" step="any" value="' + (k[0] === "n" ? 4 : 3) + '"');
      }).join("");
      run();
    }
    function run() {
      var s = SHAPES[$("gsSel").value], v = {};
      keys().forEach(function (k) { v[k[0]] = +$("gs_" + k[0]).value || 0; });
      var rows = s[2](v);
      $("gsOut").innerHTML = rows.map(function (r) {
        return '<div class="ow-card" style="display:flex;align-items:center;gap:10px"><b style="font-size:1.15rem;min-inline-size:110px">' + esc(r[1]) +
          "</b><span>" + esc(r[0]) + '</span><span class="ow-note" style="margin-inline-start:auto" dir="ltr">' + esc(r[2]) + "</span></div>";
      }).join("");
      sketch(v);
    }
    /* نقشهٔ سادهٔ شکل برای درک بهتر — همهٔ رنگ‌ها با کلاس، بدون رشته‌سازی پرخطر */
    function sketch(v) {
      var kind = $("gsSel").value, W = 320, H = 190, s = "";
      var ST = "<style>" +
        ".gs-f{fill:color-mix(in srgb, var(--brand,#6d5efc) 14%, transparent);stroke:var(--brand,#6d5efc);stroke-width:2.4}" +
        ".gs-f2{fill:color-mix(in srgb, var(--brand,#6d5efc) 24%, transparent);stroke:var(--brand,#6d5efc);stroke-width:2.4}" +
        ".gs-f3{fill:color-mix(in srgb, var(--brand,#6d5efc) 7%, transparent);stroke:var(--brand,#6d5efc);stroke-width:2.4}" +
        ".gs-d{fill:none;stroke:var(--brand,#6d5efc);stroke-width:2;stroke-dasharray:5 5}" +
        "</style>";
      if (kind === "circle" || kind === "sph") s = '<circle class="gs-f" cx="160" cy="95" r="70"></circle>';
      else if (kind === "square") s = '<rect class="gs-f" x="80" y="30" width="130" height="130" rx="4"></rect>';
      else if (kind === "rect" || kind === "box") s = '<rect class="gs-f" x="50" y="45" width="190" height="105" rx="4"></rect>';
      else if (kind === "tri") s = '<polygon class="gs-f" points="160,28 268,160 52,160"></polygon>';
      else if (kind === "trap") s = '<polygon class="gs-f" points="110,40 210,40 260,155 60,155"></polygon>';
      else if (kind === "cyl") s = '<rect class="gs-f" x="85" y="45" width="150" height="105"></rect>' +
        '<ellipse class="gs-f2" cx="160" cy="45" rx="75" ry="20"></ellipse>' +
        '<ellipse class="gs-d" cx="160" cy="150" rx="75" ry="20"></ellipse>';
      else if (kind === "cone") s = '<path class="gs-f" d="M160 30 L250 152 A90 22 0 0 1 70 152 Z"></path>';
      else if (kind === "prism") s = '<polygon class="gs-f2" points="160,30 250,75 160,120 70,75"></polygon>' +
        '<polygon class="gs-f2" points="70,75 160,120 160,168 70,123"></polygon>' +
        '<polygon class="gs-f3" points="250,75 160,120 160,168 250,123"></polygon>';
      if (!s) { $("gsDraw").innerHTML = ""; return; }
      $("gsDraw").innerHTML = '<svg viewBox="0 0 320 190" style="inline-size:100%;block-size:auto;border:1px solid #eef0f7;border-radius:12px" role="img" aria-label="نقشهٔ شکل">' +
        ST + s + "</svg>";
    }

    $("gsSel").addEventListener("change", inputs);
    $("gsGo").addEventListener("click", run);
    $("gsIn").addEventListener("input", run);
    $("pyGo").addEventListener("click", function () {
      var a = +$("pyA").value || 0, b = +$("pyB").value || 0;
      if (a <= 0 || b <= 0) return $("pyOut").innerHTML = '<p class="ow-note">هر دو ضلع را بزرگ‌تر از صفر بگذار.</p>';
      var c = Math.sqrt(a * a + b * b);
      $("pyOut").innerHTML = '<div class="ow-card" style="margin-top:8px"><b>وتر = ' + f(c) + '</b><p class="ow-note">c = √(a²+b²) = √(' +
        f(a * a) + " + " + f(b * b) + ")</p></div>";
    });
    inputs();
  }

  RT.register({
    id: "geo", name: "هندسه و حجم", icon: "📐", cat: "ریاضی",
    desc: "یازده شکل — مربع، مستطیل، دایره، مثلث، ذوزنقه، مکعب، استوانه، کره، مخروط، منشور — با فرمول گام‌به‌گام، نقشهٔ شکل و قضیهٔ فیثاغورس.",
    mount: mount
  });
})();
