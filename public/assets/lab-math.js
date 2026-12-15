/* ============================================================================
   جعبهٔ ابزار ریاضی — رهنما
   همهٔ محاسبات داخل مرورگر انجام می‌شود و هیچ داده‌ای بیرون نمی‌رود.
   هیچ‌جای این فایل از eval / new Function / Function() روی ورودی کاربر استفاده نمی‌شود؛
   پارس‌گر عبارت پایین‌تر یک tokenizer و parser دست‌نویس است.
   ============================================================================ */
(function () {
  "use strict";
  /* ---------------------------------------------------------------- پایه ---- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  var FA = "۰۱۲۳۴۵۶۷۸۹", AR = "٠١٢٣٤٥٦٧٨٩";
  /* ارقام فارسی/عربی را به لاتین برمی‌گرداند (ورودی‌ها با هر دو نوع رقم کار می‌کنند) */
  function norm(s) {
    s = String(s == null ? "" : s);
    var out = "", i, c, k;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      k = FA.indexOf(c);
      if (k < 0) k = AR.indexOf(c);
      out += k < 0 ? c : String(k);
    }
    return out;
  }
  /* ارقام لاتین را برای نمایش به فارسی تبدیل می‌کند */
  function fa(s) {
    return norm(s).replace(/[0-9]/g, function (d) { return FA.charAt(+d); });
  }
  function isNum(x) { return typeof x === "number" && isFinite(x); }
  /* نمایش عدد با ارقام فارسی و گرد کردن معقول */
  function num(x) {
    if (!isNum(x)) return "—";
    var s;
    if (Number.isInteger(x) && Math.abs(x) < 1e15) s = String(x);
    else {
      s = String(Math.round(x * 1e10) / 1e10);
      if (Math.abs(x) >= 1e12 || (x !== 0 && Math.abs(x) < 1e-6)) s = x.toExponential(6);
    }
    s = s.replace(/(\.\d*?)0+(e|$)/, "$1$2").replace(/\.(e|$)/, "$1");
    return fa(s);
  }
  function val(sel) {
    var el = $(sel);
    var n = parseFloat(norm(el && el.value).trim().replace(",", "."));
    return isFinite(n) ? n : NaN;
  }
  function set(sel, html) { var el = $(sel); if (el) el.innerHTML = html; }
  function box(title, meta, body) {
    return "<h4>" + title + "</h4>" +
      (meta ? '<div class="ow-meta">' + meta + "</div>" : "") +
      '<div class="ow-body">' + body + "</div>";
  }
  function gcd(a, b) {
    a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b));
    while (b) { var t = a % b; a = b; b = t; }
    return a;
  }
  function lcm(a, b) { return (!a || !b) ? 0 : Math.abs(a * b) / gcd(a, b); }
  /* ------------------------------------------------- پارس‌گر عبارت ریاضی ---- */
  /* توکن‌ساز: ورودی خام را به توکن تبدیل می‌کند (بدون اجرای کد) */
  function tokenize(src) {
    var s = norm(src)
      .replace(/\*\*/g, "^")
      .replace(/×/g, "*").replace(/÷/g, "/")
      .replace(/[−–—]/g, "-")
      .replace(/[٫]/g, ".").replace(/\u066B/g, ".")
      .replace(/√/g, "sqrt")
      .replace(/π/g, "pi").replace(/Π/g, "pi")
      .replace(/٪/g, "%")
      .replace(/\s+/g, "");
    var toks = [], i = 0, c, j, dot;
    while (i < s.length) {
      c = s.charAt(i);
      if (c >= "0" && c <= "9" || c === ".") {
        j = i; dot = 0;
        while (j < s.length && ((s.charAt(j) >= "0" && s.charAt(j) <= "9") || s.charAt(j) === ".")) {
          if (s.charAt(j) === ".") dot++;
          j++;
        }
        if (dot > 1) throw new Error("عدد اعشاری نامعتبر است");
        toks.push({ t: "num", v: parseFloat(s.slice(i, j)) });
        i = j; continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        j = i;
        while (j < s.length && /[A-Za-z0-9_]/.test(s.charAt(j))) j++;
        toks.push({ t: "name", v: s.slice(i, j).toLowerCase() });
        i = j; continue;
      }
      if ("+-*/^!%(),".indexOf(c) >= 0) { toks.push({ t: c }); i++; continue; }
      throw new Error("نویسهٔ ناشناخته: «" + esc(c) + "»");
    }
    return toks;
  }
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function ang(x, deg) { return deg ? x * D2R : x; }
  function unang(x, deg) { return deg ? x * R2D : x; }
  function factorial(n) {
    if (n < 0 || Math.abs(n - Math.round(n)) > 1e-9) throw new Error("فاکتوریل فقط برای عدد صحیح نامنفی تعریف شده است");
    n = Math.round(n);
    if (n > 170) throw new Error("عدد ورودی برای فاکتوریل بسیار بزرگ است");
    var r = 1, i;
    for (i = 2; i <= n; i++) r *= i;
    return r;
  }
  var FUNCS = {
    sin: function (x, d) { return Math.sin(ang(x, d)); },
    cos: function (x, d) { return Math.cos(ang(x, d)); },
    tan: function (x, d) { var a = ang(x, d); if (Math.abs(Math.cos(a)) < 1e-12) throw new Error("تانژانت در این زاویه تعریف نشده است"); return Math.sin(a) / Math.cos(a); },
    asin: function (x, d) { if (x < -1 || x > 1) throw new Error("ورودی asin باید بین −۱ و ۱ باشد"); return unang(Math.asin(x), d); },
    acos: function (x, d) { if (x < -1 || x > 1) throw new Error("ورودی acos باید بین −۱ و ۱ باشد"); return unang(Math.acos(x), d); },
    atan: function (x, d) { return unang(Math.atan(x), d); },
    sqrt: function (x) { if (x < 0) throw new Error("جذر عدد منفی در اعداد حقیقی تعریف نشده است"); return Math.sqrt(x); },
    cbrt: function (x) { return Math.cbrt(x); },
    ln: function (x) { if (x <= 0) throw new Error("لگاریتم طبیعی فقط برای عدد مثبت تعریف شده است"); return Math.log(x); },
    log: function (x) { if (x <= 0) throw new Error("لگاریتم فقط برای عدد مثبت تعریف شده است"); return Math.log(x) / Math.LN10; },
    abs: function (x) { return Math.abs(x); },
    exp: function (x) { return Math.exp(x); }
  };
  /* parser بازگشتی-نزولی؛ گرامر:
     expr := term (('+'|'-') term)*
     term := unary (('*'|'/') unary)*
     unary := ('+'|'-') unary | power
     power := postfix ('^' unary)?
     postfix := primary ('!' | '%')*
     primary := number | 'pi' | 'e' | func '(' expr ')' | '(' expr ')'            */
  function Parser(toks, deg) { this.t = toks; this.i = 0; this.deg = deg; }
  Parser.prototype.peek = function () { return this.t[this.i]; };
  Parser.prototype.next = function () { return this.t[this.i++]; };
  Parser.prototype.parse = function () { var v = this.expr(); if (this.i < this.t.length) throw new Error("عبارت نامعتبر است"); return v; };
  Parser.prototype.expr = function () {
    var v = this.term(), tk, r;
    for (;;) { tk = this.peek(); if (!tk || (tk.t !== "+" && tk.t !== "-")) break; this.next(); r = this.term(); v = tk.t === "+" ? v + r : v - r; }
    return v;
  };
  Parser.prototype.term = function () {
    var v = this.unary(), tk, r;
    for (;;) { tk = this.peek(); if (!tk || (tk.t !== "*" && tk.t !== "/")) break; this.next(); r = this.unary();
      if (tk.t === "*") v = v * r; else { if (r === 0) throw new Error("تقسیم بر صفر مجاز نیست"); v = v / r; } }
    return v;
  };
  Parser.prototype.unary = function () {
    var tk = this.peek();
    if (tk && tk.t === "-") { this.next(); return -this.unary(); }
    if (tk && tk.t === "+") { this.next(); return this.unary(); }
    return this.power();
  };
  Parser.prototype.power = function () { var base = this.postfix(), tk = this.peek(); if (tk && tk.t === "^") { this.next(); return Math.pow(base, this.unary()); } return base; };
  Parser.prototype.postfix = function () {
    var v = this.primary(), tk;
    for (;;) { tk = this.peek(); if (tk && tk.t === "!") { this.next(); v = factorial(v); } else if (tk && tk.t === "%") { this.next(); v = v / 100; } else break; }
    return v;
  };
  Parser.prototype.primary = function () {
    var tk = this.next(), cl, v, nm, f;
    if (!tk) throw new Error("عبارت ناتمام است");
    if (tk.t === "num") return tk.v;
    if (tk.t === "(") { v = this.expr(); cl = this.next(); if (!cl || cl.t !== ")") throw new Error("پرانتز بسته نشده است"); return v; }
    if (tk.t === "name") {
      nm = tk.v;
      if (nm === "pi") return Math.PI;
      if (nm === "e") return Math.E;
      f = FUNCS[nm];
      if (!f) throw new Error("تابع ناشناخته: «" + esc(nm) + "»");
      cl = this.next();
      if (!cl || cl.t !== "(") throw new Error("بعد از تابع «" + esc(nm) + "» باید پرانتز بیاید");
      v = this.expr(); cl = this.next();
      if (!cl || cl.t !== ")") throw new Error("پرانتز بسته نشده است");
      return f(v, this.deg);
    }
    throw new Error("عبارت نامعتبر است");
  };
  function calcEval(src, deg) {
    var toks = tokenize(src);
    if (!toks.length) throw new Error("عبارت خالی است");
    var v = new Parser(toks, deg).parse();
    if (!isNum(v)) throw new Error("نتیجه عدد معتبری نیست");
    return v;
  }
  /* -------------------------------------------------- ماشین‌حساب علمی ---- */
  var HIST = [], MEM = 0, lastCalc = null;
  function renderHist() {
    var el = $("#calcHist");
    if (!el) return;
    if (!HIST.length) { el.innerHTML = '<div class="ow-empty">هنوز محاسبه‌ای انجام نشده است.</div>'; return; }
    el.innerHTML = HIST.map(function (h, i) {
      return '<div class="ow-item"><div><h4 dir="ltr">' + esc(h.e) + '</h4>' +
        '<div class="ow-meta">= <b dir="ltr">' + num(h.v) + "</b></div></div>" +
        '<div class="ow-item-acts"><button class="ow-btn sm" type="button" data-hist="' + i +
        '" aria-label="استفادهٔ دوباره از این پاسخ">استفاده</button></div></div>';
    }).join("");
  }
  function pushHist(e, v) {
    HIST.unshift({ e: norm(e).trim(), v: v });
    var seen = {};
    HIST = HIST.filter(function (h) { if (seen[h.e]) return false; seen[h.e] = 1; return true; }).slice(0, 12);
    renderHist();
  }
  function calcRun(commit) {
    var out = $("#calcOut"), inp = $("#calcExpr");
    if (!out || !inp) return;
    if (!norm(inp.value).trim()) {
      out.className = "ow-msg info";
      out.textContent = "نتیجه این‌جا نمایش داده می‌شود.";
      lastCalc = null;
      return;
    }
    try {
      var v = calcEval(inp.value, $("#calcAngle").value === "deg");
      lastCalc = v;
      out.className = "ow-msg good";
      out.innerHTML = 'نتیجه: <b dir="ltr">' + num(v) + "</b>";
      if (commit) pushHist(inp.value, v);
    } catch (err) {
      lastCalc = null;
      out.className = "ow-msg bad";
      out.textContent = "خطا: " + err.message;
    }
  }
  /* ----------------------------------------------------- تبدیل یکاها ---- */
  var UNITS = {
    length: { n: "طول", u: [["mm", "میلی‌متر", 0.001], ["cm", "سانتی‌متر", 0.01], ["m", "متر", 1], ["km", "کیلومتر", 1000], ["inch", "اینچ", 0.0254], ["foot", "فوت", 0.3048], ["mile", "مایل", 1609.344]] },
    mass: { n: "جرم", u: [["mg", "میلی‌گرم", 0.001], ["g", "گرم", 1], ["kg", "کیلوگرم", 1000], ["ton", "تُن", 1000000]] },
    area: { n: "مساحت", u: [["cm2", "سانتی‌متر مربع", 0.0001], ["m2", "متر مربع", 1], ["ha", "هکتار", 10000], ["km2", "کیلومتر مربع", 1000000]] },
    volume: { n: "حجم", u: [["ml", "میلی‌لیتر", 0.001], ["L", "لیتر", 1], ["m3", "متر مکعب", 1000], ["cm3", "سانتی‌متر مکعب", 0.001]] },
    time: { n: "زمان", u: [["s", "ثانیه", 1], ["min", "دقیقه", 60], ["hour", "ساعت", 3600], ["day", "شبانه‌روز", 86400]] },
    temp: { n: "دما", special: true, u: [["C", "سلسیوس °C"], ["F", "فارنهایت °F"], ["K", "کلوین K"]] },
    data: { n: "دادهٔ رایانه‌ای", u: [["B", "بایت", 1], ["KB", "کیلوبایت", 1024], ["MB", "مگابایت", 1048576], ["GB", "گیگابایت", 1073741824], ["TB", "ترابایت", 1099511627776]] }
  };
  function uItem(cat, key) {
    var list = UNITS[cat].u, i;
    for (i = 0; i < list.length; i++) if (list[i][0] === key) return list[i];
    return list[0];
  }
  function uName(cat, key) { return uItem(cat, key)[1]; }
  function uFac(cat, key) { return uItem(cat, key)[2]; }
  function toC(k, x) { return k === "C" ? x : (k === "F" ? (x - 32) * 5 / 9 : x - 273.15); }
  function fromC(k, c) { return k === "C" ? c : (k === "F" ? c * 9 / 5 + 32 : c + 273.15); }
  function unitConvert(cat, from, to, x) {
    return UNITS[cat].special ? fromC(to, toC(from, x)) : x * uFac(cat, from) / uFac(cat, to);
  }
  var TEMPBF = {
    "C>F": "F = C × ۹/۵ + ۳۲", "C>K": "K = C + ۲۷۳٫۱۵",
    "F>C": "C = (F − ۳۲) × ۵/۹", "F>K": "K = (F − ۳۲) × ۵/۹ + ۲۷۳٫۱۵",
    "K>C": "C = K − ۲۷۳٫۱۵", "K>F": "F = (K − ۲۷۳٫۱۵) × ۹/۵ + ۳۲"
  };
  function unitFill() {
    var cat = $("#unitCat").value, u = UNITS[cat].u;
    var opts = u.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + "</option>"; }).join("");
    $("#unitFrom").innerHTML = opts;
    $("#unitTo").innerHTML = opts;
    if (u.length > 1) $("#unitTo").selectedIndex = 1;
    $("#unitA").value = "1";
    unitRun("a");
  }
  function unitWork(cat, f, t, av, bv) {
    var L = [], old = f + ">" + t;
    L.push("دسته: " + UNITS[cat].n);
    L.push("ورودی: " + num(av) + " " + uName(cat, f));
    L.push("خروجی: " + num(bv) + " " + uName(cat, t));
    L.push("");
    if (UNITS[cat].special) {
      L.push("فرمول: " + (TEMPBF[old] || "—"));
      L.push("جای‌گذاری: " + num(av) + " ⟶ " + num(bv));
      L.push("دقت کن: دما جابه‌جایی (offset) دارد، پس فقط ضرب نسبت کافی نیست.");
    } else {
      var k = unitConvert(cat, f, t, 1);
      L.push("رابطهٔ یکاها: ۱ " + uName(cat, f) + " = " + num(k) + " " + uName(cat, t));
      L.push("محاسبه: " + num(av) + " × " + num(k) + " = " + num(bv) + " " + uName(cat, t));
    }
    set("#unitWork", box("تبدیل " + UNITS[cat].n, uName(cat, f) + " ⟶ " + uName(cat, t), L.join("\n")));
  }
  function unitRun(dir) {
    var cat = $("#unitCat").value, f = $("#unitFrom").value, t = $("#unitTo").value;
    var srcEl = dir === "a" ? $("#unitA") : $("#unitB"), dstEl = dir === "a" ? $("#unitB") : $("#unitA");
    var raw = norm(srcEl.value).trim().replace(",", ".");
    if (!raw) { dstEl.value = ""; set("#unitWork", ""); return; }
    var x = parseFloat(raw);
    if (!isFinite(x)) { set("#unitWork", box("تبدیل " + UNITS[cat].n, "", "مقدار وارد‌شده عدد نیست.")); return; }
    var av, bv;
    if (dir === "a") { av = x; bv = unitConvert(cat, f, t, x); }
    else { bv = x; av = unitConvert(cat, t, f, x); }
    dstEl.value = String(Math.round((dir === "a" ? bv : av) * 1e6) / 1e6);
    unitWork(cat, f, t, av, bv);
  }
  function unitAll() {
    var cat = $("#unitCat").value, f = $("#unitFrom").value, x = val("#unitA");
    if (!isFinite(x)) { set("#unitWork", box("تبدیل " + UNITS[cat].n, "", "اول یک مقدار عددی وارد کن.")); return; }
    var L = ["مقدار: " + num(x) + " " + uName(cat, f), ""];
    UNITS[cat].u.forEach(function (u) {
      L.push("• " + u[1] + ": " + num(unitConvert(cat, f, u[0], x)));
    });
    set("#unitWork", box("تبدیل به همهٔ یکاهای " + UNITS[cat].n, "مبنا: " + uName(cat, f), L.join("\n")));
  }
  /* -------------------------------------------------------- حل معادله ---- */
  function toFrac(x) {
    if (!isNum(x)) return null;
    if (Number.isInteger(x)) return { n: x, d: 1 };
    var s = String(x), e = 0, i = s.indexOf("e"), dp, d, n;
    if (i >= 0) { e = parseInt(s.slice(i + 1), 10); s = s.slice(0, i); }
    dp = (s.split(".")[1] || "").length;
    d = Math.pow(10, dp); n = Math.round(x * d);
    if (e > 0) n *= Math.pow(10, e); else if (e < 0) d *= Math.pow(10, -e);
    return { n: n, d: d };
  }
  function intScale(xs) {
    var k = 1, fr = [], i, f;
    for (i = 0; i < xs.length; i++) { f = toFrac(xs[i]); if (!f) return null; fr.push(f); k = k / gcd(k, f.d) * f.d; }
    for (i = 0; i < fr.length; i++) fr[i].n *= k / fr[i].d;
    return { k: k, v: fr.map(function (o) { return o.n; }) };
  }
  function fracStr(n, d) {
    if (!d) return "—";
    if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1;
    n /= g; d /= g;
    return d === 1 ? String(n) : n + "/" + d;
  }
  function radSimp(D) {
    var k = 1, m = Math.round(D), i;
    for (i = 2; i * i <= m; i++) { while (m % (i * i) === 0) { m /= i * i; k *= i; } }
    return { k: k, m: m };
  }
  function sgn(n, first) {
    var a = Math.abs(n);
    if (first) return (n < 0 ? "−" : "") + a;
    return n < 0 ? " − " + a : " + " + a;
  }
  function eqHTML(html) { set("#eqOut", html || ""); }
  function solveLin() {
    var a = val("#eqLa"), b = val("#eqLb"), c = val("#eqLc"), L = [];
    if (!isNum(a) || !isNum(b) || !isNum(c)) return eqHTML(box("درجهٔ یک", "ax + b = c", "هر سه ضریب را کامل وارد کن."));
    L.push("معادله: " + num(a) + "x" + sgn(b) + " = " + num(c));
    if (a === 0) {
      L.push(b === c ? "۰ = ۰ ؛ این معادله بی‌شمار جواب دارد (هر عددی جواب است)."
        : "۰ = " + num(c - b) + " ؛ تساوی برقرار نیست، پس معادله جواب ندارد.");
      return eqHTML(box("درجهٔ یک — حالت خاص", "", L.join("\n")));
    }
    L.push("گام ۱ — عدد ثابت را به طرف دیگر می‌بریم: " + num(a) + "x = " + num(c) + sgn(-b));
    L.push("گام ۲ — هر دو طرف را بر " + num(a) + " تقسیم می‌کنیم: x = " + num(c - b) + " ÷ " + num(a));
    L.push("");
    L.push("پاسخ: x = " + num((c - b) / a));
    return eqHTML(box("درجهٔ یک — گام‌به‌گام", "ax + b = c", L.join("\n")));
  }
  function solveQuad() {
    var a = val("#eqQa"), b = val("#eqQb"), c = val("#eqQc"), L = [];
    if (!isNum(a) || !isNum(b) || !isNum(c)) return eqHTML(box("درجهٔ دو", "ax² + bx + c = ۰", "هر سه ضریب را کامل وارد کن."));
    if (a === 0) return solveLin();
    var sc = intScale([a, b, c]), A = a, B = b, C = c, note = "";
    if (sc) {
      A = sc.v[0]; B = sc.v[1]; C = sc.v[2];
      if (sc.k !== 1) note = "برای حل دقیق، ضرایب در " + num(sc.k) + " ضرب شدند (ریشه‌ها تغییر نمی‌کنند).";
    }
    var D = B * B - 4 * A * C;
    L.push("معادله: " + num(a) + "x²" + sgn(b) + "x" + sgn(c) + " = ۰");
    L.push("Δ = b² − ۴ac = " + num(B) + "² − ۴×" + num(A) + "×" + num(C) + " = " + num(B * B) + " − " + num(4 * A * C) + " = " + num(D));
    L.push("√Δ = " + num(Math.sqrt(Math.abs(D))) + (D < 0 ? " (Δ منفی)" : ""));
    L.push("");
    if (D > 0) {
      var rs = radSimp(D), g, bb, kk, aa, line;
      L.push("تفسیر: Δ > ۰ ⟵ دو ریشهٔ حقیقی متمایز.");
      if (rs.m === 1) {
        L.push("x₁ = (−b + √Δ) ÷ ۲a = (" + num(-B) + " + " + num(rs.k) + ") ÷ " + num(2 * A) + " = " + fa(fracStr(-B + rs.k, 2 * A)));
        L.push("x₂ = (−b − √Δ) ÷ ۲a = (" + num(-B) + " − " + num(rs.k) + ") ÷ " + num(2 * A) + " = " + fa(fracStr(-B - rs.k, 2 * A)));
      } else {
        L.push("Δ مربع کامل نیست، پس ریشه‌ها را با رادیکال می‌نویسیم: √Δ = " + num(rs.k) + "√" + num(rs.m));
        g = gcd(gcd(Math.abs(B), rs.k), Math.abs(2 * A)) || 1;
        bb = B / g; kk = rs.k / g; aa = 2 * A / g;
        line = function (s) {
          var head = "(" + num(bb) + (s > 0 ? " + " : " − ") + num(kk) + "√" + num(rs.m) + ")";
          return aa === 1 ? head : head + " ÷ " + num(aa);
        };
        L.push("x₁ = (−b + √Δ) ÷ ۲a = " + line(1));
        L.push("x₂ = (−b − √Δ) ÷ ۲a = " + line(-1));
      }
      L.push("تقریبی: x₁ ≈ " + num((-B + rs.k * Math.sqrt(rs.m)) / (2 * A)) + " ، x₂ ≈ " + num((-B - rs.k * Math.sqrt(rs.m)) / (2 * A)));
    } else if (D === 0) {
      L.push("تفسیر: Δ = ۰ ⟵ یک ریشهٔ تکراری (دوبرابر).");
      L.push("x = −b ÷ ۲a = " + num(-B) + " ÷ " + num(2 * A) + " = " + fa(fracStr(-B, 2 * A)) + " ≈ " + num(-B / (2 * A)));
    } else {
      L.push("تفسیر: Δ < ۰ ⟵ در اعداد حقیقی جواب ندارد.");
    }
    L.push("");
    L.push("روابط ویت: x₁ + x₂ = −b/a = " + fa(fracStr(-B, A)) + " ≈ " + num(-B / A));
    L.push("             x₁ × x₂ = c/a = " + fa(fracStr(C, A)) + " ≈ " + num(C / A));
    if (note) { L.push(""); L.push("یادداشت: " + note); }
    return eqHTML(box("درجهٔ دو — گام‌به‌گام", "ax² + bx + c = ۰  (Δ = b² − ۴ac)", L.join("\n")));
  }
  function solveSys() {
    var a1 = val("#eqA1"), b1 = val("#eqB1"), c1 = val("#eqC1"),
      a2 = val("#eqA2"), b2 = val("#eqB2"), c2 = val("#eqC2"), L = [];
    if (!isNum(a1) || !isNum(b1) || !isNum(c1) || !isNum(a2) || !isNum(b2) || !isNum(c2)) {
      return eqHTML(box("دستگاه دو معادله دو مجهول", "", "هر شش ضریب را کامل وارد کن."));
    }
    var det = a1 * b2 - a2 * b1, Dx = c1 * b2 - c2 * b1, Dy = a1 * c2 - a2 * c1;
    L.push("دستگاه:");
    L.push("  " + num(a1) + "x" + sgn(b1) + "y = " + num(c1));
    L.push("  " + num(a2) + "x" + sgn(b2) + "y = " + num(c2));
    L.push("");
    L.push("دترمینان: D = a₁b₂ − a₂b₁ = " + num(a1) + "×" + num(b2) + " − " + num(a2) + "×" + num(b1) + " = " + num(det));
    if (det === 0) {
      L.push(Dx === 0 && Dy === 0
        ? "چون D = Dx = Dy = ۰ است، دستگاه بی‌شمار جواب دارد (دو معادله هم‌ارزند)."
        : "چون D = ۰ ولی Dx یا Dy ناصفر است، دستگاه جواب ندارد (دو خط موازی‌اند).");
      return eqHTML(box("دستگاه — حالت خاص", "روش دترمینان (کرامر)", L.join("\n")));
    }
    L.push("Dx = c₁b₂ − c₂b₁ = " + num(Dx) + "      Dy = a₁c₂ − a₂c₁ = " + num(Dy));
    L.push("x = Dx ÷ D = " + num(Dx) + " ÷ " + num(det) + " = " + num(Dx / det));
    L.push("y = Dy ÷ D = " + num(Dy) + " ÷ " + num(det) + " = " + num(Dy / det));
    L.push("");
    L.push("پاسخ: x = " + num(Dx / det) + " ، y = " + num(Dy / det));
    return eqHTML(box("دستگاه دو معادله دو مجهول", "روش دترمینان (کرامر)", L.join("\n")));
  }
  function eqSolve() {
    var k = $("#eqKind").value;
    $("#eqLin").hidden = k !== "linear";
    $("#eqQuad").hidden = k !== "quad";
    $("#eqSys").hidden = k !== "system";
    if (k === "linear") solveLin();
    else if (k === "quad") solveQuad();
    else solveSys();
  }
  /* --------------------------------------------------- نظریهٔ اعداد ---- */
  function factorize(n) {
    n = Math.abs(Math.round(n));
    var steps = [], exps = [], d = 2, rem = n, cnt, q;
    if (rem < 2) return { exps: exps, steps: steps };
    while (d * d <= rem) {
      cnt = 0;
      while (rem % d === 0) {
        q = rem / d;
        steps.push(num(rem) + " ÷ " + num(d) + " = " + num(q));
        rem = q; cnt++;
      }
      if (cnt) exps.push([d, cnt]);
      d++;
    }
    if (rem > 1) {
      exps.push([rem, 1]);
      steps.push("باقی‌ماندهٔ " + num(rem) + " دیگر بخش‌پذیر نیست؛ خودش عدد اول است.");
    }
    return { exps: exps, steps: steps };
  }
  function expsText(exps) {
    if (!exps.length) return "—";
    return exps.map(function (e) { return num(e[0]) + (e[1] > 1 ? "^" + num(e[1]) : ""); }).join(" × ");
  }
  function isPrime(n) {
    n = Math.round(n);
    if (n < 2) return false;
    if (n % 2 === 0) return n === 2;
    for (var i = 3; i * i <= n; i += 2) if (n % i === 0) return false;
    return true;
  }
  function ntRun(primeOnly) {
    var a = val("#ntA"), b = val("#ntB"), L = [], msg = $("#ntMsg");
    if (!isNum(a)) { msg.className = "ow-msg bad"; msg.textContent = "عدد اول را وارد کن."; set("#ntOut", ""); return; }
    a = Math.round(a);
    msg.className = "ow-msg info";
    msg.innerHTML = a < 0 ? "برای تجزیه، قدر مطلق عدد در نظر گرفته می‌شود." : "عدد: <b>" + num(a) + "</b>";
    L.push("عدد: " + num(a));
    L.push("");
    L.push("تجزیهٔ اول:");
    if (a < 2) L.push("  عددهای کوچک‌تر از ۲ تجزیهٔ اول ندارند.");
    else {
      L.push("  " + expsText(factorize(a).exps));
      L.push("  گام‌های تقسیم:");
      factorize(a).steps.forEach(function (s) { L.push("   " + s); });
    }
    if (a >= 1) {
      var f = factorize(a).exps, cnt = 1, sum = 1;
      f.forEach(function (e) { cnt *= (e[1] + 1); sum *= (Math.pow(e[0], e[1] + 1) - 1) / (e[0] - 1); });
      L.push("");
      L.push("تعداد مقسوم‌علیه‌ها = " + f.map(function (e) { return "(" + num(e[1]) + "+۱)"; }).join("×") + " = " + num(cnt));
      L.push("مجموع مقسوم‌علیه‌ها = " + num(sum));
    }
    L.push("");
    L.push("آزمون اول‌بودن: " + num(a) + (isPrime(a) ? " عددی اول است. ✔" : " عددی اول نیست."));
    if (primeOnly) {
      return eqNT(box("آزمون اول‌بودن", "تقسیم بر عددهای اول تا ریشهٔ دوم", L.join("\n")));
    }
    if (isNum(b)) {
      b = Math.round(b);
      var fb = factorize(b).exps, all = {}, gcdV = 1, lcmV = 1, i, p;
      factorize(a).exps.concat(fb).forEach(function (e) { all[e[0]] = 1; });
      Object.keys(all).forEach(function (kk) {
        p = +kk;
        var ea = 0, eb = 0, t;
        for (t = 0; t < factorize(a).exps.length; t++) if (factorize(a).exps[t][0] === p) ea = factorize(a).exps[t][1];
        for (t = 0; t < fb.length; t++) if (fb[t][0] === p) eb = fb[t][1];
        gcdV *= Math.pow(p, Math.min(ea, eb));
        lcmV *= Math.pow(p, Math.max(ea, eb));
      });
      L.push("");
      L.push("عدد دوم: " + num(b) + " = " + expsText(fb));
      L.push("روش تجزیهٔ اول:");
      L.push("  ب.م.م = حاصل‌ضرب عامل‌های مشترک با کم‌ترین توان = " + num(gcdV));
      L.push("  ک.م.م = حاصل‌ضرب همهٔ عامل‌ها با بیش‌ترین توان = " + num(lcmV));
      L.push("  بررسی: ب.م.م × ک.م.م = " + num(gcdV) + " × " + num(lcmV) + " = " + num(gcdV * lcmV) + " و a × b = " + num(a * b));
    }
    return eqNT(box("نظریهٔ اعداد — تحلیل کامل", "تجزیه، تعداد و مجموع مقسوم‌علیه‌ها، ب.م.م و ک.م.م", L.join("\n")));
  }
  function eqNT(html) { set("#ntOut", html || ""); }
  /* --------------------------------------------------------------------------- */
  /* ادامهٔ کد: هندسه، درصد، تبدیل مبنا، زبانه‌ها و راه‌اندازی (بخش دوم فایل)      */
  /* -------------------------------------------------- هندسه و اندازه ---- */
  function o(name, formula, sub, value) { return { name: name, formula: formula, sub: sub, value: value }; }
  var GEO = {
    square: { n: "مربع", hint: "a ضلع مربع است.", f: [["a", "ضلع (a)"]], run: function (v) { return [o("محیط", "محیط = ۴ × a", "۴ × " + num(v.a), 4 * v.a), o("مساحت", "مساحت = a²", num(v.a) + " × " + num(v.a), v.a * v.a), o("قطر", "قطر = a√۲", num(v.a) + " × √۲", v.a * Math.SQRT2)]; } },
    rect: { n: "مستطیل", hint: "a طول و b عرض است.", f: [["a", "طول (a)"], ["b", "عرض (b)"]], run: function (v) { return [o("محیط", "محیط = ۲ × (a + b)", "۲ × (" + num(v.a) + " + " + num(v.b) + ")", 2 * (v.a + v.b)), o("مساحت", "مساحت = a × b", num(v.a) + " × " + num(v.b), v.a * v.b), o("قطر", "قطر = √(a² + b²)", "√(" + num(v.a * v.a) + " + " + num(v.b * v.b) + ")", Math.sqrt(v.a * v.a + v.b * v.b))]; } },
    triangle: { n: "مثلث", hint: "مساحت از قاعده و ارتفاع؛ برای محیط، دو ضلع دیگر را هم وارد کن.", f: [["a", "قاعده (a)"], ["h", "ارتفاع (h)"], ["b", "ضلع دوم (اختیاری)", 1], ["c", "ضلع سوم (اختیاری)", 1]], run: function (v) { var L = [o("مساحت", "مساحت = (قاعده × ارتفاع) ÷ ۲", "(" + num(v.a) + " × " + num(v.h) + ") ÷ ۲", v.a * v.h / 2)]; if (isNum(v.b) && isNum(v.c)) L.push(o("محیط", "محیط = a + b + c", num(v.a) + " + " + num(v.b) + " + " + num(v.c), v.a + v.b + v.c)); return L; } },
    trapezoid: { n: "ذوزنقه", hint: "a و b دو قاعدهٔ موازی، h ارتفاع.", f: [["a", "قاعدهٔ بزرگ (a)"], ["b", "قاعدهٔ کوچک (b)"], ["h", "ارتفاع (h)"], ["c", "ساق ۱ (اختیاری)", 1], ["d", "ساق ۲ (اختیاری)", 1]], run: function (v) { var L = [o("مساحت", "مساحت = ((a + b) ÷ ۲) × h", "((" + num(v.a) + " + " + num(v.b) + ") ÷ ۲) × " + num(v.h), (v.a + v.b) / 2 * v.h)]; if (isNum(v.c) && isNum(v.d)) L.push(o("محیط", "محیط = a + b + c + d", num(v.a) + " + " + num(v.b) + " + " + num(v.c) + " + " + num(v.d), v.a + v.b + v.c + v.d)); return L; } },
    rhombus: { n: "لوزی", hint: "d₁ و d₂ دو قطر لوزی‌اند.", f: [["d1", "قطر ۱ (d₁)"], ["d2", "قطر ۲ (d₂)"]], run: function (v) { var side = Math.sqrt(Math.pow(v.d1 / 2, 2) + Math.pow(v.d2 / 2, 2)); return [o("مساحت", "مساحت = (d₁ × d₂) ÷ ۲", "(" + num(v.d1) + " × " + num(v.d2) + ") ÷ ۲", v.d1 * v.d2 / 2), o("ضلع", "ضلع = √((d₁/۲)² + (d₂/۲)²)", "√(" + num(v.d1 / 2) + "² + " + num(v.d2 / 2) + "²)", side), o("محیط", "محیط = ۴ × ضلع", "۴ × " + num(side), 4 * side)]; } },
    circle: { n: "دایره", hint: "r شعاع دایره است (π ≈ ۳٫۱۴۱۵۹).", f: [["r", "شعاع (r)"]], run: function (v) { return [o("محیط", "محیط = ۲ × π × r", "۲ × " + num(Math.PI) + " × " + num(v.r), 2 * Math.PI * v.r), o("مساحت", "مساحت = π × r²", num(Math.PI) + " × " + num(v.r * v.r), Math.PI * v.r * v.r), o("قطر", "قطر = ۲ × r", "۲ × " + num(v.r), 2 * v.r)]; } },
    cube: { n: "مکعب", hint: "a یال مکعب است.", f: [["a", "یال (a)"]], run: function (v) { return [o("حجم", "حجم = a³", num(v.a) + " × " + num(v.a) + " × " + num(v.a), v.a * v.a * v.a), o("مساحت کل", "مساحت کل = ۶ × a²", "۶ × " + num(v.a * v.a), 6 * v.a * v.a), o("قطر فضایی", "قطر = a√۳", num(v.a) + " × √۳", v.a * Math.sqrt(3))]; } },
    cuboid: { n: "مکعب مستطیل", hint: "a، b و c سه ضلع مکعب مستطیل‌اند.", f: [["a", "طول (a)"], ["b", "عرض (b)"], ["c", "ارتفاع (c)"]], run: function (v) { return [o("حجم", "حجم = a × b × c", num(v.a) + " × " + num(v.b) + " × " + num(v.c), v.a * v.b * v.c), o("مساحت کل", "مساحت کل = ۲ × (ab + bc + ca)", "۲ × (" + num(v.a * v.b) + " + " + num(v.b * v.c) + " + " + num(v.c * v.a) + ")", 2 * (v.a * v.b + v.b * v.c + v.c * v.a)), o("قطر فضایی", "قطر = √(a² + b² + c²)", "√(" + num(v.a * v.a + v.b * v.b + v.c * v.c) + ")", Math.sqrt(v.a * v.a + v.b * v.b + v.c * v.c))]; } },
    cylinder: { n: "استوانه", hint: "r شعاع قاعده و h ارتفاع استوانه است.", f: [["r", "شعاع (r)"], ["h", "ارتفاع (h)"]], run: function (v) { return [o("حجم", "حجم = π × r² × h", num(Math.PI) + " × " + num(v.r * v.r) + " × " + num(v.h), Math.PI * v.r * v.r * v.h), o("مساحت جانبی", "جانبی = ۲ × π × r × h", "۲ × " + num(Math.PI) + " × " + num(v.r) + " × " + num(v.h), 2 * Math.PI * v.r * v.h), o("مساحت کل", "کل = ۲ × π × r × (r + h)", "۲ × " + num(Math.PI) + " × " + num(v.r) + " × " + num(v.r + v.h), 2 * Math.PI * v.r * (v.r + v.h))]; } },
    sphere: { n: "کره", hint: "r شعاع کره است.", f: [["r", "شعاع (r)"]], run: function (v) { return [o("حجم", "حجم = (۴ ÷ ۳) × π × r³", "(۴ ÷ ۳) × " + num(Math.PI) + " × " + num(v.r * v.r * v.r), 4 / 3 * Math.PI * Math.pow(v.r, 3)), o("مساحت سطح", "سطح = ۴ × π × r²", "۴ × " + num(Math.PI) + " × " + num(v.r * v.r), 4 * Math.PI * v.r * v.r)]; } },
    cone: { n: "مخروط", hint: "l (خط مولد) از رابطهٔ l = √(r² + h²) به دست می‌آید.", f: [["r", "شعاع (r)"], ["h", "ارتفاع (h)"]], run: function (v) { var l = Math.sqrt(v.r * v.r + v.h * v.h); return [o("خط مولد", "l = √(r² + h²)", "√(" + num(v.r * v.r) + " + " + num(v.h * v.h) + ")", l), o("حجم", "حجم = (۱ ÷ ۳) × π × r² × h", "(۱ ÷ ۳) × " + num(Math.PI) + " × " + num(v.r * v.r) + " × " + num(v.h), Math.PI * v.r * v.r * v.h / 3), o("مساحت جانبی", "جانبی = π × r × l", num(Math.PI) + " × " + num(v.r) + " × " + num(l), Math.PI * v.r * l), o("مساحت کل", "کل = π × r × (r + l)", num(Math.PI) + " × " + num(v.r) + " × (" + num(v.r) + " + " + num(l) + ")", Math.PI * v.r * (v.r + l))]; } },
    pyth: { n: "فیثاغورس", hint: "a و b دو ضلع قائمه‌اند و وتر به دست می‌آید.", f: [["a", "ضلع قائمه ۱ (a)"], ["b", "ضلع قائمه ۲ (b)"]], run: function (v) { return [o("وتر", "وتر = √(a² + b²)", "√(" + num(v.a * v.a) + " + " + num(v.b * v.b) + ")", Math.sqrt(v.a * v.a + v.b * v.b)), o("ضلع دیگر", "ضلع = √(وتر² − ضلع معلوم²)", "با معلوم‌بودن وتر و یک ضلع قائمه، ضلع دیگر به دست می‌آید", NaN)]; } },
    poly: { n: "چندضلعی منتظم", hint: "n تعداد ضلع‌های چندضلعی منتظم است (n ≥ ۳).", f: [["n", "تعداد ضلع (n)"]], run: function (v) { var n = Math.round(v.n); if (n < 3) return [o("توجه", "برای چندضلعی منتظم باید n ≥ ۳ باشد", "مقدار وارد‌شده: " + num(n), NaN)]; return [o("مجموع زوایای داخلی", "مجموع = (n − ۲) × ۱۸۰", "(" + num(n) + " − ۲) × ۱۸۰", (n - 2) * 180), o("هر زاویهٔ داخلی", "زاویهٔ داخلی = (n − ۲) × ۱۸۰ ÷ n", "((" + num(n) + " − ۲) × ۱۸۰) ÷ " + num(n), (n - 2) * 180 / n), o("هر زاویهٔ خارجی", "زاویهٔ خارجی = ۳۶۰ ÷ n", "۳۶۰ ÷ " + num(n), 360 / n)]; } }
  };
  function geoBuild() {
    var cfg = GEO[$("#geoShape").value];
    $("#geoFields").innerHTML = cfg.f.map(function (fd) {
      return '<label class="ow-f"><span>' + fd[1] + '</span>' +
        '<input type="text" id="geo_' + fd[0] + '" data-num dir="ltr" inputmode="decimal" autocomplete="off" aria-label="' + fd[1] + '"></label>';
    }).join("");
    $("#geoHint").textContent = cfg.hint || "";
    geoRun();
  }
  function geoRun() {
    var cfg = GEO[$("#geoShape").value], v = {}, ok = true, i, k, x;
    for (i = 0; i < cfg.f.length; i++) {
      k = cfg.f[i][0]; x = val("#geo_" + k);
      if (!isNum(x)) { if (cfg.f[i][2]) continue; ok = false; }
      v[k] = x;
    }
    if (!ok) { set("#geoOut", box(cfg.n, "", "همهٔ اندازه‌های لازم را وارد کن.")); return; }
    var rows = cfg.run(v), L = [];
    rows.forEach(function (r) {
      L.push(r.name + ":");
      L.push("  فرمول: " + r.formula);
      L.push("  " + (isNum(r.value) ? "جای‌گذاری: " + r.sub + " = " + num(r.value) : r.sub));
      L.push("");
    });
    set("#geoOut", box(cfg.n + " — محاسبهٔ گام‌به‌گام", cfg.hint || "", L.join("\n")));
  }
  /* --------------------------------------------------- درصد و تناسب ---- */
  function pin(name) {
    var el = document.querySelector('[data-p="' + name + '"]');
    var x = parseFloat(norm(el && el.value).trim().replace(",", "."));
    return isFinite(x) ? x : NaN;
  }
  function pout(name, cls, html) {
    var el = document.querySelector('[data-out="' + name + '"]');
    if (el) { el.className = "ow-msg " + cls; el.innerHTML = html; }
  }
  var PCTF = {
    pof: function () {
      var p = pin("pofp"), n = pin("pofn");
      if (!isFinite(p) || !isFinite(n)) return null;
      return { c: "good", h: "درصد از عدد = " + num(n) + " × " + num(p) + " ÷ ۱۰۰ = <b>" + num(n * p / 100) + "</b>" };
    },
    chg: function () {
      var o0 = pin("chgo"), n0 = pin("chgn");
      if (!isFinite(o0) || !isFinite(n0)) return null;
      if (o0 === 0) return { c: "bad", h: "مقدار قدیم نمی‌تواند صفر باشد." };
      var d = (n0 - o0) / o0 * 100;
      return { c: "good", h: "تغییر = (" + num(n0) + " − " + num(o0) + ") ÷ " + num(o0) + " × ۱۰۰ = <b>" + num(d) + "٪</b> — " + (d >= 0 ? "افزایش" : "کاهش") };
    },
    disc: function () {
      var v = pin("discv"), p = pin("discp");
      if (!isFinite(v) || !isFinite(p)) return null;
      var off = v * p / 100;
      return { c: "good", h: "تخفیف = " + num(v) + " × " + num(p) + " ÷ ۱۰۰ = <b>" + num(off) + "</b> — قیمت پرداختی: <b>" + num(v - off) + "</b>" };
    },
    pl: function () {
      var c0 = pin("plc"), s0 = pin("pls");
      if (!isFinite(c0) || !isFinite(s0)) return null;
      var d = s0 - c0, pc = c0 ? d / c0 * 100 : NaN;
      return { c: d >= 0 ? "good" : "info", h: (d >= 0 ? "سود" : "زیان") + " = " + num(s0) + " − " + num(c0) + " = <b>" + num(Math.abs(d)) + "</b> — درصد " + (d >= 0 ? "سود" : "زیان") + ": <b>" + num(Math.abs(pc)) + "٪</b>" };
    },
    int: function () {
      var p = pin("intp"), r = pin("intr"), t = pin("intt");
      if (!isFinite(p) || !isFinite(r) || !isFinite(t)) return null;
      var I = p * r * t / 100;
      return { c: "good", h: "سود ساده = P × r × t ÷ ۱۰۰ = " + num(p) + " × " + num(r) + " × " + num(t) + " ÷ ۱۰۰ = <b>" + num(I) + "</b> — مبلغ نهایی: <b>" + num(p + I) + "</b>" };
    },
    rat: function () {
      var a = pin("rata"), b = pin("ratb");
      if (!isFinite(a) || !isFinite(b)) return null;
      if (a === 0 && b === 0) return { c: "bad", h: "نسبت ۰ : ۰ تعریف نشده است." };
      var g = gcd(a, b) || 1;
      return { c: "good", h: "نسبت " + num(a) + " : " + num(b) + " ÷ " + num(g) + " = <b>" + num(a / g) + " : " + num(b / g) + "</b>" + (b ? " (مقدار نسبت: " + num(a / b) + ")" : "") };
    },
    pro: function () {
      var a = pin("proa"), b = pin("prob"), c = pin("proc");
      if (!isFinite(a) || !isFinite(b) || !isFinite(c)) return null;
      if (a === 0) return { c: "bad", h: "a نمی‌تواند صفر باشد." };
      var d = b * c / a;
      return { c: "good", h: "a/b = c/d ⟶ " + num(a) + "/" + num(b) + " = " + num(c) + "/d ⟶ d = (" + num(b) + " × " + num(c) + ") ÷ " + num(a) + " = <b>" + num(d) + "</b>" };
    },
    st: function () {
      var el = document.querySelector('[data-p="stl"]');
      var parts = norm(el && el.value).split(/[\s,،;]+/).filter(function (s) { return s !== ""; });
      var arr = parts.map(function (s) { return parseFloat(s); }).filter(function (x) { return isFinite(x); });
      if (!arr.length) return null;
      var sum = arr.reduce(function (a, b) { return a + b; }, 0), avg = sum / arr.length;
      var s = arr.slice().sort(function (a, b) { return a - b; }), mid = Math.floor(s.length / 2);
      var med = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
      return { c: "good", h: "میانگین = " + num(sum) + " ÷ " + num(arr.length) + " = <b>" + num(avg) + "</b><br>مرتب‌شده: " + fa(s.join("، ")) + "<br>میانه = <b>" + num(med) + "</b>" };
    }
  };
  function pctGroup(name) {
    var best = "";
    Object.keys(PCTF).forEach(function (k) { if (name.indexOf(k) === 0 && k.length > best.length) best = k; });
    return best;
  }
  function pctRun(group) {
    var f = PCTF[group];
    if (!f) return;
    var r = f();
    if (!r) { pout(group, "info", "عددهای لازم را وارد کن."); return; }
    pout(group, r.c, r.h);
  }
  function pctInit() {
    Object.keys(PCTF).forEach(function (k) { pout(k, "info", "عددهای لازم را وارد کن."); });
  }
  /* ------------------------------------------------------ تبدیل مبنا ---- */
  var BASES = [[2, "دودویی"], [8, "هشت‌دهی"], [10, "دهدهی"], [16, "شانزده‌دهی"]];
  var DIGS = "0123456789ABCDEF";
  function parseInBase(raw, b) {
    var s = norm(raw).trim().toUpperCase().replace(/\s+/g, ""), i, d, digs = [], v = 0;
    if (!s) return null;
    for (i = 0; i < s.length; i++) {
      d = DIGS.indexOf(s.charAt(i));
      if (d < 0 || d >= b) return null;
      digs.push(d);
    }
    for (i = 0; i < digs.length; i++) v = v * b + digs[i];
    return { v: v, digits: digs, str: s };
  }
  function baseStr(n, b) {
    var out = "", q = Math.abs(n);
    if (q === 0) return "0";
    while (q > 0) { out = DIGS.charAt(q % b) + out; q = Math.floor(q / b); }
    return out;
  }
  function baseSteps(n, b) {
    var st = [], q = Math.abs(n), next;
    if (q === 0) return ["۰ ÷ " + num(b) + " = ۰ با باقی‌ماندهٔ ۰"];
    while (q > 0) {
      next = Math.floor(q / b);
      st.push(num(q) + " ÷ " + num(b) + " = " + num(next) + " ، باقی‌مانده " + num(q % b));
      q = next;
    }
    return st;
  }
  function expandSteps(digits, b) {
    var parts = [], i, exp = digits.length - 1;
    for (i = 0; i < digits.length; i++) parts.push(num(digits[i]) + "×" + num(b) + "^" + num(exp - i));
    return parts.join(" + ");
  }
  function bRun() {
    var raw = $("#bVal").value, from = parseInt($("#bFrom").value, 10), L = [];
    var msg = $("#bMsg"), out = $("#bOut");
    if (!String(raw).trim() || !norm(raw).replace(/\s+/g, "")) {
      msg.className = "ow-msg info"; msg.textContent = "یک عدد بنویس تا تبدیل شود."; out.innerHTML = ""; return;
    }
    var p = parseInBase(raw, from);
    if (!p) {
      msg.className = "ow-msg bad";
      msg.textContent = "عدد «" + fa(norm(raw)) + "» در مبنای " + num(from) + " معتبر نیست.";
      out.innerHTML = "";
      return;
    }
    msg.className = "ow-msg good";
    msg.innerHTML = "مقدار در مبنای ۱۰: <b>" + num(p.v) + "</b>";
    L.push("ورودی: " + fa(p.str) + " (مبنای " + num(from) + ")");
    L.push("");
    if (from !== 10) {
      L.push("گام گسترش به مبنای ۱۰:");
      L.push("  " + expandSteps(p.digits, from));
      L.push("  = " + num(p.v));
      L.push("");
    }
    BASES.forEach(function (b) {
      if (b[0] === from) return;
      L.push(b[1] + " (مبنای " + num(b[0]) + "): " + fa(baseStr(p.v, b[0])));
      if (b[0] !== 10) {
        L.push("  گام‌های تقسیم بر " + num(b[0]) + ":");
        baseSteps(p.v, b[0]).forEach(function (s) { L.push("    " + s); });
      }
      L.push("");
    });
    out.innerHTML = box("تبدیل مبنا — گام‌به‌گام", "ورودی: " + fa(p.str) + " در مبنای " + num(from), L.join("\n"));
  }
  /* --------------------------------------------------------- زبانه‌ها ---- */
  function setTab(name) {
    var tabs = $$(".ow-tab"), panes = $$(".ow-pane"), found = false;
    panes.forEach(function (p) { if (p.getAttribute("data-pane") === name) found = true; });
    if (!found) name = tabs.length ? tabs[0].getAttribute("data-tab") : "";
    tabs.forEach(function (b) {
      b.setAttribute("aria-selected", b.getAttribute("data-tab") === name ? "true" : "false");
    });
    panes.forEach(function (p) {
      p.setAttribute("data-on", p.getAttribute("data-pane") === name ? "1" : "0");
    });
    try { history.replaceState(null, "", "#" + name); } catch (e) { /* نادیده */ }
  }
  function tabInit() {
    $$(".ow-tab").forEach(function (b) {
      b.addEventListener("click", function () { setTab(b.getAttribute("data-tab")); });
      b.addEventListener("keydown", function (ev) {
        if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
        var tabs = $$(".ow-tab"), i = tabs.indexOf(b), n = tabs.length;
        var j = ev.key === "ArrowLeft" ? (i + 1) % n : (i - 1 + n) % n;
        tabs[j].focus(); setTab(tabs[j].getAttribute("data-tab")); ev.preventDefault();
      });
    });
    window.addEventListener("hashchange", function () { setTab(location.hash.slice(1)); });
    setTab(location.hash.slice(1) || "calc");
  }
  /* ------------------------------------------------------- راه‌اندازی ---- */
  function lmRefresh(el) {
    var id = el.id || "";
    if (id === "calcExpr") { calcRun(false); return; }
    if (id === "unitA") { unitRun("a"); return; }
    if (id === "unitB") { unitRun("b"); return; }
    if (id.indexOf("eq") === 0) { eqSolve(); return; }
    if (id.indexOf("geo_") === 0) { geoRun(); return; }
    if (id === "bVal") { bRun(); return; }
    if (el.hasAttribute("data-p")) { pctRun(pctGroup(el.getAttribute("data-p"))); }
  }
  function init() {
    var kpis = $("#lmKpis");
    if (kpis) {
      kpis.innerHTML =
        '<div class="ow-kpi"><b>' + fa(7) + "</b><span>ابزار ریاضی</span></div>" +
        '<div class="ow-kpi"><b>' + fa(100) + "٪</b><span>محاسبه در مرورگر</span></div>" +
        '<div class="ow-kpi"><b>' + fa(0) + "</b><span>درخواست شبکه</span></div>" +
        '<div class="ow-kpi"><b>eval ✕</b><span>پارس‌گر اختصاصی</span></div>';
    }
    /* ورودی‌ها: رقم فارسی و لاتین هر دو پذیرفته می‌شود (نرمال‌سازی هنگام تایپ) */
    document.addEventListener("input", function (e) {
      var el = e.target;
      if (!el || el.tagName !== "INPUT") return;
      if (el.hasAttribute("data-num")) {
        var nv = norm(el.value);
        if (nv !== el.value) {
          var s = el.selectionStart;
          el.value = nv;
          try { el.setSelectionRange(s, s); } catch (x) { /* نادیده */ }
        }
      }
      lmRefresh(el);
    });
    /* ماشین‌حساب */
    var expr = $("#calcExpr");
    if (expr) {
      expr.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); calcRun(true); } });
      expr.addEventListener("blur", function () { calcRun(true); });
    }
    $$("[data-expr]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!expr) return;
        expr.value = b.getAttribute("data-expr");
        calcRun(false); expr.focus();
      });
    });
    var hist = $("#calcHist");
    if (hist) hist.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-hist]") : null;
      if (!b || !expr) return;
      var h = HIST[+b.getAttribute("data-hist")];
      if (!h) return;
      expr.value = h.e; calcRun(false); expr.focus();
    });
    if ($("#calcHistClear")) $("#calcHistClear").addEventListener("click", function () { HIST = []; renderHist(); });
    if ($("#calcMPlus")) $("#calcMPlus").addEventListener("click", function () {
      if (!isNum(lastCalc)) { calcRun(false); }
      if (isNum(lastCalc)) { MEM += lastCalc; $("#calcOut").className = "ow-msg info"; $("#calcOut").innerHTML = "به حافظه افزوده شد؛ مقدار حافظه: <b>" + num(MEM) + "</b>"; }
    });
    if ($("#calcMR")) $("#calcMR").addEventListener("click", function () {
      if (expr) { expr.value = String(MEM); calcRun(false); expr.focus(); }
    });
    if ($("#calcMC")) $("#calcMC").addEventListener("click", function () {
      MEM = 0;
      $("#calcOut").className = "ow-msg info";
      $("#calcOut").textContent = "حافظه پاک شد. مقدار حافظه: " + num(0);
    });
    /* تبدیل یکاها */
    if ($("#unitCat")) {
      $("#unitCat").addEventListener("change", unitFill);
      $("#unitFrom").addEventListener("change", function () { unitRun("a"); });
      $("#unitTo").addEventListener("change", function () { unitRun("a"); });
      $("#unitSwap").addEventListener("click", function () {
        var a = $("#unitFrom").value, b = $("#unitTo").value;
        $("#unitFrom").value = b; $("#unitTo").value = a;
        unitRun("a");
      });
      $("#unitAll").addEventListener("click", unitAll);
      unitFill();
    }
    /* حل معادله */
    if ($("#eqKind")) {
      $("#eqKind").addEventListener("change", eqSolve);
      $("#eqGo").addEventListener("click", eqSolve);
      eqSolve();
    }
    /* نظریهٔ اعداد */
    if ($("#ntGo")) {
      $("#ntGo").addEventListener("click", function () { ntRun(false); });
      $("#ntPrime").addEventListener("click", function () { ntRun(true); });
    }
    /* هندسه */
    if ($("#geoShape")) {
      $("#geoShape").innerHTML = Object.keys(GEO).map(function (k) {
        return '<option value="' + k + '">' + GEO[k].n + "</option>";
      }).join("");
      $("#geoShape").addEventListener("change", geoBuild);
      $("#geoGo").addEventListener("click", geoRun);
      geoBuild();
    }
    /* درصد و تناسب */
    pctInit();
    /* تبدیل مبنا */
    if ($("#bGo")) {
      $("#bGo").addEventListener("click", bRun);
      $("#bFrom").addEventListener("change", bRun);
    }
    renderHist();
    tabInit();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
