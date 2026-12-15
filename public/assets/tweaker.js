/* ==========================================================================
   رهنما — توییکر (tweaker.js)
   --------------------------------------------------------------------------
   دیوار گفت‌وگوی سایت: توییت با متن و عکس، حالت عمومی/خصوصی، پسند، پاسخ، و
   ویرایش/پاک‌کردن هرچه خودت گذاشته‌ای. داده از /api/feed می‌آید.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function when(t) {
    var d = new Date(Number(t) || 0), s = (Date.now() - d.getTime()) / 1000;
    if (s < 60) return "همین حالا";
    if (s < 3600) return fa(Math.round(s / 60)) + " دقیقه پیش";
    if (s < 86400) return fa(Math.round(s / 3600)) + " ساعت پیش";
    try { return fa(d.toLocaleDateString("fa-IR")); } catch (e) { return ""; }
  }

  var ME = "", BOSS = false, ITEMS = [], PREV = "", TIMER = null;

  function say(kind, text) {
    var b = $("#twMsg");
    if (!b) return;
    if (!text) { b.textContent = ""; b.removeAttribute("data-k"); return; }
    b.textContent = text;
    b.setAttribute("data-k", kind);
  }

  function api(method, path, body) {
    var init = { method: method, headers: { "content-type": "application/json" }, credentials: "same-origin" };
    if (body) init.body = JSON.stringify(body);
    return fetch(path, init).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { }
        if (!r.ok) throw new Error((j && (j.error || j.message)) || "خطای سرور (" + r.status + ")");
        return j || {};
      });
    });
  }

  /* ---------- فشرده‌سازی عکس در مرورگر ---------- */
  function shrink(file, cb) {
    if (!file || !/^image\//.test(file.type)) { cb(null, "فقط فایل عکس قابل افزودن است."); return; }
    if (file.size > 12 * 1024 * 1024) { cb(null, "عکس خیلی بزرگ است (بیشترین ۱۲ مگابایت)."); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1280, w = img.width || 1, h = img.height || 1;
        if (w > max || h > max) { var r = Math.min(max / w, max / h); w = Math.round(w * r); h = Math.round(h * r); }
        var c = D.createElement("canvas"); c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        var q = 0.75, out = c.toDataURL("image/jpeg", q);
        while (out.length > 230000 && q > 0.4) { q -= 0.12; out = c.toDataURL("image/jpeg", q); }
        if (out.length > 245000) { cb(null, "عکس پس از فشرده‌سازی هم بزرگ است؛ عکس دیگری انتخاب کن."); return; }
        cb(out, null);
      };
      img.onerror = function () { cb(null, "این فایل عکس خوانده نشد."); };
      img.src = fr.result;
    };
    fr.onerror = function () { cb(null, "فایل خوانده نشد."); };
    fr.readAsDataURL(file);
  }

  /* ---------- نمایش ---------- */
  function card(it) {
    var mine = it.uid && it.uid === ME;
    var can = mine || BOSS;
    var liked = (it.likes || []).indexOf(ME) > -1;
    var h = [];
    h.push('<article class="ow-card" data-id="' + esc(it.id) + '">');
    h.push('<div class="ow-row" style="align-items:center;gap:8px;flex-wrap:wrap">');
    h.push('<b>' + esc(it.name || "کاربر") + "</b>");
    h.push('<span class="ow-note">' + esc(when(it.t)) + (it.edited ? " · ویرایش‌شده" : "") + "</span>");
    h.push('<span class="ow-badge" style="font-size:.62rem">' + (it.vis === "private" ? "🔒 خصوصی" : "🌍 عمومی") + "</span>");
    h.push("</div>");
    h.push('<div data-body>' + (it.text ? '<p style="margin:10px 0 6px;line-height:2">' + esc(it.text).replace(/\n/g, "<br>") + "</p>" : "") +
      (it.img ? '<img src="' + esc(it.img) + '" alt="عکس توییت" style="max-width:100%;border-radius:14px;margin:6px 0">' : "") + "</div>");

    h.push('<div class="ow-row" style="gap:8px;flex-wrap:wrap;align-items:center">');
    h.push('<button type="button" class="ow-btn ow-btn-sm" data-act="like">' + (liked ? "❤️" : "🤍") + " " + fa((it.likes || []).length) + "</button>");
    h.push('<button type="button" class="ow-btn ow-btn-sm" data-act="cmt">💬 پاسخ</button>');
    if (can) h.push('<button type="button" class="ow-btn ow-btn-sm" data-act="edit">✏️ ویرایش</button>');
    if (can) h.push('<button type="button" class="ow-btn ow-btn-sm" data-act="del">🗑 پاک‌کردن</button>');
    h.push("</div>");

    h.push('<div data-cmts style="margin-top:10px">');
    (it.comments || []).forEach(function (c) {
      var minec = c.uid && c.uid === ME || BOSS;
      h.push('<div class="ow-note" data-cid="' + esc(c.id) + '" style="border-top:1px solid var(--border);padding:7px 0">' +
        "<b>" + esc(c.name || "کاربر") + "</b> <span style=\"opacity:.7\">" + esc(when(c.t)) + (c.edited ? " · ویرایش‌شده" : "") + "</span><br>" +
        '<span data-ctext>' + esc(c.text) + "</span>" +
        (minec ? ' <button type="button" class="ow-btn ow-btn-sm" data-act="cedit">✏️</button><button type="button" class="ow-btn ow-btn-sm" data-act="cdel">🗑</button>' : "") +
        "</div>");
    });
    h.push("</div>");

    h.push('<div data-cbox hidden style="margin-top:8px"><textarea rows="2" maxlength="600" placeholder="پاسخ خود را بنویس…" style="width:100%"></textarea>' +
      '<button type="button" class="ow-btn ow-btn-sm ow-btn-primary" data-act="csend" style="margin-top:6px">فرستادن پاسخ</button></div>');
    h.push("</article>");
    return h.join("");
  }

  function paint() {
    var f = $("#twFeed");
    if (!f) return;
    if (!ITEMS.length) {
      f.innerHTML = '<div class="ow-card"><p class="ow-note">هنوز توییتی نیست. اولین نفر باش!</p></div>';
      return;
    }
    f.innerHTML = ITEMS.map(card).join("");
    var tot = ITEMS.length, pub = 0, priv = 0, lk = 0, cm = 0;
    ITEMS.forEach(function (i) {
      if (i.vis === "private") priv++; else pub++;
      lk += (i.likes || []).length; cm += (i.comments || []).length;
    });
    var k = $("#twKpis");
    if (k) {
      k.innerHTML = [["توییت‌ها", tot], ["عمومی", pub], ["خصوصی", priv], ["پسند", lk], ["پاسخ‌ها", cm]]
        .map(function (x) { return '<div class="ow-kpi"><b>' + fa(x[1]) + "</b><span>" + x[0] + "</span></div>"; }).join("");
    }
  }

  function load(silent) {
    return api("GET", "/api/feed/list").then(function (r) {
      ITEMS = (r && r.items) || [];
      ME = (r && r.me) || ME;
      BOSS = !!(r && r.boss);
      paint();
      if (!silent) say("good", "تازه شد.");
    }).catch(function (e) { if (!silent) say("bad", String(e.message || e)); });
  }

  /* ---------- ویرایش درجا ---------- */
  function editCard(art, it) {
    var body = $("[data-body]", art);
    if (!body || art.getAttribute("data-editing") === "1") return;
    art.setAttribute("data-editing", "1");
    var old = body.innerHTML;
    body.innerHTML = '<textarea rows="3" style="width:100%">' + esc(it.text || "") + "</textarea>" +
      '<div class="ow-row" style="gap:8px;margin-top:6px">' +
      '<button type="button" class="ow-btn ow-btn-sm ow-btn-primary" data-save>ذخیره</button>' +
      '<button type="button" class="ow-btn ow-btn-sm" data-cancel>بی‌خیال</button></div>';
    $("[data-cancel]", body).onclick = function () { body.innerHTML = old; art.setAttribute("data-editing", "0"); };
    $("[data-save]", body).onclick = function () {
      var t = $("textarea", body).value;
      api("POST", "/api/feed/edit", { id: it.id, text: t }).then(function () {
        say("good", "توییت ویرایش شد."); return load(true);
      }).catch(function (e) { say("bad", String(e.message || e)); });
    };
  }

  function editComment(row, it, cid) {
    var holder = $("[data-ctext]", row);
    if (!holder) return;
    var old = holder.textContent;
    holder.innerHTML = '<input type="text" style="width:70%" value="' + esc(old) + '"> ' +
      '<button type="button" class="ow-btn ow-btn-sm ow-btn-primary" data-cs>ذخیره</button>';
    $("[data-cs]", holder).onclick = function () {
      var t = $("input", holder).value;
      api("POST", "/api/feed/cedit", { id: it.id, cid: cid, text: t }).then(function () {
        say("good", "پاسخ ویرایش شد."); return load(true);
      }).catch(function (e) { say("bad", String(e.message || e)); });
    };
  }

  /* ---------- رویدادها ---------- */
  function wire() {
    var feed = $("#twFeed");
    if (feed) {
      feed.addEventListener("click", function (e) {
        var btn = e.target.closest ? e.target.closest("[data-act]") : null;
        if (!btn) return;
        var art = btn.closest("article[data-id]");
        var id = art ? art.getAttribute("data-id") : "";
        var it = ITEMS.filter(function (x) { return x.id === id; })[0];
        if (!it) return;
        var act = btn.getAttribute("data-act");

        if (act === "like") {
          api("POST", "/api/feed/like", { id: id }).then(function (r) {
            it.likes = it.likes || [];
            var i = it.likes.indexOf(ME);
            if (r.mine && i < 0) it.likes.push(ME);
            if (!r.mine && i > -1) it.likes.splice(i, 1);
            paint();
          }).catch(function (er) { say("bad", String(er.message || er)); });
        } else if (act === "del") {
          if (!W.confirm("این توییت پاک شود؟")) return;
          api("POST", "/api/feed/del", { id: id }).then(function () {
            say("good", "پاک شد."); return load(true);
          }).catch(function (er) { say("bad", String(er.message || er)); });
        } else if (act === "edit") {
          editCard(art, it);
        } else if (act === "cmt") {
          var box = $("[data-cbox]", art);
          if (box) { box.hidden = !box.hidden; if (!box.hidden) { var ta = $("textarea", box); if (ta) ta.focus(); } }
        } else if (act === "csend") {
          var box2 = $("[data-cbox]", art);
          var t = box2 ? $("textarea", box2).value : "";
          if (!t.trim()) { say("bad", "پاسخ خالی است."); return; }
          api("POST", "/api/feed/comment", { id: id, text: t }).then(function () {
            say("good", "پاسخ ثبت شد."); return load(true);
          }).catch(function (er) { say("bad", String(er.message || er)); });
        } else if (act === "cdel") {
          var row = btn.closest("[data-cid]");
          var cid = row ? row.getAttribute("data-cid") : "";
          if (!W.confirm("این پاسخ پاک شود؟")) return;
          api("POST", "/api/feed/cdel", { id: id, cid: cid }).then(function () {
            say("good", "پاسخ پاک شد."); return load(true);
          }).catch(function (er) { say("bad", String(er.message || er)); });
        } else if (act === "cedit") {
          var row2 = btn.closest("[data-cid]");
          editComment(row2, it, row2 ? row2.getAttribute("data-cid") : "");
        }
      });
    }

    var ta = $("#twText");
    if (ta) {
      ta.addEventListener("input", function () {
        var c = $("#twCount");
        if (c) c.textContent = fa(ta.value.length) + " / " + fa(2000);
      });
    }

    var fi = $("#twImg");
    if (fi) {
      fi.addEventListener("change", function () {
        var f = fi.files && fi.files[0];
        if (!f) return;
        shrink(f, function (data, err) {
          if (err) { say("bad", err); return; }
          PREV = data;
          $("#twPrevImg").src = data;
          $("#twPrev").hidden = false;
          say("good", "عکس آماده شد.");
        });
      });
    }
    var pd = $("#twPrevDel");
    if (pd) pd.addEventListener("click", function () { PREV = ""; $("#twPrev").hidden = true; if (fi) fi.value = ""; });

    var send = $("#twSend");
    if (send) {
      send.addEventListener("click", function () {
        var text = $("#twText") ? $("#twText").value : "";
        var priv = $("#twVis") && $("#twVis").checked;
        if (!text.trim() && !PREV) { say("bad", "متن یا عکسی بگذار."); return; }
        send.disabled = true;
        api("POST", "/api/feed/post", { text: text, img: PREV, vis: priv ? "private" : "public" })
          .then(function () {
            if ($("#twText")) $("#twText").value = "";
            PREV = ""; $("#twPrev").hidden = true; if (fi) fi.value = "";
            if ($("#twCount")) $("#twCount").textContent = "۰ / " + fa(2000);
            say("good", "توییت منتشر شد.");
            return load(true);
          })
          .catch(function (e) { say("bad", String(e.message || e)); })
          .then(function () { send.disabled = false; });
      });
    }
    var rl = $("#twReload");
    if (rl) rl.addEventListener("click", function () { load(); });
  }

  function start() {
    try {
      api("GET", "/api/auth/me").then(function (r) {
        var u = r && (r.user || r.me);
        if (!u || !u.id) {
          $("#twGate").hidden = false; $("#twApp").hidden = true;
          return load(true);
        }
        ME = u.id;
        $("#twGate").hidden = true; $("#twApp").hidden = false;
        wire();
        load(true);
        if (W.HK && W.HK.live) W.HK.live.on("feed", function () { load(true); });
        TIMER = setInterval(function () { load(true); }, 60000);
      }).catch(function () {
        $("#twGate").hidden = false;
        load(true);
      });
    } catch (e) { say("bad", "صفحه بارگذاری نشد."); }
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
