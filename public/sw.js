/* ==========================================================================
   پایهٔ هشتم — Service Worker  |  sw.js
   مطالعهٔ آفلاین کامل: پیش‌بارگذاری همهٔ صفحه‌ها، تصاویر و دادهٔ مطالعه
   ========================================================================== */
/* ⚠ هر بار که دارایی‌های اصلی یا قالب صفحه‌ها عوض می‌شود این نسخه را بالا ببرید.
   نسخهٔ تازه در «activate» همهٔ حافظه‌های نهان قدیمی را پاک می‌کند؛ وگرنه کاربران
   بازگشتی، صفحه‌ها و bundle.js کهنه را می‌بینند (همان اشکالی که یک‌بار پیش آمد).
   --------------------------------------------------------------------------
   v68: چرا نسخه عوض شد؟ «پنل مشاور» از کد برداشته شده بود، ولی کاربرهای
   گوشی هنوز آن را می‌دیدند: نسخهٔ کهنهٔ bundle.js در همین حافظه‌های نهان
   مانده بود و روی اینترنت کند، به‌جای شبکه از نهان سرو می‌شد. با بالا بردن
   نسخه، همهٔ حافظه‌های نهان قدیمی در «activate» پاک می‌شوند و دارایی‌های
   تازه (با ?v=21) از صفر گرفته می‌شوند. */
const VERSION = "g9-v123";
const CORE = VERSION + "-core";
const PAGES = VERSION + "-pages";
const RUNTIME = VERSION + "-runtime";
const WARM_MARK = VERSION + "-warm-done";

const CORE_ASSETS = [
  "index.html",
  "offline.html",
  "404.html",
  "manifest.webmanifest",
  "assets/bundle.css",
  "assets/bundle.js",
  "board.html",
  "assets/board.css",
  "assets/board.js",
  "assets/profile-extra.js",
  "assets/profile-extra.css",
  "assets/dock.css",
  "assets/shell.css",
  "assets/print.css",
  "assets/r15.css",
  "assets/r15.js",
  "assets/ai-studio.css",
  "assets/ai-studio.js",
  "assets/i18n.js",
  "assets/os.css",
  "assets/os.js",
  "assets/v7.css",
  "assets/bundle.min.js",
  "guide.html",
  "toolkit.html",
  "assets/gate.js",
  "register.html",
  "jozve-hub.html",
  "admins.html",
  "hub.html",
  "insight.html",
  "srs.html",
  "focus.html",
  "console.html",
  "ai-studio.html"
];

/* فهرست کاملِ مطالعهٔ آفلاین. دیگر در «نصب» پیش‌بارگذاری نمی‌شود، چون ۳٫۷ مگابایت
   دانلود بی‌درنگ بود و سایت را کند می‌کرد. حالا فقط با درخواست خودِ کاربر
   (پیام precache-all از صفحهٔ آفلاین) یا در زمان بیکاری و شبکهٔ مناسب پر می‌شود. */
