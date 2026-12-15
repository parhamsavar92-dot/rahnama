/* ==========================================================================
   رهنما — پنل‌های تازهٔ پنل مالک  |  assets/owner-panels.js
   --------------------------------------------------------------------------
   دو تب اضافه می‌کند که در owner.html تعریف شده‌اند:
     ۸ · پشتیبانی کاربران  → صندوق همهٔ گفت‌وگوهای پشتیبانی + پاسخ‌دادن
     ۹ · هوش مصنوعی        → روشن/خاموش، حالت تعمیر، سقف ساعتی و روزانه، لحن

   تنبل بارگذاری می‌شود: تا وقتی کاربر روی تب نزند هیچ درخواستی نمی‌رود.
   ========================================================================== */
(function () {
  "use strict";

  var D = document, W = window;
  var supLoaded = false, aiLoaded = false, curTh = null, supTimer = null;

  function $(s) { return D.querySelector(s); }
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fa(n) { try { return Number(n).toLocaleString("fa-IR"); } catch (e) { return String(n); } }

  function api(path, body) {
    var o = {
      method: body ? "POST" : "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { accept: "application/json" }
    };
    if (body) { o.headers["content-type"] = "application/json"; o.body = JSON.stringify(body); }
    return fetch("/api/" + path, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || (j && j.error)) throw new Error((j && j.error) || ("خطای سرور (" + r.status + ")"));
        return j || {};
      });
    });
  }

  /* ══════════════════════════════════════════ ۸) صندوق پشتیبانی ══════════ */
  function loadSup() {
    var box = $("#owSupList");
    if (!box) return;
    if (!box.children.length) box.innerHTML = '<div class="ow-note">در حال بارگذاری…</div>';
    api("helpdesk/threads").then(function (j) {
      var ts = j.threads || [];
      var un = j.unread || 0;
      var badge = $("#owSupUnread");
      if (badge) {
        badge.textContent = un ? fa(un) : "";
        badge.style.display = un ? "grid" : "none";
      }
      if (!ts.length) {
        box.innerHTML = '<div class="ow-note">هنوز هیچ پیامی از کاربران نیامده است.</div>';
        return;
      }
      box.innerHTML = ts.map(function (t) {
        return '<button type="button" data-th="' + esc(t.th) + '" style="display:flex;gap:10px;align-items:center;text-align:start;width:100%;border:1px solid var(--line,#e6e8f2);background:#fff;border-radius:12px;padding:11px 12px;font:inherit;cursor:pointer">' +
          '<span style="flex:1;min-width:0">' +
            '<b style="display:block;font-size:.9rem;font-weight:800">' + esc(t.name || "کاربر") + "</b>" +
            '<small style="display:block;font-size:.74rem;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(t.last || "بدون متن") + "</small>" +
          "</span>" +
          (t.unread ? '<span style="min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:#e34a6f;color:#fff;font-size:.66rem;font-weight:800;display:grid;place-items:center">' + fa(t.unread) + "</span>" : "") +
          "</button>";
      }).join("");
      Array.prototype.forEach.call(box.querySelectorAll("[data-th]"), function (b) {
        b.addEventListener("click", function () { openThread(b.getAttribute("data-th")); });
      });
    }).catch(function (e) {
      box.innerHTML = '<div class="ow-note">' + esc(e.message) + "</div>";
    });
  }

  function paintThread(msgs) {
    var box = $("#owSupMsgs");
    if (!box) return;
    box.innerHTML = (msgs || []).length ? msgs.map(function (m) {
      var mine = m.from === "owner";
      /* در RTL، پیام «فرستادهٔ من» سمت چپ (flex-end) می‌نشیند */
      return '<div style="align-self:' + (mine ? "flex-end" : "flex-start") + ';max-width:88%">' +
        '<div style="font-size:.68rem;color:#6b7280;margin:0 6px 3px">' + esc(mine ? "من — پشتیبانی" : (m.name || "کاربر")) + "</div>" +
        '<div style="background:' + (mine ? "#6d5efc" : "#fff") + ";color:" + (mine ? "#fff" : "#12142a") +
        ";border:1px solid " + (mine ? "transparent" : "#e6e8f2") +
        ';border-radius:14px;padding:9px 12px;font-size:.9rem;white-space:pre-wrap;word-break:break-word">' + esc(m.text || "") + "</div></div>";
    }).join("") : '<div class="ow-note">هنوز پیامی در این گفت‌وگو نیست.</div>';
    box.scrollTop = box.scrollHeight;
  }

  function openThread(th) {
    curTh = th;
    var card = $("#owSupThreadCard");
    if (card) card.hidden = false;
    var box = $("#owSupMsgs");
    if (box) box.innerHTML = '<div class="ow-note">در حال بارگذاری…</div>';
    api("helpdesk/read?th=" + encodeURIComponent(th)).then(function (j) {
      var w = j.who || {};
      var who = $("#owSupWho");
      if (who) {
        who.textContent = (w.name || "کاربر") +
          (w.grade ? " · پایهٔ " + w.grade : "") +
          (w.phone ? " · " + w.phone : "") +
          (w.email ? " · " + w.email : "");
      }
      paintThread(j.msgs || []);
      /* بازکردن گفت‌وگو = خوانده‌شدن برای پشتیبان */
      api("helpdesk/seen", { th: th }).then(loadSup).catch(function () { });
      var inp = $("#owSupIn"); if (inp) inp.focus();
    }).catch(function (e) {
      if (box) box.innerHTML = '<div class="ow-note">' + esc(e.message) + "</div>";
    });
  }

  function sendSup() {
    var i = $("#owSupIn"), txt = ((i && i.value) || "").trim();
    if (!txt || !curTh) return;
    i.value = "";
    api("helpdesk/send", { text: txt, to: curTh })
      .then(function () { return api("helpdesk/read?th=" + encodeURIComponent(curTh)); })
      .then(function (j) { paintThread(j.msgs || []); loadSup(); })
      .catch(function (e) {
        i.value = txt;
        var who = $("#owSupWho"); if (who) who.textContent = e.message;
      });
  }

  /* ══════════════════════════════════════════ ۹) هوش مصنوعی ═════════════ */
  function loadAI() {
    var st = $("#aiState");
    if (st) st.textContent = "در حال بارگذاری…";
    api("admin/settings").then(function (j) {
      var s = j.settings || {};
      var hourly = s.aiHourlyLimit != null ? s.aiHourlyLimit : 10;
      var daily = s.aiDailyLimit != null ? s.aiDailyLimit : 200;
      $("#aiEnabled").checked = s.aiEnabled !== false;
      $("#aiMaintenance").checked = !!s.aiMaintenance;
      $("#aiHourly").value = hourly;
      $("#aiDaily").value = daily;
      $("#aiStyle").value = s.aiStyle || "";
      $("#aiMaintNote").value = s.aiMaintenanceNote || "";
      if (st) {
        st.textContent = "دستیار " + (s.aiEnabled === false ? "خاموش است" : "روشن است") +
          " · سقف " + fa(hourly) + " پرسش در ساعت · " + fa(daily) + " پرسش در روز" +
          (s.aiMaintenance ? " · در حال تعمیر" : "");
      }
    }).catch(function (e) { if (st) st.textContent = e.message; });
  }

  function saveAI() {
    var st = $("#aiState");
    var body = {
      aiEnabled: !!$("#aiEnabled").checked,
      aiMaintenance: !!$("#aiMaintenance").checked,
      aiHourlyLimit: Math.min(200, Math.max(1, parseInt($("#aiHourly").value, 10) || 10)),
      aiDailyLimit: Math.min(5000, Math.max(1, parseInt($("#aiDaily").value, 10) || 200)),
      aiStyle: String($("#aiStyle").value || "").trim(),
      aiMaintenanceNote: String($("#aiMaintNote").value || "").trim()
    };
    if (st) st.textContent = "در حال ذخیره…";
    api("admin/settings", body).then(function () {
      loadAI();
      if (st) st.textContent = "ذخیره شد — همین حالا روی کل سایت اعمال است.";
    }).catch(function (e) { if (st) st.textContent = e.message; });
  }

  /* ═══════════════════════════════════════════════ اتصال ════════════════ */
  function boot() {
    D.addEventListener("click", function (e) {
      var b = e.target && e.target.closest && e.target.closest(".ow-tab[data-tab]");
      if (!b) return;
      var t = b.getAttribute("data-tab");
      if (t === "support") {
        if (!supLoaded) { supLoaded = true; loadSup(); }
        /* تا وقتی این تب باز است، هر ۱۵ ثانیه تازه می‌شود تا پیام تازه دیده شود */
        if (supTimer) clearInterval(supTimer);
        /* پیام تازهٔ پشتیبانی از کانال زنده می‌آید؛ پرس‌وجو فقط پشتیبان است. */
        if (W.HK && W.HK.live) W.HK.live.on("support", function () { if (!curTh) loadSup(); });
        supTimer = setInterval(function () {
          if (!D.hidden && D.querySelector('[data-tab="support"]') && D.querySelector('[data-pane="support"]') &&
              D.querySelector('[data-pane="support"]').getAttribute("data-on") === "1" && !curTh) loadSup();
        }, 60000);
      }
      if (t === "ai" && !aiLoaded) { aiLoaded = true; loadAI(); }
    });

    var r = $("#owSupRefresh"); if (r) r.addEventListener("click", loadSup);
    var back = $("#owSupBack");
    if (back) back.addEventListener("click", function () {
      curTh = null;
      var card = $("#owSupThreadCard"); if (card) card.hidden = true;
      loadSup();
    });
    var s = $("#owSupSend"); if (s) s.addEventListener("click", sendSup);
    var i = $("#owSupIn");
    if (i) i.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); sendSup(); } });
    var sv = $("#aiSave"); if (sv) sv.addEventListener("click", saveAI);

    /* اگر صفحه با تب پشتیبانی/هوش مصنوعی باز شود (مثلاً owner.html?tab=ai) */
    var pre = new URLSearchParams(W.location.search).get("tab");
    if (pre === "support" || pre === "ai") {
      var tb = D.querySelector('.ow-tab[data-tab="' + pre + '"]');
      if (tb) tb.click();
    }
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
