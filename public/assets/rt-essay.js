/* ابزار ۱۰ — کارگاه نگارش و انشا */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc, S = RT.store("essay");

  var PLAN = [
    ["مقدمه", "با یک پرسش، توصیف صحنه یا آماری کوتاه خواننده را وارد موضوع کن. یک جملهٔ موضوع (نوشتهٔ اصلی) بگو."],
    ["بدنه ۱", "نخستین دلیل یا تصویر اصلی. برای هر ادعا یک مثال یا شاهد بیاور."],
    ["بدنه ۲", "دومین دلیل. از «از سوی دیگر» یا «همچنین» برای پیوند بهره بگیر."],
    ["بدنه ۳", "دلیل سوم یا پاسخ به نظر مخالف؛ اینجا نوشته پخته می‌شود."],
    ["نتیجه", "جمع‌بندی بدون تکرار؛ یک پیام یا پیشنهاد تازه بده."]
  ];
  var LINK = ["از این‌رو", "به گفتهٔ", "در نتیجه", "برای نمونه", "از سوی دیگر", "همچنین", "با این حال", "سرانجام", "به بیان دیگر", "چنان‌که پیداست"];
  var BAD = [["خیلی", "بسیار / فوق‌العاده"], ["الان", "اکنون"], ["چیز", "واژهٔ دقیق‌تر بنویس"], ["میشه", "می‌شود"], ["نمیشه", "نمی‌شود"], ["برا", "برای"], ["تو ", "در "]];

  function mount(el) {
    var d = S.get({ title: "", body: "", outline: "" });
    el.innerHTML =
      '<div class="ow-grid" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr))">' +
      "<div>" +
      '<label class="ow-field"><span>موضوع انشا</span><input id="esTitle" placeholder="مثلاً: نقش کتاب در زندگی" value="' + esc(d.title) + '"></label>' +
      '<label class="ow-field" style="margin-top:8px"><span>طرح اولیه (هر خط یک ایده)</span><textarea id="esPlan" style="min-block-size:120px"></textarea></label>' +
      '<button type="button" class="ow-btn ow-btn-sm ow-btn-primary" id="esMake">ساخت ساختار خودکار</button>' +
      '<h4 style="margin:14px 0 6px;font-size:.95rem">کالبد نوشته</h4>' +
      '<div id="esStruct"></div>' +
      "</div>" +
      "<div>" +
      '<label class="ow-field"><span>متن انشا</span><textarea id="esBody" style="min-block-size:300px" placeholder="اینجا بنویس…">' + esc(d.body) + "</textarea></label>" +
      '<div id="esStats" class="ow-kpis" style="margin-top:10px"></div>' +
      '<div id="esWarn"></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button type="button" class="ow-btn ow-btn-sm" id="esSave">ذخیره</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="esCopy">رونوشت</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="esDl">دانلود فایل</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="esClear" style="color:#dc2626">پاک‌کردن</button>' +
      "</div></div></div>";

    function $(i) { return document.getElementById(i); }

    $("esStruct").innerHTML = PLAN.map(function (p, i) {
      return '<div class="ow-card" style="padding:10px;margin-bottom:6px"><b>' + fa(i + 1) + ". " + esc(p[0]) +
        '</b><p class="ow-note" style="margin:4px 0 0">' + esc(p[1]) + "</p></div>";
    }).join("") +
      '<p class="ow-note">واژه‌های پیوند پیشنهادی: ' + LINK.map(esc).join("، ") + "</p>";

    function stats() {
      var t = $("esBody").value || "";
      var words = t.trim() ? t.trim().split(/\s+/).length : 0;
      var sents = (t.match(/[.!؟?!…]+/g) || []).length;
      var paras = t.split(/\n{2,}/).filter(function (x) { return x.trim(); }).length;
      var avg = sents ? Math.round(words / sents) : 0;
      var uniq = {};
      t.replace(/[^\u0600-\u06FF\s]/g, " ").split(/\s+/).forEach(function (w) { if (w.length > 2) uniq[w] = 1; });
      $("esStats").innerHTML = [
        ["واژه", words], ["جمله", sents], ["بند", paras], ["میانگین واژه در جمله", avg], ["واژهٔ یگانه", Object.keys(uniq).length]
      ].map(function (x) { return '<div class="ow-kpi"><b>' + fa(x[1]) + "</b><span>" + esc(x[0]) + "</span></div>"; }).join("");

      var warns = [];
      if (words && words < 60) warns.push("متن کوتاه است؛ برای یک انشای کامل دست‌کم ۱۲۰ واژه بنویس.");
      if (avg > 22) warns.push("جمله‌ها بلندند (میانگین " + fa(avg) + " واژه)؛ بعضی را بشکن.");
      if (paras < 3 && words > 80) warns.push("بندها را جدا کن؛ هر بند یک ایده.");
      BAD.forEach(function (b) { if (t.indexOf(b[0]) > -1) warns.push("واژهٔ «" + b[0] + "» را با «" + b[1] + "» عوض کن."); });
      if (!/[.!؟?!…]/.test(t) && words > 20) warns.push("نقطه‌گذاری پایانی ندارد.");
      $("esWarn").innerHTML = warns.length
        ? '<div class="ow-card" style="margin-top:10px"><b style="font-size:.9rem">پیشنهاد ویرایش</b><ul style="margin:6px 0 0;padding-inline-start:18px">' +
        warns.map(function (w) { return '<li class="ow-note" style="margin-bottom:3px">' + esc(w) + "</li>"; }).join("") + "</ul></div>"
        : '<p class="ow-note" style="margin-top:10px">متن از نظر ساختار ایرادی ندارد. 👌</p>';
    }

    $("esMake").addEventListener("click", function () {
      var topic = $("esTitle").value.trim() || "موضوع من";
      var lines = ($("esPlan").value || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
      var out = [
        "موضوع: " + topic, "",
        "مقدمه — قلاب: «" + (lines[0] || "پرسشی دربارهٔ " + topic) + "»",
        "جملهٔ موضوع: در این نوشته نشان می‌دهم که " + topic + " …", ""
      ];
      var ideas = lines.length ? lines : ["دلیل نخست", "دلیل دوم", "دلیل سوم"];
      ideas.forEach(function (x, i) {
        out.push("بدنه " + fa(i + 1) + " — ایدهٔ اصلی: " + x);
        out.push("  · شاهد یا مثال: …");
        out.push("  · پیوند: " + LINK[i % LINK.length] + " …");
        out.push("");
      });
      out.push("نتیجه — بازگشت به جملهٔ موضوع با نگاهی تازه: …");
      out.push("پیام پایانی یا پیشنهاد عمل: …");
      $("esBody").value = ($("esBody").value ? $("esBody").value + "\n\n" : "") + out.join("\n");
      stats(); save();
    });

    function save() { S.set({ title: $("esTitle").value, body: $("esBody").value }); }
    $("esSave").addEventListener("click", function () { save(); RT.toast("انشا ذخیره شد"); });
    $("esCopy").addEventListener("click", function () {
      RT.copy(($("esTitle").value ? $("esTitle").value + "\n\n" : "") + $("esBody").value, function (ok) { RT.toast(ok ? "رونوشت شد" : "رونوشت نشد", !ok); });
    });
    $("esDl").addEventListener("click", function () {
      RT.download("essay.txt", ($("esTitle").value ? $("esTitle").value + "\n\n" : "") + $("esBody").value);
    });
    $("esClear").addEventListener("click", function () {
      if (!confirm("متن پاک شود؟")) return;
      $("esBody").value = ""; $("esTitle").value = ""; save(); stats();
    });
    $("esBody").addEventListener("input", function () { stats(); clearTimeout(mount._t); mount._t = setTimeout(save, 900); });
    $("esTitle").addEventListener("input", function () { clearTimeout(mount._t2); mount._t2 = setTimeout(save, 900); });
    if (d.outline) $("esPlan").value = d.outline;
    $("esPlan").addEventListener("input", function () { d.outline = $("esPlan").value; S.set({ outline: d.outline }); });
    stats();
  }

  RT.register({
    id: "essay", name: "کارگاه نگارش و انشا", icon: "✍️", cat: "مطالعه",
    desc: "ساختار پنج‌بندی انشا، ساخت خودکار کالبد نوشته، شمارش واژه و بند، سنجش بلندی جمله‌ها و پیشنهاد ویرایش واژه‌های نادقیق.",
    mount: mount
  });
})();
