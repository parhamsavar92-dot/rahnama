/* رهنما — ابزار محاسبهٔ معدل (client-side) */
(function () {
  if (!window.RT || typeof window.RT.register !== "function") return;
  var KEY = "rt:gpa";
  var DEFAULTS = [
    { name: "ریاضی", grade: "", coef: 3 },
    { name: "علوم", grade: "", coef: 2 },
    { name: "فارسی", grade: "", coef: 2 },
    { name: "عربی", grade: "", coef: 1 },
    { name: "انگلیسی", grade: "", coef: 2 },
    { name: "مطالعات اجتماعی", grade: "", coef: 1 }
  ];
  function fa(n) {
    if (n === null || n === undefined || n === "" || isNaN(n)) return "—";
    var s = (Math.round(Number(n) * 100) / 100).toString();
    return s.replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }).replace(/\./g, "٫");
  }
  function num(v) {
    if (v === null || v === undefined || v === "") return NaN;
    var s = String(v).trim();
    if (s === "") return NaN;
    s = s.replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); })
         .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
         .replace(/٫/g, ".").replace(/,/g, ".").trim();
    return s === "" ? NaN : Number(s);
  }
  function colorFor(a) {
    if (a >= 18) return "#16a34a";
    if (a >= 15) return "#2563eb";
    if (a >= 12) return "#ea580c";
    return "#dc2626";
  }
  function blank() { return { name: "", grade: "", coef: 1 }; }
  function copy(x) { return { name: x.name, grade: x.grade, coef: x.coef }; }

  window.RT.register({
    id: "gpa", name: "محاسبهٔ معدل", icon: "🧮",
    desc: "معدل با ضریب هر درس + معدل لازم برای رسیدن به هدف", cat: "محاسبات",
    mount: function (el) {
      if (!window.RT) return;
      var rows = [], target = "";
      try {
        var d = JSON.parse(window.localStorage.getItem(KEY) || "null");
        if (d && Object.prototype.toString.call(d.rows) === "[object Array]") {
          rows = d.rows.map(function (r) { return { name: r.name || "", grade: r.grade, coef: r.coef }; });
        }
        target = d && d.target != null ? String(d.target) : "";
      } catch (e) { rows = []; }
      if (!rows.length) rows = [blank(), blank(), blank()];
      el.innerHTML = [
        '<div class="ow-card">',
        '<div class="ow-actions" style="flex-wrap:wrap;gap:8px">',
        '<button class="ow-btn ow-btn-sm" type="button" data-act="add">افزودن درس</button>',
        '<button class="ow-btn ow-btn-sm" type="button" data-act="add6">افزودن ۶ درس رایج</button>',
        '<button class="ow-btn ow-btn-sm" type="button" data-act="reset">پاک‌کردن</button>',
        '<button class="ow-btn ow-btn-sm ow-btn-primary" type="button" data-act="print">چاپ</button>',
        '</div>',
        '<div data-rows style="margin-top:10px"></div>',
        '<div class="ow-field" style="margin-top:10px">',
        '<label for="rt-gpa-target">معدل هدف (از ۲۰)</label>',
        '<input id="rt-gpa-target" data-target type="number" min="0" max="20" step="0.25" style="max-width:140px" placeholder="مثلاً ۱۸">',
        '</div>',
        '<div data-hint class="ow-badge" style="margin-top:10px;display:inline-block"></div>',
        '<div data-msg class="ow-msg" style="margin-top:8px"></div>',
        '<div data-stats class="ow-note" style="margin-top:8px"></div>',
        '</div>'
      ].join("");
      var rowsBox = el.querySelector("[data-rows]"), hintBox = el.querySelector("[data-hint]");
      var msgBox = el.querySelector("[data-msg]"), statsBox = el.querySelector("[data-stats]");
      var targetInput = el.querySelector("[data-target]");
      targetInput.value = target;

      function rowEl(r) {
        var d = document.createElement("div");
        d.className = "ow-field";
        d.setAttribute("data-row", "");
        d.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px";
        d.innerHTML = '<input type="text" data-k="name" placeholder="نام درس" style="flex:1 1 150px;min-width:120px" aria-label="نام درس">' +
          '<input type="number" data-k="grade" min="0" max="20" step="0.25" placeholder="نمره" style="width:88px" aria-label="نمره (۰ تا ۲۰)">' +
          '<input type="number" data-k="coef" min="0" step="1" placeholder="ضریب" style="width:78px" aria-label="ضریب درس">' +
          '<button class="ow-btn ow-btn-sm" type="button" data-del aria-label="حذف درس">حذف</button>';
        d.querySelector('[data-k="name"]').value = r.name || "";
        d.querySelector('[data-k="grade"]').value = (r.grade === "" || r.grade == null) ? "" : r.grade;
        d.querySelector('[data-k="coef"]').value = (r.coef === "" || r.coef == null) ? "" : r.coef;
        return d;
      }
      function metrics() {
        var gs = 0, gc = 0, ss = 0, count = 0, hi = null, lo = null, rc = 0, rem = 0;
        rows.forEach(function (r) {
          var c = num(r.coef); if (isNaN(c) || c <= 0) c = 1;
          var g = num(r.grade);
          if (isNaN(g)) { rc += c; rem++; return; }
          if (g < 0) g = 0; if (g > 20) g = 20;
          gs += g * c; gc += c; ss += g; count++;
          if (hi === null || g > hi) hi = g;
          if (lo === null || g < lo) lo = g;
        });
        return { wAvg: gc ? gs / gc : NaN, sAvg: count ? ss / count : NaN, hi: hi, lo: lo, count: count, rem: rem, gc: gc, gs: gs, rc: rc };
      }
      function update() {
        var m = metrics();
        var avg = isNaN(m.wAvg) ? m.sAvg : m.wAvg;
        if (isNaN(avg)) {
          hintBox.textContent = "معدل: —";
          hintBox.style.color = "#64748b"; hintBox.style.borderColor = "#cbd5e1"; hintBox.style.background = "transparent";
        } else {
          var c = colorFor(avg);
          hintBox.textContent = "معدل وزنی: " + fa(avg) + (m.gc ? "" : " (میانگین ساده)");
          hintBox.style.color = c; hintBox.style.borderColor = c; hintBox.style.background = c + "1a";
        }
        statsBox.textContent = "معدل ساده: " + fa(m.sAvg) + " • بیشترین: " + fa(m.hi) + " • کمترین: " + fa(m.lo) +
          " • دروس نمره‌دار: " + fa(m.count) + " • بدون نمره: " + fa(m.rem) + " • جمع ضرایب نمره‌دار: " + fa(m.gc);
        var t = num(targetInput.value);
        if (isNaN(t)) {
          msgBox.textContent = "برای حالت هدف، معدل هدف را وارد کنید تا معدل لازم در درس‌های باقی‌مانده محاسبه شود.";
        } else {
          if (t < 0) t = 0; if (t > 20) t = 20;
          if (m.count === 0 && m.rem === 0) {
            msgBox.textContent = "هنوز درسی وارد نشده است.";
          } else if (m.rem === 0) {
            msgBox.textContent = m.wAvg >= t
              ? "همهٔ درس‌ها نمره دارند و معدل فعلی " + fa(m.wAvg) + " از هدف " + fa(t) + " بالاتر است."
              : "همهٔ درس‌ها نمره دارند؛ امکان جبران نیست (معدل فعلی " + fa(m.wAvg) + " و هدف " + fa(t) + ").";
          } else {
            var need = (t * (m.gc + m.rc) - m.gs) / m.rc;
            if (need <= 0) {
              msgBox.textContent = "هدف تضمین شده است: در " + fa(m.rem) + " درس باقی‌مانده با هر نمره‌ای به هدف " + fa(t) + " می‌رسید.";
            } else if (need > 20) {
              msgBox.textContent = "دستیابی به هدف ممکن نیست: در " + fa(m.rem) + " درس باقی‌مانده به معدل " + fa(need) + " نیاز دارید که بیش از ۲۰ است.";
            } else {
              msgBox.textContent = "برای رسیدن به هدف " + fa(t) + " باید در " + fa(m.rem) + " درس باقی‌مانده (جمع ضریب " + fa(m.rc) + ") معدل " + fa(need) + " بگیرید.";
            }
          }
        }
      }
      function save() {
        try { window.localStorage.setItem(KEY, JSON.stringify({ rows: rows, target: targetInput.value })); } catch (e) { /* ignore */ }
      }
      function renderRows() {
        rowsBox.innerHTML = "";
        rows.forEach(function (r) { rowsBox.appendChild(rowEl(r)); });
        update();
      }
      function indexOfRow(node) { return Array.prototype.indexOf.call(rowsBox.children, node); }

      el.addEventListener("click", function (e) {
        var btn = e.target.closest ? e.target.closest("[data-act],[data-del]") : null;
        if (!btn) return;
        if (btn.hasAttribute("data-del")) {
          var i = indexOfRow(btn.parentNode);
          if (i > -1) { rows.splice(i, 1); if (!rows.length) rows.push(blank()); renderRows(); save(); }
          return;
        }
        var act = btn.getAttribute("data-act");
        if (act === "add") { rows.push(blank()); renderRows(); save(); }
        else if (act === "add6") { DEFAULTS.forEach(function (d) { rows.push(copy(d)); }); renderRows(); save(); }
        else if (act === "reset") { rows = [blank(), blank(), blank()]; targetInput.value = ""; renderRows(); save(); }
        else if (act === "print") { window.print(); }
      });
      function onEdit(e) {
        var node = e.target.closest ? e.target.closest("[data-row]") : null;
        if (!node) return;
        var i = indexOfRow(node), k = e.target.getAttribute("data-k");
        if (i < 0 || !k) return;
        rows[i][k] = e.target.value;
        save(); update();
      }
      rowsBox.addEventListener("input", onEdit);
      rowsBox.addEventListener("change", onEdit);
      targetInput.addEventListener("input", function () { save(); update(); });
      targetInput.addEventListener("change", function () { save(); update(); });
      renderRows();
    }
  });
})();
