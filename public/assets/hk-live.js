/* ==========================================================================
   رهنما — هم‌زمانی زنده در مرورگر  |  hk-live.js  (نسخهٔ ۲)
   --------------------------------------------------------------------------
   هر صفحه یک اتصال Server-Sent Events (SSE) به /api/live باز می‌کند. سرور
   هر تغییر را بی‌درنگ اعلام می‌کند و صفحه فقط همان بخشی را که عوض شده
   دوباره می‌گیرد؛ نه تازه‌سازی کامل، نه پرس‌وجوی تکراری هر چند ثانیه.

   استفاده در صفحه‌ها:
     HK.live.on("messages", load);          ← هر بار پیام‌ها عوض شد، load
     HK.live.bind({ feed: load, presence: paintOnline });
     HK.live.resync(load);                  ← پس از قطعی/برگشت از خواب

   رفتارهای خودکار:
     • look      → ظاهر/فونت سایت بی‌درنگ روی همهٔ صفحه‌ها اعمال می‌شود
     • settings  → اعلان سراسری و وضعیت سایت تازه می‌شود
     • presence  → نشان «N آنلاین» گوشهٔ صفحه به‌روز می‌شود
     • resync    → بعد از قطعی طولانی، همهٔ بخش‌های ثبت‌شده یک‌بار تازه می‌شوند

   نکته: مرورگر خودش Last-Event-ID می‌فرستد؛ سرور رویدادهای ازدست‌رفته را
   بازپخش می‌کند و صفحه لازم نیست کل داده را از صفر بگیرد.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.HK && W.HK.live && W.HK.live.__v >= 2) return;
  /* پوستهٔ صف (bundle.js) پیش از این فایل ساخته می‌شود؛ ثبت‌های صفحه‌ها
     همان‌جا نگه داشته شده‌اند و این‌جا وصل می‌شوند. */
  var OLD = (W.HK && W.HK.live) ? W.HK.live : null;

  var U = function (p) { return (W.G8 && W.G8.url) ? W.G8.url(p) : String(p == null ? "" : p); };
  var url = U("/api/live");

  var es = null, retry = 0, timer = 0, lastRev = 0, ready = false, everConnected = false;
  var lastEventAt = 0, lastBeatAt = 0, beatTimer = 0, online = 0;
  var handlers = [];          /* {topic, fn} */
  var resyncFns = [];
  var pending = {};           /* debounce per topic */
  var stats = { connected: false, events: 0, topic: "", rev: 0, since: 0, online: 0 };
  var PILL = null;

  /* شناسهٔ کوتاه این تب؛ سرور با آن حضور را می‌شمارد و تب‌های تکراری را
     یکی حساب نمی‌کند. */
  function cid() {
    try {
      var k = "rk:lcid", v = sessionStorage.getItem(k);
      if (!v) {
        v = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        sessionStorage.setItem(k, v);
      }
      return v;
    } catch (e) { return "x" + Math.random().toString(36).slice(2, 8); }
  }
  var CID = cid();

  function pageName() {
    try { return (location.pathname || "/") + (location.hash || "").split("?")[0]; } catch (e) { return "/"; }
  }

  function emit(topic, rev, act, extra) {
    try {
      var detail = { topic: topic, rev: rev, act: act || "change", at: Date.now() };
      if (extra) for (var k in extra) detail[k] = extra[k];
      W.dispatchEvent(new CustomEvent("hk:live", { detail: detail }));
    } catch (e) { }
  }

  /* ── فراخوانی امن و ادغام‌شده ─────────────────────────────────────────────
     چند تغییر پشت‌سرهم (مثلاً ۵ پیام در یک ثانیه) نباید ۵ بار درخواست
     بازخوانی بسازد؛ ۱۶۰ میلی‌ثانیه صبر می‌کنیم و یک‌بار صدا می‌زنیم. */
  function call(fn, detail) {
    try { fn(detail); } catch (e) { }
  }
  function schedule(topic, detail) {
    var list = handlers.filter(function (h) { return h.topic === topic || h.topic === "*"; });
    if (!list.length) return;
    if (pending[topic]) return;
    pending[topic] = setTimeout(function () {
      delete pending[topic];
      for (var i = 0; i < list.length; i++) call(list[i].fn, detail);
    }, 160);
  }

  /* ── ظاهر سایت ────────────────────────────────────────────────────────────
     پنل مدیریت قبلاً بعد از ذخیره، ظاهر را محلی اعمال می‌کرد؛ بقیهٔ
     بازدیدکننده‌ها تا رفرش بعدی تغییر را نمی‌دیدند. حالا با رویداد look
     همان لحظه اعمال می‌شود. */
  function applyLook() {
    fetch(U("/api/site/look"), { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var look = (j && j.look) || {};
        try { localStorage.setItem("rk:look", JSON.stringify(look)); } catch (e) { }
        if (W.SiteLook && W.SiteLook.apply) { try { W.SiteLook.apply(look); } catch (e) { } }
      })
      .catch(function () { });
  }

  function applyStatus() {
    fetch(U("/api/site/status"), { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (s) {
        if (!s) return;
        W.HK = W.HK || {};
        W.HK.siteStatus = s;
        emit("status", 0, "status");
      })
      .catch(function () { });
  }

  /* ── نشان «زنده / آنلاین» ────────────────────────────────────────────────── */
  function pill() {
    if (PILL) return PILL;
    try {
      var el = D.createElement("a");
      el.className = "hk-live-pill";
      el.href = U("/about.html");
      el.setAttribute("data-state", "off");
      el.setAttribute("aria-live", "polite");
      el.title = "وضعیت هم‌زمانی سایت";
      el.innerHTML = '<span class="hk-live-dot"></span><b class="hk-live-txt">اتصال…</b>';
      D.body.appendChild(el);
      PILL = el;
      return el;
    } catch (e) { return null; }
  }

  function paint(state, text) {
    var el = pill();
    if (!el) return;
    el.setAttribute("data-state", state || "on");
    var t = el.querySelector(".hk-live-txt");
    if (t) t.textContent = text || "";
  }

  function paintOnline(n) {
    online = n || 0;
    stats.online = online;
    if (!ready) { paint("off", "اتصال…"); return; }
    paint(online > 0 ? "on" : "wait", "زنده" + (online > 0 ? " · " + faNum(online) + " آنلاین" : ""));
    el_title();
  }
  function el_title() {
    if (!PILL) return;
    PILL.title = online > 1
      ? "هم‌زمانی زنده — " + faNum(online) + " نفر آنلاین"
      : "هم‌زمانی زنده — تغییرها بی‌درنگ روی همهٔ صفحه‌ها اعمال می‌شود";
  }
  function faNum(n) {
    try { return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); } catch (e) { return String(n); }
  }

  /* ── حضور ───────────────────────────────────────────────────────────────── */
  function beat() {
    if (D.hidden) return;
    lastBeatAt = Date.now();
    fetch(U("/api/live/beat"), {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cid: CID, page: pageName() })
    }).then(function (r) { return r.json(); })
      .then(function (j) { if (j && typeof j.online === "number") paintOnline(j.online); })
      .catch(function () { });
  }

  function startBeat() {
    if (beatTimer) clearInterval(beatTimer);
    beat();
    beatTimer = setInterval(beat, 25000);
  }

  /* ── رویدادها ───────────────────────────────────────────────────────────── */
  function onEvent(e) {
    var j;
    try { j = JSON.parse(e.data); } catch (err) { return; }
    if (!j || !j.type) return;

    if (j.type === "hello") {
      var gap = everConnected && lastEventAt ? (Date.now() - lastEventAt) : 0;
      ready = true;
      stats.connected = true; stats.since = Date.now(); retry = 0;
      everConnected = true;
      if (typeof j.rev === "number" && j.rev > lastRev) lastRev = j.rev;
      paint("on", "زنده");
      emit("hello", j.rev || 0, "hello");
      /* پس از قطعی طولانی، صفحه ممکن است کهنه باشد؛ یک‌بار همه را تازه کن. */
      if (gap > 15000) {
        for (var i = 0; i < resyncFns.length; i++) call(resyncFns[i], { topic: "resync", gap: gap });
        emit("resync", j.rev || 0, "resync");
      }
      return;
    }

    if (j.type !== "change") return;
    lastEventAt = Date.now();
    stats.events++;
    stats.topic = j.topic;
    stats.rev = j.rev;
    if (j.rev && j.rev <= lastRev && !j.replay) return;      /* تکراری */
    lastRev = j.rev || lastRev;

    if (j.topic === "look") applyLook();
    else if (j.topic === "settings") applyStatus();
    else if (j.topic === "presence" && typeof j.online === "number") { paintOnline(j.online); }

    emit(j.topic, j.rev, "change", j.scope ? { scope: j.scope } : null);
    schedule(j.topic, j);
  }

  function connect() {
    if (es) return;
    if (!W.EventSource) { paint("wait", "مرورگر قدیمی"); return; }
    try { es = new EventSource(url, { withCredentials: true }); } catch (e) { es = null; return; }
    es.onopen = function () { stats.connected = true; };
    es.onmessage = onEvent;
    es.onerror = function () {
      stats.connected = false;
      paint("off", "قطع شد");
      /* EventSource خودش وصل می‌شود؛ ولی اگر بسته شد، با تأخیر فزاینده
         (حداکثر ۳۰ ثانیه) از نو تلاش می‌کنیم. */
      try { if (es.readyState === 2) { es.close(); es = null; } } catch (e) { }
      if (es) return;
      retry = Math.min(retry + 1, 6);
      var wait = Math.min(30000, 800 * Math.pow(2, retry)) + Math.random() * 400;
      if (timer) clearTimeout(timer);
      timer = setTimeout(connect, wait);
    };
  }

  function disconnect() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (es) { try { es.close(); } catch (e) { } es = null; }
    if (beatTimer) { clearInterval(beatTimer); beatTimer = 0; }
    stats.connected = false;
    ready = false;
  }

  /* دور بودن از صفحه، اتصال را نمی‌بندد (مرورگر خودش مدیریت می‌کند)؛ اما
     وقتی برگشت، اگر اتصال مرده بود فوراً وصل می‌شویم و اگر مدت زیادی گذشته
     بود، همه را تازه می‌کنیم. */
  var hiddenTimer = 0;
  D.addEventListener("visibilitychange", function () {
    if (D.hidden) {
      /* تب پنهان: اتصال را نگه می‌داریم ولی اگر مدت زیادی پنهان ماند،
         آزادش می‌کنیم. مرورگر روی HTTP/1.1 فقط ۶ اتصال هم‌زمان به هر دامنه
         می‌دهد؛ کاربری که چند تب باز دارد نباید بقیهٔ صفحه‌ها را قفل کند.
         با HTTP/2 این محدودیت نیست، ولی رعایتش ضرری ندارد. */
      if (hiddenTimer) clearTimeout(hiddenTimer);
      hiddenTimer = setTimeout(function () {
        if (D.hidden) { disconnect(); paint("wait", "در پس‌زمینه"); }
      }, 120000);
      return;
    }
    if (hiddenTimer) { clearTimeout(hiddenTimer); hiddenTimer = 0; }
    if (!es) { retry = 0; connect(); startBeat(); }
    if (!lastBeatAt || Date.now() - lastBeatAt > 22000) beat();
    if (lastEventAt && Date.now() - lastEventAt > 90000) {
      for (var i = 0; i < resyncFns.length; i++) call(resyncFns[i], { topic: "resync", gap: Date.now() - lastEventAt });
      emit("resync", lastRev, "resync");
    }
  });
  W.addEventListener("online", function () { if (!es) { retry = 0; connect(); } beat(); });
  W.addEventListener("offline", function () { paint("off", "آفلاین"); });
  W.addEventListener("beforeunload", disconnect);

  W.HK = W.HK || {};
  W.HK.live = {
    __v: 2,
    on: function (topic, fn) {
      handlers.push({ topic: topic || "*", fn: fn });
      return W.HK.live;
    },
    bind: function (map) {
      for (var k in map) if (typeof map[k] === "function") handlers.push({ topic: k, fn: map[k] });
      return W.HK.live;
    },
    resync: function (fn) { resyncFns.push(fn); return W.HK.live; },
    refreshLook: applyLook,
    refreshStatus: applyStatus,
    beat: beat,
    presence: function () { return online; },
    stats: function () { return { connected: stats.connected, events: stats.events, topic: stats.topic, rev: stats.rev, online: online }; },
    close: disconnect
  };

  /* وصل‌کردن ثبت‌هایی که پیش از بارگذاری این فایل انجام شده بودند. */
  try {
    if (OLD && OLD.__q && OLD.__q.length) {
      for (var qi = 0; qi < OLD.__q.length; qi++) {
        var it = OLD.__q[qi];
        if (it[2] === 1) resyncFns.push(it[1]);
        else handlers.push({ topic: it[0], fn: it[1] });
      }
    }
  } catch (e) { }

  /* CSS نشان — تزریق از همین‌جا تا لازم نباشد ۴۸ فایل HTML دست بخورد. */
  try {
    var st = D.createElement("style");
    st.textContent =
      ".hk-live-pill{position:fixed;inset-block-end:14px;inset-inline-start:14px;z-index:60;display:inline-flex;align-items:center;gap:6px;" +
      "padding:6px 11px;border-radius:999px;font:600 11.5px/1 var(--rk-font,Vazirmatn,system-ui,sans-serif);" +
      "background:rgba(255,255,255,.86);color:#3b3b4f;border:1px solid rgba(0,0,0,.07);" +
      "box-shadow:0 6px 20px rgba(20,20,60,.10);backdrop-filter:blur(8px);text-decoration:none;transition:opacity .2s}" +
      ".hk-live-pill:hover{opacity:.95}" +
      ".hk-live-dot{width:7px;height:7px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 3px rgba(34,197,94,.16)}" +
      "[data-state=off] .hk-live-dot{background:#ef4444;box-shadow:0 0 0 3px rgba(239,68,68,.16)}" +
      "[data-state=off]{color:#8a1f1f}" +
      "[data-state=wait] .hk-live-dot{background:#f59e0b;box-shadow:0 0 0 3px rgba(245,158,11,.16)}" +
      "@media (prefers-color-scheme:dark){.hk-live-pill{background:rgba(24,24,34,.86);color:#e8e8f2;border-color:rgba(255,255,255,.09)}}" +
      "@media (max-width:520px){.hk-live-pill{padding:5px 9px;font-size:10.5px}}" +
      ".hk-new-item{animation:hkIn .45s ease both}" +
      "@keyframes hkIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}";
    D.head.appendChild(st);
  } catch (e) { }

  /* نشان از همان لحظه ساخته می‌شود تا هیچ صفحه‌ای بی‌نشان نماند، حتی اگر تب
     در پس‌زمینه باز شود و ضربان حضور هنوز نرفته باشد. */
  try { pill(); paint("wait", "اتصال…"); } catch (e) { }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", function () { connect(); startBeat(); });
  else { connect(); startBeat(); }
})();
