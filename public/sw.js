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
const VERSION = "g9-v140";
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
  "assets/hk-server.js",
  "register.html",
  "jozve-hub.html",
  "admins.html",
  "hub.html",
  "insight.html",
  "srs.html",
  "focus.html",
  "console.html",
  "ai-studio.html",
  "about.html",
  "admin.html",
  "ai.html",
  "class-support.html",
  "class.html",
  "community.html",
  "dashboard.html",
  "download.html",
  "exam-bank.html",
  "exam-maker.html",
  "exam.html",
  "faq.html",
  "flashcards.html",
  "g7/ai.html",
  "g7/dashboard.html",
  "g7/exam.html",
  "g7/flashcards.html",
  "g7/index.html",
  "g7/pages/arabic.html",
  "g7/pages/art.html",
  "g7/pages/english.html",
  "g7/pages/farsi.html",
  "g7/pages/math.html",
  "g7/pages/negaresh.html",
  "g7/pages/quran.html",
  "g7/pages/religion.html",
  "g7/pages/science.html",
  "g7/pages/social.html",
  "g7/pages/tech.html",
  "g7/pages/thinking.html",
  "g9/ai.html",
  "g9/dashboard.html",
  "g9/exam.html",
  "g9/flashcards.html",
  "g9/index.html",
  "g9/pages/arabic.html",
  "g9/pages/art.html",
  "g9/pages/defa.html",
  "g9/pages/english.html",
  "g9/pages/farsi.html",
  "g9/pages/math.html",
  "g9/pages/negaresh.html",
  "g9/pages/quran.html",
  "g9/pages/religion.html",
  "g9/pages/science.html",
  "g9/pages/social.html",
  "g9/pages/tech.html",
  "jozve/7/arabic.html",
  "jozve/7/art.html",
  "jozve/7/english.html",
  "jozve/7/farsi.html",
  "jozve/7/math.html",
  "jozve/7/negaresh.html",
  "jozve/7/quran.html",
  "jozve/7/religion.html",
  "jozve/7/science.html",
  "jozve/7/social.html",
  "jozve/7/tech.html",
  "jozve/7/thinking.html",
  "jozve/8/arabic.html",
  "jozve/8/art.html",
  "jozve/8/english.html",
  "jozve/8/farsi.html",
  "jozve/8/math.html",
  "jozve/8/negaresh.html",
  "jozve/8/quran.html",
  "jozve/8/religion.html",
  "jozve/8/science.html",
  "jozve/8/social.html",
  "jozve/8/tech.html",
  "jozve/8/thinking.html",
  "jozve/9/arabic.html",
  "jozve/9/art.html",
  "jozve/9/defa.html",
  "jozve/9/english.html",
  "jozve/9/farsi.html",
  "jozve/9/math.html",
  "jozve/9/negaresh.html",
  "jozve/9/quran.html",
  "jozve/9/religion.html",
  "jozve/9/science.html",
  "jozve/9/social.html",
  "jozve/9/tech.html",
  "jozve-share.html",
  "jozve.html",
  "lab-ai.html",
  "lab-audio.html",
  "lab-insight.html",
  "lab-math.html",
  "lab-plan.html",
  "lab-stats.html",
  "library.html",
  "messenger.html",
  "my-grades.html",
  "options.html",
  "owner.html",
  "pages/arabic.html",
  "pages/art.html",
  "pages/english.html",
  "pages/farsi.html",
  "pages/math.html",
  "pages/negaresh.html",
  "pages/quran.html",
  "pages/religion.html",
  "pages/science.html",
  "pages/social.html",
  "pages/tech.html",
  "pages/thinking.html",
  "panel-admin.html",
  "panel-exams.html",
  "panel-manager.html",
  "panel-mobasser.html",
  "panel-teacher.html",
  "panel.html",
  "pdf-tools.html",
  "privacy.html",
  "profile.html",
  "report-abuse.html",
  "report.html",
  "school-exams.html",
  "server-status.html",
  "settings.html",
  "study-tools.html",
  "terms.html",
  "toolbox.html",
  "tools.html",
  "top-students.html",
  "tweaker.html"
];

/* فهرست کاملِ مطالعهٔ آفلاین. دیگر در «نصب» پیش‌بارگذاری نمی‌شود، چون ۳٫۷ مگابایت
   دانلود بی‌درنگ بود و سایت را کند می‌کرد. حالا فقط با درخواست خودِ کاربر
   (پیام precache-all از صفحهٔ آفلاین) یا در زمان بیکاری و شبکهٔ مناسب پر می‌شود. */
