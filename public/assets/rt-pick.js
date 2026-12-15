/* ابزار ۱۷ — قرعه‌کشی و گروه‌بندی کلاس */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc, S = RT.store("pick");
  var D = S.get({ roster: [], groups: [], n: 1, k: 4, timer: true });
  var spin = null;

  function shuffle(a) {
    var x = a.slice();
    for (var i = x.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = x[i]; x[i] = x[j]; x[j] = t; }
    return x;
  }

  function mount(el) {
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));align-items:start">' +
      "<div>" +
      '<label class="ow-field"><span>نام‌ها (هر خط یک نفر، خالی = شمارهٔ ۱ تا ۳۰)</span>' +
      '<textarea id="pkRoster" style="min-block-size:170px"></textarea></label>' +
      '<div class="ow-grid" style="grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">' +
      RT.field("pkN", "چند نفر انتخاب شود", 'type="number" min="1" max="20" value="' + D.n + '"') +
      RT.field("pkK", "چند گروه ساخته شود", 'type="number" min="2" max="12" value="' + D.k + '"') +
      "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button type="button" class="ow-btn ow-btn-primary ow-btn-sm" id="pkGo">قرعه‌کشی</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="pkGroups">گروه‌بندی تصادفی</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="pkSave">ذخیرهٔ نام‌ها</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="pkDl">دانلود نتیجه</button>' +
      "</div>" +
      '<h4 style="margin:16px 0 6px;font-size:.95rem">حالت قرعه‌کشی</h4>' +
      '<label class="op-sw" style="vertical-align:middle"><input type="checkbox" id="pkT" ' + (D.timer ? "checked" : "") + '><i></i></label>' +
      '<span class="ow-note" style="margin-inline-start:8px">نمایش چرخشی نام‌ها پیش از انتخاب</span>' +
      "</div>" +
      "<div>" +
      '<div class="ow-card" id="pkOut" style="min-block-size:130px;display:grid;place-items:center;text-align:center">' +
      '<p class="ow-note">آماده</p></div>' +
      '<div id="pkRes" style="display:grid;gap:8px;margin-top:10px"></div>' +
      '<h4 style="margin:14px 0 6px;font-size:.95rem">تاریخچهٔ امروز</h4>' +
      '<div id="pkHist"></div>' +
      "</div></div>";

    function $(i) { return document.getElementById(i); }
    function names() {
      var t = $("pkRoster").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
      if (t.length) return t;
      var o = []; for (var i = 1; i <= 30; i++) o.push("دانش‌آموز " + RT.fa(i));
      return o;
    }
    function history() {
      $("pkHist").innerHTML = D.groups && D.groups.length
        ? D.groups.slice(-6).reverse().map(function (g) {
          return '<div class="ow-note" style="padding:4px 0;border-bottom:1px solid #eef0f7">' + esc(g.t) + " — " + esc(g.txt) + "</div>";
        }).join("")
        : '<p class="ow-note">چیزی ثبت نشده.</p>';
    }
    function log(txt) {
      D.groups.push({ t: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }), txt: txt });
      D.groups = D.groups.slice(-40); S.set(D); history();
    }

    $("pkGo").addEventListener("click", function () {
      var list = names(), n = Math.max(1, Math.min(+$("pkN").value || 1, list.length));
      $("pkRes").innerHTML = "";
      if (spin) clearInterval(spin);
      if (!$("pkT").checked) return finish(list, n);
      var pool = shuffle(list), i = 0, ticks = 0, max = 22;
      spin = setInterval(function () {
        $("pkOut").innerHTML = '<div><div class="ow-note">در حال قرعه‌کشی…</div><div style="font-size:1.9rem;font-weight:800;margin-top:6px">' +
          esc(pool[ticks % pool.length]) + "</div></div>";
        ticks++;
        if (--max <= 0) { clearInterval(spin); spin = null; finish(list, n); }
      }, 70);
    });
    function finish(list, n) {
      var wins = shuffle(list).slice(0, n);
      $("pkOut").innerHTML = '<div><div class="ow-note">' + fa(n) + " نفر انتخاب شد</div>" +
        '<div style="font-size:1.5rem;font-weight:800;margin-top:6px;line-height:1.9">' + wins.map(esc).join(" · ") + "</div></div>";
      RT.beep(820, 260);
      log("قرعه‌کشی: " + wins.join("، "));
    }

    $("pkGroups").addEventListener("click", function () {
      var list = names(), k = Math.max(2, Math.min(+$("pkK").value || 2, list.length));
      var pool = shuffle(list), buckets = [];
      for (var i = 0; i < k; i++) buckets.push([]);
      pool.forEach(function (nm, i) { buckets[i % k].push(nm); });
      $("pkRes").innerHTML = buckets.map(function (b, i) {
        return '<div class="ow-card" style="padding:10px"><b>گروه ' + fa(i + 1) + " — " + fa(b.length) + " نفر</b>" +
          '<p class="ow-note" style="margin:6px 0 0;line-height:2">' + b.map(esc).join(" · ") + "</p>" +
          '<button type="button" class="ow-btn ow-btn-sm" data-copy="' + i + '" style="margin-top:8px">رونوشت این گروه</button></div>';
      }).join("");
      $("pkOut").innerHTML = '<div><div class="ow-note">گروه‌بندی انجام شد</div><div style="font-size:1.2rem;font-weight:700;margin-top:6px">' +
        fa(k) + " گروه · " + fa(pool.length) + " نفر</div></div>";
      log("گروه‌بندی: " + buckets.map(function (b, i) { return fa(i + 1) + ") " + b.join("، "); }).join(" | "));
      RT.beep(680, 220);
    });

    $("pkRes").addEventListener("click", function (e) {
      var b = e.target.closest("[data-copy]"); if (!b) return;
      var card = b.closest(".ow-card"), txt = card ? card.querySelector(".ow-note").textContent : "";
      RT.copy(txt, function (ok) { RT.toast(ok ? "رونوشت شد" : "نشد", !ok); });
    });

    $("pkSave").addEventListener("click", function () {
      D.roster = $("pkRoster").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
      D.n = +$("pkN").value || 1; D.k = +$("pkK").value || 4; D.timer = $("pkT").checked;
      S.set(D); RT.toast("ذخیره شد");
    });
    $("pkDl").addEventListener("click", function () {
      var t = D.groups.map(function (g) { return g.t + " — " + g.txt; }).join("\n") || "چیزی ثبت نشده.";
      RT.download("qorekeshi.txt", t);
    });

    $("pkRoster").value = D.roster.join("\n");
    history();
  }

  RT.register({
    id: "pick", name: "قرعه‌کشی و گروه‌بندی", icon: "🎲", cat: "دبیر",
    desc: "انتخاب تصادفی دانش‌آموز با حالت چرخشی نام‌ها، گروه‌بندی تصادفی کلاس به چند گروه و ثبت تاریخچهٔ قرعه‌کشی‌های امروز.",
    mount: mount
  });
})();
