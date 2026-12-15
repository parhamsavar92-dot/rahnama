/* ==========================================================================
   رهنما — پیام‌رسان مدرسه  |  assets/messenger.js
   --------------------------------------------------------------------------
   صفحهٔ مستقل messenger.html. عمداً bundle.js را بارگذاری نمی‌کند تا سبک
   بماند؛ پس هیچ‌کدام از رفتارهای سراسری سایت این‌جا نیست و همه‌چیز محلی است.

   ارتباط با سرور: /api/messenger/*
     rooms · join · codes(کارکنان) · messages · send · edit · del · seen
   پشتیبانی: /api/helpdesk/*  (thread · send · seen)

   «بلادرنگ» این‌جا یعنی نظرسنجی با نشانگر زمان: هر ۴ ثانیه فقط پیام‌های
   تازه‌تر از آخرین پیام گرفته می‌شوند و هر ۵ دور یک‌بار کل رشته بازخوانی
   می‌شود تا ویرایش/پاک‌شدن پیام‌های قدیمی هم دیده شود. WebSocket نیست.
   ========================================================================== */
(function () {
  "use strict";

  var D = document, W = window;
  var S = {
    me: null, rooms: [], subjects: [], staff: false,
    room: null, ch: null, msgs: [], lastT: 0,
    editing: null, img: null, files: null,
    poll: null, tick: 0, view: "rooms",
    sup: null, supPoll: null
  };

  function $(s) { return D.querySelector(s); }
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fa(n) { try { return Number(n).toLocaleString("fa-IR"); } catch (e) { return String(n); } }
  function hhmm(t) {
    try { return new Date(t).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }); }
    catch (e) { return ""; }
  }

  var toastT = null;
  function toast(txt) {
    $("#toastTxt").textContent = txt;
    $("#toast").classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(function () { $("#toast").classList.remove("on"); }, 2600);
  }

  /* --------------------------------------------------------------- شبکه */
  function api(path, body) {
    var opt = {
      method: body ? "POST" : "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "accept": "application/json" }
    };
    if (body) { opt.headers["content-type"] = "application/json"; opt.body = JSON.stringify(body); }
    return fetch("/api/messenger/" + path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401) {
          W.location.href = "/profile.html?next=" + encodeURIComponent("/messenger.html");
          throw new Error("نیاز به ورود");
        }
        if (!r.ok || (j && j.error)) throw new Error((j && j.error) || ("خطای شبکه (" + r.status + ")"));
        return j || {};
      });
    });
  }
  function hd(path, body) {
    var opt = { method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store", headers: { "accept": "application/json" } };
    if (body) { opt.headers["content-type"] = "application/json"; opt.body = JSON.stringify(body); }
    return fetch("/api/helpdesk/" + path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || (j && j.error)) throw new Error((j && j.error) || "خطای پشتیبانی");
        return j || {};
      });
    });
  }

  /* ------------------------------------------------------------- ناوبری */
  function setHead(title, sub, canBack) {
    $("#title").textContent = title;
    $("#subtitle").textContent = sub || "";
    $("#back").hidden = !canBack;
  }
  function showComposer(on) { $("#composer").hidden = !on; }

  /* --------------------------------------------------------- فهرست کلاس */
  function renderRooms() {
    S.view = "rooms";
    S.room = null; S.ch = null;
    stopPoll();
    showComposer(false);
    setHead("پیام‌رسان مدرسه", "کلاس و کانال درس‌هایت", false);
    $("#joinBox").hidden = false;

    var joined = S.rooms.filter(function (r) { return r.joined; });
    var open = S.rooms.filter(function (r) { return !r.joined; });
    var unread = joined.reduce(function (n, r) { return n + (r.unread || 0); }, 0);
    var dot = $("#unreadDot");
    dot.textContent = unread ? fa(unread) : "";
    dot.classList.toggle("on", unread > 0);

    var h = "";
    if (!S.rooms.length) {
      h += '<div class="empty">برای پایهٔ تو کلاسی ثبت نشده است.<br>اگر مطمئنی کلاس داری، کد کلاس را از دبیر بگیر.</div>';
    } else {
      if (joined.length) {
        h += '<h2>کلاس‌های من</h2>';
        h += joined.map(roomCard).join("");
      }
      if (open.length) {
        h += '<h2>کلاس‌های پایهٔ ' + esc(gradeFa(S.me && S.me.grade)) + '</h2>';
        h += open.map(roomCard).join("");
      }
    }
    $("#view").innerHTML = h;
    Array.prototype.forEach.call(D.querySelectorAll("[data-room]"), function (b) {
      b.addEventListener("click", function () {
        var r = S.rooms.filter(function (x) { return x.id === b.getAttribute("data-room"); })[0];
        if (!r) return;
        if (!r.joined) {
          toast("اول با کد کلاس عضو شو");
          var ci = $("#codeIn"); if (ci) { ci.focus(); ci.scrollIntoView({ block: "center", behavior: "smooth" }); }
          return;
        }
        openRoom(r);
      });
    });
  }
  function gradeFa(g) {
    return ({ "7": "هفتم", "8": "هشتم", "9": "نهم" })[String(g)] || ("پایهٔ " + (g || "—"));
  }
  function roomCard(r) {
    var last = r.last ? (r.last.length > 46 ? r.last.slice(0, 46) + "…" : r.last) : "هنوز پیامی نیست";
    var badge = r.joined && r.unread ? '<span class="badge">' + fa(r.unread) + "</span>" : "";
    var tag = r.joined
      ? '<span class="tag">' + fa(r.members) + " عضو</span>"
      : '<span class="tag gray">بدون عضویت</span>';
    return '<button class="room" data-room="' + esc(r.id) + '" type="button">' +
      '<span class="av">' + esc((r.name || "?").replace(/^\S+\s*/, "").slice(0, 2) || "ک") + "</span>" +
      '<span class="bd"><b>' + esc(r.name) + "</b><small>" + esc(last) + "</small></span>" +
      badge + tag + "</button>";
  }

  /* -------------------------------------------------------------- کانال */
  function openRoom(r) {
    S.view = "channels";
    S.room = r; S.ch = null;
    stopPoll(); showComposer(false);
    /* جعبهٔ «ورود با کد» فقط در فهرست کلاس‌ها لازم است؛ داخل کلاس و کانال
       جای اضافه اشغال می‌کرد و بالای فهرست درس‌ها می‌ماند. */
    $("#joinBox").hidden = true;
    setHead(r.name, "کانال درس‌ها — " + fa(r.members) + " عضو", true);

    var chs = r.chs || [];
    var h = '<div class="card" style="overflow:hidden">';
    if (!chs.length) h += '<div class="empty">درسی برای این کلاس ثبت نشده.</div>';
    chs.forEach(function (c) {
      var last = c.last ? (c.last.length > 40 ? c.last.slice(0, 40) + "…" : c.last) : "بدون پیام";
      h += '<button class="ch" data-ch="' + esc(c.k) + '" type="button">' +
        '<span class="ci">' + esc(c.i || "📘") + "</span>" +
        "<span class=\"cb\"><b>" + esc(c.n) + "</b><small>" + esc(last) + "</small></span>" +
        (c.unread ? '<span class="badge">' + fa(c.unread) + "</span>" : "") +
        "</button>";
    });
    h += "</div>";
    $("#view").innerHTML = h;
    Array.prototype.forEach.call(D.querySelectorAll("[data-ch]"), function (b) {
      b.addEventListener("click", function () { openChannel(b.getAttribute("data-ch")); });
    });
  }

  /* ------------------------------------------------------------ گفت‌وگو */
  function openChannel(k) {
    var c = (S.room.chs || []).filter(function (x) { return x.k === k; })[0];
    if (!c) return;
    S.view = "chat";
    S.ch = c; S.msgs = []; S.lastT = 0;
    setHead(c.n, S.room.name, true);
    $("#view").innerHTML = '<div id="feed"><div class="empty">در حال بارگذاری…</div></div>';
    showComposer(true);
    loadThread(0).then(function () {
      markSeen();
      startPoll();
    }).catch(function (e) { toast(e.message); });
  }

  function loadThread(after) {
    var q = "messages?room=" + encodeURIComponent(S.room.id) + "&sub=" + encodeURIComponent(S.ch.k) + (after ? "&after=" + after : "");
    return api(q).then(function (j) {
      var list = j.msgs || [];
      if (after) {
        if (list.length) {
          list.forEach(function (m) { if (!S.msgs.some(function (x) { return x.id === m.id; })) S.msgs.push(m); });
          S.lastT = Math.max(S.lastT, list[list.length - 1].t || 0);
        }
      } else {
        S.msgs = list;
        S.lastT = list.length ? (list[list.length - 1].t || 0) : 0;
      }
      paintFeed();
      return j;
    });
  }

  function paintFeed() {
    var f = $("#feed");
    if (!f) return;
    if (!S.msgs.length) {
      f.innerHTML = '<div class="empty">هنوز پیامی در این کانال نیست.<br>تو اولین نفر باش 👋</div>';
      return;
    }
    var prevT = 0;
    f.innerHTML = S.msgs.map(function (m) {
      var showWho = (m.t - prevT) > 180000 || !prevT; prevT = m.t;
      var who = showWho && !m.mine ? '<div class="who">' + esc(m.name || "کاربر") + "</div>" : "";
      var body = m.del
        ? '<div class="bub deleted"><i>این پیام پاک شد</i></div>'
        : '<div class="bub">' + esc(m.text || "") +
          (m.img ? '<img src="' + esc(m.img) + '" alt="عکس پیام" loading="lazy">' : "") +
          '<div class="meta"><span>' + hhmm(m.t) + "</span>" +
          (m.editedAt ? "<span>ویرایش‌شده</span>" : "") + "</div>" +
          (m.mine || S.staff ? '<div class="acts">' +
            (m.mine ? '<button data-edit="' + esc(m.id) + '">ویرایش</button>' : "") +
            '<button data-del="' + esc(m.id) + '">پاک‌کردن</button></div>' : "") +
          "</div>";
      return '<div class="msg' + (m.mine ? " mine" : "") + (m.del ? " deleted" : "") + '">' + who + body + "</div>";
    }).join("");
    bindMsgActs();
    f.scrollTop = f.scrollHeight;
    W.scrollTo({ top: D.body.scrollHeight, behavior: "smooth" });
  }

  function bindMsgActs() {
    Array.prototype.forEach.call(D.querySelectorAll("[data-edit]"), function (b) {
      b.addEventListener("click", function () { startEdit(b.getAttribute("data-edit")); });
    });
    Array.prototype.forEach.call(D.querySelectorAll("[data-del]"), function (b) {
      b.addEventListener("click", function () { delMsg(b.getAttribute("data-del")); });
    });
  }

  function startEdit(id) {
    var m = S.msgs.filter(function (x) { return x.id === id; })[0];
    if (!m || m.del) return;
    S.editing = id;
    var ta = $("#msgIn");
    ta.value = m.text || "";
    ta.focus();
    $("#editbar").classList.add("on");
    $("#editTxt").textContent = "در حال ویرایش پیام";
    autosize();
  }
  function cancelEdit() {
    S.editing = null;
    $("#editbar").classList.remove("on");
    $("#msgIn").value = "";
    autosize();
  }

  function markSeen() {
    if (!S.room || !S.ch) return;
    api("seen", { room: S.room.id, sub: S.ch.k }).catch(function () { });
    var c = (S.room.chs || []).filter(function (x) { return x.k === S.ch.k; })[0];
    if (c) c.unread = 0;
  }

  function startPoll() {
    stopPoll();
    S.tick = 0;
    S.poll = setInterval(function () {
      if (D.hidden || !S.room || !S.ch) return;
      S.tick++;
      /* هر ۵ دور، کل رشته بازخوانی می‌شود تا ویرایش/پاک‌شدن پیام‌های قدیمی
         هم روی صفحه بیاید؛ در دورهای دیگر فقط پیام تازه گرفته می‌شود. */
      var full = (S.tick % 5 === 0);
      loadThread(full ? 0 : S.lastT).then(markSeen).catch(function () { });
    }, 4000);
  }
  function stopPoll() { if (S.poll) { clearInterval(S.poll); S.poll = null; } }

  /* ── هم‌زمانی زنده ────────────────────────────────────────────────────────
     پیش‌تر پیام تازهٔ دیگران حداکثر ۴ ثانیه دیرتر دیده می‌شد. حالا سرور
     بی‌درنگ خبر می‌دهد و همان لحظه (با ۱۲۰ میلی‌ثانیه تأخیر برای ادغام
     چند رویداد پشت‌سرهم) گرفته می‌شود. نظرسنجی قبلی به‌عنوان پشتیبان
     می‌ماند تا اگر مرورگر SSE را نبست، چیزی از دست نرود. */
  var liveTimer = 0;
  W.addEventListener("hk:live", function (e) {
    var t = e.detail && e.detail.topic;
    if (t === "support") {
      if (S.view === "support") { try { loadSup(false); } catch (err) { } }
      return;
    }
    if (t !== "messages" && t !== "class") return;
    if (liveTimer) return;
    liveTimer = setTimeout(function () {
      liveTimer = 0;
      if (S.room && S.ch) loadThread(S.lastT).then(markSeen).catch(function () { });
    }, 120);
  });

  function sendMsg() {
    var ta = $("#msgIn");
    var txt = (ta.value || "").trim();
    if (!txt && !S.img) return;
    var btn = $("#btnSend");
    btn.disabled = true;
    var p = S.editing
      ? api("edit", { room: S.room.id, sub: S.ch.k, id: S.editing, text: txt })
      : api("send", { room: S.room.id, sub: S.ch.k, text: txt, img: S.img || "" });

    p.then(function (j) {
      var m = j.message;
      if (S.editing) {
        var old = S.msgs.filter(function (x) { return x.id === S.editing; })[0];
        if (old) { old.text = m.text; old.editedAt = m.editedAt; }
        cancelEdit();
      } else if (m) {
        S.msgs.push(m);
        S.lastT = Math.max(S.lastT, m.t || 0);
        ta.value = "";
        clearImg();
        autosize();
      }
      paintFeed(); markSeen();
    }).catch(function (e) { toast(e.message); })
      .then(function () { btn.disabled = false; });
  }

  function delMsg(id) {
    if (!W.confirm("این پیام پاک شود؟ این کار برگشت‌پذیر نیست.")) return;
    api("del", { room: S.room.id, sub: S.ch.k, id: id }).then(function () {
      var m = S.msgs.filter(function (x) { return x.id === id; })[0];
      if (m) { m.del = 1; m.text = ""; m.img = ""; }
      paintFeed();
      toast("پیام پاک شد");
    }).catch(function (e) { toast(e.message); });
  }

  /* ------------------------------------------------------------- پیوست عکس */
  function clearImg() {
    S.img = null;
    var pv = $("#attPrev"); if (pv) pv.remove();
    $("#btnAttach").style.background = "";
  }
  function showImgPreview() {
    var pv = $("#attPrev");
    if (!pv) {
      pv = D.createElement("div");
      pv.id = "attPrev";
      pv.style.cssText = "padding:6px 4px 0;font-size:.74rem;font-weight:700;color:#0f9d58;display:flex;gap:8px;align-items:center";
      $("#composer").insertBefore(pv, $("#composer").firstChild);
    }
    pv.innerHTML = '<span>🖼 عکس آمادهٔ ارسال است</span><button type="button" id="rmImg" style="border:0;background:none;color:#e34a6f;font:inherit;font-weight:800;cursor:pointer">حذف</button>';
    $("#rmImg").addEventListener("click", clearImg);
    $("#btnAttach").style.background = "#e8f6ee";
  }
  function loadImg(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { URL.revokeObjectURL(u); res(im); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("عکس خوانده نشد")); };
      im.src = u;
    });
  }
  /* فشرده‌سازی سمت مرورگر تا زیر سقف سرور (۳۰۰ هزار کاراکتر data URL) بماند */
  function shrink(file) {
    return loadImg(file).then(function (im) {
      var max = 1400, w = im.width, h = im.height;
      var sc = Math.min(1, max / Math.max(w, h));
      w = Math.max(1, Math.round(w * sc)); h = Math.max(1, Math.round(h * sc));
      var c = D.createElement("canvas"); c.width = w; c.height = h;
      var x = c.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
      x.drawImage(im, 0, 0, w, h);
      var q = 0.78, url = c.toDataURL("image/jpeg", q);
      while (url.length > 285000 && q > 0.32) { q -= 0.07; url = c.toDataURL("image/jpeg", q); }
      if (url.length > 300000) throw new Error("عکس حتی پس از فشرده‌سازی بزرگ است؛ عکس کوچک‌تری انتخاب کن.");
      return url;
    });
  }

  /* --------------------------------------------------------- کدهای کلاس */
  function openCodes() {
    var b = $("#moreBody");
    b.innerHTML = '<div class="empty">در حال بارگذاری…</div>';
    $("#moreTitle").textContent = "کدهای کلاس";
    $("#moreSheet").classList.add("on");
    api("codes").then(function (j) {
      b.innerHTML = (j.rooms || []).map(function (r) {
        return '<div class="code"><span>' + esc(r.name) + ' <small class="hint">· ' + fa(r.members) + ' عضو</small></span><code>' + esc(r.code) + "</code></div>";
      }).join("") || '<div class="empty">کلاسی ثبت نشده.</div>';
    }).catch(function (e) { b.innerHTML = '<div class="empty">' + esc(e.message) + "</div>"; });
  }

  /* ---------------------------------------------------------- پشتیبانی */
  function openSupport() {
    $("#supSheet").classList.add("on");
    loadSup(true);
    if (S.supPoll) clearInterval(S.supPoll);
    S.supPoll = setInterval(function () { if (!D.hidden) loadSup(false); }, 5000);
  }
  function closeSupport() {
    $("#supSheet").classList.remove("on");
    if (S.supPoll) { clearInterval(S.supPoll); S.supPoll = null; }
    hd("seen", {}).catch(function () { });
  }
  function loadSup(first) {
    hd("thread").then(function (j) {
      S.sup = j;
      var box = $("#supMsgs");
      var msgs = j.msgs || [];
      box.innerHTML = msgs.length ? msgs.map(function (m) {
        var mine = m.from === "user";
        return '<div class="msg' + (mine ? " mine" : "") + '" style="max-width:92%">' +
          (mine ? "" : '<div class="who">' + esc(m.name || "پشتیبانی") + "</div>") +
          '<div class="bub">' + esc(m.text || "") + '<div class="meta">' + hhmm(m.t) + "</div></div></div>";
      }).join("") : '<div class="empty">سلام! هر سؤالی داری همین‌جا بنویس — پشتیبانی جواب می‌دهد.</div>';
      box.scrollTop = box.scrollHeight;
      var dot = $("#supDot");
      if (j.unread) { dot.textContent = fa(j.unread); dot.classList.add("on"); } else dot.classList.remove("on");
    }).catch(function (e) { if (first) $("#supMsgs").innerHTML = '<div class="empty">' + esc(e.message) + "</div>"; });
  }
  function sendSup() {
    var i = $("#supIn"), t = (i.value || "").trim();
    if (!t) return;
    i.value = "";
    hd("send", { text: t }).then(loadSup).catch(function (e) { toast(e.message); });
  }

  /* ------------------------------------------------------------- ورود با کد */
  function join() {
    var ci = $("#codeIn"), v = (ci.value || "").trim();
    if (!v) { toast("کد کلاس را بنویس"); ci.focus(); return; }
    var btn = $("#btnJoin");
    btn.disabled = true;
    api("join", { code: v }).then(function (j) {
      toast("خوش آمدی به " + (j.room && j.room.name ? j.room.name : "کلاس"));
      ci.value = "";
      return refresh(true);
    }).catch(function (e) { toast(e.message); })
      .then(function () { btn.disabled = false; });
  }

  function refresh(keepView) {
    return api("rooms").then(function (j) {
      S.rooms = j.rooms || [];
      S.subjects = j.subjects || [];
      S.staff = !!j.staff;
      if (keepView && S.room) {
        var fresh = S.rooms.filter(function (r) { return r.id === S.room.id; })[0];
        if (fresh) { S.room = fresh; if (S.view === "channels") openRoom(fresh); else renderRooms(); }
        else renderRooms();
      } else renderRooms();
      return j;
    });
  }

  /* ---------------------------------------------------------------- شروع */
  function autosize() {
    var ta = $("#msgIn");
    ta.style.height = "auto";
    ta.style.height = Math.min(120, Math.max(44, ta.scrollHeight)) + "px";
  }

  function wire() {
    $("#back").addEventListener("click", function () {
      if (S.view === "chat" && S.room) { openRoom(S.room); return; }
      renderRooms();
    });
    $("#btnJoin").addEventListener("click", join);
    $("#codeIn").addEventListener("keydown", function (e) { if (e.key === "Enter") join(); });
    $("#btnSend").addEventListener("click", sendMsg);
    $("#msgIn").addEventListener("input", autosize);
    $("#msgIn").addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && W.innerWidth > 720) { e.preventDefault(); sendMsg(); }
    });
    $("#btnCancelEdit").addEventListener("click", cancelEdit);
    $("#btnAttach").addEventListener("click", function () { $("#fileIn").click(); });
    $("#fileIn").addEventListener("change", function () {
      var f = this.files && this.files[0];
      this.value = "";
      if (!f) return;
      if (!/^image\//.test(f.type)) { toast("فعلاً فقط عکس پشتیبانی می‌شود"); return; }
      toast("در حال آماده‌سازی عکس…");
      shrink(f).then(function (url) { S.img = url; showImgPreview(); toast("عکس آماده است"); })
        .catch(function (e) { toast(e.message); });
    });
    $("#btnMore").addEventListener("click", function () {
      var b = $("#moreBody");
      $("#moreTitle").textContent = "بیشتر";
      var items = [];
      if (S.staff) items.push(["کدهای کلاس", openCodes]);
      items.push(["پشتیبانی آنلاین", function () { $("#moreSheet").classList.remove("on"); openSupport(); }]);
      items.push(["بازخوانی صفحه", function () { $("#moreSheet").classList.remove("on"); refresh(S.view !== "rooms").then(function () { toast("تازه شد"); }); }]);
      items.push(["صفحهٔ اصلی سایت", function () { W.location.href = "/index.html"; }]);
      b.innerHTML = items.map(function (x, i) {
        return '<button class="ch" type="button" data-mi="' + i + '" style="border-radius:12px"><span class="cb"><b>' + esc(x[0]) + "</b></span></button>";
      }).join("");
      Array.prototype.forEach.call(D.querySelectorAll("[data-mi]"), function (btn) {
        btn.addEventListener("click", function () { items[+btn.getAttribute("data-mi")][1](); });
      });
      $("#moreSheet").classList.add("on");
    });
    $("#moreClose").addEventListener("click", function () { $("#moreSheet").classList.remove("on"); });
    $("#btnSupport").addEventListener("click", openSupport);
    $("#supClose").addEventListener("click", closeSupport);
    $("#supSend").addEventListener("click", sendSup);
    $("#supIn").addEventListener("keydown", function (e) { if (e.key === "Enter") sendSup(); });
    D.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if ($("#supSheet").classList.contains("on")) { closeSupport(); return; }
      if ($("#moreSheet").classList.contains("on")) { $("#moreSheet").classList.remove("on"); return; }
      if (S.editing) cancelEdit();
    });
    /* وقتی کاربر به تب دیگری می‌رود، نظرسنجی متوقف می‌شود تا درخواست بی‌دلیل نرود */
    D.addEventListener("visibilitychange", function () {
      if (D.hidden) stopPoll();
      else if (S.view === "chat" && S.room && S.ch) { loadThread(S.lastT).then(markSeen).catch(function () { }); startPoll(); }
    });
  }

  function boot() {
    wire();
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.user) {
          W.location.href = "/profile.html?next=" + encodeURIComponent("/messenger.html");
          return;
        }
        S.me = j.user;
        return refresh(false);
      })
      .catch(function () { toast("اتصال برقرار نشد؛ اتصالت را بررسی کن"); });
    loadSup(true);
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
