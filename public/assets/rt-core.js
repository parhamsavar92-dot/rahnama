/* ==========================================================================
   رهنما — هستهٔ مرکز ابزارها (rt-core.js)
   --------------------------------------------------------------------------
   هر ابزار یک فایل مستقل است که خودش را این‌جا ثبت می‌کند:

     window.RT.register({ id, name, icon, desc, cat, mount(el) });

   این هسته کارت‌ها، جست‌وجو، دسته‌بندی، شمارنده و میزبان اجرای ابزار را
   می‌سازد. چون اسکریپت‌ها با defer و به‌ترتیب اجرا می‌شوند، رندر را به
   DOMContentLoaded می‌سپاریم تا همهٔ ابزارها پیش از ساخت فهرست ثبت شده باشند.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  W.RT = W.RT || { tools: [], register: function (t) { if (t && t.id) this.tools.push(t); } };
  if (W.RT.__core) return;
  W.RT.__core = true;

  /* ==========================================================================
     ابزارهای کمکی مشترک — همهٔ ابزارها از همین‌ها استفاده می‌کنند تا کد
     تکراری نشود. (fa، esc، store، copy، download، toast، table، fields)
     ========================================================================== */
  function store(ns) {
    var K = "rt:" + ns;
    return {
      get: function (d) { try { var r = localStorage.getItem(K); return r == null ? d : JSON.parse(r); } catch (e) { return d; } },
      set: function (v) { try { localStorage.setItem(K, JSON.stringify(v)); return true; } catch (e) { return false; } },
      clear: function () { try { localStorage.removeItem(K); } catch (e) { } }
    };
  }
  function copy(t, done) {
    try {
      navigator.clipboard.writeText(t).then(function () { done && done(true); }, function () { done && done(false); });
    } catch (e) { done && done(false); }
  }
  function download(name, text, mime) {
    var b = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    var a = D.createElement("a");
    a.href = URL.createObjectURL(b); a.download = name;
    (D.body || D.documentElement).appendChild(a); a.click();
    a.parentNode.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  }
  /* پیام کوتاه پایین صفحه */
  var toastEl = null, toastT = null;
  function toast(m, bad) {
    try {
      if (!toastEl) {
        toastEl = D.createElement("div");
        toastEl.setAttribute("role", "status");
        toastEl.style.cssText = "position:fixed;inset-block-end:22px;inset-inline-start:50%;transform:translateX(50%);" +
          "z-index:9997;padding:10px 18px;border-radius:999px;font-size:.86rem;font-weight:600;color:#fff;" +
          "background:rgba(20,22,40,.93);transition:opacity .25s ease;pointer-events:none;max-inline-size:90vw;text-align:center";
        (D.body || D.documentElement).appendChild(toastEl);
      }
      toastEl.style.background = bad ? "rgba(180,32,32,.95)" : "rgba(20,22,40,.93)";
      toastEl.textContent = m; toastEl.style.opacity = "1";
      if (toastT) clearTimeout(toastT);
      toastT = setTimeout(function () { toastEl.style.opacity = "0"; }, 2400);
    } catch (e) { }
  }
  /* جدول ساده از سرستون‌ها و ردیف‌ها */
  function table(cols, rows) {
    return '<div style="overflow:auto"><table style="inline-size:100%"><thead><tr>' +
      cols.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") +
      "</tr></thead><tbody>" +
      (rows.length ? rows.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + (c == null ? "" : c) + "</td>"; }).join("") + "</tr>";
      }).join("") : '<tr><td colspan="' + cols.length + '" class="ow-note">چیزی ثبت نشده.</td></tr>') +
      "</tbody></table></div>";
  }
  /* کادر ورودی استاندارد */
  function field(id, label, extra) {
    return '<label class="ow-field"><span>' + esc(label) + "</span><input id=\"" + esc(id) + '" ' + (extra || "") + "></label>";
  }

  W.RT.fa = fa; W.RT.esc = esc; W.RT.store = store; W.RT.copy = copy;
  W.RT.download = download; W.RT.toast = toast; W.RT.table = table; W.RT.field = field;
  W.RT.dig = function (t) { return W.RP ? W.RP.toDigits(t) : t; };
  W.RT.beep = function (hz, ms) {
    try {
      var AC = new (W.AudioContext || W.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = "sine"; o.frequency.value = hz || 660;
      g.gain.setValueAtTime(0.0001, AC.currentTime);
      g.gain.exponentialRampToValueAtTime(0.12, AC.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + (ms || 300) / 1000);
      o.connect(g); g.connect(AC.destination);
      o.start(); o.stop(AC.currentTime + (ms || 300) / 1000 + 0.02);
    } catch (e) { }
  };

  var Q = "", CAT = "all", OPEN = "";

  function cats() {
    var m = {};
    W.RT.tools.forEach(function (t) { m[t.cat || "سایر"] = 1; });
    return Object.keys(m);
  }

  function matches(t) {
    if (CAT !== "all" && (t.cat || "سایر") !== CAT) return false;
    if (!Q) return true;
    var hay = [t.name, t.desc, t.cat, t.id].join(" ").toLowerCase();
    return hay.indexOf(Q.toLowerCase()) > -1;
  }

  function render() {
    var host = D.getElementById("rtHost");
    if (!host) return;
    var tools = W.RT.tools.slice();

    /* نوار بالا: شمارنده، جست‌وجو، دسته‌ها */
    var kpis = [
      ["ابزار", tools.length],
      ["دسته", cats().length]
    ].map(function (x) {
      return '<div class="ow-kpi"><b>' + fa(x[1]) + "</b><span>" + x[0] + "</span></div>";
    }).join("");

    host.innerHTML =
      '<div class="ow-kpis" style="margin-bottom:12px">' + kpis + "</div>" +
      '<div class="ow-card" style="margin-bottom:14px">' +
      '  <label class="ow-field"><span>جست‌وجوی ابزار</span>' +
      '  <input type="search" id="rtQ" placeholder="مثلاً: معدل، آزمون، فرمول، یادداشت…" value="' + esc(Q) + '"></label>' +
      '  <div id="rtCats" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"></div>' +
      "</div>" +
      '<div id="rtGrid" class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))"></div>' +
      '<div id="rtPanel" hidden style="margin-top:16px">' +
      '  <div class="ow-card">' +
      '    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
      '      <h2 id="rtTitle" style="margin:0;font-size:1.15rem"></h2>' +
      '      <span class="ow-badge" id="rtCat"></span>' +
      '      <span style="flex:1"></span>' +
      '      <button type="button" class="ow-btn ow-btn-sm" id="rtClose">✕ بستن ابزار</button>' +
      "    </div>" +
      '    <div id="rtBody" style="margin-top:12px"></div>' +
      "  </div>" +
      "</div>";

    var catsBox = D.getElementById("rtCats");
    var all = ["all"].concat(cats());
    catsBox.innerHTML = all.map(function (c) {
      var on = CAT === c;
      return '<button type="button" class="ow-btn ow-btn-sm' + (on ? " ow-btn-primary" : "") +
        '" data-cat="' + esc(c) + '">' + (c === "all" ? "همه" : esc(c)) + "</button>";
    }).join("");

    catsBox.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-cat]") : null;
      if (!b) return;
      CAT = b.getAttribute("data-cat");
      render();
    });

    var qi = D.getElementById("rtQ");
    qi.addEventListener("input", function () {
      Q = qi.value;
      paintGrid();
    });

    D.getElementById("rtClose").addEventListener("click", function () {
      OPEN = "";
      D.getElementById("rtPanel").hidden = true;
      paintGrid();
    });

    paintGrid();

    /* جست‌وجو با Ctrl+K کل سایت را به این کادر می‌آورد */
    D.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        var el = D.getElementById("rtQ");
        if (el) { e.preventDefault(); el.focus(); el.select(); }
      }
    });
  }

  function paintGrid() {
    var grid = D.getElementById("rtGrid");
    if (!grid) return;
    var list = W.RT.tools.filter(matches);
    if (!list.length) {
      grid.innerHTML = '<div class="ow-card"><p class="ow-note">ابزاری با این جست‌وجو پیدا نشد.</p></div>';
      return;
    }
    grid.innerHTML = list.map(function (t) {
      return '<div class="ow-card" data-tool="' + esc(t.id) + '">' +
        '<div style="display:flex;align-items:center;gap:10px">' +
        '<span style="font-size:1.6rem">' + esc(t.icon || "🧰") + "</span>" +
        "<div><b>" + esc(t.name) + '</b><div class="ow-note" style="font-size:.76rem">' + esc(t.cat || "") + "</div></div>" +
        "</div>" +
        '<p class="ow-note" style="margin:10px 0 12px;line-height:1.95">' + esc(t.desc || "") + "</p>" +
        '<button type="button" class="ow-btn ow-btn-sm ow-btn-primary" data-open="' + esc(t.id) + '">باز کردن</button>' +
        "</div>";
    }).join("");

    grid.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-open]") : null;
      if (!b) return;
      open(b.getAttribute("data-open"));
    });
  }

  function open(id) {
    var t = W.RT.tools.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    OPEN = id;
    var panel = D.getElementById("rtPanel");
    D.getElementById("rtTitle").textContent = (t.icon || "") + " " + t.name;
    D.getElementById("rtCat").textContent = t.cat || "";
    var body = D.getElementById("rtBody");
    body.innerHTML = "";
    try {
      t.mount(body);
    } catch (err) {
      body.innerHTML = '<p class="ow-note" style="color:#dc2626">این ابزار اجرا نشد: ' + esc(err && err.message || err) + "</p>";
    }
    panel.hidden = false;
    try { panel.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { panel.scrollIntoView(); }
  }

  function boot() {
    render();
    /* اگر ابزاری با تأخیر ثبت شد، فهرست را تازه کن */
    var n = W.RT.tools.length;
    var tries = 0;
    var t = setInterval(function () {
      if (W.RT.tools.length !== n) { n = W.RT.tools.length; render(); }
      if (++tries > 10) clearInterval(t);
    }, 400);
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();
