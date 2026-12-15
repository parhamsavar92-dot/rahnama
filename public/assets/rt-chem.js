/* ابزار ۲۵ — جدول تناوبی و حسابگر مول */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc;

  /* عنصرها: [نماد، نام، عدد اتمی، جرم اتمی، گروه] */
  var EL = [
    ["H", "هیدروژن", 1, 1.008, "نافلز"], ["He", "هلیوم", 2, 4.003, "گاز نجیب"],
    ["Li", "لیتیم", 3, 6.94, "فلز قلیایی"], ["Be", "بریلیم", 4, 9.012, "فلز قلیایی خاکی"],
    ["B", "بور", 5, 10.81, "شبه‌فلز"], ["C", "کربن", 6, 12.011, "نافلز"],
    ["N", "نیتروژن", 7, 14.007, "نافلز"], ["O", "اکسیژن", 8, 15.999, "نافلز"],
    ["F", "فلوئور", 9, 18.998, "هالوژن"], ["Ne", "نئون", 10, 20.18, "گاز نجیب"],
    ["Na", "سدیم", 11, 22.99, "فلز قلیایی"], ["Mg", "منیزیم", 12, 24.305, "فلز قلیایی خاکی"],
    ["Al", "آلومینیم", 13, 26.982, "فلز"], ["Si", "سیلیسیم", 14, 28.085, "شبه‌فلز"],
    ["P", "فسفر", 15, 30.974, "نافلز"], ["S", "گوگرد", 16, 32.06, "نافلز"],
    ["Cl", "کلر", 17, 35.45, "هالوژن"], ["Ar", "آرگون", 18, 39.948, "گاز نجیب"],
    ["K", "پتاسیم", 19, 39.098, "فلز قلیایی"], ["Ca", "کلسیم", 20, 40.078, "فلز قلیایی خاکی"],
    ["Ti", "تیتانیم", 22, 47.867, "فلز واسطه"], ["Cr", "کروم", 24, 51.996, "فلز واسطه"],
    ["Mn", "منگنز", 25, 54.938, "فلز واسطه"], ["Fe", "آهن", 26, 55.845, "فلز واسطه"],
    ["Co", "کبالت", 27, 58.933, "فلز واسطه"], ["Ni", "نیکل", 28, 58.693, "فلز واسطه"],
    ["Cu", "مس", 29, 63.546, "فلز واسطه"], ["Zn", "روی", 30, 65.38, "فلز واسطه"],
    ["Br", "برم", 35, 79.904, "هالوژن"], ["Ag", "نقره", 47, 107.868, "فلز واسطه"],
    ["Sn", "قلع", 50, 118.71, "فلز"], ["I", "ید", 53, 126.904, "هالوژن"],
    ["Ba", "باریم", 56, 137.327, "فلز قلیایی خاکی"], ["Au", "طلا", 79, 196.967, "فلز واسطه"],
    ["Hg", "جیوه", 80, 200.592, "فلز واسطه"], ["Pb", "سرب", 82, 207.2, "فلز"],
    ["U", "اورانیم", 92, 238.029, "آکتینید"]
  ];
  var BY = {};
  EL.forEach(function (e) { BY[e[0]] = e; });

  /* تجزیهٔ فرمول شیمیایی: H2O، Ca(OH)2، Fe2(SO4)3 */
  function parse(src) {
    var s = String(src || "").replace(/\s+/g, "");
    if (!s) return { ok: false, msg: "فرمول را بنویس." };
    var i = 0;
    function group() {
      var out = {}, open = false;
      while (i < s.length) {
        var ch = s[i];
        if (ch === "(") {
          i++;
          var inner = group();
          if (inner && inner.err) return inner;
          if (i < s.length && s[i] === ")") i++;
          var num = "";
          while (i < s.length && /[0-9]/.test(s[i])) { num += s[i]; i++; }
          var m = num ? +num : 1;
          for (var k in inner) out[k] = (out[k] || 0) + inner[k] * m;
        } else if (ch === ")") { return out; }
        else if (/[A-Z]/.test(ch)) {
          var sym = ch; i++;
          while (i < s.length && /[a-z]/.test(s[i])) { sym += s[i]; i++; }
          if (!BY[sym]) return { err: sym };
          var n = "";
          while (i < s.length && /[0-9]/.test(s[i])) { n += s[i]; i++; }
          out[sym] = (out[sym] || 0) + (n ? +n : 1);
        } else return { err: ch };
      }
      return out;
    }
    var r = group();
    if (r.err) return { ok: false, msg: "عنصر «" + r.err + "» در فهرست نیست." };
    if (i < s.length) return { ok: false, msg: "فرمول تا انتها خوانده نشد." };
    return { ok: true, atoms: r };
  }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(270px,1fr));align-items:start">' +
      "<div>" +
      '<h4 style="margin:0 0 8px;font-size:.95rem">حسابگر فرمول</h4>' +
      '<label class="ow-field"><span>فرمول شیمیایی</span><input id="chF" value="Ca(OH)2" dir="ltr" placeholder="H2O, Fe2(SO4)3"></label>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">' +
      RT.field("chM", "جرم نمونه (گرم)", 'type="number" step="any" value="18"') +
      "</div>" +
      '<button type="button" class="ow-btn ow-btn-primary ow-btn-sm" id="chGo" style="margin-top:10px">محاسبه</button>' +
      '<div id="chOut" style="margin-top:12px"></div>' +
      "</div>" +
      "<div>" +
      '<h4 style="margin:0 0 8px;font-size:.95rem">جدول تناوبی (نمونه)</h4>' +
      '<label class="ow-field"><span>جست‌وجوی عنصر</span><input id="chQ" placeholder="نام، نماد یا عدد اتمی"></label>' +
      '<div id="chGrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:6px;margin-top:10px"></div>' +
      '<div id="chInfo" style="margin-top:10px"></div>' +
      "</div></div>";

    function $(i) { return document.getElementById(i); }

    function calc() {
      var p = parse($("chF").value);
      if (!p.ok) { $("chOut").innerHTML = '<p class="ow-note" style="color:#dc2626">' + esc(p.msg) + "</p>"; return; }
      var M = 0, rows = [];
      Object.keys(p.atoms).sort().forEach(function (sym) {
        var e = BY[sym], n = p.atoms[sym];
        M += e[3] * n;
        rows.push([esc(sym) + " — " + esc(e[1]), fa(n), fa(e[3]), "<b>" + fa(Math.round(e[3] * n * 1000) / 1000) + "</b>"]);
      });
      M = Math.round(M * 1000) / 1000;
      var m = +$("chM").value || 0, mol = M ? m / M : 0;
      var AV = 6.02214076e23;
      $("chOut").innerHTML =
        '<div class="ow-kpis">' +
        '<div class="ow-kpi"><b>' + fa(M) + "</b><span>جرم مولی (g/mol)</span></div>" +
        '<div class="ow-kpi"><b>' + fa(Math.round(mol * 10000) / 10000) + "</b><span>مول در نمونه</span></div>" +
        '<div class="ow-kpi"><b>' + fa((mol * AV).toExponential(3)).replace(/e\+?/, " × ۱۰^") + "</b><span>تعداد ذره</span></div>" +
        "</div>" +
        '<div class="ow-card" style="margin-top:10px"><b style="font-size:.9rem">ترکیب درصدی</b>' + RT.table(["عنصر", "تعداد", "جرم اتمی", "سهم"], rows.map(function (r, i) {
          return r.slice(0, 3).concat(["<b>" + fa(Math.round((p.atoms[Object.keys(p.atoms).sort()[i]] * BY[Object.keys(p.atoms).sort()[i]][3]) / M * 1000) / 10) + "٪</b>"]);
        })) + "</div>" +
        '<p class="ow-note" style="margin-top:8px">جرم نمونه ÷ جرم مولی = مول · مول × عدد آووگادرو (۶٫۰۲۲×۱۰²³) = تعداد ذره.</p>';
    }

    function grid() {
      var q = ($("chQ").value || "").trim().toLowerCase();
      var list = EL.filter(function (e) {
        if (!q) return true;
        return e[0].toLowerCase().indexOf(q) > -1 || e[1].indexOf(q) > -1 || String(e[2]) === q || RT.en(String(e[2])) === q;
      });
      $("chGrid").innerHTML = list.map(function (e) {
        return '<button type="button" class="ow-card" data-el="' + esc(e[0]) + '" style="padding:6px 4px;text-align:center;cursor:pointer">' +
          '<b style="font-size:.95rem">' + esc(e[0]) + "</b>" +
          '<div class="ow-note" style="font-size:.66rem;line-height:1.5">' + fa(e[2]) + "</div></button>";
      }).join("") || '<p class="ow-note">عنصری با این جست‌وجو نیست.</p>';
    }
    function info(sym) {
      var e = BY[sym]; if (!e) return;
      $("chInfo").innerHTML = '<div class="ow-card"><b>' + esc(e[1]) + " (" + esc(e[0]) + ")</b>" +
        '<p class="ow-note" style="margin:6px 0 0">عدد اتمی: ' + fa(e[2]) + " · جرم اتمی: " + fa(e[3]) + " · دسته: " + esc(e[4]) + "</p>" +
        '<p class="ow-note">پیکربندی ساده: ' + fa(e[2]) + " پروتون و " + fa(e[2]) + " الکترون در اتم خنثی.</p>" +
        '<button type="button" class="ow-btn ow-btn-sm" id="chAdd" style="margin-top:8px">افزودن به فرمول</button></div>';
      var b = $("chAdd");
      if (b) b.addEventListener("click", function () {
        $("chF").value = ($("chF").value || "") + sym; calc();
      });
    }

    $("chGo").addEventListener("click", calc);
    $("chF").addEventListener("input", calc);
    $("chM").addEventListener("input", calc);
    $("chQ").addEventListener("input", grid);
    $("chGrid").addEventListener("click", function (e) {
      var b = e.target.closest("[data-el]"); if (!b) return;
      info(b.getAttribute("data-el"));
    });
    grid(); calc(); info("O");
  }

  RT.register({
    id: "chem", name: "جدول تناوبی و حسابگر مول", icon: "⚗️", cat: "علوم",
    desc: "جرم مولی هر فرمول را با تجزیهٔ پرانتزها حساب کن، تعداد مول و ذره را ببین، ترکیب درصدی بگیر و عنصرها را بجوی.",
    mount: mount
  });
})();
