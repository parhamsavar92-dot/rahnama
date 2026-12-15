/* ابزار ۱۶ — حضور و غیاب کلاس */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc, S = RT.store("attend");
  var D = S.get({ roster: [], rec: {} });
  var today = new Date().toISOString().slice(0, 10);
  var day = today;

  var MARK = { p: ["حاضر", "#16a34a"], a: ["غایب", "#dc2626"], l: ["تأخیر", "#f59e0b"], e: ["مرخص", "#2563eb"] };

  function save() { S.set(D); }
  function cur() { if (!D.rec[day]) D.rec[day] = {}; return D.rec[day]; }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));align-items:start">' +
      "<div>" +
      '<label class="ow-field"><span>فهرست کلاس (هر خط یک نام)</span>' +
      '<textarea id="atRoster" style="min-block-size:180px" placeholder="علی رضایی\nزهرا محمدی\n…"></textarea></label>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">' +
      '<label class="ow-field"><span>تاریخ</span><input type="date" id="atDay"></label>' +
      '<label class="ow-field"><span>کار با فهرست</span><select id="atAll"><option value="">—</option><option value="p">همه حاضر</option><option value="a">همه غایب</option><option value="clear">پاک‌کردن روز</option></select></label>' +
      "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button type="button" class="ow-btn ow-btn-primary ow-btn-sm" id="atSave">ذخیرهٔ فهرست</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="atCsv">خروجی CSV</button>' +
      "</div>" +
      '<div id="atSum" class="ow-kpis" style="margin-top:12px"></div>' +
      '<h4 style="margin:12px 0 6px;font-size:.95rem">گزارش روزهای گذشته</h4>' +
      '<div id="atHist" style="max-block-size:220px;overflow:auto"></div>' +
      "</div>" +
      "<div>" +
      '<div id="atList" style="display:grid;gap:6px"></div>' +
      "</div></div>";

    function $(i) { return document.getElementById(i); }
    function names() { return D.roster; }

    function renderRoster() {
      $("atRoster").value = D.roster.join("\n");
      var c = cur();
      $("atList").innerHTML = D.roster.length ? D.roster.map(function (n, i) {
        var m = c[i] || "";
        return '<div class="ow-card" style="display:flex;align-items:center;gap:8px;padding:8px 10px">' +
          '<b style="flex:1;font-size:.92rem">' + fa(i + 1) + ". " + esc(n) + "</b>" +
          Object.keys(MARK).map(function (k) {
            var on = m === k;
            return '<button type="button" class="ow-btn ow-btn-sm' + (on ? " ow-btn-primary" : "") + '" data-mk="' + k + '" data-i="' + i +
              '" style="' + (on ? "background:" + MARK[k][1] + ";border-color:" + MARK[k][1] : "") + '">' + MARK[k][0] + "</button>";
          }).join("") + "</div>";
      }).join("") : '<p class="ow-note">فهرست کلاس را در کادر کنار بنویس و «ذخیرهٔ فهرست» را بزن.</p>';
      sum();
    }

    function sum() {
      var c = cur(), n = D.roster.length, t = { p: 0, a: 0, l: 0, e: 0, u: 0 };
      for (var i = 0; i < n; i++) { var m = c[i]; if (m && t[m] != null) t[m]++; else t.u++; }
      $("atSum").innerHTML = [
        ["نفرات", n], ["حاضر", t.p], ["غایب", t.a], ["تأخیر", t.l], ["بی‌نشان", t.u]
      ].map(function (x) { return '<div class="ow-kpi"><b>' + fa(x[1]) + "</b><span>" + esc(x[0]) + "</span></div>"; }).join("");
      hist();
    }

    function hist() {
      var days = Object.keys(D.rec).sort().reverse().slice(0, 20);
      $("atHist").innerHTML = days.length ? days.map(function (d) {
        var c = D.rec[d], p = 0, a = 0;
        for (var k in c) { if (c[k] === "p") p++; if (c[k] === "a") a++; }
        return '<div style="display:flex;gap:8px;padding:6px 0;border-bottom:1px solid #eef0f7">' +
          '<b style="flex:1">' + fa(d) + '</b>' +
          '<span class="ow-note">حاضر ' + fa(p) + " · غایب " + fa(a) + "</span>" +
          '<button type="button" class="ow-btn ow-btn-sm" data-open="' + esc(d) + '">بازکردن</button></div>';
      }).join("") : '<p class="ow-note">هنوز روزی ثبت نشده.</p>';
    }

    $("atList").addEventListener("click", function (e) {
      var b = e.target.closest("[data-mk]"); if (!b) return;
      var i = +b.getAttribute("data-i"), k = b.getAttribute("data-mk"), c = cur();
      c[i] = c[i] === k ? "" : k;
      save(); renderRoster();
    });
    $("atSave").addEventListener("click", function () {
      var list = $("atRoster").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
      var old = D.roster, c = {};
      if (old.length && list.length !== old.length && !confirm("فهرست نام‌ها عوض می‌شود؛ نشانه‌های امروز پاک شود؟")) {
        /* نگه‌داشتن — همان فهرست قبلی */
      } else {
        list.forEach(function (n, i) { if (D.rec[day] && D.rec[day][i] != null) c[i] = D.rec[day][i]; });
        D.rec[day] = c;
      }
      D.roster = list.length ? list : old; save(); renderRoster(); RT.toast("ذخیره شد");
    });
    $("atAll").addEventListener("change", function () {
      var v = this.value; this.value = "";
      if (!v) return;
      var c = cur();
      if (v === "clear") D.rec[day] = {};
      else D.roster.forEach(function (_, i) { c[i] = v; });
      save(); renderRoster();
    });
    $("atDay").addEventListener("change", function () { day = this.value || today; renderRoster(); });
    $("atHist").addEventListener("click", function (e) {
      var b = e.target.closest("[data-open]"); if (!b) return;
      day = b.getAttribute("data-open"); $("atDay").value = day; renderRoster();
    });
    $("atCsv").addEventListener("click", function () {
      var days = Object.keys(D.rec).sort();
      var head = ["نام"].concat(days);
      var rows = D.roster.map(function (n, i) {
        return [n].concat(days.map(function (d) { var m = D.rec[d][i]; return m ? MARK[m][0] : "—"; }));
      });
      var csv = "\ufeff" + [head].concat(rows).map(function (r) {
        return r.map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(",");
      }).join("\n");
      RT.download("hozoor.csv", csv, "text/csv;charset=utf-8");
    });

    $("atDay").value = day;
    renderRoster();
  }

  RT.register({
    id: "attend", name: "حضور و غیاب کلاس", icon: "🗒", cat: "دبیر",
    desc: "فهرست کلاس را یک‌بار بنویس و هر روز با یک کلیک حاضر/غایب/تأخیر/مرخص ثبت کن؛ گزارش روزها و خروجی CSV برای دفتر مدرسه.",
    mount: mount
  });
})();
