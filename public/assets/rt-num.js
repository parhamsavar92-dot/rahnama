/* ابزار ۲۲ — عدد: مبنا، رقم به حروف، اول‌بودن */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc;

  var ONES = ["صفر", "یک", "دو", "سه", "چهار", "پنج", "شش", "هفت", "هشت", "نه", "ده", "یازده", "دوازده", "سیزده", "چهارده", "پانزده", "شانزده", "هفده", "هجده", "نوزده"];
  var TENS = ["", "", "بیست", "سی", "چهل", "پنجاه", "شصت", "هفتاد", "هشتاد", "نود"];
  var HUND = ["", "صد", "دویست", "سیصد", "چهارصد", "پانصد", "ششصد", "هفتصد", "هشتصد", "نهصد"];
  var SCALE = ["", " هزار", " میلیون", " میلیارد", " بیلیون", " بیلیارد"];

  function three(n) {
    var p = [];
    var h = Math.floor(n / 100), r = n % 100;
    if (h) p.push(HUND[h]);
    if (r < 20) { if (r) p.push(ONES[r]); }
    else {
      var t = Math.floor(r / 10), o = r % 10;
      p.push(TENS[t] + (o ? " و " + ONES[o] : ""));
    }
    return p.join(" و ");
  }
  function words(n) {
    if (n === 0) return "صفر";
    if (!isFinite(n)) return "بی‌نهایت";
    var neg = n < 0; n = Math.abs(Math.round(n));
    var groups = [], i = 0;
    while (n > 0) { groups.push({ v: n % 1000, i: i }); n = Math.floor(n / 1000); i++; }
    var out = [];
    groups.reverse().forEach(function (g) {
      if (!g.v) return;
      var w = three(g.v) + SCALE[g.i];
      out.push(w.trim());
    });
    return (neg ? "منفی " : "") + out.join(" و ");
  }
  function roman(n) {
    if (n <= 0 || n > 3999) return "—";
    var M = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
    var s = "";
    M.forEach(function (p) { while (n >= p[0]) { s += p[1]; n -= p[0]; } });
    return s;
  }
  function isPrime(n) {
    if (n < 2) return false;
    if (n % 2 === 0) return n === 2;
    for (var i = 3; i * i <= n; i += 2) if (n % i === 0) return false;
    return true;
  }
  function factors(n) {
    if (n < 2) return [];
    var o = [], d = 2;
    while (d * d <= n) { while (n % d === 0) { o.push(d); n /= d; } d++; }
    if (n > 1) o.push(n);
    return o;
  }
  function base(n, b) { return n === 0 ? "0" : n.toString(b).toUpperCase(); }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));align-items:start">' +
      "<div>" +
      '<label class="ow-field"><span>عدد (در مبنای ۱۰)</span><input id="nmN" type="number" step="1" value="1245"></label>' +
      '<label class="ow-field" style="margin-top:8px"><span>خواندن از مبنای دیگر</span><select id="nmFrom"><option value="10">۱۰</option><option value="2">۲</option><option value="8">۸</option><option value="16">۱۶</option></select></label>' +
      '<div id="nmOut" style="margin-top:12px"></div>' +
      "</div>" +
      "<div>" +
      '<div id="nmCards" style="display:grid;gap:8px"></div>' +
      '<h4 style="margin:14px 0 6px;font-size:.95rem">نتیجهٔ تقسیم‌ها</h4>' +
      '<div id="nmDiv"></div>' +
      "</div></div>";

    function $(i) { return document.getElementById(i); }
    function run() {
      var n = parseInt($("nmN").value, 10);
      if (isNaN(n)) return;
      var rows = [[2, base(n, 2)], [8, base(n, 8)], [10, String(n)], [16, base(n, 16)]].map(function (p) {
        return [fa(p[0]), '<code dir="ltr">' + esc(p[1]) + "</code>"];
      });
      $("nmOut").innerHTML = RT.table(["مبنا", "نمایش"], rows) +
        '<button type="button" class="ow-btn ow-btn-sm" id="nmCopy" style="margin-top:8px">رونوشت مبناها</button>';

      var f = factors(Math.abs(n));
      $("nmCards").innerHTML = [
        ["به حروف", words(n)],
        ["رقم رومی", '<span dir="ltr">' + roman(n) + "</span>"],
        ["عدد اول است؟", isPrime(Math.abs(n)) ? "بله، اول است" : (Math.abs(n) < 2 ? "نه" : "نه — تجزیه: " + (f.join(" × ") || "—"))],
        ["مجموع رقم‌ها", fa(String(Math.abs(n)).split("").reduce(function (a, b) { return a + (+b); }, 0))],
        ["زوج یا فرد", Math.abs(n) % 2 === 0 ? "زوج" : "فرد"],
        ["مربع کامل؟", (function () { var r = Math.round(Math.sqrt(Math.abs(n))); return r * r === Math.abs(n) ? "بله، " + fa(r) + "×" + fa(r) : "نه"; })()]
      ].map(function (c) {
        return '<div class="ow-card" style="display:flex;gap:10px;align-items:center"><b style="min-inline-size:110px;font-size:.9rem">' + esc(c[0]) +
          '</b><span class="ow-note" style="font-size:.86rem">' + c[1] + "</span></div>";
      }).join("");

      /* روش تقسیم‌های پیاپی برای تبدیل مبنا */
      var rows2 = [], t = Math.abs(n), m = +$("nmFrom").value;
      if (t > 0 && t < 1e9) {
        for (var i = 0; i < 12 && t > 0; i++) {
          rows2.push([fa(i + 1), fa(t) + " ÷ " + fa(m), fa(Math.floor(t / m)), '<b dir="ltr">' + base(t % m, m) + "</b>"]);
          t = Math.floor(t / m);
        }
      }
      $("nmDiv").innerHTML = rows2.length ? RT.table(["گام", "تقسیم", "خارج‌قسمت", "باقی‌مانده (رقم)"], rows2) : '<p class="ow-note">برای عدد صفر تقسیمی نیست.</p>';
      var cp = $("nmCopy");
      if (cp) cp.addEventListener("click", function () {
        RT.copy(rows.map(function (r) { return r[0] + ": " + r[1].replace(/<[^>]+>/g, ""); }).join("\n"),
          function (ok) { RT.toast(ok ? "رونوشت شد" : "نشد", !ok); });
      });
    }
    $("nmN").addEventListener("input", run);
    $("nmFrom").addEventListener("change", run);
    run();
  }

  RT.register({
    id: "num", name: "عدد‌شناس و مبدل مبنا", icon: "🔢", cat: "ریاضی",
    desc: "تبدیل میان مبنای ۲، ۸، ۱۰ و ۱۶ با نمایش گام‌های تقسیم، خواندن عدد به حروف فارسی، رقم رومی، اول‌بودن، تجزیه و مربع کامل.",
    mount: mount
  });
})();
