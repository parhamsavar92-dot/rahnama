/* ==========================================================================
   رهنما — واسط صفحهٔ گزینه‌ها (options.js)
   --------------------------------------------------------------------------
   تمام کادرها از RP.SCHEMA ساخته می‌شوند. پس افزودن گزینهٔ تازه فقط یک ردیف
   در prefs.js لازم دارد و این صفحه خودش آن را نشان می‌دهد.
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
  function $(id) { return D.getElementById(id); }

  function boot() {
    if (!W.RP) { $("opGroups").innerHTML = '<div class="ow-card"><p class="ow-note">موتور گزینه‌ها بار نشد؛ صفحه را تازه کن.</p></div>'; return; }
    var S = W.RP.SCHEMA, G = W.RP.PRESETS;
    var groups = [];
    S.forEach(function (r) { if (groups.indexOf(r.g) < 0) groups.push(r.g); });

    /* ---- پیش‌تنظیم‌ها ---- */
    $("opPresets").innerHTML = G.map(function (p) {
      return '<button type="button" class="op-preset" data-preset="' + esc(p.id) + '">' +
        "<b>" + esc(p.name) + "</b><span>" + esc(p.desc) + "</span></button>";
    }).join("");
    $("opPresets").addEventListener("click", function (e) {
      var b = e.target.closest("[data-preset]"); if (!b) return;
      W.RP.preset(b.getAttribute("data-preset"));
      paint(); W.RP.flash("پیش‌تنظیم اعمال شد");
    });

    /* ---- گروه‌ها ---- */
    $("opGroups").innerHTML = groups.map(function (g, gi) {
      var rows = S.filter(function (r) { return r.g === g; });
      return '<section class="op-group" data-g="' + esc(g) + '">' +
        '<div class="op-ghead" data-gtoggle="' + gi + '"><h2>' + esc(g) + "</h2>" +
        '<span class="op-count">' + fa(rows.length) + " گزینه</span></div>" +
        '<div class="op-gbody" data-gbody="' + gi + '">' +
        rows.map(function (r) { return row(r); }).join("") +
        "</div></section>";
    }).join("");

    /* باز/بست کردن گروه */
    $("opGroups").addEventListener("click", function (e) {
      var h = e.target.closest("[data-gtoggle]"); if (!h) return;
      var b = $("opGroups").querySelector('[data-gbody="' + h.getAttribute("data-gtoggle") + '"]');
      if (b) b.hidden = !b.hidden;
    });

    /* ---- تغییرها ---- */
    $("opGroups").addEventListener("input", onChange);
    $("opGroups").addEventListener("change", onChange);

    /* ---- پشتیبان‌گیری ---- */
    $("opRead").addEventListener("click", function () { $("opJSON").value = W.RP.exportJSON(); msg("تنظیمات فعلی خوانده شد."); });
    $("opWrite").addEventListener("click", function () {
      var n = W.RP.importJSON($("opJSON").value);
      if (n < 0) return msg("متن JSON معتبر نبود؛ چیزی تغییر نکرد.");
      paint(); msg(fa(n) + " گزینه از متن بالا اعمال شد.");
    });
    $("opCopy").addEventListener("click", function () {
      var t = $("opJSON").value || W.RP.exportJSON();
      $("opJSON").value = t;
      try {
        navigator.clipboard.writeText(t);
        msg("رونوشت شد.");
      } catch (e) { $("opJSON").select(); msg("متن انتخاب شد؛ خودت رونوشت کن (Ctrl+C)."); }
    });
    $("opDown").addEventListener("click", function () {
      var blob = new Blob([W.RP.exportJSON()], { type: "application/json" });
      var a = D.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "rahnama-options.json";
      D.body.appendChild(a); a.click(); D.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
      msg("پشتیبان دانلود شد.");
    });
    $("opReset").addEventListener("click", function () {
      if (!confirm("همهٔ گزینه‌ها به حالت پیش‌فرض برگردد؟")) return;
      W.RP.reset(); paint(); msg("بازنشانی شد.");
    });

    if (!$("opJSON").value) $("opJSON").value = W.RP.exportJSON();
    paint();
  }

  /* یک ردیف از اسکیما */
  function row(r) {
    if (r.t === "spacer") return "";
    var lbl = '<div class="op-lbl"><b>' + esc(r.label || r.id) + "</b>" +
      (r.hint ? "<span>" + esc(r.hint) + "</span>" : "") + "</div>";
    var ctl = "";

    if (r.t === "range") {
      ctl = '<div class="op-ctl"><input type="range" data-k="' + esc(r.id) + '" min="' + r.min + '" max="' + r.max +
        '" step="' + (r.step || 1) + '"><span class="op-val" data-v="' + esc(r.id) + '"></span></div>';
    } else if (r.t === "check") {
      ctl = '<div class="op-ctl"><label class="op-sw"><input type="checkbox" data-k="' + esc(r.id) +
        '"><i aria-hidden="true"></i></label></div>';
    } else if (r.t === "select") {
      ctl = '<div class="op-ctl"><label class="ow-field" style="min-inline-size:190px"><span class="rp-sr">' +
        esc(r.label) + '</span><select data-k="' + esc(r.id) + '">' +
        (r.opts || []).map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + "</option>"; }).join("") +
        "</select></label></div>";
    } else if (r.t === "color") {
      ctl = '<div class="op-ctl"><input type="color" data-k="' + esc(r.id) + '" style="inline-size:64px;block-size:38px;border:0;background:none">' +
        '<button type="button" class="ow-btn ow-btn-sm" data-clear="' + esc(r.id) + '">پیش‌فرض</button></div>';
    } else if (r.t === "hour") {
      ctl = '<div class="op-ctl"><label class="ow-field" style="min-inline-size:130px"><span class="rp-sr">' +
        esc(r.label) + '</span><select data-k="' + esc(r.id) + '">' +
        Array.apply(null, Array(24)).map(function (_, h) {
          return '<option value="' + h + '">' + fa(("0" + h).slice(-2)) + ":۰۰</option>";
        }).join("") + "</select></label></div>";
    } else {
      ctl = "";
    }
    return '<div class="op-row" data-row="' + esc(r.id) + '"' + (r.hint ? ' title="' + esc(r.hint) + '"' : "") + ">" + lbl + ctl + "</div>";
  }

  /* مقدار اسکیما را در کادر بنشان */
  function paint() {
    var V = W.RP.get(), S = W.RP.SCHEMA;
    S.forEach(function (r) {
      var el = $("opGroups").querySelector('[data-k="' + r.id + '"]');
      var v = V[r.id];
      if (el) {
        if (r.t === "check") el.checked = !!v;
        else if (r.t === "color") el.value = v || "#6d5efc";
        else if (r.t === "hour") el.value = String(v);
        else el.value = v;
      }
      var vv = $("opGroups").querySelector('[data-v="' + r.id + '"]');
      if (vv) vv.textContent = fa(v) + (r.suffix ? " " + r.suffix : "");
      /* وابستگی‌ها: ساعت‌های شب فقط وقتی شبِ خودکار روشن است معنا دارند */
      var dep = r.id === "nightFrom" || r.id === "nightTo";
      var w = $("opGroups").querySelector('[data-row="' + r.id + '"]');
      if (w) w.classList.toggle("op-off", dep && !V.autoNight);
    });

    /* شمارنده‌ها */
    var D0 = W.RP.DEFAULT, changed = 0, total = 0;
    for (var k in D0) {
      if (k === "theme") continue;
      total++;
      if (String(V[k]) !== String(D0[k])) changed++;
    }
    $("opKpis").innerHTML = [
      ["گزینهٔ در دسترس", total],
      ["تغییرکرده", changed],
      ["پیش‌تنظیم آماده", W.RP.PRESETS.length]
    ].map(function (x) {
      return '<div class="ow-kpi"><b>' + fa(x[1]) + "</b><span>" + x[0] + "</span></div>";
    }).join("");
  }

  function onChange(e) {
    var el = e.target.closest ? e.target.closest("[data-k]") : null;
    if (!el && e.target.getAttribute) el = e.target;
    if (!el || !el.getAttribute) return;

    /* پاک‌کردن رنگ لهجه */
    if (e.target.closest && e.target.closest("[data-clear]")) {
      W.RP.set(e.target.closest("[data-clear]").getAttribute("data-clear"), "");
      paint(); return;
    }
    var k = el.getAttribute("data-k"); if (!k) return;
    var r = W.RP.SCHEMA.filter(function (x) { return x.id === k; })[0]; if (!r) return;

    var v;
    if (r.t === "check") v = !!el.checked;
    else if (r.t === "range" || r.t === "hour") v = parseInt(el.value, 10);
    else v = el.value;

    /* اعلان مرورگر: اول اجازه بگیر، اگر رد شد گزینه را خاموش کن */
    if (k === "announce" && v) {
      W.RP.askNotify(function (ok) {
        W.RP.set("announce", ok);
        paint();
        msg(ok ? "اجازهٔ اعلان داده شد." : "مرورگر اجازهٔ اعلان نداد.");
      });
      return;
    }
    W.RP.set(k, v);
    paint();
  }

  var msgT = null;
  function msg(t) {
    var el = $("opMsg"); if (!el) return;
    el.textContent = t;
    if (msgT) clearTimeout(msgT);
    msgT = setTimeout(function () { el.textContent = ""; }, 3200);
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();
