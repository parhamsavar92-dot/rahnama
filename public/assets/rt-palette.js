/* ابزار ۲۴ — پالت رنگ و سنجش خوانایی */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc;

  function hex2rgb(h) {
    h = String(h).replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function rgb2hex(r, g, b) {
    function p(x) { x = Math.max(0, Math.min(255, Math.round(x))); return ("0" + x.toString(16)).slice(-2); }
    return "#" + p(r) + p(g) + p(b);
  }
  function hsl2hex(h, s, l) {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    var r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return rgb2hex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  }
  function lum(c) {
    var x = hex2rgb(c);
    function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * f(x.r) + 0.7152 * f(x.g) + 0.0722 * f(x.b);
  }
  function contrast(a, b) {
    var l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function rgb2hsl(c) {
    var x = hex2rgb(c), r = x.r / 255, g = x.g / 255, b = x.b / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0));
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr));align-items:start">' +
      "<div>" +
      '<label class="ow-field"><span>رنگ پایه</span><input type="color" id="plC" value="#6d5efc" style="inline-size:100%;block-size:46px;border:0;background:none"></label>' +
      '<label class="ow-field" style="margin-top:8px"><span>یا کد رنگ</span><input id="plHex" value="#6d5efc" dir="ltr"></label>' +
      '<div id="plInfo" class="ow-kpis" style="margin-top:12px"></div>' +
      '<p class="ow-note" style="margin-top:10px">روی هر رنگ بزن تا کدش رونوشت شود. برای متن، نسبت خوانایی نباید از ۴٫۵ کمتر باشد.</p>' +
      "</div>" +
      "<div>" +
      '<div id="plSets" style="display:grid;gap:12px"></div>' +
      '<h4 style="margin:16px 0 6px;font-size:.95rem">سنجش خوانایی دو رنگ</h4>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px">' +
      '<label class="ow-field"><span>رنگ متن</span><input type="color" id="plT" value="#111827"></label>' +
      '<label class="ow-field"><span>رنگ پس‌زمینه</span><input type="color" id="plB" value="#ffffff"></label>' +
      "</div>" +
      '<div id="plChk" style="margin-top:10px"></div>' +
      "</div></div>";

    function $(i) { return document.getElementById(i); }
    function strip(html) { return html.replace(/<[^>]+>/g, ""); }

    function bands(base) {
      var o = rgb2hsl(base);
      var sets = [
        ["تک‌رنگ (سایه‌های همان رنگ)", [12, 26, 40, 52, 62, 72, 84, 92].map(function (l) { return hsl2hex(o.h, Math.min(80, o.s), l); })],
        ["رنگ مکمل (۱۸۰ درجه)", [18, 34, 50, 66, 82].map(function (l) { return hsl2hex(o.h + 180, o.s, l); })],
        ["سه‌گانه (۱۲۰ درجه)", [30, 45, 60, 75].reduce(function (a, l) {
          return a.concat([hsl2hex(o.h, o.s, l), hsl2hex(o.h + 120, o.s, l), hsl2hex(o.h + 240, o.s, l)]);
        }, [])],
        ["هم‌نشین (۳۰ درجه)", [-60, -30, 0, 30, 60].map(function (d) { return hsl2hex(o.h + d, o.s, Math.min(88, o.l + 24)); })]
      ];
      return sets.map(function (s) {
        return '<div class="ow-card"><b style="font-size:.9rem">' + esc(s[0]) + "</b>" +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' +
          s[1].map(function (c) {
            var dark = lum(c) < 0.4;
            return '<button type="button" data-hex="' + esc(c) + '" title="' + esc(c) + '" style="inline-size:64px;block-size:52px;border-radius:10px;border:1px solid rgba(0,0,0,.12);cursor:pointer;background:' + c +
              ";color:" + (dark ? "#fff" : "#111827") + ';font-size:.62rem;font-weight:700">' + esc(c.replace("#", "")) + "</button>";
          }).join("") + "</div></div>";
      });
    }

    function paint() {
      var c = /^#[0-9a-f]{3,6}$/i.test($("plHex").value) ? $("plHex").value : "#6d5efc";
      $("plC").value = c.length === 7 ? c : "#6d5efc";
      var o = rgb2hsl(c), x = hex2rgb(c);
      $("plInfo").innerHTML = [
        ["کد", '<span dir="ltr">' + esc(c) + "</span>"],
        ["RGB", '<span dir="ltr">' + fa(x.r) + "، " + fa(x.g) + "، " + fa(x.b) + "</span>"],
        ["HSL", '<span dir="ltr">' + fa(o.h) + "°، " + fa(o.s) + "٪، " + fa(o.l) + "٪</span>"]
      ].map(function (k) { return '<div class="ow-kpi"><b style="font-size:.86rem">' + k[1] + "</b><span>" + esc(k[0]) + "</span></div>"; }).join("");
      $("plSets").innerHTML = bands(c).join("");
      check();
    }
    function check() {
      var t = $("plT").value, b = $("plB").value, r = contrast(t, b);
      var ok1 = r >= 4.5, ok2 = r >= 3, ok3 = r >= 7;
      $("plChk").innerHTML = '<div class="ow-card" style="background:' + esc(b) + ';color:' + esc(t) + ';border-color:' + esc(t) + '">' +
        '<b style="font-size:1rem">نمونهٔ متن با این دو رنگ</b>' +
        '<p class="ow-note" style="color:inherit;opacity:.85;margin:6px 0 0">متن معمولی و بلند در این ترکیب چطور دیده می‌شود؟</p></div>' +
        '<div class="ow-kpis" style="margin-top:8px">' +
        '<div class="ow-kpi"><b>' + fa(Math.round(r * 100) / 100) + "</b><span>نسبت خوانایی</span></div>" +
        '<div class="ow-kpi"><b style="color:' + (ok1 ? "#16a34a" : "#dc2626") + '">' + (ok1 ? "✓" : "✕") + "</b><span>متن معمولی (۴٫۵)</span></div>" +
        '<div class="ow-kpi"><b style="color:' + (ok3 ? "#16a34a" : "#dc2626") + '">' + (ok3 ? "✓" : "✕") + "</b><span>سطح AAA (۷)</span></div>" +
        '<div class="ow-kpi"><b style="color:' + (ok2 ? "#16a34a" : "#dc2626") + '">' + (ok2 ? "✓" : "✕") + "</b><span>واژه‌های درشت (۳)</span></div>" +
        "</div>";
    }

    $("plC").addEventListener("input", function () { $("plHex").value = this.value; paint(); });
    $("plHex").addEventListener("input", function () { if (/^#[0-9a-f]{6}$/i.test(this.value)) paint(); });
    $("plSets").addEventListener("click", function (e) {
      var b = e.target.closest("[data-hex]"); if (!b) return;
      RT.copy(b.getAttribute("data-hex"), function (ok) { RT.toast(ok ? "کد رنگ رونوشت شد" : "نشد", !ok); });
    });
    $("plT").addEventListener("input", check);
    $("plB").addEventListener("input", check);
    paint();
  }

  RT.register({
    id: "palette", name: "پالت رنگ و خوانایی", icon: "🎨", cat: "کار و زندگی",
    desc: "از یک رنگ پایه، پالت تک‌رنگ، مکمل، سه‌گانه و هم‌نشین بساز، کدها را رونوشت کن و نسبت خوانایی متن روی پس‌زمینه را بسنج.",
    mount: mount
  });
})();
