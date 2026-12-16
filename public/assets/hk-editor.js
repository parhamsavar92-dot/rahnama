/* ==========================================================================
   رهنما — ویرایشگر جزوه (نسخهٔ ۱۱ — بازنویسی کامل و بی‌باگ)  |  assets/hk-editor.js
   ابزارها: متن، یادداشت چسبان، ماژیک نشانه‌گذاری، قلم آزاد، پاک‌کن،
            جابه‌جایی (دستگیرهٔ ⠿) و تغییر اندازه (گوشهٔ ◢)، واگرد/ازنو،
            پنهان‌کردن نشانه‌ها، پاک‌کردن همه، خروجی PDF و ویرایش خودِ متن جزوه.
   ذخیره: خودکار در localStorage (کلید g8:…) + هم‌گام‌سازی با حساب کاربری از
          طریق /api/jozve/ann تا روی همهٔ دستگاه‌ها همان نشانه‌ها دیده شوند.
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function toast(m, ms) {
    try { if (W.HK && W.HK.toast) { W.HK.toast(m, ms); return; } } catch (e) { }
    try { if (W.G8 && W.G8.toast) { W.G8.toast(m, ms); return; } } catch (e) { }
  }
  function LSget(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function LSset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function uid() { return "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function clamp(n, a, b) { n = +n; if (!isFinite(n)) n = a; return Math.max(a, Math.min(b, n)); }

  var COLORS = [
    { id: "yellow", bg: "#ffe066", ink: "#f2b705" },
    { id: "green", bg: "#a8e6a1", ink: "#2e9e4f" },
    { id: "pink", bg: "#ffb3c8", ink: "#e0466f" },
    { id: "blue", bg: "#a8d8ff", ink: "#2b7fd4" }
  ];

  var E = {
    on: false, tool: "select", color: COLORS[0], inkW: 3,
    host: null, layer: null, canvas: null, ctx: null, dpr: 1,
    items: [], sel: null, undoS: [], redoS: [], hidden: false,
    drag: null, saveT: 0, dirty: false, key: "", at: 0,
    cloud: "off"          /* off | on | err */
  };
  var PAGE = String(location.pathname || "/").slice(0, 300);

  function gradeOf() {
    var g = null;
    try { g = JSON.parse(localStorage.getItem("g8:grade")); } catch (e) { }
    return String(g || (D.body && D.body.getAttribute("data-grade")) || "8");
  }

  /* ═══════════════════════════ ذخیره و همگام‌سازی ═══════════════════════════ */

  function load() {
    E.key = "g8:edit:" + gradeOf() + ":" + location.pathname;
    var d = LSget(E.key, null);
    E.items = (d && Array.isArray(d.items)) ? cleanItems(d.items) : [];
    E.at = (d && +d.at) || 0;
  }

  function cleanItems(list) {
    var out = [];
    (list || []).forEach(function (it) {
      if (!it || typeof it !== "object") return;
      var k = ["text", "note", "rect", "ink"].indexOf(it.kind) > -1 ? it.kind : null;
      if (!k) return;
      var o = {
        id: String(it.id || uid()).slice(0, 40), kind: k,
        x: clamp(it.x, 0, 30000), y: clamp(it.y, 0, 30000),
        w: clamp(it.w, 0, 30000), h: clamp(it.h, 0, 30000),
        text: String(it.text == null ? "" : it.text).slice(0, 4000),
        color: /^#[0-9a-fA-F]{3,8}$/.test(String(it.color || "")) ? String(it.color) : null,
        opacity: it.opacity == null ? null : clamp(it.opacity, 0, 1)
      };
      if (k === "ink") {
        var pts = [];
        (Array.isArray(it.pts) ? it.pts : []).slice(0, 4000).forEach(function (p) {
          if (p && p.length >= 2 && isFinite(+p[0]) && isFinite(+p[1])) pts.push([clamp(p[0], 0, 30000), clamp(p[1], 0, 30000)]);
        });
        if (pts.length < 2) return;
        o.pts = pts;
      }
      if (k === "rect") {
        o.w = Math.max(6, o.w); o.h = Math.max(6, o.h);
        o.color = o.color || "#ffe066"; o.opacity = o.opacity == null ? 0.42 : o.opacity;
      }
      if ((k === "text" || k === "note") && !o.w) o.w = k === "note" ? 190 : 240;
      out.push(o);
    });
    return out.slice(0, 400);
  }

  function markDirty() {
    E.at = Date.now();
    E.dirty = true;
    var s = $(".hk-ed-save");
    if (s) { s.textContent = "ذخیره‌نشده…"; s.classList.add("is-dirty"); }
    if (E.saveT) clearTimeout(E.saveT);
    E.saveT = setTimeout(save, 650);
  }

  function saveLabel() {
    var s = $(".hk-ed-save");
    if (!s) return;
    s.classList.remove("is-dirty");
    s.textContent = "ذخیره شد ✓ " + (E.cloud === "on" ? "(هم‌گام با حسابت)" : "(روی این دستگاه)");
  }

  function save(opts) {
    var ok = LSset(E.key, { items: E.items, at: E.at || Date.now() });
    E.dirty = !ok;
    saveLabel();
    if (ok && !(opts && opts.noPush)) pushSoon(900);
    return ok;
  }

  function apiAnn(method, body) {
    var init = { method: method, credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" } };
    if (body) init.body = JSON.stringify(body);
    return fetch("/api/jozve/ann", init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j || {} }; });
    });
  }

  var pushT = 0, pushing = false, pushAgain = false;
  function pushSoon(ms) {
    if (pushT) clearTimeout(pushT);
    pushT = setTimeout(doPush, ms || 900);
  }
  function doPush() {
    if (pushing) { pushAgain = true; return; }
    pushing = true;
    var body = { p: PAGE, items: E.items, at: E.at || 0 };
    /* ویرایش متن جزوه (در صورت وجود) هم فرستاده می‌شود */
    var dmap = docStore(), dkeys = Object.keys(dmap);
    if (dkeys.length) { body.doc = JSON.stringify(dmap); body.docAt = docAt(); }
    apiAnn("POST", body).then(function (r) {
      pushing = false;
      if (r.status === 200 && r.j && r.j.ok) {
        E.cloud = "on"; saveLabel();
        if (r.j.at && r.j.at > E.at) { /* نسخهٔ تازه‌تر روی سرور است؛ دفعهٔ بعد کشیده می‌شود */ }
      } else if (r.status === 401) {
        E.cloud = "off"; saveLabel();
      } else {
        E.cloud = "err"; saveLabel();
      }
      if (pushAgain) { pushAgain = false; pushSoon(1200); }
    }).catch(function () {
      pushing = false; E.cloud = "err"; saveLabel();
      if (pushAgain) { pushAgain = false; pushSoon(2000); }
    });
  }

  function pullCloud() {
    return apiAnn("GET").then(function (r) {
      if (r.status !== 200 || !r.j || !r.j.ok) { E.cloud = r.status === 401 ? "off" : "err"; return; }
      E.cloud = "on";
      var pg = r.j.page;
      if (pg && Array.isArray(pg.items)) {
        var sat = +pg.at || 0;
        if (sat > (E.at || 0) && sat > 0) {
          E.items = cleanItems(pg.items);
          E.at = sat;
          LSset(E.key, { items: E.items, at: E.at });
          E.sel = null;
          render(); sizeLayer();
          toast("نسخهٔ ذخیره‌شده در حسابت بارگذاری شد.", 3000);
        }
      }
      if (pg && pg.doc && (+pg.docAt || 0) > docAt()) {
        try {
          var dm = typeof pg.doc === "string" ? JSON.parse(pg.doc) : pg.doc;
          if (dm && typeof dm === "object") {
            localStorage.setItem(DOC_KEY, JSON.stringify(dm));
            localStorage.setItem(DOC_KEY + ":at", String(+pg.docAt || Date.now()));
            docBase = $$("article.lesson").map(function (a) { return a.innerHTML; });
            applyDocEdits(true);
          }
        } catch (e) { }
      }
      saveLabel();
      if ((E.at || 0) > ((pg && +pg.at) || 0)) pushSoon(300);
    }).catch(function () { E.cloud = "err"; });
  }

  /* ═══════════════════════════ واگرد / ازنو ═══════════════════════════ */
  function pushUndo() {
    E.undoS.push(JSON.stringify(E.items));
    if (E.undoS.length > 50) E.undoS.shift();
    E.redoS.length = 0;
  }
  function undo() {
    if (!E.undoS.length) return toast("چیزی برای واگرد نیست.");
    E.redoS.push(JSON.stringify(E.items));
    E.items = JSON.parse(E.undoS.pop());
    E.sel = null; render(); markDirty();
  }
  function redo() {
    if (!E.redoS.length) return toast("چیزی برای ازنو نیست.");
    E.undoS.push(JSON.stringify(E.items));
    E.items = JSON.parse(E.redoS.pop());
    E.sel = null; render(); markDirty();
  }

  /* ═══════════════════════════ رسم ═══════════════════════════ */
  var MAX_CANVAS_PIXELS = 3500000;

  function ensureCanvas() {
    if (E.canvas || !E.layer) return E.canvas;
    var cv = D.createElement("canvas");
    cv.className = "hk-ann-ink hk-ann-canvas";
    E.layer.insertBefore(cv, E.layer.firstChild);
    E.canvas = cv;
    E.ctx = cv.getContext("2d", { alpha: true });
    return cv;
  }
  function dropCanvas() {
    if (!E.canvas) return;
    if (inkItems().length) return;
    if (E.canvas.parentNode) E.canvas.parentNode.removeChild(E.canvas);
    E.canvas = null; E.ctx = null;
  }
  function sizeLayer() {
    if (!E.host || !E.layer) return;
    var w = E.host.offsetWidth, h = E.host.offsetHeight;
    E.layer.style.width = w + "px";
    E.layer.style.height = h + "px";
    var dpr = Math.min(W.devicePixelRatio || 1, 2);
    if (E.canvas) {
      var maxScale = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, w * h));
      E.dpr = Math.max(0.15, Math.min(dpr, maxScale));
      E.canvas.width = Math.max(1, Math.round(w * E.dpr));
      E.canvas.height = Math.max(1, Math.round(h * E.dpr));
      E.canvas.style.width = w + "px";
      E.canvas.style.height = h + "px";
      drawInk();
    }
  }
  function inkItems() { return E.items.filter(function (i) { return i.kind === "ink" && i.pts && i.pts.length > 1; }); }
  function drawInk() {
    if (!E.ctx) return;
    var c = E.ctx;
    c.setTransform(E.dpr, 0, 0, E.dpr, 0, 0);
    c.clearRect(0, 0, E.canvas.width, E.canvas.height);
    c.lineCap = "round"; c.lineJoin = "round";
    inkItems().forEach(function (s) {
      c.strokeStyle = s.color || "#f2b705";
      c.lineWidth = Math.max(1, s.w || 3);
      c.beginPath();
      c.moveTo(s.pts[0][0], s.pts[0][1]);
      for (var i = 1; i < s.pts.length; i++) c.lineTo(s.pts[i][0], s.pts[i][1]);
      c.stroke();
    });
  }
  function findItem(id) {
    return E.items.filter(function (i) { return i.id === id; })[0] || null;
  }
  function elOf(id) {
    return E.layer ? E.layer.querySelector('.hk-ann[data-id="' + id + '"]') : null;
  }

  function render() {
    if (!E.layer) return;
    var hasInk = inkItems().length > 0;
    if (hasInk) ensureCanvas();
    var keepInk = E.layer.querySelector("canvas");
    while (E.layer.firstChild) E.layer.removeChild(E.layer.firstChild);
    if (keepInk) E.layer.appendChild(keepInk);
    E.canvas = keepInk || E.canvas;
    if (E.canvas && !E.ctx) E.ctx = E.canvas.getContext("2d");

    E.items.forEach(function (it) {
      if (it.kind === "ink") return;
      var el = D.createElement("div");
      el.className = "hk-ann " + (it.kind === "note" ? "hk-ann-note" : it.kind === "rect" ? "hk-ann-rect" : "hk-ann-text");
      el.setAttribute("data-id", it.id);
      el.style.left = Math.round(it.x) + "px";
      el.style.top = Math.round(it.y) + "px";
      if (it.kind === "rect") {
        el.style.width = Math.round(it.w) + "px";
        el.style.height = Math.round(it.h) + "px";
        el.style.background = (it.color || "#ffe066");
        el.style.opacity = String(it.opacity == null ? 0.42 : it.opacity);
      } else {
        el.style.width = Math.round(it.w || (it.kind === "note" ? 190 : 240)) + "px";
        if (it.kind === "note" && it.h) el.style.minHeight = Math.round(it.h) + "px";
        var body = D.createElement("div");
        body.className = "hk-ann-body";
        body.setAttribute("data-ph", it.kind === "note" ? "یادداشت…" : "متن را این‌جا بنویس…");
        body.setAttribute("spellcheck", "false");
        if (E.on) body.setAttribute("contenteditable", "true");
        body.textContent = it.text || "";
        el.appendChild(body);
      }
      if (E.sel === it.id) el.classList.add("is-sel");

      if (E.on) {
        var del = D.createElement("button");
        del.className = "hk-ann-del"; del.type = "button";
        del.setAttribute("data-del", it.id); del.setAttribute("aria-label", "پاک کردن");
        del.textContent = "✕"; el.appendChild(del);

        var mv = D.createElement("span");
        mv.className = "hk-ann-move"; mv.setAttribute("data-move", it.id);
        mv.setAttribute("title", "بکش و جابه‌جا کن"); mv.textContent = "⠿";
        el.appendChild(mv);

        var hd = D.createElement("span");
        hd.className = "hk-ann-handle"; hd.setAttribute("data-handle", it.id);
        hd.setAttribute("title", "بکش و اندازه را عوض کن");
        el.appendChild(hd);
      }
      E.layer.appendChild(el);
    });
    if (E.hidden) E.layer.style.display = "none";
    dropCanvas();
    if (E.canvas && inkItems().length) drawInk();
  }

  function paintSel() {
    if (!E.layer) return;
    $$(".hk-ann", E.layer).forEach(function (el) {
      el.classList.toggle("is-sel", el.getAttribute("data-id") === E.sel);
    });
  }

  /* ═══════════════════════════ برهم‌کنش ═══════════════════════════ */
  function hostPoint(e) {
    var r = E.host.getBoundingClientRect();
    return {
      x: clamp(Math.round((e.clientX - r.left) * 100) / 100, 0, Math.max(0, r.width)),
      y: clamp(Math.round((e.clientY - r.top) * 100) / 100, 0, Math.max(0, r.height))
    };
  }
  function hitAt(x, y) {
    for (var i = E.items.length - 1; i >= 0; i--) {
      var it = E.items[i];
      if (it.kind === "ink") {
        var pts = it.pts || [], near = 12 + (it.w || 3) / 2;
        for (var k = 0; k < pts.length; k++) {
          var dx = pts[k][0] - x, dy = pts[k][1] - y;
          if (dx * dx + dy * dy < near * near) return it;
        }
        continue;
      }
      var w = it.w || (it.kind === "note" ? 190 : it.kind === "rect" ? 0 : 240);
      var h = it.kind === "rect" ? it.h : (it.kind === "note" ? Math.max(it.h || 74, 40) : 44);
      if (x >= it.x && x <= it.x + w && y >= it.y && y <= it.y + h) return it;
    }
    return null;
  }
  function addItem(kind, x, y, extra) {
    pushUndo();
    var it = Object.assign({ id: uid(), kind: kind, x: x, y: y }, extra || {});
    if (kind === "text") { it.text = ""; it.w = 240; }
    if (kind === "note") { it.text = ""; it.w = 190; it.h = 74; }
    if (kind === "rect") { it.color = E.color.bg; it.opacity = 0.42; it.w = 6; it.h = 6; }
    if (kind === "ink") { it.color = E.color.ink; it.w = E.inkW; it.pts = [[x, y], [x + 0.01, y + 0.01]]; }
    E.items.push(it);
    render();
    E.sel = it.id;
    return it;
  }
  function capture(e) {
    try { if (E.layer.setPointerCapture && e.pointerId != null) E.layer.setPointerCapture(e.pointerId); } catch (er) { }
  }
  function focusEnd(el) {
    try {
      el.focus();
      var r = D.createRange(); r.selectNodeContents(el); r.collapse(false);
      var s = W.getSelection(); s.removeAllRanges(); s.addRange(r);
    } catch (e) { }
  }

  function onDown(e) {
    if (!E.on) return;
    if (e.button != null && e.button !== 0) return;
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest(".hk-ann-del")) return;                 /* حذف با رویداد click انجام می‌شود */
    var p = hostPoint(e);

    if (E.tool === "eraser") {
      var hit = hitAt(p.x, p.y);
      if (hit) {
        pushUndo();
        E.items = E.items.filter(function (i) { return i.id !== hit.id; });
        E.sel = null; render(); markDirty(); sizeLayer();
        toast("نشانه پاک شد.");
      }
      e.preventDefault();
      return;
    }

    if (E.tool === "text" || E.tool === "note") {
      e.preventDefault();
      var it = addItem(E.tool, Math.min(p.x, Math.max(0, E.host.offsetWidth - 60)), p.y);
      setTool("select");
      markDirty();
      var body = elOf(it.id) && elOf(it.id).querySelector(".hk-ann-body");
      if (body) focusEnd(body);
      return;
    }

    if (E.tool === "mark") {
      e.preventDefault();
      pushUndo();
      E.drag = { kind: "rect", sx: p.x, sy: p.y, tmp: null };
      capture(e);
      return;
    }
    if (E.tool === "pen") {
      e.preventDefault();
      var ink = addItem("ink", p.x, p.y);
      E.drag = { kind: "ink", item: ink };
      capture(e);
      markDirty();
      return;
    }

    /* حالت انتخاب: دستگیره‌ها، متن، جابه‌جایی */
    var hd = t.closest(".hk-ann-handle");
    var mv = t.closest(".hk-ann-move");
    var wrap = t.closest(".hk-ann");
    if (hd || mv) {
      if (!wrap) return;
      var id0 = wrap.getAttribute("data-id");
      var item0 = findItem(id0);
      if (!item0) return;
      e.preventDefault();
      E.sel = id0; paintSel();
      pushUndo();
      if (hd) {
        E.drag = { kind: "resize", item: item0, sx: p.x, sy: p.y, w0: item0.w || 190, h0: item0.h || 74 };
      } else {
        E.drag = { kind: "move", item: item0, dx: p.x - item0.x, dy: p.y - item0.y };
      }
      capture(e);
      return;
    }
    if (wrap) {
      var id1 = wrap.getAttribute("data-id");
      var item1 = findItem(id1);
      E.sel = id1; paintSel();
      if (!item1) return;
      if (item1.kind !== "rect" && t.closest(".hk-ann-body")) return;   /* ویرایش متن */
      e.preventDefault();
      pushUndo();
      E.drag = { kind: "move", item: item1, dx: p.x - item1.x, dy: p.y - item1.y };
      capture(e);
      return;
    }
    E.sel = null; paintSel();
  }

  function onMove(e) {
    var d = E.drag;
    if (!d) return;
    var p = hostPoint(e);
    if (d.kind === "rect") {
      var x = Math.min(d.sx, p.x), y = Math.min(d.sy, p.y);
      var w = Math.max(6, Math.abs(p.x - d.sx)), h = Math.max(6, Math.abs(p.y - d.sy));
      if (!d.tmp) {
        d.tmp = { id: uid(), kind: "rect", __tmp: true, color: E.color.bg, opacity: 0.42, x: x, y: y, w: w, h: h };
        E.items.push(d.tmp);
      }
      d.tmp.x = x; d.tmp.y = y; d.tmp.w = w; d.tmp.h = h;
      var tmpEl = elOf(d.tmp.id);
      if (tmpEl) {
        tmpEl.style.left = Math.round(x) + "px"; tmpEl.style.top = Math.round(y) + "px";
        tmpEl.style.width = Math.round(w) + "px"; tmpEl.style.height = Math.round(h) + "px";
      } else { render(); }
      return;
    }
    if (d.kind === "ink") {
      var pts = d.item.pts, last = pts[pts.length - 1];
      if (Math.abs(p.x - last[0]) + Math.abs(p.y - last[1]) < 1.2) return;
      if (pts.length < 4000) pts.push([p.x, p.y]);
      drawInk();
      return;
    }
    if (d.kind === "move") {
      var maxX = Math.max(0, E.host.offsetWidth - 24), maxY = Math.max(0, E.host.offsetHeight - 24);
      d.item.x = clamp(p.x - d.dx, 0, maxX);
      d.item.y = clamp(p.y - d.dy, 0, maxY);
      var el = elOf(d.item.id);
      if (el) { el.style.left = Math.round(d.item.x) + "px"; el.style.top = Math.round(d.item.y) + "px"; }
      return;
    }
    if (d.kind === "resize") {
      d.item.w = clamp(d.w0 + (p.x - d.sx), 70, Math.max(70, E.host.offsetWidth - d.item.x));
      if (d.item.kind === "note" || d.item.kind === "rect") {
        d.item.h = clamp(d.h0 + (p.y - d.sy), 36, Math.max(36, E.host.offsetHeight - d.item.y));
      }
      var el2 = elOf(d.item.id);
      if (el2) {
        el2.style.width = Math.round(d.item.w) + "px";
        if (d.item.kind === "note") el2.style.minHeight = Math.round(d.item.h) + "px";
        if (d.item.kind === "rect") el2.style.height = Math.round(d.item.h) + "px";
      }
      return;
    }
  }

  function onUp(e) {
    var d = E.drag;
    if (!d) return;
    try { if (E.layer.releasePointerCapture && e && e.pointerId != null) E.layer.releasePointerCapture(e.pointerId); } catch (er) { }
    if (d.kind === "rect") {
      if (d.tmp) {
        delete d.tmp.__tmp;
        if (d.tmp.w < 8 || d.tmp.h < 8) {
          E.items = E.items.filter(function (i) { return i !== d.tmp; });
          E.sel = null;
        } else E.sel = d.tmp.id;
      }
      markDirty();
    } else if (d.kind === "ink") {
      if (d.item.pts.length < 2) d.item.pts.push([d.item.x + 1.5, d.item.y + 0.5]);
      markDirty();
    } else if (d.kind === "move" || d.kind === "resize") {
      markDirty();
    }
    E.drag = null;
    render();
    sizeLayer();
  }

  function onClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var del = t.closest(".hk-ann-del");
    if (del && E.on) {
      var id = del.getAttribute("data-del");
      pushUndo();
      E.items = E.items.filter(function (i) { return i.id !== id; });
      if (E.sel === id) E.sel = null;
      render(); markDirty(); sizeLayer();
      e.preventDefault(); e.stopPropagation();
      return;
    }
    var wrap = t.closest(".hk-ann");
    if (wrap && E.on) { E.sel = wrap.getAttribute("data-id"); paintSel(); }
  }

  function onInput(e) {
    var t = e.target;
    var body = t && t.closest && t.closest(".hk-ann-body");
    if (!body || !E.on) return;
    var wrap = body.closest(".hk-ann");
    var it = wrap && findItem(wrap.getAttribute("data-id"));
    if (!it) return;
    var txt = String(body.innerText == null ? body.textContent : body.innerText)
      .replace(/\u00a0/g, " ").replace(/\r/g, "").replace(/\n{5,}/g, "\n\n\n\n").slice(0, 4000);
    it.text = txt;
    markDirty();
  }

  function onPaste(e) {
    var t = e.target;
    var body = t && t.closest && t.closest(".hk-ann-body");
    if (!body) return;
    e.preventDefault();
    var txt = "";
    try { txt = (e.clipboardData || W.clipboardData).getData("text/plain") || ""; } catch (er) { }
    txt = txt.slice(0, 4000);
    try { D.execCommand("insertText", false, txt); }
    catch (er) {
      var s = W.getSelection();
      if (s && s.rangeCount) { var r = s.getRangeAt(0); r.deleteContents(); r.insertNode(D.createTextNode(txt)); r.collapse(false); }
      onInput({ target: body });
    }
  }

  function inEditTarget(t) {
    return !!(t && t.closest && (t.closest("[contenteditable='true']") || t.closest("input,textarea,select")));
  }
  function onKey(e) {
    var tag = (e.target && e.target.tagName || "").toLowerCase();
    var typing = inEditTarget(e.target) || tag === "input" || tag === "textarea";
    if (e.key === "Escape") {
      if (E.on && typing) { try { e.target.blur(); } catch (er) { } setTool("select"); return; }
      return;
    }
    if (!E.on) return;
    if ((e.ctrlKey || e.metaKey) && String(e.key || "").toLowerCase() === "z") {
      if (typing) return;                       /* واگرد متن داخل کادر را خود مرورگر انجام می‌دهد */
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
      return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && E.sel && !typing) {
      pushUndo();
      E.items = E.items.filter(function (i) { return i.id !== E.sel; });
      E.sel = null; render(); markDirty(); sizeLayer();
      e.preventDefault();
      return;
    }
    if (e.key.indexOf("Arrow") === 0 && E.sel && !typing) {
      var it = findItem(E.sel);
      if (it && it.kind !== "ink") {
        var step = e.shiftKey ? 10 : 1;
        if (e.key === "ArrowLeft") it.x -= step;
        if (e.key === "ArrowRight") it.x += step;
        if (e.key === "ArrowUp") it.y -= step;
        if (e.key === "ArrowDown") it.y += step;
        it.x = Math.max(0, it.x); it.y = Math.max(0, it.y);
        var el = elOf(it.id);
        if (el) { el.style.left = Math.round(it.x) + "px"; el.style.top = Math.round(it.y) + "px"; }
        markDirty();
        e.preventDefault();
      }
    }
  }

  /* ═══════════════════════════ نوار ابزار ═══════════════════════════ */
  var TOOLS = [
    { id: "select", label: "✥ جابه‌جایی", title: "انتخاب، جابه‌جایی و تغییر اندازه" },
    { id: "text", label: "✎ متن", title: "افزودن کادر متنی روی جزوه" },
    { id: "note", label: "🗒 یادداشت", title: "یادداشت چسبان" },
    { id: "mark", label: "🖍 ماژیک", title: "کشیدن نشانه‌گذاری روی متن" },
    { id: "pen", label: "🖊 قلم", title: "نوشتن آزاد با قلم" },
    { id: "eraser", label: "⌫ پاک‌کن", title: "پاک کردن نشانه‌ها (کلیک روی نشانه)" }
  ];

  function buildBar() {
    var bar = D.createElement("div");
    bar.className = "hk-ed-bar";
    bar.hidden = true;
    bar.innerHTML =
      '<span class="hk-ed-title">◆ ویرایشگر جزوه</span>' +
      TOOLS.map(function (t) {
        return '<button type="button" class="hk-ed-tool' + (t.id === "select" ? " is-on" : "") +
          '" data-tool="' + t.id + '" title="' + t.title + '">' + t.label + "</button>";
      }).join("") +
      '<span class="hk-tb-sep"></span>' +
      '<span class="hk-ed-colors">' + COLORS.map(function (c) {
        return '<button type="button" data-color="' + c.id + '" title="رنگ ' + c.id +
          '" style="background:' + c.bg + '"' + (c.id === COLORS[0].id ? ' class="is-on"' : "") + "></button>";
      }).join("") + "</span>" +
      '<span class="hk-tb-sep"></span>' +
      '<button type="button" class="hk-ed-tool" data-act="undo" title="واگرد (Ctrl+Z)">↶</button>' +
      '<button type="button" class="hk-ed-tool" data-act="redo" title="ازنو (Ctrl+Shift+Z)">↷</button>' +
      '<button type="button" class="hk-ed-tool" data-act="hide" title="پنهان/نمایش نشانه‌ها">👁 پنهان</button>' +
      '<button type="button" class="hk-ed-tool" data-act="wipe" title="پاک کردن همهٔ نشانه‌ها">🗑 همه</button>' +
      '<span class="hk-tb-sep"></span>' +
      '<button type="button" class="hk-ed-tool" data-act="pdf" title="خروجی PDF با نشانه‌ها">🖨 خروجی PDF</button>' +
      '<button type="button" class="hk-ed-tool" data-act="save" title="ذخیرهٔ فوری">💾 ذخیره</button>' +
      '<span class="hk-tb-sep"></span>' +
      '<button type="button" class="hk-ed-tool" data-act="docon" title="ویرایش خودِ متن جزوه (مثل Acrobat)">📝 ویرایش متن</button>' +
      '<button type="button" class="hk-ed-tool" data-act="docreset" title="بازگردانی متن اصلی جزوه">↺ اصلی</button>' +
      '<button type="button" class="hk-ed-tool" data-act="exit">✕ پایان ویرایش</button>' +
      '<span class="hk-ed-save">آماده</span>';
    D.body.appendChild(bar);
    return bar;
  }

  function setTool(id) {
    E.tool = id;
    D.body.classList.toggle("hk-tool-select", id === "select");
    D.body.classList.toggle("hk-tool-eraser", id === "eraser");
    D.body.classList.toggle("hk-tool-draw", id === "pen" || id === "mark");
    $$(".hk-ed-tool[data-tool]").forEach(function (b) {
      b.classList.toggle("is-on", b.getAttribute("data-tool") === id);
    });
    if (id !== "select" && D.activeElement && inEditTarget(D.activeElement)) { try { D.activeElement.blur(); } catch (e) { } }
  }

  function setColor(id) {
    var c = COLORS.filter(function (x) { return x.id === id; })[0] || COLORS[0];
    E.color = c;
    $$(".hk-ed-colors button").forEach(function (b) {
      b.classList.toggle("is-on", b.getAttribute("data-color") === id);
    });
    var sel = findItem(E.sel);
    if (sel && (sel.kind === "rect" || sel.kind === "ink")) {
      pushUndo();
      sel.color = sel.kind === "rect" ? c.bg : c.ink;
      render(); markDirty();
    }
  }

  /* ══════════════════ ویرایش خودِ متن جزوه (مثل Acrobat) ══════════════════ */
  var DOC_KEY = "g8:editdoc:" + location.pathname;
  var docBase = [];
  var docT = 0;

  function docAt() { try { return +localStorage.getItem(DOC_KEY + ":at") || 0; } catch (e) { return 0; } }
  function docStore() {
    try { return JSON.parse(localStorage.getItem(DOC_KEY) || "null") || {}; }
    catch (e) { return {}; }
  }
  function docSafe(html) {
    return String(html == null ? "" : html)
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/javascript:/gi, "");
  }
  function docWrite(obj) {
    try {
      localStorage.setItem(DOC_KEY, JSON.stringify(obj));
      localStorage.setItem(DOC_KEY + ":at", String(Date.now()));
      return true;
    } catch (e) { toast("حجم ویرایش‌ها زیاد شد؛ بخشی ذخیره نشد.", 4200); return false; }
  }
  function applyDocEdits(silent) {
    var st = docStore();
    var keys = Object.keys(st);
    if (!keys.length) return;
    var arts = $$("article.lesson");
    var n = 0;
    keys.forEach(function (k) {
      var a = arts[Number(k)];
      if (a) { a.innerHTML = docSafe(st[k]); n++; }
    });
    if (n && !silent) toast("نسخهٔ ویرایش‌شدهٔ تو بارگذاری شد (" + n + " بخش).", 3200);
  }
  function docOn() {
    docBase = $$("article.lesson").map(function (a) { return a.innerHTML; });
    D.body.classList.add("hk-docedit");
    $$("article.lesson").forEach(function (a) { a.setAttribute("contenteditable", "true"); });
    toast("متن جزوه قابل ویرایش شد. تغییرها خودکار ذخیره می‌شوند.", 4200);
  }
  function docOff() {
    docFlush();
    D.body.classList.remove("hk-docedit");
    $$("article.lesson").forEach(function (a) { a.removeAttribute("contenteditable"); });
    toast("ویرایش متن بسته شد.");
  }
  function docFlush() {
    if (!D.body.classList.contains("hk-docedit")) return;
    var st = docStore();
    var arts = $$("article.lesson");
    if (!docBase.length) docBase = arts.map(function () { return ""; });
    arts.forEach(function (a, i) {
      if (a.innerHTML !== docBase[i]) st[i] = a.innerHTML;
      else delete st[i];
    });
    var ok = docWrite(st);
    var s = $(".hk-ed-save");
    if (s) s.textContent = ok ? "متن ذخیره شد ✓" : "ذخیره ناقص";
    if (ok) pushSoon(1200);
  }
  function docReset() {
    if (!W.confirm("متن اصلی جزوه برگردد؟ ویرایش‌های متنی تو پاک می‌شود (نشانه‌ها دست‌نخورده می‌مانند).")) return;
    try { localStorage.removeItem(DOC_KEY); localStorage.removeItem(DOC_KEY + ":at"); } catch (e) { }
    W.location.reload();
  }

  /* ═══════════════════════════ ورود/خروج ═══════════════════════════ */
  function enter() {
    E.on = true;
    D.body.classList.add("hk-editing");
    setTool("select");
    var bar = $(".hk-ed-bar"); if (bar) bar.hidden = false;
    var fab = $(".hk-ed-fab"); if (fab) fab.hidden = true;
    render(); sizeLayer();
    toast("حالت ویرایش روشن شد: متن، یادداشت، ماژیک و قلم در اختیار توست.");
  }
  function exit() {
    E.on = false; E.sel = null; E.drag = null;
    D.body.classList.remove("hk-editing", "hk-tool-select", "hk-tool-eraser", "hk-tool-draw");
    var bar = $(".hk-ed-bar"); if (bar) bar.hidden = true;
    var fab = $(".hk-ed-fab"); if (fab) fab.hidden = false;
    render(); sizeLayer(); save();
    toast("حالت ویرایش بسته شد. نشانه‌ها ذخیره شدند.");
  }
  function wipe() {
    if (!E.items.length) return toast("چیزی برای پاک‌کردن نیست.");
    if (!W.confirm("همهٔ نشانه‌ها و نوشته‌های این جزوه پاک شود؟")) return;
    pushUndo(); E.items = []; E.sel = null;
    render(); markDirty();
    toast("همه پاک شد. اگر پشیمانی، واگرد بزن.");
  }

  function bindBar(bar) {
    bar.addEventListener("click", function (e) {
      var t = e.target.closest("[data-tool], [data-act], [data-color]");
      if (!t) return;
      var tool = t.getAttribute("data-tool");
      if (tool) { setTool(tool); return; }
      var col = t.getAttribute("data-color");
      if (col) { setColor(col); return; }
      var act = t.getAttribute("data-act");
      if (act === "undo") return undo();
      if (act === "redo") return redo();
      if (act === "save") { save(); return toast("ذخیره شد."); }
      if (act === "wipe") return wipe();
      if (act === "exit") return exit();
      if (act === "hide") {
        E.hidden = !E.hidden;
        t.textContent = E.hidden ? "👁 نمایش" : "👁 پنهان";
        E.layer.style.display = E.hidden ? "none" : "";
        return;
      }
      if (act === "docon") {
        if (D.body.classList.contains("hk-docedit")) docOff(); else docOn();
        t.classList.toggle("is-on", D.body.classList.contains("hk-docedit"));
        return;
      }
      if (act === "docreset") return docReset();
      if (act === "pdf") {
        E.sel = null; render();
        var head = D.createElement("div");
        head.className = "hk-ed-print-head";
        var tt = ($("h1") || {}).innerText || D.title.replace(/\s*\|.*$/, "");
        var dd = new Date();
        var faN = function (n) { return String(n).replace(/\d/g, function (x) { return "۰۱۲۳۴۵۶۷۸۹"[+x]; }); };
        head.innerHTML = "<b>" + esc(String(tt).trim()) + "</b><span>رهنما · پایهٔ " +
          ({ "7": "هفتم", "8": "هشتم", "9": "نهم" }[gradeOf()] || gradeOf()) + " · " +
          faN(dd.getFullYear() + "/" + (dd.getMonth() + 1) + "/" + dd.getDate()) + " · rahnama</span>";
        D.body.insertBefore(head, D.body.firstChild);
        toast("پنجرهٔ چاپ باز می‌شود؛ «Save as PDF» را بزن تا PDF با نشانه‌ها ذخیره شود.", 5200);
        setTimeout(function () {
          W.print();
          setTimeout(function () { if (head.parentNode) head.parentNode.removeChild(head); }, 1500);
        }, 400);
      }
    });
  }

  /* ═══════════════════════════ راه‌اندازی ═══════════════════════════ */
  function boot() {
    var host = $(".lesson-layout") || $("main");
    if (!host || !host.querySelector("article.lesson")) return;

    load();
    E.host = host;
    if (getComputedStyle(host).position === "static") host.style.position = "relative";

    var layer = D.createElement("div");
    layer.className = "hk-ann-layer";
    layer.setAttribute("data-hk-ann", "1");
    host.appendChild(layer);
    E.layer = layer;
    E.canvas = null; E.ctx = null;

    var fab = D.createElement("button");
    fab.type = "button";
    fab.className = "hk-ed-fab";
    fab.innerHTML = "✎ ویرایش جزوه";
    fab.title = "ویرایش مثل Acrobat: متن، یادداشت، ماژول و قلم";
    fab.addEventListener("click", enter);
    D.body.appendChild(fab);

    var bar = buildBar();
    bindBar(bar);

    layer.addEventListener("pointerdown", onDown);
    layer.addEventListener("pointermove", onMove);
    layer.addEventListener("pointerup", onUp);
    layer.addEventListener("pointercancel", onUp);
    layer.addEventListener("click", onClick);
    layer.addEventListener("input", onInput);
    layer.addEventListener("paste", onPaste);
    D.addEventListener("keydown", onKey);
    /* کلیک بیرون از نشانه‌ها (یا روی نوار ابزار) انتخاب را برمی‌دارد تا کلید Delete
       ناخواسته چیزی را پاک نکند */
    D.addEventListener("pointerdown", function (e) {
      if (!E.on) return;
      var t = e.target;
      if (E.layer && t && E.layer.contains(t)) return;
      if (t && t.closest && (t.closest(".hk-ed-bar") || t.closest(".hk-ed-fab"))) return;
      E.sel = null; paintSel();
    }, true);

    /* ذخیرهٔ خودکار ویرایش متن جزوه (با کمی تأخیر تا تایپ روان بماند) */
    D.addEventListener("input", function () {
      if (!D.body.classList.contains("hk-docedit")) return;
      if (docT) clearTimeout(docT);
      docT = setTimeout(docFlush, 1000);
    });
    D.addEventListener("focusout", function () {
      if (D.body.classList.contains("hk-docedit")) { if (docT) clearTimeout(docT); docFlush(); }
    });

    applyDocEdits();

    var rt = 0;
    W.addEventListener("resize", function () {
      if (rt) clearTimeout(rt);
      rt = setTimeout(sizeLayer, 180);
    });
    W.addEventListener("beforeunload", function () { if (E.dirty) save({ noPush: false }); if (D.body.classList.contains("hk-docedit")) docFlush(); });

    render();
    sizeLayer();
    setTimeout(sizeLayer, 900);
    setTimeout(sizeLayer, 2200);

    /* هم‌گام‌سازی با حساب کاربری (اگر وارد شده باشد) */
    pullCloud();
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();

  /* برای آزمون و استفادهٔ برنامه‌نویسی */
  W.HKEditor = { open: enter, close: exit, state: E, save: save, pull: pullCloud };
})();