const FULL_ASSETS = [
  "messenger.html",
  "assets/messenger.js",
  "owner.html",
  "library.html",
  "assets/owner.css",
  "assets/owner.js",
  "assets/library.js",
  "assets/panel-plus.js",
  "exam-bank.html",
  "assets/bank.css",
  "assets/bank.js",
  "assets/bank-g7.json",
  "assets/notes-g7.json",
  "assets/notes-g8.json",
  "assets/notes-g9.json",
  "assets/lessons-g7.json",
  "assets/lessons-g8.json",
  "assets/lessons-g9.json",
  "assets/bank-g8.json",
  "assets/bank-g9.json",
  "assets/shell.css",
  "assets/dock.css",
  "assets/dock.js",
  "exam-maker.html",
  "assets/exam-maker.css",
  "assets/exam-maker.js",
  "assets/picker.css",
  "assets/picker.js",
  "assets/reader.css",
  "assets/reader.js",
  "assets/jozve-chapters.json",
  "terms.html",
  "faq.html",
  "toolbox.html",
  "report-abuse.html",
  "404.html",
  "feed.xml",
  "assets/r14.css",
  "assets/r14.js",
  "assets/legal.css",
  "assets/legal.js",
  "jozve-share.html",
  "assets/r13.css",
  "assets/r13.js",
  "assets/jozve-share.css",
  "assets/jozve-share.js",
  "index.html",
  "ai.html",
  "about.html",
  "offline.html",
  "dashboard.html",
  "exam.html",
  "flashcards.html",
  "panel.html",
  "class.html",
  "profile.html",
  "jozve.html",
  "report.html",
  "privacy.html",
  "manifest.webmanifest",
  "robots.txt",
  "sitemap.xml",
  "assets/fonts.css",
  "assets/style.css",
  "assets/polish.css",
  "assets/cute.css",
  "assets/polish.js",
  "assets/enhance.css",
  "assets/annotate.css",
  "assets/print.css",
  "assets/ultra.css",
  "assets/ai.css",
  "assets/ai2.css",
  "assets/hk.css",
  "assets/hk3d.css",
  "assets/hk-school.css",
  "assets/hk-editor.css",
  "assets/admin.css",
  "assets/hk-server.js",
  "assets/app.js",
  "assets/enhance.js",
  "assets/annotate.js",
  "assets/study.js",
  "assets/grade.js",
  "assets/ultra.js",
  "assets/ai.js",
  "assets/ai2.js",
  "assets/hk-agent.js",
  "assets/hk-panel.js",
  "assets/hk-jozve.js",
  "assets/hk3d.js",
  "assets/hk-auth.js",
  "assets/hk-class.js",
  "assets/cls-focus.js",
  "assets/v9.css",
  "assets/class-room-v9.css",
  "assets/owner-class.js",
  "assets/grades-official.js",
  "assets/my-grades.js",
  "assets/hk-class-live.js",
  "assets/hk-student-panel.js",
  "assets/hk-editor.js",
  "assets/admin-extra.js",
  "assets/admin.js",
  "assets/jozve-index.json",
  "assets/grades.json",
  "assets/r6.css",
  "assets/r6.js",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/maskable-512.png",
    "assets/r7.css",
  "assets/r8.css",
  "assets/r7.js",
  "assets/r8.js",
  "assets/r7-pdf.js",
  "study-tools.html",
  "pdf-tools.html",
  "assets/r9.css",
  "assets/r9.js",
  "assets/r9-tools.js",
  "assets/r9-hub.js",
  "assets/r9-owner.js",
    "community.html",
  "assets/r10.css",
  "assets/r10.js",
  "assets/r12-support.js",
  "assets/r11-voice.js",
  "assets/icons/favicon.png"
];

/* ---------------------------------------------------------------------------
   bugfix (speed): separating heavy assets from the install precache
   Previously the install step eagerly downloaded 9.5 MB (including the 5 MB
   mcq.js) on every first visit - painful on a slow connection and heavy on
   mobile data. Now install only fetches the critical set (~1.5 MB); the list
   below is warmed lazily in the background once the browser is idle and the
   connection is healthy. Result: light first visit, and full offline support
   still arrives a few moments later.
--------------------------------------------------------------------------- */
const HEAVY_ASSETS = [
  "assets/study-data.json",
  "assets/study-data-g7.json",
  "assets/study-data-g9.json",
  "assets/kb.json",
  "assets/kb-g7.json",
  "assets/kb-g9.json",
  "assets/search-index.json"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CORE).then((c) => Promise.allSettled(CORE_ASSETS.map((u) => c.add(new Request(new URL(u, self.registration.scope).href, { cache: "reload" })))) )
      .then(() => self.skipWaiting())
  );
});

