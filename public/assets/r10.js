/* ==========================================================================
   رهنما — «زنگ تفریح»: بخش هم‌زمان سایت  |  r10.js
   --------------------------------------------------------------------------
   مثل توییتر: نوشته بگذار، بپسند، پاسخ بده — و همه چیز بدون رفرش تازه شود.

   هم‌زمانی چطور کار می‌کند:
     • هر ۵ ثانیه فقط نوشته‌های تازه پرسیده می‌شود (since=آخرین زمان)
       پس ترافیک کم است و صفحه تازه می‌شود
     • برگشتن به تب یا پنجره → تازه‌سازی فوری
     • اگر در همین مرورگر چند زبانه باز باشد، با BroadcastChannel
       بی‌درنگ هماهنگ می‌شوند
     • اگر اتصال قطع شود، خودش دوباره تلاش می‌کند و وضعیت را نشان می‌دهد
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function toast(m) { try { W.HK && W.HK.toast ? W.HK.toast(m) : null; } catch (e) { } }
  function fa(n) { return String(n == null ? 0 : n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function ini(n) {
    n = String(n || "?").trim();
    var p = n.split(/\s+/);
    return (p[0] ? p[0].charAt(0) : "?") + (p[1] ? p[1].charAt(0) : "");
  }
  function ago(t) {
    if (!t) return "";
    var s = Math.max(0, Math.floor((Date.now() - t) / 1000));
    if (s < 45) return "همین حالا";
    if (s < 3600) return fa(Math.floor(s / 60)) + " دقیقه پیش";
    if (s < 86400) return fa(Math.floor(s / 3600)) + " ساعت پیش";
    if (s < 604800) return fa(Math.floor(s / 86400)) + " روز پیش";
    try { return new Date(t).toLocaleDateString("fa-IR"); } catch (e) { return ""; }
  }

  var LAST = 0;           // آخرین زمان نوشتهٔ دیده‌شده
  var SEEN = {};          // شناسه‌های موجود در صفحه
  var TIMER = 0, FAILS = 0, OPENED = {};
  var CH = null;
  try { if (W.BroadcastChannel) CH = new W.BroadcastChannel("g8-feed"); } catch (e) { CH = null; }

  function api(method, path, body) {
    return fetch(path, {
      method: method,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store"
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok || (j && j.error)) { var e = new Error((j && j.error) || ("HTTP " + r.status)); e.status = r.status; throw e; }
        return j;
      });
    });
  }

  /* ------------------------------------------------------------ نمایش یک نوشته */
  function postHTML(p, isNew) {
    var cms = (p.comments || []).map(function (c) {
      return '<div class="zt-cm"><div class="zt-ava" style="inline-size:26px;block-size:26px;font-size:.62rem;background:' +
        esc(c.color || "#8b93b8") + '">' + esc(ini(c.name)) + '</div><div class="zt-cm-t"><b>' + esc(c.name) +
        '</b> ' + esc(c.text) + "<small>" + esc(ago(c.t)) + (c.edited ? " · ویرایش‌شده" : "") + "</small>" +
        (c.canEdit ? ' <button type="button" class="zt-act" data-zt="cedit" data-id="' + esc(p.id) + '" data-cid="' + esc(c.id) + '">✏️</button>' +
          '<button type="button" class="zt-act danger" data-zt="cdel" data-id="' + esc(p.id) + '" data-cid="' + esc(c.id) + '">🗑</button>' : "") +
        "</div></div>";
    }).join("");
    return '<article class="zt-post' + (isNew ? " is-new" : "") + '" data-id="' + esc(p.id) +
      '" data-t="' + esc(p.t || 0) + '">' +
      '<div class="zt-ava" style="background:' + esc(p.color || "#6d5efc") + '">' + esc(ini(p.name)) + "</div>" +
      '<div class="zt-main">' +
      '<div class="zt-head"><b>' + esc(p.name) + "</b>" +
      (p.grade ? '<span class="zt-grade">پایهٔ ' + esc({ "7": "هفتم", "8": "هشتم", "9": "نهم" }[p.grade] || p.grade) + "</span>" : "") +
      '<span class="zt-meta">' + esc(ago(p.t)) + "</span></div>" +
      '<p class="zt-text">' + esc(p.text) + "</p>" +
      '<div class="zt-acts">' +
      '<button type="button" class="zt-act like' + (p.liked ? " on" : "") + '" data-zt="like" data-id="' + esc(p.id) + '">' +
      "♥ <span>" + fa(p.likes) + "</span></button>" +
      '<button type="button" class="zt-act" data-zt="cmt" data-id="' + esc(p.id) + '">💬 ' +
      fa((p.comments || []).length) + "</button>" +
      (p.canDel ? '<button type="button" class="zt-act" data-zt="edit" data-id="' + esc(p.id) + '">✏️ ویرایش</button>' : "") +
      (p.canDel ? '<button type="button" class="zt-act danger" data-zt="del" data-id="' + esc(p.id) + '">حذف</button>' : "") +
      "</div>" +
      '<div class="zt-comments" data-cm="' + esc(p.id) + '"' + (OPENED[p.id] ? "" : " hidden") + ">" + cms +
      '<form class="zt-cmform" data-cmform="' + esc(p.id) + '">' +
      '<input class="zt-cmin" type="text" maxlength="400" placeholder="پاسخ خود را بنویس…" aria-label="پاسخ">' +
      '<button type="submit" class="zt-btn">پاسخ</button>' +
      "</form></div></div></article>";
  }

  function prepend(posts, isNew) {
    var box = $("#ztFeed");
    if (!box || !posts.length) return;
    var html = posts.map(function (p) { SEEN[p.id] = 1; return postHTML(p, isNew); }).join("");
    var empty = $("#ztEmpty");
    if (empty) empty.remove();
    box.insertAdjacentHTML("afterbegin", html);
  }

  function paintStatus(j, count) {
    var dot = $("#ztDot"), on = $("#ztOnline"), tot = $("#ztTotal");
    if (dot) dot.className = "zt-dot" + (FAILS ? " off" : "");
    var live = (W.HK && W.HK.live && W.HK.live.presence) ? W.HK.live.presence() : 0;
    if (on) on.textContent = fa(j && j.online != null ? j.online : live);
    if (tot) tot.textContent = fa(j && j.total != null ? j.total : (count || 0));
    var st = $("#ztStat");
    if (st) st.textContent = FAILS ? "اتصال قطع است — دوباره تلاش می‌کنم…" : "هم‌زمان و بدون رفرش";
  }

  /* ------------------------------------------------------------ گرفتن نوشته‌ها */
  function load(since) {
    var url = "/api/feed/list" + (since ? "?since=" + since : "");
    return api("GET", url).then(function (j) {
      FAILS = 0;
      /* ── سازگاری با پاسخ سرور ─────────────────────────────────────────────
         سرور فهرست را در items می‌دهد و «پسندیدن» را به‌صورت فهرست شناسه
         نگه می‌دارد؛ این صفحه برای شمارش ساده نوشته شده بود. اگر این تبدیل
         انجام نشود، صفحه همیشه «هنوز نوشته‌ای نیست» نشان می‌دهد. */
      try { W.ZT_ME = j.me || null; } catch (e) { }
      var raw = j.items || j.posts || [];
      var posts = raw.map(function (p) {
        var arr = Array.isArray(p.likes) ? p.likes : null;
        var mine = arr ? (!!W.ZT_ME && arr.indexOf(W.ZT_ME) > -1) : !!p.liked;
        return Object.assign({}, p, {
          likes: arr ? arr.length : (typeof p.likes === "number" ? p.likes : 0),
          liked: mine,
          color: p.color || "#6d5efc",
          grade: p.grade || ""
        });
      });
      paintStatus(j, posts.length);
      if (since) {
        var fresh = posts.filter(function (p) { return !SEEN[p.id]; }).reverse();
        if (fresh.length) {
          prepend(fresh, true);
          setTimeout(function () {
            $$(".zt-post.is-new").forEach(function (x) { x.classList.remove("is-new"); });
          }, 4000);
        }
      } else {
        var box = $("#ztFeed");
        if (box) {
          box.innerHTML = "";
          if (!posts.length) {
            box.innerHTML = '<div class="zt-empty" id="ztEmpty">هنوز نوشته‌ای نیست. اولین نفر باش! ✏️</div>';
          } else {
            prepend(posts, false);
          }
        }
      }
      if (posts.length) {
        var mx = Math.max.apply(null, posts.map(function (p) { return p.t || 0; }));
        if (mx > LAST) LAST = mx;
      } else if (j.now && !LAST) LAST = j.now;
      try { W.ZT_ME = j.me || null; } catch (e) { }
      /* اگر کاربر وارد نشده باشد، جای کادر نوشتن، پیام ورود نشان بده */
      var gate = $("#ztGate");
      if (gate) gate.hidden = !!j.me;
      var f0 = $("#ztForm");
      if (f0) f0.hidden = !j.me;
      return j;
    }).catch(function () {
      FAILS++;
      paintStatus(null);
      return null;
    });
  }

  /* ------------------------------------------------------------ حلقهٔ هم‌زمانی */
  function startLoop() {
    if (TIMER) clearInterval(TIMER);
    /* ── هم‌زمانی زنده ──────────────────────────────────────────────────────
       پیش‌تر هر ۵ ثانیه سرور پرسیده می‌شد. حالا سرور خودش خبر می‌دهد و
       نوشتهٔ تازه در همان لحظه (بدون رفرش) اضافه می‌شود. پرس‌وجوی ۳۰ ثانیه‌ای
       فقط پشتیبان است: اگر مرورگر SSE را نبندد یا شبکه قطع باشد، چیزی از
       دست نمی‌رود. */
    if (W.HK && W.HK.live) {
      W.HK.live.on("feed", function () { load(LAST); });
      /* شمار «آنلاین» از حضور واقعی سرور می‌آید، نه از عدد ساختگی. */
      W.HK.live.on("presence", function (d) {
        var on = $("#ztOnline");
        if (on && d && typeof d.online === "number") on.textContent = fa(d.online);
      });
    }
    TIMER = setInterval(function () {
      if (D.hidden) return;                 // تب پنهان: بی‌دلیل درخواست نزن
      load(LAST);
    }, 30000);
    D.addEventListener("visibilitychange", function () { if (!D.hidden) load(LAST); });
    W.addEventListener("focus", function () { load(LAST); });
    W.addEventListener("online", function () { load(LAST); });
    if (CH) CH.onmessage = function (ev) { if (!ev || !ev.data) return; if (ev.data.t === "feed") load(LAST); };
  }
  function ping() { try { if (CH) CH.postMessage({ t: "feed" }); } catch (e) { } }

  /* ------------------------------------------------------------ سیم‌کشی */
  function wire() {
    var form = $("#ztForm"), ta = $("#ztText"), cnt = $("#ztCount");
    if (!form) return;

    // شمارندهٔ نویسه
    if (ta && cnt) {
      ta.addEventListener("input", function () {
        var n = ta.value.length;
        cnt.textContent = fa(n) + " / ۸۰۰";
        cnt.className = "zt-count" + (n > 800 ? " bad" : "");
      });
    }

    // فرستادن نوشتهٔ تازه
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = (ta.value || "").trim();
      if (!text) return;
      if (text.length > 800) { toast("نوشته بلندتر از ۸۰۰ نویسه است"); return; }
      var btn = $("#ztSend");
      if (btn) btn.disabled = true;
      api("POST", "/api/feed/post", { text: text }).then(function (r) {
        ta.value = ""; if (cnt) { cnt.textContent = "۰ / ۸۰۰"; cnt.className = "zt-count"; }
        var made = r && (r.post || r.item);
        if (made && made.id) {
          SEEN[made.id] = 1;
          LAST = Math.max(LAST, made.t || 0);
          prepend([Object.assign({}, made, { likes: Array.isArray(made.likes) ? made.likes.length : (made.likes || 0), liked: false, color: made.color || "#6d5efc" })], true);
        }
        ping();
        toast("نوشته منتشر شد ✅");
      }).catch(function (err) {
        if (err.status === 401) toast("برای نوشتن، اول از «حساب من» وارد شو");
        else toast(err.message || "منتشر نشد");
      }).then(function () { if (btn) btn.disabled = false; });
    });

    // دکمه‌های هر نوشته
    D.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-zt]");
      if (!b) return;
      var act = b.getAttribute("data-zt"), id = b.getAttribute("data-id");
      if (act === "like") {
        // خوش‌بینانه: همان لحظه عوض کن، بعد با سرور هم‌راست کن
        var sp = b.querySelector("span"), was = b.classList.contains("on");
        b.classList.toggle("on", !was);
        if (sp) sp.textContent = fa(Math.max(0, (parseInt(sp.textContent.replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }), 10) || 0) + (was ? -1 : 1)));
        api("POST", "/api/feed/like", { id: id }).then(function (r) {
          if (sp) sp.textContent = fa(r.likes);
          b.classList.toggle("on", r.liked != null ? !!r.liked : !!r.mine);
          ping();
        }).catch(function (err) {
          b.classList.toggle("on", was);
          if (err.status === 401) toast("برای پسندیدن، اول وارد شو");
        });
        return;
      }
      if (act === "cmt") {
        var box = $('[data-cm="' + id + '"]');
        if (box) { box.hidden = !box.hidden; if (!box.hidden) { var i = box.querySelector("input"); if (i) i.focus(); } }
        return;
      }
      if (act === "del") {
        if (!W.confirm("این نوشته حذف شود؟")) return;
        api("POST", "/api/feed/del", { id: id }).then(function () {
          var el = $('.zt-post[data-id="' + id + '"]');
          if (el) el.remove();
          delete SEEN[id];
          ping();
          toast("حذف شد");
        }).catch(function (err) { toast(err.message || "حذف نشد"); });
      }
    });

    // فرستادن پاسخ
    D.addEventListener("submit", function (e) {
      var f = e.target.closest && e.target.closest("[data-cmform]");
      if (!f) return;
      e.preventDefault();
      var id = f.getAttribute("data-cmform");
      var inp = f.querySelector("input");
      var text = (inp.value || "").trim();
      if (!text) return;
      api("POST", "/api/feed/comment", { id: id, text: text }).then(function (r) {
        var box = $('[data-cm="' + id + '"]');
        var cms = (r.item && r.item.comments) || r.comments || [];
        if (box) box.innerHTML = cms.map(function (c) {
          return '<div class="zt-cm"><div class="zt-ava" style="inline-size:26px;block-size:26px;font-size:.62rem;background:#8b93b8">' +
            esc(ini(c.name)) + '</div><div class="zt-cm-t"><b>' + esc(c.name) + "</b> " + esc(c.text) +
            "<small>" + esc(ago(c.t)) + "</small></div></div>";
        }).join("") + '<form class="zt-cmform" data-cmform="' + esc(id) + '">' +
          '<input class="zt-cmin" type="text" maxlength="400" placeholder="پاسخ خود را بنویس…">' +
          '<button type="submit" class="zt-btn">پاسخ</button></form>';
        OPENED[id] = 1;
        ping();
        toast("پاسخ ثبت شد");
      }).catch(function (err) {
        if (err.status === 401) toast("برای پاسخ دادن، اول وارد شو");
        else toast(err.message || "ثبت نشد");
      });
    });
  }

  function boot() {
    if (!$("#ztFeed")) return;
    wire();
    load(0).then(function () { startLoop(); });
    // هر دقیقه زمان‌های «چند دقیقه پیش» را تازه کن
    setInterval(function () {
      if (D.hidden) return;
      $$(".zt-post").forEach(function (el) {
        var t = +el.getAttribute("data-t");
        if (t) { var m = el.querySelector(".zt-meta"); if (m) m.textContent = ago(t); }
      });
    }, 60000);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
  W.ZT = { refresh: function () { return load(LAST); }, reload: function () { return load(0); } };
})();

