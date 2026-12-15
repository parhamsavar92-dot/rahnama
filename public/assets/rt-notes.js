/* رهنما | ابزار «یادداشت‌های من» — rt-notes.js — ذخیره‌سازی محلی با کلید rt:notes */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.document) { return; }
  window.RT = window.RT || { tools: [], register: function (t) { this.tools.push(t); } };
  var KEY = "rt:notes";
  var COLORS = ["#fdf3a8", "#f8c8c8", "#c9e7c3", "#bfd8f7", "#e3c6ee"];
  var NAMES = ["زرد", "صورتی", "سبز", "آبی", "بنفش"];

  function fa(v) { return String(v).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".charAt(+d); }); }
  function cidx(c) { var i = COLORS.indexOf(c); return i < 0 ? 0 : i; }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) { return []; }
      var data = JSON.parse(raw);
      if (!data || Object.prototype.toString.call(data) !== "[object Array]") { return []; }
      return data.filter(function (n) { return n && typeof n === "object"; }).map(function (n) {
        return { id: String(n.id || ("n" + Math.random().toString(36).slice(2))),
          text: typeof n.text === "string" ? n.text : "",
          color: COLORS.indexOf(n.color) >= 0 ? n.color : COLORS[0],
          star: !!n.star, created: n.created || new Date().toISOString() };
      });
    } catch (e) { return []; }
  }
  function save(list) { try { window.localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
  function when(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) { return "—"; }
    function p(x) { return (x < 10 ? "۰" : "") + fa(x); }
    return p(d.getFullYear()) + "/" + p(d.getMonth() + 1) + "/" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function timeOf(n) { var t = new Date(n.created).getTime(); return isNaN(t) ? 0 : t; }
  function byNewest(a, b) { return timeOf(b) - timeOf(a); }
  function uid() { return "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function mount(el) {
    if (!window.RT) { return; }
    var list = load(), q = "", only = false, sort = "new", edit = null, draft = null, flash = "", ft = null;
    el.setAttribute("dir", "rtl");
    el.innerHTML =
      '<div class="ow-card" style="direction:rtl;text-align:right;padding:14px;border-radius:14px">' +
        '<div class="ow-actions" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
          '<button class="ow-btn ow-btn-primary" data-top="add">🗒 یادداشت تازه</button>' +
          '<button class="ow-btn" data-top="export">⬇️ خروجی متنی</button>' +
          '<button class="ow-btn" data-top="clear">🧹 پاک‌کردن همه</button></div>' +
        '<div class="ow-field" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px">' +
          '<input class="ow-field" data-top="search" type="search" placeholder="جست‌وجو در یادداشت‌ها…" style="flex:1;min-width:160px;padding:8px 10px" />' +
          '<button class="ow-btn ow-btn-sm" data-top="star"></button>' +
          '<button class="ow-btn ow-btn-sm" data-top="sort"></button></div>' +
        '<div class="ow-msg" data-msg style="margin-top:8px;font-size:13px;opacity:.85"></div>' +
        '<div class="ow-grid" data-grid style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px;margin-top:10px"></div>' +
      '</div>';
    var sInp = el.querySelector('[data-top="search"]'), bStar = el.querySelector('[data-top="star"]'),
      bSort = el.querySelector('[data-top="sort"]'), msg = el.querySelector("[data-msg]"), grid = el.querySelector("[data-grid]");

    function find(id) { for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } } return null; }
    function drop(id) { list = list.filter(function (n) { return n.id !== id; }); }
    function visible() {
      var k = q.trim().toLowerCase();
      var out = list.filter(function (n) {
        if (only && !n.star) { return false; }
        if (k && n.text.toLowerCase().indexOf(k) < 0) { return false; }
        return true;
      });
      out.sort(function (a, b) { if (sort === "star" && a.star !== b.star) { return a.star ? -1 : 1; } return byNewest(a, b); });
      return out;
    }
    function say(t) { flash = t; if (ft) { clearTimeout(ft); } ft = setTimeout(function () { flash = ""; ft = null; render(); }, 2200); }
    function card(n) {
      var head = '<div style="display:flex;gap:6px;align-items:center;justify-content:space-between">' +
          '<span class="ow-badge" style="font-size:11px">' + NAMES[cidx(n.color)] + '</span>' +
          (n.star ? '<span class="ow-badge" style="font-size:11px">★ مهم</span>' : '') + '</div>';
      var shell = ' class="ow-note" data-id="' + esc(n.id) + '" style="background:' + n.color +
        ';padding:10px;border-radius:12px;direction:rtl;text-align:right;box-shadow:0 1px 4px rgba(0,0,0,.12)"';
      if (edit === n.id) {
        return '<div' + shell + '>' + head +
          '<div class="ow-field" style="margin-top:8px"><textarea class="ow-field" data-edit rows="4" style="width:100%;box-sizing:border-box;resize:vertical;padding:8px">' + esc(draft == null ? n.text : draft) + '</textarea></div>' +
          '<div class="ow-actions" style="display:flex;gap:6px;margin-top:8px">' +
            '<button class="ow-btn ow-btn-sm ow-btn-primary" data-act="save">ذخیره</button>' +
            '<button class="ow-btn ow-btn-sm" data-act="cancel">بی‌خیال</button></div></div>';
      }
      return '<div' + shell + '>' + head +
        '<div style="margin-top:8px;white-space:pre-wrap;word-break:break-word;min-height:34px;line-height:1.7">' +
          (n.text ? esc(n.text) : '<span style="opacity:.55">بدون متن…</span>') + '</div>' +
        '<div style="margin-top:8px;font-size:11px;opacity:.7">🕒 ' + when(n.created) + '</div>' +
        '<div class="ow-actions" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' +
          '<button class="ow-btn ow-btn-sm" data-act="edit">✏️ ویرایش</button>' +
          '<button class="ow-btn ow-btn-sm" data-act="star">' + (n.star ? "★" : "☆") + '</button>' +
          '<button class="ow-btn ow-btn-sm" data-act="color">🎨</button>' +
          '<button class="ow-btn ow-btn-sm" data-act="del">🗑</button></div></div>';
    }
    function render() {
      if (edit != null) { var cur = grid.querySelector("[data-edit]"); if (cur) { draft = cur.value; } }
      var items = visible();
      var stars = list.filter(function (n) { return n.star; }).length;
      msg.textContent = fa(list.length) + " یادداشت (" + fa(stars) + " مهم) · نمایش " + fa(items.length) + (flash ? " — " + flash : "");
      bStar.textContent = only ? "★ فقط مهم‌ها" : "☆ فقط مهم‌ها";
      bSort.textContent = sort === "star" ? "⇅ مهم‌ترین" : "⇅ جدیدترین";
      if (!items.length) {
        grid.innerHTML = '<div class="ow-note" style="padding:14px;border-radius:12px;background:rgba(127,127,127,.12);text-align:center;opacity:.8">' +
          (list.length ? "یادداشتی با این فیلتر پیدا نشد." : "هنوز یادداشتی ندارید؛ «یادداشت تازه» را بزنید.") + '</div>';
        return;
      }
      grid.innerHTML = items.map(card).join("");
    }
    function exportTxt() {
      var lines = ["یادداشت‌های من — رهنما", "تاریخ خروجی: " + when(new Date().toISOString()), "──────────────", ""];
      var items = list.slice().sort(byNewest);
      if (!items.length) { lines.push("(خالی)"); }
      items.forEach(function (n, i) {
        lines.push(fa(i + 1) + ") " + (n.star ? "[مهم] " : "") + when(n.created));
        lines.push(n.text || "(بدون متن)"); lines.push("");
      });
      try {
        var url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/plain;charset=utf-8" }));
        var a = document.createElement("a");
        a.href = url; a.setAttribute("download", "rahnama-notes.txt");
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        say("خروجی متنی گرفته شد");
      } catch (e) { say("گرفتن خروجی ناموفق بود"); }
      render();
    }

    el.addEventListener("click", function (ev) {
      var node = ev.target;
      var top = node.closest ? node.closest("[data-top]") : null;
      if (top && el.contains(top)) {
        var act = top.getAttribute("data-top");
        if (act === "add") {
          var n = { id: uid(), text: "", color: COLORS[0], star: false, created: new Date().toISOString() };
          list.unshift(n); edit = n.id; draft = ""; q = ""; sInp.value = "";
          save(list); render();
          var ta = grid.querySelector("[data-edit]"); if (ta) { ta.focus(); }
          return;
        }
        if (act === "export") { exportTxt(); return; }
        if (act === "clear") {
          if (!list.length) { say("یادداشتی برای پاک‌کردن نیست"); render(); return; }
          if (window.confirm("همهٔ " + fa(list.length) + " یادداشت پاک شود؟ این کار برگشت‌پذیر نیست.")) { list = []; edit = null; draft = null; save(list); say("همه پاک شد"); render(); }
          return;
        }
        if (act === "star") { only = !only; render(); return; }
        if (act === "sort") { sort = sort === "new" ? "star" : "new"; render(); return; }
      }
      var btn = node.closest ? node.closest("[data-act]") : null;
      if (!btn || !grid.contains(btn)) { return; }
      var host = btn.closest("[data-id]"), note = host ? find(host.getAttribute("data-id")) : null;
      if (!note) { return; }
      var a2 = btn.getAttribute("data-act");
      if (a2 === "save") { var t = grid.querySelector("[data-edit]"); note.text = (t ? t.value : draft || "").replace(/\s+$/, ""); edit = null; draft = null; save(list); say("ذخیره شد"); render(); }
      else if (a2 === "cancel") { var wasEmpty = !note.text; edit = null; draft = null; if (wasEmpty) { drop(note.id); save(list); } render(); }
      else if (a2 === "edit") { edit = note.id; draft = note.text; render(); var te = grid.querySelector("[data-edit]"); if (te) { te.focus(); } }
      else if (a2 === "star") { note.star = !note.star; save(list); say(note.star ? "مهم شد" : "از مهم‌ها برداشته شد"); render(); }
      else if (a2 === "color") { note.color = COLORS[(cidx(note.color) + 1) % COLORS.length]; save(list); render(); }
      else if (a2 === "del") { if (window.confirm("این یادداشت حذف شود؟")) { drop(note.id); if (edit === note.id) { edit = null; draft = null; } save(list); say("حذف شد"); render(); } }
    });

    sInp.addEventListener("input", function () { q = sInp.value; render(); });
    render();
  }

  window.RT.register({
    id: "notes",
    name: "یادداشت‌های من",
    icon: "🗒",
    desc: "یادداشت چسبان با رنگ، جست‌وجو، ستاره و خروجی",
    cat: "مطالعه",
    mount: function (el) { if (!window.RT) { return; } mount(el); }
  });
})();