/* گرم‌کردن آرام: دارایی‌های سنگین را فقط یک‌بار در هر نسخه و بی‌عجله می‌گیرد */
function connOk() {
  try {
    const c = self.navigator && (self.navigator.connection || self.navigator.mozConnection || self.navigator.webkitConnection);
    if (!c) return true;
    if (c.saveData) return false;
    const t = c.effectiveType || "";
    return !(t === "slow-2g" || t === "2g" || t === "3g");
  } catch (e) { return true; }
}
function scheduleWarm() {
  if (!connOk()) return;
  /* پرانتزِ اضافه تا این خط با جایگزینیِ فراخوانیِ اصلی قاطی نشود */
  const run = function () { return (0, warmHeavy)(); };
  if (self.requestIdleCallback) self.requestIdleCallback(run, { timeout: 25000 });
  else setTimeout(run, 10000);
}
/* پیش‌بارگذاری کامل با درخواست کاربر، در دسته‌های کوچک تا خط اشباع نشود */
async function precacheFull() {
  try {
    const cache = await caches.open(CORE);
    let n = 0;
    for (const u of FULL_ASSETS) {
      const url = new URL(u, self.registration.scope).href;
      if (await cache.match(url)) continue;
      try {
        const res = await fetch(new Request(url, { cache: "reload" }));
        if (res && res.status === 200 && res.type === "basic") await cache.put(url, res.clone());
      } catch (err) { return; }
      if (++n % 6 === 0) await new Promise((r) => setTimeout(r, 900));
    }
  } catch (err) { /* بی‌صدا */ }
}
self.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type === "precache-all") precacheFull();
});
async function warmHeavy() {
  try {
    const cache = await caches.open(CORE);
    if (await cache.match(new URL(WARM_MARK, self.registration.scope).href)) return;
    for (const u of HEAVY_ASSETS) {
      const url = new URL(u, self.registration.scope).href;
      if (await cache.match(url)) continue;
      try {
        const res = await fetch(new Request(url, { cache: "reload" }));
        if (res && res.status === 200 && res.type === "basic" && !res.redirected) await cache.put(url, res.clone());
      } catch (err) { return; }        /* اینترنت قطع یا کند شد: بعداً */
    }
    await cache.put(new URL(WARM_MARK, self.registration.scope).href,
      new Response("1", { headers: { "Content-Type": "text/plain" } }));
  } catch (err) { /* بی‌صدا */ }
}

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
    await self.clients.claim();
    /* به همهٔ تب‌های باز خبر می‌دهیم که دارایی‌های سایت عوض شده‌اند.
       بدون این پیام، کاربری که صفحه‌اش باز است هنوز نسخهٔ کهنهٔ
       bundle.js (و پنل‌های برداشته‌شده‌ای که داخلش مانده) را اجرا می‌کند. */
    try {
      const cs = await self.clients.matchAll({ type: "window" });
      cs.forEach((c) => { try { c.postMessage({ type: "SW_ACTIVATED", version: VERSION }); } catch (err) { } });
    } catch (err) { }
  })());
});

/* اگر سرور گفت «این فایل دیگر وجود ندارد» (۴۰۴)، نسخهٔ کهنهٔ همان درخواست را
   از تمام حافظه‌های نهان پاک می‌کنیم تا هرگز دوباره به کاربر سرو نشود.
   (مثل bundle.js قدیمی که پنل مشاورِ برداشته‌شده را می‌ساخت.) */
async function purgeGone(req, res) {
  if (!res || res.status !== 404) return;
  try {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.open(k).then((c) => c.delete(req)).catch(function () { })));
  } catch (err) { }
}

function isHTML(req) {
  return req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html");
}