const FULL_ASSETS = [
  "404.html",
  "about.html",
  "admin.html",
  "admins.html",
  "ai-studio.html",
  "ai.html",
  "assets/admin-coowners.js",
  "assets/admin-exams.js",
  "assets/admin-extra.js",
  "assets/admin-modules.js",
  "assets/admin.css",
  "assets/admin.js",
  "assets/ai-context.js",
  "assets/ai-kb.json",
  "assets/ai-kb.json.js",
  "assets/ai-pro.css",
  "assets/ai-pro.js",
  "assets/ai-studio.css",
  "assets/ai-studio.js",
  "assets/ai.css",
  "assets/ai.js",
  "assets/ai2.css",
  "assets/ai2.js",
  "assets/annotate.css",
  "assets/annotate.js",
  "assets/app.js",
  "assets/bank-g7.json",
  "assets/bank-g7.json.js",
  "assets/bank-g8.json",
  "assets/bank-g8.json.js",
  "assets/bank-g9.json",
  "assets/bank-g9.json.js",
  "assets/bank.css",
  "assets/bank.js",
  "assets/board.css",
  "assets/board.js",
  "assets/bundle.css",
  "assets/bundle.js",
  "assets/bundle.min.js",
  "assets/class-room-pro.css",
  "assets/class-room-v8.css",
  "assets/class-room-v9.css",
  "assets/cls-focus.js",
  "assets/config.js",
  "assets/cute.css",
  "assets/dock.css",
  "assets/dock.js",
  "assets/enhance.css",
  "assets/enhance.js",
  "assets/exam-maker.css",
  "assets/exam-maker.js",
  "assets/fc-core.js",
  "assets/fonts.css",
  "assets/gate.js",
  "assets/grade.js",
  "assets/grades-official.js",
  "assets/grades.json",
  "assets/grades.json.js",
  "assets/hk-agent.js",
  "assets/hk-auth.js",
  "assets/hk-class-live.js",
  "assets/hk-class.js",
  "assets/hk-editor.css",
  "assets/hk-editor.js",
  "assets/hk-jozve.js",
  "assets/hk-live.js",
  "assets/hk-panel.js",
  "assets/hk-school.css",
  "assets/hk-server.js",
  "assets/hk-student-panel.js",
  "assets/hk-study.css",
  "assets/hk-study.js",
  "assets/hk.css",
  "assets/hk3d.css",
  "assets/hk3d.js",
  "assets/i18n.js",
  "assets/install-app.js",
  "assets/jozve-chapters.json",
  "assets/jozve-index.json",
  "assets/jozve-index.json.js",
  "assets/jozve-share.css",
  "assets/jozve-share.js",
  "assets/kb-g7.json",
  "assets/kb-g7.json.js",
  "assets/kb-g9.json",
  "assets/kb-g9.json.js",
  "assets/kb-search.json",
  "assets/kb.json",
  "assets/kb.json.js",
  "assets/lab-ai.js",
  "assets/lab-audio.js",
  "assets/lab-insight.js",
  "assets/lab-math.js",
  "assets/lab-plan.js",
  "assets/lab-stats.js",
  "assets/legal.css",
  "assets/legal.js",
  "assets/lessons-g7.json",
  "assets/lessons-g7.json.js",
  "assets/lessons-g8.json",
  "assets/lessons-g8.json.js",
  "assets/lessons-g9.json",
  "assets/lessons-g9.json.js",
  "assets/library.js",
  "assets/mcq.js",
  "assets/messenger.js",
  "assets/mobile.css",
  "assets/mobile.js",
  "assets/modern-ux.css",
  "assets/my-grades.js",
  "assets/notes-g7.json",
  "assets/notes-g7.json.js",
  "assets/notes-g8.json",
  "assets/notes-g8.json.js",
  "assets/notes-g9.json",
  "assets/notes-g9.json.js",
  "assets/options-plus.css",
  "assets/options-plus.js",
  "assets/options.js",
  "assets/os.css",
  "assets/os.js",
  "assets/owner-admins.js",
  "assets/owner-class.js",
  "assets/owner-coowners.js",
  "assets/owner-gate.js",
  "assets/owner-panels.js",
  "assets/owner.css",
  "assets/owner.js",
  "assets/panel-admin.js",
  "assets/panel-plus.js",
  "assets/picker.css",
  "assets/picker.js",
  "assets/plus.js",
  "assets/polish.css",
  "assets/polish.js",
  "assets/prefs.css",
  "assets/prefs.js",
  "assets/print.css",
  "assets/profile-extra.css",
  "assets/profile-extra.js",
  "assets/quiz-g7.json",
  "assets/quiz-g8.json",
  "assets/quiz-g9.json",
  "assets/r10.css",
  "assets/r10.js",
  "assets/r11-voice.js",
  "assets/r12-support.js",
  "assets/r13.css",
  "assets/r13.js",
  "assets/r14.css",
  "assets/r14.js",
  "assets/r15.css",
  "assets/r15.js",
  "assets/r16-home.js",
  "assets/r16-study.js",
  "assets/r16.css",
  "assets/r6-owner.js",
  "assets/r6-pages.js",
  "assets/r6.css",
  "assets/r6.js",
  "assets/r7-pdf.js",
  "assets/r7.css",
  "assets/r7.js",
  "assets/r8.css",
  "assets/r8.js",
  "assets/r9-hub.js",
  "assets/r9-owner.js",
  "assets/r9-tools.js",
  "assets/r9.css",
  "assets/r9.js",
  "assets/reader.css",
  "assets/reader.js",
  "assets/rt-attend.js",
  "assets/rt-calendar.js",
  "assets/rt-chem.js",
  "assets/rt-clock.js",
  "assets/rt-core.js",
  "assets/rt-essay.js",
  "assets/rt-flash.js",
  "assets/rt-formulas.js",
  "assets/rt-geo.js",
  "assets/rt-glossary.js",
  "assets/rt-gpa.js",
  "assets/rt-grades.js",
  "assets/rt-graph.js",
  "assets/rt-habit.js",
  "assets/rt-notes.js",
  "assets/rt-num.js",
  "assets/rt-palette.js",
  "assets/rt-pick.js",
  "assets/rt-plan.js",
  "assets/rt-solver.js",
  "assets/rt-spell.js",
  "assets/rt-timedquiz.js",
  "assets/rt-timer.js",
  "assets/rt-todo.js",
  "assets/rt-units.js",
  "assets/rt-vocab.js",
  "assets/search-index.json",
  "assets/search-index.json.js",
  "assets/settings-hub.css",
  "assets/settings-hub.js",
  "assets/shell.css",
  "assets/site-flags.json",
  "assets/site-look.js",
  "assets/study-data-g7.json",
  "assets/study-data-g7.json.js",
  "assets/study-data-g9.json",
  "assets/study-data-g9.json.js",
  "assets/study-data.json",
  "assets/study-data.json.js",
  "assets/study.js",
  "assets/style.css",
  "assets/theme-dark.css",
  "assets/tweaker.js",
  "assets/ui-en.json",
  "assets/ui.css",
  "assets/ultra.css",
  "assets/ultra.js",
  "assets/upload.js",
  "assets/ux-guard.js",
  "assets/ux-plus.js",
  "assets/v7.css",
  "assets/v8.css",
  "assets/v9.css",
  "assets/vendor/fontkit.umd.min.js",
  "assets/vendor/pdf-lib.min.js",
  "assets/vendor/persian-shaper.js",
  "board.html",
  "class-support.html",
  "class.html",
  "community.html",
  "console.html",
  "dashboard.html",
  "download.html",
  "exam-bank.html",
  "exam-maker.html",
  "exam.html",
  "faq.html",
  "flashcards.html",
  "focus.html",
  "g7/ai.html",
  "g7/dashboard.html",
  "g7/exam.html",
  "g7/flashcards.html",
  "g7/index.html",
  "g7/pages/arabic.html",
  "g7/pages/art.html",
  "g7/pages/english.html",
  "g7/pages/farsi.html",
  "g7/pages/math.html",
  "g7/pages/negaresh.html",
  "g7/pages/quran.html",
  "g7/pages/religion.html",
  "g7/pages/science.html",
  "g7/pages/social.html",
  "g7/pages/tech.html",
  "g7/pages/thinking.html",
  "g9/ai.html",
  "g9/dashboard.html",
  "g9/exam.html",
  "g9/flashcards.html",
  "g9/index.html",
  "g9/pages/arabic.html",
  "g9/pages/art.html",
  "g9/pages/defa.html",
  "g9/pages/english.html",
  "g9/pages/farsi.html",
  "g9/pages/math.html",
  "g9/pages/negaresh.html",
  "g9/pages/quran.html",
  "g9/pages/religion.html",
  "g9/pages/science.html",
  "g9/pages/social.html",
  "g9/pages/tech.html",
  "guide.html",
  "hub.html",
  "index.html",
  "insight.html",
  "jozve/7/arabic.html",
  "jozve/7/art.html",
  "jozve/7/english.html",
  "jozve/7/farsi.html",
  "jozve/7/math.html",
  "jozve/7/negaresh.html",
  "jozve/7/quran.html",
  "jozve/7/religion.html",
  "jozve/7/science.html",
  "jozve/7/social.html",
  "jozve/7/tech.html",
  "jozve/7/thinking.html",
  "jozve/8/arabic.html",
  "jozve/8/art.html",
  "jozve/8/english.html",
  "jozve/8/farsi.html",
  "jozve/8/math.html",
  "jozve/8/negaresh.html",
  "jozve/8/quran.html",
  "jozve/8/religion.html",
  "jozve/8/science.html",
  "jozve/8/social.html",
  "jozve/8/tech.html",
  "jozve/8/thinking.html",
  "jozve/9/arabic.html",
  "jozve/9/art.html",
  "jozve/9/defa.html",
  "jozve/9/english.html",
  "jozve/9/farsi.html",
  "jozve/9/math.html",
  "jozve/9/negaresh.html",
  "jozve/9/quran.html",
  "jozve/9/religion.html",
  "jozve/9/science.html",
  "jozve/9/social.html",
  "jozve/9/tech.html",
  "jozve-hub.html",
  "jozve-share.html",
  "jozve.html",
  "lab-ai.html",
  "lab-audio.html",
  "lab-insight.html",
  "lab-math.html",
  "lab-plan.html",
  "lab-stats.html",
  "library.html",
  "manifest.webmanifest",
  "messenger.html",
  "my-grades.html",
  "offline.html",
  "options.html",
  "owner.html",
  "pages/arabic.html",
  "pages/art.html",
  "pages/english.html",
  "pages/farsi.html",
  "pages/math.html",
  "pages/negaresh.html",
  "pages/quran.html",
  "pages/religion.html",
  "pages/science.html",
  "pages/social.html",
  "pages/tech.html",
  "pages/thinking.html",
  "panel-admin.html",
  "panel-exams.html",
  "panel-manager.html",
  "panel-mobasser.html",
  "panel-teacher.html",
  "panel.html",
  "pdf-tools.html",
  "privacy.html",
  "profile.html",
  "register.html",
  "report-abuse.html",
  "report.html",
  "school-exams.html",
  "server-status.html",
  "settings.html",
  "srs.html",
  "study-tools.html",
  "sw.js",
  "terms.html",
  "toolbox.html",
  "toolkit.html",
  "tools.html",
  "top-students.html",
  "tweaker.html"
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
        if (res && res.status === 200 && res.type === "basic" && !res.redirected) await cache.put(url, res.clone());
      } catch (err) { continue; }
      if (++n % 8 === 0) await new Promise((r) => setTimeout(r, 150));
    }
    await cache.put(new URL(VERSION + "-offline-ready", self.registration.scope).href, new Response("1"));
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
      /* پیش‌بارگذاری خودکار بستهٔ آفلاین: کاربر لازم نیست دکمه‌ای بزند */
      try { await precacheFull(); } catch (e0) { }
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

