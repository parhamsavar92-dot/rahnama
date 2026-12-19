/* ==========================================================================
   رهنما — تختهٔ اشتراکی کلاس مجازی (board.js)
   --------------------------------------------------------------------------
   هر عنصر تخته (خط، یادداشت، متن، عکس، استیکر) یک ردیف مستقل در سرور است.
   این صفحه هر ۲ ثانیه یک‌بار «ضربان حضور» می‌فرستد و عنصرهای تازه‌تر از
   آخرین همگام‌سازی را می‌گیرد؛ پس همه هم‌زمان چیزی را می‌بینند.
   ویرایش و پاک‌کردن هر عنصر فقط برای صاحبش (و مدیر) مجاز است.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(s, r) { return (r || D).querySelector(s); }
  function el(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }

  var CLS = (new URLSearchParams(location.search).get("class")) || "main";
  var COLORS = ["#6d5efc", "#0ea5e9", "#16a34a", "#f59e0b", "#ef4444", "#a855f7", "#111827", "#64748b"];
  var STICKERS = ["⭐", "✅", "❌", "❓", "❗", "💡", "📌", "🔥", "🎯", "📚", "✏️", "🧮", "🧪", "🌍", "🕌", "🏆", "👍", "🤔", "🎉", "❤️", "⚡", "🌟"];
  var SNAP = 20;

  var STAGE, ITEMS_BOX, LINES, CURSORS, CF, WRAP;
  var TOOL = "select", COLOR = COLORS[0], SIZE = 4, GRIDON = true, GLOWON = true, PICK = STICKERS[0];
  var ME = null, MAP = {}, PRES = {}, SEL = "", SINCE = 0, HIST = [], CUR = { x: 0, y: 0 };
  var POLL_MS = 2000, timer = null, busy = false, lastSent = 0;

  function say(kind, text) {
    var m = $("#bdMsg"); if (!m) return;
    m.className = "ow-msg " + (kind || "");
    m.textContent = text || "";
    if (kind === "good") W.setTimeout(function () { if (m.textContent === text) m.className = "ow-msg"; }, 5000);
  }
  function api(method, path, body) {
    var init = { method: method, credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" } };
    if (body) init.body = JSON.stringify(body);
    return fetch(path + (path.indexOf("?") > -1 ? "&" : "?") + "class=" + encodeURIComponent(CLS), init)
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: "پاسخ نامعتبر" }; }); });
  }
  function snap(v) { return GRIDON ? Math.round(v / SNAP) * SNAP : Math.round(v); }

  /* ---------------- نمایش یک عنصر ---------------- */
  function strokeEl(it) {
    var g = D.createElementNS("http://www.w3.org/2000/svg", "polyline");
    g.setAttribute("data-id", it.id);
    paintStroke(g, it);
    return g;
  }
  function paintStroke(node, it) {
    var pts = [];
    try { pts = JSON.parse(it.data || "[]"); } catch (e) { pts = []; }
    if (!(pts instanceof Array)) pts = [];
    var d = pts.map(function (p) { return (Array.isArray(p) ? (+p[0] || 0) + "," + (+p[1] || 0) : ""); }).filter(Boolean).join(" ");
    node.setAttribute("points", d);
    node.setAttribute("stroke", it.color || COLOR);
    node.setAttribute("stroke-width", it.size || SIZE);
    node.setAttribute("data-glow", GLOWON && (it.kind === "stroke") ? "1" : "0");
    node.style.color = it.color || COLOR;
  }
  function itemBody(it) {
    var body;
    if (it.kind === "image") {
      body = '<img src="' + esc(it.data) + '" alt="' + esc(it.label || "تصویر تخته") + '" loading="lazy">';
    } else {
      body = esc(it.text || "");
    }
    return body + '<span class="bd-meta">' + esc((it.authorName || "").slice(0, 14)) + "</span>";
  }
  function applyItem(it) {
    if (!it || !it.id) return;
    if (it.deleted) {
      if (it.kind === "stroke") { var s = $('[data-id="' + it.id + '"]', LINES); if (s) s.remove(); }
      var n = MAP[it.id];
      if (n && n.node) n.node.remove();
      delete MAP[it.id];
      if (SEL === it.id) select("");
      return;
    }
    if (it.kind === "stroke") {
      var svg = $('[data-id="' + it.id + '"]', LINES);
      if (!svg) { LINES.appendChild(strokeEl(it)); }
      else paintStroke(svg, it);
      MAP[it.id] = { it: it, node: null };
      return;
    }
    var rec = MAP[it.id];
    var node = rec && rec.node;
    if (!node) { node = el("div", "bd-it"); ITEMS_BOX.appendChild(node); }
    node.setAttribute("data-id", it.id);
    node.setAttribute("data-kind", it.kind);
    node.setAttribute("data-mine", it.author === (ME && ME.id) ? "1" : "0");
    node.innerHTML = itemBody(it);
    if (it.kind === "note") {
      node.style.background = it.color || "#fde68a";
      node.style.color = "#1f2937";
    }
    if (it.kind === "text") node.style.color = it.color || "var(--text)";
    if (it.kind === "sticker") node.style.fontSize = (it.size ? it.size * 3.5 : 56) + "px";
    node.style.left = it.x + "px";
    node.style.top = it.y + "px";
    node.style.width = Math.max(28, it.w) + "px";
    node.style.minHeight = it.height === 0 ? "" : Math.max(24, it.h) + "px";
    node.style.zIndex = 10 + (it.z || 1);
    node.style.transform = it.rot ? "rotate(" + it.rot + "deg)" : "";
    MAP[it.id] = { it: it, node: node };
    if (SEL === it.id) node.setAttribute("data-sel", "1");
  }
  function select(id) {
    Object.keys(MAP).forEach(function (k) { if (MAP[k].node) MAP[k].node.removeAttribute("data-sel"); });
    SEL = id || "";
    var bar = $("#bdSelBar");
    if (!SEL) { bar.hidden = true; return; }
    var rec = MAP[SEL];
    if (rec && rec.node) rec.node.setAttribute("data-sel", "1");
    var mine = rec && rec.it.author === (ME && ME.id);
    bar.hidden = false;
    $("#bdSelInfo").textContent = "انتخاب‌شده: " + (rec ? (rec.it.kind === "stroke" ? "خط" : rec.it.kind === "image" ? "عکس" : rec.it.kind === "sticker" ? "استیکر" : "متن") : "") +
      (mine ? " (مال تو)" : " (مال دیگری — فقط خواندن)");
    Array.prototype.slice.call(bar.querySelectorAll("[data-sel]")).forEach(function (b) {
      var k = b.getAttribute("data-sel");
      b.disabled = !mine && (k === "edit" || k === "del");
    });
  }

  /* ---------------- ذخیره / پاک‌کردن ---------------- */
  function put(item, quiet) {
    return api("POST", "/api/board/put", item).then(function (j) {
      if (!j.ok) { if (!quiet) say("bad", j.error || "ذخیره نشد."); return null; }
      applyItem(j.item);
      HIST.push(j.item.id);
      if (j.item.updatedAt > SINCE) SINCE = j.item.updatedAt;
      return j.item;
    }).catch(function () { if (!quiet) say("bad", "ارتباط با سرور برقرار نشد."); return null; });
  }
  function del(id) {
    api("POST", "/api/board/del", { id: id }).then(function (j) {
      if (!j.ok) { say("bad", j.error || "پاک نشد."); return; }
      applyItem({ id: id, deleted: true, kind: (MAP[id] && MAP[id].it.kind) || "" });
      say("good", "پاک شد.");
    });
  }

  /* ---------------- همگام‌سازی ---------------- */
  function sync() {
    if (busy) return;
    busy = true;
    api("POST", "/api/board/hello", { x: CUR.x, y: CUR.y, tool: TOOL })
      .catch(function () { return {}; })
      .then(function () { return api("GET", "/api/board/list?since=" + SINCE); })
      .then(function (j) {
        if (!j || j.ok !== true) {
          if (j && (j.error === undefined || /وارد حساب/.test(j.error || ""))) { gate(j.error); return; }
          return;
        }
        (j.items || []).forEach(function (it) {
          applyItem(it);
          if (it.updatedAt > SINCE) SINCE = it.updatedAt;
        });
        var first = !$("#bdState").getAttribute("data-ok");
        $("#bdState").setAttribute("data-ok", "1");
        $("#bdState").textContent = "هم‌زمان · " + new Date().toLocaleTimeString("fa-IR");
        if (first) say("good", "به تختهٔ کلاس وصل شدی.");
        var clear = $("#bdClear");
        if (clear) clear.hidden = !j.canClear;
        PRES = {};
        (j.presence || []).forEach(function (p) { if (p && p.id && (!ME || p.id !== ME.id)) PRES[p.id] = p; });
        paintPresence();
      })
      .catch(function () { try { $("#bdState").textContent = "اتصال قطع شد — تلاش دوباره…"; } catch (e) { } })
      .then(function () { busy = false; });
  }
  function gate(msg) {
    var g = $("#bdGate");
    if (g) { g.hidden = false; g.querySelector("p").textContent = msg || "برای استفاده از تخته باید وارد حساب شوی."; }
    say("info", msg || "برای استفاده از تخته باید وارد حساب شوی.");
    if (timer) { clearInterval(timer); timer = null; }
  }
  function paintPresence() {
    var ids = Object.keys(PRES);
    $("#bdOnline").textContent = "حاضر: " + fa(ids.length + (ME ? 1 : 0));
    CURSORS.innerHTML = "";
    ids.forEach(function (k) {
      var p = PRES[k];
      var c = el("div", "bd-cur" + (GLOWON ? " bd-laser" : ""));
      c.style.left = Math.max(0, Math.min(2380, +p.x || 0)) + "px";
      c.style.top = Math.max(0, Math.min(1580, +p.y || 0)) + "px";
      c.style.color = COLORS[(String(p.id).charCodeAt(0) + (p.id.length || 0)) % COLORS.length];
      c.innerHTML = "<i></i><b><span>" + esc(String(p.name || "کاربر").slice(0, 12)) + "</span></b>";
      CURSORS.appendChild(c);
    });
  }

  /* ---------------- کاغذرنگی ---------------- */
  function confetti() {
    var top = (WRAP ? WRAP.scrollTop : 0) + 40;
    var left = (WRAP ? WRAP.scrollLeft : 0);
    for (var i = 0; i < 44; i++) {
      (function (i) {
        var b = el("i");
        b.style.left = (left + Math.random() * (WRAP ? WRAP.clientWidth : 800)) + "px";
        b.style.top = top + "px";
        b.style.background = COLORS[i % COLORS.length];
        b.style.animationDelay = (Math.random() * 220) + "ms";
        CF.appendChild(b);
        W.setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 2000);
      })(i);
    }
  }

  /* ---------------- عکس ---------------- */
  function shrink(file, cb) {
    var fr = new FileReader();
    fr.onerror = function () { cb(null, "فایل خوانده نشد."); };
    fr.onload = function () {
      var img = new Image();
      img.onerror = function () { cb(null, "این فایل عکس خوانده نشد."); };
      img.onload = function () {
        var max = 1280, w = img.naturalWidth, h = img.naturalHeight;
        if (w > max || h > max) { var r = Math.min(max / w, max / h); w = Math.round(w * r); h = Math.round(h * r); }
        var c = D.createElement("canvas");
        c.width = w; c.height = h;
        try { c.getContext("2d").drawImage(img, 0, 0, w, h); } catch (e) { cb(null, "پردازش عکس ممکن نشد."); return; }
        var q = 0.76, out = c.toDataURL("image/jpeg", q);
        while (out.length > 215000 && q > 0.36) { q -= 0.12; out = c.toDataURL("image/jpeg", q); }
        if (out.length > 240000) { cb(null, "حجم عکس پس از فشرده‌سازی هم زیاد است؛ عکس کوچک‌تری انتخاب کن."); return; }
        cb({ data: out, w: w, h: h }, null);
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function placeImage(file) {
    say("info", "در حال آماده‌سازی عکس…");
    shrink(file, function (r, e) {
      if (e) { say("bad", e); return; }
      var dispW = Math.min(420, r.w), dispH = Math.round(r.h * (dispW / r.w));
      var x = Math.max(0, Math.min(2400 - dispW, (WRAP ? WRAP.scrollLeft + WRAP.clientWidth / 2 - dispW / 2 : 60)));
      var y = Math.max(0, Math.min(1600 - dispH, (WRAP ? WRAP.scrollTop + 60 : 60)));
      put({ kind: "image", x: snap(x), y: snap(y), w: dispW, h: dispH, data: r.data, label: (file.name || "عکس").slice(0, 60), z: Date.now() % 900 })
        .then(function (it) { if (it) say("good", "عکس روی تخته گذاشته شد."); });
    });
  }

  /* ---------------- تعامل با صحنه ---------------- */
  function stagePt(e) {
    var r = STAGE.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  var drawing = null, dragging = null;

  function onDown(e) {
    if (e.button !== 0) return;
    var p = stagePt(e);
    CUR = p;
    var hitNode = e.target.closest ? e.target.closest(".bd-it") : null;

    if (TOOL === "select" || (!hitNode && TOOL === "select")) {
      if (hitNode) {
        select(hitNode.getAttribute("data-id"));
        var rec = MAP[SEL];
        if (rec && rec.it.author === (ME && ME.id)) {
          dragging = { id: SEL, dx: p.x - rec.it.x, dy: p.y - rec.it.y, moved: false };
          STAGE.setPointerCapture && STAGE.setPointerCapture(e.pointerId);
        }
      } else select("");
      return;
    }
    if (TOOL === "pen") {
      drawing = { pts: [[snap(p.x), snap(p.y)]], node: null, color: COLOR, size: SIZE };
      var t = D.createElementNS("http://www.w3.org/2000/svg", "polyline");
      t.setAttribute("data-id", "tmp");
      t.setAttribute("stroke", COLOR);
      t.setAttribute("stroke-width", SIZE);
      t.setAttribute("data-glow", GLOWON ? "1" : "0");
      t.style.color = COLOR;
      LINES.appendChild(t);
      drawing.node = t;
      STAGE.setPointerCapture && STAGE.setPointerCapture(e.pointerId);
      return;
    }
    if (TOOL === "note" || TOOL === "text") {
      var w = TOOL === "note" ? 220 : 260;
      put({
        kind: TOOL, x: snap(p.x) - 10, y: snap(p.y) - 10, w: w, h: TOOL === "note" ? 110 : 60,
        color: TOOL === "note" ? "#fde68a" : COLOR, text: TOOL === "note" ? "یادداشت من — دوبار کلیک کن" : "متن من — دوبار کلیک کن",
        size: 16, z: Date.now() % 900
      }).then(function (it) { if (it) { select(it.id); editText(true); } });
      return;
    }
    if (TOOL === "sticker") {
      put({ kind: "sticker", x: snap(p.x) - 30, y: snap(p.y) - 30, w: 72, h: 72, text: PICK, size: 20, z: Date.now() % 900 });
      return;
    }
  }
  function onMove(e) {
    var p = stagePt(e);
    CUR = p;
    if (drawing) {
      var last = drawing.pts[drawing.pts.length - 1];
      if (Math.abs(p.x - last[0]) > 3 || Math.abs(p.y - last[1]) > 3) {
        if (drawing.pts.length < 300) {
          drawing.pts.push([snap(p.x), snap(p.y)]);
          drawing.node.setAttribute("points", drawing.pts.map(function (q) { return q[0] + "," + q[1]; }).join(" "));
        }
      }
      return;
    }
    if (dragging) {
      var rec = MAP[dragging.id];
      if (!rec) return;
      var nx = Math.max(0, Math.min(2400 - rec.it.w, snap(p.x - dragging.dx)));
      var ny = Math.max(0, Math.min(1600 - rec.it.h, snap(p.y - dragging.dy)));
      rec.it.x = nx; rec.it.y = ny;
      rec.node.style.left = nx + "px";
      rec.node.style.top = ny + "px";
      dragging.moved = true;
    }
  }
  function onUp() {
    if (drawing) {
      var d = drawing; drawing = null;
      if (d.node && d.node.parentNode) d.node.remove();
      if (d.pts.length < 2) return;
      var xs = d.pts.map(function (q) { return q[0]; }), ys = d.pts.map(function (q) { return q[1]; });
      var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
      /* خط همان لحظه روی تخته می‌ماند و منتظر پاسخ سرور نمی‌شود؛ پیش‌تر خط موقت
         پاک می‌شد و تا رسیدن پاسخ (یا اگر پاسخ نمی‌رسید هیچ‌وقت) ناپدید می‌ماند. */
      var tmpStroke = {
        id: "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        kind: "stroke", x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0,
        data: JSON.stringify(d.pts), color: d.color, size: d.size, z: Date.now() % 900
      };
      applyItem(tmpStroke);
      put(tmpStroke).then(function (it) {
        if (it) return;
        setTimeout(function () {
          put(tmpStroke).then(function (it2) {
            if (!it2) { applyItem({ id: tmpStroke.id, deleted: true, kind: "stroke" }); say("bad", "خط ذخیره نشد؛ دوباره بکش."); }
          });
        }, 1200);
      });
      return;
    }
    if (dragging) {
      var id = dragging.id, moved = dragging.moved;
      dragging = null;
      if (moved) {
        var rec = MAP[id];
        if (rec) put({ id: id, kind: rec.it.kind, x: rec.it.x, y: rec.it.y, w: rec.it.w, h: rec.it.h, rot: rec.it.rot, z: rec.it.z, color: rec.it.color, size: rec.it.size, text: rec.it.text, data: rec.it.data, label: rec.it.label }, true);
      }
    }
  }

  /* ---------------- ویرایش متن ---------------- */
  function editText(force) {
    var rec = MAP[SEL];
    if (!rec || !rec.node) { say("bad", "اول یک یادداشت یا متن را انتخاب کن."); return; }
    if (rec.it.author !== (ME && ME.id)) { say("bad", "فقط صاحب عنصر می‌تواند ویرایشش کند."); return; }
    if (rec.it.kind !== "note" && rec.it.kind !== "text" && rec.it.kind !== "sticker") { say("bad", "این نوع عنصر متن قابل ویرایش ندارد."); return; }
    var node = rec.node;
    node.setAttribute("contenteditable", "true");
    node.focus();
    try {
      var rng = D.createRange(); rng.selectNodeContents(node);
      var s = W.getSelection(); s.removeAllRanges(); s.addRange(rng);
    } catch (e) { }
    if (force) node.textContent = node.textContent.replace(/^.*?—\s*دوبار کلیک کن\s*$/, "");
    var done = false;
    function finish() {
      if (done) return; done = true;
      node.removeAttribute("contenteditable");
      var txt = (node.textContent || "").replace(/\s+$/, "").slice(0, 600);
      rec.it.text = txt;
      applyItem(rec.it);
      put({ id: rec.it.id, kind: rec.it.kind, x: rec.it.x, y: rec.it.y, w: rec.it.w, h: rec.it.h, rot: rec.it.rot, z: rec.it.z, color: rec.it.color, size: rec.it.size, text: txt, label: rec.it.label }, true);
      say("good", "ذخیره شد.");
    }
    node.addEventListener("blur", finish, { once: true });
    node.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" || (ev.key === "Enter" && !ev.shiftKey)) { ev.preventDefault(); node.blur(); }
      ev.stopPropagation();
    });
  }

  /* ---------------- پیوندها ---------------- */
  function wire() {
    STAGE = $("#bdStage"); ITEMS_BOX = $("#bdItems"); LINES = $("#bdLines");
    CURSORS = $("#bdCursors"); CF = $("#bdConfettiLayer"); WRAP = $("#bdWrap");
    if (!STAGE) return;
    STAGE.setAttribute("data-tool", TOOL);

    var cbox = $("#bdColors");
    COLORS.forEach(function (c, i) {
      var b = el("button", "bd-c");
      b.type = "button"; b.style.background = c;
      b.setAttribute("aria-label", "رنگ " + c);
      b.setAttribute("aria-pressed", i === 0 ? "true" : "false");
      b.addEventListener("click", function () {
        COLOR = c;
        Array.prototype.slice.call(cbox.children).forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
      });
      cbox.appendChild(b);
    });

    var pal = $("#bdPalette");
    STICKERS.forEach(function (s) {
      var b = el("button", null, esc(s));
      b.type = "button";
      b.setAttribute("aria-label", "استیکر " + s);
      b.addEventListener("click", function () { PICK = s; setTool("sticker"); say("info", "استیکر «" + s + "» انتخاب شد؛ روی تخته بزن تا بچسبد."); });
      pal.appendChild(b);
    });

    Array.prototype.slice.call(D.querySelectorAll(".bd-t")).forEach(function (b) {
      b.addEventListener("click", function () { setTool(b.getAttribute("data-t")); });
    });
    $("#bdSize").addEventListener("input", function () { SIZE = +this.value || 4; });
    $("#bdGrid").addEventListener("change", function () { GRIDON = !!this.checked; });
    $("#bdGlow").addEventListener("change", function () {
      GLOWON = !!this.checked;
      Object.keys(MAP).forEach(function (k) { if (MAP[k].it.kind === "stroke") { var s = $('[data-id="' + k + '"]', LINES); if (s) paintStroke(s, MAP[k].it); } });
      paintPresence();
    });

    STAGE.addEventListener("pointerdown", onDown);
    STAGE.addEventListener("pointermove", onMove);
    STAGE.addEventListener("pointerup", onUp);
    STAGE.addEventListener("pointercancel", onUp);
    STAGE.addEventListener("dblclick", function (e) {
      var n = e.target.closest ? e.target.closest(".bd-it") : null;
      if (n) { select(n.getAttribute("data-id")); editText(); }
    });

    var selbar = $("#bdSelBar");
    selbar.addEventListener("click", function (e) {
      var b = e.target.closest("[data-sel]"); if (!b) return;
      var k = b.getAttribute("data-sel"), rec = MAP[SEL];
      if (!rec) return;
      var it = rec.it;
      if (k === "edit") editText();
      else if (k === "del") del(it.id);
      else if (k === "big" || k === "small") {
        var f = k === "big" ? 1.25 : 0.8;
        var w = Math.max(24, Math.round(it.w * f)), h = Math.max(24, Math.round(it.h * f));
        it.w = w; it.h = h;
        if (it.kind === "sticker") it.size = Math.max(8, Math.min(64, Math.round((it.size || 20) * f)));
        applyItem(it);
        put({ id: it.id, kind: it.kind, x: it.x, y: it.y, w: w, h: h, rot: it.rot, z: it.z, color: it.color, size: it.size, text: it.text, data: it.data, label: it.label }, true);
      } else if (k === "rot") {
        it.rot = ((it.rot || 0) + 15) % 360;
        applyItem(it);
        put({ id: it.id, kind: it.kind, x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rot, z: it.z, color: it.color, size: it.size, text: it.text, data: it.data, label: it.label }, true);
      } else if (k === "front") {
        it.z = 950 + Math.floor(Math.random() * 40);
        applyItem(it);
        put({ id: it.id, kind: it.kind, x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rot, z: it.z, color: it.color, size: it.size, text: it.text, data: it.data, label: it.label }, true);
      }
    });

    $("#bdFile").addEventListener("change", function () { if (this.files && this.files[0]) placeImage(this.files[0]); this.value = ""; });
    $("#bdConfetti").addEventListener("click", confetti);
    $("#bdUndo").addEventListener("click", function () {
      var id = HIST.pop();
      if (!id) { say("info", "چیزی برای واگرد نیست."); return; }
      del(id);
    });
    $("#bdExport").addEventListener("click", function () {
      var all = Object.keys(MAP).map(function (k) { return MAP[k].it; });
      var blob = new Blob([JSON.stringify({ class: CLS, exportedAt: new Date().toISOString(), items: all }, null, 2)], { type: "application/json" });
      var a = el("a");
      a.href = URL.createObjectURL(blob);
      a.download = "rahnama-board-" + CLS + ".json";
      D.body.appendChild(a); a.click(); a.remove();
      say("good", "خروجی گرفته شد (" + fa(all.length) + " عنصر).");
    });
    $("#bdPrint").addEventListener("click", function () { W.print(); });
    $("#bdClear").addEventListener("click", function () {
      if (!W.confirm("همهٔ عنصرهای این تخته پاک شود؟ این کار برگشت‌پذیر نیست.")) return;
      api("POST", "/api/board/clear", {}).then(function (j) {
        if (!j.ok) { say("bad", j.error || "پاک نشد."); return; }
        Object.keys(MAP).forEach(function (k) { applyItem({ id: k, deleted: true, kind: MAP[k].it.kind }); });
        say("good", "تخته پاک شد.");
      });
    });

    D.addEventListener("keydown", function (e) {
      var t = e.target;
      if (t && (t.isContentEditable || /input|textarea|select/i.test(t.tagName || ""))) return;
      if (e.key === "Escape") { select(""); return; }
      if (e.key === "Delete" || e.key === "Backspace") { if (SEL) { e.preventDefault(); del(SEL); } return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) { e.preventDefault(); $("#bdUndo").click(); return; }
      if (SEL && e.key.indexOf("Arrow") === 0) {
        var rec = MAP[SEL];
        if (!rec || rec.it.author !== (ME && ME.id)) return;
        e.preventDefault();
        var s = e.shiftKey ? 1 : SNAP;
        if (e.key === "ArrowUp") rec.it.y = Math.max(0, rec.it.y - s);
        if (e.key === "ArrowDown") rec.it.y = Math.min(1600 - rec.it.h, rec.it.y + s);
        if (e.key === "ArrowLeft") rec.it.x = Math.max(0, rec.it.x - s);
        if (e.key === "ArrowRight") rec.it.x = Math.min(2400 - rec.it.w, rec.it.x + s);
        applyItem(rec.it);
        put({ id: rec.it.id, kind: rec.it.kind, x: rec.it.x, y: rec.it.y, w: rec.it.w, h: rec.it.h, rot: rec.it.rot, z: rec.it.z, color: rec.it.color, size: rec.it.size, text: rec.it.text, data: rec.it.data, label: rec.it.label }, true);
      }
    });
    D.addEventListener("paste", function (e) {
      var items = (e.clipboardData && e.clipboardData.items) || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf("image") === 0) {
          var f = items[i].getAsFile();
          if (f) { placeImage(f); e.preventDefault(); return; }
        }
      }
    });
    W.addEventListener("beforeunload", function () { if (timer) clearInterval(timer); });
  }
  function setTool(t) {
    TOOL = t;
    STAGE.setAttribute("data-tool", t);
    Array.prototype.slice.call(D.querySelectorAll(".bd-t")).forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-t") === t ? "true" : "false");
    });
    $("#bdPalette").hidden = t !== "sticker";
    if (t !== "select") select("");
  }

  /* ---------------- آغاز ---------------- */
  function start() {
    wire();
    if (!STAGE) return;
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        ME = (j && j.user) || null;
        $("#bdWho").textContent = ME ? (ME.name || "کاربر") + " · " + (ME.roleFa || ME.role || "") : "مهمان";
        if (!ME) { gate("برای استفاده از تختهٔ کلاس باید وارد حساب شوی."); return; }
        sync();
        /* تخته از این پس با رویداد زنده تازه می‌شود؛ پرس‌وجوی دوره‌ای فقط
           پشتیبان است (اگر کانال زنده در دسترس نباشد). POLL_MS قبلاً ۲ ثانیه
           بود و روی کلاس سی‌نفره، بار بی‌دلیل می‌ساخت. */
        if (W.HK && W.HK.live) W.HK.live.on("board", sync).on("class", sync);
        timer = W.setInterval(sync, 20000);
        say("info", "آماده‌ای. ابزار را انتخاب کن و روی تخته بزن.");
      })
      .catch(function () { gate("ارتباط با سرور برقرار نشد."); });
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();

