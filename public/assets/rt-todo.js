/* ابزار ۱۹ — فهرست کارها با اولویت */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc, S = RT.store("todo");
  var P = { hi: ["فوری", "#dc2626"], md: ["معمولی", "#f59e0b"], lo: ["بعداً", "#16a34a"] };
  var D = S.get({ items: [], filter: "open" });
  function save() { S.set(D); }
  function id() { return "t" + Date.now() + Math.random().toString(36).slice(2, 5); }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));align-items:start">' +
      "<div>" +
      '<label class="ow-field"><span>کار تازه</span><input id="tdT" placeholder="مثلاً: مرور فصل ۳ علوم"></label>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px">' +
      '<label class="ow-field"><span>اولویت</span><select id="tdP"><option value="hi">فوری</option><option value="md" selected>معمولی</option><option value="lo">بعداً</option></select></label>' +
      '<label class="ow-field"><span>مهلت</span><input type="date" id="tdD"></label>' +
      '<label class="ow-field"><span>دسته</span><select id="tdC"><option>درس</option><option>تکلیف</option><option>امتحان</option><option>شخصی</option><option>خانه</option></select></label>' +
      "</div>" +
      '<button type="button" class="ow-btn ow-btn-primary ow-btn-sm" id="tdAdd" style="margin-top:10px">افزودن</button>' +
      '<div id="tdStats" class="ow-kpis" style="margin-top:12px"></div>' +
      '<div id="tdRing" style="margin-top:10px"></div>' +
      "</div>" +
      "<div>" +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px" id="tdFilters"></div>' +
      '<div id="tdList" style="display:grid;gap:6px"></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button type="button" class="ow-btn ow-btn-sm" id="tdDl">پشتیبان</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="tdDone" style="color:#dc2626">پاک‌کردن انجام‌شده‌ها</button>' +
      "</div></div></div>";

    function $(i) { return document.getElementById(i); }
    function days(u) { return Math.round((new Date(u + "T00:00:00") - new Date(new Date().toISOString().slice(0, 10) + "T00:00:00")) / 864e5); }

    function paint() {
      var open = D.items.filter(function (i) { return !i.done; }).length;
      var over = D.items.filter(function (i) { return !i.done && i.due && days(i.due) < 0; }).length;
      var todayN = D.items.filter(function (i) { return !i.done && i.due && days(i.due) === 0; }).length;
      var done = D.items.length - open;
      $("tdStats").innerHTML = [
        ["باز", open], ["امروز", todayN], ["گذشته", over], ["انجام‌شده", done]
      ].map(function (x) { return '<div class="ow-kpi"><b>' + fa(x[1]) + "</b><span>" + esc(x[0]) + "</span></div>"; }).join("");

      var pct = D.items.length ? done / D.items.length : 0, R = 46, C = 2 * Math.PI * R;
      $("tdRing").innerHTML = '<div class="ow-card" style="display:flex;align-items:center;gap:14px">' +
        '<svg viewBox="0 0 110 110" style="inline-size:96px;flex:0 0 auto" role="img" aria-label="درصد انجام">' +
        '<circle cx="55" cy="55" r="' + R + '" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="10"></circle>' +
        '<circle cx="55" cy="55" r="' + R + '" fill="none" stroke="var(--brand,#6d5efc)" stroke-width="10" stroke-linecap="round"' +
        ' stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - pct)).toFixed(1) + '" transform="rotate(-90 55 55)"></circle>' +
        '<text x="55" y="61" text-anchor="middle" font-size="20" font-weight="700" fill="currentColor">' + fa(Math.round(pct * 100)) + "٪</text></svg>" +
        '<div><b style="font-size:.95rem">پیشرفت کلی</b><p class="ow-note" style="margin:4px 0 0">' + fa(done) + " از " + fa(D.items.length) + " کار انجام شده.</p></div></div>";

      var F = [["open", "باز"], ["today", "امروز"], ["over", "گذشته"], ["all", "همه"], ["done", "انجام‌شده"]];
      $("tdFilters").innerHTML = F.map(function (f) {
        return '<button type="button" class="ow-btn ow-btn-sm' + (D.filter === f[0] ? " ow-btn-primary" : "") + '" data-f="' + f[0] + '">' + f[1] + "</button>";
      }).join("");

      var list = D.items.slice().filter(function (i) {
        if (D.filter === "open") return !i.done;
        if (D.filter === "done") return i.done;
        if (D.filter === "today") return !i.done && i.due && days(i.due) === 0;
        if (D.filter === "over") return !i.done && i.due && days(i.due) < 0;
        return true;
      }).sort(function (a, b) {
        if (a.done !== b.done) return a.done ? 1 : -1;
        var o = { hi: 0, md: 1, lo: 2 };
        if (o[a.p] !== o[b.p]) return o[a.p] - o[b.p];
        return (a.due || "9999") < (b.due || "9999") ? -1 : 1;
      });

      $("tdList").innerHTML = list.length ? list.map(function (i) {
        var dl = i.due ? days(i.due) : null;
        var lbl = dl == null ? "" : dl < 0 ? "گذشته " + fa(Math.abs(dl)) + " روز" : dl === 0 ? "امروز" : fa(dl) + " روز مانده";
        var col = dl == null ? "" : dl < 0 ? "#dc2626" : dl === 0 ? "#f59e0b" : "#16a34a";
        return '<div class="ow-card" style="display:flex;align-items:center;gap:10px;padding:9px 11px' + (i.done ? ";opacity:.55" : "") + '">' +
          '<span style="inline-size:9px;block-size:9px;border-radius:50%;background:' + P[i.p][1] + ';flex:0 0 auto"></span>' +
          '<div style="flex:1"><b style="font-size:.93rem;' + (i.done ? "text-decoration:line-through" : "") + '">' + esc(i.t) + "</b>" +
          '<div class="ow-note" style="font-size:.76rem">' + esc(i.c) + (lbl ? " · <span style=\"color:" + col + "\">" + esc(lbl) + "</span>" : "") + "</div></div>" +
          '<button type="button" class="ow-btn ow-btn-sm" data-tg="' + esc(i.id) + '">' + (i.done ? "↩" : "✓") + "</button>" +
          '<button type="button" class="ow-btn ow-btn-sm" data-ed="' + esc(i.id) + '">✏️</button>' +
          '<button type="button" class="ow-btn ow-btn-sm" data-rm="' + esc(i.id) + '" style="color:#dc2626">✕</button></div>';
      }).join("") : '<p class="ow-note">چیزی در این نمایش نیست.</p>';
    }

    $("tdAdd").addEventListener("click", function () {
      var t = $("tdT").value.trim();
      if (!t) return RT.toast("متن کار را بنویس", true);
      D.items.push({ id: id(), t: t, p: $("tdP").value, due: $("tdD").value || "", c: $("tdC").value, done: false, at: Date.now() });
      $("tdT").value = ""; $("tdD").value = ""; save(); paint(); RT.toast("افزوده شد");
    });
    $("tdT").addEventListener("keydown", function (e) { if (e.key === "Enter") $("tdAdd").click(); });
    $("tdFilters").addEventListener("click", function (e) {
      var b = e.target.closest("[data-f]"); if (!b) return;
      D.filter = b.getAttribute("data-f"); save(); paint();
    });
    $("tdList").addEventListener("click", function (e) {
      var g = e.target.closest("[data-tg]"), r = e.target.closest("[data-rm]"), ed = e.target.closest("[data-ed]");
      if (g) { var it = D.items.filter(function (x) { return x.id === g.getAttribute("data-tg"); })[0]; if (it) { it.done = !it.done; if (it.done) RT.beep(760, 200); } save(); return paint(); }
      if (r) { D.items = D.items.filter(function (x) { return x.id !== r.getAttribute("data-rm"); }); save(); return paint(); }
      if (ed) {
        var i2 = D.items.filter(function (x) { return x.id === ed.getAttribute("data-ed"); })[0]; if (!i2) return;
        var t2 = prompt("متن کار:", i2.t); if (t2 != null) i2.t = t2.trim() || i2.t;
        save(); paint();
      }
    });
    $("tdDone").addEventListener("click", function () {
      if (!confirm("کارهای انجام‌شده پاک شود؟")) return;
      D.items = D.items.filter(function (i) { return !i.done; }); save(); paint();
    });
    $("tdDl").addEventListener("click", function () {
      RT.download("kars.txt", D.items.map(function (i) {
        return (i.done ? "[✓] " : "[ ] ") + "(" + P[i.p][0] + ") " + i.t + (i.due ? " — مهلت " + i.due : "") + " — " + i.c;
      }).join("\n"));
    });
    paint();
  }

  RT.register({
    id: "todo", name: "فهرست کارها با اولویت", icon: "✅", cat: "کار و زندگی",
    desc: "کار روزانه و تکلیف‌ها با اولویت، مهلت و دسته؛ نمایش‌های باز/امروز/گذشته، حلقهٔ پیشرفت و پشتیبان متنی.",
    mount: mount
  });
})();