/* ==========================================================================
   ویرایش و پاک‌کردن نوشته و پاسخ — «زنگ تفریح»
   --------------------------------------------------------------------------
   سرور پرچم canEdit/canDel را برای هر نوشته و هر پاسخ می‌فرستد؛ این لایه فقط
   دکمه‌ها را به کار می‌اندازد. جدا نوشته شده تا به کد اصلی دست نزنیم.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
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
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  D.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("[data-zt]") : null;
    if (!b) return;
    var act = b.getAttribute("data-zt");
    if (act !== "edit" && act !== "cedit" && act !== "cdel") return;
    e.preventDefault();
    e.stopPropagation();

    var id = b.getAttribute("data-id") || "";
    var cid = b.getAttribute("data-cid") || "";

    if (act === "edit") {
      var post = b.closest("[data-id]");
      var p = post ? post.querySelector(".zt-text") : null;
      if (!p || post.getAttribute("data-ed") === "1") return;
      var old = p.textContent;
      post.setAttribute("data-ed", "1");
      p.innerHTML = '<textarea rows="3" style="width:100%;font:inherit">' + esc(old) + "</textarea>" +
        '<span style="display:flex;gap:8px;margin-top:6px">' +
        '<button type="button" class="zt-btn" data-sav>ذخیره</button>' +
        '<button type="button" class="zt-btn" data-can>بی‌خیال</button></span>';
      var can = p.querySelector("[data-can]"), sav = p.querySelector("[data-sav]");
      if (can) can.onclick = function () { p.textContent = old; post.setAttribute("data-ed", "0"); };
      if (sav) sav.onclick = function () {
        var t = p.querySelector("textarea").value;
        sav.disabled = true;
        api("POST", "/api/feed/edit", { id: id, text: t }).then(function () {
          p.textContent = t; post.setAttribute("data-ed", "0");
          b.textContent = "✏️ ویرایش";
          W.alert("نوشته ویرایش شد.");
        }).catch(function (er) { W.alert(String(er.message || er)); sav.disabled = false; });
      };
      return;
    }

    if (act === "cedit") {
      var row = b.closest(".zt-cm");
      var txt = row ? row.querySelector(".zt-cm-t") : null;
      var t0 = txt ? (txt.childNodes.length ? "" : "") : "";
      var cur = row && row.querySelector(".zt-cm-t") ? String(row.querySelector(".zt-cm-t").textContent || "").replace(/\s*·\s*ویرایش‌شده\s*$/, "") : "";
      var nt = W.prompt("متن تازهٔ پاسخ:", cur);
      if (nt == null) return;
      api("POST", "/api/feed/cedit", { id: id, cid: cid, text: nt })
        .then(function () { W.location.reload(); })
        .catch(function (er) { W.alert(String(er.message || er)); });
      return;
    }

    if (act === "cdel") {
      if (!W.confirm("این پاسخ پاک شود؟")) return;
      api("POST", "/api/feed/cdel", { id: id, cid: cid })
        .then(function () { W.location.reload(); })
        .catch(function (er) { W.alert(String(er.message || er)); });
    }
  }, true);
})();
