/* ابزار ۲۳ — ساعت جهانی و شمارش معکوس */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc, S = RT.store("clock");
  var CITIES = [
    ["تهران", 3.5, "Asia/Tehran"], ["دبی", 4, "Asia/Dubai"], ["استانبول", 3, "Europe/Istanbul"],
    ["لندن", 1, "Europe/London"], ["پاریس", 2, "Europe/Paris"], ["برلین", 2, "Europe/Berlin"],
    ["مسکو", 3, "Europe/Moscow"], ["دهلی", 5.5, "Asia/Kolkata"], ["پکن", 8, "Asia/Shanghai"],
    ["توکیو", 9, "Asia/Tokyo"], ["سیدنی", 11, "Australia/Sydney"], ["نیویورک", -4, "America/New_York"],
    ["لس‌آنجلس", -7, "America/Los_Angeles"], ["سائوپائولو", -3, "America/Sao_Paulo"], ["قاهره", 3, "Africa/Cairo"]
  ];
  var D = S.get({ picked: ["تهران", "لندن", "نیویورک", "توکیو"], target: "" });
  var tick = null;

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));align-items:start">' +
      "<div>" +
      '<h4 style="margin:0 0 8px;font-size:.95rem">ساعت شهرها</h4>' +
      '<div id="ckGrid" class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"></div>' +
      '<h4 style="margin:16px 0 8px;font-size:.95rem">شهرها را انتخاب کن</h4>' +
      '<div id="ckPick" style="display:flex;gap:6px;flex-wrap:wrap"></div>' +
      "</div>" +
      "<div>" +
      '<h4 style="margin:0 0 8px;font-size:.95rem">شمارش معکوس</h4>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px">' +
      '<label class="ow-field"><span>تاریخ</span><input type="date" id="ckD"></label>' +
      '<label class="ow-field"><span>ساعت</span><input type="time" id="ckT" value="08:00"></label>' +
      "</div>" +
      '<label class="ow-field" style="margin-top:8px"><span>عنوان</span><input id="ckN" placeholder="مثلاً: امتحان ریاضی"></label>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button type="button" class="ow-btn ow-btn-primary ow-btn-sm" id="ckSet">ثبت شمارش معکوس</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="ckClr">پاک‌کردن</button>' +
      "</div>" +
      '<div id="ckOut" style="margin-top:12px"></div>' +
      "</div></div>";

    function $(i) { return document.getElementById(i); }
    function tz(c) {
      try {
        return new Date().toLocaleTimeString("fa-IR", { timeZone: c[2], hour: "2-digit", minute: "2-digit", second: "2-digit" });
      } catch (e) { return "—"; }
    }
    function dayOf(c) {
      try { return new Date().toLocaleDateString("fa-IR", { timeZone: c[2], weekday: "long" }); } catch (e) { return ""; }
    }
    function paint() {
      $("ckGrid").innerHTML = D.picked.map(function (n) {
        var c = CITIES.filter(function (x) { return x[0] === n; })[0];
        if (!c) return "";
        var off = c[1] - 3.5;
        return '<div class="ow-card" style="text-align:center;padding:12px">' +
          '<b style="font-size:.9rem">' + esc(n) + "</b>" +
          '<div style="font-size:1.25rem;font-weight:800;margin:4px 0" dir="ltr">' + esc(tz(c)) + "</div>" +
          '<div class="ow-note" style="font-size:.74rem">' + esc(dayOf(c)) + " · " +
          (off === 0 ? "هم‌زمان با تهران" : (off > 0 ? fa(off) + " ساعت جلوتر" : fa(Math.abs(off)) + " ساعت عقب‌تر")) + "</div></div>";
      }).join("");
      $("ckPick").innerHTML = CITIES.map(function (c) {
        var on = D.picked.indexOf(c[0]) > -1;
        return '<button type="button" class="ow-btn ow-btn-sm' + (on ? " ow-btn-primary" : "") + '" data-c="' + esc(c[0]) + '">' + esc(c[0]) + "</button>";
      }).join("");
      countdown();
    }
    function countdown() {
      if (!D.target) { $("ckOut").innerHTML = '<p class="ow-note">شمارش معکوسی ثبت نشده.</p>'; return; }
      var t = new Date(D.target).getTime() - Date.now();
      if (isNaN(t)) return;
      var past = t < 0; t = Math.abs(t);
      var d = Math.floor(t / 864e5), h = Math.floor(t % 864e5 / 36e5), m = Math.floor(t % 36e5 / 6e4), s = Math.floor(t % 6e4 / 1000);
      var pct = 0;
      $("ckOut").innerHTML = '<div class="ow-card" style="text-align:center">' +
        '<b style="font-size:.95rem">' + esc(D.n || "رویداد") + "</b>" +
        '<div style="display:flex;gap:8px;justify-content:center;margin-top:8px;flex-wrap:wrap">' +
        [[d, "روز"], [h, "ساعت"], [m, "دقیقه"], [s, "ثانیه"]].map(function (x) {
          return '<div class="ow-kpi" style="min-inline-size:74px"><b>' + fa(x[0]) + "</b><span>" + x[1] + "</span></div>";
        }).join("") + "</div>" +
        '<p class="ow-note" style="margin-top:8px;font-size:.78rem">' + (past ? "این زمان گذشته است." : "زمان باقی‌مانده تا " + esc(D.target.replace("T", " ساعت "))) + "</p></div>";
      if (past) $("ckOut").innerHTML += "";
    }

    $("ckPick").addEventListener("click", function (e) {
      var b = e.target.closest("[data-c]"); if (!b) return;
      var n = b.getAttribute("data-c"), i = D.picked.indexOf(n);
      if (i > -1) D.picked.splice(i, 1); else D.picked.push(n);
      S.set(D); paint();
    });
    $("ckSet").addEventListener("click", function () {
      var d = $("ckD").value, t = $("ckT").value || "08:00";
      if (!d) return RT.toast("تاریخ را بگذار", true);
      D.target = d + "T" + t + ":00"; D.n = $("ckN").value.trim() || "رویداد";
      S.set(D); countdown(); RT.toast("ثبت شد");
    });
    $("ckClr").addEventListener("click", function () { D.target = ""; S.set(D); countdown(); });

    if (D.target) { $("ckD").value = D.target.slice(0, 10); $("ckT").value = D.target.slice(11, 16); }
    else { var tm = new Date(); tm.setDate(tm.getDate() + 3); $("ckD").value = tm.toISOString().slice(0, 10); }
    $("ckN").value = D.n || "";
    paint();
    if (tick) clearInterval(tick);
    tick = setInterval(function () {
      var g = $("ckGrid");
      if (!g) { clearInterval(tick); tick = null; return; }
      D.picked.forEach(function (n) {
        var c = CITIES.filter(function (x) { return x[0] === n; })[0];
        if (!c) return;
        var i = D.picked.indexOf(n);
        var box = g.children[i];
        if (box && box.children[1]) box.children[1].textContent = tz(c);
      });
      countdown();
    }, 1000);
  }

  RT.register({
    id: "clock", name: "ساعت جهانی و شمارش معکوس", icon: "🕰", cat: "کار و زندگی",
    desc: "ساعت پانزده شهر جهان با اختلاف ساعت با تهران، و شمارش معکوس روز/ساعت/دقیقه/ثانیه تا امتحان یا رویداد.",
    mount: mount
  });
})();