/* ---------------------------------------------------------------------------
   ▼ رفع باگ ERR_FAILED
   پیش‌تر هنگام ناوبری، پاسخ شبکه بدون هیچ بررسی‌ای در حافظهٔ نهان نوشته
   می‌شد:  caches.open(PAGES).then((c) => c.put(req, copy));
   اگر پاسخْ ریدایرکت‌شده بود (مثل «/exam.html» که میزبان با ۳۰۷ به
   «/exam» می‌فرستاد) نوشتن در حافظهٔ نهان رد می‌شد، آن رد شدن مدیریت
   نمی‌شد و کل ناوبری با ERR_FAILED می‌ترکید.
   حالا: هر نوشتنْ محافظت‌شده است، پاسخ ریدایرکت‌شده هرگز ذخیره نمی‌شود،
   و زنجیرهٔ ناوبری در هیچ حالتی رد نمی‌شود.
--------------------------------------------------------------------------- */

/* اگر شبکه کند بود، بی‌پایان منتظر نمان؛ از حافظهٔ نهان بده (سرعت بیشتر). */
function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => { clearTimeout(t); resolve(v); },
      (err) => { clearTimeout(t); reject(err); }
    );
  });
}

/* ذخیره در حافظهٔ نهان فقط وقتی امن است. */
function saveIfOk(event, cacheName, req, res) {
  try {
    if (!res || res.status !== 200 || res.type !== "basic" || res.redirected) return;
    const copy = res.clone();
    event.waitUntil(
      caches.open(cacheName).then((c) => c.put(req, copy)).catch(function () { })
    );
  } catch (err) { /* هرگز نباید صفحه را خراب کند */ }
}

/* ── واکشی صفحه با یک تلاش دوبارهٔ ساده ────────────────────────────────────
   چرا؟ مشاهده شد صفحهٔ تازه (hub.html) در نخستین بازدید چند بار «صفحهٔ آفلاین»
   نشان می‌داد، در حالی که سرور سالم بود: درخواست ناوبری هنگام نصب/فعال‌شدن
   Service Worker رد می‌شد و زنجیره مستقیم به offline.html می‌رسید. حالا پیش از
   هر گونه عقب‌نشینی، یک‌بار دیگر بدون حالت کش و بدون مهلت تلاش می‌شود. */
function retryFetch(req) {
  try {
    return fetch(new Request(req.url, {
      method: "GET",
      headers: req.headers,
      mode: "same-origin",
      credentials: "same-origin",
      cache: "reload",
      redirect: "follow"
    }));
  } catch (e) { return Promise.reject(e); }
}

function fromCache(req) {
  return caches.match(req).then(
    (r) => r || caches.match(new URL("offline.html", self.registration.scope).href)
  );
}

/* ناوبری: شبکه → تلاش دوباره → حافظهٔ نهان → صفحهٔ آفلاین */
function navigate(event, req) {
  return withTimeout(
    (function () {
      try { return fetch(req, { cache: "no-cache" }); } catch (err) { return fetch(req); }
    })(),
    15000
  )
    .then((res) => { purgeGone(req, res); saveIfOk(event, PAGES, req, res); return res; })
    .catch(() => retryFetch(req))
    .then((res) => {
      if (!res) return fromCache(req);
      purgeGone(req, res);
      saveIfOk(event, PAGES, req, res);
      return res;
    })
    .catch(() => fromCache(req))
    .catch(() => offlineFallback());
}

