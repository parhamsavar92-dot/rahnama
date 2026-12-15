/* ==========================================================================
   داشبورد پیشرفت — رهنما (lab-stats.js)
   همهٔ نمودارها SVG دست‌ساز هستند؛ بدون کتابخانهٔ خارجی.
   منابع: g8:read:<کتاب>:<درس> · g8:notes:<کتاب> · g8:hl:<صفحه> · g8:pos:<صفحه>
          g8:exams · g8:marks · r14:bookmarks · lab:sessions
   هر دسترسی به localStorage در try/catch است و هر نوع دادهٔ نامنتظر تحمل می‌شود.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  /* ---------------- پیکربندی */
  var TOTAL_LESSONS = 645;
  var K_EXAMS = "g8:exams", K_MARKS = "g8:marks", K_BOOKMARKS = "r14:bookmarks", K_SESSIONS = "lab:sessions";
  var P_READ = "g8:read:", P_NOTES = "g8:notes:", P_HL = "g8:hl:", P_POS = "g8:pos:";
  var FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹", range = "all";
  /* ---------------- ابزارهای کمکی */
  function fa(v) {
    var s = (v === null || v === undefined) ? "" : String(v), out = "", i, ch;
    for (i = 0; i < s.length; i++) { ch = s.charCodeAt(i); out += (ch >= 48 && ch <= 57) ? FA_DIGITS.charAt(ch - 48) : s.charAt(i); }
    return out;
  }
  function num(v, d) { var n = parseFloat(v); return isFinite(n) ? n : d; }
  function isArr(v) { return Object.prototype.toString.call(v) === "[object Array]"; }
  function one(v) { return isArr(v) ? v : []; }
  function pctOf(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function cssVar(name, fb) {
    try {
      var v = W.getComputedStyle(D.documentElement).getPropertyValue(name);
      return (v ? String(v).trim() : "") || fb;
    } catch (e) { return fb; }
  }
  function palette() {
    return { brand: cssVar("--brand", "#4f46e5"), brand2: cssVar("--brand-2", "#7c3aed"),
      accent: cssVar("--accent", "#6d5efc"), track: cssVar("--surface-3", "#e5e7eb"),
      border: cssVar("--border", "#d8d5e8"), muted: cssVar("--muted", "#6b7280") };
  }
  function note(t) { return '<p class="ow-msg" style="margin:8px 0 0">' + esc(t) + '</p>'; }
  function empty(t) { return '<p class="ow-msg" style="margin:8px 0 0"><b>بدون داده</b> — ' + esc(t) + '</p>'; }
  /* ---------------- دسترسی ایمن به localStorage */
  function lsRaw(key) {
    try {
      var s = W.localStorage.getItem(key);
      return (s === null || s === undefined) ? null : JSON.parse(s);
    } catch (e) { return null; }
  }
  function lsKeys() {
    var out = [], i, k;
    try {
      var n = W.localStorage.length || 0;
      for (i = 0; i < n; i++) { k = W.localStorage.key(i); if (k) out.push(k); }
    } catch (e) { return []; }
    return out;
  }
  /* ---------------- تاریخ */
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function dayKey(d) {
    var m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd;
  }
  function faDate(d) {
    try { return d.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }); }
    catch (e) { return fa(dayKey(d)); }
  }
  function toDate(v) {
    var m, b;
    if (typeof v === "number" && isFinite(v)) { b = new Date(v); return isNaN(b.getTime()) ? null : b; }
    if (typeof v === "string" && v) {
      m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
      b = new Date(v);
      return isNaN(b.getTime()) ? null : b;
    }
    return null;
  }
  function evDate(o) {
    if (!o || typeof o !== "object") return null;
    var c = [o.t, o.at, o.time, o.ts, o.date, o.day, o.createdAt, o.when], i, d;
    for (i = 0; i < c.length; i++) { d = toDate(c[i]); if (d) return d; }
    return null;
  }
  function rangeDays() { return range === "7" ? 7 : (range === "30" ? 30 : 0); }
  function inRange(d) {
    var days = rangeDays();
    if (!days) return true;
    return startOfDay(d).getTime() >= addDays(startOfDay(new Date()), -(days - 1)).getTime();
  }
  /* ---------------- نام کتاب‌ها */
  var BOOK_NAMES = {
    math: "ریاضی", riazi: "ریاضی", riyazi: "ریاضی", science: "علوم", oloom: "علوم", farsi: "فارسی",
    persian: "فارسی", writing: "نگارش", arabic: "عربی", english: "انگلیسی", social: "مطالعات اجتماعی",
    studies: "مطالعات اجتماعی", quran: "قرآن", qoran: "قرآن", computer: "کار و فناوری", tech: "کار و فناوری",
    art: "هنر", sport: "تربیت بدنی", pe: "تربیت بدنی", religion: "پیام‌های آسمان", payam: "پیام‌های آسمان",
    thinking: "تفکر و سبک زندگی", defense: "آمادگی دفاعی", amadegi: "آمادگی دفاعی", biology: "زیست‌شناسی"
  };
  function bookName(slug) {
    var s = String(slug === null || slug === undefined ? "" : slug).trim(), lo = s.toLowerCase();
    if (BOOK_NAMES[lo]) return BOOK_NAMES[lo];
    if (lo === "jozve" || lo === "jozveh" || lo === "dars") return "جزوه‌ها";
    return (!lo || /^[0-9]+$/.test(lo)) ? "عمومی" : s;
  }
  /* ---------------- خواندن و مدل‌سازی داده */
  function readAll() {
    var ks = lsKeys(), i, j, k, v, d, arr, p, key, forKey;
    var reads = 0, notes = 0, highlights = 0, positions = 0, hasNotes = false, hasHl = false;
    var books = {}, bookEvents = {}, events = [], dayCounts = {}, sesMinutes = {};
    for (i = 0; i < ks.length; i++) {
      k = ks[i];
      if (k.indexOf(P_READ) === 0) {
        if (lsRaw(k)) {
          reads++;
          var rest = k.slice(P_READ.length), ci = rest.indexOf(":");
          var slug = ci < 0 ? rest : rest.slice(0, ci);
          books[slug] = (books[slug] || 0) + 1;
        }
      } else if (k.indexOf(P_NOTES) === 0) {
        hasNotes = true;
        arr = one(lsRaw(k));
        notes += arr.length;
        var nslug = k.slice(P_NOTES.length);
        bookEvents[nslug] = bookEvents[nslug] || [];
        for (j = 0; j < arr.length; j++) { d = evDate(arr[j]); if (d) { events.push(d); bookEvents[nslug].push(d); } }
      } else if (k.indexOf(P_HL) === 0) {
        v = lsRaw(k);
        if (isArr(v)) {
          hasHl = true;
          highlights += v.length;
          for (j = 0; j < v.length; j++) { d = evDate(v[j]); if (d) events.push(d); }
        } else if (v && typeof v === "object") { hasHl = true; for (p in v) { if (own(v, p)) highlights++; } }
      } else if (k.indexOf(P_POS) === 0) {
        if (lsRaw(k) !== null) positions++;
      }
    }
    var exams = one(lsRaw(K_EXAMS)), examPts = [], sum = 0, cnt = 0;
    for (i = 0; i < exams.length; i++) {
      var e = exams[i];
      if (!e || typeof e !== "object") continue;
      var pc = num(e.pct, NaN);
      if (!isFinite(pc)) { var tot = num(e.total, 0), corr = num(e.correct, 0); pc = tot > 0 ? Math.round(corr / tot * 100) : NaN; }
      if (!isFinite(pc)) continue;
      pc = Math.max(0, Math.min(100, Math.round(pc)));
      d = evDate(e);
      examPts.push({ pct: pc, date: d });
      sum += pc; cnt++;
      if (d) events.push(d);
    }
    var marks = one(lsRaw(K_MARKS));
    for (i = 0; i < marks.length; i++) { d = evDate(marks[i]); if (d) events.push(d); }
    var sessions = one(lsRaw(K_SESSIONS));
    for (i = 0; i < sessions.length; i++) {
      var s = sessions[i];
      if (!s || typeof s !== "object") continue;
      d = evDate(s);
      if (!d) continue;
      events.push(d);
      var ss = String(s.subject || "").trim();
      if (ss) {
        bookEvents[ss] = bookEvents[ss] || [];
        bookEvents[ss].push(d);
        sesMinutes[ss] = (sesMinutes[ss] || 0) + Math.round(num(s.minutes, 0));
      }
    }
    for (i = 0; i < events.length; i++) {
      if (!inRange(events[i])) continue;
      key = dayKey(events[i]);
      dayCounts[key] = (dayCounts[key] || 0) + 1;
    }
    var activeDays = 0;
    for (key in dayCounts) { if (own(dayCounts, key)) activeDays++; }
    var bookRows = [], all = rangeDays() === 0;
    for (var bs in books) {
      if (!own(books, bs)) continue;
      var evs = bookEvents[bs] || [], active = all;
      for (j = 0; j < evs.length && !active; j++) { if (inRange(evs[j])) active = true; }
      bookRows.push({ label: bookName(bs), value: books[bs], active: active });
    }
    if (!bookRows.length) {
      for (forKey in sesMinutes) {
        if (own(sesMinutes, forKey) && sesMinutes[forKey] > 0) bookRows.push({ label: bookName(forKey), value: sesMinutes[forKey], active: true });
      }
    }
    bookRows.sort(function (a, b) { return b.value - a.value; });
    return { read: reads, notes: notes, highlights: highlights, positions: positions,
      bookmarks: one(lsRaw(K_BOOKMARKS)).length, exams: examPts, avg: cnt ? Math.round(sum / cnt) : 0,
      bookRows: bookRows, dayCounts: dayCounts, activeDays: activeDays,
      hasNotes: hasNotes, hasHl: hasHl, hasExams: cnt > 0 };
  }
  /* ---------------- کارت‌های خلاصه */
  function kpi(value, label) { return '<div class="ow-kpi"><b>' + esc(value) + '</b><span>' + esc(label) + '</span></div>'; }
  function renderKpis(m) {
    var host = D.getElementById("lsKpis");
    if (!host) return;
    var p = pctOf(m.read, TOTAL_LESSONS), html = "";
    html += kpi(fa(m.read), "دروس خوانده‌شده · " + fa(p) + "٪ از " + fa(TOTAL_LESSONS));
    html += kpi(m.hasNotes ? fa(m.notes) : "بدون داده", "یادداشت‌ها");
    html += kpi(m.hasHl ? fa(m.highlights) : "بدون داده", "هایلایت‌ها");
    html += kpi(m.hasExams ? fa(m.exams.length) : "بدون داده", "آزمون‌های ثبت‌شده");
    html += kpi(m.hasExams ? fa(m.avg) + "٪" : "بدون داده", "میانگین درصد درست");
    html += kpi(m.activeDays ? fa(m.activeDays) : "بدون داده", "روزهای فعال");
    host.innerHTML = html;
  }
  /* ---------------- حلقهٔ پوشش */
  function renderDonut(m) {
    var host = D.getElementById("lsDonut");
    if (!host) return;
    var c = palette(), p = pctOf(m.read, TOTAL_LESSONS);
    var r = 54, circ = 2 * Math.PI * r, on = circ * p / 100;
    var svg = '<svg viewBox="0 0 140 140" width="210" height="210" role="img" aria-label="' +
      esc("پوشش " + fa(p) + " درصد از " + fa(TOTAL_LESSONS) + " درس") + '">' +
      '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + c.track + '" stroke-width="14"></circle>' +
      '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + c.brand + '" stroke-width="14" stroke-linecap="round" ' +
      'stroke-dasharray="' + on.toFixed(2) + ' ' + (circ - on).toFixed(2) + '" transform="rotate(-90 70 70)"></circle>' +
      '<text x="70" y="67" text-anchor="middle" font-size="27" font-weight="800" fill="' + c.brand + '">' + fa(p) + '٪</text>' +
      '<text x="70" y="88" text-anchor="middle" font-size="11" fill="' + c.muted + '">' + fa(m.read) + ' از ' + fa(TOTAL_LESSONS) + '</text></svg>';
    host.innerHTML = svg +
      note("خوانده‌شده " + fa(m.read) + " درس · باقی‌مانده " + fa(Math.max(0, TOTAL_LESSONS - m.read)) + " درس") +
      note("نشان‌شده‌ها (r14:bookmarks): " + fa(m.bookmarks) + " · موقعیت‌های ذخیرهٔ مطالعه (g8:pos): " + fa(m.positions));
  }
  /* ---------------- میله‌های کتاب */
  function renderBars(m) {
    var host = D.getElementById("lsBars");
    if (!host) return;
    if (!m.bookRows.length) { host.innerHTML = empty("هنوز هیچ کتابی با دادهٔ مطالعه پیدا نشد."); return; }
    var c = palette(), rows = m.bookRows.slice(0, 14), i;
    var Wd = 660, labelW = 168, rowH = 30, top = 6, barTop = 8, barH = 15;
    var areaRight = Wd - labelW - 12, maxW = areaRight - 76, max = 1;
    for (i = 0; i < rows.length; i++) max = Math.max(max, rows[i].value);
    var Ht = top * 2 + rows.length * rowH;
    var out = ['<svg viewBox="0 0 ' + Wd + ' ' + Ht + '" width="100%" height="' + Ht + '" role="img" aria-label="نمودار میله‌ای درس‌های خوانده‌شده به تفکیک کتاب">'];
    for (i = 0; i < rows.length; i++) {
      var r = rows[i], y = top + i * rowH;
      var bw = Math.max(3, Math.round(maxW * r.value / max)), bx = areaRight - bw;
      out.push('<text x="' + (Wd - 8) + '" y="' + (y + barTop + 12) + '" text-anchor="start" direction="rtl" font-size="12" fill="' + c.muted + '">' + esc(r.label) + '</text>');
      out.push('<rect x="' + bx + '" y="' + (y + barTop) + '" width="' + bw + '" height="' + barH + '" rx="7" fill="' + c.brand +
        '" fill-opacity="' + (r.active ? "1" : "0.34") + '"><title>' + esc(r.label + " — " + fa(r.value) + " درس خوانده‌شده") + '</title></rect>');
      out.push('<text x="' + (bx - 6) + '" y="' + (y + barTop + 12) + '" text-anchor="end" font-size="11" fill="' + c.brand + '">' + fa(r.value) + '</text>');
    }
    out.push('</svg>');
    var msg = "میله‌ها «دروس خوانده‌شده» هر کتاب را نشان می‌دهند";
    if (rangeDays()) msg += "؛ میله‌های کم‌رنگ در بازهٔ انتخابی هیچ فعالیتی (یادداشت یا جلسهٔ مطالعه) ندارند";
    if (m.bookRows.length > rows.length) msg += " · " + fa(m.bookRows.length - rows.length) + " کتاب دیگر هم هست که جا نشد";
    host.innerHTML = out.join("") + note(msg + ".");
  }
  /* ---------------- نقشهٔ فعالیت ۱۲ هفته */
  function renderHeat(m) {
    var host = D.getElementById("lsHeat"), lg = D.getElementById("lsHeatLegend");
    if (!host) return;
    var c = palette(), today = startOfDay(new Date());
    var pIdx = (today.getDay() + 1) % 7, cols = 12, rows = 7, cell = 18, gap = 4, left = 62, top = 10;
    var width = 330, height = top + rows * (cell + gap) + 4;
    var names = ["ش", "ی", "د", "س", "چ", "پ", "ج"], ops = ["1", "0.34", "0.62", "1"], r, col, d, y, x, key, n, lvl, ws;
    var out = ['<svg viewBox="0 0 ' + width + ' ' + height + '" width="100%" height="' + height + '" role="img" aria-label="نقشهٔ فعالیت دوازده هفتهٔ گذشته">'];
    for (r = 0; r < rows; r++) {
      y = top + r * (cell + gap);
      out.push('<text x="' + (left - 10) + '" y="' + (y + 13) + '" text-anchor="end" font-size="10" fill="' + c.muted + '">' + names[r] + '</text>');
    }
    for (col = 0; col < cols; col++) {
      ws = addDays(addDays(today, -pIdx), -7 * (cols - 1 - col));   /* شنبهٔ آن هفته */
      x = left + (cols - 1 - col) * (cell + gap);                   /* هفتهٔ قدیمی‌تر، راست‌تر */
      for (r = 0; r < rows; r++) {
        d = addDays(ws, r);
        y = top + r * (cell + gap);
        if (d.getTime() > today.getTime()) {
          out.push('<rect x="' + x + '" y="' + y + '" width="' + cell + '" height="' + cell + '" rx="4" fill="' + c.track + '" fill-opacity="0.3"></rect>');
          continue;
        }
        key = dayKey(d); n = num(m.dayCounts[key], 0);
        lvl = n === 0 ? 0 : (n <= 2 ? 1 : (n <= 4 ? 2 : 3));
        out.push('<rect x="' + x + '" y="' + y + '" width="' + cell + '" height="' + cell + '" rx="4" fill="' +
          (lvl === 0 ? c.track : c.brand) + '" fill-opacity="' + ops[lvl] + '" stroke="' + c.border + '" stroke-width="0.6"><title>' +
          esc(faDate(d) + " — " + (n ? fa(n) + " فعالیت" : "بدون فعالیت")) + '</title></rect>');
      }
    }
    out.push('</svg>');
    host.innerHTML = out.join("") + note(m.activeDays ? "روزهای فعال در این بازه: " + fa(m.activeDays) + " روز" : "در این بازه هیچ فعالیتی ثبت نشده است.");
    if (lg) {
      var lbl = ["بی‌فعالیت", "کم (۱ تا ۲)", "متوسط (۳ تا ۴)", "زیاد (۵ و بیشتر)"], h = [], i;
      for (i = 0; i < lbl.length; i++) {
        h.push('<span class="ow-opt"><i style="display:inline-block;inline-size:12px;block-size:12px;border-radius:3px;vertical-align:middle;margin-inline-end:6px;background:' +
          (i === 0 ? c.track : c.brand) + ';opacity:' + ops[i] + '"></i>' + esc(lbl[i]) + '</span>');
      }
      lg.innerHTML = h.join("");
    }
  }
  /* ---------------- خط روند آزمون‌ها */
  function renderLine(m) {
    var host = D.getElementById("lsLine"), pts = [], i, e;
    if (!host) return;
    for (i = 0; i < m.exams.length; i++) {
      e = m.exams[i];
      if (e && e.date && !inRange(e.date)) continue;
      pts.push(e);
    }
    if (!pts.length) {
      host.innerHTML = empty("در این بازه آزمونی ثبت نشده است. نتیجهٔ هر آزمون جزوه‌ها خودکار در کارنامه ذخیره می‌شود.");
      return;
    }
    var c = palette(), last = pts.slice(-12), n = last.length;
    var Wd = 660, Ht = 250, padL = 56, padR = 24, padT = 26, padB = 34;
    var x0 = padL, x1 = Wd - padR, y0 = Ht - padB, y1 = padT;
    var step = n > 1 ? (x1 - x0) / (n - 1) : 0;
    function X(idx) { return n > 1 ? x1 - idx * step : (x0 + x1) / 2; }   /* قدیمی‌ترین، راست */
    function Y(p) { return y0 - (p / 100) * (y0 - y1); }
    var out = ['<svg viewBox="0 0 ' + Wd + ' ' + Ht + '" width="100%" height="' + Ht + '" role="img" aria-label="روند درصد آزمون‌ها">'];
    var gl = [0, 25, 50, 75, 100];
    for (i = 0; i < gl.length; i++) {
      var gy = Y(gl[i]);
      out.push('<line x1="' + x0 + '" y1="' + gy + '" x2="' + x1 + '" y2="' + gy + '" stroke="' + c.border + '" stroke-width="1"' + (gl[i] ? ' stroke-dasharray="4 4"' : '') + '></line>');
      out.push('<text x="' + (x0 - 8) + '" y="' + (gy + 4) + '" text-anchor="end" font-size="10" fill="' + c.muted + '">' + fa(gl[i]) + '</text>');
    }
    var poly = [], sum = 0, px, py, p;
    for (i = 0; i < n; i++) { p = last[i].pct; sum += p; poly.push(X(i).toFixed(1) + "," + Y(p).toFixed(1)); }
    var avg = Math.round(sum / n);
    out.push('<polyline fill="none" stroke="' + c.brand + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="' + poly.join(" ") + '"></polyline>');
    out.push('<line x1="' + x0 + '" y1="' + Y(avg) + '" x2="' + x1 + '" y2="' + Y(avg) + '" stroke="' + c.brand2 + '" stroke-width="1" stroke-dasharray="6 5"></line>');
    for (i = 0; i < n; i++) {
      px = X(i); py = Y(last[i].pct);
      out.push('<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="4" fill="' + c.brand2 + '" stroke="' + c.track + '" stroke-width="1.5"></circle>');
      out.push('<text x="' + px.toFixed(1) + '" y="' + (py - 10) + '" text-anchor="middle" font-size="10" fill="' + c.brand + '">' + fa(last[i].pct) + '</text>');
      out.push('<text x="' + px.toFixed(1) + '" y="' + (y0 + 16) + '" text-anchor="middle" font-size="9" fill="' + c.muted + '">' + fa(i + 1) + '</text>');
    }
    out.push('<text x="' + x1 + '" y="' + (y0 + 30) + '" text-anchor="end" font-size="10" fill="' + c.muted + '">' + esc("قدیمی") + '</text>');
    out.push('<text x="' + x0 + '" y="' + (y0 + 30) + '" text-anchor="start" font-size="10" fill="' + c.muted + '">' + esc("جدید") + '</text></svg>');
    host.innerHTML = out.join("") + note("آزمون‌های این بازه: " + fa(n) + " · میانگین: " + fa(avg) + "٪ (خط‌چین بنفش)");
  }
  /* ---------------- چرخهٔ نمایش */
  var FALLBACK = { read: 0, notes: 0, highlights: 0, positions: 0, bookmarks: 0, exams: [], avg: 0,
    bookRows: [], dayCounts: {}, activeDays: 0, hasNotes: false, hasHl: false, hasExams: false };
  function render() {
    var m, msg, days;
    try { m = readAll(); } catch (e) { m = null; }
    if (!m) m = FALLBACK;
    renderKpis(m); renderDonut(m); renderBars(m); renderHeat(m); renderLine(m);
    msg = D.getElementById("lsMsg");
    if (msg) {
      days = rangeDays();
      msg.textContent = "بازه: " + (days ? fa(days) + " روز گذشته" : "از ابتدا تا امروز") + " · " + faDate(new Date());
    }
  }
  /* ---------------- رویدادها */
  function bindTabs() {
    var host = D.getElementById("lsRange");
    if (!host) return;
    host.addEventListener("click", function (ev) {
      var t = ev.target;
      while (t && t !== host && !(t.getAttribute && t.getAttribute("data-range"))) t = t.parentNode;
      if (!t || t === host || !t.getAttribute("data-range")) return;
      range = t.getAttribute("data-range");
      var btns = host.querySelectorAll("[data-range]"), i;
      for (i = 0; i < btns.length; i++) {
        var on = btns[i] === t;
        btns[i].className = "ow-tab" + (on ? " on" : "");
        btns[i].setAttribute("aria-selected", on ? "true" : "false");
        btns[i].style.background = on ? "var(--brand)" : "";
        btns[i].style.color = on ? "#fff" : "";
      }
      render();
    });
  }
  function bindRefresh() {
    var b = D.getElementById("lsRefresh");
    if (!b) return;
    b.addEventListener("click", function () {
      var old = range;
      range = "all"; render();
      range = old; render();
    });
  }
  function bindTheme() {
    D.addEventListener("click", function (ev) {
      var t = ev.target;
      while (t && t !== D.body && !(t.hasAttribute && t.hasAttribute("data-theme-toggle"))) t = t.parentNode;
      if (!t || t === D.body) return;
      W.setTimeout(function () { try { render(); } catch (e) { } }, 80);
    });
  }
  function boot() {
    try {
      var host = D.getElementById("lsRange");
      if (host) {
        var cur = host.querySelector('[data-range="all"]');
        if (cur) { cur.className = "ow-tab on"; cur.style.background = "var(--brand)"; cur.style.color = "#fff"; }
      }
      bindTabs(); bindRefresh(); bindTheme(); render();
    } catch (e) { /* هیچ خطایی صفحه را نمی‌شکند */ }
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
