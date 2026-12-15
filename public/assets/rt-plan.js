/* رهنما | ابزار «زمان‌بندی مطالعه» — اسکریپت مرورگر (فارسی/RTL) */
(function () {
  "use strict";
  if (!window.RT || typeof window.RT.register !== "function") { return; }
  if (window.__RT_PLAN_INIT__) { return; } window.__RT_PLAN_INIT__ = true;

  var PD = "۰۱۲۳۴۵۶۷۸۹";
  var WD = ["شنبه", "یک‌شنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"];
  var MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

  function fa(n) { return String(n).replace(/[0-9]/g, function (d) { return PD.charAt(+d); }); }
  function div(a, b) { return Math.floor(a / b); }
  function mod(a, b) { return a - div(a, b) * b; }

  /* ---- تقویم جلالی (تبدیل شمسی ↔ میلادی بر پایهٔ شمارهٔ روز) ---- */
  var BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  function jalCal(jy) {
    var bl = BREAKS.length, gy = jy + 621, leapJ = -14, jp = BREAKS[0], jm, jump = 0, leap, march, n, i;
    if (jy < jp || jy >= BREAKS[bl - 1]) { return null; }
    for (i = 1; i < bl; i += 1) {
      jm = BREAKS[i]; jump = jm - jp;
      if (jy < jm) { break; }
      leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    n = jy - jp;
    leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) { leapJ += 1; }
    var leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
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
    var j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    var i = div(mod(j, 1461), 4) * 5 + 308;
    var gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1;
    return { gy: div(j, 1461) - 100100 + div(8 - gm, 6), gm: gm, gd: gd };
  }
  function j2d(jy, jm, jd) {
    var r = jalCal(jy);
    if (!r || jm < 1 || jm > 12 || jd < 1 || jd > 31) { return null; }
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  }
  function d2j(jdn) {
    var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy), k = jdn - g2d(gy, 3, r.march);
    if (k >= 0) { if (k <= 185) { return { jy: jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 }; } k -= 186; }
    else { jy -= 1; k += 179; if (r.leap === 1) { k += 1; } }
    return { jy: jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
  }
  function wdIndex(jdn) { var g = d2g(jdn); return (new Date(g.gy, g.gm - 1, g.gd).getDay() + 1) % 7; }
  function faDate(jdn) { var j = d2j(jdn); return fa(j.jd) + " " + MONTHS[j.jm - 1] + " " + fa(j.jy); }

  var root = null, current = null, cache = {}, lastPlan = null;
  function q(role) { return root.querySelector('[data-role="' + role + '"]'); }
  function msg(t) { var m = q("msg"); m.textContent = t || ""; m.style.display = t ? "block" : "none"; }
  function td(t) { return '<td style="padding:6px; border-bottom:1px solid #eee;">' + t + "</td>"; }
  function th(t) { return '<th style="text-align:right; padding:6px; border-bottom:2px solid #ddd; white-space:nowrap;">' + t + "</th>"; }
  function uniq(v, i, a) { return a.indexOf(v) === i; }

  function mount(el) {
    root = el; el.setAttribute("dir", "rtl");
    var now = new Date(), today = g2d(now.getFullYear(), now.getMonth() + 1, now.getDate()), def = d2j(today + 30);
    var gOpts = ["7", "8", "9"].map(function (g) {
      return '<option value="' + g + '"' + (g === "8" ? " selected" : "") + ">پایهٔ " + fa(g) + "</option>";
    }).join("");
    var wdBox = WD.map(function (n, i) {
      return '<label style="display:inline-block; margin:2px 0 2px 12px;"><input type="checkbox" data-wd="' + i + '"' + (i < 6 ? " checked" : "") + "/> " + n + "</label>";
    }).join("");
    el.innerHTML =
      '<div class="ow-card" style="padding:14px; text-align:right;">' +
        '<h3 style="margin:0 0 6px;">🗓 زمان‌بندی مطالعه</h3>' +
        '<div class="ow-note">فصل‌های موردنظر و بازهٔ زمانی را انتخاب کنید تا برنامهٔ روزانه ساخته شود.</div>' +
        '<div class="ow-grid" style="margin-top:10px;">' +
          '<div class="ow-field"><label>پایه</label><select data-role="g">' + gOpts + "</select></div>" +
          '<div class="ow-field"><label>دقیقهٔ مطالعه در روز</label><input data-role="min" type="number" min="5" max="600" value="90"/></div>' +
          '<div class="ow-field"><label>روز امتحان</label><input data-role="ed" type="number" min="1" max="31" value="' + def.jd + '"/></div>' +
          '<div class="ow-field"><label>ماه</label><input data-role="em" type="number" min="1" max="12" value="' + def.jm + '"/></div>' +
          '<div class="ow-field"><label>سال</label><input data-role="ey" type="number" min="1300" max="1500" value="' + def.jy + '"/></div>' +
        "</div>" +
        '<div class="ow-field" style="margin-top:8px;"><label>روزهایی که وقت داری</label><div data-role="wdays">' + wdBox + "</div></div>" +
        '<div data-role="books" style="margin-top:8px;"></div>' +
        '<div class="ow-actions" style="margin-top:10px;">' +
          '<button class="ow-btn ow-btn-primary" data-role="build">ساختن برنامه</button>' +
          '<button class="ow-btn" data-role="save">ذخیره</button>' +
          '<button class="ow-btn" data-role="print">چاپ</button>' +
        "</div>" +
        '<div class="ow-msg" data-role="msg" style="display:none; margin-top:8px;"></div>' +
        '<div data-role="out" style="margin-top:10px;"></div>' +
      "</div>";
    q("g").addEventListener("change", function () { loadG(this.value); });
    q("build").addEventListener("click", build);
    q("save").addEventListener("click", savePlan);
    q("print").addEventListener("click", function () { window.print(); });
    try { if (localStorage.getItem("rt:plan")) { msg("یک برنامهٔ ذخیره‌شده در همین مرورگر موجود است."); } } catch (e) {}
    loadG("8");
  }

  function loadG(g) {
    var box = q("books");
    current = null;
    box.innerHTML = '<div class="ow-note">در حال بارگذاری کتاب‌های پایهٔ ' + fa(g) + "…</div>";
    if (cache[g]) { current = cache[g]; renderBooks(cache[g]); return; }
    fetch("assets/lessons-g" + g + ".json")
      .then(function (r) { if (!r.ok) { throw new Error("HTTP " + r.status); } return r.json(); })
      .then(function (d) { cache[g] = d; current = d; renderBooks(d); })
      .catch(function () {
        box.innerHTML = '<div class="ow-note">بارگذاری کتاب‌های پایهٔ ' + fa(g) + " ممکن نشد؛ اتصال را بررسی کنید و دوباره تلاش کنید. می‌توانید بدون داده ادامه دهید.</div>";
      });
  }

  function renderBooks(data) {
    var box = q("books");
    if (!data || !data.books || !data.books.length) { box.innerHTML = '<div class="ow-note">کتابی برای این پایه ثبت نشده است.</div>'; return; }
    var html = data.books.map(function (b) {
      var chapters = b.chapters.map(function (c) {
        return '<label style="display:block; padding:2px 0;"><input type="checkbox" data-book="' + b.key + '" data-chap="' + c.key + '"/> ' + c.s + ' <span class="ow-badge">' + fa(c.lessons.length) + " درس</span></label>";
      }).join("");
      return '<div style="border:1px solid #e5e5e5; border-radius:8px; padding:8px; margin-bottom:6px;">' +
        '<label style="display:block; font-weight:bold;"><input type="checkbox" data-bookbox="' + b.key + '"/> ' + b.subject + "</label>" +
        '<div data-chapters="' + b.key + '" style="display:none; margin-top:6px; padding-right:12px;">' + chapters + "</div></div>";
    }).join("");
    box.innerHTML = '<div class="ow-field" style="font-weight:bold;">کتاب‌ها و فصل‌ها</div>' + html;
    var boxes = box.querySelectorAll("[data-bookbox]");
    for (var i = 0; i < boxes.length; i += 1) {
      boxes[i].addEventListener("change", function () {
        var wrap = box.querySelector('[data-chapters="' + this.getAttribute("data-bookbox") + '"]');
        wrap.style.display = this.checked ? "block" : "none";
        if (!this.checked) { var cs = wrap.querySelectorAll("input[data-chap]"); for (var j = 0; j < cs.length; j += 1) { cs[j].checked = false; } }
      });
    }
  }

  function build() {
    msg(""); var out = q("out"); out.innerHTML = "";
    if (!current) { msg("کتابی بارگذاری نشده است."); return; }
    var units = [];
    current.books.forEach(function (b) {
      b.chapters.forEach(function (c) {
        var cb = root.querySelector('input[data-book="' + b.key + '"][data-chap="' + c.key + '"]');
        if (cb && cb.checked) { c.lessons.forEach(function () { units.push({ book: b.subject, chapter: c.s }); }); }
      });
    });
    if (!units.length) { msg("هیچ فصلی انتخاب نشده است."); return; }

    var ed = parseInt(q("ed").value, 10), em = parseInt(q("em").value, 10), ey = parseInt(q("ey").value, 10), mins = parseInt(q("min").value, 10);
    if (!(ed >= 1 && ed <= 31 && em >= 1 && em <= 12 && ey >= 1300 && ey <= 1500)) { msg("تاریخ امتحان را درست وارد کنید (روز و ماه و سال شمسی)."); return; }
    if (!(mins >= 5)) { msg("دقیقهٔ مطالعه در روز را وارد کنید."); return; }

    var weekdays = [], anyW = false;
    for (var i = 0; i < 7; i += 1) { var wc = root.querySelector('[data-wd="' + i + '"]'); weekdays[i] = !!(wc && wc.checked); if (weekdays[i]) { anyW = true; } }
    if (!anyW) { msg("حداقل یک روز هفته را انتخاب کنید."); return; }

    var now = new Date(), today = g2d(now.getFullYear(), now.getMonth() + 1, now.getDate()), exam = j2d(ey, em, ed);
    if (exam === null) { msg("تاریخ امتحان معتبر نیست."); return; }
    if (exam <= today) { msg("تاریخ امتحان باید بعد از امروز باشد."); return; }

    var dayList = [];
    for (var jd = today; jd < exam; jd += 1) { if (weekdays[wdIndex(jd)]) { dayList.push(jd); } }
    if (!dayList.length) { msg("تا تاریخ امتحان هیچ روزی با روزهای انتخابی شما پیدا نشد."); return; }

    var L = units.length, studyDays = dayList.slice(0, dayList.length - 1), reviewJdn = dayList[dayList.length - 1];
    var rows = [], usedDays = 0, totalMin = 0;
    if (!studyDays.length) {
      rows.push({ jdn: reviewJdn, review: true, count: L, minutes: mins, items: units });
      usedDays = 1; totalMin = mins;
    } else {
      var used = Math.min(studyDays.length, L), perLesson = (used * mins) / L, base = Math.floor(L / used), extra = L % used, idx = 0;
      for (var d = 0; d < used; d += 1) {
        var cnt = base + (d < extra ? 1 : 0);
        rows.push({ jdn: studyDays[d], review: false, count: cnt, minutes: Math.round(cnt * perLesson), items: units.slice(idx, idx + cnt) });
        idx += cnt;
      }
      rows.push({ jdn: reviewJdn, review: true, count: 0, minutes: mins, items: [] });
      usedDays = used + 1; totalMin = used * mins + mins;
    }

    var cards = '<div class="ow-card" style="padding:8px;"><div class="ow-note">روزهای مطالعه</div><b>' + fa(usedDays) + "</b></div>" +
      '<div class="ow-card" style="padding:8px;"><div class="ow-note">جمع دقیقه‌ها</div><b>' + fa(totalMin) + "</b></div>" +
      '<div class="ow-card" style="padding:8px;"><div class="ow-note">تعداد درس‌ها</div><b>' + fa(L) + "</b></div>";
    var tbody = rows.map(function (r) {
      var what = r.review ? '<span class="ow-badge">مرور</span>' : r.items.map(function (x) { return x.book + " — " + x.chapter; }).filter(uniq).join("، ");
      return "<tr>" + td(faDate(r.jdn)) + td(WD[wdIndex(r.jdn)]) + td(what) + td(fa(r.count)) + td(fa(r.minutes)) + "</tr>";
    }).join("");
    out.innerHTML = '<div class="ow-grid" style="margin-top:6px;">' + cards + "</div>" +
      '<div class="ow-note" style="margin-top:8px;">تاریخ امتحان: ' + faDate(exam) + " — " + WD[wdIndex(exam)] + "</div>" +
      '<div style="overflow:auto; margin-top:8px;"><table style="width:100%; border-collapse:collapse; font-size:13px;"><thead><tr>' +
        th("تاریخ") + th("روز هفته") + th("کتاب / فصل") + th("تعداد درس") + th("دقیقه") +
      "</tr></thead><tbody>" + tbody + "</tbody></table></div>";

    lastPlan = { g: current.g, ed: ed, em: em, ey: ey, mins: mins, weekdays: weekdays, lessons: L,
      days: rows.map(function (r) { return { date: faDate(r.jdn), weekday: WD[wdIndex(r.jdn)], count: r.count, minutes: r.minutes, review: r.review }; }),
      summary: { studyDays: usedDays, totalMinutes: totalMin, lessons: L } };
    msg("برنامه آماده است.");
  }

  function savePlan() {
    if (!lastPlan) { msg("ابتدا برنامه را بسازید."); return; }
    try { localStorage.setItem("rt:plan", JSON.stringify(lastPlan)); msg("برنامه در همین مرورگر ذخیره شد."); }
    catch (e) { msg("ذخیره‌سازی در این مرورگر ممکن نشد."); }
  }

  window.RT.register({
    id: "plan",
    name: "زمان‌بندی مطالعه",
    icon: "🗓",
    desc: "برنامهٔ روزانه از فصل‌های انتخاب‌شدهٔ کتاب‌ها",
    cat: "مطالعه",
    mount: mount
  });
})();