/* ==========================================================================
   بهینه‌سازی تخته برای کلاسِ سی‌نفره + قفل تخته
   --------------------------------------------------------------------------
   ۱) وقتی زبانهٔ مرورگر پنهان است، درخواست‌های تخته کوتاه‌میشوند.
      با سی دانش‌آموز که همه زبانه را باز گذاشته‌اند، این تنها کار مؤثر برای
      کم‌کردن بار سرور است: تقریباً همهٔ درخواست‌های بی‌فایده حذف می‌شوند.
   ۲) وقتی معلم تخته را قفل می‌کند، لایه‌ای روی تخته می‌آید تا کسی نتواند
      بنویسد یا چیزی را جابه‌جا کند، و یک نوار هشدار نشان داده می‌شود.
   ۳) معلم و مالک یک دکمهٔ شناور «قفل/آزاد» می‌بینند.
   جدا نوشته شده تا به کد اصلی تخته دست نزنیم.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  var LOCKED = false, CANLOCK = false, BANNER = null, OVERLAY = null, BTN = null;

  /* ---------- ۱. توقف درخواست‌های تخته در زبانهٔ پنهان ---------- */
  var realFetch = W.fetch ? W.fetch.bind(W) : null;
  if (realFetch) {
    W.fetch = function (input, init) {
      var u = "";
      try { u = typeof input === "string" ? input : (input && input.url) || ""; } catch (e) { }
      var isBoard = u.indexOf("/api/board/") > -1;
      /* فقط درخواست‌های دوره‌ای تخته را در زبانهٔ پنهان رد می‌کنیم؛
         نوشتن‌های کاربر (put/del/lock) هرگز متوقف نمی‌شوند. */
      var isPoll = isBoard && (u.indexOf("/list") > -1 || u.indexOf("/hello") > -1);
      if (isPoll && D.hidden) {
        return Promise.resolve(new Response(JSON.stringify({ ok: true, items: [], presence: [], paused: true }), {
          status: 200, headers: { "content-type": "application/json" }
        }));
      }
      return realFetch(input, init);
    };
  }

  /* ---------- ۲. خواندن وضعیت قفل از پاسخ تخته ---------- */
  function ensureUi() {
    var stage = D.getElementById("bdStage");
    var host = stage && stage.parentNode ? stage.parentNode : null;
    if (!host) return;

    if (!OVERLAY) {
      OVERLAY = D.createElement("div");
      OVERLAY.setAttribute("id", "bdLockVeil");
      OVERLAY.style.cssText = "position:absolute;inset:0;z-index:9;display:none;background:rgba(17,24,39,.04);cursor:not-allowed";
      host.appendChild(OVERLAY);
    }
    if (!BANNER) {
      BANNER = D.createElement("div");
      BANNER.setAttribute("id", "bdLockBanner");
      BANNER.style.cssText = "position:fixed;inset-inline:0;top:calc(var(--header-h,68px) + 6px);z-index:60;display:none;margin:0 auto;width:max-content;max-width:92vw;padding:8px 16px;border-radius:999px;font-size:.82rem;font-weight:800;background:#fef3c7;color:#92400e;box-shadow:0 8px 24px rgba(0,0,0,.12)";
      BANNER.textContent = "🔒 تخته را معلم قفل کرده است — فعلاً فقط تماشا کن.";
      D.body.appendChild(BANNER);
    }
    if (!BTN) {
      BTN = D.createElement("button");
      BTN.type = "button";
      BTN.setAttribute("id", "bdLockBtn");
      BTN.style.cssText = "position:fixed;inset-inline-start:18px;bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:61;display:none;padding:9px 16px;border-radius:999px;border:0;font:inherit;font-size:.82rem;font-weight:800;cursor:pointer;background:#6d5efc;color:#fff;box-shadow:0 10px 26px rgba(109,94,252,.35)";
      BTN.textContent = "🔒 قفل تخته";
      BTN.addEventListener("click", function () {
        var want = !LOCKED;
        BTN.disabled = true;
        realFetch("/api/board/lock?class=" + encodeURIComponent(clsId()), {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ on: want }), credentials: "same-origin"
        }).then(function (r) { return r.json().catch(function () { return null; }); })
          .then(function (j) {
            if (!j || !j.ok) { W.alert((j && j.error) || "قفل تغییر نکرد."); return; }
            LOCKED = !!j.locked; apply();
            BTN.textContent = LOCKED ? "🔓 آزادکردن تخته" : "🔒 قفل تخته";
          })
          .catch(function (e) { W.alert("ارتباط برقرار نشد: " + (e && e.message ? e.message : e)); })
          .then(function () { BTN.disabled = false; });
      });
      D.body.appendChild(BTN);
    }
  }

  function clsId() {
    try { return new URLSearchParams(W.location.search).get("class") || "main"; } catch (e) { return "main"; }
  }

  function apply() {
    ensureUi();
    var stage = D.getElementById("bdStage");
    if (stage) stage.style.cursor = LOCKED && !CANLOCK ? "not-allowed" : "";
    if (OVERLAY) OVERLAY.style.display = LOCKED && !CANLOCK ? "block" : "none";
    if (BANNER) BANNER.style.display = LOCKED ? "block" : "none";
    if (BTN) {
      BTN.style.display = CANLOCK ? "block" : "none";
      BTN.textContent = LOCKED ? "🔓 آزادکردن تخته" : "🔒 قفل تخته";
    }
  }

  /* پاسخ‌های تخته را نگاه می‌کنیم تا وضعیت قفل را بفهمیم */
  if (realFetch) {
    var wrapped = W.fetch;
    W.fetch = function (input, init) {
      var u = "";
      try { u = typeof input === "string" ? input : (input && input.url) || ""; } catch (e) { }
      var p = wrapped(input, init);
      if (u.indexOf("/api/board/list") > -1) {
        p.then(function (r) {
          try {
            r.clone().json().then(function (j) {
              if (!j || j.paused) return;
              var wasLocked = LOCKED, wasCan = CANLOCK;
              LOCKED = j.locked === true;
              CANLOCK = j.canLock === true;
              if (wasLocked !== LOCKED || wasCan !== CANLOCK) apply();
            }).catch(function () { });
          } catch (e) { }
        }).catch(function () { });
      }
      return p;
    };
  }

  function boot() { try { ensureUi(); apply(); } catch (e) { } }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 900); });
  else setTimeout(boot, 900);
  D.addEventListener("visibilitychange", function () { if (!D.hidden) setTimeout(boot, 300); });
})();
