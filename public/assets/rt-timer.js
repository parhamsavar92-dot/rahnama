/* ابزار ۹ — تایمر تمرکز (پومودورو) و زمان‌سنج */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc, S = RT.store("timer");
  var CFG = S.get({ work: 25, brk: 5, long: 15, every: 4, ring: true });
  var st = { mode: "work", left: CFG.work * 60, run: false, done: 0, total: 0, t0: 0, id: null, log: S.get({ log: [] }).log || [] };

  function mmss(s) {
    s = Math.max(0, Math.round(s));
    return fa(("0" + Math.floor(s / 60)).slice(-2)) + ":" + fa(("0" + (s % 60)).slice(-2));
  }
  function ring(p, txt, sub) {
    var R = 78, C = 2 * Math.PI * R;
    return '<svg viewBox="0 0 190 190" style="inline-size:190px;block-size:190px" role="img" aria-label="پیشرفت تایمر">' +
      '<circle cx="95" cy="95" r="' + R + '" fill="none" stroke="currentColor" stroke-opacity=".14" stroke-width="12"></circle>' +
      '<circle cx="95" cy="95" r="' + R + '" fill="none" stroke="var(--brand,#6d5efc)" stroke-width="12" stroke-linecap="round"' +
      ' stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - p)).toFixed(1) + '"' +
      ' transform="rotate(-90 95 95)" style="transition:stroke-dashoffset .3s linear"></circle>' +
      '<text x="95" y="92" text-anchor="middle" font-size="30" font-weight="700" fill="currentColor">' + txt + "</text>" +
      '<text x="95" y="116" text-anchor="middle" font-size="12" fill="currentColor" fill-opacity=".65">' + sub + "</text>" +
      "</svg>";
  }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(230px,1fr));align-items:start">' +
      "<div style=\"text-align:center;display:grid;place-items:center;gap:10px\" id=\"tmFace\"></div>" +
      "<div>" +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px">' +
      RT.field("tmWork", "تمرکز (دقیقه)", 'type="number" min="5" max="90" value="' + CFG.work + '"') +
      RT.field("tmBrk", "استراحت (دقیقه)", 'type="number" min="1" max="30" value="' + CFG.brk + '"') +
      RT.field("tmLong", "استراحت بلند (دقیقه)", 'type="number" min="5" max="45" value="' + CFG.long + '"') +
      RT.field("tmEvery", "هر چند دوره استراحت بلند", 'type="number" min="2" max="8" value="' + CFG.every + '"') +
      "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
      '<button type="button" class="ow-btn ow-btn-primary ow-btn-sm" id="tmGo">شروع</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="tmSkip">رد کردن مرحله</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="tmSave">ثبت در دفتر مطالعه</button>' +
      "</div>" +
      '<p class="ow-note" style="margin-top:10px">در پایان هر مرحله، صدای کوتاه و اعلان مرورگر (اگر روشن باشد) می‌آید. با بستن ابزار تایمر می‌ایستد.</p>' +
      '<h4 style="margin:14px 0 6px;font-size:.95rem">دفتر امروز</h4>' +
      '<div id="tmLog"></div>' +
      "</div></div>";

    function cfg() {
      CFG.work = +$("tmWork").value || 25; CFG.brk = +$("tmBrk").value || 5;
      CFG.long = +$("tmLong").value || 15; CFG.every = +$("tmEvery").value || 4;
      S.set(CFG);
    }
    function $ (id) { return document.getElementById(id); }

    function face() {
      var dur = (st.mode === "work" ? CFG.work : st.mode === "brk" ? CFG.brk : CFG.long) * 60;
      var p = dur ? 1 - st.left / dur : 0;
      var sub = st.mode === "work" ? "تمرکز" : "استراحت";
      $("tmFace").innerHTML = ring(Math.min(1, Math.max(0, p)), mmss(st.left), sub) +
        '<div class="ow-note">دوره‌های کامل‌شده: <b>' + fa(st.done) + "</b> · امروز: <b>" + fa(minToday()) + " دقیقه</b></div>";
      $("tmGo").textContent = st.run ? "توقف" : "شروع";
    }
    function minToday() {
      var d = new Date().toISOString().slice(0, 10);
      return st.log.filter(function (x) { return x.d === d; }).reduce(function (a, x) { return a + x.m; }, 0);
    }
    function logRender() {
      var d = new Date().toISOString().slice(0, 10);
      var rows = st.log.filter(function (x) { return x.d === d; }).slice(-8).reverse();
      $("tmLog").innerHTML = rows.length
        ? rows.map(function (x) { return '<div class="ow-note">' + fa(x.m) + " دقیقه — " + esc(x.at) + "</div>"; }).join("")
        : '<p class="ow-note">امروز چیزی ثبت نشده.</p>';
    }

    function tick() {
      st.left -= 1;
      if (st.left <= 0) return finish();
      face();
    }
    function finish() {
      clearInterval(st.id); st.id = null; st.run = false;
      RT.beep(760, 420);
      try {
        if (window.RP && RP.get("announce")) RP.notify(st.mode === "work" ? "پایان تمرکز" : "پایان استراحت", "وقتش رسید — رهنما");
      } catch (e) { }
      if (st.mode === "work") {
        st.done++;
        var m = CFG.work;
        st.log.push({ d: new Date().toISOString().slice(0, 10), m: m, at: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }) });
        S.set({ log: st.log.slice(-400) });
        next(st.done % CFG.every === 0 ? "long" : "brk");
      } else next("work");
      logRender();
    }
    function next(mode) { st.mode = mode; st.left = (mode === "work" ? CFG.work : mode === "brk" ? CFG.brk : CFG.long) * 60; face(); }

    $("tmGo").addEventListener("click", function () {
      if (st.run) { clearInterval(st.id); st.id = null; st.run = false; face(); return; }
      cfg(); st.run = true;
      if (!st.left) next(st.mode);
      st.id = setInterval(tick, 1000);
      face();
    });
    $("tmSkip").addEventListener("click", function () { if (st.id) clearInterval(st.id); st.id = null; st.run = false; next(st.mode === "work" ? "brk" : "work"); });
    $("tmSave").addEventListener("click", function () {
      var m = +prompt("چند دقیقه مطالعه را ثبت کنم؟", String(CFG.work));
      if (!m || m <= 0) return;
      st.log.push({ d: new Date().toISOString().slice(0, 10), m: m, at: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }) });
      S.set({ log: st.log.slice(-400) }); logRender(); face(); RT.toast("ثبت شد");
    });

    face(); logRender();
  }

  RT.register({
    id: "timer", name: "تایمر تمرکز (پومودورو)", icon: "⏱", cat: "مطالعه",
    desc: "دوره‌های تمرکز و استراحت با حلقهٔ پیشرفت، صدای پایان و دفتر مطالعهٔ روزانه. بیست‌وپنج دقیقه تمرکز، پنج دقیقه نفس.",
    mount: mount
  });
})();
