/* ==========================================================================
   رهنما — بستهٔ تجربهٔ خواندن  |  ux-plus.js
   --------------------------------------------------------------------------
   پنج قابلیت تازه، همه سمت مرورگر و بی‌خطر برای داده:
     ۱) نوار پیشرفت مطالعه در بالای صفحه
     ۲) کنترل اندازهٔ متن و فاصلهٔ خطوط (ذخیره‌شده برای همان مرورگر)
     ۳) حالت تمرکز (پنهان‌کردن نوارها) با Esc
     ۴) دکمهٔ بازگشت به بالا
     ۵) راهنمای میان‌برها با کلید ?
   هیچ درخواست شبکه‌ای اضافه نمی‌کند و اگر عنصری نبود، ساکت رد می‌شود.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.__HK_UX__) return;
  W.__HK_UX__ = 1;

  var CSS = ""
    + ".hk-progress{position:fixed;inset-inline:0;top:0;height:3px;z-index:10001;background:transparent;pointer-events:none}"
    + ".hk-progress i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--brand,#6d5efc),#22d3ee);"
    + "box-shadow:0 0 12px rgba(109,94,252,.55);transition:width .12s linear}"
    + ".hk-readbar{position:fixed;bottom:16px;inset-inline-start:16px;z-index:9997;display:flex;align-items:center;gap:4px;"
    + "background:var(--surface,#fff);border:1px solid var(--border,#e5e7ef);border-radius:14px;padding:5px;"
    + "box-shadow:0 10px 30px rgba(0,0,0,.14)}"
    + ".hk-readbar button{border:0;background:transparent;color:var(--text,#111);font:800 13px/1 inherit;"
    + "min-width:34px;height:32px;border-radius:10px;cursor:pointer}"
    + ".hk-readbar button:hover{background:rgba(127,127,127,.12)}"
    + ".hk-readbar .sep{width:1px;height:20px;background:var(--border,#e5e7ef)}"
    + ".hk-readbar .on{background:var(--accent-soft,rgba(109,94,252,.14));color:var(--brand,#6d5efc)}"
    + ".hk-top{position:fixed;bottom:16px;inset-inline-end:16px;z-index:9996;width:42px;height:42px;border-radius:50%;"
    + "border:1px solid var(--border,#e5e7ef);background:var(--surface,#fff);color:var(--text,#111);cursor:pointer;"
    + "display:none;place-items:center;box-shadow:0 10px 26px rgba(0,0,0,.18);font-size:18px}"
    + ".hk-top.show{display:grid}"
    + "body.hk-focus .site-header,body.hk-focus header,body.hk-focus .dock,body.hk-focus .site-footer,"
    + "body.hk-focus .dk-rail,body.hk-focus .hk-readbar,body.hk-focus .hk-top{display:none !important}"
    + "body.hk-focus .wrap,body.hk-focus main{padding-top:18px !important}"
    + ".hk-help{position:fixed;inset:0;z-index:10002;display:none;align-items:center;justify-content:center;"
    + "background:rgba(6,10,18,.55);backdrop-filter:blur(4px);padding:18px}"
    + ".hk-help.open{display:flex}"
    + ".hk-help-card{width:min(520px,100%);background:var(--surface,#fff);color:var(--text,#111);border-radius:18px;"
    + "border:1px solid var(--border,#e5e7ef);padding:18px;box-shadow:0 30px 90px rgba(0,0,0,.45)}"
    + ".hk-help-card h3{margin:0 0 10px;font-size:1.05rem}"
    + ".hk-help-card table{width:100%;border-collapse:collapse;font-size:.86rem}"
    + ".hk-help-card td{padding:7px 4px;border-bottom:1px dashed var(--border,#eceef5)}"
    + ".hk-help-card kbd{font:800 .78rem/1.4 ui-monospace,monospace;background:rgba(127,127,127,.14);"
    + "border-radius:6px;padding:2px 6px;direction:ltr;display:inline-block}";

  function inject() {
    if (D.getElementById("hk-ux-css")) return;
    var s = D.createElement("style");
    s.id = "hk-ux-css";
    s.textContent = CSS;
    (D.head || D.documentElement).appendChild(s);
  }

  /* ------------------------------------------------ ۱) نوار پیشرفت مطالعه */
  function progressBar() {
    var bar = D.createElement("div");
    bar.className = "hk-progress";
    bar.innerHTML = "<i></i>";
    D.body.appendChild(bar);
    var fill = bar.firstChild, raf = 0;
    function calc() {
      raf = 0;
      var h = D.documentElement.scrollHeight - W.innerHeight;
      var y = W.scrollY || D.documentElement.scrollTop || 0;
      var p = h > 40 ? Math.min(100, Math.max(0, (y / h) * 100)) : 0;
      fill.style.width = p.toFixed(2) + "%";
      var top = D.querySelector(".hk-top");
      if (top) top.classList.toggle("show", y > 620);
    }
    W.addEventListener("scroll", function () { if (!raf) raf = W.requestAnimationFrame(calc); }, { passive: true });
    W.addEventListener("resize", calc);
    calc();
  }

  /* --------------------------------------- ۲) اندازهٔ متن و ۳) حالت تمرکز */
  function isReadable() {
    return !!(D.querySelector(".lesson, .reader, .prose, .article, .jozve-body, main article"));
  }

  function readerBar() {
    if (!isReadable()) return;
    var scale = 1;
    try { scale = parseFloat(localStorage.getItem("hk:fs") || "1") || 1; } catch (e) { }
    var line = 1;
    try { line = parseFloat(localStorage.getItem("hk:lh") || "1") || 1; } catch (e) { }

    var bar = D.createElement("div");
    bar.className = "hk-readbar";
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "تنظیمات خواندن");
    bar.innerHTML = ''
      + '<button type="button" data-a="minus" title="کوچک‌تر">A−</button>'
      + '<button type="button" data-a="reset" title="اندازهٔ پیش‌فرض">A</button>'
      + '<button type="button" data-a="plus" title="بزرگ‌تر">A+</button>'
      + '<span class="sep"></span>'
      + '<button type="button" data-a="line" title="فاصلهٔ خطوط">↕</button>'
      + '<button type="button" data-a="focus" title="حالت تمرکز (F)">◎</button>'
      + '<button type="button" data-a="print" title="چاپ / PDF">⎙</button>';
    D.body.appendChild(bar);

    function apply() {
      var root = D.documentElement;
      root.style.setProperty("--hk-fs", scale.toFixed(2));
      root.style.setProperty("--hk-lh", line.toFixed(2));
      var st = D.getElementById("hk-ux-style") || D.createElement("style");
      st.id = "hk-ux-style";
      st.textContent = ".lesson,.reader,.prose,.article,.jozve-body,main article{"
        + "font-size:calc(1em * var(--hk-fs,1)) !important;"
        + "line-height:calc(1.9 * var(--hk-lh,1)) !important}";
      (D.head || D.documentElement).appendChild(st);
      bar.querySelector('[data-a="line"]').classList.toggle("on", line > 1.05);
      bar.querySelector('[data-a="focus"]').classList.toggle("on", D.body.classList.contains("hk-focus"));
      try { localStorage.setItem("hk:fs", String(scale)); localStorage.setItem("hk:lh", String(line)); } catch (e) { }
    }
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-a]");
      if (!b) return;
      var a = b.getAttribute("data-a");
      if (a === "plus") scale = Math.min(1.6, scale + 0.1);
      else if (a === "minus") scale = Math.max(0.8, scale - 0.1);
      else if (a === "reset") { scale = 1; line = 1; }
      else if (a === "line") line = line > 1.05 ? 1 : 1.25;
      else if (a === "focus") D.body.classList.toggle("hk-focus");
      else if (a === "print") { W.print(); return; }
      apply();
    });
    apply();
  }

  /* ---------------------------------------------- ۴) بازگشت به بالا */
  function backTop() {
    var b = D.createElement("button");
    b.className = "hk-top";
    b.type = "button";
    b.title = "بازگشت به بالا";
    b.setAttribute("aria-label", "بازگشت به بالا");
    b.textContent = "↑";
    b.onclick = function () { W.scrollTo({ top: 0, behavior: "smooth" }); };
    D.body.appendChild(b);
  }

  /* ---------------------------------------------- ۵) راهنمای میان‌برها */
  function help() {
    var box = D.createElement("div");
    box.className = "hk-help";
    box.innerHTML = ''
      + '<div class="hk-help-card" role="dialog" aria-modal="true" aria-label="میان‌برها">'
      + '<h3>میان‌برهای صفحه</h3>'
      + '<table>'
      + '<tr><td><kbd>Ctrl</kbd> + <kbd>K</kbd></td><td>جست‌وجوی سریع صفحه و درس</td></tr>'
      + '<tr><td><kbd>F</kbd></td><td>حالت تمرکز (پنهان‌کردن نوارها)</td></tr>'
      + '<tr><td><kbd>Alt</kbd> + <kbd>D</kbd></td><td>تغییر پوستهٔ روشن/تیره</td></tr>'
      + '<tr><td><kbd>Alt</kbd> + <kbd>7/8/9</kbd></td><td>رفتن به پایهٔ هفتم/هشتم/نهم</td></tr>'
      + '<tr><td><kbd>Esc</kbd></td><td>بستن پنجره یا خروج از تمرکز</td></tr>'
      + '<tr><td><kbd>?</kbd></td><td>همین راهنما</td></tr>'
      + '</table>'
      + '<p style="margin:12px 0 0;font-size:.8rem;color:var(--muted,#6b7280)">برای بستن، Esc را بزنید.</p>'
      + '</div>';
    D.body.appendChild(box);
    box.addEventListener("click", function (e) { if (e.target === box) box.classList.remove("open"); });
    return box;
  }

  function keys() {
    var box = null;
    D.addEventListener("keydown", function (e) {
      var tag = (e.target && e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || (e.target && e.target.isContentEditable)) return;
      if (e.key === "?") { e.preventDefault(); box = box || help(); box.classList.add("open"); }
      if (e.key === "Escape") {
        if (D.body.classList.contains("hk-focus")) D.body.classList.remove("hk-focus");
        if (box) box.classList.remove("open");
      }
      if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (isReadable()) { e.preventDefault(); D.body.classList.toggle("hk-focus"); }
      }
    });
  }

  function boot() {
    inject();
    progressBar();
    readerBar();
    backTop();
    keys();
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