/* آخرین سنگر: اگر نه شبکه بود و نه حافظهٔ نهان، یک صفحهٔ ساده و سالم. */
function offlineFallback() {
  return new Response(
    '<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8">' +
    "<title>اتصال برقرار نشد</title>" +
    '<body style="font-family:system-ui;background:#eef3fb;display:grid;place-items:center;height:100vh;margin:0">' +
    '<div style="text-align:center"><h1>اتصال برقرار نشد</h1>' +
    "<p>اینترنت را بررسی کن و دوباره تلاش کن.</p>" +
    '<p><button onclick="location.reload()">تلاش دوباره</button></p></div></body></html>',
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  try {
    if (req.method !== "GET") return;
    const u = new URL(req.url);
    if (u.origin !== self.location.origin) return; // فونت و منابع بیرونی: بدون دخالت

    // پاسخ‌های API هرگز نباید از حافظهٔ نهان بیایند:
    // پیش‌تر وضعیت ورود، اعلان سراسری و پیام‌های به‌صورت کهنه دیده می‌شدند.
    if (u.pathname.indexOf("/api/") === 0 || u.pathname === "/__status" || u.pathname === "/healthz") return;

    if (isHTML(req)) {
      /* ناوبری: اول شبکه، بعد حافظهٔ نهان، آخر صفحهٔ آفلاین.
         این زنجیره هرگز رد نمی‌شود تا هیچ‌وقت ERR_FAILED نبینیم. */
      /* مهلت ۱۵ ثانیه: با مهلت کوتاه‌تر، اینترنت کند پاسخ کهنه می‌داد؛ با
         مهلت ۳۰ ثانیه هم کاربر چند ثانیه صفحهٔ سفید می‌دید. پس از مهلت،
         یک تلاش دوباره انجام می‌شود (navigate در بالا). */
      e.respondWith(navigate(e, req));
      return;
    }

    /* CSS و JS: همیشه اول شبکه.
       ▼ رفع باگ: پیش‌تر این درخواست‌ها مهلت ۱۲ ثانیه‌ای داشتند و اگر شبکهٔ
       کندِ گوشی دیرتر جواب می‌داد، «نسخهٔ کهنهٔ» اسکریپت از حافظهٔ نهان سرو
       می‌شد و دیگر هم تازه نمی‌شد. کاربرِ گوشی با اینترنت کند، هفته‌ها همان
       bundle.js قدیمی را می‌گرفت (و پنل مشاورِ برداشته‌شده داخلش را می‌دید).
       حالا مهلت مصنوعی حذف شده: تا وقتی شبکه جواب می‌دهد، همان پاسخ تازه
       می‌آید؛ حافظهٔ نهان فقط وقتی به کار می‌آید که شبکه واقعاً قطع باشد
       (حالت آفلاین حفظ می‌شود). */
    if (/\.(css|js|webmanifest)$/.test(u.pathname)) {
      e.respondWith((async () => {
        try {
          const res = await fetch(req);
          await purgeGone(req, res);
          saveIfOk(e, RUNTIME, req, res);
          return res;
        } catch (err) {
          try {
            const hit = (await caches.match(req)) || (await caches.match(u.pathname));
            if (hit) return hit;
          } catch (err2) { }
          return Response.error();
        }
      })());
      return;
    }

    // دارایی‌های ایستا: ابتدا حافظه، سپس شبکه (با به‌روزرسانی در پس‌زمینه)
    e.respondWith(
      caches.match(req).then((hit) => {
        if (hit) {
          e.waitUntil(
            fetch(req)
              .then((res) => { saveIfOk(e, RUNTIME, req, res); return res; })
              .catch(() => { })
          );
          return hit;
        }
        return fetch(req)
          .then((res) => { saveIfOk(e, RUNTIME, req, res); return res; })
          .catch(() => Response.error());
      })
    );
  } catch (err) {
    /* اگر همین‌جا خطایی رخ داد، هیچ respondWith نکن تا مرورگر
       خودش درخواست را طبیعی انجام دهد (سالم‌ترین حالت). */
  }
});

self.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type === "PRECACHE_ALL" && Array.isArray(d.urls)) {
    e.waitUntil(
      caches.open(PAGES)
        .then((c) => Promise.allSettled(d.urls.map((u) => c.add(new Request(u, { cache: "reload" })))))
        .then(() => {
          if (e.source) e.source.postMessage({ type: "PRECACHE_DONE", count: d.urls.length });
        })
    );
  }
  if (d.type === "SKIP_WAITING") self.skipWaiting();
    if (d.type === "WARM") e.waitUntil(warmHeavy());
});






















