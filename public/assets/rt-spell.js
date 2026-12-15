/* ابزار ۱۱ — ویرایشگر و غلط‌یاب فارسی */
(function () {
  "use strict";
  var RT = window.RT || (window.RT = { tools: [], register: function (t) { this.tools.push(t); } });
  var fa = RT.fa, esc = RT.esc;

  /* جفت‌های رایج: [الگو، جانشین، توضیح] */
  var RULES = [
    [/ي/g, "ی", "ی عربی"],
    [/ك/g, "ک", "ک عربی"],
    [/ﻻ/g, "لا", "لیگاتور"],
    [/[ۀ]/g, "هٔ", "ۀ"],
    [/\bمیشه\b/g, "می‌شود", "فعل محاوره"],
    [/\bنمیشه\b/g, "نمی‌شود", "فعل محاوره"],
    [/\bمیباشد\b/g, "است", "کهن‌نویسی"],
    [/\bمیباشدند\b/g, "هستند", "کهن‌نویسی"],
    [/\bبجای\b/g, "به‌جای", "سرهم"],
    [/\bدرحالیکه\b/g, "در حالی که", "سرهم"],
    [/\bبهعنوان\b/g, "به‌عنوان", "نیم‌فاصله"],
    [/\bازاین‌رو\b/g, "از این‌رو", "سرهم"],
    [/\bهیچ‌گاه\b/g, "هیچ‌گاه", "نیم‌فاصله"],
    [/\bتنها\b/g, "تنها", "بی‌اشکال"],
    [/\bخواهشمندم\b/g, "خواهشمند است", "کهن‌نویسی"],
    [/\bآنها\b/g, "آن‌ها", "نیم‌فاصله"],
    [/\bاینجا\b/g, "این‌جا", "نیم‌فاصله"],
    [/\bهمانطور\b/g, "همان‌طور", "نیم‌فاصله"],
    [/\bهیچوقت\b/g, "هیچ‌وقت", "نیم‌فاصله"],
    [/\s{2,}/g, " ", "فاصلهٔ تکراری"],
    [/\s+([،؛.!؟:])/g, "$1", "فاصله پیش از نشانه"],
    [/([،؛:.])(?=[^\s\d])/g, "$1 ", "فاصله پس از نشانه"],
    [/"([^"]+)"/g, "«$1»", "گیومهٔ فارسی"],
    [/\b([0-9]+)\s*درصد\b/g, "$1٪", "درصد"],
    [/\b(بسیار)\s+(بسیار)\b/g, "$1", "تکرار واژه"]
  ];
  var HINTS = [
    [/\bخیلی\b/, "«خیلی» کم‌دقت است؛ «بسیار» یا مقدار دقیق بنویس."],
    [/\bچیز\b/, "«چیز» واژهٔ مبهم است؛ نام دقیق آن را بنویس."],
    [/\bالان\b/, "در نوشتهٔ رسمی «اکنون» روان‌تر است."],
    [/[a-zA-Z]{3,}\s*[،.]/, "واژهٔ لاتین در متن فارسی؛ معادل فارسی را بسنج."],
    [/!{2,}/, "چند علامت تعجب پشت هم در نوشتهٔ رسمی نیکو نیست."],
    [/\.\.\./, "سه‌نقطه را به «…» تبدیل کن."]
  ];

  function fix(t) {
    var n = 0, log = [];
    RULES.forEach(function (r) {
      var m = t.match(r[0]);
      if (m) { n += m.length; log.push(r[2] + " (" + fa(m.length) + " جا)"); t = t.replace(r[0], r[1]); }
    });
    return { text: t, n: n, log: log };
  }

  function mount(el) {
    el.innerHTML =
      '<label class="ow-field"><span>متن خود را این‌جا بریز</span><textarea id="spIn" style="min-block-size:200px" placeholder="متن…"></textarea></label>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button type="button" class="ow-btn ow-btn-primary ow-btn-sm" id="spFix">اصلاح خودکار</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="spCheck">فقط بررسی</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="spCopy">رونوشت</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" id="spDl">دانلود</button>' +
      "</div>" +
      '<div id="spOut" style="margin-top:12px"></div>';
    function $(i) { return document.getElementById(i); }
    function run(doFix) {
      var t = $("spIn").value || "";
      if (!t.trim()) { $("spOut").innerHTML = '<p class="ow-note">چیزی برای بررسی نیست.</p>'; return; }
      var r = fix(t);
      var hints = [];
      HINTS.forEach(function (h) { if (h[0].test(r.text)) hints.push(h[1]); });
      if (doFix) $("spIn").value = r.text;
      $("spOut").innerHTML =
        '<div class="ow-kpis">' +
        '<div class="ow-kpi"><b>' + fa(r.n) + "</b><span>اصلاح انجام‌شده</span></div>" +
        '<div class="ow-kpi"><b>' + fa((r.text.trim().match(/\S+/g) || []).length) + "</b><span>واژه</span></div>" +
        '<div class="ow-kpi"><b>' + fa((r.text.match(/[.!؟…]+/g) || []).length) + "</b><span>پایان جمله</span></div>" +
        "</div>" +
        '<div class="ow-card" style="margin-top:10px"><b style="font-size:.92rem">گزارش</b>' +
        (r.log.length ? '<ul style="margin:6px 0 0;padding-inline-start:18px">' + r.log.map(function (x) { return '<li class="ow-note">' + esc(x) + "</li>"; }).join("") + "</ul>"
          : '<p class="ow-note" style="margin:6px 0 0">مشکل نگارشی شناخته‌شده‌ای پیدا نشد.</p>') +
        "</div>" +
        (hints.length ? '<div class="ow-card" style="margin-top:8px"><b style="font-size:.92rem">پیشنهاد سبک</b><ul style="margin:6px 0 0;padding-inline-start:18px">' +
          hints.map(function (x) { return '<li class="ow-note">' + esc(x) + "</li>"; }).join("") + "</ul></div>" : "");
      RT.toast(doFix ? "اصلاح شد" : "بررسی تمام شد");
    }
    $("spFix").addEventListener("click", function () { run(true); });
    $("spCheck").addEventListener("click", function () { run(false); });
    $("spCopy").addEventListener("click", function () { RT.copy($("spIn").value, function (ok) { RT.toast(ok ? "رونوشت شد" : "نشد", !ok); }); });
    $("spDl").addEventListener("click", function () { RT.download("matn-fa.txt", $("spIn").value); });
  }

  RT.register({
    id: "spell", name: "غلط‌یاب و ویرایشگر فارسی", icon: "🪶", cat: "مطالعه",
    desc: "اصلاح ی و ک عربی، نیم‌فاصله‌ها، گیومهٔ فارسی، فاصله‌های تکراری و نشانه‌گذاری — با گزارش اصلاح‌ها و پیشنهاد سبک.",
    mount: mount
  });
})();