/* از حافظهٔ نهان: اول همان نشانی (بدون توجه به ?v=…)، بعد «/» → index.html،
   بعد نشانی‌های بی‌پسوند مثل /jozve → jozve.html، و در آخر صفحهٔ آفلاین.
   پیش‌تر باز کردن ریشهٔ سایت بدون اینترنت صفحهٔ «پیدا نشد» می‌داد چون «/»
   هیچ‌وقت در حافظه نبود. */
function fromCache(req) {
  const scope = self.registration.scope;
  return caches.match(req, { ignoreSearch: true }).then((r) => {
    if (r) return r;
    let path = "/";
    try { path = new URL(req.url).pathname || "/"; } catch (e) { }
    const tries = [];
    if (path === "/" || path === "") tries.push("index.html");
    else {
      const clean = path.replace(/^\/+/, "");
      if (clean.slice(-1) === "/") tries.push(clean + "index.html");
      else if (clean.indexOf(".") === -1) tries.push(clean + ".html");
    }
    let chain = Promise.resolve(null);
    tries.forEach((t) => { chain = chain.then((x) => x || caches.match(new URL(t, scope).href)); });
    return chain.then((x) => x || caches.match(new URL("offline.html", scope).href));
  });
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
  if (d.type === "precache-all") {
    e.waitUntil(precacheFull().then(() => {
      if (e.source) e.source.postMessage({ type: "PRECACHE_DONE", count: FULL_ASSETS.length });
    }).catch(() => { }));
  }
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






















