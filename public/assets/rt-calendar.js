/* rt-calendar.js — ابزار «مبدل تاریخ و روزشمار» برای سایت رهنما (RTL, Persian) */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.RT || typeof window.RT.register !== "function") { return; }

  /* ---------- Jalali <-> Gregorian (Khayyam / Borkowski) ---------- */
  function div(a, b) { return Math.floor(a / b); }
  function mod(a, b) { return a - Math.floor(a / b) * b; }
  var BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

  function jalCal(jy) {
    var bl = BREAKS.length, gy = jy + 621, leapJ = -14, jp = BREAKS[0], jm, jump = 0, leap, leapG, march, n, i;
    if (jy < jp || jy >= BREAKS[bl - 1]) { throw new Error("سال شمسی خارج از محدوده است"); }
    for (i = 1; i < bl; i += 1) {
      jm = BREAKS[i]; jump = jm - jp;
      if (jy < jm) { break; }
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) { leapJ += 1; }
    leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    march = 20 + leapJ - leapG;
    if (jump - n < 6) { n = n - jump + div(jump + 4, 33) * 33; }
    leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) { leap = 4; }
    return { leap: leap, gy: gy, march: march };
  }
  function g2d(gy, gm, gd) {
    var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  }
  function d2g(jdn) {
    var j = 4 * jdn + 139361631, i, gd, gm, gy;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    i = div(mod(j, 1461), 4) * 5 + 308;
    gd = div(mod(i, 153), 5) + 1;
    gm = mod(div(i, 153), 12) + 1;
    gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy: gy, gm: gm, gd: gd };
  }
  function j2d(jy, jm, jd) {
    var r = jalCal(jy);
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  }
  function d2j(jdn) {
    var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy), jdn1f = g2d(gy, 3, r.march), k = jdn - jdn1f, jm, jd;
    if (k >= 0) {
      if (k <= 185) { return { jy: jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 }; }
      k -= 186;
    } else { jy -= 1; k += 179; if (r.leap === 1) { k += 1; } }
    jm = 7 + div(k, 30); jd = mod(k, 30) + 1;
    return { jy: jy, jm: jm, jd: jd };
  }

  window.RT.register({
    id: "calendar",
    name: "مبدل تاریخ و روزشمار",
    icon: "📅",
    desc: "تاریخ شمسی ↔ میلادی، فاصله تا روز امتحان، روز هفته",
    cat: "محاسبات",
    mount: function (el) {
      var MON = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
      var WD = ["یکشنبه", "دوشنبه", "سهشنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
      var IS = " padding:6px 8px;border:1px solid #ccd;border-radius:8px;font:inherit;background:#fff;color:inherit";

      function fa(v) { return String(v).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
      function faG(n) { var s = Number(n); try { s = s.toLocaleString("en-US"); } catch (e) { s = String(n); } return fa(s); }
      function jMonthLen(jy, jm) { if (jm <= 6) { return 31; } if (jm <= 11) { return 30; } try { return jalCal(jy).leap === 1 ? 30 : 29; } catch (e) { return 29; } }
      function wd(jdn) { return WD[mod(jdn + 1, 7)]; }

      var now = new Date();
      var todayJdn = g2d(now.getFullYear(), now.getMonth() + 1, now.getDate());
      var tJ = d2j(todayJdn);
      var todayLabel = fa(tJ.jd) + " " + MON[tJ.jm - 1] + " " + fa(tJ.jy);
      var todayG = fa(now.getFullYear()) + "/" + fa(now.getMonth() + 1) + "/" + fa(now.getDate());

      var yearOpts = "", monthOpts = "", dayOpts = "", y, m, d, dlen;
      for (y = 1300; y <= 1500; y += 1) { yearOpts += '<option value="' + y + '"' + (y === tJ.jy ? " selected" : "") + ">" + fa(y) + "</option>"; }
      for (m = 1; m <= 12; m += 1) { monthOpts += '<option value="' + m + '"' + (m === tJ.jm ? " selected" : "") + ">" + MON[m - 1] + "</option>"; }
      dlen = jMonthLen(tJ.jy, tJ.jm);
      for (d = 1; d <= dlen; d += 1) { dayOpts += '<option value="' + d + '"' + (d === tJ.jd ? " selected" : "") + ">" + fa(d) + "</option>"; }

      el.setAttribute("dir", "rtl");
      el.innerHTML =
        '<div class="ow-note">راهنما: تاریخ را یکطرفه وارد کنید و دکمهی تبدیل را بزنید؛ برای روزشمار، تاریخ امتحان را انتخاب کنید. همهی محاسبات آفلاین و در مرورگر انجام میشود.</div>' +
        '<div class="ow-card" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">' +
          '<span class="ow-badge">امروز: ' + todayLabel + '</span>' +
          '<span class="ow-badge">روز هفته: ' + wd(todayJdn) + '</span>' +
          '<span class="ow-badge">میلادی: ' + todayG + '</span>' +
        '</div>' +
        '<div class="ow-card">' +
          '<div class="ow-field"><b>شمسی ← میلادی</b>' +
            '<div class="ow-actions" style="gap:6px">' +
              '<input id="rtcJY" type="number" min="1300" max="1500" style="width:6.5em;' + IS + '" value="' + tJ.jy + '" />' +
              '<input id="rtcJM" type="number" min="1" max="12" style="width:4em;' + IS + '" value="' + tJ.jm + '" />' +
              '<input id="rtcJD" type="number" min="1" max="31" style="width:4em;' + IS + '" value="' + tJ.jd + '" />' +
              '<button id="rtcJ2G" class="ow-btn ow-btn-sm ow-btn-primary">تبدیل به میلادی</button>' +
            '</div>' +
            '<div id="rtcOut1" class="ow-msg" style="margin-top:6px"></div>' +
          '</div>' +
          '<div class="ow-field"><b>میلادی ← شمسی</b>' +
            '<div class="ow-actions" style="gap:6px">' +
              '<input id="rtcGY" type="number" min="1921" max="2121" style="width:6.5em;' + IS + '" value="' + now.getFullYear() + '" />' +
              '<input id="rtcGM" type="number" min="1" max="12" style="width:4em;' + IS + '" value="' + (now.getMonth() + 1) + '" />' +
              '<input id="rtcGD" type="number" min="1" max="31" style="width:4em;' + IS + '" value="' + now.getDate() + '" />' +
              '<button id="rtcG2J" class="ow-btn ow-btn-sm ow-btn-primary">تبدیل به شمسی</button>' +
            '</div>' +
            '<div id="rtcOut2" class="ow-msg" style="margin-top:6px"></div>' +
          '</div>' +
        '</div>' +
        '<div class="ow-card">' +
          '<div class="ow-field"><b>روزشمار تا تاریخ هدف (شمسی)</b>' +
            '<div class="ow-actions" style="gap:6px">' +
              '<select id="rtcYY" style="' + IS + '">' + yearOpts + '</select>' +
              '<select id="rtcMM" style="' + IS + '">' + monthOpts + '</select>' +
              '<select id="rtcDD" style="' + IS + '">' + dayOpts + '</select>' +
              '<button id="rtcCount" class="ow-btn ow-btn-sm ow-btn-primary">محاسبهی فاصله</button>' +
            '</div>' +
            '<div id="rtcOut3" class="ow-msg" style="margin-top:6px"></div>' +
          '</div>' +
          '<div class="ow-field"><b>افزودن سریع به امروز</b>' +
            '<div class="ow-actions" style="gap:6px">' +
              '<button class="ow-btn ow-btn-sm" data-add="7">+۷ روز</button>' +
              '<button class="ow-btn ow-btn-sm" data-add="14">+۱۴ روز</button>' +
              '<button class="ow-btn ow-btn-sm" data-add="30">+۳۰ روز</button>' +
            '</div>' +
            '<div id="rtcOut4" class="ow-msg" style="margin-top:6px"></div>' +
          '</div>' +
        '</div>';

      function $(id) { return el.querySelector("#" + id); }
      function fillDays() {
        var yy = +$("rtcYY").value, mm = +$("rtcMM").value, len = jMonthLen(yy, mm);
        var cur = +($("rtcDD").value || 1), sel = cur > len ? len : cur, o = "", i;
        for (i = 1; i <= len; i += 1) { o += '<option value="' + i + '"' + (i === sel ? " selected" : "") + ">" + fa(i) + "</option>"; }
        $("rtcDD").innerHTML = o;
      }

      $("rtcYY").addEventListener("change", fillDays);
      $("rtcMM").addEventListener("change", fillDays);

      $("rtcJ2G").addEventListener("click", function () {
        var out = $("rtcOut1");
        try {
          var jy = +$("rtcJY").value, jm = +$("rtcJM").value, jd = +$("rtcJD").value;
          if (!jy || !jm || !jd || jm < 1 || jm > 12 || jd < 1 || jd > jMonthLen(jy, jm)) { throw new Error("تاریخ شمسی نامعتبر است"); }
          var jdn = j2d(jy, jm, jd), g = d2g(jdn);
          out.textContent = "میلادی: " + fa(g.gy) + "/" + fa(g.gm) + "/" + fa(g.gd) + " — روز هفته: " + wd(jdn);
        } catch (e) { out.textContent = "خطا: " + (e && e.message ? e.message : "تاریخ نامعتبر"); }
      });

      $("rtcG2J").addEventListener("click", function () {
        var out = $("rtcOut2");
        try {
          var gy = +$("rtcGY").value, gm = +$("rtcGM").value, gd = +$("rtcGD").value;
          if (!gy || !gm || !gd || gm < 1 || gm > 12 || gd < 1 || gd > 31) { throw new Error("تاریخ میلادی نامعتبر است"); }
          var jdn = g2d(gy, gm, gd), j = d2j(jdn);
          out.textContent = "شمسی: " + fa(j.jd) + " " + MON[j.jm - 1] + " " + fa(j.jy) + " — روز هفته: " + wd(jdn);
        } catch (e) { out.textContent = "خطا: " + (e && e.message ? e.message : "تاریخ نامعتبر"); }
      });

      $("rtcCount").addEventListener("click", function () {
        var out = $("rtcOut3");
        try {
          var y = +$("rtcYY").value, m = +$("rtcMM").value, d = +$("rtcDD").value;
          if (d > jMonthLen(y, m)) { throw new Error("روز انتخابی در این ماه وجود ندارد"); }
          var jdn = j2d(y, m, d), diff = jdn - todayJdn, ad = Math.abs(diff);
          var wk = div(ad, 7), rem = mod(ad, 7);
          var when = diff > 0 ? "باقیمانده تا این تاریخ" : (diff < 0 ? "گذشته از این تاریخ" : "همین امروز است");
          out.textContent = when + ": " + faG(ad) + " روز (" + faG(wk) + " هفته" + (rem ? " و " + fa(rem) + " روز" : "") + ") — روز هفته: " + wd(jdn) + " — تاریخ: " + fa(d) + " " + MON[m - 1] + " " + fa(y);
        } catch (e) { out.textContent = "خطا: " + (e && e.message ? e.message : "تاریخ نامعتبر"); }
      });

      var addBtns = el.querySelectorAll("[data-add]");
      for (var k = 0; k < addBtns.length; k += 1) {
        addBtns[k].addEventListener("click", function () {
          var n = +this.getAttribute("data-add"), jd = todayJdn + n, j = d2j(jd);
          $("rtcOut4").textContent = fa(n) + " روز بعد از امروز: " + fa(j.jd) + " " + MON[j.jm - 1] + " " + fa(j.jy) + " — روز هفته: " + wd(jd);
        });
      }
    }
  });
})();
