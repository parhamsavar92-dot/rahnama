/* رهنما — تحلیل و پیشبینی نمره (lab-insight.js) v1.0
   پنج محور مهارتی + نمرهٔ ۲۰ با فرمول آشکار + نمودار راداری و روند زمانی + خروجی PNG.
   هر خواندن localStorage و هر JSON.parse داخل try/catch است؛ هیچ دادهای بیرون فرستاده نمیشود. */
(function () {
  'use strict';
  var TOTAL = 645;                                                      /* کل درسهای سایت */
  var W = { acc: 0.30, cov: 0.22, note: 0.15, cons: 0.13, vol: 0.20 };   /* وزن محورها در نمره */

  /* ---------- ابزارهای ایمن ---------- */
  function lsRaw(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsJSON(k) { try { var r = lsRaw(k); return (r === null || r === '') ? null : JSON.parse(r); } catch (e) { return null; } }
  function lsKeys(p) { var o = []; try { for (var i = 0; i < window.localStorage.length; i++) { var k = window.localStorage.key(i); if (k && k.indexOf(p) === 0) o.push(k); } } catch (e) {} return o; }
  function toArr(v) { if (v === null || v === undefined) return []; if (Array.isArray(v)) return v; if (typeof v === 'object') { try { return Object.keys(v).map(function (k) { return v[k]; }); } catch (e) { return []; } } return []; }
  function num(x) { var n = typeof x === 'string' ? parseFloat(x) : x; return (typeof n === 'number' && isFinite(n)) ? n : null; }
  function str(v) { if (typeof v === 'string') return v.trim(); if (typeof v === 'number') return String(v); if (v && typeof v === 'object') return str(v.title || v.name || v.subject || ''); return ''; }
  function truthy(v) { if (v === null || v === undefined || v === false || v === 0 || v === '') return false; if (Array.isArray(v)) return v.length > 0; if (typeof v === 'object') { try { return Object.keys(v).length > 0; } catch (e) { return true; } } return true; }
  function avg(a) { var s = 0, i; for (i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : 0; }
  var DN = ['date', 'at', 'ts', 'time', 'createdAt', 'updatedAt', 'last', 'day', 'when', 'd'];
  function pickDate(v, dep) {
    dep = dep || 0;
    if (v === null || v === undefined) return null;
    if (typeof v === 'number' && isFinite(v)) return v > 1e11 ? new Date(v) : (v > 1e9 ? new Date(v * 1000) : null);
    if (typeof v === 'string') { var m = v.match(/(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/); if (!m) return null; var d = new Date(m[0].replace(' ', 'T')); return isNaN(d.getTime()) ? null : d; }
    if (typeof v === 'object' && dep < 2) { for (var i = 0; i < DN.length; i++) { if (v[DN[i]] !== undefined) { var r = pickDate(v[DN[i]], dep + 1); if (r) return r; } } }
    return null;
  }
  function dayKey(d) { try { return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); } catch (e) { return null; } }
  function fa(digits) { return String(digits).replace(/[0-9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[+d]; }); }
  function faNum(v, dec) { if (v === null || v === undefined || !isFinite(v)) return '—'; var p = Math.pow(10, dec || 0); return fa(String(Math.round(v * p) / p).replace('.', '٫')); }
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cssVar(names, fb) {
    try {
      var cs = window.getComputedStyle(document.documentElement);
      for (var i = 0; i < names.length; i++) { var v = (cs.getPropertyValue(names[i]) || '').trim(); if (v && v.indexOf('var(') < 0 && v.indexOf('color-mix(') < 0 && v !== 'initial') return v; }
    } catch (e) {}
    return fb;
  }
  /* رنگها با متغیرهای CSS سایت خوانده میشوند تا حالت روز و شب درست باشد */
  var C = function () {
    return {
      grid: cssVar(['--border', '--border-strong'], '#e3e6f2'), text: cssVar(['--text'], '#1b1d2b'),
      muted: cssVar(['--muted'], '#6b7190'), acc: cssVar(['--accent', '--brand'], '#6d5efc'),
      surf: cssVar(['--surface'], '#ffffff'), ok: cssVar(['--ok'], '#16a34a'),
      warn: cssVar(['--warn'], '#d97706'), err: cssVar(['--err'], '#dc2626')
    };
  };
  var byId = function (id) { return document.getElementById(id); };

  /* ---------- خواندن دادهٔ محلی ---------- */
  function collect() {
    var d = { reads: [], notes: [], hls: [], exams: [], sessions: [], marks: [], bookmarks: [] };
    function gather(p, b) { lsKeys(p).forEach(function (k) { var v = lsJSON(k); if (v === null) v = lsRaw(k); if (truthy(v)) b.push({ date: pickDate(v) }); }); }
    gather('g8:read:', d.reads); gather('g8:notes:', d.notes); gather('g8:hl:', d.hls);
    toArr(lsJSON('r14:bookmarks')).forEach(function (b) { d.bookmarks.push({ date: pickDate(b) }); });

    var ex = lsJSON('g8:exams'), list = [];
    if (Array.isArray(ex)) list = ex;
    else if (ex && typeof ex === 'object') list = Array.isArray(ex.attempts) ? ex.attempts : (Array.isArray(ex.list) ? ex.list : toArr(ex));
    list.forEach(function (e) {
      var s = { date: pickDate(e), subject: '', total: null, correct: null, percent: null };
      if (typeof e === 'number') s.percent = e <= 20 ? e * 5 : e;
      else if (e && typeof e === 'object') {
        s.subject = str(e.subject || e.book || e.lesson || e.chapter || e.title || e.name);
        s.total = num(e.total); if (s.total === null) s.total = num(e.count); if (s.total === null) s.total = num(e.q);
        if (s.total === null && Array.isArray(e.questions)) s.total = e.questions.length;
        s.correct = num(e.correct); if (s.correct === null) s.correct = num(e.right); if (s.correct === null && s.total !== null) s.correct = num(e.score);
        s.percent = num(e.percent); if (s.percent === null) s.percent = num(e.pct);
        if (s.percent === null && e.score20 !== undefined) { var v20 = num(e.score20); if (v20 !== null) s.percent = v20 * 5; }
        if (s.percent === null && s.correct !== null && s.total) s.percent = (s.correct / s.total) * 100;
        if (s.correct === null && s.percent !== null && s.total) s.correct = (s.percent / 100) * s.total;
      }
      if (s.percent !== null) s.percent = Math.max(0, Math.min(100, s.percent));
      d.exams.push(s);
    });

    toArr(lsJSON('g8:marks')).forEach(function (m) {
      var pct = null, subj = '', dt = pickDate(m);
      if (typeof m === 'number') pct = m <= 20 ? m * 5 : m;
      else if (m && typeof m === 'object') {
        subj = str(m.subject || m.book || m.title || m.lesson);
        var sc = num(m.score); if (sc === null) sc = num(m.mark); if (sc === null) sc = num(m.value);
        var tt = num(m.total); if (tt === null) tt = num(m.outOf);
        if (sc !== null) pct = tt ? (sc / tt) * 100 : (sc <= 20 ? sc * 5 : sc);
        if (pct === null) { var pp = num(m.percent); if (pp !== null) pct = pp; }
      }
      if (pct !== null) d.marks.push({ date: dt, subject: subj, percent: Math.max(0, Math.min(100, pct)) });
    });

    toArr(lsJSON('lab:sessions')).forEach(function (s) {
      if (!s || typeof s !== 'object') return;                                    /* lab:sessions = [{date, minutes, subject}] */
      var mn = num(s.minutes); if (mn === null) mn = num(s.min);
      d.sessions.push({ date: pickDate(s), subject: str(s.subject), minutes: mn || 0 });
    });
    return d;
  }
  function slice(d, limit) {
    function f(l) { return (limit === null || limit === undefined) ? l : l.filter(function (x) { return !x.date || x.date.getTime() <= limit; }); }
    return { reads: f(d.reads), notes: f(d.notes), hls: f(d.hls), exams: f(d.exams), sessions: f(d.sessions), marks: f(d.marks), bookmarks: f(d.bookmarks) };
  }

  /* ---------- پنج محور ---------- */
  function analyse(s) {
    var readCount = s.reads.length, noteCount = s.notes.length;
    var answered = 0, correct = 0, percents = [], subjects = {};
    s.exams.forEach(function (e) {
      if (e.total) { answered += e.total; correct += (e.correct || 0); }
      if (e.percent !== null) {
        percents.push(e.percent);
        if (e.subject) { if (!subjects[e.subject]) subjects[e.subject] = { sum: 0, n: 0 }; subjects[e.subject].sum += e.percent; subjects[e.subject].n++; }
      }
    });
    var acc = null, how = '';
    if (answered > 0 && percents.length) { acc = (correct / answered) * 100; how = 'sum'; }
    else if (percents.length) { acc = avg(percents); how = 'pct'; }
    if (acc === null && s.marks.length) { var mp = s.marks.map(function (m) { return m.percent; }); if (mp.length) { acc = avg(mp); how = 'mark'; } }
    if (acc !== null) acc = Math.max(0, Math.min(100, acc));
    var weak = null;
    Object.keys(subjects).forEach(function (k) { var v = subjects[k].sum / subjects[k].n; if (weak === null || v < weak.v) weak = { name: k, v: v, n: subjects[k].n }; });

    var dayMap = {}, add = function (l) { l.forEach(function (x) { if (!x.date) return; var k = dayKey(x.date); if (k && !dayMap[k]) dayMap[k] = 1; }); };
    add(s.reads); add(s.notes); add(s.hls); add(s.exams); add(s.sessions); add(s.marks); add(s.bookmarks);
    var days = Object.keys(dayMap).length;
    var minutes = s.sessions.reduce(function (a, x) { return a + (x.minutes || 0); }, 0);
    var examCount = s.exams.length, sessCount = s.sessions.length, volume = examCount * 2 + sessCount + minutes / 30;

    var cov = Math.min(100, (readCount / TOTAL) * 100);
    var note = readCount > 0 ? Math.min(100, (noteCount / readCount) * 100) : Math.min(100, (noteCount / 10) * 100);
    var cons = Math.min(100, (days / 14) * 100);
    var vol = Math.min(100, (volume / 30) * 100);
    var accRaw = how === 'sum' ? ('درست: ' + faNum(correct) + ' از ' + faNum(answered)) : (how === 'pct' ? ('میانگین ' + faNum(percents.length) + ' آزمون') : (how === 'mark' ? ('میانگین ' + faNum(s.marks.length) + ' نمرهٔ کارنامه') : 'آزمونی ثبت نشده'));

    var axes = [
      { key: 'acc', label: 'دقت آزمون', short: 'دقت', value: acc, w: W.acc, raw: accRaw,
        formula: 'دقت = (مجموع پاسخهای درست ÷ مجموع کل سؤالها) × ۱۰۰ · اگر کل سؤالها ثبت نشده باشد: میانگین درصد آزمونها · در نبود آزمون: میانگین نمرهٔ کارنامه' },
      { key: 'cov', label: 'پوشش درسها', short: 'پوشش', value: cov, w: W.cov, raw: 'خواندهشده: ' + faNum(readCount) + ' درس از ' + faNum(TOTAL),
        formula: 'پوشش = (تعداد درسهای خواندهشده ÷ ' + faNum(TOTAL) + ') × ۱۰۰' },
      { key: 'note', label: 'یادداشتبرداری', short: 'یادداشت', value: note, w: W.note,
        raw: 'یادداشت: ' + faNum(noteCount) + ' · درس خواندهشده: ' + faNum(readCount),
        formula: 'یادداشت = (درسهای دارای یادداشت ÷ درسهای خواندهشده) × ۱۰۰ · اگر هنوز درسی خوانده نشده باشد: (تعداد یادداشت ÷ ۱۰) × ۱۰۰' },
      { key: 'cons', label: 'استمرار', short: 'استمرار', value: cons, w: W.cons, raw: 'روزهای متمایز فعالیت: ' + faNum(days),
        formula: 'استمرار = کمینه(۱۰۰، (روزهای متمایز فعالیت ÷ ۱۴) × ۱۰۰) · روزها از تاریخ درسها، یادداشتها، آزمونها، نشانشدهها و جلسههای تمرین' },
      { key: 'vol', label: 'حجم تمرین', short: 'تمرین', value: vol, w: W.vol,
        raw: 'آزمون: ' + faNum(examCount) + ' · جلسه: ' + faNum(sessCount) + ' · دقیقه: ' + faNum(minutes),
        formula: 'حجم تمرین = کمینه(۱۰۰، ((تعداد آزمون × ۲ + تعداد جلسهها + مجموع دقیقهها ÷ ۳۰) ÷ ۳۰) × ۱۰۰)' }
    ];
    var meta = { readCount: readCount, noteCount: noteCount, examCount: examCount, sessCount: sessCount, minutes: minutes, days: days, weak: weak };
    return { axes: axes, meta: meta };
  }
  function scoreOf(axes) {
    var S = 0, steps = [];
    axes.forEach(function (a) { var v = a.value === null ? 0 : a.value; S += a.w * v; steps.push({ a: a, v: v, part: a.w * v }); });
    return { S: S, score20: Math.max(0, Math.min(20, S / 5)), steps: steps };   /* نمره = مجموع وزنی × ۲۰ ÷ ۱۰۰ */
  }

  /* ---------- نمودار راداری (SVG دستنویس) ---------- */
  function radarSvg(axes) {
    var W0 = 360, H0 = 320, cx = 180, cy = 160, R = 100, n = axes.length, c = C();
    function pt(i, r) { var a = (-90 + i * (360 / n)) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }
    var p = ['<svg xmlns="http://www.w3.org/2000/svg" id="liSvg" viewBox="0 0 ' + W0 + ' ' + H0 + '" width="' + W0 + '" height="' + H0 + '" role="img" aria-label="نمودار راداری پنج محور مهارتی">'];
    p.push('<title>نمودار راداری پنج محور مهارتی رهنما</title><desc>محورها: دقت آزمون، پوشش درسها، یادداشتبرداری، استمرار، حجم تمرین</desc>');
    p.push('<rect x="0" y="0" width="' + W0 + '" height="' + H0 + '" rx="18" fill="' + c.surf + '"/>');
    [0.25, 0.5, 0.75, 1].forEach(function (f) {
      var pts = [], i, q;
      for (i = 0; i < n; i++) { q = pt(i, R * f); pts.push(q[0].toFixed(1) + ',' + q[1].toFixed(1)); }
      p.push('<polygon points="' + pts.join(' ') + '" fill="none" stroke="' + c.grid + '" stroke-width="1"/>');
    });
    var poly = [], dots = [], i, q, v, dd;
    for (i = 0; i < n; i++) {
      q = pt(i, R);
      p.push('<line x1="' + cx + '" y1="' + cy + '" x2="' + q[0].toFixed(1) + '" y2="' + q[1].toFixed(1) + '" stroke="' + c.grid + '" stroke-width="1"/>');
      v = (axes[i].value === null ? 0 : axes[i].value) / 100;
      dd = pt(i, Math.max(8, R * v));
      poly.push(dd[0].toFixed(1) + ',' + dd[1].toFixed(1));
      dots.push('<circle cx="' + dd[0].toFixed(1) + '" cy="' + dd[1].toFixed(1) + '" r="3.6" fill="' + c.acc + '"/>');
    }
    p.push('<polygon points="' + poly.join(' ') + '" fill="' + c.acc + '" fill-opacity="0.22" stroke="' + c.acc + '" stroke-width="2"/>' + dots.join(''));
    axes.forEach(function (a, i) {
      var l = pt(i, R + 30);
      p.push('<text x="' + l[0].toFixed(1) + '" y="' + (l[1] - 2).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="600" fill="' + c.text + '">' + a.short + '</text>');
      p.push('<text x="' + l[0].toFixed(1) + '" y="' + (l[1] + 13).toFixed(1) + '" text-anchor="middle" font-size="10" fill="' + c.muted + '">' + (a.value === null ? 'بدون داده' : faNum(a.value) + '٪') + '</text>');
    });
    p.push('<circle cx="' + cx + '" cy="' + cy + '" r="2" fill="' + c.muted + '"/></svg>');
    return p.join('');
  }

  /* ---------- روند نمره در زمان ---------- */
  function trendPoints(d) {
    var stamps = {};
    [d.reads, d.notes, d.hls, d.exams, d.sessions, d.marks, d.bookmarks].forEach(function (l) {
      (l || []).forEach(function (x) { if (x.date) { var k = dayKey(x.date); if (k && !stamps[k]) stamps[k] = x.date.getTime(); } });
    });
    return Object.keys(stamps).sort(function (a, b) { return stamps[a] - stamps[b]; }).map(function (k) {
      return { key: k, score: scoreOf(analyse(slice(d, stamps[k])).axes).score20 };   /* نمرهٔ تجمعی تا پایان همان روز */
    });
  }
  function sparkSvg(pts) {
    var W0 = 360, H0 = 112, pad = 30, top = 14, bot = 32, n = pts.length, inner = H0 - top - bot, c = C();
    function x(i) { return pad + (n === 1 ? (W0 - 2 * pad) / 2 : i * (W0 - 2 * pad) / (n - 1)); }
    function y(v) { return top + (1 - v / 20) * inner; }
    var p = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W0 + ' ' + H0 + '" width="' + W0 + '" height="' + H0 + '" role="img" aria-label="نمودار روند نمره در زمان"><title>روند نمرهٔ سنجیدهشده در زمان</title>'];
    p.push('<rect x="0" y="0" width="' + W0 + '" height="' + H0 + '" rx="14" fill="' + c.surf + '"/>');
    [0, 10, 20].forEach(function (v) {
      p.push('<line x1="' + pad + '" y1="' + y(v).toFixed(1) + '" x2="' + (W0 - pad) + '" y2="' + y(v).toFixed(1) + '" stroke="' + c.grid + '" stroke-width="1"' + (v ? ' stroke-dasharray="4 4"' : '') + '/>');
      p.push('<text x="' + (W0 - pad + 3) + '" y="' + (y(v) + 3).toFixed(1) + '" font-size="9" fill="' + c.muted + '">' + faNum(v) + '</text>');
    });
    var co = pts.map(function (q, i) { return [x(i), y(q.score)]; });
    p.push('<polyline points="' + co.map(function (cc) { return cc[0].toFixed(1) + ',' + cc[1].toFixed(1); }).join(' ') + '" fill="none" stroke="' + c.acc + '" stroke-width="2.4" stroke-linejoin="round"/>');
    co.forEach(function (cc) { p.push('<circle cx="' + cc[0].toFixed(1) + '" cy="' + cc[1].toFixed(1) + '" r="3" fill="' + c.acc + '"/>'); });
    p.push('<text x="' + pad + '" y="' + (H0 - 10) + '" font-size="10" text-anchor="start" fill="' + c.text + '">نخستین: ' + faNum(pts[0].score, 1) + ' از ۲۰ — ' + fa(pts[0].key) + '</text>');
    p.push('<text x="' + (W0 - pad) + '" y="' + (H0 - 10) + '" font-size="10" text-anchor="end" fill="' + c.text + '">آخرین: ' + faNum(pts[n - 1].score, 1) + ' از ۲۰ — ' + fa(pts[n - 1].key) + '</text></svg>');
    return p.join('');
  }

  /* ---------- سه اقدام با بیشترین اثر ---------- */
  function recommend(a, meta) {
    var val = a.value === null ? 0 : a.value, body, links;
    if (a.key === 'acc') {
      body = meta.weak
        ? 'کمترین دقت تو در مبحث «' + esc(meta.weak.name) + '» است (' + faNum(meta.weak.v) + '٪ در ' + faNum(meta.weak.n) + ' آزمون). همین را هدف بگیر: ده سؤال مشابه از همان فصل کار کن، بعد آزمون همان فصل را دوباره بزن.'
        : 'هنوز آزمون مبحثداری ثبت نشده تا نقطهٔ ضعف پیدا شود. با آزمونهای کوتاه فصلبهفصل، دقت قابل تحلیل میشود.';
      links = [{ h: 'exam.html', t: 'زدن آزمون هدفمند' }, { h: 'exam-bank.html', t: 'بانک نمونهسؤال' }];
    } else if (a.key === 'cov') {
      body = 'از ' + faNum(TOTAL) + ' درس سایت تنها ' + faNum(meta.readCount) + ' درس خوانده شده (' + faNum(val) + '٪). هر روز دو جزوهٔ خواندهنشده را باز کن و همان روز تمامش کن.';
      links = [{ h: 'jozve.html', t: 'فهرست جزوهها' }, { h: 'lab-plan.html', t: 'برنامهٔ تمرین' }];
    } else if (a.key === 'note') {
      body = 'برای ' + faNum(meta.readCount) + ' درس خواندهشده فقط ' + faNum(meta.noteCount) + ' یادداشت داری (' + faNum(val) + '٪). قانون یکخطی: بعد از هر درس سه خط یادداشت بنویس و همان را در فلشکارت مرور کن.';
      links = [{ h: 'flashcards.html', t: 'ساخت فلشکارت' }, { h: 'jozve.html', t: 'بازگشت به جزوه' }];
    } else if (a.key === 'cons') {
      body = 'فعالیت تو در ' + faNum(meta.days) + ' روز متمایز بوده (' + faNum(val) + '٪ از هدف ۱۴ روز). یک برنامهٔ ۱۴ روزه بساز و هدف اول را «سه روز پیوسته» بگذار؛ استمرار بیشترین اثر را روی نمرهٔ پایانی دارد.';
      links = [{ h: 'lab-plan.html', t: 'برنامهٔ ۱۴ روزه' }, { h: 'dashboard.html', t: 'داشبورد روزانه' }];
    } else {
      body = faNum(meta.examCount) + ' آزمون و ' + faNum(meta.sessCount) + ' جلسهٔ تمرین (' + faNum(meta.minutes) + ' دقیقه) ثبت شده (' + faNum(val) + '٪ از هدف). هفتهای دو آزمون کوتاه و سه جلسهٔ تمرین حجم لازم را میسازد.';
      links = [{ h: 'exam-bank.html', t: 'تمرین سؤالمحور' }, { h: 'lab-plan.html', t: 'برنامهٔ تمرین' }];
    }
    return { body: body, links: links };
  }

  /* ---------- نمایش ---------- */
  var REDUCE = false;
  try { REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
  if (REDUCE) {
    var styleEl = document.createElement('style');
    styleEl.textContent = '.ow-card,.ow-kpi,.ow-btn,#liBody *{transition:none!important;animation:none!important}';
    (document.head || document.documentElement).appendChild(styleEl);
  }
  function msg(kind, text) {
    var el = byId('liMsg'); if (!el) return;
    var c = C();
    el.hidden = false; el.textContent = text;
    el.style.borderColor = kind === 'err' ? c.err : (kind === 'ok' ? c.ok : c.grid);
  }
  function kpi(v, t) { return '<div class="ow-kpi"><b>' + v + '</b><span>' + t + '</span></div>'; }

  function renderEmpty() {
    if (byId('liBody')) byId('liBody').hidden = true;
    if (byId('liEmpty')) byId('liEmpty').hidden = false;
    var items = [
      { h: 'jozve.html', t: 'خواندن درس', d: 'هر جزوهای را که باز کنی و تا پایان بخوانی، بهعنوان درس خواندهشده ثبت میشود و محور پوشش را بالا میبرد.' },
      { h: 'exam.html', t: 'زدن آزمون', d: 'هر آزمون دقت و حجم تمرین را میسازد و مبحث ضعیف را لو میدهد.' },
      { h: 'jozve.html', t: 'نوشتن یادداشت', d: 'یادداشت روی هر درس، محور یادداشتبرداری را پر میکند و بعد در فلشکارت مرور میشود.' }
    ];
    if (byId('liEmptyList')) byId('liEmptyList').innerHTML = items.map(function (i) {
      return '<a class="ow-opt" href="' + i.h + '" aria-label="' + i.t + '"><b>' + i.t + '</b><br><span>' + i.d + '</span></a>';
    }).join('');
    var sv = byId('liSavePng');
    if (sv) { sv.disabled = true; sv.setAttribute('aria-disabled', 'true'); }
    msg('', 'هیچ دادهای پیدا نشد؛ اول یکی از کارهای بالا را انجام بده.');
  }

  function render(d) {
    var a = analyse(slice(d, null)), axes = a.axes, meta = a.meta, sc = scoreOf(axes), c = C();
    var enough = meta.examCount >= 3;
    if (byId('liEmpty')) byId('liEmpty').hidden = true;
    if (byId('liBody')) byId('liBody').hidden = false;
    if (byId('liSavePng')) { byId('liSavePng').disabled = false; byId('liSavePng').removeAttribute('aria-disabled'); }

    if (byId('liKpis')) byId('liKpis').innerHTML = kpi(faNum(meta.readCount) + ' / ' + faNum(TOTAL), 'درس خواندهشده') +
      kpi(faNum(meta.examCount), 'آزمون ثبتشده') + kpi(faNum(meta.noteCount), 'یادداشت') + kpi(faNum(meta.sessCount), 'جلسهٔ تمرین') + kpi(faNum(meta.days), 'روز فعال');

    if (byId('liRadar')) byId('liRadar').innerHTML = radarSvg(axes);
    if (byId('liRadarNote')) byId('liRadarNote').textContent = 'محورها از ۰ تا ۱۰۰٪ مقیاس شدهاند. ' +
      (enough ? 'دادهٔ آزمون برای برآورد معنادار کافی است.' : 'هنوز داده کم است؛ ارقام این نمودار نشانهاند، نه حکم.');

    if (byId('liTable')) byId('liTable').innerHTML =
      '<label class="ow-f"><span>کل درسهای سایت</span><output>' + faNum(TOTAL) + '</output></label>' +
      '<div style="overflow:auto"><table border="1" cellpadding="6" style="width:100%;border-collapse:collapse;font-size:.92em">' +
      '<thead><tr><th>محور</th><th>مقدار خام</th><th>مقدار نرمالشده</th><th>فرمول دقیق</th></tr></thead><tbody>' +
      axes.map(function (x) { return '<tr><td><b>' + x.label + '</b></td><td>' + esc(x.raw) + '</td><td>' + faNum(x.value) + '٪</td><td>' + x.formula + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="ow-note">مقدار نرمالشده بین ۰ و ۱۰۰ است و با همان فرمولی که در ستون آخر آمده از دادهٔ همین مرورگر ساخته میشود؛ هیچ عدد پنهانی در کار نیست.</p>';

    if (byId('liScore')) byId('liScore').innerHTML =
      '<div class="ow-kpis">' + kpi('<span style="' + (enough ? '' : 'opacity:.42;filter:grayscale(1)') + '">' + faNum(sc.score20, 1) + '</span>', 'نمرهٔ سنجیدهشده از ۲۰') + '</div>' +
      (enough ? '' : '<div class="ow-msg" style="border-color:' + c.warn + '">داده کافی نیست — با کمتر از ۳ آزمون این عدد را نمرهٔ واقعی در نظر نگیر.</div>') +
      '<p><b>وزنها (جمع = ۱):</b> دقت ۰٫۳۰ · پوشش ۰٫۲۲ · حجم تمرین ۰٫۲۰ · یادداشت ۰٫۱۵ · استمرار ۰٫۱۳</p><ol>' +
      sc.steps.map(function (s) { return '<li><b>' + s.a.label + '</b>: ' + faNum(s.a.w, 2) + ' × ' + faNum(s.v) + '٪ = ' + faNum(s.part, 1) + '</li>'; }).join('') +
      '</ol><p>مجموع وزنی = ' + faNum(sc.S, 1) + ' ⟶ نمره = ' + faNum(sc.S, 1) + ' × ۲۰ ÷ ۱۰۰ = <b>' + faNum(sc.score20, 1) + '</b> از ۲۰</p>' +
      '<p class="ow-note">محوری که داده ندارد با مقدار صفر شمرده میشود؛ پس نمره در روزهای اول عمداً پایین میماند.</p>';

    var ranked = axes.slice().sort(function (p, q) { return (p.value === null ? 0 : p.value) - (q.value === null ? 0 : q.value); }).slice(0, 3);
    if (byId('liActs')) byId('liActs').innerHTML = ranked.map(function (x, i) {
      var r = recommend(x, meta);
      return '<div class="ow-card" style="margin-bottom:10px"><div class="ow-row"><span class="ow-badge">اقدام ' + faNum(i + 1) + '</span>' +
        '<span class="ow-opt">' + x.label + ': ' + faNum(x.value) + '٪</span></div><p>' + r.body + '</p><div class="ow-acts">' +
        r.links.map(function (l) { return '<a class="ow-btn sm" href="' + l.h + '" aria-label="' + l.t + '">' + l.t + '</a>'; }).join('') + '</div></div>';
    }).join('') + '<p class="ow-note">ترتیب از کمترین مقدار محور به بیشترین است؛ سه محور پایینتر بیشترین اثر را روی نمره دارند.</p>';

    var pts = trendPoints(d);
    if (byId('liTrend')) byId('liTrend').innerHTML = pts.length >= 2 ? sparkSvg(pts) :
      '<p class="ow-msg">برای رسم روند حداقل دو روز فعالیت تاریخدار لازم است؛ الان ' + faNum(pts.length) + ' روز داریم.</p>';
    if (byId('liTrendNote')) byId('liTrendNote').textContent = pts.length >= 2
      ? 'هر نقطه، نمرهٔ سنجیدهشده با همهٔ دادهٔ تا پایان همان روز است (از ' + fa(pts[0].key) + ' تا ' + fa(pts[pts.length - 1].key) + ').'
      : 'تاریخها از درسهای خواندهشده، آزمونها، یادداشتها، نشانشدهها و جلسههای تمرین خوانده میشود.';
  }

  /* ---------- ذخیره بهعنوان تصویر (PNG) ---------- */
  function exportPng() {
    var svg = byId('liSvg'), src;
    if (!svg) { msg('err', 'گام ۱ (ساخت SVG) ناموفق: نموداری برای ذخیره وجود ندارد.'); return; }
    try {
      var xml = new XMLSerializer().serializeToString(svg);
      if (xml.indexOf('xmlns=') < 0) xml = xml.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
      src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    } catch (e1) { msg('err', 'گام ۱ (ساخت SVG) ناموفق: ' + (e1 && e1.message ? e1.message : 'خطای نامشخص')); return; }
    var img = new Image();
    img.onload = function () {
      var cv, ctx;
      try {
        cv = document.createElement('canvas'); cv.width = 720; cv.height = 640;
        ctx = cv.getContext('2d');
        if (!ctx) throw new Error('زمینهٔ دوبعدی بوم در دسترس نیست');
        ctx.fillStyle = cssVar(['--surface'], '#ffffff');
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
      } catch (e2) { msg('err', 'گام ۳ (رسم روی بوم) ناموفق: ' + (e2 && e2.message ? e2.message : 'خطای نامشخص')); return; }
      try {
        if (typeof cv.toBlob !== 'function') throw new Error('toBlob در این مرورگر پشتیبانی نمیشود');
        cv.toBlob(function (blob) {
          if (!blob) { msg('err', 'گام ۴ (خروجی PNG) ناموفق: فایل تصویری ساخته نشد.'); return; }
          var url = null;
          try {
            url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url; a.download = 'rahnama-nomre-tahlil.png';
            document.body.appendChild(a); a.click(); a.remove();
          } catch (e3) { msg('err', 'گام ۴ (خروجی PNG) ناموفق: ' + (e3 && e3.message ? e3.message : 'خطای دانلود')); return; }
          msg('ok', 'تصویر ذخیره شد: rahnama-nomre-tahlil.png');
          try { setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e4) {} }, 5000); } catch (e4) {}
        }, 'image/png');
      } catch (e5) { msg('err', 'گام ۴ (خروجی PNG) ناموفق: ' + (e5 && e5.message ? e5.message : 'خطای نامشخص')); }
    };
    img.onerror = function () { msg('err', 'گام ۲ (تبدیل SVG به تصویر) ناموفق: مرورگر نتوانست نمودار را به تصویر تبدیل کند.'); };
    try { img.src = src; } catch (e6) { msg('err', 'گام ۲ (بارگذاری تصویر) ناموفق: ' + (e6 && e6.message ? e6.message : 'خطای نامشخص')); }
  }

  /* ---------- راهاندازی ---------- */
  function load(silent) {
    try {
      var d = collect();
      var total = d.reads.length + d.notes.length + d.exams.length + d.sessions.length + d.hls.length + d.marks.length;
      if (!total) { renderEmpty(); return; }
      render(d);
      if (!silent) msg('ok', 'داده از حافظهٔ مرورگر بازخوانی شد.');
    } catch (e) {
      msg('err', 'تحلیل داده ناموفق بود؛ صفحه دستنخورده ماند. (' + (e && e.message ? e.message : 'خطای نامشخص') + ')');
    }
  }
  function boot() {
    var r = byId('liReload'), p = byId('liSavePng');
    if (r) r.addEventListener('click', function () { load(false); });
    if (p) p.addEventListener('click', function () { exportPng(); });
    load(true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
