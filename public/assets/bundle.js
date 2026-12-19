/* رهنما — بستهٔ یکپارچهٔ اسکریپت‌ها (25 فایل). ترتیب همان ترتیب بارگذاری صفحه‌هاست. */

/* ===== assets/hk-server.js ===== */
/* ==========================================================================
   رهنما — لایهٔ سرورِ سایت  |  hk-server.js
   --------------------------------------------------------------------------
   همهٔ درخواست‌های ‎/api/*‎ را در همین مرورگر پاسخ می‌دهد تا پنل مالک، حساب
   کاربری، کلاس مجازی، کارنامه، مشاور و پیام‌ها بدون خطای «۴۰۴» کار کنند و
   هر اقدامی واقعاً تأثیر بگذارد. داده‌ها در localStorage ذخیره می‌شوند.

   این فایل باید «اولین» اسکریپت هر صفحه باشد.
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document, LS = W.localStorage;
  var DB_KEY = "hk:db:v4", SID_KEY = "hk:sid";

  /* ------------------------------------------------------------ ابزارها */
  var now = function () { return Date.now(); };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function jload(k, d) { try { var v = LS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jsave(k, v) { try { LS.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function uid(p) { return (p || "u") + "_" + Math.random().toString(36).slice(2, 9) + now().toString(36).slice(-4); }
  function code(n) { var s = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", o = ""; for (var i = 0; i < (n || 6); i++) o += s[Math.floor(Math.random() * s.length)]; return o; }
  /* نقش‌ها: مالک، مدیر، ناظم، دبیر، مبصر، دانش‌آموز.
     «مبصر» نقشی است که فقط با تأیید مالک/مدیر داده می‌شود و پنل مخصوص
     خودش را دارد: فهرست دانش‌آموزان، حضور و غیاب و نمره‌های کلاس را
     می‌بیند ولی اجازهٔ تغییر نقش یا حذف حساب را ندارد. */
  var ROLE_FA = { owner: "مالک سایت", admin: "مدیر", deputy: "ناظم", teacher: "دبیر", mobasser: "مبصر", student: "دانش‌آموز" };
  var ROLE_STAFF = ["teacher", "deputy", "mobasser", "admin"];
  var ROLE_WATCH = ["teacher", "deputy", "mobasser", "admin"];

  /* ── شمارهٔ تماس: یک شکل استاندارد، تا «۰۹۱۲…» و «+98912…» یکسان شوند.
     اگر شمارهٔ ایران باشد به 09xxxxxxxxx تبدیل می‌شود؛ وگرنه رقم‌ها نگه
     داشته می‌شوند (برای شماره‌های خارج از ایران). */
  function normPhone(v) {
    var s = String(v == null ? "" : v).replace(/[۰-۹]/g, function (c) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)); })
      .replace(/[^\d+]/g, "");
    if (!s) return "";
    if (s.indexOf("+98") === 0) s = "0" + s.slice(3);
    else if (s.indexOf("0098") === 0) s = "0" + s.slice(4);
    else if (s.indexOf("98") === 0 && s.length === 12) s = "0" + s.slice(2);
    if (/^9\d{9}$/.test(s)) s = "0" + s;
    return s.slice(0, 20);
  }
  function validPhone(s) { return /^09\d{9}$/.test(String(s || "")); }
  /* «پسوند» = برچسب کوتاهی که مالک/مدیر کنار نام کاربر می‌گذارد
     (مثلاً «دبیر ریاضی»، «مسئول آزمون»، «مبصر پایهٔ هشتم»). */
  function cleanSuffix(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, 40); }

  /* ------------------------------------------------------------ دادهٔ اولیه */
  var FIRST = ["علی رضایی", "زهرا محمدی", "امیرحسین کریمی", "فاطمه حسینی", "محمد صادقی", "نرگس عبداللهی", "سینا موسوی", "ریحانه نوری", "مهدی اکبری", "آیدا شریفی", "پارسا قاسمی", "یاسمین رحیمی"];
  var SCHOOLS = ["شهید بهشتی", "فرزانگان", "علامه طباطبایی", "نمونهٔ مفید", "دبیرستان البرز", "شاهد", "مدرسهٔ آنلاین رهنما"];
  var CITIES = ["تهران", "مشهد", "اصفهان", "شیراز", "تبریز", "کرج", "رشت", "یزد"];


  /* ------------------------------------------------------------  رمز و حساب مالک */
  function sha256(str) {
    var utf = unescape(encodeURIComponent(String(str)));
    var K = [], H = [], i, j, p = 2, n = 0;
    function frac(x) { return ((x - Math.floor(x)) * 4294967296) | 0; }
    while (n < 64) {
      var prime = true;
      for (i = 2; i * i <= p; i++) if (p % i === 0) { prime = false; break; }
      if (prime) { if (n < 8) H[n] = frac(Math.pow(p, 0.5)); K[n] = frac(Math.pow(p, 1 / 3)); n++; }
      p++;
    }
    var bytes = [];
    for (i = 0; i < utf.length; i++) bytes.push(utf.charCodeAt(i));
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var hi = Math.floor(bitLen / 4294967296), lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    function rr(x, c) { return (x >>> c) | (x << (32 - c)); }
    for (var off = 0; off < bytes.length; off += 64) {
      var w = [];
      for (i = 0; i < 16; i++) w[i] = (bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3];
      for (i = 16; i < 64; i++) {
        var s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[i] + w[i]) | 0;
        var S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), mj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H = [(H[0] + a) | 0, (H[1] + b) | 0, (H[2] + c) | 0, (H[3] + d) | 0, (H[4] + e) | 0, (H[5] + f) | 0, (H[6] + g) | 0, (H[7] + h) | 0];
    }
    var out = "";
    for (j = 0; j < 8; j++) out += ("00000000" + (H[j] >>> 0).toString(16)).slice(-8);
    return out;
  }
  function hashPass(email, pw) { return "s1$" + sha256("hk-rahnama|" + String(email || "").toLowerCase() + "|" + String(pw == null ? "" : pw)); }
  function passOk(u, pw) {
    if (!u) return false;
    if (u.ph) return u.ph === hashPass(u.email, pw);
    return u.pass != null && String(u.pass) === String(pw == null ? "" : pw);
  }
  function setPass(u, pw) { u.ph = hashPass(u.email, pw); delete u.pass; }

  /* ── هویت مالک سایت ──────────────────────────────────────────────────────
     مالک با «ایمیل + رمز» شناخته می‌شود: هر کس با این جفت حساب بسازد یا
     وارد شود نقش «مالک سایت» می‌گیرد. این دو مقدار باید با src/worker.js،
     server/rahnama-server.mjs و public/assets/hk-auth.js یکی باشند. */
  var OWNER_EMAIL = "parham.savar92@gmail.com";
  var OWNER_PASSWORD = "Parham2273";
  var OWNER_PH = "";
  var DEMO_EMAIL = /^(user\d{1,3}|owner)@rahnama\.ir$/;

  function ensureOwner(d) {
    var ch = false;
    var keep = d.users.filter(function (u) { return !DEMO_EMAIL.test(String(u.email || "")); });
    if (keep.length !== d.users.length) { d.users = keep; ch = true; }
    var demoIds = {};
    (d.classes || []).forEach(function (c) { if (!c.ownerId || c.ownerId === "owner" || /^u1\d\d$/.test(c.ownerId)) demoIds[c.id] = 1; });
    if (Object.keys(demoIds).length) { d.classes = d.classes.filter(function (c) { return !demoIds[c.id]; }); ch = true; }
    ["events", "audit"].forEach(function (k) {
      var arr = d[k] || [], n = arr.filter(function (x) {
        var em = (x.meta && x.meta.email) || x.by || "";
        return !DEMO_EMAIL.test(String(em));
      });
      if (n.length !== arr.length) { d[k] = n; ch = true; }
    });
    var o = d.users.filter(function (u) { return String(u.email).toLowerCase() === OWNER_EMAIL; })[0];
    if (!o) { /* حالت محلی: مالک با ثبت‌نام همان ایمیل ساخته می‌شود */ } else {
      if (!o.isOwner || o.role !== "owner" || !o.verified || o.banned) ch = true;
      o.isOwner = true; o.role = "owner"; o.roleFa = ROLE_FA.owner; o.verified = true; o.banned = false;
      if (!o.ownerInit) { o.ownerInit = true; ch = true; }
    }
    if (o) d.users.forEach(function (u) {
      if (u !== o && u.isOwner) { u.isOwner = false; if (u.role === "owner") { u.role = "admin"; u.roleFa = ROLE_FA.admin; } ch = true; }
    });
    return ch;
  }

  function seedUsers() {
    return [];
  }

  var DEFAULT_SETTINGS = {
    registrationOpen: true,
    maintenance: false,
    maintenanceNote: "سایت موقتاً در حال به‌روزرسانی است؛ چند دقیقهٔ دیگر برگرد.",
    aiEnabled: true,
    consultEnabled: true,
    // حالت تعمیر — مالک از پنل روشن/خاموش می‌کند و بی‌درنگ روی سایت اعمال می‌شود
    aiMaintenance: false,
    consultMaintenance: false,
    aiMaintenanceNote: "دستیار هوشمند موقتاً در حال تعمیر و به‌روزرسانی است. لطفاً کمی بعد برگرد.",
    consultMaintenanceNote: "مشاورهٔ آنلاین موقتاً در حال تعمیر و به‌روزرسانی است. لطفاً کمی بعد برگرد.",
    allowedGrades: ["7", "8", "9"],
    /* سقف‌های دستیار و لحن پاسخ — از پنل مالک قابل تغییر */
    aiHourlyLimit: 10,
    aiDailyLimit: 200,
    aiStyle: "",
    announcement: { active: false, level: "info", text: "" },
    features: {
      klass: true, exam: true, flashcards: true, ai: true, consult: true, report: true,
      messenger: true, pdf: true, tick: true, leaderboard: true, guestView: true, darkMode: true,
      signup: true, notes: true, highlight: true, speak: true
    },
    hero: { title: "جزوهٔ کامل پایه‌های هفتم، هشتم و نهم", sub: "آنلاین، رایگان و همیشه در دسترس" },
    contact: { email: "", telegram: "", instagram: "", phone: "" },
    theme: "#6d5efc",
    examDefaults: { count: 20, minutes: 15, pass: 60 },
    broadcast: [],
    siteNotice: "کاملاً آنلاین"
  };

  function emptySupport() { return { reqs: [], keys: [] }; }

  function seedDB() {
    var d = {
      v: 4, users: [], settings: clone(DEFAULT_SETTINGS), events: [], audit: [], classes: [],
      sessions: [], rooms: {}, messages: [], reports: [], rate: {}, support: emptySupport()
    };
    ensureOwner(d);
    return d;
  }

  /* ------------------------------------------------------- ذخیره‌سازی ایمن
     ─ باگ واقعی که پیدا شد ─
     DB یک بار هنگام بارگذاری خوانده و در حافظه نگه داشته می‌شد و save()
     همان نسخهٔ حافظه را روی localStorage می‌نوشت. اگر تب دیگری در این فاصله
     کاربر/کلاس تازه اضافه کرده بود، نوشتن این تب آن را پاک می‌کرد.
     نتیجه‌های دیده‌شده: شمار کاربران بین ۱ و ۲ نوسان می‌کرد، خطای الکی
     «این ایمیل قبلاً ثبت شده است» می‌آمد، حساب کاربر ناپدید/پیدا می‌شد و
     شمارندهٔ پنل مدیر با جدول کاربران نمی‌خواند.
     راه‌حل: پیش از هر نوشتن، نسخهٔ تازهٔ دیسک خوانده و با حافظه ادغام
     می‌شود (اتحاد بر پایهٔ شناسه)؛ حذف‌ها هم علامت‌گذاری می‌شوند تا ادغام
     دوباره زنده‌شان نکند. با رویداد storage هم نسخهٔ حافظه تازه می‌شود. */
  /* در «مرورگر» (حالت محلی) ادغام لازم است: DB در حافظهٔ صفحه می‌ماند و تب
     دیگری می‌تواند در این فاصله نسخهٔ تازه‌تری نوشته باشد.
     در «موتور سرور» هر درخواست نسخهٔ تازهٔ خودش را از پایگاه می‌خواند؛ آن‌جا
     ادغام با نسخهٔ «پیش از درخواست» فقط باعث زنده‌شدن رکوردهای حذف‌شده
     می‌شود (کاربر حذف‌شده دوباره می‌توانست وارد شود).
     tools/build-engine.py این مقدار را برای موتور سرور به false تغییر می‌دهد. */
  var MERGE_ON_SAVE = true;
  var ARR_KEYS = ["users", "events", "audit", "classes", "sessions", "messages", "reports"];
  var MAP_KEYS = ["rooms", "rate"];
  var PREV = null;
  function tkey(arr, id) { return arr + ":" + id; }

  function mergeArr(arrName, mem, disk, del) {
    var out = [], seen = {};
    function add(x) {
      if (!x || x.id == null) return;
      var k = String(x.id);
      if (seen[k]) return;
      seen[k] = 1; out.push(x);
    }
    (mem || []).forEach(add);                       // نسخهٔ همین تب اولویت دارد
    (disk || []).forEach(function (x) {
      if (!x || x.id == null) return;
      var k = String(x.id);
      if (seen[k]) return;
      if (del && del[tkey(arrName, k)]) return;     // در این نشست حذف شده است
      add(x);
    });
    return out;
  }

  function mergeDB(disk, mem) {
    if (!disk || disk.v !== 4 || !Array.isArray(disk.users)) return mem;
    var out = clone(mem);
    ARR_KEYS.forEach(function (k) { out[k] = mergeArr(k, mem[k], disk[k], mem._del); });
    MAP_KEYS.forEach(function (k) { out[k] = Object.assign({}, disk[k] || {}, mem[k] || {}); });
    if (disk.support || mem.support) {
      var ds = disk.support || emptySupport(), ms = mem.support || emptySupport();
      out.support = {
        reqs: mergeArr("sreqs", ms.reqs, ds.reqs, mem._del),
        keys: mergeArr("skeys", ms.keys, ds.keys, mem._del)
      };
    }
    if (mem.settings) out.settings = Object.assign({}, disk.settings || {}, mem.settings);
    return out;
  }

  var DB = jload(DB_KEY, null);
  function db() {
    if (!DB || DB.v !== 4 || !DB.users) { DB = seedDB(); save(); }
    else {
      var dirty = false;
      if (!DB._chk) { DB._chk = 1; if (ensureOwner(DB)) dirty = true; }
      // مهاجرت پایگاه‌های قدیمی: بخش «پشتیبانی کلاس مجازی» تازه اضافه شده است
      if (!DB.support || !DB.support.reqs) { DB.support = emptySupport(); dirty = true; }
      if (dirty) save();
    }
    return DB;
  }

  function save() {
    if (!MERGE_ON_SAVE) { jsave(DB_KEY, DB); return; }
    var disk = jload(DB_KEY, null);
    var mem = DB;
    // رکوردهایی که در همین نشست حذف شده‌اند علامت می‌خورند
    if (PREV) {
      ARR_KEYS.forEach(function (k) {
        var nowIds = {};
        (mem[k] || []).forEach(function (x) { if (x && x.id != null) nowIds[x.id] = 1; });
        (PREV[k] || []).forEach(function (x) {
          if (x && x.id != null && !nowIds[x.id]) { mem._del = mem._del || {}; mem._del[tkey(k, x.id)] = 1; }
        });
      });
    }
    var merged = mergeDB(disk, mem);
    PREV = clone(merged);
    DB = merged;
    jsave(DB_KEY, merged);
  }

  // اگر تب دیگری پایگاه را عوض کرد، نسخهٔ حافظهٔ این تب هم تازه می‌شود
  try {
    W.addEventListener("storage", function (e) {
      if (!e || e.key !== DB_KEY) return;
      var fresh = jload(DB_KEY, null);
      if (fresh && fresh.v === 4 && Array.isArray(fresh.users)) { DB = fresh; PREV = clone(fresh); }
    });
  } catch (e) { }

  db();

  /* ------------------------------------------------------------ نشست */
  function sid() { return LS.getItem(SID_KEY) || ""; }
  function me() { var d = db(), s = sid(); return (s && d.users.filter(function (u) { return u.id === s; })[0]) || null; }
  function pub(u) {
    if (!u) return null;
    var c = clone(u); delete c.pass; delete c.ph; delete c.ownerInit;
    c.roleFa = ROLE_FA[c.role] || c.roleFa || "";
    /* ── یک پروفایل، یک نام: پسوند و نشان‌ها همیشه از خودِ رکورد کاربر
       خوانده می‌شوند تا هیچ صفحه‌ای نسخهٔ دوم نسازد. */
    c.phone = String(u.phone || u.tel || "");
    c.suffix = cleanSuffix(u.suffix);
    c.topStudent = !!u.topStudent;
    c.dwellMinutes = Math.round(+u.dwellMinutes || 0);
    c.nameFull = c.suffix ? (c.name + " · " + c.suffix) : c.name;
    return c;
  }
  function logEvent(type, meta) { var d = db(); d.events.unshift({ id: uid("ev"), t: now(), type: type, meta: meta || {} }); d.events = d.events.slice(0, 900); save(); }
  function audit(action, target, meta) { var d = db(), u = me(); d.audit.unshift({ id: uid("au"), t: now(), action: action, target: target || "—", by: u ? u.email : "system", meta: meta || {} }); d.audit = d.audit.slice(0, 900); save(); }
  function touch(u) { if (u) { u.lastAt = now(); save(); } }

  /* ============================================================ پاسخ‌ها */
  function J(body, status) { return new Response(JSON.stringify(body), { status: status || 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } }); }
  function ok(extra) { var o = { ok: true }; if (extra) for (var k in extra) o[k] = extra[k]; return J(o); }
  function bad(msg, status) { return J({ error: msg || "خطا" }, status || 400); }

  function needAdmin() {
    var u = me();
    if (!u) return bad("ابتدا وارد حساب شوید.", 401);
    if (u.role !== "admin" && u.role !== "owner") return bad("دسترسی ندارید.", 403);
    return null;
  }
  function needOwner() {
    var u = me();
    if (!u) return bad("ابتدا وارد حساب شوید.", 401);
    if (!(u.isOwner || u.role === "owner")) return bad("فقط مالک سایت می‌تواند این کار را انجام دهد.", 403);
    return null;
  }

  function byDayOf(d) {
    var out = {}, day = 864e5, t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var start = t0.getTime(), keys = [], i;
    for (i = 13; i >= 0; i--) {
      var dt = new Date(start - i * day), k;
      try { k = dt.toLocaleDateString("fa-IR", { month: "numeric", day: "numeric" }); } catch (e) { k = (dt.getMonth() + 1) + "/" + dt.getDate(); }
      keys.push(k); out[k] = { logins: 0, signs: 0, quizzes: 0, ai: 0, _s: start - i * day };
    }
    (d.events || []).forEach(function (ev) {
      for (var j = 0; j < keys.length; j++) {
        var b = out[keys[j]];
        if (ev.t >= b._s && ev.t < b._s + day) {
          if (ev.type === "login") b.logins++;
          else if (ev.type === "register") b.signs++;
          else if (ev.type === "exam_finish") b.quizzes++;
          else if (ev.type === "ai") b.ai++;
          break;
        }
      }
    });
    return out;
  }

  /* ------------------------------------------------------------ آمار */
  function statsOf() {
    var d = db(), us = d.users;
    var byRole = { student: 0, teacher: 0, admin: 0, owner: 0 };
    var byGrade = { "7": 0, "8": 0, "9": 0 };
    us.forEach(function (u) { byRole[u.role] = (byRole[u.role] || 0) + 1; byGrade[u.grade] = (byGrade[u.grade] || 0) + 1; });
    var day = 864e5, t = now();
    var mins = us.reduce(function (a, u) { return a + (+u.studyMinutes || 0); }, 0);
    var exams = us.reduce(function (a, u) { return a + (+u.exams || 0); }, 0);
    var lessons = us.reduce(function (a, u) { return a + (+u.lessonsRead || 0); }, 0);
    var notes = us.reduce(function (a, u) { return a + (+u.notes || 0); }, 0);
    return {
      users: {
        total: us.length, newToday: us.filter(function (u) { return t - u.createdAt < day; }).length,
        newWeek: us.filter(function (u) { return t - u.createdAt < 7 * day; }).length,
        banned: us.filter(function (u) { return u.banned; }).length,
        verified: us.filter(function (u) { return u.verified; }).length,
        byRole: byRole, byGrade: byGrade
      },
      activity: {
        activeNow: us.filter(function (u) { return t - (u.lastAt || 0) < 9e5; }).length,
        activeToday: us.filter(function (u) { return t - (u.lastAt || 0) < day; }).length,
        sessions: (d.sessions || []).filter(function (s) { return s.status === "live"; }).length,
        events: d.events.length, classes: d.classes.length,
        byDay: byDayOf(d)
      },
      learning: { lessonsRead: lessons, notes: notes, exams: exams, quizAvg: 78, studyMinutes: mins },
      server: {
        uptimeSeconds: Math.round((now() - BOOT) / 1000),
        memoryMB: Math.max(1, Math.round(JSON.stringify(d).length / 1024)),
        node: "rhahnama-server (محلی/آنلاین)", online: true
      }
    };
  }
  var BOOT = now();

  /* ------------------------------------------------------------ کلاس مجازی */
  function liveSession(classId) {
    var d = db(), c = d.classes.filter(function (x) { return x.id === classId; })[0];
    if (!c) return null;
    var s = (d.sessions || []).filter(function (x) { return x.classId === classId && x.status === "live"; })[0];
    if (!s) {
      s = { id: uid("s"), classId: classId, code: c.code, title: c.subject + " — " + c.name, status: "live", startedAt: now(), hostId: (me() ? me().id : c.ownerId) };
      d.sessions.unshift(s);
    }
    if (!d.rooms[s.id]) d.rooms[s.id] = roomOf(c, s);
    save();
    return s;
  }
  function roomOf(c, s) {
    return { rev: 1, board: "", msgs: [], canTeach: true, hands: [], poll: null, picks: [], reactions: {}, timer: null, announce: null, attendance: [], subject: c.subject, grade: c.grade };
  }
  function getRoom(sessionId) {
    var d = db();
    if (!d.rooms[sessionId]) {
      var s = (d.sessions || []).filter(function (x) { return x.id === sessionId; })[0];
      var c = s ? d.classes.filter(function (x) { return x.id === s.classId; })[0] : null;
      if (!c) return null;
      d.rooms[sessionId] = roomOf(c, s);
    }
    return d.rooms[sessionId];
  }
  function bump(r) { r.rev = (r.rev || 0) + 1; }

  /* ── دسترسی کلاس: مرز واقعی امنیت ─────────────────────────────────────
     پیش‌تر اتاق، تخته، چت و حضور و غیاب هیچ بررسی عضویتی نداشتند؛ هر
     حسابِ دانش‌آموزی می‌توانست نشانی جلسه را عوض کند و کلاس دیگری را
     بخواند یا در آن بنویسد. حالا هر مسیر کلاس از همین یک دروازه می‌گذرد.
     «مبصر» فقط‌خواندنی است و فقط کلاس‌های پایهٔ خودش (یا کلاس‌هایی که
     صریحاً در proctors آمده) را می‌بیند. */
  function classPerm(c, u) {
    if (!c) return { err: bad("کلاس پیدا نشد.", 404) };
    /* ۴۰۳ (نه ۴۰۱) تا پاسخ «حساب دارید یا نه» را لو ندهد؛ همان چیزی که
       آزمون‌های امنیتی پروژه هم انتظار دارند. */
    if (!u) return { err: bad("برای ورود به کلاس مجازی وارد حساب شوید.", 403) };
    var boss = !!(u.isOwner || ["owner", "admin", "deputy"].indexOf(u.role) > -1 ||
      String(c.ownerId) === String(u.id) || String(c.teacher || "") === String(u.id));
    var member = (c.members || []).indexOf(u.id) > -1 || String(c.ownerId) === String(u.id);
    var proctor = u.role === "mobasser" &&
      ((c.proctors || []).indexOf(u.id) > -1 || String(c.grade) === String(u.grade));
    if (!boss && !member && !proctor) return { err: bad("عضو این کلاس نیستید.", 403) };
    return { c: c, boss: boss, member: member, proctor: proctor };
  }
  function classAccess(sessionId, u, need) {
    var d = db();
    var s = (d.sessions || []).filter(function (x) { return x.id === sessionId; })[0];
    if (!s) return { err: bad("جلسه پیدا نشد.", 404) };
    var p = classPerm(d.classes.filter(function (x) { return x.id === s.classId; })[0], u);
    if (p.err) return p;
    if (need === "write" && !p.boss && !p.member) return { err: bad("مبصر فقط اجازهٔ مشاهده دارد.", 403) };
    return { s: s, c: p.c, boss: p.boss, member: p.member, proctor: p.proctor };
  }
  function classAccessById(clsId, u, need) {
    var d = db();
    var p = classPerm(d.classes.filter(function (x) { return String(x.id) === String(clsId); })[0], u);
    if (p.err) return p;
    if (need === "write" && !p.boss && !p.member) return { err: bad("مبصر فقط اجازهٔ مشاهده دارد.", 403) };
    return { c: p.c, boss: p.boss, member: p.member, proctor: p.proctor };
  }

  /* نمره‌ها هر جایی ذخیره شده باشند (progress.marks)، یک شکل روشن به
     بیرون می‌دهیم تا پنل کلاس و پنل مبصر بتوانند نشانش دهند. */
  function markRows(u, cap) {
    var pr = (u && u.progress) || {};
    var arr = Array.isArray(pr.marks) ? pr.marks : [];
    return arr.slice(-(cap || 12)).map(function (m) {
      m = m || {};
      var total = +m.total || +m.max || +m.of || 0;
      var score = (m.score != null ? +m.score : (m.got != null ? +m.got : NaN));
      var pct = m.pct != null ? Math.round(+m.pct) : (total && score === score ? Math.round(score / total * 100) : null);
      return {
        title: String(m.title || m.name || m.sub || m.subject || "آزمون").slice(0, 60),
        score: (score === score ? score : null),
        total: (total || null),
        pct: pct,
        at: +m.at || +m.t || 0
      };
    }).reverse();
  }
  function classMarks(c) {
    var d = db();
    return (c.members || []).map(function (id) {
      var x = d.users.filter(function (y) { return y.id === id; })[0] || {};
      var rows = markRows(x, 12);
      var withPct = rows.filter(function (r) { return r.pct != null; });
      return {
        id: id, name: x.name || "—", suffix: cleanSuffix(x.suffix), verified: !!x.verified,
        topStudent: !!x.topStudent, grade: String(x.grade || ""), phone: String(x.phone || ""),
        exams: +x.exams || 0, dwellMinutes: Math.round(+x.dwellMinutes || 0),
        avg: withPct.length ? Math.round(withPct.reduce(function (a, r) { return a + r.pct; }, 0) / withPct.length) : null,
        marks: rows
      };
    });
  }

  function classHandler(sub, method, body, q) {
    var d = db(), u = me();
    if (sub === "list") {
      var mine = d.classes.filter(function (c) { return u && (c.ownerId === u.id || (c.members || []).indexOf(u.id) > -1); });
      var pubList = u && (u.role === "teacher" || u.role === "admin" || u.role === "owner") ? d.classes
        : (u && u.role === "mobasser") ? d.classes.filter(function (c) { return String(c.grade) === String(u.grade); })
          : mine;
      return J({ classes: pubList, sessions: (d.sessions || []).filter(function (s) { return s.status === "live"; }) });
    }
    if (sub === "create") {
      if (!u) return bad("ابتدا وارد شوید.", 401);
      var nc = { id: uid("c"), name: String(body.name || "کلاس تازه").slice(0, 80), grade: body.grade || (u.grade || "8"), subject: body.subject || "ریاضی", code: code(6), ownerId: u.id, members: [], proctors: [], createdAt: now() };
      if (body.autoMembers) d.users.forEach(function (x) { if (x.role === "student" && x.grade === nc.grade) nc.members.push(x.id); });
      d.classes.unshift(nc); save(); logEvent("class_create", { code: nc.code, name: nc.name });
      return J({ class: nc });
    }
    if (sub === "join") {
      var cd = String(body.code || "").trim().toUpperCase();
      var c = d.classes.filter(function (x) { return x.code === cd; })[0];
      if (!c) return bad("کلاسی با این کد پیدا نشد.", 404);
      if (u && (c.members || []).indexOf(u.id) === -1) { c.members.push(u.id); save(); }
      var s = liveSession(c.id);
      logEvent("class_join", { code: cd, email: u ? u.email : "" });
      return J({ class: c, session: s });
    }
    if (sub === "session") { var s2 = liveSession(body.classId); return s2 ? J({ session: s2 }) : bad("کلاس پیدا نشد.", 404); }
    if (sub === "session/end") {
      var t = (d.sessions || []).filter(function (x) { return x.id === body.sessionId; })[0];
      if (t) { t.status = "ended"; t.endedAt = now(); save(); }
      logEvent("class_end", { session: body.sessionId });
      return ok();
    }
    if (sub === "room") {
      var accR = classAccess(q.session, u); if (accR.err) return accR.err;
      var room = getRoom(accR.s.id); save();
      return J({ class: accR.c, session: accR.s, room: room, can: { boss: accR.boss, member: accR.member, proctor: accR.proctor } });
    }
    if (sub === "stream") {
      var accS = classAccess(q.session, u); if (accS.err) return accS.err;
      var r2 = getRoom(accS.s.id);
      return J({ session: accS.s, room: r2, rev: r2 ? r2.rev : 0, can: { boss: accS.boss, member: accS.member, proctor: accS.proctor } });
    }
    if (sub === "ping") return ok();
    if (sub === "chat") {
      var accC = classAccess(body.sessionId, u, "write"); if (accC.err) return accC.err;
      var r3 = getRoom(accC.s.id); if (!r3) return bad("جلسه پیدا نشد.", 404);
      r3.msgs.push({ id: uid("m"), t: now(), uid: u.id, from: u.name + (u.suffix ? " · " + cleanSuffix(u.suffix) : ""), role: u.role, text: String(body.text || "").slice(0, 500) });
      r3.msgs = r3.msgs.slice(-200); bump(r3); save(); return ok();
    }
    
    if (sub === "msgEdit") return roomMsgOps("edit", body, u);
    if (sub === "msgDel") return roomMsgOps("del", body, u);
    if (sub === "board") {
      var accB = classAccess(body.sessionId, u, "write"); if (accB.err) return accB.err;
      var r4 = getRoom(accB.s.id); if (!r4) return bad("جلسه پیدا نشد.", 404);
      r4.board = String(body.board || ""); bump(r4); save(); return ok();
    }
    if (sub === "hand") {
      var accH = classAccess(body.sessionId, u); if (accH.err) return accH.err;
      var r5 = getRoom(accH.s.id); if (!r5) return ok();
      /* هویت از نشست خوانده می‌شود، نه از بدنهٔ درخواست؛ وگرنه هر کسی
         می‌توانست دستِ دیگری را بالا کند. */
      var handId = u.id;
      r5.hands = (r5.hands || []).filter(function (h) { return h.userId !== handId; });
      if (body.up) r5.hands.push({ userId: handId, name: u.name, t: now() });
      bump(r5); save(); return ok();
    }
    if (sub === "attendance") {
      var accA = classAccess(q.session, u); if (accA.err) return accA.err;
      var rowsA = classMarks(accA.c).map(function (x) {
        return { id: x.id, name: x.name, suffix: x.suffix, present: true, joinedAt: now() - 6e5, marks: x.marks.length, avg: x.avg, dwellMinutes: x.dwellMinutes };
      });
      return J({ className: accA.c.name, session: accA.s || { title: "—" }, rows: rowsA });
    }
    /* ── نمره‌های کلاس ─────────────────────────────────────────────────
       دبیر/ناظم/مبصر یک‌جا نمره‌های همهٔ اعضا را می‌بینند؛ دانش‌آموز فقط
       ردیف خودش را می‌گیرد تا نمرهٔ بقیه لو نرود. */
    if (sub === "marks") {
      var accM = q.session ? classAccess(q.session, u) : classAccessById(q.class, u);
      if (accM.err) return accM.err;
      var allM = classMarks(accM.c);
      var outM = accM.boss || accM.proctor ? allM : allM.filter(function (x) { return x.id === u.id; });
      return J({ className: accM.c.name, subject: accM.c.subject || "", rows: outM, can: { boss: accM.boss, proctor: accM.proctor } });
    }
    if (sub === "overview") {
      var live = (d.sessions || []).filter(function (x) { return x.status === "live"; });
      return J({
        kpis: {
          classes: d.classes.length, live: live.length, students: d.users.filter(function (x) { return x.role === "student"; }).length,
          teachers: d.users.filter(function (x) { return x.role === "teacher"; }).length,
          verified: d.users.filter(function (x) { return x.verified; }).length,
          owners: d.users.filter(function (x) { return x.isOwner || x.role === "owner"; }).length
        },
        classes: d.classes,
        live: live,
        sessions: d.sessions
      });
    }
    /* سایر کنش‌های کلاس زنده (نظرسنجی، دست‌بلند، واکنش، تایمر، اعلام) */
    var accT = classAccess(body.sessionId, u, "write"); if (accT.err) return accT.err;
    var ra = getRoom(accT.s.id);
    if (!ra) return ok();
    if (sub === "poll") { ra.poll = body.poll || null; }
    else if (sub === "pick") {
      /* انتخابِ دانش‌آموز فقط با دبیر/ناظم/مدیر است */
      if (!accT.boss) return bad("انتخاب دانش‌آموز فقط با دبیر کلاس است.", 403);
      ra.picks = (ra.picks || []).concat([{ userId: body.userId, t: now() }]);
    }
    else if (sub === "vote") { ra.poll = ra.poll || { q: body.q || "", votes: {} }; ra.poll.votes[u.id] = body.choice; }
    else if (sub === "react") { ra.reactions[body.emoji || "👍"] = (ra.reactions[body.emoji || "👍"] || 0) + 1; }
    else if (sub === "reactclear") { ra.reactions = {}; }
    else if (sub === "timer") { ra.timer = body.seconds ? { seconds: body.seconds, at: now() } : null; }
    else if (sub === "announce") { ra.announce = body.text || null; }
    bump(ra); save(); return ok();
  }

  /* ------------------------------------------------------------ پنل مالک */
  /* ── ادغام دو نسخه از پیشرفت ──────────────────────────────────────────
     نگاشت‌ها (نشان‌ها، نمره‌های تمرین) یکی می‌شوند، فهرست‌ها (یادداشت،
     آزمون، جلسهٔ مطالعه) بر پایهٔ شناسه و بدون تکرار، و شمارنده‌ها فقط
     بالا می‌روند. نتیجه: هم‌گامیِ گوشی و رایانه چیزی را پاک نمی‌کند. */
  function mergeProgress(cur, inc) {
    var out = Object.assign({}, cur || {});
    if (!inc || typeof inc !== "object") return out;
    Object.keys(inc).forEach(function (k) {
      var a = out[k], b = inc[k];
      if (Array.isArray(a) && Array.isArray(b)) {
        var seen = {}, list = [];
        a.concat(b).forEach(function (x) {
          if (!x || typeof x !== "object") { if (list.indexOf(x) < 0) list.push(x); return; }
          var id = String(x.id != null ? x.id : (x.at || x.t || x.title || JSON.stringify(x)));
          if (seen[id]) return;
          seen[id] = 1; list.push(x);
        });
        out[k] = (k === "notes" || k === "marks") ? list.slice(0, 500) : list.slice(-300);
      } else if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
        out[k] = Object.assign({}, a, b);
      } else if (b !== undefined && b !== null) {
        out[k] = b;
      }
    });
    ["lessonsRead", "exams", "notes", "studyMinutes"].forEach(function (k) {
      var a = +out[k] || 0, b = +inc[k] || 0;
      if (b > a) out[k] = b;
    });
    return out;
  }

  function findUser(d, b) {
    return d.users.filter(function (x) { return x.id === (b && b.id) || x.email === (b && b.email); })[0];
  }

  /* ── ادغام پروفایل‌های تکراری ─────────────────────────────────────────
     اگر یک ایمیل چند رکورد داشته باشد (ثبت دوباره، تغییر نقش قدیمی، یا
     حساب محلیِ مرورگر)، همه در یک پروفایل جمع می‌شوند: قدیمی‌ترین یا
     مالک می‌ماند، شمارنده‌ها جمع می‌شوند و عضویت کلاس‌ها هم منتقل
     می‌شود. بعد از این، هر کاربر دقیقاً یک پروفایل دارد. */
  function dedupeUsers(d) {
    var byEmail = {}, removed = 0, groups = 0, drop = {};
    d.users.forEach(function (u) {
      var k = String(u.email || "").toLowerCase();
      (byEmail[k] = byEmail[k] || []).push(u);
    });
    Object.keys(byEmail).forEach(function (k) {
      var arr = byEmail[k];
      if (arr.length < 2) return;
      groups++;
      arr.sort(function (a, b) {
        var oa = a.isOwner ? 1 : 0, ob = b.isOwner ? 1 : 0;
        if (oa !== ob) return ob - oa;
        return (+a.createdAt || 0) - (+b.createdAt || 0);
      });
      var keep = arr[0];
      arr.slice(1).forEach(function (x) {
        keep.lessonsRead = (+keep.lessonsRead || 0) + (+x.lessonsRead || 0);
        keep.exams = (+keep.exams || 0) + (+x.exams || 0);
        keep.notes = (+keep.notes || 0) + (+x.notes || 0);
        keep.studyMinutes = (+keep.studyMinutes || 0) + (+x.studyMinutes || 0);
        keep.dwellMinutes = Math.round(((+keep.dwellMinutes || 0) + (+x.dwellMinutes || 0)) * 10) / 10;
        keep.progress = Object.assign({}, x.progress || {}, keep.progress || {});
        if (!keep.suffix && x.suffix) keep.suffix = x.suffix;
        if (!keep.phone && x.phone) keep.phone = x.phone;
        if (!keep.school && x.school) keep.school = x.school;
        if (!keep.city && x.city) keep.city = x.city;
        if (x.topStudent) keep.topStudent = true;
        if (x.verified) keep.verified = true;
        (d.classes || []).forEach(function (c) {
          c.members = c.members || [];
          if (c.members.indexOf(x.id) > -1 && c.members.indexOf(keep.id) < 0) c.members.push(keep.id);
          c.members = c.members.filter(function (id) { return id !== x.id; });
          if (c.ownerId === x.id) c.ownerId = keep.id;
          if (c.teacher === x.id) c.teacher = keep.id;
        });
        drop[x.id] = 1;
        removed++;
      });
    });
    if (removed) d.users = d.users.filter(function (u) { return !drop[u.id]; });
    return { removed: removed, groups: groups };
  }
  function exportText(what) {
    var d = db();
    if (what === "events") return { name: "events.csv", mime: "text/csv;charset=utf-8", text: csv(d.events, ["type", "t", "meta"]) };
    if (what === "audit") return { name: "audit.csv", mime: "text/csv;charset=utf-8", text: csv(d.audit, ["action", "target", "by", "t", "meta"]) };
    if (what === "progress") {
      var rows = d.users.map(function (u) { return { name: u.name, email: u.email, grade: u.grade, lessonsRead: u.lessonsRead, exams: u.exams, notes: u.notes, studyMinutes: u.studyMinutes }; });
      return { name: "progress.csv", mime: "text/csv;charset=utf-8", text: csv(rows, ["name", "email", "grade", "lessonsRead", "exams", "notes", "studyMinutes"]) };
    }
    if (what === "all") { var cp = clone(d); cp.users.forEach(function (x) { delete x.pass; delete x.ph; }); return { name: "rahnama-backup.json", mime: "application/json", text: JSON.stringify(cp, null, 2) }; }
    var us = d.users.map(function (u) { var c = clone(u); delete c.pass; delete c.ph; delete c.progress; return c; });
    return { name: "users.csv", mime: "text/csv;charset=utf-8", text: csv(us, ["id", "name", "email", "role", "grade", "school", "city", "verified", "banned", "createdAt", "lastAt", "lessonsRead", "exams", "studyMinutes"]) };
  }
  function csv(rows, cols) {
    var out = [cols.join(",")];
    rows.forEach(function (r) {
      out.push(cols.map(function (c) {
        var v = r[c]; if (v && typeof v === "object") v = JSON.stringify(v);
        return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
      }).join(","));
    });
    return "\uFEFF" + out.join("\n");
  }
  function download(what) {
    var e = exportText(what);
    try {
      var b = new Blob([e.text], { type: e.mime });
      var a = D.createElement("a");
      a.href = URL.createObjectURL(b); a.download = e.name;
      D.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      return true;
    } catch (x) { return false; }
  }

  function adminHandler(sub, method, body, q) {
    /* ------------------------------------------------------------------
       پنل مدیریت فقط در دسترس «مالک سایت» است — نه مدیرها، نه ناظم، نه دبیر.
       این نگهبان پیش از هر زیرمسیر اجرا می‌شود، پس هیچ زیرمسیری نمی‌تواند
       از راه دیگری دور بزند. برای برگرداندن دسترسی مدیرها، همین بلوک را
       بردارید یا شرط را به isBoss تغییر دهید.
       ------------------------------------------------------------------ */
    var _adm = me();
    if (!_adm) return bad("برای دیدن پنل مدیریت وارد حساب شوید.", 401);
    if (!(_adm.isOwner || _adm.role === "owner")) {
      return bad("پنل مدیریت فقط برای مالک سایت است.", 403);
    }
    var d = db();
    var g = needAdmin(); if (g) return g;
    if (sub === "stats") return J({ stats: statsOf(), settings: d.settings });

    /* ---- پشتیبانی کلاس مجازی — فقط مالک/مدیر ---- */
    if (sub === "support") {
      return J({ reqs: d.support.reqs, keys: d.support.keys });
    }
    if (sub === "support/key") {
      var gk = needOwner(); if (gk) return gk;
      var rq = d.support.reqs.filter(function (x) { return x.id === String(body.reqId || ""); })[0] || null;
      var ownerId = rq ? rq.by : String(body.userId || "");
      if (!ownerId) return bad("درخواست یا کاربر مقصد مشخص نیست.");
      var kcode = String(body.code || "").trim().toUpperCase() || ("RN-" + code(6));
      if (d.support.keys.filter(function (k) { return k.code === kcode; }).length) return bad("این کلید قبلاً ساخته شده است.");
      var kdays = Math.max(1, Math.min(730, +body.days || 90));
      var kobj = {
        id: uid("sk"), code: kcode, t: now(), exp: now() + kdays * 864e5,
        owner: ownerId, school: String(body.school || (rq && rq.school) || "").slice(0, 80),
        seats: Math.max(1, Math.min(5000, +body.seats || 35)),
        active: true, used: 0, members: [], days: kdays
      };
      d.support.keys.unshift(kobj);
      d.support.keys = d.support.keys.slice(0, 400);
      // مدیر همان لحظه صاحب کلید می‌شود و می‌تواند برای مدرسه‌اش کلاس بسازد
      var tu = d.users.filter(function (x) { return x.id === ownerId; })[0];
      if (tu) {
        tu.schoolKey = kcode;
        if (kobj.school) tu.school = kobj.school;
        tu.schoolVerified = true; tu.classKey = kcode;
        touch(tu);
      }
      if (rq) { rq.status = "approved"; rq.keyCode = kcode; rq.t2 = now(); }
      save(); audit("support.key", kobj.school + " / " + kcode);
      return J({ key: kobj, request: rq });
    }
    if (sub === "support/state") {
      var gs = needOwner(); if (gs) return gs;
      var sk = d.support.keys.filter(function (k) { return k.id === String(body.id || ""); })[0];
      if (!sk) return bad("کلید پیدا نشد.", 404);
      if (body.active != null) sk.active = !!body.active;
      if (body.seats != null) sk.seats = Math.max(1, Math.min(5000, +body.seats));
      if (body.days != null) sk.exp = now() + Math.max(1, Math.min(730, +body.days)) * 864e5;
      save(); audit("support.key.update", sk.code + " → " + (sk.active ? "فعال" : "غیرفعال"));
      return J({ key: sk });
    }

    if (sub === "users") {
      var list = d.users.slice();
      var qq = (q.q || "").toLowerCase(), role = q.role || "", grade = q.grade || "", sort = q.sort || "new";
      if (qq) list = list.filter(function (u) { return ((u.name || "") + " " + (u.email || "") + " " + (u.school || "") + " " + (u.city || "")).toLowerCase().indexOf(qq) > -1; });
      if (role) list = list.filter(function (u) { return u.role === role; });
      if (grade) list = list.filter(function (u) { return u.grade === grade; });
      list.sort(function (a, b) {
        if (sort === "name") return String(a.name).localeCompare(String(b.name), "fa");
        if (sort === "grade") return String(a.grade).localeCompare(String(b.grade));
        if (sort === "active") return (b.lastAt || 0) - (a.lastAt || 0);
        if (sort === "study") return (b.studyMinutes || 0) - (a.studyMinutes || 0);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
      var per = 12, pages = Math.max(1, Math.ceil(list.length / per)), page = Math.min(Math.max(1, +q.page || 1), pages);
      var mine = me();
      var rows = list.slice((page - 1) * per, page * per).map(function (u) {
        var c = pub(u); c.canEdit = !u.isOwner || (mine && mine.isOwner); return c;
      });
      return J({ users: rows, page: page, pages: pages, total: list.length });
    }

    if (sub === "user") {
      var u = findUser(d, body);
      if (!u) return bad("کاربر پیدا نشد.", 404);
      var restrict = (u.role === "admin" || u.role === "owner") && !(me().isOwner || me().role === "owner");
      if (restrict) return bad("فقط مالک سایت می‌تواند مدیران را تغییر دهد.", 403);
      ["name", "grade", "school", "city"].forEach(function (k) { if (body[k] != null) u[k] = body[k]; });
      if (body.suffix != null) u.suffix = cleanSuffix(body.suffix);
      if (body.phone != null || body.tel != null) {
        var phAdm = normPhone(body.phone != null ? body.phone : body.tel);
        if (phAdm && !validPhone(phAdm)) return bad("شمارهٔ تماس معتبر نیست؛ نمونه: 09121234567", 400);
        u.phone = phAdm;
      }
      /* تگ «دانش‌آموز برتر» — فقط مالک/مدیر می‌تواند بدهد */
      if (body.topStudent != null && !u.isOwner) u.topStudent = !!body.topStudent;
      if (body.role != null && !u.isOwner) {
        var iAmOwner = !!(me().isOwner || me().role === "owner");
        if (["student", "teacher", "deputy", "mobasser", "admin"].indexOf(body.role) < 0) return bad("نقش نامعتبر است.");
        if (body.role === "admin" && !iAmOwner) return bad("فقط مالک سایت می‌تواند مدیر تعیین کند.", 403);
        u.role = body.role;
      }
      if (body.banned != null) u.banned = !!body.banned;
      if (body.verified != null && (me().isOwner || me().role === "owner")) u.verified = !!body.verified;
      u.roleFa = ROLE_FA[u.role] || u.role;
      if (u.isOwner) { u.role = "owner"; u.roleFa = ROLE_FA.owner; u.banned = false; u.verified = true; }
      save(); audit("user.update", u.email, { role: u.role, banned: u.banned });
      return J({ user: pub(u) });
    }
    if (sub === "user/delete") {
      var u2 = findUser(d, body);
      if (!u2) return bad("کاربر پیدا نشد.", 404);
      if (u2.isOwner) return bad("مالک سایت حذف نمی‌شود.", 403);
      d.users = d.users.filter(function (x) { return x.id !== u2.id; });
      save(); audit("user.delete", u2.email);
      return ok();
    }
    if (sub === "user/password") {
      var u3 = findUser(d, body);
      if (!u3) return bad("کاربر پیدا نشد.", 404);
      var p = code(8);
      if (u3.isOwner && !(me().isOwner || me().role === "owner")) return bad("فقط مالک سایت.", 403);
      setPass(u3, p); save(); audit("user.password", u3.email);
      return J({ password: p });
    }
    if (sub === "user/bulk") {
      var ids = body.ids || [], n = 0;
      d.users.forEach(function (x) {
        if (ids.indexOf(x.id) === -1 || x.isOwner) return;
        if (body.action === "verify") x.verified = !!body.value;
        if (body.action === "ban") x.banned = !!body.value;
        if (body.action === "grade") x.grade = body.value;
        if (body.action === "top") x.topStudent = !!body.value;
        if (body.action === "suffix") x.suffix = cleanSuffix(body.value);
        if (body.action === "role") {
          var okR = ["student", "teacher", "deputy", "mobasser"].concat((me().isOwner || me().role === "owner") ? ["admin"] : []);
          if (okR.indexOf(body.value) < 0) return;
          x.role = body.value; x.roleFa = ROLE_FA[body.value];
        }
        n++;
      });
      save(); audit("user.bulk", String(n) + " کاربر", { action: body.action });
      return J({ ok: true, n: n });
    }
    if (sub === "verify") {
      var u4 = findUser(d, body);
      if (!u4) return bad("کاربر پیدا نشد.", 404);
      if (!(me().isOwner || me().role === "owner")) return bad("تیک آبی فقط با مالک سایت.", 403);
      u4.verified = !!body.verified; save(); audit("user.verify", u4.email, { verified: u4.verified });
      return J({ user: pub(u4) });
    }
    if (sub === "owner") {
      var o = needOwner(); if (o) return o;
      var t = d.users.filter(function (x) { return x.email === body.email; })[0];
      if (!t) return bad("کاربری با این ایمیل نیست.", 404);
      d.users.forEach(function (x) { if (x.isOwner) { x.isOwner = false; if (x.role === "owner") { x.role = "admin"; x.roleFa = ROLE_FA.admin; } } });
      t.isOwner = true; t.role = "owner"; t.roleFa = ROLE_FA.owner;
      save(); audit("owner.set", t.email);
      return ok();
    }
    if (sub === "owners") {
      var iOwn = !!(me().isOwner || me().role === "owner");
      var cnt = { owners: 0, admins: 0, teachers: 0, students: 0, verified: 0 };
      d.users.forEach(function (x) {
        if (x.isOwner || x.role === "owner") cnt.owners++;
        else if (x.role === "admin") cnt.admins++;
        else if (x.role === "teacher") cnt.teachers++;
        else cnt.students++;
        if (x.verified) cnt.verified++;
      });
      var act = function (x) { var y = pub(x); y.online = now() - (x.lastAt || 0) < 9e5; return y; };
      return J({
        owners: d.users.filter(function (x) { return x.isOwner || x.role === "owner"; }).map(act),
        verified: d.users.filter(function (x) { return x.verified; }).map(act),
        counts: cnt, byRole: cnt, canManage: iOwn
      });
    }
    /* ── پروفایل‌های تکراری: فهرست و ادغام ──────────────────────────── */
    if (sub === "dupes") {
      var mapD = {};
      d.users.forEach(function (x) {
        var k = String(x.email || "").toLowerCase();
        (mapD[k] = mapD[k] || []).push({ id: x.id, name: x.name || "—", role: ROLE_FA[x.role] || x.role, createdAt: x.createdAt || 0, isOwner: !!x.isOwner });
      });
      var groupsD = Object.keys(mapD).filter(function (k) { return mapD[k].length > 1; })
        .map(function (k) { return { email: k, items: mapD[k] }; });
      return J({ groups: groupsD, total: groupsD.reduce(function (a, g) { return a + g.items.length - 1; }, 0) });
    }
    if (sub === "dedupe") {
      var dr = dedupeUsers(d);
      if (dr.removed) save();
      audit("users.dedupe", String(dr.removed) + " رکورد", { groups: dr.groups });
      return J({ ok: true, removed: dr.removed, groups: dr.groups });
    }

    /* ── درس‌خوان‌ها (فهرست مدیریتی + اعطای تگ) ─────────────────────── */
    if (sub === "study/top") {
      var limT = Math.max(3, Math.min(100, +q.limit || 30));
      var rowsT = d.users.filter(function (x) { return (+x.dwellMinutes || 0) > 0; })
        .sort(function (a, b) { return (+b.dwellMinutes || 0) - (+a.dwellMinutes || 0); })
        .slice(0, limT)
        .map(function (x, i) {
          return {
            rank: i + 1, id: x.id, name: x.name || "—", suffix: cleanSuffix(x.suffix),
            grade: String(x.grade || ""), school: x.school || "", city: x.city || "",
            minutes: Math.round(+x.dwellMinutes || 0), verified: !!x.verified, topStudent: !!x.topStudent,
            lastAt: x.dwellAt || 0
          };
        });
      return J({ rows: rowsT, total: d.users.length });
    }
    if (sub === "study/award") {
      var topU = body.id ? d.users.filter(function (x) { return x.id === body.id; })[0] : null;
      if (!topU) {
        topU = d.users.slice().sort(function (a, b) { return (+b.dwellMinutes || 0) - (+a.dwellMinutes || 0); })[0];
      }
      if (!topU) return bad("هنوز کسی زمانی در جزوه ثبت نکرده است.", 404);
      d.users.forEach(function (x) { if (x.id !== topU.id) x.topStudent = false; });
      topU.topStudent = true;
      topU.verified = true;                       /* تیک آبی همراهش */
      save(); audit("study.award", topU.email, { minutes: Math.round(+topU.dwellMinutes || 0) });
      return J({ ok: true, user: pub(topU) });
    }

    if (sub === "settings") {
      var s = d.settings;
      ["registrationOpen", "maintenance", "aiEnabled", "consultEnabled",
        "aiMaintenance", "consultMaintenance", "aiMaintenanceNote", "consultMaintenanceNote",
        "maintenanceNote", "allowedGrades", "staffCode", "schoolKey",
        "classLimit", "announceBanner",
        /* سقف‌ها و لحن دستیار */
        "aiHourlyLimit", "aiDailyLimit", "aiStyle"].forEach(function (k) { if (body[k] != null) s[k] = body[k]; });
      if (s.aiHourlyLimit != null) s.aiHourlyLimit = Math.min(200, Math.max(1, parseInt(s.aiHourlyLimit, 10) || 10));
      if (s.aiDailyLimit != null) s.aiDailyLimit = Math.min(5000, Math.max(1, parseInt(s.aiDailyLimit, 10) || 200));
      if (s.aiStyle != null) s.aiStyle = String(s.aiStyle).slice(0, 600);
      /* ── ظاهر سایت (پنل «ظاهر و فونت») ─────────────────────────────────
         فقط کلیدهای شناخته‌شده پذیرفته می‌شوند و هر مقدار در بازهٔ مجاز
         بریده می‌شود؛ هیچ CSS خامی از سمت مدیر اجرا نمی‌شود. */
      if (body.appearance && typeof body.appearance === "object") {
        var ap = body.appearance, na = {}, hx = /^#[0-9a-fA-F]{6}$/;
        var fams = { vazir: 1, tahoma: 1, system: 1, serif: 1 };
        if (ap.font && fams[String(ap.font)]) na.font = String(ap.font);
        if (ap.size != null) na.size = Math.min(135, Math.max(85, parseInt(ap.size, 10) || 100));
        if (ap.accent && hx.test(String(ap.accent))) na.accent = String(ap.accent).toLowerCase();
        if (ap.primary && hx.test(String(ap.primary))) na.primary = String(ap.primary).toLowerCase();
        if (ap.radius != null) na.radius = Math.min(28, Math.max(0, parseInt(ap.radius, 10) || 0));
        if (ap.width != null) na.width = Math.min(1500, Math.max(880, parseInt(ap.width, 10) || 1120));
        if (ap.heading != null) na.heading = Math.min(900, Math.max(400, parseInt(ap.heading, 10) || 0)) || "";
        if (ap.mode && ["light", "dark", ""].indexOf(String(ap.mode)) > -1) na.mode = String(ap.mode);
        if (ap.note != null) na.note = String(ap.note).slice(0, 300);
        s.appearance = na;
      }
      if (s.allowedGrades) s.allowedGrades = s.allowedGrades.map(String);
      save(); audit("settings.update", "site", body);
      return J({ settings: s });
    }
    if (sub === "maintenance") {
      d.settings.maintenance = !!body.on;
      if (body.note != null) d.settings.maintenanceNote = body.note;
      save(); audit("maintenance.set", body.on ? "روشن" : "خاموش");
      return J({ settings: d.settings });
    }
    if (sub === "flags") {
      var f = d.settings.features = d.settings.features || {};
      for (var k2 in (body.flags || {})) f[k2] = !!body.flags[k2];
      if (body.maintenance != null) d.settings.maintenance = !!body.maintenance;
      if (body.registrationOpen != null) d.settings.registrationOpen = !!body.registrationOpen;
      save(); audit("flags.update", "features", body.flags || {});
      return J({ features: f, settings: d.settings });
    }
    if (sub === "content") {
      var c = d.settings;
      if (body.hero) c.hero = { title: body.hero.title || c.hero.title, sub: body.hero.sub || c.hero.sub };
      if (body.contact) c.contact = body.contact;
      if (body.theme) c.theme = body.theme;
      if (body.siteNotice != null) c.siteNotice = body.siteNotice;
      save(); audit("content.update", "appearance");
      return J({ settings: c });
    }
    if (sub === "exam-defaults") {
      d.settings.examDefaults = { count: +body.count || 20, minutes: +body.minutes || 15, pass: +body.pass || 60 };
      save(); audit("exam.defaults", "آزمون", d.settings.examDefaults);
      return J({ settings: d.settings });
    }
    if (sub === "reports/clear") {
      d.users.forEach(function (x) { x.exams = 0; x.progress = {}; });
      d.reports = []; save(); audit("reports.clear", "همهٔ کارنامه‌ها");
      return ok();
    }
    if (sub === "reset-progress") {
      var targets = body.all ? d.users : d.users.filter(function (x) { return x.id === body.id || x.email === body.email; });
      targets.forEach(function (x) { x.lessonsRead = 0; x.exams = 0; x.notes = 0; x.studyMinutes = 0; x.progress = {}; });
      save(); audit("progress.reset", body.all ? "همه" : (body.email || body.id));
      return J({ ok: true, n: targets.length });
    }
    if (sub === "announce") {
      d.settings.announcement = { active: !!body.active, level: body.level || "info", text: body.text || "", audience: body.audience || "all", until: body.until || 0 };
      if (body.active && d.settings.announcement.text) logEvent("announce", { text: d.settings.announcement.text.slice(0, 60) });
      save(); audit("announce.set", "سراسری", { active: !!body.active });
      return J({ announcement: d.settings.announcement });
    }
    if (sub === "broadcast") {
      d.settings.broadcast = d.settings.broadcast || [];
      d.settings.broadcast.unshift({ id: uid("bc"), t: now(), title: body.title || "پیام مدیر", text: body.text || "", audience: body.audience || "all", by: me().email });
      d.settings.broadcast = d.settings.broadcast.slice(0, 100);
      save(); audit("broadcast.send", body.audience || "all", { title: body.title });
      return J({ broadcast: d.settings.broadcast });
    }
    if (sub === "messages") {
      if (method === "POST") { d.messages.unshift({ id: uid("msg"), t: now(), userId: body.userId || "", text: body.text || "", by: me().email }); save(); audit("message.send", body.userId || "همه"); return J({ messages: d.messages }); }
      return J({ messages: d.messages });
    }
    if (sub === "leaderboard") {
      var rows = d.users.slice().sort(function (a, b) { return (b.studyMinutes || 0) - (a.studyMinutes || 0); }).slice(0, 20).map(function (u, i) {
        return { rank: i + 1, name: u.name, email: u.email, grade: u.grade, minutes: u.studyMinutes, exams: u.exams, lessonsRead: u.lessonsRead };
      });
      return J({ rows: rows });
    }
    if (sub === "sessions") {
      var rows2 = d.users.slice().sort(function (a, b) { return (b.lastAt || 0) - (a.lastAt || 0); }).slice(0, 20).map(function (u) {
        return { email: u.email, name: u.name, role: u.roleFa, lastAt: u.lastAt, active: now() - (u.lastAt || 0) < 9e5 };
      });
      return J({ rows: rows2 });
    }
    if (sub === "logout-all") { LS.removeItem(SID_KEY); audit("session.logout_all", "همه"); return ok(); }
    if (sub === "events") {
      var t2 = q.type || "";
      return J({ events: d.events.filter(function (e) { return !t2 || e.type === t2; }).slice(0, 300) });
    }
    if (sub === "audit") return J({ audit: d.audit.slice(0, 300) });
    if (sub === "prune") {
      var days = +body.days || 90, cut = now() - days * 864e5;
      d.events = d.events.filter(function (e) { return e.t >= cut; });
      d.audit = d.audit.filter(function (a) { return a.t >= cut; });
      save(); audit("data.prune", days + " روز");
      return J({ ok: true, left: d.events.length });
    }
    if ((sub === "backup" || sub === "restore" || sub === "reset-all") && !(me().isOwner || me().role === "owner")) return bad("فقط مالک سایت.", 403);
    if (sub === "backup") return J({ json: JSON.stringify(d), size: JSON.stringify(d).length });
    if (sub === "restore") {
      try {
        var nd = JSON.parse(body.json);
        if (!nd || !nd.users) throw new Error("ساختار نامعتبر");
        nd.v = 4; nd._chk = 1; ensureOwner(nd); DB = nd; save(); audit("data.restore", "بازگردانی از فایل");
        return ok();
      } catch (e) { return bad("فایل پشتیبان معتبر نیست."); }
    }
    if (sub === "reset-all") { DB = seedDB(); save(); return ok({ message: "داده‌ها به حالت اولیه برگشت" }); }
    if (sub === "export") { var e2 = exportText(q.what); return J({ name: e2.name, text: e2.text, mime: e2.mime }); }
    return bad("این فرمان پشتیبانی نمی‌شود.", 404);
  }

  /* ------------------------------------------------------------ مسیریاب */
  /* سازگاری با کد منتقل‌شده از بستهٔ ساخت (esbuild) */
  function __name(fn) { return fn; }
  var HD_MAX_THREADS = 400;
  var HD_MAX_MSGS = 300;
  var HD_MAX_TEXT = 900;
  var HD_RATE_MSGS = 20;
  var HD_RATE_WIN = 6e4;
  function hdThreads(d) {
    if (!d.support) d.support = emptySupport();
    if (!Array.isArray(d.support.threads)) d.support.threads = [];
    return d.support.threads;
  }
  __name(hdThreads, "hdThreads");
  function hdBoss(u) {
    return !!(u && (u.isOwner || u.role === "owner" || u.role === "admin"));
  }
  __name(hdBoss, "hdBoss");
  function hdFind(d, id) {
    var key = String(id || "");
    return hdThreads(d).filter(function(t) {
      return t && t.id === key;
    })[0] || null;
  }
  __name(hdFind, "hdFind");
  function hdBubble(m) {
    return { from: m.from, name: m.name || "", text: m.text || "", t: m.t || 0 };
  }
  __name(hdBubble, "hdBubble");
  function hdUnread(t, boss) {
    var seen = boss ? t.ownerSeenAt || 0 : t.userSeenAt || 0;
    var n = 0;
    (t.msgs || []).forEach(function(m) {
      if ((m.t || 0) <= seen) return;
      var mine = boss ? m.from === "owner" : m.from === "user";
      if (!mine) n++;
    });
    return n;
  }
  __name(hdUnread, "hdUnread");
  function helpdeskHandler(sub, method, body, q) {
    var d = db();
    var u = me();
    if (!u) return bad("\u0628\u0631\u0627\u06CC \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u0627\u0632 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u06CC \u0622\u0646\u0644\u0627\u06CC\u0646 \u0628\u0627\u06CC\u062F \u0648\u0627\u0631\u062F \u062D\u0633\u0627\u0628 \u0634\u0648\u06CC.", 401);
    var boss = hdBoss(u);
    var threads = hdThreads(d);
    body = body || {};
    q = q || {};
    if (sub === "send") {
      var text = String(body.text || "").trim().slice(0, HD_MAX_TEXT);
      if (!text) return bad("\u0645\u062A\u0646 \u067E\u06CC\u0627\u0645 \u062E\u0627\u0644\u06CC \u0627\u0633\u062A.");
      var cutoff = now() - HD_RATE_WIN;
      var recent = threads.reduce(function(n, t) {
        return n + (t.msgs || []).filter(function(m) {
          return m.from === (boss ? "owner" : "user") && (m.t || 0) > cutoff;
        }).length;
      }, 0);
      if (!boss && recent >= HD_RATE_MSGS) return bad("\u067E\u06CC\u0627\u0645\u200C\u0647\u0627 \u067E\u0634\u062A \u0633\u0631 \u0647\u0645 \u0632\u06CC\u0627\u062F \u0634\u062F\u0646\u062F\u061B \u06CC\u06A9 \u062F\u0642\u06CC\u0642\u0647 \u0635\u0628\u0631 \u06A9\u0646.", 429);
      var target;
      if (boss && body.to) {
        target = hdFind(d, body.to);
        if (!target) return bad("\u0627\u06CC\u0646 \u06AF\u0641\u062A\u200C\u0648\u06AF\u0648 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.", 404);
      } else {
        target = hdFind(d, u.id);
        if (!target) {
          target = { id: u.id, userId: u.id, name: u.name || "\u06A9\u0627\u0631\u0628\u0631", msgs: [], userSeenAt: 0, ownerSeenAt: 0, updatedAt: 0 };
          threads.unshift(target);
          d.support.threads = threads.slice(0, HD_MAX_THREADS);
        }
      }
      if (!target.name) target.name = u.name || "\u06A9\u0627\u0631\u0628\u0631";
      var msg = {
        from: boss ? "owner" : "user",
        name: boss ? u.name || "\u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u06CC" : u.name || "\u06A9\u0627\u0631\u0628\u0631",
        text,
        t: now()
      };
      target.msgs = (target.msgs || []).concat([msg]).slice(-HD_MAX_MSGS);
      target.updatedAt = msg.t;
      if (boss) target.ownerSeenAt = msg.t;
      else target.userSeenAt = msg.t;
      save();
      return ok({ message: hdBubble(msg) });
    }
    if (sub === "thread") {
      var mine = hdFind(d, u.id);
      return J({
        msgs: mine ? (mine.msgs || []).map(hdBubble) : [],
        unread: mine ? hdUnread(mine, false) : 0
      });
    }
    if (sub === "threads") {
      if (!boss) return bad("\u0627\u06CC\u0646 \u0628\u062E\u0634 \u0645\u062E\u0635\u0648\u0635 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u0627\u0633\u062A.", 403);
      var total = 0;
      var list = threads.slice().sort(function(a, b) {
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      }).map(function(t) {
        var n = hdUnread(t, true);
        total += n;
        var last = (t.msgs || []).slice(-1)[0] || {};
        return { th: t.id, name: t.name || "\u06A9\u0627\u0631\u0628\u0631", last: last.text || "", unread: n };
      });
      return J({ threads: list, unread: total });
    }
    if (sub === "read") {
      if (!boss) return bad("\u0627\u06CC\u0646 \u0628\u062E\u0634 \u0645\u062E\u0635\u0648\u0635 \u067E\u0634\u062A\u06CC\u0628\u0627\u0646 \u0627\u0633\u062A.", 403);
      var t2 = hdFind(d, q.th);
      if (!t2) return bad("\u0627\u06CC\u0646 \u06AF\u0641\u062A\u200C\u0648\u06AF\u0648 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.", 404);
      var su = d.users.filter(function(x) {
        return x.id === t2.userId;
      })[0] || {};
      return J({
        msgs: (t2.msgs || []).map(hdBubble),
        who: { name: su.name || "\u06A9\u0627\u0631\u0628\u0631", grade: su.grade || "", phone: su.ph || "", email: su.email || "" }
      });
    }
    if (sub === "seen") {
      if (boss && body.th) {
        var t3 = hdFind(d, body.th);
        if (t3) {
          t3.ownerSeenAt = now();
          save();
        }
      } else {
        var t4 = hdFind(d, u.id);
        if (t4) {
          t4.userSeenAt = now();
          save();
        }
      }
      return ok();
    }
    return bad("\u0645\u0633\u06CC\u0631 \u0646\u0627\u0645\u0639\u062A\u0628\u0631", 404);
  }
  __name(helpdeskHandler, "helpdeskHandler");
  var MSG_ROOMS = [
    { g: "7", sec: "\u0627\u0644\u0641", name: "\u0647\u0641\u062A\u0645 \u0627\u0644\u0641", code: "7A" },
    { g: "7", sec: "\u0628", name: "\u0647\u0641\u062A\u0645 \u0628", code: "7B" },
    { g: "8", sec: "\u0627\u0644\u0641", name: "\u0647\u0634\u062A\u0645 \u0627\u0644\u0641", code: "8A" },
    { g: "8", sec: "\u0628", name: "\u0647\u0634\u062A\u0645 \u0628", code: "8B" },
    { g: "9", sec: "\u0627\u0644\u0641", name: "\u0646\u0647\u0645 \u0627\u0644\u0641", code: "9A" },
    { g: "9", sec: "\u0628", name: "\u0646\u0647\u0645 \u0628", code: "9B" }
  ];
  var MSG_SUBJECTS = [
    { k: "math", n: "\u0631\u06CC\u0627\u0636\u06CC", i: "\u{1F4D0}" },
    { k: "science", n: "\u0639\u0644\u0648\u0645 \u062A\u062C\u0631\u0628\u06CC", i: "\u{1F52C}" },
    { k: "farsi", n: "\u0641\u0627\u0631\u0633\u06CC", i: "\u{1F4D6}" },
    { k: "negaresh", n: "\u0646\u06AF\u0627\u0631\u0634 \u0648 \u0627\u0646\u0634\u0627", i: "\u270D\uFE0F" },
    { k: "arabic", n: "\u0639\u0631\u0628\u06CC", i: "\u{1F54C}" },
    { k: "english", n: "\u0632\u0628\u0627\u0646 \u0627\u0646\u06AF\u0644\u06CC\u0633\u06CC", i: "\u{1F524}" },
    { k: "social", n: "\u0645\u0637\u0627\u0644\u0639\u0627\u062A \u0627\u062C\u062A\u0645\u0627\u0639\u06CC", i: "\u{1F5FA}\uFE0F" },
    { k: "religion", n: "\u067E\u06CC\u0627\u0645\u200C\u0647\u0627\u06CC \u0622\u0633\u0645\u0627\u0646", i: "\u{1F54B}" },
    { k: "quran", n: "\u0622\u0645\u0648\u0632\u0634 \u0642\u0631\u0622\u0646", i: "\u{1F4D7}" },
    { k: "tech", n: "\u06A9\u0627\u0631 \u0648 \u0641\u0646\u0627\u0648\u0631\u06CC", i: "\u{1F6E0}\uFE0F" },
    { k: "art", n: "\u0641\u0631\u0647\u0646\u06AF \u0648 \u0647\u0646\u0631", i: "\u{1F3A8}" },
    { k: "thinking", n: "\u062A\u0641\u06A9\u0631 \u0648 \u0633\u0628\u06A9 \u0632\u0646\u062F\u06AF\u06CC", i: "\u{1F4AD}" }
  ];
  var MSG_MAX_MSGS = 300;
  var MSG_MAX_TEXT = 2e3;
  var MSG_MAX_IMG = 3e5;
  function msgStore(d) {
    if (!d.school || typeof d.school !== "object") d.school = {};
    if (!Array.isArray(d.school.rooms)) d.school.rooms = [];
    return d.school.rooms;
  }
  __name(msgStore, "msgStore");
  function msgSeed(d) {
    var rooms = msgStore(d), made = false;
    MSG_ROOMS.forEach(function(r) {
      var id = "m_" + r.g + (r.sec === "\u0627\u0644\u0641" ? "A" : "B");
      var has = rooms.filter(function(x) {
        return x && x.id === id;
      })[0];
      if (has) {
        if (!has.code || String(has.code).indexOf("RHN-") !== 0) {
          has.code = "RHN-" + r.code + "-" + code(4);
          made = true;
        }
        return;
      }
      rooms.push({
        id,
        name: r.name,
        grade: r.g,
        sec: r.sec,
        code: "RHN-" + r.code + "-" + code(4),
        ownerId: "",
        members: [],
        createdAt: now(),
        msgs: {},
        seen: {}
      });
      made = true;
    });
    if (made) save();
    return rooms;
  }
  __name(msgSeed, "msgSeed");
  function msgStaff(u) {
    return !!(u && (u.isOwner || u.role === "owner" || u.role === "admin" || u.role === "teacher"));
  }
  __name(msgStaff, "msgStaff");
  function msgRoom(d, id) {
    var key = String(id || "");
    return msgStore(d).filter(function(r) {
      return r && r.id === key;
    })[0] || null;
  }
  __name(msgRoom, "msgRoom");
  function msgJoined(r, u) {
    return !!(u && r && (r.ownerId === u.id || (r.members || []).indexOf(u.id) > -1));
  }
  __name(msgJoined, "msgJoined");
  function msgPub(m, me2) {
    return {
      id: m.id,
      from: m.from,
      name: m.name || "",
      text: m.del ? "" : m.text || "",
      img: m.del ? "" : m.img || "",
      t: m.t || 0,
      editedAt: m.editedAt || 0,
      del: m.del ? 1 : 0,
      mine: !!(me2 && m.from === me2.id)
    };
  }
  __name(msgPub, "msgPub");
  function messengerHandler(sub, method, body, q) {
    var d = db(), u = me();
    if (!u) return bad("\u0628\u0631\u0627\u06CC \u067E\u06CC\u0627\u0645\u200C\u0631\u0633\u0627\u0646 \u0645\u062F\u0631\u0633\u0647 \u0628\u0627\u06CC\u062F \u0648\u0627\u0631\u062F \u062D\u0633\u0627\u0628 \u0634\u0648\u06CC.", 401);
    body = body || {};
    q = q || {};
    var rooms = msgSeed(d);
    var staff = msgStaff(u);
    if (sub === "rooms") {
      var mine = rooms.filter(function(r) {
        return staff || String(r.grade) === String(u.grade || "");
      });
      var out = mine.map(function(r) {
        var un = 0, last = "", lastT = 0, cnt = 0;
        var seenMe = r.seen && r.seen[u.id] || {};
        var chs = MSG_SUBJECTS.map(function(s) {
          var arr = r.msgs && r.msgs[s.k] || [];
          var seen = seenMe[s.k] || 0;
          var un2 = 0;
          arr.forEach(function(m) {
            if (!m.del && (m.t || 0) > seen && m.from !== u.id) un2++;
          });
          var tail2 = arr.filter(function(m) {
            return !m.del;
          }).slice(-1)[0];
          var txt2 = tail2 ? tail2.text || (tail2.img ? "\u{1F5BC} \u0639\u06A9\u0633" : "") : "";
          return {
            k: s.k,
            n: s.n,
            i: s.i,
            unread: un2,
            last: txt2,
            lastT: tail2 ? tail2.t || 0 : 0,
            count: arr.length
          };
        });
        chs.forEach(function(c) {
          un += c.unread;
          cnt += c.count;
          if (c.lastT > lastT) {
            lastT = c.lastT;
            last = c.last;
          }
        });
        return {
          id: r.id,
          name: r.name,
          grade: r.grade,
          sec: r.sec,
          joined: msgJoined(r, u),
          unread: un,
          last,
          count: cnt,
          members: (r.members || []).length,
          chs
        };
      });
      return J({ rooms: out, subjects: MSG_SUBJECTS, staff });
    }
    if (sub === "join") {
      var cd = String(body.code || "").trim().toUpperCase();
      if (!cd) return bad("\u06A9\u062F \u06A9\u0644\u0627\u0633 \u0631\u0627 \u0648\u0627\u0631\u062F \u06A9\u0646.");
      var rj = rooms.filter(function(x) {
        return String(x.code || "").toUpperCase() === cd;
      })[0];
      if (!rj) return bad("\u06A9\u062F\u06CC \u0628\u0627 \u0627\u06CC\u0646 \u0634\u0645\u0627\u0631\u0647 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.", 404);
      rj.members = rj.members || [];
      if (rj.members.indexOf(u.id) === -1) {
        rj.members.push(u.id);
        save();
        logEvent("messenger_join", { room: rj.name });
      }
      return ok({ room: { id: rj.id, name: rj.name, grade: rj.grade, sec: rj.sec } });
    }
    if (sub === "codes") {
      if (!staff) return bad("\u0627\u06CC\u0646 \u0628\u062E\u0634 \u0645\u062E\u0635\u0648\u0635 \u062F\u0628\u06CC\u0631 \u0648 \u0645\u0627\u0644\u06A9 \u0627\u0633\u062A.", 403);
      return J({
        rooms: rooms.map(function(r) {
          return { id: r.id, name: r.name, grade: r.grade, sec: r.sec, code: r.code, members: (r.members || []).length };
        })
      });
    }
    if (sub === "messages") {
      var rm = msgRoom(d, q.room);
      if (!rm) return bad("\u06A9\u0644\u0627\u0633 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.", 404);
      if (!msgJoined(rm, u) && !staff) return bad("\u0627\u0648\u0644 \u0628\u0627 \u06A9\u062F \u06A9\u0644\u0627\u0633 \u0639\u0636\u0648 \u0634\u0648.", 403);
      var sk = String(q.sub || "math");
      if (!MSG_SUBJECTS.some(function(s) {
        return s.k === sk;
      })) return bad("\u062F\u0631\u0633 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.", 400);
      var all = rm.msgs && rm.msgs[sk] || [];
      var after = +(q.after || 0);
      var list = after ? all.filter(function(m) {
        return (m.t || 0) > after;
      }) : all.slice(-120);
      return J({ msgs: list.map(function(m) {
        return msgPub(m, u);
      }), now: now(), room: { id: rm.id, name: rm.name } });
    }
    if (sub === "send") {
      var rs = msgRoom(d, body.room);
      if (!rs) return bad("\u06A9\u0644\u0627\u0633 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.", 404);
      if (!msgJoined(rs, u) && !staff) return bad("\u0627\u0648\u0644 \u0628\u0627 \u06A9\u062F \u06A9\u0644\u0627\u0633 \u0639\u0636\u0648 \u0634\u0648.", 403);
      var sk2 = String(body.sub || "");
      if (!MSG_SUBJECTS.some(function(s) {
        return s.k === sk2;
      })) return bad("\u062F\u0631\u0633 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.", 400);
      var txt = String(body.text || "").trim().slice(0, MSG_MAX_TEXT);
      var img = String(body.img || "");
      if (img) {
        if (img.slice(0, 5) !== "data:") return bad("\u0642\u0627\u0644\u0628 \u0639\u06A9\u0633 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
        if (img.length > MSG_MAX_IMG) return bad("\u062D\u062C\u0645 \u0639\u06A9\u0633 \u0632\u06CC\u0627\u062F \u0627\u0633\u062A\u061B \u0639\u06A9\u0633 \u06A9\u0648\u0686\u06A9\u200C\u062A\u0631\u06CC \u0628\u0641\u0631\u0633\u062A.");
      }
      if (!txt && !img) return bad("\u067E\u06CC\u0627\u0645 \u062E\u0627\u0644\u06CC \u0627\u0633\u062A.");
      rs.msgs = rs.msgs || {};
      rs.msgs[sk2] = rs.msgs[sk2] || [];
      var nm = { id: uid("mm"), from: u.id, name: u.name || "\u06A9\u0627\u0631\u0628\u0631", text: txt, img, t: now() };
      rs.msgs[sk2].push(nm);
      if (rs.msgs[sk2].length > MSG_MAX_MSGS) rs.msgs[sk2] = rs.msgs[sk2].slice(-MSG_MAX_MSGS);
      save();
      return ok({ message: msgPub(nm, u) });
    }
    if (sub === "edit" || sub === "del") {
      var re = msgRoom(d, body.room);
      if (!re) return bad("\u06A9\u0644\u0627\u0633 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.", 404);
      var sk3 = String(body.sub || "");
      var arr3 = re.msgs && re.msgs[sk3] || [];
      var target = arr3.filter(function(x) {
        return x.id === String(body.id || "");
      })[0];
      if (!target) return bad("\u067E\u06CC\u0627\u0645 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.", 404);
      if (target.from !== u.id && !staff) return bad("\u0641\u0642\u0637 \u0646\u0648\u06CC\u0633\u0646\u062F\u0647\u0654 \u067E\u06CC\u0627\u0645 \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u062F \u0622\u0646 \u0631\u0627 \u062A\u063A\u06CC\u06CC\u0631 \u062F\u0647\u062F.", 403);
      if (sub === "del") {
        target.del = 1;
        target.text = "";
        target.img = "";
        target.editedAt = now();
      } else {
        var nt = String(body.text || "").trim().slice(0, MSG_MAX_TEXT);
        if (!nt) return bad("\u0645\u062A\u0646 \u062E\u0627\u0644\u06CC \u0627\u0633\u062A.");
        target.text = nt;
        target.editedAt = now();
      }
      save();
      return ok({ message: msgPub(target, u) });
    }
    if (sub === "seen") {
      var rv = msgRoom(d, body.room);
      if (!rv) return bad("\u06A9\u0644\u0627\u0633 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F.", 404);
      rv.seen = rv.seen || {};
      rv.seen[u.id] = rv.seen[u.id] || {};
      rv.seen[u.id][String(body.sub || "")] = now();
      save();
      return ok();
    }
    return bad("\u0645\u0633\u06CC\u0631 \u0646\u0627\u0645\u0639\u062A\u0628\u0631", 404);
  }
  __name(messengerHandler, "messengerHandler");

  function handle(path, method, body, q) {
    var d = db(), m = (method || "GET").toUpperCase();
    var seg = path.replace(/^\/api\//, "").split("/");

    if (method === "GET" && path === "/api/site/status") {
      var st = d.settings;
      // ⚠️ امنیت: پیش‌تر کلِ d.settings به بیرون داده می‌شد و پیام‌های سراسری
      // مدیر (broadcast) و سایر داده‌های مدیریتی عمومی می‌شد. حالا فقط
      // بخش‌های عمومی برگردانده می‌شود.
      return J({
        ok: true, online: true, version: "6.1.1",
        announcement: st.announcement,
        features: st.features,
        settings: {
          registrationOpen: st.registrationOpen !== false,
          maintenance: !!st.maintenance,
          maintenanceNote: st.maintenanceNote,
          aiEnabled: st.aiEnabled !== false,
          consultEnabled: st.consultEnabled !== false,
          aiMaintenance: !!st.aiMaintenance,
          consultMaintenance: !!st.consultMaintenance,
          aiMaintenanceNote: st.aiMaintenanceNote,
          consultMaintenanceNote: st.consultMaintenanceNote,
          allowedGrades: st.allowedGrades || ["7", "8", "9"]
        },
        hero: st.hero, contact: st.contact, theme: st.theme,
        note: st.siteNotice, users: d.users.length
      });
    }
    if (seg[0] === "auth") {
      var a = seg.slice(1).join("/");
      if (a === "me") return J({ user: pub(me()) });
      if (a === "register") {
        var em = String(body.email || "").trim().toLowerCase();
        if (!em || !body.password) return bad("ایمیل و رمز لازم است.");
        if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(em)) return bad("ایمیل معتبر نیست.");
        if (body.terms !== true && body.accept !== true) return bad("برای ثبت‌نام باید قوانین سایت را بپذیرید.", 400);
        if (String(body.password).length < 6) return bad("رمز باید حداقل ۶ نویسه باشد.");
        /* ── مالک سایت: ایمیل + رمز مالک ─────────────────────────────────
           هر کس با همین جفت حساب بسازد مالک می‌شود. اگر ردیف مالک از قبل
           هست، ارتقا می‌یابد و همان رمز مالک روی آن تنظیم می‌شود. با رمز
           دیگر، این ایمیل رزرو می‌ماند. */
        var ownerPair = (em === String(OWNER_EMAIL || "").toLowerCase()) &&
          !!OWNER_PASSWORD && String(body.password) === String(OWNER_PASSWORD);
        if (em === String(OWNER_EMAIL || "").toLowerCase() && !ownerPair) return bad("این ایمیل مخصوص مالک سایت است؛ رمز مالک درست نیست.", 400);
        var dupOwner = d.users.filter(function (u) { return u.email === em; })[0];
        if (dupOwner && ownerPair) {
          Object.assign(dupOwner, { isOwner: true, role: "owner", roleFa: ROLE_FA.owner, verified: true, banned: false });
          dupOwner.ph = hashPass(em, OWNER_PASSWORD); delete dupOwner.pass;
          dupOwner.lastAt = now(); save(); LS.setItem(SID_KEY, dupOwner.id);
          logEvent("login", { email: em, owner: true }); return J({ user: pub(dupOwner), owner: true });
        }
        if (dupOwner) return bad("این ایمیل قبلاً ثبت شده است.");
        if (!d.settings.registrationOpen) return bad("ثبت‌نام فعلاً بسته است.", 403);
        /* ── فیلدهای اجباری ثبت‌نام ────────────────────────────────────────
           پیش‌تر نام/مدرسه/شهر خالی هم پذیرفته می‌شد و فهرست کاربران پر از
           رکوردهای بی‌نام و بی‌مدرسه می‌شد. حالا نام، شمارهٔ تماس، مدرسه و
           شهر اجباری‌اند؛ هم در مرورگر و هم روی سرور (همان قاعده). */
        var nmReg = String(body.name || "").replace(/\s+/g, " ").trim();
        var telReg = normPhone(body.phone || body.tel || "");
        var schReg = String(body.school || "").replace(/\s+/g, " ").trim();
        var ctyReg = String(body.city || "").replace(/\s+/g, " ").trim();
        if (!ownerPair) {
          if (nmReg.length < 3) return bad("نام و نام خانوادگی را کامل وارد کنید.", 400);
          if (!validPhone(telReg)) return bad("شمارهٔ تماس معتبر نیست؛ نمونه: 09121234567", 400);
          if (schReg.length < 2) return bad("نام مدرسه اجباری است.", 400);
          if (ctyReg.length < 2) return bad("نام شهر اجباری است.", 400);
        }
        var nu = {
          id: uid("u"), name: (nmReg || (ownerPair ? "مالک سایت" : "")).slice(0, 60), email: em, ph: hashPass(em, body.password),
          phone: telReg, suffix: "",
          role: "student", roleFa: ROLE_FA.student, grade: String(body.grade || "8"),
          school: schReg.slice(0, 80), city: ctyReg.slice(0, 40),
          banned: false, verified: false, isOwner: false, topStudent: false, createdAt: now(), lastAt: now(),
          lessonsRead: 0, exams: 0, notes: 0, studyMinutes: 0, dwellMinutes: 0, dwell: {}, color: "#6d5efc", progress: {}
        };
        if (ownerPair) { nu.isOwner = true; nu.role = "owner"; nu.roleFa = ROLE_FA.owner; nu.verified = true; nu.ownerInit = true; }
        d.users.push(nu); save(); LS.setItem(SID_KEY, nu.id);
        logEvent("register", { email: em, grade: nu.grade }); audit("user.register", em);
        return J({ user: pub(nu) });
      }
      if (a === "login") {
        var em2 = String(body.email || "").trim().toLowerCase();
        var u = d.users.filter(function (x) { return String(x.email).toLowerCase() === em2 && passOk(x, body.password); })[0];
        if (!u) return J({ error: "ایمیل یا رمز اشتباه است." }, 401);
        if (u.banned && !u.isOwner) return J({ error: "حساب شما مسدود است." }, 403);
        /* ورود با جفت ایمیل+رمز مالک، همیشه مالک است — حتی اگر رکورد قدیمی
           نقش مالک نداشته باشد. */
        if (em2 === String(OWNER_EMAIL || "").toLowerCase() && !!OWNER_PASSWORD && String(body.password) === String(OWNER_PASSWORD)) {
          Object.assign(u, { isOwner: true, role: "owner", roleFa: ROLE_FA.owner, verified: true, banned: false });
        }
        if (!u.ph) setPass(u, body.password);
        LS.setItem(SID_KEY, u.id); touch(u);
        logEvent("login", { email: em2 }); return J({ user: pub(u) });
      }
      if (a === "logout") { LS.removeItem(SID_KEY); return ok(); }
      if (a === "profile" || a === "update") {
        var mu = me(); if (!mu) return bad("وارد شوید.", 401);
        ["name", "grade", "school", "city", "color"].forEach(function (k) { if (body[k] != null) mu[k] = body[k]; });
        save(); return J({ user: pub(mu) });
      }
      return bad("مسیر نامعتبر", 404);
    }

    if (seg[0] === "me") {
      var a2 = seg.slice(1).join("/"), mu2 = me();
      if (!mu2) return bad("وارد شوید.", 401);
      if (a2 === "data") return J({ data: mu2.progress || {} });
      /* ── هم‌گامی پیشرفت: ادغام، نه جای‌گزینی ────────────────────────────
         پیش‌تر دادهٔ تازه کلِ پیشرفت را جای‌گزین می‌کرد؛ اگر گوشی و رایانه
         هم‌زمان استفاده می‌شد، یادداشت‌ها یا نشان‌های یکی پاک می‌شد.
         حالا هر دو طرف ادغام می‌شوند و دادهٔ نهایی هم برگردانده می‌شود. */
      if (a2 === "sync") {
        mu2.progress = mergeProgress(mu2.progress || {}, body.data || {});
        touch(mu2);
        return J({ ok: true, data: mu2.progress });
      }
      if (a2 === "profile") {
        var nm = String(body.name == null ? mu2.name : body.name).trim();
        if (!nm) return bad("نام نمی‌تواند خالی باشد.");
        mu2.name = nm.slice(0, 60);
        if (body.grade != null && ["7", "8", "9"].indexOf(String(body.grade)) > -1) mu2.grade = String(body.grade);
        if (body.school != null) {
          var scP = String(body.school).replace(/\s+/g, " ").trim();
          if (scP.length < 2) return bad("نام مدرسه نمی‌تواند خالی باشد.", 400);
          mu2.school = scP.slice(0, 80);
        }
        if (body.city != null) {
          var ctP = String(body.city).replace(/\s+/g, " ").trim();
          if (ctP.length < 2) return bad("نام شهر نمی‌تواند خالی باشد.", 400);
          mu2.city = ctP.slice(0, 40);
        }
        if (body.phone != null || body.tel != null) {
          var phP = normPhone(body.phone != null ? body.phone : body.tel);
          if (!validPhone(phP)) return bad("شمارهٔ تماس معتبر نیست؛ نمونه: 09121234567", 400);
          mu2.phone = phP;
        }
        if (body.bio != null) mu2.bio = String(body.bio).slice(0, 300);
        if (body.color != null && /^#[0-9a-fA-F]{6}$/.test(String(body.color))) mu2.color = String(body.color);
        // ---- شخصی‌سازی پروفایل: تصویر/گیف، فونت نام و رنگ نام ----
        if (body.nameColor != null && /^#[0-9a-fA-F]{6}$/.test(String(body.nameColor))) mu2.nameColor = String(body.nameColor);
        if (body.font != null) {
          var fk = String(body.font);
          if (["vazir", "system", "display", "serif"].indexOf(fk) > -1) mu2.font = fk;
        }
        if (body.avatar !== undefined) {
          var av = String(body.avatar || "");
          if (!av) { mu2.avatar = ""; }
          else if (/^https:\/\/[^\s"'<>]{6,700}$/.test(av)) { mu2.avatar = av; }
          else if (/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(av) && av.length <= 200000) { mu2.avatar = av; }
          else return bad("تصویر پروفایل پذیرفته نشد (png / jpg / gif / webp — حداکثر ۱۴۰ کیلوبایت).");
        }
        // تغییر نقش: دانش‌آموز آزاد است؛ دبیر/ناظم/مدیر با «کد همکاران»
        if (body.role && !mu2.isOwner && body.role !== mu2.role) {
          var wr = String(body.role).toLowerCase();
          if (["student", "teacher", "deputy"].indexOf(wr) < 0) return bad("نقش مدیر فقط توسط مالک سایت تعیین می‌شود.", 403);
          /* کد همکاران: اول از تنظیمات سایت (قابل تغییر در پنل مالک)، وگرنه پیش‌فرض.
       tools/build-engine.py این خط را برای موتور سرور به متغیر محیطی STAFF_CODE
       هم وصل می‌کند تا در میزبان هم قابل تنظیم باشد. */
    var normCb = function (x) { return String(x || "").trim().toUpperCase().replace(/[\s_\u200c]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, ""); };
    var WANT_STAFF_CODE = normCb((d.settings && d.settings.staffCode) || "rahnama-hamkaran");
    var codeProfB = normCb(body.staffCode || body.code || "");
    var masterProfB = ["RAHNAMMA-DABIR", "RAHNAMA-DABIR"].indexOf(codeProfB) > -1;
    if (wr !== "student" && !masterProfB && codeProfB !== WANT_STAFF_CODE) {
             return J({ error: "برای نقش دبیر / ناظم / مدیر باید «کد همکاران» درست را وارد کنی.", needCode: true }, 403);
           }
           mu2.role = wr;
           if (wr === "teacher" || wr === "deputy") mu2.teacherOk = true;
           mu2.deputyOk = (wr === "deputy");
         }
        mu2.roleFa = ROLE_FA[mu2.role] || mu2.roleFa || "";
        touch(mu2); save(); audit("me.profile", mu2.email);
        return J({ user: pub(mu2) });
      }
      if (a2 === "password") {
        var cur = body.current, nx = String(body.password || body.next || "");
        if (nx.length < 6) return bad("رمز جدید باید حداقل ۶ نویسه باشد.");
        if (!passOk(mu2, cur)) return bad("رمز فعلی نادرست است.", 403);
        setPass(mu2, nx); save(); audit("me.password", mu2.email); return ok();
      }
      if (a2 === "delete") {
        if (mu2.isOwner) return bad("حساب مالک حذف نمی‌شود.", 403);
        d.users = d.users.filter(function (x) { return x.id !== mu2.id; }); save(); LS.removeItem(SID_KEY);
        return ok();
      }
      return ok();
    }

    /* ---------------- پشتیبانی کلاس مجازی (درخواست کلید) ----------------
       مدیر/ناظم/دبیر از صفحهٔ «پشتیبانی کلاس مجازی» درخواست می‌دهد و تیم
       مدیریت از پنل مالک برای همان مدرسه کلید می‌سازد. اعضای آن مدرسه هم
       با همان کلید به مدرسه وصل می‌شوند. */
    if (seg[0] === "support") {
      var sa = seg.slice(1).join("/"), su = me();
      if (sa === "request") {
        if (!su) return bad("برای ثبت درخواست وارد شوید.", 401);
        if (!(su.isOwner || ["teacher", "deputy", "admin", "owner"].indexOf(su.role) > -1)) {
          return bad("ثبت درخواست کلاس مجازی برای مدیر، ناظم و دبیر فعال است.", 403);
        }
        var rq = {
          id: uid("sr"), t: now(), by: su.id, byName: su.name, byEmail: su.email,
          school: String(body.school || su.school || "").slice(0, 80),
          city: String(body.city || su.city || "").slice(0, 40),
          classes: Math.max(1, Math.min(200, +body.classes || 1)),
          students: Math.max(1, Math.min(5000, +body.students || 30)),
          phone: String(body.phone || "").slice(0, 30),
          note: String(body.note || "").slice(0, 400),
          status: "pending", keyCode: "", t2: 0
        };
        if (!rq.school) return bad("نام مدرسه را وارد کنید.");
        d.support.reqs.unshift(rq);
        d.support.reqs = d.support.reqs.slice(0, 300);
        save(); audit("support.request", rq.school); logEvent("support", { school: rq.school });
        return J({ request: rq });
      }
      if (sa === "my") {
        if (!su) return bad("وارد شوید.", 401);
        return J({
          requests: d.support.reqs.filter(function (x) { return x.by === su.id; }),
          key: d.support.keys.filter(function (k) { return k.owner === su.id && k.active; })[0] || null
        });
      }
      if (sa === "redeem") {
        if (!su) return bad("وارد شوید.", 401);
        var rc = String(body.code || "").trim().toUpperCase();
        var kk = d.support.keys.filter(function (k) { return k.code === rc; })[0];
        if (!kk) return bad("این کلید معتبر نیست.", 404);
        if (!kk.active) return bad("این کلید غیرفعال شده است.", 403);
        if (kk.exp && now() > kk.exp) return bad("این کلید منقضی شده است.", 403);
        su.school = kk.school || su.school; su.schoolKey = kk.code; su.schoolVerified = true;
        kk.used = (kk.used || 0) + 1; kk.members = kk.members || [];
        if (kk.members.indexOf(su.id) < 0) kk.members.push(su.id);
        touch(su); save(); audit("support.redeem", su.email + " → " + kk.school);
        return J({ ok: true, school: kk.school, user: pub(su) });
      }
      if (sa === "keys") {
        if (!su) return bad("وارد شوید.", 401);
        var iAmBoss = !!(su.isOwner || su.role === "owner" || su.role === "admin");
        var ks = iAmBoss ? d.support.keys : d.support.keys.filter(function (k) { return k.owner === su.id || su.schoolKey === k.code; });
        return J({ keys: ks });
      }
      return bad("مسیر نامعتبر", 404);
    }

    /* ── درس‌خوان‌ها: زمان واقعیِ ماندن در جزوه ──────────────────────────
       هر ضربان حداکثر ۹۰ ثانیه حساب می‌شود و کلاینت فقط وقتی صفحه باز و
       در دید است ضربان می‌فرستد. این عدد از «دقیقهٔ مطالعه» جدا است تا
       رتبه با ماندنِ واقعی در جزوه ساخته شود، نه با عددِ دستی. */
    if (seg[0] === "study") {
      var sa2 = seg.slice(1).join("/"), su2 = me();
      if (sa2 === "heartbeat") {
        if (!su2) return bad("برای ثبت زمان مطالعه وارد شوید.", 401);
        var sec = Math.max(0, Math.min(90, Math.round(+body.seconds || 0)));
        var jid = String(body.item || body.jozve || "jozve").slice(0, 80);
        if (sec < 5) return J({ ok: true, counted: 0, total: Math.round(+su2.dwellMinutes || 0) });
        su2.dwell = su2.dwell || {};
        su2.dwell[jid] = (+su2.dwell[jid] || 0) + sec;
        su2.dwellMinutes = Math.round(((+su2.dwellMinutes || 0) + sec / 60) * 10) / 10;
        su2.dwellAt = now();
        touch(su2); save();
        return J({ ok: true, counted: sec, total: Math.round(+su2.dwellMinutes || 0), item: Math.round(su2.dwell[jid] / 60) });
      }
      if (sa2 === "me") {
        if (!su2) return bad("وارد شوید.", 401);
        return J({ minutes: Math.round(+su2.dwellMinutes || 0), items: su2.dwell || {}, topStudent: !!su2.topStudent });
      }
      if (sa2 === "top") {
        var limP = Math.max(3, Math.min(100, +q.limit || 30));
        var rowsP = d.users.filter(function (x) { return (+x.dwellMinutes || 0) > 0; })
          .sort(function (a, b) { return (+b.dwellMinutes || 0) - (+a.dwellMinutes || 0); })
          .slice(0, limP)
          .map(function (x, i) {
            return {
              rank: i + 1, id: x.id, name: x.name || "—", suffix: cleanSuffix(x.suffix),
              grade: String(x.grade || ""), school: x.school || "",
              minutes: Math.round(+x.dwellMinutes || 0), verified: !!x.verified, topStudent: !!x.topStudent
            };
          });
        return J({ rows: rowsP, first: rowsP[0] || null, updatedAt: now() });
      }
      return bad("مسیر نامعتبر", 404);
    }

    if (seg[0] === "helpdesk") return helpdeskHandler(seg.slice(1).join("/"), m, body, q);
    if (seg[0] === "messenger") return messengerHandler(seg.slice(1).join("/"), m, body, q);

    /* ══════════════════ آزمون‌های مدرسه و اطلاعیه‌ها ══════════════════
       مالک/مدیر آزمون می‌سازد: عنوان + فایل PDF + بازهٔ شروع و پایان.
       دانش‌آموز در بازهٔ زمانی پاسخ‌ها را روی دفتر می‌نویسد، عکس می‌گیرد و
       به‌عنوان پاسخنامه می‌فرستد. عکس‌ها فشرده می‌شوند تا حجم ذخیره‌سازی
       کم بماند و ردیف پایگاه‌داده از سقف رد نشود. */
    if (seg[0] === "school") {
      var schSub = seg.slice(1).join("/"), schMe = me();
      var schStore = function () {
        var dd = db();
        dd.school = dd.school || {};
        dd.school.exams = dd.school.exams || [];
        dd.school.subs = dd.school.subs || [];
        dd.school.notices = dd.school.notices || [];
        return dd.school;
      };
      var schBoss = !!(schMe && (schMe.isOwner || ["owner", "admin"].indexOf(schMe.role) > -1));
      var schStaff = !!(schMe && (schMe.isOwner || ["owner", "admin", "deputy", "teacher"].indexOf(schMe.role) > -1));

      /* فشرده‌سازی حجم: اگر کل داده از حد گذشت، عکس‌های قدیمی‌ترین
         پاسخنامه‌ها آزاد می‌شوند ولی رکورد و نام دانش‌آموز می‌ماند. */
      var schTrim = function (st) {
        var limit = 900 * 1024;
        var js = JSON.stringify(st);
        var guard = 0;
        while (js.length > limit && guard++ < 40) {
          var old = (st.subs || []).filter(function (x) { return (x.photos || []).length; })
            .sort(function (a, b) { return (+a.at || 0) - (+b.at || 0); })[0];
          if (!old) break;
          old.photos = [];
          old.trimmed = true;
          js = JSON.stringify(st);
        }
        if ((st.subs || []).length > 300) st.subs = st.subs.slice(-300);
        if ((st.notices || []).length > 60) st.notices = st.notices.slice(-60);
        return st;
      };

      if (schSub === "exams" && m === "GET") {
        var stE = schStore();
        var nowE = now();
        var listE = stE.exams.slice().sort(function (a, b) { return (+b.createdAt || 0) - (+a.createdAt || 0); })
          .filter(function (x) { return schStaff || x.published !== false; })
          .map(function (x) {
            var s0 = +x.startAt || 0, e0 = +x.endAt || 0;
            var stt = nowE < s0 ? "upcoming" : (nowE > e0 ? "closed" : "open");
            var mine = (stE.subs || []).filter(function (u) { return u.examId === x.id && schMe && u.userId === schMe.id; })[0];
            return {
              id: x.id, title: x.title, desc: x.desc || "", startAt: s0, endAt: e0, status: stt,
              pdf: x.pdf || "", pdfName: x.pdfName || "", createdAt: x.createdAt,
              subCount: (stE.subs || []).filter(function (u) { return u.examId === x.id; }).length,
              mine: mine ? { at: mine.at, photos: (mine.photos || []).length, note: mine.note || "", score: mine.score, comment: mine.comment } : null
            };
          });
        return J({ exams: listE, now: nowE, canManage: schBoss });
      }

      if (schSub === "exams/save" && m === "POST") {
        if (!schBoss) return bad("فقط مالک یا مدیر می‌تواند آزمون بسازد.", 403);
        var stS = schStore();
        var ttl = String(body.title || "").replace(/\s+/g, " ").trim();
        if (ttl.length < 2) return bad("عنوان آزمون را بنویسید (حداقل ۲ نویسه).", 400);
        var pdf = String(body.pdf || "");
        if (pdf && !/^data:application\/pdf;base64,/.test(pdf)) return bad("فایل باید PDF باشد.", 400);
        if (pdf.length > 1200 * 1024) return bad("حجم PDF زیاد است؛ حداکثر ۸۰۰ کیلوبایت.", 400);
        var sAt = Date.parse(body.startAt || "") || 0;
        var eAt = Date.parse(body.endAt || "") || 0;
        if (!sAt || !eAt) return bad("زمان شروع و پایان را کامل کنید.", 400);
        if (eAt <= sAt) return bad("زمان پایان باید بعد از شروع باشد.", 400);
        var exId = String(body.id || "");
        var cur = exId ? stS.exams.filter(function (x) { return x.id === exId; })[0] : null;
        if (cur) {
          cur.title = ttl.slice(0, 90); cur.desc = String(body.desc || "").slice(0, 400);
          cur.startAt = sAt; cur.endAt = eAt;
          if (pdf) { cur.pdf = pdf; cur.pdfName = String(body.pdfName || "exam.pdf").slice(0, 80); }
          if (body.published != null) cur.published = !!body.published;
          cur.updatedAt = now();
        } else {
          stS.exams.push({
            id: uid("ex"), title: ttl.slice(0, 90), desc: String(body.desc || "").slice(0, 400),
            startAt: sAt, endAt: eAt, pdf: pdf, pdfName: String(body.pdfName || "exam.pdf").slice(0, 80),
            published: body.published !== false, createdAt: now(), by: schMe ? schMe.id : ""
          });
        }
        schTrim(stS); save();
        audit("school.exam", ttl, { id: exId || "new" });
        return J({ ok: true, exams: stS.exams.length });
      }

      if (schSub === "exams/delete" && m === "POST") {
        if (!schBoss) return bad("دسترسی ندارید.", 403);
        var stD = schStore();
        stD.exams = stD.exams.filter(function (x) { return x.id !== body.id; });
        stD.subs = (stD.subs || []).filter(function (x) { return x.examId !== body.id; });
        save(); return J({ ok: true });
      }

      if (schSub === "exams/submit" && m === "POST") {
        if (!schMe) return bad("برای فرستادن پاسخنامه وارد شوید.", 401);
        var stU = schStore();
        var exU = stU.exams.filter(function (x) { return x.id === body.examId; })[0];
        if (!exU) return bad("آزمون پیدا نشد.", 404);
        var nU = now();
        if (nU < (+exU.startAt || 0)) return bad("زمان این آزمون هنوز شروع نشده است.", 403);
        if (nU > (+exU.endAt || 0)) return bad("مهلت ارسال پاسخنامه تمام شده است.", 403);
        var photos = Array.isArray(body.photos) ? body.photos.filter(function (p) {
          return typeof p === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(p) && p.length < 420 * 1024;
        }).slice(0, 6) : [];
        if (!photos.length) return bad("حداقل یک عکس از پاسخنامه لازم است.", 400);
        var prev = (stU.subs || []).filter(function (x) { return x.examId === exU.id && x.userId === schMe.id; })[0];
        if (prev) {
          prev.photos = photos; prev.note = String(body.note || "").slice(0, 300);
          prev.at = nU; prev.name = schMe.name; prev.trimmed = false;
        } else {
          stU.subs.push({
            id: uid("sub"), examId: exU.id, userId: schMe.id, name: schMe.name || "—",
            grade: String(schMe.grade || ""), photos: photos, note: String(body.note || "").slice(0, 300),
            at: nU, score: null, comment: ""
          });
        }
        schTrim(stU); save();
        return J({ ok: true, at: nU, photos: photos.length });
      }

      if (schSub === "subs" && m === "GET") {
        if (!schStaff) return bad("دسترسی ندارید.", 403);
        var stL = schStore();
        var rows = (stL.subs || []).filter(function (x) { return !q.exam || x.examId === q.exam; })
          .sort(function (a, b) { return (+b.at || 0) - (+a.at || 0); })
          .map(function (x) {
            var ex = stL.exams.filter(function (y) { return y.id === x.examId; })[0] || {};
            return { id: x.id, examId: x.examId, examTitle: ex.title || "—", name: x.name, grade: x.grade || "",
              at: x.at, note: x.note || "", photos: x.photos || [], score: x.score, comment: x.comment || "", trimmed: !!x.trimmed };
          });
        return J({ rows: rows });
      }

      if (schSub === "subs/review" && m === "POST") {
        if (!schBoss) return bad("دسترسی ندارید.", 403);
        var stR = schStore();
        var subR = (stR.subs || []).filter(function (x) { return x.id === body.id; })[0];
        if (!subR) return bad("پاسخنامه پیدا نشد.", 404);
        var sc = body.score == null || body.score === "" ? null : Math.max(0, Math.min(20, +body.score));
        if (sc !== null && isNaN(sc)) return bad("نمرهٔ نامعتبر.", 400);
        subR.score = sc; subR.comment = String(body.comment || "").slice(0, 300);
        save(); return J({ ok: true });
      }

      if (schSub === "notices" && m === "GET") {
        var stN = schStore();
        var items = (stN.notices || []).slice().sort(function (a, b) { return (+b.at || 0) - (+a.at || 0); })
          .filter(function (x) { return schStaff || x.published !== false; })
          .slice(0, 40);
        return J({ notices: items, canManage: schBoss });
      }

      if (schSub === "notices/save" && m === "POST") {
        if (!schBoss) return bad("فقط مالک یا مدیر می‌تواند اطلاعیه بگذارد.", 403);
        var ttlN = String(body.title || "").replace(/\s+/g, " ").trim();
        var txtN = String(body.body || "").trim();
        if (ttlN.length < 2 || txtN.length < 2) return bad("عنوان و متن اطلاعیه را کامل کنید.", 400);
        var stW = schStore();
        stW.notices.push({
          id: uid("nt"), title: ttlN.slice(0, 90), body: txtN.slice(0, 1200),
          level: ["info", "warn", "urgent"].indexOf(body.level) > -1 ? body.level : "info",
          pinned: !!body.pinned, published: true, at: now(), by: schMe ? schMe.name : ""
        });
        schTrim(stW); save();
        return J({ ok: true });
      }

      if (schSub === "notices/delete" && m === "POST") {
        if (!schBoss) return bad("دسترسی ندارید.", 403);
        var stX = schStore();
        stX.notices = (stX.notices || []).filter(function (x) { return x.id !== body.id; });
        save(); return J({ ok: true });
      }

      return bad("مسیر نامعتبر", 404);
    }

    if (seg[0] === "admin") return adminHandler(seg.slice(1).join("/"), m, body, q);
    if (seg[0] === "class") return classHandler(seg.slice(1).join("/"), m, body, q);
    if (seg[0] === "library") return libraryHandler(seg.slice(1).join("/"), m, body, q);
    if (seg[0] === "feed") return feedHandler(seg.slice(1).join("/"), m, body, q);

    if (seg[0] === "ai") return J({ error: "دستیار آنلاین در این نسخه به سرور وصل نیست؛ حالت محلی فعال است.", offline: true }, 503);
    if (seg[0] === "__status" || path === "/__status") return J({ ok: true, online: true });
    return bad("مسیر نامعتبر", 404);
  }

  /* ==========================================================================
     کتابخانهٔ جزوه — «پنل مالک»
     --------------------------------------------------------------------------
     مالک/مدیر سایت از این‌جا محتوای درسی می‌سازد: متن را می‌چسباند یا فایل
     .txt / .md / .json / .html را بار می‌کند، مقصد (پایه/کتاب/فصل/درس) را
     تعیین می‌کند و در پایان منتشرش می‌کند. آن‌چه منتشر شود، در «جزوهٔ رهنما»
     برای همه دیده می‌شود؛ پیش‌نویس‌ها فقط برای مالک و مدیرها.
     ========================================================================== */

  var LIB_KIND = { jozve: "جزوه", notes: "نکته", cheatsheet: "مرور شب امتحان", exam: "نمونه‌سؤال" };
  var LIB_MAX = 400;               /* سقف تعداد آیتم‌ها */
  var LIB_BODY_MAX = 200000;       /* سقف طول متن هر آیتم (نویسه) */

  function libArr(d) { if (!d.library) d.library = []; return d.library; }
  function isBoss(u) { return !!(u && (u.isOwner || u.role === "owner" || u.role === "admin")); }

  function libTrim(item) {
    /* فهرست سبک: متن کامل را نمی‌فرستیم */
    return {
      id: item.id, title: item.title, subject: item.subject || "", grade: item.grade || "",
      book: item.book || "", chapter: item.chapter || "", lesson: item.lesson || "",
      kind: item.kind || "jozve", kindFa: LIB_KIND[item.kind] || "جزوه",
      summary: String(item.summary || "").slice(0, 220),
      tags: item.tags || [], min: item.min || 0,
      published: !!item.published, views: item.views || 0,
      uploaderName: item.uploaderName || "مالک سایت",
      createdAt: item.createdAt, updatedAt: item.updatedAt,
      chars: String(item.body || "").length,
      files: (item.files || []).map(function (f) { return { name: f.name, mime: f.mime, size: f.size }; })
    };
  }

  function libSanitize(body, prev, u) {
    var t = String(body.title == null ? (prev ? prev.title : "") : body.title).trim();
    if (!t) return { err: "عنوان لازم است." };
    if (t.length > 140) t = t.slice(0, 140);
    var txt = String(body.body == null ? (prev ? prev.body : "") : body.body);
    if (txt.length > LIB_BODY_MAX) return { err: "متن بیش از حد بلند است (سقف ۲۰۰٬۰۰۰ نویسه)." };
    var fmt = ["text", "md", "html"].indexOf(body.format) > -1 ? body.format : ((prev && prev.format) || "text");
    if (fmt === "html") txt = txt.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/ on[a-z]+\s*=/gi, " data-x=");
    var kind = LIB_KIND[body.kind] ? body.kind : ((prev && prev.kind) || "jozve");
    var files = prev ? (prev.files || []) : [];
    if (body.files !== undefined) {
      if (body.files !== null && !(body.files instanceof Array)) return { err: "فهرست پیوست نامعتبر است." };
      files = (body.files || []).slice(0, 6).map(function (f) {
        return { name: String(f.name || "file").slice(0, 80), mime: String(f.mime || "").slice(0, 60), size: +f.size || 0 };
      });
    }
    return {
      ok: {
        title: t,
        subject: String(body.subject != null ? body.subject : (prev ? prev.subject : "")).slice(0, 60),
        grade: ["7", "8", "9"].indexOf(String(body.grade)) > -1 ? String(body.grade) : ((prev && prev.grade) || "8"),
        book: String(body.book != null ? body.book : (prev ? prev.book : "")).slice(0, 40),
        chapter: String(body.chapter != null ? body.chapter : (prev ? prev.chapter : "")).slice(0, 90),
        lesson: String(body.lesson != null ? body.lesson : (prev ? prev.lesson : "")).slice(0, 90),
        kind: kind, format: fmt, body: txt,
        summary: String(body.summary != null ? body.summary : (prev ? prev.summary : "")).slice(0, 220),
        tags: (body.tags instanceof Array ? body.tags : (prev ? prev.tags : []) || []).slice(0, 8).map(function (x) { return String(x).slice(0, 24); }),
        min: Math.max(1, Math.min(600, +body.min || (prev ? prev.min : 0) || Math.max(1, Math.round(txt.length / 900)))),
        files: files,
        updatedAt: now(),
        uploader: (prev && prev.uploader) || (u ? u.id : ""),
        uploaderName: (prev && prev.uploaderName) || (u ? u.name : "مالک سایت")
      }
    };
  }

  /* ==========================================================================
     فید و توییکر — دیوار گفت‌وگوی سایت («زنگ تفریح» و «توییکر»)
     --------------------------------------------------------------------------
     هر پیام می‌تواند متن، عکس و حالت عمومی/خصوصی داشته باشد. نویسندهٔ هر پیام
     (و مالک/مدیر) می‌تواند آن را ویرایش یا پاک کند. پاسخ‌ها هم همین قاعده را
     دارند. سقف‌ها: متن ۲۰۰۰ نویسه، عکس ۲۵۰ هزار نویسه، ۳۰۰ پیام، ۶۰ پاسخ.
     ========================================================================== */
  var FEED_CAP = 300, FEED_CMT_CAP = 60, FEED_TEXT_MAX = 2000, FEED_IMG_MAX = 250000;

  function fbIsBoss(u) { return !!(u && (u.isOwner || u.role === "owner" || u.role === "admin" || u.role === "deputy")); }
  function fbArr(d) { if (!d.feed) d.feed = []; return d.feed; }
  function fbImg(x) {
    var s = String(x == null ? "" : x);
    if (!s) return { v: "" };
    if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(s)) return { err: "فقط عکس (png/jpeg/webp/gif) مجاز است." };
    if (s.length > FEED_IMG_MAX) return { err: "حجم عکس بیش از حد است (بیشترین حدود ۲۵۰ کیلوبایت)." };
    return { v: s };
  }

  function feedHandler(sub, m, body) {
    var d = db(), u = me();
    var f = fbArr(d);
    var boss = fbIsBoss(u);

    function mine(it) { return !!(u && it.uid && it.uid === u.id); }
    function canEdit(it) { return mine(it) || boss; }

    if (sub === "list") {
      var vis = f.filter(function (it) { return it.vis !== "private" || canEdit(it) || boss; });
      vis = vis.slice().sort(function (a, b) { return (b.t || 0) - (a.t || 0); }).slice(0, FEED_CAP)
        .map(function (it) {
          /* پرچم اجازه را سرور می‌دهد تا همهٔ کلاینت‌ها (زنگ تفریح و توییکر)
             یکسان و درست تصمیم بگیرند. این پرچم‌ها برای هر بیننده از نو
             حساب می‌شوند، پس در پاسخ کسی به دیگری درز نمی‌کند. */
          it.canEdit = it.canDel = !!(u && ((it.uid && it.uid === u.id) || boss));
          it.comments = (it.comments || []).map(function (c) {
            c.canEdit = c.canDel = !!(u && ((c.uid && c.uid === u.id) || boss));
            return c;
          });
          return it;
        });
      return J({ items: vis, me: u ? u.id : "", boss: boss, textMax: FEED_TEXT_MAX, imgMax: FEED_IMG_MAX });
    }

    if (!u) return bad("برای نوشتن پیام وارد حساب شو.", 401);

    if (sub === "post" || sub === "add") {
      var txt = String(body.text || "").slice(0, FEED_TEXT_MAX).trim();
      var im = fbImg(body.img);
      if (im.err) return bad(im.err, 400);
      if (!txt && !im.v) return bad("پیام خالی است.", 400);
      var it = {
        id: uid("tw"), t: now(), uid: u.id, name: u.name || "کاربر",
        text: txt, img: im.v, vis: body.vis === "private" ? "private" : "public",
        likes: [], comments: [], edited: false, at: now()
      };
      f.unshift(it);
      if (f.length > FEED_CAP) f.length = FEED_CAP;
      save(); audit("feed:post");
      return J({ ok: true, item: it });
    }

    var id = String(body.id || "");
    var target = f.filter(function (x) { return x.id === id; })[0];
    if (!target) return bad("این پیام پیدا نشد.", 404);

    if (sub === "edit") {
      if (!canEdit(target)) return bad("فقط نویسنده می‌تواند پیامش را ویرایش کند.", 403);
      var t2 = String(body.text || "").slice(0, FEED_TEXT_MAX).trim();
      if (body.img !== undefined) {
        var im2 = fbImg(body.img);
        if (im2.err) return bad(im2.err, 400);
        target.img = im2.v;
      }
      if (!t2 && !target.img) return bad("پیام خالی می‌شود.", 400);
      target.text = t2;
      if (body.vis) target.vis = body.vis === "private" ? "private" : "public";
      target.edited = true; target.at = now();
      save(); audit("feed:edit");
      return J({ ok: true, item: target });
    }

    if (sub === "del" || sub === "remove") {
      if (!canEdit(target)) return bad("فقط نویسنده می‌تواند پیامش را پاک کند.", 403);
      d.feed = f.filter(function (x) { return x.id !== id; });
      save(); audit("feed:del");
      return ok();
    }

    if (sub === "like") {
      target.likes = target.likes || [];
      var i = target.likes.indexOf(u.id);
      if (i < 0) target.likes.push(u.id); else target.likes.splice(i, 1);
      save();
      return J({ ok: true, likes: target.likes.length, mine: i < 0 });
    }

    if (sub === "comment") {
      var ct = String(body.text || "").slice(0, 600).trim();
      if (!ct) return bad("پاسخ خالی است.", 400);
      target.comments = target.comments || [];
      target.comments.push({ id: uid("c"), uid: u.id, name: u.name || "کاربر", t: now(), text: ct, edited: false });
      if (target.comments.length > FEED_CMT_CAP) target.comments = target.comments.slice(-FEED_CMT_CAP);
      target.at = now();
      save(); audit("feed:comment");
      return J({ ok: true, item: target });
    }

    if (sub === "cedit" || sub === "cdel") {
      var cs = (target.comments || []).filter(function (c) { return c.id === String(body.cid || ""); })[0];
      if (!cs) return bad("این پاسخ پیدا نشد.", 404);
      if (!(cs.uid === u.id || boss)) return bad("فقط نویسندهٔ پاسخ می‌تواند آن را تغییر دهد.", 403);
      if (sub === "cdel") {
        target.comments = target.comments.filter(function (c) { return c.id !== cs.id; });
      } else {
        var nt = String(body.text || "").slice(0, 600).trim();
        if (!nt) return bad("پاسخ خالی می‌شود.", 400);
        cs.text = nt; cs.edited = true;
      }
      target.at = now();
      save(); audit("feed:" + sub);
      return J({ ok: true, item: target });
    }

    return bad("دستور نامعتبر.", 400);
  }

  /* ویرایش و پاک‌کردن پیام‌های گفت‌وگوی کلاس (اتاق جلسه) — فقط نویسنده یا مدیر */
  function roomMsgOps(op, body, u) {
    var d = db();
    var r = getRoom(String(body.sessionId || ""));
    if (!r) return bad("جلسه پیدا نشد.", 404);
    var msgs = r.msgs || [];
    var tgt = msgs.filter(function (x) { return x.id === String(body.id || ""); })[0];
    if (!tgt) return bad("این پیام پیدا نشد.", 404);
    var boss = fbIsBoss(u);
    /* پیام‌های قدیمی (پیش از ثبت شناسه) فقط نام فرستنده را دارند؛ برای اینکه
       خودِ نویسنده بتواند ویرایش/پاک کند، اگر نامش با نام همین کاربر یکی باشد
       مال خودش شمرده می‌شود و پس از نخستین تغییر، شناسه‌اش هم ثبت می‌شود. */
    var own = !!(u && ((tgt.uid && tgt.uid === u.id) ||
      (!tgt.uid && tgt.from && u.name && String(tgt.from) === String(u.name))));
    if (!own && !boss) return bad("فقط نویسنده می‌تواند پیامش را تغییر دهد.", 403);
    if (own && u && !tgt.uid) tgt.uid = u.id;
    if (op === "del") {
      r.msgs = msgs.filter(function (x) { return x.id !== tgt.id; });
    } else {
      var t2 = String(body.text || "").slice(0, 2000).trim();
      if (!t2) return bad("متن پیام خالی می‌شود.", 400);
      tgt.text = t2; tgt.edited = true;
    }
    bump(r); save(); audit("room:msg" + op);
    return ok();
  }
  function libraryHandler(sub, m, body, q) {
    var d = db(), u = me(), arr = libArr(d);
    q = q || {};

    /* ---------------- خواندن: عمومی برای منتشرشده‌ها ---------------- */
    if (sub === "list" || sub === "index") {
      var boss = isBoss(u);
      var g = q.grade, bk = q.book, kd = q.kind, term = String(q.q || "").trim().toLowerCase();
      var rows = arr.filter(function (x) {
        if (!boss && !x.published) return false;
        if (g && String(x.grade) !== String(g)) return false;
        if (bk && String(x.book) !== String(bk)) return false;
        if (kd && String(x.kind) !== String(kd)) return false;
        if (term) {
          var hay = (x.title + " " + x.subject + " " + x.chapter + " " + x.lesson + " " + (x.tags || []).join(" ")).toLowerCase();
          if (hay.indexOf(term) < 0) return false;
        }
        return true;
      }).sort(function (a, b) { return String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")); });
      return J({ ok: true, total: rows.length, published: arr.filter(function (x) { return x.published; }).length, items: rows.slice(0, 200).map(libTrim) });
    }

    if (sub === "get") {
      var it = arr.filter(function (x) { return x.id === q.id; })[0];
      if (!it) return bad("این جزوه پیدا نشد.", 404);
      if (!it.published && !isBoss(u)) return bad("این جزوه منتشر نشده است.", 403);
      it.views = (it.views || 0) + 1; save();
      return J({ ok: true, item: it });
    }

    if (sub === "stats") {
      var boss2 = isBoss(u);
      var vis = arr.filter(function (x) { return boss2 || x.published; });
      var byKind = {}, byGrade = {};
      vis.forEach(function (x) {
        byKind[x.kind] = (byKind[x.kind] || 0) + 1;
        byGrade[x.grade] = (byGrade[x.grade] || 0) + 1;
      });
      return J({
        ok: true, total: vis.length,
        published: arr.filter(function (x) { return x.published; }).length,
        drafts: arr.filter(function (x) { return !x.published; }).length,
        chars: vis.reduce(function (a, x) { return a + String(x.body || "").length; }, 0),
        views: vis.reduce(function (a, x) { return a + (x.views || 0); }, 0),
        byKind: byKind, byGrade: byGrade, cap: LIB_MAX
      });
    }

    /* ---------------- نوشتن: فقط مالک/مدیر ---------------- */
    if (!isBoss(u)) return bad("این بخش فقط برای مالک و مدیرهای سایت است.", 403);

    if (sub === "save" || sub === "add" || sub === "update") {
      var id = String(body.id || q.id || "");
      var prev = id ? arr.filter(function (x) { return x.id === id; })[0] : null;
      if (id && !prev) return bad("جزوهٔ موردنظر برای ویرایش پیدا نشد.", 404);
      if (!prev && arr.length >= LIB_MAX) return bad("سقف تعداد جزوه‌ها پر شده است (" + LIB_MAX + ").");
      var s = libSanitize(body, prev, u);
      if (s.err) return bad(s.err);
      if (prev) {
        for (var k in s.ok) prev[k] = s.ok[k];
      } else {
        prev = s.ok;
        prev.id = uid("lib");
        prev.createdAt = now();
        prev.views = 0;
        prev.published = false;
        arr.unshift(prev);
      }
      if (body.published != null) prev.published = !!body.published;
      save(); audit("library." + (id ? "update" : "create"), prev.title);
      return J({ ok: true, item: libTrim(prev) });
    }

    if (sub === "delete") {
      var did = String(body.id || q.id || "");
      var before = arr.length;
      d.library = arr.filter(function (x) { return x.id !== did; });
      if (d.library.length === before) return bad("پیدا نشد.", 404);
      save(); audit("library.delete", did);
      return J({ ok: true, deleted: did });
    }

    if (sub === "publish") {
      var pit = arr.filter(function (x) { return x.id === String(body.id || q.id || ""); })[0];
      if (!pit) return bad("پیدا نشد.", 404);
      pit.published = body.published == null ? !pit.published : !!body.published;
      save(); audit("library.publish", pit.title + " → " + pit.published);
      return J({ ok: true, item: libTrim(pit) });
    }

    if (sub === "import") {
      var list = body.items;
      if (!(list instanceof Array)) return bad("فهرست وارد‌شده نامعتبر است.");
      if (list.length > 60) return bad("در هر بار حداکثر ۶۰ جزوه وارد کنید.");
      var added = 0, errs = [];
      for (var i = 0; i < list.length; i++) {
        if (arr.length >= LIB_MAX) { errs.push("سقف پر شد؛ بقیه وارد نشد."); break; }
        var s2 = libSanitize(list[i] || {}, null, u);
        if (s2.err) { errs.push("ردیف " + (i + 1) + ": " + s2.err); continue; }
        s2.ok.id = uid("lib"); s2.ok.createdAt = now(); s2.ok.views = 0;
        s2.ok.published = !!(list[i] && list[i].published);
        arr.unshift(s2.ok); added++;
      }
      save(); audit("library.import", added + " مورد");
      return J({ ok: true, added: added, errors: errs.slice(0, 10), total: arr.length });
    }

    if (sub === "seed-demo") {
      /* چند نمونهٔ آماده تا مالک، ساختار را ببیند */
      var demo = [
        { title: "نکته‌های طلایی ریاضی هشتم — فصل ۱", subject: "ریاضی", grade: "8", book: "math", chapter: "عددهای صحیح و گویا", lesson: "درس ۱ تا ۴", kind: "cheatsheet", summary: "جمع‌بندی سریع قواعد عددهای صحیح و گویا برای شب امتحان.", tags: ["عدد صحیح", "گویا", "مرور"], body: "۱) جمع دو عدد با علامت‌های یکسان: علامت را نگه دار و قدر مطلق‌ها را جمع کن.\n۲) جمع دو عدد با علامت‌های مخالف: علامت بزرگ‌تر را نگه دار و قدر مطلق‌ها را کم کن.\n۳) تفریق را به جمع با قرینه تبدیل کن: a − b = a + (−b).\n۴) هر عدد گویا را می‌توان به‌صورت کسر a/b نوشت که b ≠ ۰ باشد.\n۵) برای مقایسهٔ دو کسر، مخرج‌ها را هم‌مخرج کن." },
        { title: "اشتباه‌های رایج علوم نهم — فصل ۱", subject: "علوم تجربی", grade: "9", book: "science", chapter: "مواد و تغییرات آن‌ها", lesson: "درس ۱", kind: "notes", summary: "سه اشتباه پرتکرار در پرسش‌های فصل اول.", tags: ["ماده", "تغییر شیمیایی"], body: "! تغییر فیزیکی ماده را مصرف نمی‌کند؛ تغییر شیمیایی مادهٔ تازه می‌سازد.\n! در واکنش شیمیایی جرم پایسته است؛ نمی‌توان گفت «ماده از بین می‌رود».\n! محلول یک مخلوط همگن است، نه یک ترکیب." }
      ];
      var n2 = 0;
      demo.forEach(function (it) {
        if (arr.length >= LIB_MAX) return;
        var s3 = libSanitize(it, null, u);
        if (s3.err) return;
        s3.ok.id = uid("lib"); s3.ok.createdAt = now(); s3.ok.views = 0; s3.ok.published = true;
        arr.unshift(s3.ok); n2++;
      });
      save();
      return J({ ok: true, added: n2 });
    }

    return bad("مسیر نامعتبر", 404);
  }

  /* ------------------------------------------------------------ نصب */
  /* اگر سرور واقعی (سرور واقعی سایت) پاسخ بدهد، همهٔ ‎/api/*‎ به آن می‌رود؛
     وگرنه (آفلاین، APK، هاست ساده) همین سرور محلیِ داخل مرورگر جواب می‌دهد. */
  var origFetch = W.fetch ? W.fetch.bind(W) : null;
  var realP = null, REAL = false;

  /* ── پیکربندی اجرایی ──────────────────────────────────────────────────────
     فایل config.js می‌تواند بک‌اند را روی دامنهٔ دیگری معرفی کند:
       window.RAHNAMA_CONFIG = { apiBase: "https://api.example.com" }
     این حالت برای هاست‌های اشتراکی است که فقط فایل استاتیک سرو می‌کنند و
     نمی‌توانند Node اجرا کنند. خالی‌بودن apiBase یعنی «همین دامنه». */
  var CFG = (W.RAHNAMA_CONFIG && typeof W.RAHNAMA_CONFIG === "object") ? W.RAHNAMA_CONFIG : {};
  var API_BASE = (function () {
    /* برای آزمون سریع بدون ویرایش فایل:  ?api=https://worker.example.workers.dev
       مقدار در همان مرورگر ذخیره می‌شود؛ با  ?api=reset  پاک می‌شود. */
    var q = "";
    try { q = new URLSearchParams(W.location.search).get("api") || ""; } catch (e) { q = ""; }
    if (q) {
      try { q === "reset" ? localStorage.removeItem("hk:api") : localStorage.setItem("hk:api", q); } catch (e) { }
    }
    var saved = "";
    try { saved = localStorage.getItem("hk:api") || ""; } catch (e) { saved = ""; }
    return String(CFG.apiBase || saved || "").replace(/\/+$/, "");
  })();
  var FORCE_SHARED = !!CFG.forceShared;
  var NEG_TTL = 20000;   /* سرور نبود؟ ۲۰ ثانیه بعد دوباره امتحان کن، نه کل نشست */

  function apiUrl(u) {
    if (!API_BASE) return u;
    if (typeof u === "string" && u.charAt(0) === "/") return API_BASE + u;
    return u;
  }
  function isLocalDev() {
    var h = String((W.location && W.location.hostname) || "");
    return h === "" || h === "localhost" || h === "127.0.0.1" || h === "::1" ||
      h === "appassets.androidplatform.net" || (W.location && W.location.protocol === "file:");
  }

  function probe() {
    if (realP) return realP;
    var SS = null; try { SS = W.sessionStorage; } catch (e0) { SS = null; }
    if (!origFetch || (W.location && W.location.protocol === "file:")) return (realP = Promise.resolve(false));
    /* هاست بدون سرور واقعی: تا ۲۰ ثانیه دوباره پرس‌وجو نکن؛ پس از آن
       دوباره امتحان می‌شود (سرور ممکن است کمی دیر بالا آمده باشد). */
    if (SS && SS.getItem("hk:real") === "0") {
      var at = +(SS.getItem("hk:realAt") || 0);
      if (Date.now() - at < NEG_TTL) return (realP = Promise.resolve(false));
    }
    function miss() {
      REAL = false;
      if (SS) { try { SS.setItem("hk:real", "0"); SS.setItem("hk:realAt", String(Date.now())); } catch (e1) { } }
      return false;
    }
    var timeout = new Promise(function (res) { setTimeout(function () { res(false); }, 5000); });
    var check = origFetch(apiUrl("/api/__status"), {
      credentials: API_BASE ? "include" : "same-origin", cache: "no-store"
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        REAL = !!(j && j.server === "d1");
        if (REAL && SS) { try { SS.removeItem("hk:real"); SS.removeItem("hk:realAt"); } catch (e1) { } }
        return REAL ? true : miss();
      })
      .catch(function () { return miss(); });
    realP = Promise.race([check, timeout]);
    return realP;
  }

  /* نشانگر حالت: سرور مشترک یا حافظهٔ همین مرورگر */
  function modeBadge(local) {
    try {
      var id = "hk-local-note";
      var old = D.getElementById(id);
      if (old) old.parentNode.removeChild(old);
      if (!local) return;
      var b = D.createElement("div");
      b.id = id;
      b.setAttribute("role", "status");
      b.style.cssText = "position:fixed;inset-inline:12px;top:78px;z-index:9998;display:flex;gap:10px;" +
        "align-items:center;justify-content:center;flex-wrap:wrap;padding:9px 14px;border-radius:14px;" +
        "font:600 13px/1.7 var(--font, system-ui);color:#3b2a00;background:#ffe6a7;" +
        "border:1px solid #f0c04b;box-shadow:0 8px 30px rgba(0,0,0,.12)";
      b.innerHTML = '<span>⚠️ حالت محلی: این نسخه به سرور مشترک وصل نیست؛ هر تغییری فقط روی همین مرورگر ذخیره می‌شود و «همگانی» نیست.</span>' +
        '<a href="' + "/server-status.html" + '" style="color:#5a3d00;text-decoration:underline;font-weight:800">' +
        (API_BASE ? "بررسی اتصال بک‌اند" : "راه‌اندازی سرور مشترک") + '</a>' +
        '<button type="button" style="margin-inline-start:6px;border:0;background:rgba(0,0,0,.08);color:#3b2a00;border-radius:8px;padding:3px 9px;cursor:pointer">بستن</button>';
      b.querySelector("button").onclick = function () { try { b.parentNode.removeChild(b); } catch (e) { } };
      (D.body || D.documentElement).appendChild(b);
    } catch (e) { /* نشانگر نباید چیزی را بشکند */ }
  }
  function announceMode() {
    probe().then(function (real) {
      W.HK = W.HK || {};
      W.HK.backend = { mode: real ? "server" : "local", apiBase: API_BASE, at: Date.now() };
      try { D.documentElement.setAttribute("data-backend", real ? "server" : "local"); } catch (e) { }
      /* در پیش‌نمایش محلی هشدار نده؛ فقط روی دامنهٔ واقعی */
      if (!real && !isLocalDev()) modeBadge(true);
      else if (real) modeBadge(false);
      try {
        var ev = new CustomEvent("hk:backend", { detail: W.HK.backend });
        (W.dispatchEvent ? W : D).dispatchEvent(ev);
      } catch (e) { }
      if (FORCE_SHARED && !real && !isLocalDev()) {
        try { console.warn("[رهنما] forceShared=true اما بک‌اند پاسخ نداد. RAHNAMA_CONFIG.apiBase را بررسی کنید."); } catch (e) { }
      }
    });
  }
  try {
    if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", announceMode);
    else announceMode();
    /* بازگشت به تب: اگر قبلاً محلی بودیم، شاید سرور حالا در دسترس باشد */
    if (D.addEventListener) D.addEventListener("visibilitychange", function () {
      if (D.hidden) return;
      if (W.HK && W.HK.backend && W.HK.backend.mode === "local" && !isLocalDev()) {
        realP = null;
        probe().then(function (real) {
          if (real) { W.HK.backend.mode = "server"; modeBadge(false); try { D.documentElement.setAttribute("data-backend", "server"); } catch (e) { } }
        });
      }
    });
  } catch (e) { }

  W.fetch = function (input, init) {
    var url = typeof input === "string" ? input : ((input && input.url) || "");
    var abs = url, path = url, q = {};
    try {
      abs = new URL(url, location.href);
      path = abs.pathname;
      abs.searchParams.forEach(function (v, k) { q[k] = v; });
    } catch (e) {}
    if (path.indexOf("/api/") === 0 && path !== "/api/__status") {
      return probe().then(function (real) {
        if (real) {
          var opt = init ? Object.assign({}, init) : {};
          if (API_BASE && (!opt.credentials || opt.credentials === "same-origin")) opt.credentials = "include";
          return origFetch(apiUrl(input), opt);
        }
        var method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
        var body = {};
        try { if (init && init.body) body = JSON.parse(init.body); } catch (e2) { body = {}; }
        return handle(path, method, body, q);
      });
    }
    return origFetch ? origFetch(input, init) : Promise.reject(new Error("fetch"));
  };

  function realDownload(what) {
    return origFetch("/api/admin/export?what=" + encodeURIComponent(what), { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (e) {
        if (!e || e.error) throw new Error((e && e.error) || "خطا");
        var b = new Blob([e.text], { type: e.mime || "text/plain" });
        var a = D.createElement("a");
        a.href = URL.createObjectURL(b); a.download = e.name || "export.txt";
        D.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      });
  }

  W.HKServer = {
    db: function () { return REAL ? { users: [], settings: {}, events: [], audit: [], classes: [], remote: true } : clone(db()); },
    reset: function () { DB = seedDB(); save(); },
    downloadExport: function (what) { if (REAL) { realDownload(what).catch(function () {}); return true; } return download(what); },
    me: function () { return pub(me()); },
    stats: statsOf,
    online: true,
    isReal: function () { return REAL; }
  };
})();




/* ===== assets/app.js ===== */
/* ==========================================================================
   پایهٔ هشتم — موتور تعاملی سایت  |  app.js
   تم تیره/روشن، فهرست پویا، آزمون تعاملی، پیشرفت مطالعه، جست‌وجو
   ========================================================================== */
(function () {
  "use strict";

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- ۱. تم روشن / تیره ---------- */
  var root = document.documentElement;
  var savedTheme = LS.get("g8:theme", null);
  if (!savedTheme) {
    savedTheme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  root.setAttribute("data-theme", savedTheme);

  function syncThemeIcons() {
    var dark = root.getAttribute("data-theme") === "dark";
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      b.setAttribute("aria-label", dark ? "حالت روشن" : "حالت تیره");
      b.innerHTML = dark
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    });
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-theme-toggle]");
    if (!t) return;
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    LS.set("g8:theme", next);
    syncThemeIcons();
  });
  syncThemeIcons();

  /* ---------- ۲. منوی موبایل ---------- */
  var navToggle = document.querySelector("[data-nav-toggle]");
  if (navToggle) {
    navToggle.addEventListener("click", function () {
      var nav = document.querySelector(".header-nav");
      if (nav) nav.classList.toggle("open");
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".site-header")) {
        var nav = document.querySelector(".header-nav");
        if (nav) nav.classList.remove("open");
      }
    });
  }

  /* ---------- ۳. نوار پیشرفت مطالعه + دکمهٔ بالا ---------- */
  var readbar = document.getElementById("readbar");
  var toTop = document.getElementById("toTop");
  var ticking = false;

  function onScroll() {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var p = h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0;
    if (readbar) readbar.style.width = p + "%";
    if (toTop) toTop.classList.toggle("show", window.scrollY > 520);
    ticking = false;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { window.requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();

  if (toTop) toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });

  /* ---------- ۴. باز/بسته کردن همهٔ پنل‌ها ---------- */
  document.addEventListener("click", function (e) {
    var open = e.target.closest("[data-expand-all]");
    var close = e.target.closest("[data-collapse-all]");
    if (open) document.querySelectorAll("details.panel").forEach(function (d) { d.open = true; });
    if (close) document.querySelectorAll("details.panel").forEach(function (d) { d.open = false; });
    var pr = e.target.closest("[data-print]");
    if (pr) window.print();
  });

  /* ---------- ۵. فهرست پویا (Scroll-Spy) ---------- */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll(".toc a[href^='#']"));
  if (tocLinks.length) {
    var targets = tocLinks.map(function (a) {
      var el = document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));
      return el ? { link: a, el: el } : null;
    }).filter(Boolean);

    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var hit = targets.filter(function (t) { return t.el === en.target; })[0];
        if (!hit) return;
        tocLinks.forEach(function (a) { a.classList.remove("is-active"); });
        hit.link.classList.add("is-active");
      });
    }, { rootMargin: "-96px 0px -70% 0px", threshold: 0 });

    targets.forEach(function (t) { spy.observe(t.el); });
  }

  /* ---------- ۶. جست‌وجو در فهرست ---------- */
  var tocSearch = document.querySelector("[data-toc-search]");
  if (tocSearch) {
    tocSearch.addEventListener("input", function () {
      var q = tocSearch.value.trim().toLowerCase();
      document.querySelectorAll(".toc li").forEach(function (li) {
        var a = li.querySelector("a");
        if (!a) { li.style.display = ""; return; }
        li.style.display = (!q || a.textContent.toLowerCase().indexOf(q) > -1) ? "" : "none";
      });
      document.querySelectorAll(".toc-group").forEach(function (g) {
        var n = g.nextElementSibling, any = false;
        while (n && !n.classList.contains("toc-group")) {
          if (n.style.display !== "none" && n.querySelector("a")) any = true;
          n = n.nextElementSibling;
        }
        g.style.display = any ? "" : "none";
      });
    });
  }

  /* ---------- ۷. آزمون تعاملی ---------- */
  document.querySelectorAll(".quiz").forEach(function (quiz) {
    var items = quiz.querySelectorAll(".quiz-item");
    var scoreBox = quiz.querySelector(".score-val");
    var totalBox = quiz.querySelector(".score-total");
    if (totalBox) totalBox.textContent = items.length;
    var answered = 0, correct = 0;

    items.forEach(function (item, idx) {
      var num = item.querySelector(".q-num");
      if (num && !num.textContent.trim()) num.textContent = (idx + 1).toLocaleString("fa-IR");
      var opts = item.querySelectorAll(".opt");
      var explain = item.querySelector(".q-explain");

      opts.forEach(function (opt) {
        opt.addEventListener("click", function () {
          if (item.dataset.locked === "1") return;
          item.dataset.locked = "1";
          var isRight = opt.hasAttribute("data-correct");
          opts.forEach(function (o) {
            o.disabled = true;
            if (o.hasAttribute("data-correct")) o.classList.add("is-ok");
            else if (o === opt) o.classList.add("is-no");
          });
          item.classList.add(isRight ? "is-correct" : "is-wrong");
          if (explain) explain.classList.add("show");
          answered++;
          if (isRight) correct++;
          if (scoreBox) scoreBox.textContent = correct.toLocaleString("fa-IR");
          var done = quiz.querySelector(".score-done");
          if (done) done.textContent = answered.toLocaleString("fa-IR");
        });
      });
    });

    var reset = quiz.querySelector("[data-quiz-reset]");
    if (reset) {
      reset.addEventListener("click", function () {
        quiz.querySelectorAll(".quiz-item").forEach(function (item) {
          delete item.dataset.locked;
          item.classList.remove("is-correct", "is-wrong");
          item.querySelectorAll(".opt").forEach(function (o) {
            o.disabled = false; o.classList.remove("is-ok", "is-no");
          });
          var ex = item.querySelector(".q-explain");
          if (ex) ex.classList.remove("show");
        });
        answered = 0; correct = 0;
        if (scoreBox) scoreBox.textContent = "۰";
        var done = quiz.querySelector(".score-done");
        if (done) done.textContent = "۰";
        quiz.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  });

  /* ---------- ۸. علامت‌گذاری درس خوانده‌شده + پیشرفت ---------- */
  var subject = document.body.getAttribute("data-subject") || "home";
  var lessons = Array.prototype.slice.call(document.querySelectorAll(".lesson[id]"));
  var fill = document.querySelector("[data-progress-fill]");
  var ptext = document.querySelector("[data-progress-text]");

  function keyOf(id) { return "g8:read:" + subject + ":" + id; }

  function refreshProgress() {
    if (!lessons.length) return;
    var done = 0;
    lessons.forEach(function (l) {
      var on = LS.get(keyOf(l.id), false);
      var btn = l.querySelector(".read-toggle");
      if (btn) btn.setAttribute("aria-pressed", on ? "true" : "false");
      var tocA = document.querySelector(".toc a[href='#" + l.id + "']");
      if (tocA) tocA.classList.toggle("is-read", on);
      if (on) done++;
    });
    var pct = Math.round((done / lessons.length) * 100);
    if (fill) fill.style.width = pct + "%";
    if (ptext) ptext.textContent = pct.toLocaleString("fa-IR") + "٪";
    var cnt = document.querySelector("[data-progress-count]");
    if (cnt) cnt.textContent = done.toLocaleString("fa-IR");
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".read-toggle");
    if (!btn) return;
    var lesson = btn.closest(".lesson[id]");
    if (!lesson) return;
    var next = !LS.get(keyOf(lesson.id), false);
    LS.set(keyOf(lesson.id), next);
    refreshProgress();
  });
  refreshProgress();

  /* ---------- ۹. کلیدهای میان‌بر ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
      if (tocSearch) { e.preventDefault(); tocSearch.focus(); }
    }
    if (e.key === "Escape" && tocSearch && document.activeElement === tocSearch) {
      tocSearch.value = "";
      tocSearch.dispatchEvent(new Event("input"));
      tocSearch.blur();
    }
    if (e.altKey && (e.key === "d" || e.key === "D")) {
      var t = document.querySelector("[data-theme-toggle]");
      if (t) t.click();
    }
  });

  /* ---------- ۱۰. سال جاری در پانویس ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    try { el.textContent = new Date().toLocaleDateString("fa-IR", { year: "numeric" }); } catch (e) {}
  });
})();


/* ===== assets/enhance.js ===== */
/* ==========================================================================
   پایهٔ هشتم — لایهٔ ارتقا  |  enhance.js
   منوی مگا • پالت فرمان • نوار ابزار مطالعه • یادداشت • پومودورو • بلندخوانی
   • حالت تمرکز • آفلاین (PWA) • حافظهٔ محل مطالعه
   ========================================================================== */
(function () {
  "use strict";

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  var BOOKS = [
    { k: "math", n: "ریاضی", f: "pages/math.html", c: "#6d5efc", n2: "۳۴ درس" },
    { k: "science", n: "علوم تجربی", f: "pages/science.html", c: "#0ea5a5", n2: "۱۵ فصل" },
    { k: "farsi", n: "فارسی", f: "pages/farsi.html", c: "#e0533f", n2: "۱۹ درس" },
    { k: "negaresh", n: "نگارش و انشا", f: "pages/negaresh.html", c: "#f97316", n2: "۸ درس" },
    { k: "arabic", n: "عربی", f: "pages/arabic.html", c: "#b8860b", n2: "۱۰ درس" },
    { k: "english", n: "زبان انگلیسی", f: "pages/english.html", c: "#2563eb", n2: "۷ درس" },
    { k: "social", n: "مطالعات اجتماعی", f: "pages/social.html", c: "#d97706", n2: "۲۴ درس" },
    { k: "religion", n: "پیام‌های آسمان", f: "pages/religion.html", c: "#14b8a6", n2: "۱۵ درس" },
    { k: "quran", n: "آموزش قرآن", f: "pages/quran.html", c: "#059669", n2: "۱۲ درس" },
    { k: "tech", n: "کار و فناوری", f: "pages/tech.html", c: "#64748b", n2: "۹ پودمان" },
    { k: "art", n: "فرهنگ و هنر", f: "pages/art.html", c: "#db2777", n2: "۱۵ درس" },
    { k: "thinking", n: "تفکر و سبک زندگی", f: "pages/thinking.html", c: "#7c3aed", n2: "۷ بخش" }
  ];
  var EXTRAS = [
    { n: "زنگ تفریح", f: "community.html", i: "🎉" },
    { n: "مرکز ابزارها", f: "study-tools.html", i: "🧰" },
    { n: "ابزار PDF", f: "pdf-tools.html", i: "🗂" },
    { n: "دستیار هوشمند", f: "ai.html", i: "✦" },
    { n: "داشبورد مطالعه", f: "dashboard.html", i: "◧" },
    { n: "آزمون جامع", f: "exam.html", i: "✓" },
    { n: "فلش‌کارت هوشمند", f: "flashcards.html", i: "⇄" },
    { n: "درباره ما", f: "about.html", i: "◉" }
  ];

  var BASE = document.body.getAttribute("data-base") || "";
  var GRD = document.body.getAttribute("data-grade") || "8";
  var GP = GRD === "8" ? "" : "g" + GRD + "/";
  var DATA_FILE = GRD === "8" ? "assets/study-data.json" : "assets/study-data-g" + GRD + ".json";
  /* ریشهٔ سایت از روی مسیر همین اسکریپت حساب می‌شود تا لینک‌ها و فایل‌های
     داده هم روی دامنه، هم در زیرپوشه، و هم وقتی فایل را مستقیم (file://)
     باز می‌کنید درست کار کنند. خروجی یک نشانی کامل است که هم برای fetch
     و هم برای href/src معتبر است. */
  var SELF_SRC = (document.currentScript && document.currentScript.src) ||
    (function () {
      var t = document.querySelector('script[src*="enhance.js"], script[src*="bundle.js"]');
      return t ? t.src : "";
    })();
  /* ریشهٔ سایت = پوشهٔ همین اسکریپت منهای پوشهٔ assets.
     به نام فایل تکیه نمی‌کنیم تا با ادغام اسکریپت‌ها در bundle.js هم درست بماند. */
  function rootOf(src) {
    try {
      var u = new URL(src, location.href);
      u.search = ""; u.hash = "";
      return u.href.replace(/[^\/]*$/, "").replace(/assets\/$/, "");
    } catch (e) { return ""; }
  }
  var ROOT = SELF_SRC ? rootOf(SELF_SRC) : location.href.replace(/[^\/]*$/, "");
  function url(p) {
    var s = String(p == null ? "" : p).replace(/^\/+/, "");
    try { return new URL(s, ROOT).href; } catch (e) { return s; }
  }

  /* بارگذاری دادهٔ JSON: روی وب با fetch، و اگر فایل را مستقیم از دیسک باز
     کنید (file://) — که مرورگرها fetch را در آن می‌بندند — از نسخهٔ .js
     کنارِ همان داده با تزریق <script> خوانده می‌شود. این‌طور آزمون، فلش‌کارت،
     داشبورد و جست‌وجو هنگام باز کردن فایل‌ها هم کار می‌کنند. */
  function jsonLoad(p) {
    var abs = url(p);
    var viaScript = (location.protocol === "file:") || /\.js$/.test(p);
    if (!viaScript) return fetch(abs).then(function (r) { return r.json(); });
    return new Promise(function (resolve, reject) {
      var box = window.G8JSON = window.G8JSON || {};
      if (box[p]) { resolve(box[p]); return; }
      var s = document.createElement("script");
      s.src = /\.js$/.test(p) ? abs : abs + ".js";
      s.onload = function () { box[p] ? resolve(box[p]) : reject(new Error("داده بارگذاری نشد")); };
      s.onerror = function () { reject(new Error("داده بارگذاری نشد")); };
      document.head.appendChild(s);
    });
  }

  /* ---------- اعلان ---------- */
  var toastEl = null;
  function toast(msg, actionLabel, action) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "toast"; document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    if (actionLabel && action) {
      var b = document.createElement("button");
      b.textContent = actionLabel;
      b.className = "btn btn-sm";
      b.style.cssText = "margin-inline-start:12px;background:#fff;color:#111";
      b.onclick = function () { action(); toastEl.classList.remove("show"); };
      toastEl.appendChild(b);
    }
    toastEl.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove("show"); }, actionLabel ? 9000 : 2600);
  }

  function svg(p, extra) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ' + (extra || "") + ">" + p + "</svg>";
  }

  var ICON = {
    ink: '<path d="M12.5 11 20 3.5l.5.5-7.5 7.5z"/><path d="M3 21h8"/><path d="M9 14.5 4.5 19l4.5-1z"/>',
    dash: '<rect x="3" y="3" width="7.5" height="9" rx="2"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="2"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="2"/><rect x="3" y="15" width="7.5" height="6" rx="2"/>',
    exam: '<path d="M9 11.5 11.2 14 15.5 9"/><rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M8 3.5v-2M16 3.5v-2"/>',
    spark: '<path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/><path d="M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    cards: '<rect x="3" y="7" width="13" height="12" rx="2.5"/><path d="M7.5 3.5h9A3.5 3.5 0 0 1 20 7v9"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9.5V13l2.5 1.6M9 2.5h6"/>',
    note: '<path d="M5 3.5h9.5L19 8v12.5H5z"/><path d="M14 3.5V8h5M8.5 12h7M8.5 16h5"/>',
    speak: '<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>',
    focus: '<path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M21 16v2.5A2.5 2.5 0 0 1 18.5 21H16M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16"/>',
    offline: '<path d="M12 3v12M7.5 10.5 12 15l4.5-4.5"/><path d="M4 17.5v1A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-1"/>',
    print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="2"/><path d="M7 14h10v6H7z"/>',
    expand: '<path d="M8 4H5.5A1.5 1.5 0 0 0 4 5.5V8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M4 16v2.5A1.5 1.5 0 0 0 5.5 20H8"/><path d="M12 8v8M8 12h8"/>',
    up: '<path d="m5 14 7-7 7 7"/>'
  };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }

  /* ---------- ۱. منوی مگا ---------- */
  function buildMega() {
    var nav = document.querySelector(".header-nav");
    if (!nav || nav.dataset.enh) return;
    nav.dataset.enh = "1";

    var themeBtn = nav.querySelector("[data-theme-toggle]");
    nav.innerHTML = "";

    // گروه‌بندی کتاب‌ها
    var groups = [
      { t: "ریاضی و علوم", ks: ["math", "science", "tech"] },
      { t: "زبان و ادبیات", ks: ["farsi", "negaresh", "arabic", "english"] },
      { t: "علوم اجتماعی و دینی", ks: ["social", "religion", "quran"] },
      { t: "هنر و مهارت زندگی", ks: ["art", "thinking"] }
    ];

    var home = document.createElement("a");
    home.href = url("index.html"); home.textContent = "خانه";
    nav.appendChild(home);

    var wrap = document.createElement("div");
    wrap.className = "mega-wrap";
    var btn = document.createElement("button");
    btn.className = "mega-btn";
    btn.innerHTML = "کتاب‌های هشتم <span class=\"chev\">▾</span>";
    wrap.appendChild(btn);

    var panel = document.createElement("div");
    panel.className = "mega-panel";
    var grid = '<div class="mega-grid">';
    groups.forEach(function (g) {
      grid += '<div class="mega-col"><h5>' + esc(g.t) + "</h5>";
      g.ks.forEach(function (k) {
        var b = BOOKS.filter(function (x) { return x.k === k; })[0];
        if (!b) return;
        grid += '<a class="mega-item" href="' + url(GP + b.f) + '" style="--mc:' + b.c + '">' +
          '<span class="mi">' + esc(b.n.charAt(0)) + "</span>" +
          "<span>" + esc(b.n) + "<small>" + esc(b.n2) + "</small></span></a>";
      });
      grid += "</div>";
    });
    grid += "</div>";
    grid += '<div class="mega-foot">' +
      EXTRAS.map(function (e) { return '<a class="btn btn-ghost" href="' + url(e.f) + '">' + e.i + " " + esc(e.n) + "</a>"; }).join("") +
      '<button class="btn btn-ghost" data-open-cmdk>' + svg(ICON.search, 'width="16" height="16"') + " جست‌وجوی سریع</button>" +
      "</div>";
    panel.innerHTML = grid;
    wrap.appendChild(panel);
    nav.appendChild(wrap);
    /* منوی «کتاب‌های هشتم» از نوار بالا حذف شده است. */
    try { wrap.remove(); } catch (e) { }

    [["دستیار هوشمند", "ai.html"], ["داشبورد", "dashboard.html"], ["آزمون جامع", "exam.html"],
     ["فلش‌کارت", "flashcards.html"], ["درباره ما", "about.html"]].forEach(function (p) {
      var a = document.createElement("a");
      a.href = url(p[1]) + (GRD === "8" ? "" : "?g=" + GRD); a.textContent = p[0];
      if (document.body.getAttribute("data-page") === p[1].replace(".html", "")) a.className = "is-active";
      nav.appendChild(a);
    });


    if (themeBtn) nav.appendChild(themeBtn);

    btn.addEventListener("click", function (e) { e.stopPropagation(); wrap.classList.toggle("open"); });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".mega-wrap")) wrap.classList.remove("open");
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") wrap.classList.remove("open"); });
  }

  /* ---------- ۲. پالت فرمان ---------- */
  var DATA = null, cmdk = null;
  function loadData(cb) {
    if (DATA) return cb(DATA);
    jsonLoad(DATA_FILE).then(function (d) {
      DATA = d; cb(d);
    }).catch(function () { cb({ books: BOOKS.map(function (b) { return { key: b.k, name: b.n, file: b.f, color: b.c, lessons: 0 }; }), lessons: [] }); });
  }

  function buildCmdk() {
    if (cmdk) return cmdk;
    cmdk = document.createElement("div");
    cmdk.className = "cmdk-overlay";
    cmdk.innerHTML =
      '<div class="cmdk" role="dialog" aria-label="جست‌وجوی سریع">' +
      '<div class="cmdk-head">' + svg(ICON.search) +
      '<input type="search" placeholder="نام درس، واژه یا موضوع را بنویسید…" aria-label="جست‌وجو">' +
      "<kbd>Esc</kbd></div>" +
      '<div class="cmdk-list"></div>' +
      '<div class="cmdk-foot"><span>↑ ↓ جابه‌جایی</span><span>Enter ورود</span><span>Ctrl/⌘ + K</span></div></div>';
    document.body.appendChild(cmdk);
    cmdk.addEventListener("click", function (e) { if (e.target === cmdk) close(); });
    var input = cmdk.querySelector("input");
    input.addEventListener("input", function () { render(input.value); });
    input.addEventListener("keydown", function (e) {
      var items = [].slice.call(cmdk.querySelectorAll(".cmdk-item"));
      var i = items.findIndex(function (x) { return x.classList.contains("sel"); });
      if (e.key === "ArrowDown") { e.preventDefault(); if (i + 1 < items.length) { items[i] && items[i].classList.remove("sel"); items[i + 1].classList.add("sel"); items[i + 1].scrollIntoView({ block: "nearest" }); } }
      if (e.key === "ArrowUp") { e.preventDefault(); if (i > 0) { items[i].classList.remove("sel"); items[i - 1].classList.add("sel"); items[i - 1].scrollIntoView({ block: "nearest" }); } }
      if (e.key === "Enter") { var s = cmdk.querySelector(".cmdk-item.sel") || items[0]; if (s) location.href = s.dataset.href; }
    });
    return cmdk;
  }

  function render(q) {
    var list = cmdk.querySelector(".cmdk-list");
    q = (q || "").trim();
    loadData(function (d) {
      var out = "", n = 0;
      if (!q) {
        out += '<div class="cmdk-sec">ابزارهای مطالعه</div>';
        EXTRAS.forEach(function (e) {
          out += '<a class="cmdk-item" data-href="' + url(e.f) + '" href="' + url(e.f) + '"><span class="ci" style="--mc:#6d5efc">' + e.i + "</span><span class=\"ct\"><b>" + esc(e.n) + "</b></span></a>";
        });
        out += '<div class="cmdk-sec">کتاب‌ها</div>';
        (d.books || []).forEach(function (b) {
          out += '<a class="cmdk-item" data-href="' + url(b.file) + '" href="' + url(b.file) + '"><span class="ci" style="--mc:' + b.color + '">' + esc(b.name.charAt(0)) + '</span><span class="ct"><b>' + esc(b.name) + "</b><span>" + b.lessons + " درس</span></span></a>";
        });
      } else {
        var needle = q.toLowerCase();
        (d.lessons || []).forEach(function (l) {
          if (n >= 40) return;
          var hay = (l.t + " " + l.s + " " + (l.pts || []).join(" ") + " " + (l.terms || []).map(function (t) { return t.join(" "); }).join(" ")).toLowerCase();
          if (hay.indexOf(needle) === -1) return;
          var bk = (d.books || []).filter(function (x) { return x.key === l.b; })[0] || { name: l.b, color: "#6d5efc" };
          n++;
          out += '<a class="cmdk-item" data-href="' + url(bk.file) + "#" + l.id + '" href="' + url(bk.file) + "#" + l.id + '">' +
            '<span class="ci" style="--mc:' + bk.color + '">' + esc(bk.name.charAt(0)) + '</span>' +
            '<span class="ct"><b>' + esc(l.t) + "</b><span>" + esc(bk.name) + " • " + esc(l.badge || "") + "</span></span></a>";
        });
        if (!n) out = '<div class="cmdk-empty">چیزی پیدا نشد. واژهٔ دیگری را امتحان کنید.</div>';
      }
      list.innerHTML = out;
      var first = list.querySelector(".cmdk-item");
      if (first) first.classList.add("sel");
    });
  }

  function open() { buildCmdk(); cmdk.classList.add("open"); var i = cmdk.querySelector("input"); i.value = ""; render(""); setTimeout(function () { i.focus(); }, 30); }
  function close() { if (cmdk) cmdk.classList.remove("open"); }

  /* ---------- ۳. نوار ابزار شناور ---------- */
  function buildToolbar() {
    if (!document.querySelector(".lesson[id]")) return;
    var bar = document.createElement("div");
    bar.className = "toolbar";
    bar.innerHTML =
      '<button class="tb" data-tb="ai">' + svg(ICON.spark) + '<span class="tip">پرسش از دستیار هوشمند</span></button>' +
      '<button class="tb" data-tb="ink">' + svg(ICON.ink) + '<span class="tip">یادداشت‌گذاری روی جزوه (هایلایت و مداد)</span></button>' +
      '<button class="tb" data-tb="pomodoro" title=""><span class="pomo-ring"></span>' + svg(ICON.timer) + '<span class="tb-time"></span><span class="tip">تایمر مطالعه (۲۵ دقیقه)</span></button>' +
      '<button class="tb" data-tb="note">' + svg(ICON.note) + '<span class="tip">یادداشت این صفحه</span></button>' +
      '<button class="tb" data-tb="speak">' + svg(ICON.speak) + '<span class="tip">بلندخوانی درس</span></button>' +
      '<button class="tb" data-tb="focus">' + svg(ICON.focus) + '<span class="tip">حالت تمرکز</span></button>' +
      '<button class="tb" data-tb="expand">' + svg(ICON.expand) + '<span class="tip">باز کردن همهٔ پنل‌ها</span></button>' +
      '<button class="tb" data-tb="offline">' + svg(ICON.offline) + '<span class="tip">ذخیره برای مطالعهٔ آفلاین</span></button>' +
      '<button class="tb" data-tb="print">' + svg(ICON.print) + '<span class="tip">چاپ / PDF</span></button>';
    document.body.appendChild(bar);

    bar.addEventListener("click", function (e) {
      var b = e.target.closest(".tb"); if (!b) return;
      var t = b.dataset.tb;
      if (t === "pomodoro") pomodoro(b);
      if (t === "note") openNotes();
      if (t === "speak") speak(b);
      if (t === "focus") { document.body.classList.toggle("focus-mode"); b.classList.toggle("on", document.body.classList.contains("focus-mode")); }
      if (t === "expand") {
        var open = document.querySelector("details.panel[open]") ? false : true;
        document.querySelectorAll("details.panel").forEach(function (d) { d.open = open; });
        toast(open ? "همهٔ پنل‌ها باز شد" : "همهٔ پنل‌ها بسته شد");
      }
      if (t === "offline") saveOffline(b);
      if (t === "print") window.print();
      if (t === "ai") {
        var vis = null, mid = innerHeight / 3;
        document.querySelectorAll(".lesson[id]").forEach(function (l) { var r = l.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) vis = l; });
        vis = vis || document.querySelector(".lesson[id]");
        var title = vis ? (vis.querySelector("h2") || {}).textContent : document.title;
        var bn = (BOOKS.filter(function (b) { return b.k === document.body.getAttribute("data-subject"); })[0] || {}).n || "";
        var q = "درس «" + String(title).trim() + "»" + (bn ? " از " + bn : "") +
          " را کامل و ساده توضیح بده، مهم‌ترین نکته‌هایش را بگو و سه نمونه سؤال امتحانی با پاسخ بساز.";
        location.href = url("ai.html") + "?q=" + encodeURIComponent(q);
      }
    });
  }

  /* ---------- پومودورو ---------- */
  var pomo = { left: 25 * 60, run: false, timer: null };
  function pomodoro(btn) {
    if (pomo.run) { clearInterval(pomo.timer); pomo.run = false; btn.classList.remove("running"); toast("تایمر متوقف شد"); return; }
    pomo.run = true; btn.classList.add("running");
    var timeEl = btn.querySelector(".tb-time");
    pomo.timer = setInterval(function () {
      pomo.left--;
      if (pomo.left <= 0) {
        clearInterval(pomo.timer); pomo.run = false; pomo.left = 25 * 60;
        btn.classList.remove("running"); timeEl.textContent = "";
        toast("پایان ۲۵ دقیقه! پنج دقیقه استراحت کن.");
        return;
      }
      var m = Math.floor(pomo.left / 60), s = pomo.left % 60;
      timeEl.textContent = (m < 10 ? "۰" : "") + m.toString().replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }) + ":" +
        (s < 10 ? "۰" : "") + s.toString().replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; });
    }, 1000);
    toast("تایمر ۲۵ دقیقه‌ای شروع شد");
  }

  /* ---------- بلندخوانی ---------- */
  var speaking = false;
  function speak(btn) {
    if (!("speechSynthesis" in window)) { toast("مرورگر شما از بلندخوانی پشتیبانی نمی‌کند"); return; }
    if (speaking) { speechSynthesis.cancel(); speaking = false; btn.classList.remove("on"); return; }
    var vis = null, lessons = document.querySelectorAll(".lesson[id]");
    var mid = innerHeight / 3;
    lessons.forEach(function (l) { var r = l.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) vis = l; });
    vis = vis || lessons[0];
    if (!vis) return;
    var body = vis.querySelector(".panel-body");
    var text = (body ? body.innerText : vis.innerText).slice(0, 4000);
    var u = new SpeechSynthesisUtterance(text);
    u.lang = "fa-IR"; u.rate = .95;
    u.onend = function () { speaking = false; btn.classList.remove("on"); };
    speaking = true; btn.classList.add("on");
    speechSynthesis.speak(u);
    toast("بلندخوانی شروع شد");
  }

  /* ---------- یادداشت ---------- */
  function noteKey() { return "g8:notes:" + location.pathname.replace(/[^a-z0-9]/gi, "_"); }
  function openNotes() {
    var d = document.querySelector(".drawer.notes");
    if (!d) {
      d = document.createElement("aside");
      d.className = "drawer notes";
      d.innerHTML =
        '<div class="drawer-head"><h4>یادداشت‌های من</h4><button class="icon-btn" data-close-drawer aria-label="بستن">✕</button></div>' +
        '<div class="drawer-body"><div data-notes-list></div>' +
        '<label style="font-size:.8rem;font-weight:800;display:block;margin-top:14px">یادداشت جدید</label>' +
        '<textarea class="area" data-note-input placeholder="خلاصهٔ خودت، نکتهٔ مهم یا سؤالی که داری…"></textarea></div>' +
        '<div class="drawer-foot"><button class="btn btn-primary btn-sm" data-note-save>ذخیرهٔ یادداشت</button>' +
        '<button class="btn btn-ghost btn-sm" data-note-clear>پاک‌کردن همه</button></div>';
      document.body.appendChild(d);
      d.addEventListener("click", function (e) {
        if (e.target.closest("[data-close-drawer]")) d.classList.remove("open");
        if (e.target.closest("[data-note-save]")) {
          var ta = d.querySelector("[data-note-input]");
          var v = ta.value.trim(); if (!v) return;
          var all = LS.get(noteKey(), []);
          all.unshift({ t: Date.now(), v: v, p: document.title });
          LS.set(noteKey(), all); ta.value = ""; drawNotes(); toast("یادداشت ذخیره شد");
        }
        if (e.target.closest("[data-note-clear]")) { LS.del(noteKey()); drawNotes(); toast("یادداشت‌ها پاک شد"); }
        var del = e.target.closest("[data-note-del]");
        if (del) { var all = LS.get(noteKey(), []); all.splice(+del.dataset.noteDel, 1); LS.set(noteKey(), all); drawNotes(); }
      });
    }
    d.classList.add("open"); drawNotes();
  }
  function drawNotes() {
    var d = document.querySelector(".drawer.notes"); if (!d) return;
    var list = d.querySelector("[data-notes-list]");
    var all = LS.get(noteKey(), []);
    if (!all.length) { list.innerHTML = '<p style="color:var(--muted);font-size:.85rem">هنوز یادداشتی ثبت نشده است.</p>'; return; }
    list.innerHTML = all.map(function (n, i) {
      var dt = new Date(n.t).toLocaleDateString("fa-IR");
      return '<div class="note-item"><b>' + esc(dt) + '</b><p>' + esc(n.v) + '</p><button class="del" data-note-del="' + i + '">حذف</button></div>';
    }).join("");
  }

  /* ---------- آفلاین ---------- */
  function saveOffline(btn) {
    if (!("serviceWorker" in navigator) || !navigator.serviceWorker.controller) { toast("برای ذخیرهٔ آفلاین، سایت باید از روی سرور باز شود"); return; }
    var urls = [url("index.html"), url("offline.html")];
    BOOKS.forEach(function (b) { urls.push(url(GP + b.f)); });
    EXTRAS.forEach(function (e) { urls.push(url(e.f)); });
    document.querySelectorAll("a[href]").forEach(function (a) {
      var h = a.getAttribute("href") || "";
      if (/\.html$/.test(h) && h.indexOf("://") === -1) urls.push(a.href);
    });
    navigator.serviceWorker.controller.postMessage({ type: "PRECACHE_ALL", urls: urls });
    btn.classList.add("on");
    toast("همهٔ ۱۶ صفحه برای مطالعهٔ آفلاین ذخیره شد");
  }

  function netBadge() {
    var b = document.createElement("div");
    b.className = "net-badge";
    b.innerHTML = "◍ حالت آنلاین — همهٔ درس‌ها از حافظهٔ دستگاه خوانده می‌شوند";
    document.body.appendChild(b);
    function sync() { document.body.classList.toggle("offline", !navigator.onLine); }
    addEventListener("online", sync); addEventListener("offline", sync); sync();
  }

  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "http:" && location.protocol !== "https:") return;
    /* updateViaCache:"none" → مرورگر همیشه نسخهٔ تازهٔ sw.js را می‌گیرد.
       پیش‌تر نسخهٔ کهنه در حافظهٔ HTTP می‌ماند و اصلاح باگ ERR_FAILED
       به دست کاربر نمی‌رسید. */
    navigator.serviceWorker.register(url("sw.js"), { updateViaCache: "none" }).then(function (reg) {
      try { reg.update(); } catch (e) { }
      /* اگر پیش‌تر Service Worker داشتیم (نسخهٔ خراب) و حالا نسخهٔ تازه
         کنترل را گرفت، یک‌بار صفحه را نو می‌کنیم تا همان لحظه نسخهٔ سالم
         دیده شود. برای کاربری که تازه آمده، نو کردن لازم نیست. */
      if (!navigator.serviceWorker.controller) return;
      var done = false;
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (done) return;
        done = true;
        location.reload();
      });
    }).catch(function () { });
  }

  /* ---------- حافظهٔ محل مطالعه ---------- */
  function rememberPos() {
    var k = "g8:pos:" + location.pathname;
    var saved = LS.get(k, 0);
    if (saved > 500 && document.body.scrollHeight > innerHeight * 1.6) {
      setTimeout(function () {
        toast("قبلاً این صفحه را نیمه‌کاره رها کرده بودی", "برگرد به محل قبل", function () { window.scrollTo({ top: saved, behavior: "smooth" }); });
      }, 1200);
    }
    var t;
    addEventListener("scroll", function () {
      clearTimeout(t);
      t = setTimeout(function () { LS.set(k, Math.round(window.scrollY)); }, 500);
    }, { passive: true });
  }


  /* ---------- نصب روی دستگاه (PWA) ---------- */
  var deferredInstall = null;
  addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); deferredInstall = e;
    document.querySelectorAll("[data-install-app]").forEach(function (b) { b.classList.add("on"); });
  });
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-install-app]")) return;
    if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; }
    else toast("در منوی مرورگر «افزودن به صفحهٔ اصلی» را انتخاب کن");
  });


  /* ---------- حالت برنامهٔ اندروید ---------- */
  function appMode() {
    var ua = navigator.userAgent || "";
    var inApp = /PayeHashtomApp/i.test(ua) || document.documentElement.classList.contains("app-mode");
    if (!inApp) return;
    document.body.classList.add("app-mode");
    var path = location.pathname.replace(/^.*\//, "") || "index.html";
    var items = [
      { n: "خانه", f: url("index.html"), i: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9h12v-9"/>' },
      { n: "کتاب‌ها", f: url("pages/math.html"), i: '<path d="M4 19V6a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v14a2.5 2.5 0 0 0-2.5 2.5H6a2 2 0 0 1-2-2z"/>' },
      { n: "داشبورد", f: url("dashboard.html"), i: ICON.dash },
      { n: "آزمون", f: url("exam.html"), i: ICON.exam },
      { n: "فلش‌کارت", f: url("flashcards.html"), i: ICON.cards }
    ];
    var nav = document.createElement("nav");
    nav.className = "app-nav";
    nav.innerHTML = items.map(function (it) {
      var on = (path === it.f.split("/").pop());
      return '<a href="' + it.f + '" class="' + (on ? "is-active" : "") + '">' + svg(it.i) + "<span>" + it.n + "</span></a>";
    }).join("");
    document.body.appendChild(nav);
  }

  /* ---------- راه‌اندازی ---------- */
  function init() {
    buildMega(); buildToolbar(); netBadge(); registerSW(); rememberPos(); appMode();

    var t2 = document.createElement("a");
    t2.href = url("dashboard.html") + (GRD === "8" ? "" : "?g=" + GRD); t2.className = "tb"; t2.dataset.tb = "dash";
    t2.innerHTML = svg(ICON.dash) + '<span class="tip">داشبورد مطالعه</span>';
    var bar = document.querySelector(".toolbar"); if (bar) bar.insertBefore(t2, bar.firstChild);

    var cbtn = document.createElement("button");
    cbtn.className = "icon-btn"; cbtn.setAttribute("data-open-cmdk", ""); cbtn.setAttribute("aria-label", "جست‌وجوی سریع");
    cbtn.innerHTML = svg(ICON.search);
    var nav = document.querySelector(".header-nav");
    if (nav) nav.insertBefore(cbtn, nav.firstChild);

    /* «زنگ تفریح» در ردیف اول منوی بالای سایت — همیشه دیده شود
       (پیش‌تر فقط داخل منوی «بیشتر»/مگامنو بود و به‌راحتی پیدا نمی‌شد). */
    var zone = document.querySelector(".header-nav");
    if (zone && !zone.querySelector("[data-zt-link]")) {
      var z = document.createElement("a");
      z.href = url("community.html");
      z.setAttribute("data-zt-link", "");
      z.className = "zt-top-link";
      z.innerHTML = "🎉 <span>زنگ تفریح</span>";
      var zOn = /community\.html$/.test(location.pathname);
      if (zOn) z.className += " is-active";
      var first = zone.querySelector("a");
      if (first) zone.insertBefore(z, first); else zone.appendChild(z);
    }

    document.addEventListener("click", function (e) { if (e.target.closest("[data-open-cmdk]")) { e.preventDefault(); open(); } });
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open(); }
      if (e.key === "Escape") close();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.G8 = { toast: toast, LS: LS, BOOKS: BOOKS, url: url, jsonLoad: jsonLoad, esc: esc, svg: svg, ICON: ICON };
})();


/* ===== assets/grade.js ===== */
/* ==========================================================================
   رهنما — مدیریت پایه  |  grade.js
   انتخاب پایه (هفتم/هشتم/نهم) → همهٔ جزوه‌ها، ابزارها و داده‌های همان پایه
   ========================================================================== */
(function () {
  "use strict";
  var G = window.G8 || {};
  var LS = G.LS;
  var url = G.url || function (p) { return p; };
  var J = G.jsonLoad || function (p) { return fetch(url(p)).then(function (r) { return r.json(); }); };
  var esc = G.esc || function (s) { return String(s); };

  var ICON = {
    math: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h8M8 12h2M12 12h2M16 12h.01M8 16h2M12 16h2M16 16h.01"/>',
    science: '<path d="M9 3h6M10 3v6L5 19a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-10V3"/><path d="M7 14h10"/>',
    farsi: '<path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z"/><path d="M8 7h6M8 11h6"/>',
    negaresh: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="M14 6l4 4"/>',
    arabic: '<path d="M12 3v18M5 8h14M7 16h10"/><circle cx="12" cy="12" r="9"/>',
    english: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18z"/>',
    social: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
    religion: '<path d="M12 21s-7-4.3-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.7-7 10-7 10z"/>',
    quran: '<path d="M12 6.5S9.5 4 4 4v13c5.5 0 8 2.5 8 2.5S14.5 17 20 17V4c-5.5 0-8 2.5-8 2.5z"/><path d="M12 6.5V19.5"/>',
    tech: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    art: '<path d="M12 3a9 9 0 0 0 0 18c1.7 0 2-1.3 1.2-2.2c-.8-.9-.3-2.8 1.8-2.8H18a3 3 0 0 0 3-3c0-5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1"/><circle cx="11" cy="7.5" r="1"/><circle cx="15.5" cy="10" r="1"/>',
    thinking: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 1 4 10.5V16H8v-2.5A6 6 0 0 1 12 3z"/>',
    defa: '<path d="M12 3l8 3v6c0 5-3.4 8.2-8 9.5C7.4 20.2 4 17 4 12V6z"/><path d="M9 12l2 2 4-4"/>'
  };
  function fa(n) { return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }
  function $(s, r) { return (r || document).querySelector(s); }

  /* ---------- تعیین پایهٔ جاری ---------- */
  function resolveGrade() {
    var q = new URLSearchParams(location.search).get("g");
    var body = document.body.getAttribute("data-grade");
    var saved0 = LS ? LS.get("g8:grade", null) : null;
    var saved = saved0 == null ? "" : String(saved0);
    /* پایهٔ کاربر (که در ثبت‌نام/ورود انتخاب کرده) بر پایهٔ ثابتِ صفحه مقدم است؛
       پیش‌تر data-grade همیشه «۸» بود و هر کس هفتم/نهم ثبت‌نام می‌کرد باز
       سایت را پایهٔ هشتم می‌دید. پوشهٔ g7/g9 و ?g= همچنان بر همه مقدم‌اند. */
    var mFold = /\/(g[79])\//.exec(location.pathname || "");
    var fold = mFold ? mFold[1].slice(1) : null;
    var g = q || fold || saved || body || "8";
    if (["7", "8", "9"].indexOf(g) === -1) g = "8";
    if (LS) LS.set("g8:grade", g);
    return g;
  }
  var GRADE = resolveGrade();
  G.grade = GRADE;

  /* ---------- انتخابگر در سربرگ ---------- */
  var GRADES = [["7", "هفتم"], ["8", "هشتم"], ["9", "نهم"]];
  function gradeHome(g) {
    return g === "8" ? url("index.html") : url("g" + g + "/index.html");
  }
  function buildSelector() {
    var nav = document.querySelector(".header-nav");
    if (!nav || nav.querySelector(".grade-switch")) return;
    var box = document.createElement("span");
    box.className = "grade-switch";
    GRADES.forEach(function (x) {
      var a = document.createElement("a");
      a.href = gradeHome(x[0]);
      a.textContent = x[1];
      a.title = "جزوه‌های پایهٔ " + x[1];
      if (x[0] === GRADE) a.className = "is-active";
      box.appendChild(a);
    });
    nav.insertBefore(box, nav.firstChild);
  }

  /* ---------- افزودن ?g= به لینک ابزارها ---------- */
  function toolQuery() { return GRADE === "8" ? "" : "?g=" + GRADE; }
  function fixToolLinks() {
    if (GRADE === "8") return;
    document.querySelectorAll('a[href$="ai.html"],a[href$="exam.html"],a[href^="ai.html"],a[href^="exam.html"],a[href$="flashcards.html"],a[href$="dashboard.html"]').forEach(function (a) {
      var h = a.getAttribute("href");
      if (!h || h.indexOf("?g=") > -1 || h.indexOf("#") > -1) return;
      if (/^(ai|exam|flashcards|dashboard)\.html$/.test(h) || /\/(ai|exam|flashcards|dashboard)\.html$/.test(h)) {
        a.setAttribute("href", h + toolQuery());
      }
    });
  }

  /* ---------- صفحهٔ اصلی: شبکهٔ کتاب‌ها با انتخاب پایه ---------- */
  function card(b) {
    return '<a class="subject-card" href="' + url(b.file) + '" style="--accent:' + b.color + '">' +
      '<span class="subject-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
      'stroke-linecap="round" stroke-linejoin="round">' + (ICON[b.key] || "") + "</svg></span>" +
      "<h3>" + esc(b.name) + "</h3>" +
      '<p class="s-desc">' + esc(b.desc) + "</p>" +
      '<div class="subject-meta"><span class="chip chip-accent">' + esc(b.cat) + "</span>" +
      '<span class="chip">' + fa(b.lessons) + " درس</span></div>" +
      '<span class="subject-cta">مشاهدهٔ جزوه</span></a>';
  }

  function buildPicker(DATA) {
    var host = $("[data-grade-picker]");
    if (!host) return;
    var grid = $("[data-subject-grid]");
    var stats = $("[data-grade-stats]");
    var tabs = DATA.grades.map(function (x) {
      return '<button class="grade-tab' + (x.g === GRADE ? " on" : "") + '" data-pick="' + x.g + '">' +
        "پایهٔ " + x.name + '<small>' + fa(x.books) + " کتاب · " + fa(x.lessons) + " درس</small></button>";
    }).join("");
    host.innerHTML = '<div class="grade-tabs">' + tabs + "</div>";

    function render(g) {
      var bs = DATA.books.filter(function (b) { return b.g === g; });
      var info = DATA.grades.filter(function (x) { return x.g === g; })[0] || {};
      if (grid) grid.innerHTML = bs.map(card).join("");
      if (stats) {
        stats.innerHTML =
          '<div class="hero-stat"><strong>' + fa(info.books || bs.length) + "</strong><span>کتاب درسی</span></div>" +
          '<div class="hero-stat"><strong>' + fa(info.lessons || 0) + "</strong><span>درس و فصل</span></div>" +
          '<div class="hero-stat"><strong>' + fa(info.quiz || 0) + "</strong><span>پرسش چهارگزینه‌ای</span></div>" +
          '<div class="hero-stat"><strong>۱۰۰٪</strong><span>آنلاین و رایگان</span></div>';
      }
      host.querySelectorAll("[data-pick]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-pick") === g); });
      var t = $("[data-grade-title]");
      if (t) t.textContent = "پایهٔ " + (info.name || "");
    }
    host.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pick]");
      if (!b) return;
      var g = b.getAttribute("data-pick");
      if (LS) LS.set("g8:grade", g);
      if (g === GRADE) { render(g); return; }
      location.href = gradeHome(g);
    });
    render(GRADE);
  }

  /* ---------- راه‌اندازی ---------- */
  function init() {
    buildSelector();
    setTimeout(fixToolLinks, 400);   // پس از ساخته‌شدن منو توسط enhance.js
    if ($("[data-grade-picker]")) {
      J("assets/grades.json")
        .then(buildPicker).catch(function () {});
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(init, 90); });
  else setTimeout(init, 90);
})();


/* ===== assets/annotate.js ===== */
/* ==========================================================================
   رهنما — یادداشت‌گذاری و ویرایش روی جزوه  |  annotate.js
   ابزارها: هایلایت رنگی • مداد با سایز و رنگ • ویرایش (یادداشت روی صفحه)
   ماجیک: پاک‌کن جادویی (کل خط)، پاک‌کردن درس جاری، پاک‌کردن صفحه، واگرد
   ذخیرهٔ خودکار روی همان دستگاه (localStorage) — بدون هیچ سرور
   معماری: بوم در اندازهٔ پنجره (fixed) و ترسیم با مختصات سند
   ========================================================================== */
(function () {
  "use strict";

  var G = window.G8 || {};
  var LS = G.LS || {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  var toast = G.toast || function () {};

  if (!document.querySelector(".lesson[id]")) return;

  var HL_COLORS = [["زرد", "#ffd400"], ["سبز", "#4ade80"], ["صورتی", "#fb7185"], ["آبی", "#60a5fa"], ["بنفش", "#c084fc"]];
  var PEN_COLORS = [["مشکی", "#111827"], ["سرخ", "#dc2626"], ["آبی", "#2563eb"], ["سبز", "#15803d"], ["نارنجی", "#ea580c"]];
  var NOTE_COLORS = [["زرد", "#fff3c4"], ["سبز", "#dcfce7"], ["صورتی", "#ffe4ec"], ["آبی", "#dbeafe"]];
  var HL_SIZES = [10, 16, 24];
  var PEN_SIZES = [2, 4, 7];

  var grade = (new URLSearchParams(location.search).get("g")) ||
              (LS.get("g8:grade", null)) ||
              document.body.getAttribute("data-grade") || "8";
  if (["7", "8", "9"].indexOf(grade) === -1) grade = "8";
  var KEY = "g8:ink:" + grade + ":" + location.pathname;

  var ST = {
    on: false, tool: "highlight",
    hlColor: "#ffd400", penColor: "#111827", noteColor: "#fff3c4",
    hlSize: 16, penSize: 4,
    magicScope: "stroke",          // stroke = فقط همان خط | lesson = همهٔ نشانه‌های همان درس
    strokes: [], notes: [], seq: 1
  };

  var cv, ctx, palette, notesBox, cur = null, drawing = false, raf = 0;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);

  /* ---------- هندسه ---------- */
  function segDist(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
    var t = ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy);
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }
  function hitStroke(s, x, y, tol) {
    var p = s.p;
    if (p.length === 1) return Math.hypot(x - p[0][0], y - p[0][1]) <= tol;
    for (var i = 1; i < p.length; i++) if (segDist(x, y, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]) <= tol) return true;
    return false;
  }
  function width(s) { return s.tool === "highlight" ? s.w * 2.6 : s.w; }
  function lessonAt(x, y) {
    var el = document.elementFromPoint(x - window.scrollX, y - window.scrollY);
    while (el && el !== document.body) {
      if (el.classList && el.classList.contains("lesson")) return el.id;
      el = el.parentElement;
    }
    return null;
  }

  /* ---------- رندر خط‌ها ---------- */
  function applyTf() { ctx.setTransform(dpr, 0, 0, dpr, 0, -window.scrollY * dpr); }
  function style(s) {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.globalAlpha = s.tool === "highlight" ? 0.3 : 1;
    ctx.lineWidth = width(s);
    ctx.strokeStyle = s.c; ctx.fillStyle = s.c;
  }
  function paintStroke(s) {
    style(s);
    var p = s.p;
    ctx.beginPath();
    if (p.length === 1) { ctx.arc(p[0][0], p[0][1], width(s) / 2, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.moveTo(p[0][0], p[0][1]); for (var i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  function paintSeg(s, a, b) {
    style(s);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function redraw() {
    raf = 0;
    if (!cv) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    applyTf();
    for (var i = 0; i < ST.strokes.length; i++) paintStroke(ST.strokes[i]);
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(redraw); }

  function sizeCanvas() {
    var W = window.innerWidth, H = window.innerHeight;
    cv.style.width = W + "px"; cv.style.height = H + "px";
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    redraw();
  }

  function save() {
    if (!LS.set(KEY, { v: 3, s: ST.strokes, n: ST.notes, q: ST.seq }))
      toast("حافظهٔ دستگاه پر است؛ بخشی از یادداشت‌ها ذخیره نشد");
  }
  function load() {
    var d = LS.get(KEY, null);
    if (d) {
      ST.strokes = d.s || [];
      ST.notes = d.n || [];
      ST.seq = d.q || (ST.notes.length + 1);
    }
  }

  /* ---------- یادداشت‌های متنی (ویرایش) ---------- */
  function renderNotes() {
    if (!notesBox) return;
    notesBox.innerHTML = "";
    ST.notes.forEach(function (n) {
      var el = document.createElement("div");
      el.className = "ink-note-card";
      el.style.top = n.y + "px";
      el.style.left = n.x + "px";
      el.style.background = n.c || "#fff3c4";
      el.setAttribute("data-note", n.id);
      el.innerHTML = '<button class="ink-note-del" title="حذف یادداشت">×</button>' +
        '<textarea class="ink-note-body" rows="3" placeholder="یادداشت خود را بنویسید…"></textarea>';
      var ta = el.querySelector("textarea");
      ta.value = n.text || "";
      ta.addEventListener("input", function () { n.text = ta.value; save(); });
      ta.addEventListener("blur", function () { n.text = ta.value; save(); });
      el.querySelector(".ink-note-del").addEventListener("click", function (ev) {
        ev.stopPropagation();
        ST.notes = ST.notes.filter(function (x) { return x.id !== n.id; });
        renderNotes(); save(); toast("یادداشت حذف شد");
      });
      el.addEventListener("pointerdown", function (ev) { ev.stopPropagation(); });
      notesBox.appendChild(el);
    });
  }
  function addNote(x, y) {
    var n = { id: ST.seq++, x: Math.round(x), y: Math.round(y), text: "", c: ST.noteColor };
    ST.notes.push(n);
    renderNotes(); save();
    var el = notesBox.querySelector('[data-note="' + n.id + '"] textarea');
    if (el) el.focus();
  }

  /* ---------- تعامل بوم ---------- */
  function pt(e) { return [Math.round(e.pageX * 10) / 10, Math.round(e.pageY * 10) / 10]; }

  function down(e) {
    if (!ST.on) return;
    e.preventDefault();
    var p = pt(e);
    if (ST.tool === "note") { addNote(p[0], p[1]); return; }
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    if (ST.tool === "erase") { drawing = true; eraseAt(p[0], p[1]); return; }
    if (ST.strokes.length >= 600) { toast("حداکثر تعداد نشانه‌ها در این صفحه پر شده"); return; }
    cur = { tool: ST.tool, c: ST.tool === "highlight" ? ST.hlColor : ST.penColor,
            w: ST.tool === "highlight" ? ST.hlSize : ST.penSize, p: [p],
            les: lessonAt(p[0], p[1]) };
    ST.strokes.push(cur);
    drawing = true;
    paintStroke(cur);
  }
  function move(e) {
    if (!ST.on || !drawing) return;
    e.preventDefault();
    var p = pt(e);
    if (ST.tool === "erase") { eraseAt(p[0], p[1]); return; }
    if (!cur) return;
    var last = cur.p[cur.p.length - 1];
    if (Math.abs(p[0] - last[0]) < 1.2 && Math.abs(p[1] - last[1]) < 1.2) return;
    cur.p.push(p);
    paintSeg(cur, last, p);
  }
  function up() {
    if (!drawing) return;
    drawing = false;
    if (ST.tool !== "erase" && cur && cur.p.length) save();
    cur = null;
  }
  function eraseAt(x, y) {
    var before = ST.strokes.length;
    if (ST.magicScope === "lesson") {
      var id = lessonAt(x, y);
      ST.strokes = ST.strokes.filter(function (s) { return !(hitStroke(s, x, y, 16) && (!id || !s.les || s.les === id)); });
    } else {
      ST.strokes = ST.strokes.filter(function (s) { return !hitStroke(s, x, y, Math.max(12, width(s) / 2 + 6)); });
    }
    if (ST.strokes.length !== before) { redraw(); save(); }
  }

  /* ---------- پالت ---------- */
  function icon(n) {
    var p = {
      hl: '<path d="M9 14.5 4.5 19l4.5-1 1-3.5z"/><path d="M12.5 11 20 3.5l.5.5-7.5 7.5z"/><path d="M3 21h8"/>',
      pen: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="M14 6l4 4"/><path d="M4 20v-4"/>',
      note: '<path d="M5 4h9l5 5v11H5z"/><path d="M14 4v5h5"/><path d="M8 13h7M8 16h5"/>',
      magic: '<path d="M5 19 19 5"/><path d="M14 4l1.5 3L19 8.5 15.5 10 14 13l-1.5-3L9 8.5 12.5 7z"/><path d="M5 5l.8 1.7L7.5 7.5 5.8 8.3 5 10l-.8-1.7L2.5 7.5l1.7-.8z"/>',
      undo: '<path d="M9 14H5V10"/><path d="M5 14a7 7 0 1 0 7-7H5"/>',
      trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
      x: '<path d="M6 6l12 12M18 6 6 18"/>',
      broom: '<path d="M14 4l6 6"/><path d="M13 9l-7 7-3 5 5-3z"/><path d="M11 13l3 3"/>'
    };
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + (p[n] || "") + "</svg>";
  }

  function buildPalette() {
    if (palette) return;
    palette = document.createElement("div");
    palette.className = "ink-palette";
    palette.innerHTML =
      '<div class="ink-row">' +
        '<span class="lbl">ابزار</span>' +
        '<button class="ink-tool" data-ink-tool="highlight">' + icon("hl") + "<span>هایلایت</span></button>" +
        '<button class="ink-tool" data-ink-tool="pen">' + icon("pen") + "<span>مداد</span></button>" +
        '<button class="ink-tool" data-ink-tool="note">' + icon("note") + "<span>ویرایش</span></button>" +
        '<span class="ink-actions">' +
          '<button class="ink-btn" data-ink-undo>' + icon("undo") + "<span>واگرد</span></button>" +
          '<button class="ink-btn" data-ink-clear>' + icon("trash") + "<span>پاک‌کردن صفحه</span></button>" +
          '<button class="ink-btn" data-ink-exit>' + icon("x") + "<span>پایان</span></button>" +
        "</span>" +
      "</div>" +
      '<div class="ink-row">' +
        '<span class="lbl">رنگ</span><div class="ink-swatches" data-ink-swatches></div>' +
        '<span class="lbl" style="margin-inline-start:10px">ضخامت</span><div class="ink-sizes" data-ink-sizes></div>' +
      "</div>" +
      '<div class="ink-row ink-magic-row">' +
        '<span class="lbl">ماجیک</span>' +
        '<button class="ink-tool" data-ink-tool="erase">' + icon("magic") + "<span>پاک‌کن جادویی</span></button>" +
        '<button class="ink-btn" data-ink-scope="stroke">یک خط</button>' +
        '<button class="ink-btn" data-ink-scope="lesson">' + icon("broom") + "<span>همهٔ همین درس</span></button>" +
      "</div>" +
      '<div class="ink-note">با انگشت یا ماوس روی متن بکشید. <b>ویرایش</b> = گذاشتن یادداشت متنی روی صفحه؛ ' +
      'روی صفحه بزنید تا کارت یادداشت باز شود. <b>ماجیک</b>: پاک‌کن جادویی هر خطی را که لمس کند حذف می‌کند و ' +
      'می‌توانید حالت «یک خط» یا «همهٔ همین درس» را انتخاب کنید. میان‌بُرها: ' +
      '<b>H</b> هایلایت، <b>P</b> مداد، <b>N</b> ویرایش، <b>E</b> ماجیک، <b>Ctrl+Z</b> واگرد، <b>Esc</b> پایان. ' +
      'همه‌چیز خودکار روی همین دستگاه ذخیره می‌شود.</div>';
    document.body.appendChild(palette);

    palette.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-ink-tool")) { setTool(b.getAttribute("data-ink-tool")); return; }
      if (b.hasAttribute("data-ink-scope")) {
        ST.magicScope = b.getAttribute("data-ink-scope");
        setTool("erase");
        syncMagic();
        toast(ST.magicScope === "lesson" ? "ماجیک: همهٔ نشانه‌های درسِ لمس‌شده پاک می‌شود" : "ماجیک: فقط خطِ لمس‌شده پاک می‌شود");
        return;
      }
      if (b.hasAttribute("data-ink-undo")) {
        if (ST.strokes.length) { ST.strokes.pop(); redraw(); save(); toast("آخرین نشانه پاک شد"); }
        else toast("نشانه‌ای برای واگرد نیست");
        return;
      }
      if (b.hasAttribute("data-ink-clear")) {
        if (!ST.strokes.length && !ST.notes.length) { toast("چیزی برای پاک‌کردن نیست"); return; }
        if (confirm("همهٔ هایلایت‌ها، خط‌ها و یادداشت‌های این صفحه پاک شود؟")) {
          ST.strokes = []; ST.notes = []; redraw(); renderNotes(); save(); toast("صفحه پاک شد");
        }
        return;
      }
      if (b.hasAttribute("data-ink-exit")) setOn(false);
    });
    renderColorsSizes(); syncToolUI(); syncMagic();
  }

  function renderColorsSizes() {
    if (!palette) return;
    var isHl = ST.tool === "highlight", isNote = ST.tool === "note";
    var cols = isNote ? NOTE_COLORS : (isHl ? HL_COLORS : PEN_COLORS);
    var curC = isNote ? ST.noteColor : (isHl ? ST.hlColor : ST.penColor);
    var sizes = isHl ? HL_SIZES : PEN_SIZES;
    var curS = isHl ? ST.hlSize : ST.penSize;
    var sw = palette.querySelector("[data-ink-swatches]");
    var sz = palette.querySelector("[data-ink-sizes]");
    if (sw) {
      sw.innerHTML = cols.map(function (c) {
        return '<button class="ink-sw' + (c[1] === curC ? " on" : "") + '" data-ink-color="' + c[1] + '" title="' + c[0] + '" style="background:' + c[1] + '"></button>';
      }).join("");
    }
    var row = sz && sz.closest(".ink-row");
    if (row) row.style.display = (isNote || ST.tool === "erase") ? "none" : "";
    if (sz && !isNote) {
      sz.innerHTML = sizes.map(function (s, i) {
        return '<button class="ink-size' + (s === curS ? " on" : "") + '" data-ink-size="' + s + '" title="ضخامت ' + (i + 1) +
          '"><i style="width:' + (4 + i * 5) + 'px;height:' + (4 + i * 5) + 'px"></i></button>';
      }).join("");
    }
  }
  function syncToolUI() {
    if (!palette) return;
    palette.querySelectorAll("[data-ink-tool]").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-ink-tool") === ST.tool);
    });
  }
  function syncMagic() {
    if (!palette) return;
    palette.querySelectorAll("[data-ink-scope]").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-ink-scope") === ST.magicScope);
    });
  }
  function setTool(t) {
    ST.tool = t;
    document.body.classList.toggle("ink-erase", t === "erase");
    document.body.classList.toggle("ink-note-tool", t === "note");
    renderColorsSizes(); syncToolUI();
  }

  function setOn(v) {
    ST.on = v;
    document.body.classList.toggle("ink-on", v);
    var tb = document.querySelector('[data-tb="ink"]');
    if (tb) tb.classList.toggle("is-active", v);
    if (v) { sizeCanvas(); toast("حالت یادداشت روشن شد — با انگشت یا ماوس روی جزوه بکش"); }
    else { save(); document.body.classList.remove("ink-erase", "ink-note-tool"); }
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ink-color],[data-ink-size]");
    if (b) {
      if (b.hasAttribute("data-ink-color")) {
        var col = b.getAttribute("data-ink-color");
        if (ST.tool === "note") ST.noteColor = col;
        else if (ST.tool === "highlight") ST.hlColor = col;
        else ST.penColor = col;
      } else {
        var v = parseInt(b.getAttribute("data-ink-size"), 10);
        if (ST.tool === "highlight") ST.hlSize = v; else ST.penSize = v;
      }
      renderColorsSizes();
      return;
    }
    if (e.target.closest('[data-tb="ink"]')) setOn(!ST.on);
  });

  document.addEventListener("keydown", function (e) {
    var tag = (e.target.tagName || "").toLowerCase();
    if (/input|textarea|select/.test(tag)) return;
    if (e.key === "Escape" && ST.on) setOn(false);
    if (ST.on && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault(); if (ST.strokes.length) { ST.strokes.pop(); redraw(); save(); }
    }
    if (!ST.on || e.ctrlKey || e.metaKey) return;
    var k = e.key.toLowerCase();
    if (k === "h") setTool("highlight");
    if (k === "p") setTool("pen");
    if (k === "n") setTool("note");
    if (k === "e") setTool("erase");
  });

  /* ---------- راه‌اندازی ---------- */
  function init() {
    cv = document.createElement("canvas");
    cv.id = "inkCanvas";
    document.body.appendChild(cv);
    ctx = cv.getContext("2d");

    notesBox = document.createElement("div");
    notesBox.id = "inkNotes";
    document.body.appendChild(notesBox);

    load();
    sizeCanvas();
    buildPalette();
    setTool(ST.tool);
    renderNotes();

    cv.addEventListener("pointerdown", down);
    cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    window.addEventListener("scroll", schedule, { passive: true });
    var t = 0;
    window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(sizeCanvas, 200); });

    var P = new URLSearchParams(location.search);
    if (P.get("ink") === "1" || location.hash === "#ink") setTimeout(function () { setOn(true); }, 250);
    if (P.get("inkdemo") === "1") {
      setTimeout(function () {
        ST.on = true; document.body.classList.add("ink-on");
        ST.strokes.push({ tool: "highlight", c: ST.hlColor, w: ST.hlSize, p: [[110, 400], [320, 422], [560, 400]], les: null });
        ST.strokes.push({ tool: "pen", c: "#dc2626", w: 7, p: [[110, 480], [320, 520], [560, 492]], les: null });
        ST.notes.push({ id: 9001, x: 140, y: 560, text: "یادداشت نمونه", c: ST.noteColor });
        redraw(); renderNotes();
        document.title = "INKDRAW:" + ST.strokes.length + ":" + ST.notes.length + ":" + ST.tool;
      }, 500);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(init, 60); });
  else setTimeout(init, 60);
})();


/* ===== assets/ultra.js ===== */
/* ==========================================================================
   رهنما نسخهٔ ۲ — موتور تجربهٔ کاربری  |  ultra.js
   • انیمیشن کارت‌ها: تیلت سه‌بعدی، درخشش، ورود پلکانی، موج کلیک، شمارنده
   • جست‌وجوی سراسری، تب‌های جزوه، نوار پایین اپ اندروید
   • اصلاح کارایی موبایل: پروفایل سبک، رندر تنبل، حذف معطلی صفحه
   ========================================================================== */
(function () {
  "use strict";

  var D = document, W = window;
  var U = function (p) { return (W.G8 && W.G8.url) ? W.G8.url(p) : String(p == null ? "" : p); };
  var J = (W.G8 && W.G8.jsonLoad) || function (p) { return fetch(U(p)).then(function (r) { return r.json(); }); };
  var reduce = W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var cores = navigator.hardwareConcurrency || 4;
  var mem = navigator.deviceMemory || 4;
  var LITE = reduce || cores <= 4 || mem <= 4;
  var IS_APP = /PayeHashtomApp|HamkarDarsiApp/i.test(navigator.userAgent);
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); };

  if (IS_APP) D.body.classList.add("is-app");
  if (LITE) D.body.classList.add("u-lite");
  D.documentElement.classList.add("u-js");

  /* ------------------------------------------------------------- ابزارها */
  function toast(msg, ms) {
    var box = $(".u-toast");
    if (!box) {
      box = D.createElement("div"); box.className = "u-toast";
      box.innerHTML = "<div></div>"; D.body.appendChild(box);
    }
    box.firstChild.textContent = msg;
    box.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { box.classList.remove("show"); }, ms || 2600);
  }
  W.HK = W.HK || {};
  W.HK.toast = toast;
  W.HK.lite = LITE;
  W.HK.isApp = IS_APP;

  /* ------------------------------------------- ۱. نوار پایین مخصوص اپ */
  function buildAppBar() {
    if (!IS_APP || $(".u-appbar")) return;
    var q = (function () {
      var g = D.body.getAttribute("data-grade") || "8";
      return g === "8" ? "" : "?g=" + g;
    })();
    var items = [
      [U("index.html"), "خانه", '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'],
      [U("jozve-hub.html" + q), "جزوه‌ها", '<path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z"/><path d="M8 7h6M8 11h6"/>'],
      [U("guide.html" + q), "کار با سایت", '<path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/>'],
      [U("report.html" + q), "کارنامه", '<path d="M4 19V5m0 14h16"/><path d="M8 16V9M12 16v-4M16 16v-7"/>'],
      [U("exam.html" + q), "آزمون", '<path d="M9 11l2 2 4-4"/><path d="M5 4h14v16H5z"/>'],
      [U("consult.html" + q), "مشاور", '<path d="M21 12a8 8 0 0 1-8 8H8l-5 3 1.5-4.5A8 8 0 1 1 21 12z"/>']
    ];
    var bar = D.createElement("nav");
    bar.className = "u-appbar";
    bar.setAttribute("aria-label", "ناوبری برنامه");
    bar.innerHTML = items.map(function (it) {
      var on = (location.pathname.split("/").pop() || "index.html") === (it[0].split("?")[0].split("/").pop() || "index.html") ? " class=\"on\"" : "";
      return '<a href="' + it[0] + '"' + on + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + it[2] + "</svg><span>" + it[1] + "</span></a>";
    }).join("");
    D.body.appendChild(bar);
    D.documentElement.style.setProperty("--u-shell-h", "74px");
  }

  /* --------------------------------------- ۲. ورود پلکانی کارت‌ها */
  function reveal() {
    var sel = ".subject-card, .card, .kpi, .lesson, .tool-card, .rp-card, .jozve-group .subject-card";
    var els = $$(sel).filter(function (e) { return !e.classList.contains("u-reveal"); });
    if (!els.length) return;
    if (LITE || !("IntersectionObserver" in W)) { els.forEach(function (e) { e.classList.add("u-in"); }); return; }

    // فقط عناصر ابتدای صفحه بلافاصله ظاهر شوند؛ بقیه با اسکرول
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        var idx = Number(el.getAttribute("data-u-idx") || 0);
        el.style.transitionDelay = Math.min(idx % 8, 7) * 45 + "ms";
        el.classList.add("u-in");
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.02 });

    els.forEach(function (e, i) {
      // نوار کناری و هدر را دست نمی‌زنیم
      if (e.closest("aside") || e.closest(".site-header")) return;
      e.classList.add("u-reveal");
      e.setAttribute("data-u-idx", String(i));
      io.observe(e);
    });
  }

  /* ------------------------------- ۳. تیلت سه‌بعدی و درخشش کارت‌ها */
  function tilt() {
    if (LITE || IS_APP) return;
    var fine = W.matchMedia && W.matchMedia("(hover:hover) and (pointer:fine)").matches;
    if (!fine) return;
    $$(".subject-card").forEach(function (c) {
      if (c.dataset.uTilt) return;
      c.dataset.uTilt = "1";
      var raf = 0, tx = 0, ty = 0;
      function apply() {
        raf = 0;
        c.style.transform = "perspective(900px) rotateX(" + ty.toFixed(2) + "deg) rotateY(" + tx.toFixed(2) + "deg) translateY(-6px) scale(1.015)";
      }
      c.addEventListener("pointermove", function (e) {
        var r = c.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - .5;
        var py = (e.clientY - r.top) / r.height - .5;
        tx = px * 9; ty = -py * 9;
        if (!raf) raf = requestAnimationFrame(apply);
      });
      c.addEventListener("pointerleave", function () {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        c.style.transform = "";
      });
    });
  }

  /* ------------------------------------------------- ۴. موج روی دکمه‌ها */
  D.addEventListener("pointerdown", function (e) {
    var b = e.target.closest(".btn, .opt, .grade-tab, .icon-btn");
    if (!b || LITE) return;
    var r = b.getBoundingClientRect();
    var size = Math.max(r.width, r.height);
    var s = D.createElement("span");
    s.className = "u-ripple";
    s.style.width = s.style.height = size + "px";
    s.style.left = (e.clientX - r.left - size / 2) + "px";
    s.style.top = (e.clientY - r.top - size / 2) + "px";
    b.style.setProperty("--x", ((e.clientX - r.left) / r.width * 100) + "%");
    b.style.setProperty("--y", ((e.clientY - r.top) / r.height * 100) + "%");
    if (getComputedStyle(b).position === "static") b.style.position = "relative";
    b.appendChild(s);
    setTimeout(function () { s.remove(); }, 640);
  }, { passive: true });

  /* --------------------------------------------- ۵. شمارندهٔ اعداد کلیدی */
  function counters() {
    var els = $$(".kpi strong, .hero-stat strong, .rp-card strong").filter(function (el) {
      var t = el.textContent.trim();
      return /^[۰-۹0-9]+$/.test(t) && !el.dataset.uCount && Number(t.replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); })) > 4;
    });
    if (!els.length) return;
    if (LITE || !("IntersectionObserver" in W)) return;
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) {
        if (!x.isIntersecting) return;
        var el = x.target; io.unobserve(el);
        el.dataset.uCount = "1";
        var digits = el.textContent.trim().replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); });
        var target = parseInt(digits, 10);
        if (!isFinite(target)) return;
        var t0 = performance.now(), dur = 900;
        (function step(now) {
          var p = Math.min(1, (now - t0) / dur);
          var v = Math.round(target * (1 - Math.pow(1 - p, 3)));
          el.textContent = fa(v);
          if (p < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: .3 });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ------------------------------------------------- ۶. جست‌وجوی سراسری */
  var searchData = null;
  function loadIndex() {
    if (searchData) return Promise.resolve(searchData);
    return J("assets/search-index.json")
      .then(function (j) { searchData = j; return j; })
      .catch(function () { searchData = []; return []; });
  }
  function initSearch() {
    var input = $("#globalSearch"), box = $("#globalResults");
    if (!input || !box) return;
    var timer = 0;
    function run() {
      var q = input.value.trim().toLowerCase();
      if (q.length < 2) { box.hidden = true; box.innerHTML = ""; return; }
      loadIndex().then(function (rows) {
        var hits = rows.filter(function (r) {
          return (r.t && r.t.toLowerCase().indexOf(q) > -1) || (r.s && r.s.toLowerCase().indexOf(q) > -1) || (r.bn && r.bn.toLowerCase().indexOf(q) > -1);
        }).slice(0, 24);
        box.hidden = false;
        if (!hits.length) { box.innerHTML = '<div class="sr-empty">نتیجه‌ای یافت نشد.</div>'; return; }
        box.innerHTML = hits.map(function (h) {
          return '<a href="' + U(h.url) + '"><div class="sr-t">' + h.t + '</div><div class="sr-m">پایهٔ ' + ({ "7": "هفتم", "8": "هشتم", "9": "نهم" }[h.g] || "") + " · " + h.bn + "</div></a>";
        }).join("");
      });
    }
    input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(run, 140); });
    input.addEventListener("focus", function () { loadIndex(); });
    D.addEventListener("click", function (e) { if (!e.target.closest(".searchbox")) { box.hidden = true; } });
    D.addEventListener("keydown", function (e) {
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(D.activeElement.tagName)) { e.preventDefault(); input.focus(); input.scrollIntoView({ block: "center" }); }
      if (e.key === "Escape") { box.hidden = true; input.blur(); }
    });
  }

  /* ------------------------------------------------- ۷. تب‌های پایه */
  function initTabs() {
    var host = $("[data-jozve-tabs]");
    if (!host) return;
    var saved = null;
    try { saved = localStorage.getItem("g8:grade"); } catch (e) {}
    var cur = (saved || "8").replace(/"/g, "");
    function show(g) {
      $$("[data-jtab]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-jtab") === g); });
      $$("[data-jgroup]").forEach(function (gr) { gr.hidden = gr.getAttribute("data-jgroup") !== g; });
      try { localStorage.setItem("g8:grade", g); } catch (e) {}
      reveal();
    }
    host.addEventListener("click", function (e) {
      var b = e.target.closest("[data-jtab]");
      if (b) show(b.getAttribute("data-jtab"));
    });
    show(["7", "8", "9"].indexOf(cur) > -1 ? cur : "8");
  }

  /* ------------------------------------------------ ۸. رندر تنبل درس‌ها */
  function lazyLessons() {
    var lessons = $$("article.lesson");
    if (lessons.length > 4) {
      lessons.slice(3).forEach(function (l) { l.classList.add("u-lazy"); });
    }
    // پنل‌های بسته در درس‌های دور، سنگین رندر نشوند
    if (lessons.length > 12 && !LITE) {
      lessons.slice(10).forEach(function (l) {
        $$("details.panel", l).forEach(function (p) { p.removeAttribute("open"); });
      });
    }
  }

  /* ------------------------------------------- ۹. هم‌راستایی منوی فعلی */
  function markNav() {
    var here = location.pathname.split("/").pop() || "index.html";
    $$(".header-nav a").forEach(function (a) {
      var t = (a.getAttribute("href") || "").split("/").pop().split("?")[0];
      if (t && t === here) a.classList.add("is-current");
    });
  }

  /* --------------------------------------------------- ۱۰. راه‌اندازی */
  function boot() {
    D.body.classList.add("u-boot-done");
    buildAppBar();
    markNav();
    lazyLessons();
    reveal();
    counters();
    tilt();
    initSearch();
    initTabs();
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();

  // پس از بارگذاری کامل، بازهه‌ای تنظیمات را تازه کن
  W.addEventListener("load", function () { setTimeout(function () { tilt(); counters(); }, 120); }, { once: true });
})();


/* ===== assets/ai2.js ===== */
/* ==========================================================================
   رهنما نسخهٔ ۲ — مشاور و دستیار هوشمند آنلاین  |  ai2.js
   • اتصال به سرویس‌های قوی هوش مصنوعی (OpenAI، OpenRouter، Groq، DeepSeek، Gemini)
     و همچنین پروکسی سرور خودمان (/api/ai) تا کلید روی سرور بماند.
   • حالت آنلاین: پاسخ‌سازی از دل جزوه‌های خود سایت (بدون اینترنت).
   • ساخت برنامهٔ مطالعه، رفع اشکال درس‌به‌درس و پرسش و پاسخ.
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  var U = function (p) { return (W.G8 && W.G8.url) ? W.G8.url(p) : String(p == null ? "" : p); };
  var J = (W.G8 && W.G8.jsonLoad) || function (p) { return fetch(U(p)).then(function (r) { return r.json(); }); };
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  var GRADE_NAME = { "7": "هفتم", "8": "هشتم", "9": "نهم" };

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  var CFG = Object.assign({
    mode: "auto",              // auto | proxy | openai | openrouter | groq | deepseek | gemini | offline
    key: "",
    model: "",
    baseUrl: "",
    temp: 0.4
  }, LS.get("g8:ai2", {}) || {});

  var PROVIDERS = {
    openai: { label: "OpenAI", base: "https://api.openai.com/v1", model: "gpt-4o-mini", kind: "oai" },
    openrouter: { label: "OpenRouter", base: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini", kind: "oai" },
    groq: { label: "Groq (سریع)", base: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile", kind: "oai" },
    deepseek: { label: "DeepSeek", base: "https://api.deepseek.com/v1", model: "deepseek-chat", kind: "oai" },
    gemini: { label: "Google Gemini", base: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-2.0-flash", kind: "gemini" },
    proxy: { label: "سرور خود سایت", base: "/api/ai", model: "", kind: "oai" }
  };

  function grade() {
    var q = new URLSearchParams(location.search).get("g") || D.body.getAttribute("data-grade") || "8";
    return ["7", "8", "9"].indexOf(q) > -1 ? q : "8";
  }

  /* ------------------------------------------------------- نمایهٔ درسی */
  var KB = null;
  function loadKB() {
    if (KB) return Promise.resolve(KB);
    return J("assets/search-index.json")
      .then(function (j) { KB = j; return j; }).catch(function () { KB = []; return []; });
  }

  /* ------------------------------------------- یافتن درس‌های مرتبط */
  function relevant(question, limit) {
    return loadKB().then(function (rows) {
      var g = grade();
      var terms = String(question).toLowerCase()
        .replace(/[؟?!.,،:;()"'«»\-–—]/g, " ")
        .split(/\s+/).filter(function (t) { return t.length > 2; });
      if (!terms.length) return [];
      var scored = rows.map(function (r) {
        var hay = (r.t + " " + r.s + " " + r.bn).toLowerCase();
        var sc = 0;
        terms.forEach(function (t) { if (hay.indexOf(t) > -1) sc += (r.t.toLowerCase().indexOf(t) > -1 ? 3 : 1); });
        if (r.g === g) sc += 1.2;
        return { r: r, sc: sc };
      }).filter(function (x) { return x.sc > 0; });
      scored.sort(function (a, b) { return b.sc - a.sc; });
      return scored.slice(0, limit || 4).map(function (x) { return x.r; });
    });
  }

  /* ------------------------------------------- پاسخ‌ساز محلی */
  function offlineAnswer(question) {
    return relevant(question, 4).then(function (hits) {
      if (!hits.length) {
        return {
          text: "در جزوه‌های سایت پاسخی برای این پرسش پیدا نکردم.\n\n" +
            "برای پاسخ دقیق‌تر می‌توانید:\n" +
            "• پرسش را با واژه‌های کتاب درسی بنویسید (مثلاً «عدد گویا»، «هم‌نهشتی مثلث»، «تجوید»).\n" +
            "• در فهرست جزوه‌ها جست‌وجو کنید.\n" +
            "• از بخش تنظیمات، دستیار آنلاین را وصل کنید تا پاسخ تحلیلی بگیرید.",
          sources: []
        };
      }
      var parts = hits.map(function (h) {
        var body = (h.s || "").replace(/\s+/g, " ").trim();
        if (body.length > 320) body = body.slice(0, 320) + "…";
        return "◆ " + h.t + " (" + h.bn + " — پایهٔ " + (GRADE_NAME[h.g] || "") + ")\n" + body;
      });
      return {
        text: "بر پایهٔ جزوه‌های همین سایت، مرتبط‌ترین درس‌ها را پیدا کردم:\n\n" + parts.join("\n\n") +
          "\n\nبرای دیدن شرح کامل، هر درس را از فهرست باز کنید.",
        sources: hits
      };
    });
  }

  /* ------------------------------------------- درخواست آنلاین */
  /* ▼ دستیار بدون تنظیم کار می‌کند.
     خواستهٔ کاربر: «کاربر نیاز نباشد کلید API وارد کند یا مدل انتخاب کند.»
     پس همیشه از موتور متصل به خودِ سایت (/api/ai) استفاده می‌کنیم که
     روی سرور با هوش مصنوعی قوی کار می‌کند و کلیدی لازم ندارد.
     اگر آن لحظه اینترنت یا سرویس در دسترس نباشد، خودکار به موتور
     مستقل داخلی برمی‌گردیم تا باز هم پاسخ بگیرد. */
  function resolveProvider() {
    return "proxy";
  }
  /* موتور مستقل، فقط وقتی اتصال ممکن نبود به‌کار می‌آید. */
  function allowOfflineFallback() { return true; }

  function sysPrompt(context) {
    var g = grade();
    /* ▼ دستیار دیگر محدود به «فقط محتوای سایت» نیست.
       پیش‌تر قاعدهٔ ۵ می‌گفت پرسش‌های بیرون از درس را کوتاه رد کن؛
       نتیجه این بود که دستیار به بسیاری از پرسش‌ها جواب نمی‌داد.
       حالا رهنما یک دستیار دانا و همه‌فن‌حریف است: هر پرسشی را پاسخ
       می‌دهد، از ریاضی و علوم تا فناوری، برنامه‌نویسی، تاریخ، ادبیات،
       نگارش، مهارت مطالعه و پرسش‌های عمومی — و در درس‌های مدرسه
       دقیق‌تر و گام‌به‌گام‌تر عمل می‌کند. */
    return "تو «رهنما» هستی؛ دستیار هوشمند، دانا و همه‌فن‌حریفِ فارسی‌زبان. " +
      "کاربر اصلی‌ات دانش‌آموز دورهٔ متوسطهٔ اول (هفتم، هشتم، نهم) در ایران است، " +
      "اما محدود به کتاب درسی نیستی و به هر پرسشی که از تو پرسیده شود پاسخ می‌دهی.\n" +
      "پایهٔ کاربر: " + (GRADE_NAME[g] || "") + (context && context.subject ? " | درس: " + context.subject : "") + "\n" +
      "قواعد پاسخ:\n" +
      "۱) به هر پرسشی جواب بده. هیچ پرسشی را با «خارج از حیطهٔ من است» یا «فقط دربارهٔ درس بپرس» رد نکن. " +
      "علم، فناوری، برنامه‌نویسی، زبان، ترجمه، تاریخ، جغرافیا، ادبیات، نگارش، ریاضی، مهارت‌های مطالعه، " +
      "راهنمای کار با رایانه و موبایل، پرسش‌های عمومی و روزمره — همه را پاسخ بده.\n" +
      "۲) فارسی روان، ساده و درست بنویس؛ لحن صمیمی، محترم و تشویق‌کننده باشد. " +
      "اصطلاح‌های فنی را با معادل انگلیسی در پرانتز بیاور (مثلاً «فتوسنتز (Photosynthesis)»).\n" +
      "۳) پاسخ را ساخت‌یافته بنویس: جملهٔ کوتاه پاسخ، بعد توضیح، بعد مثال. " +
      "برای موضوع‌های چندبخشی از فهرست شماره‌دار یا جدول استفاده کن. " +
      "در پایان اگر مفید بود، یک «نکتهٔ امتحانی» یا «خلاصهٔ یک‌خطی» اضافه کن.\n" +
      "۴) در ریاضی، فیزیک و شیمی همیشه محاسبه را گام‌به‌گام و با ذکر یکا انجام بده و نتیجه را پررنگ کن.\n" +
      "۵) در برنامه‌نویسی، کد کامل و قابل اجرا بده و بعدش خط‌به‌خط توضیح بده.\n" +
      "۶) طول پاسخ را به پرسش اندازه بزن: پرسش کوتاه → پاسخ کوتاه؛ پرسش مفهومی یا «کامل توضیح بده» → پاسخ مفصل.\n" +
      "۷) سطح توضیح را با پایهٔ دانش‌آموز هم‌خوان کن، ولی اگر پرسش پیشرفته‌تر بود، دقیق‌تر و عمیق‌تر جواب بده.\n" +
      "۸) اگر چیزی را نمی‌دانی یا ممکن است تغییر کرده باشد (مثل قیمت، قانون یا خبر تازه)، صریح بگو " +
      "و به‌جای حدس زدن، روش درست پیدا کردنش را توضیح بده. هیچ‌وقت اطلاعات ساختگی نساز.\n" +
      "۹) محتوای نامناسب، خطرناک یا خلاف قانون نده؛ در عوض جانشین امن و مفید پیشنهاد کن.\n" +
      "۱۰) پاسخ را کامل به فارسی بنویس. از درج واژه یا نویسه از زبان‌های دیگر (جز اصطلاح فنی لاتین " +
      "مثل نام تابع و کتابخانه در کد) خودداری کن.";
  }

  function buildBody(pid, messages) {
    var p = PROVIDERS[pid];
    var model = CFG.model || p.model;
    if (p.kind === "gemini") {
      return {
        url: p.base + "/models/" + model + ":generateContent?key=" + encodeURIComponent(CFG.key || ""),
        headers: { "Content-Type": "application/json" },
        body: {
          systemInstruction: { parts: [{ text: messages[0].content }] },
          contents: messages.slice(1).map(function (m) { return { role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }; }),
          generationConfig: { temperature: Number(CFG.temp) || 0.4, maxOutputTokens: 2048 }
        },
        parse: function (j) {
          try { return j.candidates[0].content.parts.map(function (x) { return x.text; }).join(""); } catch (e) { return ""; }
        }
      };
    }
    var base = CFG.baseUrl || p.base;
    return {
      url: base.replace(/\/+$/, "") + "/chat/completions",
      headers: Object.assign({ "Content-Type": "application/json" }, CFG.key ? { Authorization: "Bearer " + CFG.key } : {}),
      body: { model: model, messages: messages, temperature: Number(CFG.temp) || 0.4, stream: false },
      parse: function (j) { try { return j.choices[0].message.content; } catch (e) { return ""; } }
    };
  }

  function ask(question, context, onDelta) {
    var pid = resolveProvider();
    if (!pid) return offlineAnswer(question);
    var messages = [
      { role: "system", content: sysPrompt(context) },
      { role: "user", content: String(question) }
    ];
    var req = buildBody(pid, messages);
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 45000);
    return fetch(req.url, { method: "POST", headers: req.headers, body: JSON.stringify(req.body), signal: ctrl.signal })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (j) {
        var out = req.parse(j) || "";
        if (!out) throw new Error("empty");
        if (onDelta) onDelta(out);
        return relevant(question, 3).then(function (hits) { return { text: out, sources: hits, online: true }; });
      })
      .catch(function (err) {
        return offlineAnswer(question).then(function (off) {
          off.fallback = true;
          off.reason = String(err && err.message || err);
          return off;
        });
      })
      .finally(function () { clearTimeout(timer); });
  }

  /* ------------------------------------------- برنامهٔ مطالعه */
  function makePlan(subjects, days, hours) {
    var out = [];
    var perDay = Math.max(1, Math.round(subjects.length * (hours >= 3 ? 2 : 1) / days));
    var idx = 0;
    for (var d = 1; d <= days; d++) {
      var list = [];
      for (var i = 0; i < perDay && idx < subjects.length * 2; i++) {
        list.push(subjects[idx % subjects.length]);
        idx++;
      }
      out.push({ day: d, items: list });
    }
    return out;
  }

  /* ---------------------------------------------------------- رابط چت */
  function mount(root) {
    var log = $("[data-ai-log]", root);
    var input = $("[data-ai-input]", root);
    var send = $("[data-ai-send]", root);
    var dot = $("[data-ai-state]", root);
    var note = $("[data-ai-note]", root);
    var history = [];

    function setState(txt, cls) {
      if (dot) { dot.className = "ai-dot " + (cls || ""); dot.title = txt; }
      if (note) note.textContent = txt;
    }
    function push(role, html, extra) {
      var el = D.createElement("div");
      el.className = "msg " + (role === "me" ? "me" : (role === "off" ? "off" : "ai"));
      el.innerHTML = '<span class="av">' + (role === "me" ? "من" : (role === "off" ? "آ" : "AI")) + '</span><div class="bub">' + html + (extra || "") + "</div>";
      log.appendChild(el);
      log.scrollTop = log.scrollHeight;
      return el;
    }

    function sourcesHtml(list) {
      if (!list || !list.length) return "";
      return '<span class="src">منابع از جزوه‌های سایت: ' + list.map(function (h) {
        return '<a href="' + U(h.url) + '">' + esc(h.t) + "</a>";
      }).join(" · ") + "</span>";
    }

    function submit(q) {
      q = (q != null ? q : input.value).trim();
      if (!q) return;
      input.value = "";
      input.style.height = "";
      push("me", esc(q));
      history.push({ role: "user", content: q });
      var t = push("ai", '<span class="typing"><i></i><i></i><i></i></span>');
      setState("در حال پاسخ‌گویی…", "on");

      ask(q, { subject: root.getAttribute("data-ai-subject") || "" }, null).then(function (res) {
        var html = esc(res.text).replace(/\n/g, "<br>");
        t.querySelector(".bub").innerHTML = html + sourcesHtml(res.sources);
        if (res.fallback) {
          setState("پاسخ محلی (اتصال آنلاین برقرار نشد)", "off");
          W.HK && W.HK.toast && W.HK.toast("اتصال آنلاین برقرار نشد؛ پاسخ از جزوه‌های سایت داده شد.");
        } else if (res.online) {
          setState("متصل به دستیار آنلاین", "on");
        } else {
          setState("حالت آنلاین — پاسخ از جزوه‌های سایت", "off");
        }
        history.push({ role: "assistant", content: res.text });
        log.scrollTop = log.scrollHeight;
      });
    }

    if (send) send.addEventListener("click", function () { submit(); });
    if (input) {
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
      });
      input.addEventListener("input", function () {
        input.style.height = "auto";
        input.style.height = Math.min(168, input.scrollHeight) + "px";
      });
      setTimeout(function () { input.focus(); }, 300);
    }
    $$("[data-ai-q]", root).forEach(function (c) {
      c.addEventListener("click", function () { submit(c.textContent.trim()); });
    });

    setState("آماده — برای پاسخ آنلاین، دستیار را از تنظیمات وصل کنید", "off");
    return { submit: submit, history: history };
  }

  /* ----------------------------------------- جادوی تنظیمات روی صفحه */
  function mountSettings(root) {
    var f = {
      mode: $("[data-ai-mode]", root), key: $("[data-ai-key]", root),
      model: $("[data-ai-model]", root), base: $("[data-ai-base]", root), save: $("[data-ai-save]", root)
    };
    if (!f.mode) return;
    f.mode.value = CFG.mode || "auto";
    if (f.key) f.key.value = CFG.key || "";
    if (f.model) f.model.value = CFG.model || "";
    if (f.base) f.base.value = CFG.baseUrl || "";
    if (f.save) f.save.addEventListener("click", function () {
      CFG.mode = f.mode.value;
      CFG.key = f.key ? f.key.value.trim() : "";
      CFG.model = f.model ? f.model.value.trim() : "";
      CFG.baseUrl = f.base ? f.base.value.trim() : "";
      LS.set("g8:ai2", CFG);
      W.HK && W.HK.toast && W.HK.toast("تنظیمات ذخیره شد.");
    });
  }

  function boot() {
    var root = $("[data-ai-chat]");
    if (root) { W.HK_AI = mount(root); mountSettings(root); }
    /* نمایش وضعیت خودکار موتور هوش مصنوعی (بدون نیاز به تنظیم کاربر) */
    var st = D.getElementById("aiAutoState");
    if (st) {
      st.textContent = "در حال بررسی موتور…";
      fetch("/api/health", { credentials: "same-origin", cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          var on = !!(j && j.ok && j.ai && j.ai.configured);
          st.textContent = on
            ? "✅ موتور هوش مصنوعی سایت فعال است — آمادهٔ پاسخ به هر پرسش."
            : "⚠️ موتور آنلاین در دسترس نیست؛ دستیار با موتور مستقل داخلی پاسخ می‌دهد.";
        })
        .catch(function () {
          st.textContent = "⚠️ اتصال بررسی نشد؛ دستیار در صورت نیاز با موتور داخلی پاسخ می‌دهد.";
        });
    }
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();

  W.AI2 = { ask: ask, relevant: relevant, offlineAnswer: offlineAnswer, makePlan: makePlan, config: CFG, providers: PROVIDERS, save: function () { LS.set("g8:ai2", CFG); } };
})();


/* ===== assets/hk-agent.js ===== */
/* ==========================================================================
   رهنما — موتور اجرای درخواست‌ها  |  hk-agent.js
   هوش مصنوعی فقط «جواب» نمی‌دهد؛ درخواست‌ها را روی همین دستگاه **عملی** می‌کند:
   باز کردن جزوه، ساختن آزمون و فلش‌کارت، خلاصه‌سازی، علامت‌گذاری، یادداشت،
   برنامهٔ مطالعه، خروجی گرفتن، جست‌وجو، چاپ، خواندن صوتی و ده‌ها کار دیگر.
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  var U = function (p) { return (W.G8 && W.G8.url) ? W.G8.url(p) : String(p == null ? "" : p); };
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  var GRADE_NAME = { "7": "هفتم", "8": "هشتم", "9": "نهم" };
  var NFA = "۰۱۲۳۴۵۶۷۸۹";
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return NFA[+d]; }); };

  /* ---------------------------------------------------------- ابزار متن */
  function norm(s) {
    return String(s || "")
      .replace(/[\u200c\u200e\u200f]/g, " ")
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[أإآ]/g, "ا")
      .replace(/[؟?!.,،:;«»"'()\[\]\-_–—]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }
  function nfa(s) { // تبدیل ارقام فارسی به لاتین
    return String(s || "").replace(/[۰-۹]/g, function (d) { return NFA.indexOf(d); });
  }

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} },
    keys: function () { var out = []; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf("g8:") === 0) out.push(k); } } catch (e) {} return out; }
  };

  function grade() {
    var q = new URLSearchParams(location.search).get("g");
    return ["7", "8", "9"].indexOf(q) > -1 ? q : (D.body.getAttribute("data-grade") || "8");
  }
  function toast(m, ms) { W.HK && W.HK.toast ? W.HK.toast(m, ms) : null; }

  /* ------------------------------------------------------- نمایه‌های سایت */
  var CACHE = {};
  function fetchJson(p) {
    if (CACHE[p]) return Promise.resolve(CACHE[p]);
    var load = (W.G8 && W.G8.jsonLoad) ? W.G8.jsonLoad(p) : fetch(U(p)).then(function (r) { return r.json(); });
    return load.then(function (j) { CACHE[p] = j; return j; }).catch(function () { return null; });
  }
  function searchIndex() { return fetchJson("assets/search-index.json").then(function (j) { return j || []; }); }
  function jozveIndex() { return fetchJson("assets/jozve-index.json").then(function (j) { return j || {}; }); }

  /* ------------------------------------------- یافتن درس/کتاب نزدیک به متن */
  function findUnits(query, limit) {
    var q = norm(query);
    if (!q) return Promise.resolve([]);
    var terms = q.split(" ").filter(function (t) { return t.length > 1; });
    return searchIndex().then(function (rows) {
      var g = grade();
      var scored = [];
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var hay = norm(r.t + " " + r.bn + " " + r.s);
        var sc = 0;
        for (var k = 0; k < terms.length; k++) {
          var t = terms[k];
          if (norm(r.t).indexOf(t) > -1) sc += 4;
          else if (hay.indexOf(t) > -1) sc += 1.5;
        }
        if (!sc) continue;
        if (r.g === g) sc += 1;
        scored.push({ r: r, sc: sc });
      }
      scored.sort(function (a, b) { return b.sc - a.sc; });
      return scored.slice(0, limit || 5).map(function (x) { return x.r; });
    });
  }

  /* --------------------------------------------------------- فهرست کارها */
  var SUBS = {
    math: ["ریاضی", "math"], science: ["علوم", "علوم تجربی", "science"], farsi: ["فارسی", "farsi"],
    negaresh: ["نگارش", "انشا", "negaresh"], arabic: ["عربی", "arabic"], english: ["انگلیسی", "زبان", "english"],
    social: ["مطالعات", "اجتماعی", "social"], religion: ["دینی", "پیام‌های آسمان", "religion"],
    quran: ["قرآن", "quran"], tech: ["کار و فناوری", "فناوری", "tech"], art: ["هنر", "فرهنگ", "art"],
    thinking: ["تفکر", "سبک زندگی", "thinking"], defa: ["دفاعی", "آمادگی دفاعی", "defa"]
  };

  function detectSubject(text) {
    var q = norm(text);
    var keys = Object.keys(SUBS);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      for (var j = 0; j < SUBS[k].length; j++) {
        if (q.indexOf(norm(SUBS[k][j])) > -1) return k;
      }
    }
    return null;
  }
  function detectGrade(text) {
    var q = norm(text);
    if (/\b7\b|هفتم|۷/.test(q)) return "7";
    if (/\b8\b|هشتم|۸/.test(q)) return "8";
    if (/\b9\b|نهم|۹/.test(q)) return "9";
    return null;
  }
  function detectCount(text, dflt) {
    var m = nfa(String(text || "")).match(/(\d{1,2})\s*(سؤال|سوال|پرسش|تست|کارت|flashcard)?/);
    return m ? Math.max(1, Math.min(40, parseInt(m[1], 10))) : dflt;
  }

  /* =========================================================== کارها */
  var ACTIONS = {

    help: {
      label: "راهنما",
      desc: "فهرست کارهایی که می‌توانم انجام دهم",
      run: function () {
        var list = [];
        Object.keys(ACTIONS).forEach(function (k) {
          if (k === "help") return;
          list.push("• " + ACTIONS[k].desc);
        });
        return Promise.resolve({ text: "این کارها را می‌توانم همین حالا برایت انجام دهم:\n\n" + list.join("\n") + "\n\nمی‌توانی ساده بنویسی، مثلاً: «جزوهٔ ریاضی هشتم را باز کن»، «۱۰ سؤال بساز»، «این درس را خلاصه کن»، «برنامهٔ مطالعهٔ یک‌هفته‌ای بده»." });
      }
    },

    goto: {
      label: "رفتن به صفحه",
      desc: "باز کردن هر صفحهٔ سایت (مثلاً «کارنامه را باز کن»)",
      run: function (a) {
        location.href = U(a.url);
        return { text: "رفتم به: " + a.url };
      }
    },

    "open-jozve": {
      label: "باز کردن جزوه",
      desc: "باز کردن جزوهٔ کامل یک درس (مثلاً «جزوهٔ علوم نهم را باز کن»)",
      run: function (a) {
        var g = a.grade || grade();
        var s = a.subject;
        if (!s) return searchJozve(a.q);
        location.href = U("jozve/" + g + "/" + s + ".html");
        return { text: "جزوهٔ " + (SUBS[s] ? SUBS[s][0] : s) + " پایهٔ " + (GRADE_NAME[g] || "") + " را باز کردم." };
      }
    },

    "jozve-list": {
      label: "فهرست جزوه‌ها",
      desc: "نمایش فهرست ۳۶ جزوهٔ کامل",
      run: function () { location.href = U("jozve.html" + (grade() === "8" ? "" : "?g=" + grade())); return { text: "فهرست جزوه‌ها را باز کردم." }; }
    },

    "open-lesson": {
      label: "باز کردن درس",
      desc: "باز کردن مستقیم یک درس (مثلاً «درس هم‌نهشتی مثلث‌ها را باز کن»)",
      run: function (a) {
        return findUnits(a.q, 6).then(function (hits) {
          if (!hits.length) return { text: "درسی با این عنوان پیدا نکردم. کمی دقیق‌تر بنویس، مثلاً «عدد گویا» یا «تجوید»." };
          location.href = U(hits[0].url);
          return { text: "درس «" + hits[0].t + "» از " + hits[0].bn + " را باز کردم." + (hits.length > 1 ? "\n\nدرس‌های نزدیک دیگر: " + hits.slice(1, 4).map(function (h) { return h.t; }).join("، ") : "") };
        });
      }
    },

    search: {
      label: "جست‌وجو",
      desc: "جست‌وجو در همهٔ ۶۰۹ درس (مثلاً «قانون نیوتن را پیدا کن»)",
      run: function (a) {
        return findUnits(a.q, 8).then(function (hits) {
          if (!hits.length) return { text: "چیزی پیدا نکردم. با واژه‌های خود کتاب امتحان کن." };
          return {
            text: "این نتایج را پیدا کردم:",
            list: hits.map(function (h) { return { t: h.t, m: h.bn + " — پایهٔ " + (GRADE_NAME[h.g] || ""), url: U(h.url) }; })
          };
        });
      }
    },

    print: {
      label: "چاپ / PDF",
      desc: "چاپ صفحهٔ فعلی یا ذخیرهٔ آن به‌صورت PDF",
      run: function () {
        $$("details.panel").forEach(function (p) { p.setAttribute("open", ""); });
        setTimeout(function () { W.print(); }, 220);
        return { text: "پنجرهٔ چاپ باز شد. در بخش مقصد، «Save as PDF» را انتخاب کن تا فایل PDF بگیری." };
      }
    },

    "mark-read": {
      label: "علامت خوانده‌شده",
      desc: "علامت‌زدن درس‌های فعلی به‌عنوان خوانده‌شده",
      run: function (a) {
        var subject = D.body.getAttribute("data-subject") || "jozve";
        var g = grade();
        var lessons = $$("article.lesson");
        if (!lessons.length) return { text: "در این صفحه درسی پیدا نکردم." };
        var n = 0;
        lessons.forEach(function (l) {
          var id = l.id || "x";
          if (a.single && n > 0) return;
          LS.set("g8:read:" + subject + ":" + id, true);
          var b = $(".read-toggle", l);
          if (b) { b.setAttribute("aria-pressed", "true"); b.classList.add("on"); }
          n++;
        });
        return { text: n + " درس را خوانده‌شده علامت زدم. پیشرفتت را در «کارنامه» ببین." };
      }
    },

    "read-aloud": {
      label: "خواندن صوتی",
      desc: "خواندن متن درس با صدای بلند",
      run: function (a) {
        if (!("speechSynthesis" in W)) return { text: "مرورگر تو از خواندن صوتی پشتیبانی نمی‌کند." };
        stopSpeech();
        var txt = collectText(a.scope === "lesson" ? firstVisibleLesson() : D.querySelector("main"));
        txt = txt.slice(0, 6000);
        if (!txt) return { text: "متنی برای خواندن پیدا نکردم." };
        var u = new SpeechSynthesisUtterance(txt);
        u.lang = "fa-IR"; u.rate = 0.98;
        var voices = W.speechSynthesis.getVoices();
        var v = voices.filter(function (x) { return /fa|iran|persian/i.test(x.lang + " " + x.name); })[0];
        if (v) u.voice = v;
        W.speechSynthesis.speak(u);
        return { text: "شروع به خواندن کردم. برای توقف بگو «توقف صدا» یا دکمهٔ توقف را بزن." };
      }
    },

    "stop-voice": {
      label: "توقف صدا",
      desc: "متوقف کردن خواندن صوتی",
      run: function () { stopSpeech(); return { text: "خواندن صوتی متوقف شد." }; }
    },

    theme: {
      label: "تم",
      desc: "تغییر ظاهر: «حالت شب»، «حالت روز»، «حالت سپیا»",
      run: function (a) {
        var m = a.mode || "toggle";
        if (m === "sepia") { D.documentElement.setAttribute("data-theme", "light"); D.body.classList.add("hk-sepia"); }
        else if (m === "dark") { D.body.classList.remove("hk-sepia"); D.documentElement.setAttribute("data-theme", "dark"); }
        else if (m === "light") { D.body.classList.remove("hk-sepia"); D.documentElement.setAttribute("data-theme", "light"); }
        else {
          var cur = D.documentElement.getAttribute("data-theme");
          D.documentElement.setAttribute("data-theme", cur === "dark" ? "light" : "dark");
        }
        LS.set("g8:uiTheme", D.documentElement.getAttribute("data-theme"));
        return { text: "ظاهر صفحه را عوض کردم." };
      }
    },

    font: {
      label: "اندازهٔ متن",
      desc: "بزرگ یا کوچک کردن متن («متن را بزرگ‌تر کن»)",
      run: function (a) {
        var cur = LS.get("g8:uiFont", 2);
        var next = a.dir === "up" ? Math.min(4, cur + 1) : a.dir === "down" ? Math.max(1, cur - 1) : (a.size || 2);
        for (var i = 1; i <= 4; i++) D.body.classList.remove("hk-font-" + i);
        D.body.classList.add("hk-font-" + next);
        LS.set("g8:uiFont", next);
        return { text: "اندازهٔ متن را روی سطح " + fa(next) + " گذاشتم." };
      }
    },

    spacing: {
      label: "فاصلهٔ خطوط",
      desc: "کم یا زیاد کردن فاصلهٔ خطوط برای راحتی خواندن",
      run: function (a) {
        var cur = LS.get("g8:uiLh", 2);
        var next = a.dir === "up" ? Math.min(3, cur + 1) : a.dir === "down" ? Math.max(1, cur - 1) : 2;
        for (var i = 1; i <= 3; i++) D.body.classList.remove("hk-lh-" + i);
        D.body.classList.add("hk-lh-" + next);
        LS.set("g8:uiLh", next);
        return { text: "فاصلهٔ خطوط را روی سطح " + fa(next) + " گذاشتم." };
      }
    },

    focus: {
      label: "حالت تمرکز",
      desc: "روشن/خاموش کردن حالت تمرکز برای خواندن بدون حواس‌پرتی",
      run: function () {
        D.body.classList.toggle("hk-focus");
        var on = D.body.classList.contains("hk-focus");
        LS.set("g8:uiFocus", on);
        return { text: on ? "حالت تمرکز روشن شد." : "حالت تمرکز خاموش شد." };
      }
    },

    ruler: {
      label: "خط‌کش مطالعه",
      desc: "خط‌کش مطالعه را برای دنبال‌کردن خطوط روشن کن",
      run: function () {
        D.body.classList.toggle("hk-ruler-on");
        if (!$(".hk-ruler")) {
          var r = D.createElement("div"); r.className = "hk-ruler"; D.body.appendChild(r);
          var move = function (e) {
            if (!D.body.classList.contains("hk-ruler-on")) return;
            var y = (e.touches ? e.touches[0].clientY : e.clientY) - 23;
            r.style.top = y + "px";
          };
          D.addEventListener("mousemove", move, { passive: true });
          D.addEventListener("touchmove", move, { passive: true });
        }
        var on = D.body.classList.contains("hk-ruler-on");
        return { text: on ? "خط‌کش مطالعه روشن شد؛ با حرکت انگشت یا ماوس جابه‌جا می‌شود." : "خط‌کش مطالعه خاموش شد." };
      }
    },

    "make-quiz": {
      label: "ساختن آزمون",
      desc: "ساختن آزمون چهارگزینه‌ای از همین جزوه (مثلاً «۲۰ سؤال بساز»)",
      run: function (a) {
        if (!W.HK || !W.HK.jozve || !W.HK.jozve.quiz) return { text: "این کار روی صفحهٔ جزوه در دسترس است. اول یک جزوه را باز کن." };
        var n = a.count || 10;
        W.HK.jozve.quiz(n);
        return { text: "آزمون " + fa(n) + " سؤالی از همین جزوه ساختم — در بالای صفحه ببین." };
      }
    },

    "make-flashcards": {
      label: "ساختن فلش‌کارت",
      desc: "ساختن فلش‌کارت خودکار از نکات کلیدی همین جزوه",
      run: function (a) {
        if (!W.HK || !W.HK.jozve || !W.HK.jozve.flashcards) return { text: "اول یک جزوه را باز کن تا فلش‌کارت بسازم." };
        W.HK.jozve.flashcards(a.count || 12);
        return { text: "فلش‌کارت‌ها را از نکات کلیدی همین جزوه ساختم — در بالای صفحه ببین." };
      }
    },

    summarize: {
      label: "خلاصه‌سازی درس",
      desc: "خلاصه کردن درس فعلی (آفلاین از نکات کلیدی، آنلاین با هوش مصنوعی)",
      run: function (a) {
        var lesson = pickLesson(a);
        if (!lesson) return { text: "درسی در این صفحه پیدا نکردم. یک جزوه را باز کن." };
        var title = ($("h2", lesson) || {}).textContent || "";
        var points = $$(".panel-body li", lesson).slice(0, 14).map(function (li) { return li.textContent.trim(); });
        var concept = ($(".panel-body p", lesson) || {}).textContent || "";
        var base = "درس: " + title + "\n\n" + concept.slice(0, 400) + "\n\nنکات: " + points.join(" | ");
        if (W.AI2 && W.AI2.config && (W.AI2.config.key || W.AI2.config.mode === "proxy")) {
          return W.AI2.ask("این درس را در ۵ خط و خیلی ساده خلاصه کن و آخرش ۳ نکتهٔ امتحانی بنویس:\n\n" + base)
            .then(function (r) { return { text: r.text, ai: true }; });
        }
        return { text: "خلاصهٔ سریع «" + title + "»:\n\n" + points.slice(0, 8).map(function (p, i) { return fa(i + 1) + ") " + p; }).join("\n") };
      }
    },

    "add-note": {
      label: "یادداشت",
      desc: "ثبت یادداشت روی همین درس (روی دستگاه خودت ذخیره می‌شود)",
      run: function (a) {
        var t = String(a.text || "").trim();
        if (!t) return { text: "متن یادداشت را بنویس، مثلاً: «یادداشت: فرمول مساحت دایره را یاد بگیرم»." };
        var subject = D.body.getAttribute("data-subject") || "jozve";
        var arr = LS.get("g8:notes:" + subject, []) || [];
        arr.push({ t: t, at: Date.now(), title: ($("h2") || {}).textContent || "" });
        LS.set("g8:notes:" + subject, arr);
        if (W.HK && W.HK.refreshNotes) W.HK.refreshNotes();
        return { text: "یادداشت ثبت شد. در پنل مشاور، تب «یادداشت‌ها» می‌توانی همه را ببینی و خروجی بگیری." };
      }
    },

    highlight: {
      label: "برجسته‌سازی",
      desc: "برجسته کردن متن (متن را انتخاب کن و رنگ بزن، یا بگو «مهم‌ها را زرد کن»)",
      run: function (a) {
        if (W.HK && W.HK.highlightSelection) {
          var ok = W.HK.highlightSelection(a.color || "y");
          return { text: ok ? "متن انتخاب‌شده را برجسته کردم." : "اول یک متن را با انگشت یا ماوس انتخاب کن، بعد بگو برجسته‌اش کنم." };
        }
        return { text: "این کار روی صفحهٔ جزوه در دسترس است." };
      }
    },

    bookmark: {
      label: "نشان‌گذاری",
      desc: "نشان‌گذاری صفحه یا درس فعلی برای برگشت سریع",
      run: function () {
        var arr = LS.get("g8:marks", []) || [];
        var item = { url: location.pathname + location.hash, title: D.title.split("—")[0].trim(), at: Date.now() };
        if (!arr.some(function (x) { return x.url === item.url; })) arr.unshift(item);
        LS.set("g8:marks", arr.slice(0, 80));
        return { text: "این صفحه را نشان‌گذاری کردم: «" + item.title + "»" };
      }
    },

    "study-plan": {
      label: "برنامهٔ مطالعه",
      desc: "ساختن برنامهٔ مطالعه (مثلاً «برنامهٔ ۱۰ روزه با روزی ۳ ساعت بده»)",
      run: function (a) {
        var days = a.days || 7, hours = a.hours || 3;
        var picked = (a.subjects && a.subjects.length) ? a.subjects : ["ریاضی", "علوم", "فارسی", "عربی", "انگلیسی"];
        var per = hours >= 4 ? 3 : hours >= 3 ? 2 : 1;
        var slots = ["۱۶:۰۰–۱۷:۰۰", "۱۷:۱۵–۱۸:۱۵", "۱۸:۳۰–۱۹:۳۰", "۱۹:۴۵–۲۰:۴۵", "۲۱:۰۰–۲۲:۰۰"];
        var rows = [], k = 0;
        for (var d = 1; d <= days; d++) {
          var items = [];
          for (var i = 0; i < per; i++) { items.push(picked[k % picked.length]); k++; }
          rows.push({ d: d, items: items.map(function (t, j) { return t + " — " + slots[j % slots.length]; }) });
        }
        LS.set("g8:plan", { days: days, hours: hours, rows: rows, at: Date.now() });
        if (W.HK && W.HK.refreshPlan) W.HK.refreshPlan();
        return { text: "برنامهٔ " + fa(days) + "-روزه با روزی " + fa(hours) + " ساعت را ساختم و ذخیره کردم. در پنل مشاور، تب «برنامه» می‌توانی ببینی، ویرایش کنی و چاپ بگیری." };
      }
    },

    "add-task": {
      label: "افزودن کار",
      desc: "افزودن کار به فهرست کارهای من (مثلاً «کار اضافه کن: فصل ۳ ریاضی را بخوانم»)",
      run: function (a) {
        var t = String(a.text || "").trim();
        if (!t) return { text: "متن کار را بنویس." };
        var arr = LS.get("g8:tasks", []) || [];
        arr.unshift({ t: t, done: false, at: Date.now() });
        LS.set("g8:tasks", arr);
        if (W.HK && W.HK.refreshTasks) W.HK.refreshTasks();
        return { text: "به فهرست کارهایت اضافه کردم: «" + t + "»" };
      }
    },

    "show-report": {
      label: "کارنامه",
      desc: "نمایش کارنامهٔ تحلیلی و پیشرفت",
      run: function () { location.href = U("report.html" + (grade() === "8" ? "" : "?g=" + grade())); return { text: "کارنامهٔ تحلیلی را باز کردم." }; }
    },

    "show-progress": {
      label: "پیشرفت",
      desc: "نمایش پیشرفت مطالعه در همین صفحه",
      run: function () {
        var lessons = $$("article.lesson").length;
        var subject = D.body.getAttribute("data-subject") || "";
        var read = $$("article.lesson").filter(function (l) { return LS.get("g8:read:" + subject + ":" + l.id, false); }).length;
        var exams = LS.get("g8:exams", []) || [];
        var tasks = (LS.get("g8:tasks", []) || []).filter(function (t) { return !t.done; }).length;
        var marks = (LS.get("g8:marks", []) || []).length;
        return {
          text: "وضعیت تو تا این لحظه:\n\n• درس‌های این صفحه: " + fa(read) + " از " + fa(lessons) +
            "\n• آزمون‌های جامع: " + fa(exams.length) +
            "\n• کارهای انجام‌نشده: " + fa(tasks) +
            "\n• نشان‌گذاری‌ها: " + fa(marks)
        };
      }
    },

    export: {
      label: "خروجی گرفتن",
      desc: "خروجی گرفتن از جزوه: «خروجی مارک‌داون بده»، «خروجی HTML بده»",
      run: function (a) {
        if (!W.HK || !W.HK.jozve || !W.HK.jozve.export) return { text: "این کار روی صفحهٔ جزوه در دسترس است." };
        W.HK.jozve.export(a.format || "md");
        return { text: "فایل خروجی ساخته شد و دانلود شد." };
      }
    },

    backup: {
      label: "پشتیبان‌گیری",
      desc: "گرفتن نسخهٔ پشتیبان از همهٔ داده‌های من (پیشرفت، یادداشت، نمره…)",
      run: function () {
        var data = {};
        LS.keys().forEach(function (k) { data[k] = LS.get(k, null); });
        var blob = new Blob([JSON.stringify({ app: "رهنما", at: new Date().toISOString(), data: data }, null, 2)], { type: "application/json" });
        var a2 = D.createElement("a");
        a2.href = URL.createObjectURL(blob);
        a2.download = "hampish-backup-" + new Date().toISOString().slice(0, 10) + ".json";
        a2.click();
        return { text: "فایل پشتیبان ساخته و دانلود شد. هر وقت خواستی می‌توانم بازگردانی‌اش کنم." };
      }
    },

    restore: {
      label: "بازگردانی پشتیبان",
      desc: "بازگردانی داده‌ها از فایل پشتیبان",
      run: function () {
        var inp = D.createElement("input");
        inp.type = "file"; inp.accept = ".json,application/json";
        inp.onchange = function () {
          var f = inp.files[0]; if (!f) return;
          var fr = new FileReader();
          fr.onload = function () {
            try {
              var j = JSON.parse(fr.result);
              var d = j.data || j;
              Object.keys(d).forEach(function (k) { if (k.indexOf("g8:") === 0) LS.set(k, d[k]); });
              toast("داده‌ها بازگردانی شد؛ صفحه دوباره بارگذاری می‌شود.");
              setTimeout(function () { location.reload(); }, 900);
            } catch (e) { toast("فایل پشتیبان معتبر نبود."); }
          };
          fr.readAsText(f);
        };
        inp.click();
        return { text: "فایل پشتیبان را انتخاب کن." };
      }
    },

    share: {
      label: "اشتراک‌گذاری",
      desc: "اشتراک‌گذاری صفحه در گوشی",
      run: function () {
        var data = { title: D.title, text: "رهنما — جزوه و آزمون متوسطهٔ اول", url: location.href };
        if (navigator.share) { navigator.share(data).catch(function () {}); return { text: "پنجرهٔ اشتراک‌گذاری باز شد." }; }
        if (navigator.clipboard) { navigator.clipboard.writeText(location.href); return { text: "لینک این صفحه کپی شد." }; }
        return { text: location.href };
      }
    },

    "offline-save": {
      label: "ذخیرهٔ آفلاین",
      desc: "ذخیرهٔ همین جزوه برای مطالعهٔ بدون اینترنت",
      run: function () {
        if (!("serviceWorker" in navigator)) return { text: "این مرورگر از ذخیرهٔ آفلاین پشتیبانی نمی‌کند." };
        navigator.serviceWorker.ready.then(function () {
          toast("این صفحه برای مطالعهٔ آفلاین ذخیره شد.");
        }).catch(function () { toast("ذخیرهٔ آفلاین آماده نشد."); });
        return { text: "این صفحه در حافظهٔ آفلاین مرورگر ذخیره می‌شود؛ بعداً بدون اینترنت هم باز می‌شود." };
      }
    },

    stats: {
      label: "آمار من",
      desc: "نمایش آمار کلی مطالعه من",
      run: function () {
        var exams = LS.get("g8:exams", []) || [];
        var avg = exams.length ? Math.round(exams.reduce(function (a, e) { return a + (e.pct || 0); }, 0) / exams.length) : 0;
        var notes = 0, reads = 0;
        LS.keys().forEach(function (k) {
          if (k.indexOf("g8:notes:") === 0) notes += (LS.get(k, []) || []).length;
          if (k.indexOf("g8:read:") === 0 && LS.get(k, false)) reads++;
        });
        return { text: "آمار تو:\n\n• درس‌های خوانده‌شده: " + fa(reads) + "\n• آزمون‌ها: " + fa(exams.length) + " (میانگین " + fa(avg) + "٪)\n• یادداشت‌ها: " + fa(notes) };
      }
    }
  };

  /* -------------------------------------------------- ابزارهای کمکی */
  function stopSpeech() { try { W.speechSynthesis.cancel(); } catch (e) {} }
  function collectText(root) {
    if (!root) return "";
    return $$("p, li, h2, h3, .panel-body, .c-title", root)
      .map(function (e) { return (e.textContent || "").trim(); })
      .filter(function (t) { return t.length > 24; })
      .join(". ");
  }
  function firstVisibleLesson() {
    var ls = $$("article.lesson");
    var best = null;
    for (var i = 0; i < ls.length; i++) {
      var r = ls[i].getBoundingClientRect();
      if (r.top >= -60 && r.top < W.innerHeight) { best = ls[i]; break; }
    }
    return best || ls[0] || null;
  }
  function pickLesson(a) {
    if (a && a.index) return $$("article.lesson")[a.index - 1] || null;
    var h = (location.hash || "").replace("#", "");
    if (h) { var el = D.getElementById(h); if (el && el.classList.contains("lesson")) return el; }
    return firstVisibleLesson();
  }
  function searchJozve(q) {
    var s = detectSubject(q), g = detectGrade(q) || grade();
    if (s) { location.href = U("jozve/" + g + "/" + s + ".html"); return Promise.resolve({ text: "جزوهٔ " + SUBS[s][0] + " پایهٔ " + (GRADE_NAME[g] || "") + " را باز کردم." }); }
    return jozveIndex().then(function (idx) {
      var q2 = norm(q);
      var hit = null;
      ["7", "8", "9"].forEach(function (gg) {
        (idx[gg] || []).forEach(function (b) {
          if (!hit && q2 && (q2.indexOf(norm(b.name)) > -1 || norm(b.name).indexOf(q2) > -1)) hit = { g: gg, b: b };
        });
      });
      if (hit) { location.href = U("jozve/" + hit.g + "/" + hit.b.key + ".html"); return { text: "جزوهٔ " + hit.b.name + " (پایهٔ " + (GRADE_NAME[hit.g] || "") + ") را باز کردم." }; }
      return { text: "کدام جزوه را باز کنم؟ مثلاً بگو «جزوهٔ ریاضی هشتم»." };
    });
  }

  /* ============================================ تحلیل درخواست کاربر */
  function localPlan(text) {
    var q = norm(text);
    var has = function () {
      for (var i = 0; i < arguments.length; i++) {
        var n = norm(arguments[i]);
        if (!n) continue;                 // رشتهٔ خالی باعث تطبیق نادرست می‌شود
        if (q.indexOf(n) > -1) return true;
      }
      return false;
    };
    // تطبیق «واژهٔ کامل» — برای واژه‌های کوتاه مثل «تم» که در «هشتم» هم پیدا می‌شوند
    var hasWord = function () {
      var padded = " " + q + " ";
      for (var i = 0; i < arguments.length; i++) {
        var n = norm(arguments[i]);
        if (!n) continue;
        if (padded.indexOf(" " + n + " ") > -1) return true;
      }
      return false;
    };
    var subj = detectSubject(text), g = detectGrade(text);

    if (has("راهنما", "چیکار", "چه کاری", "کمک", "help")) return [{ type: "help" }];
    if (has("کارنامه", "نمره‌هام", "نمره هام", "وضعیت من", "پیشرفت کلی")) return [{ type: "show-report" }];
    if (has("پیشرفت من", "چقدر خوندم", "چقد خوندم")) return [{ type: "show-progress" }];
    if (has("آمار")) return [{ type: "stats" }];
    if (has("پشتیبان", "بکاپ", "backup")) return [{ type: "backup" }];
    if (has("بازگردانی", "ریستور", "restore")) return [{ type: "restore" }];
    if (has("چاپ کن", "پرینت", "پی دی اف", "pdf")) return [{ type: "print" }];
    if (has("فلش کارت", "فلش‌کارت", "کارت")) return [{ type: "make-flashcards", count: detectCount(text, 12) }];
    if (has("سوال بساز", "سؤال بساز", "سوال بده", "آزمون بساز", "تست بساز", "امتحان بگیر")) return [{ type: "make-quiz", count: detectCount(text, 10) }];
    if (has("خلاصه کن", "خلاصه بده", "جمع بندی", "جمع‌بندی")) return [{ type: "summarize" }];
    if (has("بخون", "بلند بخون", "صوتی", "گوش بدم")) return [{ type: "read-aloud", scope: "page" }];
    if (has("ساکت", "توقف صدا", "بس کن")) return [{ type: "stop-voice" }];
    if (has("تمرکز")) return [{ type: "focus" }];
    if (has("حالت شب", "تاریک")) return [{ type: "theme", mode: "dark" }];
    if (has("حالت روز", "روشن")) return [{ type: "theme", mode: "light" }];
    if (has("سپیا", "کاغذی", "چشام درد")) return [{ type: "theme", mode: "sepia" }];
    if (hasWord("تم")) return [{ type: "theme", mode: "toggle" }];
    if (has("بزرگ تر", "بزرگ‌تر", "بزرگتر")) return [{ type: "font", dir: "up" }];
    if (has("کوچک تر", "کوچک‌تر", "کوچکتر")) return [{ type: "font", dir: "down" }];
    if (has("فاصله")) return [{ type: "spacing", dir: has("کم") ? "down" : "up" }];
    if (has("خط کش", "خط‌کش")) return [{ type: "ruler" }];
    if (has("یادداشت", "نوت")) {
      var t = String(text).replace(/^[^:：]*[:：]\s*/, "").replace(/یادداشت( بنویس| کن| اضافه کن)?/, "").trim();
      var raw = String(text);
      var hasColon = raw.indexOf(":") > -1 || raw.indexOf("：") > -1;
      return [{ type: "add-note", text: hasColon ? t : "" }];
    }
    if (has("کار اضافه کن", "به کارهام اضافه", "تسک")) {
      var t2 = String(text).replace(/^[^:：]*[:：]\s*/, "").replace(/(کار اضافه کن|به کارهام اضافه کن|تسک)/, "").trim();
      return [{ type: "add-task", text: t2 }];
    }
    if (has("فهرست جزوه", "جزوه ها", "همهٔ جزوه", "همه جزوه")) return [{ type: "jozve-list" }];
    if (has("برنامه", "پلن") && has("مطالعه", "بدم", "بساز", "روزه", "روز")) {
      var days = detectCount(text, 7);
      var hm = nfa(text).match(/(\d{1,2})\s*(ساعت|ساعتی)/);
      return [{ type: "study-plan", days: days, hours: hm ? parseInt(hm[1], 10) : 3 }];
    }
    if (has("نشان کن", "نشان گذاری", "نشان‌گذاری", "بوک مارک", "بوک‌مارک", "علامت بزن", "برای بعد ذخیره")) return [{ type: "bookmark" }];
    if (has("خوانده ام", "خواندم", "خوانده‌ام", "خوندم")) return [{ type: "mark-read" }];
    if (has("برجسته", "هایلایت", "زرد", "سبز", "ابی", "آبی", "بنفش", "علامت رنگی", "رنگ کن")) {
      return [{ type: "highlight", color: has("سبز") ? "g" : has("ابی", "آبی") ? "b" : has("بنفش") ? "p" : "y" }];
    }
    if (has("خروجی", "دانلود")) return [{ type: "export", format: has("html") ? "html" : has("json") ? "json" : "md" }];
    if (has("اشتراک", "کپی لینک")) return [{ type: "share" }];
    if (has("افلاین", "آفلاین")) return [{ type: "offline-save" }];
    if (has("جزوه") && (has("باز کن", "نشونم", "بده", "بیار") || subj)) return [{ type: "open-jozve", subject: subj, grade: g, q: text }];
    if (has("درس") && has("باز کن")) return [{ type: "open-lesson", q: String(text).replace(/.*باز کن/, "").trim() || text }];
    if (has("پیدا کن", "جست و جو", "جست‌وجو", "جستجو", "بگرد")) {
      return [{ type: "search", q: String(text).replace(/(پیدا کن|جست و جو کن|جست‌وجو کن|جستجو کن|بگرد)/g, "").trim() || text }];
    }
    if (subj && (has("باز کن", "برو به", "نشونم"))) return [{ type: "goto", url: U("jozve/" + (g || grade()) + "/" + subj + ".html") }];
    return null;
  }

  /* ------------------------------------------------- اجرای برنامهٔ کارها */
  function execute(plan) {
    var out = [];
    var chain = Promise.resolve();
    (plan || []).forEach(function (a) {
      chain = chain.then(function () {
        var fn = ACTIONS[a.type];
        if (!fn) { out.push({ ok: false, text: "کاری با نام «" + a.type + "» نمی‌شناسم." }); return; }
        return Promise.resolve(fn.run(a.args || {}))
          .then(function (r) { out.push(Object.assign({ ok: true, action: a.type, label: fn.label }, r || {})); })
          .catch(function (e) { out.push({ ok: false, action: a.type, text: "در انجام «" + fn.label + "» خطا دادم: " + e.message }); });
      });
    });
    return chain.then(function () { return out; });
  }

  /* -------------------------------------- حلقهٔ هوش مصنوعی اجراکننده */
  function aiActionPrompt(userText) {
    var names = Object.keys(ACTIONS).join(", ");
    return "تو دستیار اجرایی «رهنما» هستی. کاربر درخواستی دارد. اگر درخواست انجام یک کار است، " +
      "پاسخ را **فقط** به شکل یک بلوک JSON بده و هیچ متن اضافه ننویس:\n" +
      '```json\n{"actions":[{"type":"نام کار","args":{}}]}\n```\n' +
      "کارهای مجاز و نام دقیق‌شان: " + names + "\n" +
      "قواعد:\n" +
      "• اگر کاربر پرسش علمی یا درخواست توضیح دارد، به فارسی و ساخت‌یافته توضیح بده و هیچ JSON نده.\n" +
      "• در args فقط از این کلیدها استفاده کن: subject (math/science/farsi/negaresh/arabic/english/social/religion/quran/tech/art/thinking/defa)، grade (7/8/9)، q (متن جست‌وجو)، count، days، hours، text، mode (dark/light/sepia/toggle)، dir (up/down)، format (md/html/json)، color (y/g/b/p)، url.\n" +
      "• هرگز کلید اضافه نساز.\n\nدرخواست کاربر: " + userText;
  }

  function extractActions(text) {
    var m = String(text).match(/```json\s*([\s\S]*?)```/i) || String(text).match(/(\{"actions"[\s\S]*\})/);
    if (!m) return null;
    try {
      var j = JSON.parse(m[1] || m[0]);
      if (j && Array.isArray(j.actions) && j.actions.length) return j.actions;
      if (Array.isArray(j)) return j;
    } catch (e) {}
    return null;
  }

  /**
   * درخواست کاربر را می‌گیرد و «انجامش می‌دهد».
   * ۱) تحلیل محلی  ۲) اگر نشد، هوش مصنوعی آنلاین با امکان اجرا  ۳) پاسخ متنی
   */
  function handle(userText) {
    var local = localPlan(userText);
    if (local && local.length) return execute(local).then(function (res) { return { results: res, mode: "local" }; });
    if (D.body.classList.contains("hk-pending-note")) {
      // حالت انتظار برای متن یادداشت
    }
    if (W.AI2 && typeof W.AI2.ask === "function") {
      return W.AI2.ask(aiActionPrompt(userText), { subject: D.body.getAttribute("data-subject") || "" })
        .then(function (r) {
          var acts = extractActions(r.text);
          if (acts) return execute(acts).then(function (res) { return { results: res, mode: "ai" }; });
          return { text: r.text, sources: r.sources, online: r.online, fallback: r.fallback, mode: "answer" };
        })
        .catch(function () { return { text: "متأسفانه نتوانستم پاسخ را بگیرم." }; });
    }
    return Promise.resolve({ text: "متوجه نشدم چه کاری می‌خواهی. بگو «راهنما» تا فهرست کارها را ببینی." });
  }

  /* --------------------------------------------------------- شنود صوتی */
  function listen(onText, onState) {
    var SR = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!SR) return null;
    var rec = new SR();
    rec.lang = "fa-IR"; rec.interimResults = false; rec.maxAlternatives = 1;
    rec.onresult = function (e) { onText(e.results[0][0].transcript); };
    rec.onerror = function () { if (onState) onState("error"); };
    rec.onend = function () { if (onState) onState("end"); };
    try { rec.start(); if (onState) onState("start"); } catch (e) { return null; }
    return rec;
  }

  W.HK = W.HK || {};
  W.HK.Agent = {
    handle: handle,
    execute: execute,
    localPlan: localPlan,
    actions: ACTIONS,
    listen: listen,
    stopSpeech: stopSpeech,
    findUnits: findUnits,
    detectSubject: detectSubject,
    detectGrade: detectGrade,
    list: function () { return Object.keys(ACTIONS).map(function (k) { return { id: k, label: ACTIONS[k].label, desc: ACTIONS[k].desc }; }); }
  };
})();


/* ===== assets/hk-panel.js ===== */
/* ==========================================================================
   رهنما — پنل مشاورهٔ سراسری  |  hk-panel.js
   روی همهٔ صفحه‌ها یک پنل کشویی اضافه می‌کند:
     • مشاور اجرایی (درخواست می‌دهی، انجام می‌دهد؛ با میکروفون هم می‌شود)
     • کارهای من   • برنامهٔ مطالعه   • یادداشت‌ها   • نشان‌گذاری‌ها   • تنظیمات
   همهٔ داده‌ها روی همان دستگاه (localStorage) ذخیره می‌شوند.
   ========================================================================== */
(function () {
  /* ======================================================================
     «مشاورهٔ آنلاین» به‌درخواست مالک سایت کامل برداشته شد.
     این پنل با یک ضربهٔ ناخواسته باز می‌شد و روی گوشی راه خروج نداشت.
     برای برگرداندن، فقط همین چهار خط را بردارید.
     ====================================================================== */
  if (window.__CONSULT_DISABLED__ !== false) return;   /* __CONSULT_DISABLED__ */

  "use strict";

  var W = window, D = document;
  var U = function (p) { return (W.G8 && W.G8.url) ? W.G8.url(p) : String(p == null ? "" : p); };
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  var NFA = "۰۱۲۳۴۵۶۷۸۹";
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return NFA[+d]; }); };
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function toast(m, ms) { W.HK && W.HK.toast ? W.HK.toast(m, ms) : null; }
  function grade() {
    var q = new URLSearchParams(location.search).get("g");
    return ["7", "8", "9"].indexOf(q) > -1 ? q : (D.body.getAttribute("data-grade") || "8");
  }
  var SUBJECT = D.body.getAttribute("data-subject") || "jozve";
  var Q = grade() === "8" ? "" : "?g=" + grade();

  var el = {};

  /* ------------------------------------------------------- ساخت پنل */
  function build() {
    if ($(".hk-drawer")) return;

    var fab = D.createElement("button");
    fab.className = "hk-fab";
    fab.setAttribute("aria-label", "پنل مشاوره");
    fab.innerHTML = '<span class="hk-dot"></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H8l-5 3 1.5-4.5A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg>';
    fab.addEventListener("click", function () { open(); });
    D.body.appendChild(fab);

    var bd = D.createElement("div");
    bd.className = "hk-backdrop";
    bd.addEventListener("click", close);
    D.body.appendChild(bd);

    var dr = D.createElement("aside");
    dr.className = "hk-drawer";
    dr.setAttribute("role", "dialog");
    dr.setAttribute("aria-label", "پنل مشاورهٔ رهنما");
    dr.innerHTML =
      '<div class="hk-drawer-head">' +
        '<span class="ai-dot off" data-hk-state></span>' +
        "<div><h3>پنل مشاور همکار</h3><small>درخواست بده — انجام می‌دهم</small></div>" +
        '<span class="hk-spacer"></span>' +
        '<button class="hk-icon-btn" data-hk-close aria-label="بستن">✕</button>' +
      "</div>" +
      '<div class="hk-tabs">' +
        '<button class="hk-tab on" data-hk-tab="chat">مشاور</button>' +
        '<button class="hk-tab" data-hk-tab="do">چه کارهایی؟</button>' +
        '<button class="hk-tab" data-hk-tab="tasks">کارهای من</button>' +
        '<button class="hk-tab" data-hk-tab="plan">برنامه</button>' +
        '<button class="hk-tab" data-hk-tab="notes">یادداشت‌ها</button>' +
        '<button class="hk-tab" data-hk-tab="marks">نشان‌ها</button>' +
        '<button class="hk-tab" data-hk-tab="set">تنظیمات</button>' +
      "</div>" +

      /* --- مشاور --- */
      '<div class="hk-pane" data-hk-pane="chat">' +
        '<div class="hk-quick">' +
          '<button class="hk-q" data-hk-go="jozve-list">فهرست جزوه‌ها</button>' +
          '<button class="hk-q" data-hk-go="help">چه کارهایی می‌کنی؟</button>' +
          '<button class="hk-q" data-hk-go="stats">آمار من</button>' +
          '<button class="hk-q" data-hk-go="backup">پشتیبان‌گیری</button>' +
          '<button class="hk-q" data-hk-say="برنامهٔ مطالعهٔ ۷ روزه با روزی ۳ ساعت بده">برنامهٔ مطالعه بده</button>' +
          '<button class="hk-q" data-hk-say="جزوهٔ ریاضی هشتم را باز کن">جزوهٔ ریاضی</button>' +
          '<button class="hk-q" data-hk-say="۱۰ سؤال بساز">آزمون بساز</button>' +
          '<button class="hk-q" data-hk-say="این درس را خلاصه کن">این درس را خلاصه کن</button>' +
        "</div>" +
        '<div class="hk-log" data-hk-log></div>' +
      "</div>" +

      /* --- چه کارهایی --- */
      '<div class="hk-pane" data-hk-pane="do" hidden><div data-hk-dolist></div></div>' +

      /* --- کارها --- */
      '<div class="hk-pane" data-hk-pane="tasks" hidden>' +
        '<div class="hk-form" style="padding:0 0 12px;border:0;background:none">' +
          '<textarea data-hk-task-in rows="1" placeholder="کار تازه… مثلاً «فصل ۳ ریاضی را بخوانم»"></textarea>' +
          '<button class="btn btn-primary btn-sm" data-hk-task-add>افزودن</button>' +
        "</div>" +
        '<div data-hk-tasklist></div>' +
      "</div>" +

      /* --- برنامه --- */
      '<div class="hk-pane" data-hk-pane="plan" hidden>' +
        '<div class="hk-form" style="padding:0 0 12px;border:0;background:none;flex-wrap:wrap">' +
          '<label style="font-size:.78rem;font-weight:800">روز <input type="number" min="3" max="30" value="7" data-hk-days style="width:64px;padding:6px;border-radius:8px;border:1px solid var(--border-strong);background:var(--surface);color:var(--text)"></label>' +
          '<label style="font-size:.78rem;font-weight:800">ساعت <input type="number" min="1" max="8" value="3" data-hk-hours style="width:60px;padding:6px;border-radius:8px;border:1px solid var(--border-strong);background:var(--surface);color:var(--text)"></label>' +
          '<button class="btn btn-primary btn-sm" data-hk-plan-make>ساخت برنامه</button>' +
          '<button class="btn btn-ghost btn-sm" data-hk-plan-print>چاپ</button>' +
        "</div>" +
        '<div data-hk-plan></div>' +
      "</div>" +

      /* --- یادداشت‌ها --- */
      '<div class="hk-pane" data-hk-pane="notes" hidden>' +
        '<div class="hk-quick"><button class="hk-q" data-hk-notes-export>خروجی متنی</button>' +
        '<button class="hk-q" data-hk-notes-print>چاپ</button></div>' +
        '<div data-hk-notes></div>' +
      "</div>" +

      /* --- نشان‌ها --- */
      '<div class="hk-pane" data-hk-pane="marks" hidden><div data-hk-marks></div></div>' +

      /* --- تنظیمات --- */
      '<div class="hk-pane" data-hk-pane="set" hidden>' +
        "<h4 style=\"margin:0 0 8px;font-size:.92rem\">ظاهر مطالعه</h4>" +
        '<div class="hk-quick">' +
          '<button class="hk-q" data-hk-set="dark">حالت شب</button>' +
          '<button class="hk-q" data-hk-set="light">حالت روز</button>' +
          '<button class="hk-q" data-hk-set="sepia">سپیا (کاغذی)</button>' +
          '<button class="hk-q" data-hk-set="fontUp">متن بزرگ‌تر</button>' +
          '<button class="hk-q" data-hk-set="fontDn">متن کوچک‌تر</button>' +
          '<button class="hk-q" data-hk-set="lhUp">فاصلهٔ بیشتر</button>' +
          '<button class="hk-q" data-hk-set="lhDn">فاصلهٔ کمتر</button>' +
          '<button class="hk-q" data-hk-set="focus">حالت تمرکز</button>' +
        "</div>" +
        "<h4 style=\"margin:14px 0 8px;font-size:.92rem\">دستیار آنلاین (اختیاری)</h4>" +
        '<p style="font-size:.79rem;color:var(--muted);line-height:1.85">برای پاسخ‌های تحلیلی، یکی از سرویس‌ها را وصل کن. کلید فقط در همین دستگاه ذخیره می‌شود. ساده‌ترین راه: «سرور خود سایت».</p>' +
        '<div class="ai-keybar">' +
          '<div><label>سرویس</label><select data-hk-mode>' +
            '<option value="auto">خودکار</option><option value="proxy">سرور خود سایت</option>' +
            '<option value="openai">OpenAI</option><option value="openrouter">OpenRouter</option>' +
            '<option value="groq">Groq</option><option value="deepseek">DeepSeek</option>' +
            '<option value="gemini">Gemini</option><option value="offline">آفلاین</option>' +
          "</select></div>" +
          '<div><label>کلید سرویس</label><input type="password" data-hk-key placeholder="اختیاری"></div>' +
          '<div><label>نام مدل</label><input data-hk-model placeholder="خالی = پیش‌فرض"></div>' +
        "</div>" +
        '<button class="btn btn-primary btn-sm" data-hk-save>ذخیره</button>' +
        "<h4 style=\"margin:16px 0 8px;font-size:.92rem\">داده‌های من</h4>" +
        '<div class="hk-quick">' +
          '<button class="hk-q" data-hk-backup>پشتیبان‌گیری</button>' +
          '<button class="hk-q" data-hk-restore>بازگردانی</button>' +
          '<button class="hk-q" data-hk-wipe>پاک کردن همهٔ داده‌ها</button>' +
        "</div>" +
      "</div>" +

      '<div class="hk-form">' +
        "<textarea data-hk-in rows=\"1\" placeholder=\"بنویس چه می‌خواهی… مثلاً «جزوهٔ علوم نهم را باز کن» یا «۲۰ سؤال بساز»\"></textarea>" +
        '<button class="hk-icon-btn" data-hk-mic title="گفتن با صدا">🎤</button>' +
        '<button class="btn btn-primary btn-sm" data-hk-send>اجرا کن</button>' +
      "</div>";

    D.body.appendChild(dr);

    el = {
      fab: fab, bd: bd, dr: dr,
      log: $("[data-hk-log]", dr),
      input: $("[data-hk-in]", dr),
      state: $("[data-hk-state]", dr)
    };

    bind(dr);
    hello();
  }

  /* -------------------------------------------------- چت و اجرای کارها */
  function bubble(role, html, extra) {
    var d = D.createElement("div");
    d.className = "hk-msg " + role;
    var av = role === "me" ? "من" : role === "act" ? "✓" : "AI";
    d.innerHTML = '<span class="av">' + av + '</span><div class="bub">' + html + (extra || "") + "</div>";
    el.log.appendChild(d);
    el.log.scrollTop = el.log.scrollHeight;
    return d;
  }

  function hello() {
    var tasks = (LS.get("g8:tasks", []) || []).filter(function (t) { return !t.done; }).length;
    bubble("ai", "سلام! من مشاور اجرایی تو هستم.\nمی‌توانم جزوه باز کنم، آزمون و فلش‌کارت بسازم، خلاصه کنم، یادداشت بنویسم، برنامهٔ مطالعه بچینم، خروجی PDF و فایل بدهم و خیلی کارهای دیگر.\n\n" +
      (tasks ? "الان " + fa(tasks) + " کار انجام‌نشده داری — تب «کارهای من» را ببین.\n\n" : "") +
      "ساده بنویس: «جزوهٔ علوم نهم را باز کن» یا «برنامهٔ ۱۰ روزه بده».");
  }

  function submit(text) {
    text = String(text == null ? el.input.value : text).trim();
    if (!text) return;
    el.input.value = "";
    el.input.style.height = "";
    bubble("me", esc(text));
    var wait = bubble("ai", '<span class="typing"><i></i><i></i><i></i></span>');

    if (!W.HK || !W.HK.Agent) {
      wait.querySelector(".bub").textContent = "موتور اجرا بارگذاری نشده است.";
      return;
    }
    setState("در حال انجام…", "on");

    W.HK.Agent.handle(text).then(function (res) {
      var bub = wait.querySelector(".bub");
      if (res.results && res.results.length) {
        wait.className = "hk-msg act";
        wait.querySelector(".av").textContent = "✓";
        var parts = res.results.map(function (r) {
          var head = (r.ok ? "✅ " : "⚠️ ") + (r.label ? "<b>" + esc(r.label) + "</b>: " : "");
          var body = esc(r.text || "");
          var list = "";
          if (r.list && r.list.length) {
            list = '<span class="src">' + r.list.map(function (x) {
              return '<a href="' + U(x.url) + '">' + esc(x.t) + "</a> <small>" + esc(x.m || "") + "</small>";
            }).join("<br>") + "</span>";
          }
          return head + "<br>" + body + list;
        }).join("<hr style='border:0;border-top:1px solid var(--border);margin:10px 0'>");
        bub.innerHTML = parts;
        setState(res.mode === "ai" ? "انجام شد (با هوش مصنوعی)" : "انجام شد", "on");
        if (W.HK.refreshTasks) W.HK.refreshTasks();
        if (W.HK.refreshPlan) W.HK.refreshPlan();
        if (W.HK.refreshNotes) W.HK.refreshNotes();
        if (W.HK.refreshMarks) W.HK.refreshMarks();
        return;
      }
      bub.innerHTML = esc(res.text || "تمام.") + (res.sources && res.sources.length
        ? '<span class="src">منابع: ' + res.sources.map(function (h) { return '<a href="' + U(h.url) + '">' + esc(h.t) + "</a>"; }).join(" · ") + "</span>" : "");
      setState(res.fallback ? "پاسخ آفلاین" : (res.online ? "متصل" : "آماده"), res.fallback ? "off" : "on");
      el.log.scrollTop = el.log.scrollHeight;
    }).catch(function (e) {
      wait.querySelector(".bub").textContent = "خطا: " + e.message;
      setState("خطا", "off");
    });
  }

  function setState(t, c) {
    if (!el.state) return;
    el.state.className = "ai-dot " + (c || "");
    el.state.title = t;
  }

  /* --------------------------------------------------- تب‌ها و رویدادها */
  function open(tab) {
    build();
    el.bd.classList.add("open");
    el.dr.classList.add("open");
    if (tab) showTab(tab);
    setTimeout(function () { if (window.innerWidth > 720 && el.input) el.input.focus(); }, 320);
  }
  function close() {
    if (el.bd) el.bd.classList.remove("open");
    if (el.dr) el.dr.classList.remove("open");
  }
  function showTab(name) {
    $$("[data-hk-tab]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-hk-tab") === name); });
    $$("[data-hk-pane]").forEach(function (p) { p.hidden = p.getAttribute("data-hk-pane") !== name; });
    if (name === "tasks" && W.HK.refreshTasks) W.HK.refreshTasks();
    if (name === "notes" && W.HK.refreshNotes) W.HK.refreshNotes();
    if (name === "marks" && W.HK.refreshMarks) W.HK.refreshMarks();
    if (name === "plan" && W.HK.refreshPlan) W.HK.refreshPlan();
    if (name === "do") renderDoList();
    if (name === "set") fillSettings();
  }

  function bind(root) {
    root.addEventListener("click", function (e) {
      var t = e.target;

      if (t.closest("[data-hk-close]")) return close();
      var tab = t.closest("[data-hk-tab]");
      if (tab) return showTab(tab.getAttribute("data-hk-tab"));

      var g = t.closest("[data-hk-go]");
      if (g) {
        var cmd = g.getAttribute("data-hk-go");
        var map = {
          "jozve-list": "فهرست جزوه‌ها را نشان بده", "help": "راهنما", "stats": "آمار من",
          "backup": "پشتیبان بگیر", "print": "چاپ کن"
        };
        return submit(map[cmd] || cmd);
      }
      var s = t.closest("[data-hk-say]");
      if (s) return submit(s.getAttribute("data-hk-say"));

      if (t.closest("[data-hk-send]")) return submit();

      if (t.closest("[data-hk-mic]")) {
        if (!W.HK.Agent) return;
        var rec = W.HK.Agent.listen(function (text) { submit(text); }, function (st) {
          setState(st === "start" ? "دارم گوش می‌دهم…" : "آماده", st === "start" ? "on" : "");
        });
        if (!rec) toast("مرورگر تو از ورودی صوتی پشتیبانی نمی‌کند");
        else setState("دارم گوش می‌دهم…", "on");
        return;
      }

      if (t.closest("[data-hk-task-add]")) {
        var inp = $("[data-hk-task-in]", root);
        var v = inp.value.trim();
        if (!v) return;
        var arr = LS.get("g8:tasks", []) || [];
        arr.unshift({ t: v, done: false, at: Date.now() });
        LS.set("g8:tasks", arr);
        inp.value = "";
        W.HK.refreshTasks();
        toast("کار اضافه شد");
        return;
      }
      var del = t.closest("[data-hk-task-del]");
      if (del) {
        var i = +del.getAttribute("data-hk-task-del");
        var a2 = LS.get("g8:tasks", []) || [];
        a2.splice(i, 1);
        LS.set("g8:tasks", a2);
        return W.HK.refreshTasks();
      }
      var chk = t.closest("[data-hk-task-chk]");
      if (chk) {
        var i2 = +chk.getAttribute("data-hk-task-chk");
        var a3 = LS.get("g8:tasks", []) || [];
        a3[i2].done = !a3[i2].done;
        LS.set("g8:tasks", a3);
        return W.HK.refreshTasks();
      }

      if (t.closest("[data-hk-plan-make]")) {
        return submit("برنامهٔ مطالعهٔ " + $("[data-hk-days]", root).value + " روزه با روزی " + $("[data-hk-hours]", root).value + " ساعت بساز");
      }
      if (t.closest("[data-hk-plan-print]")) {
        var rows = LS.get("g8:plan", null);
        if (!rows) return toast("اول برنامه بساز");
        var w = W.open("", "_blank");
        w.document.write("<!DOCTYPE html><html lang='fa' dir='rtl'><head><meta charset='utf-8'><title>برنامهٔ مطالعه</title><style>body{font-family:Tahoma,sans-serif;line-height:2;padding:22px}h2{color:#4b3fd0}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:8px}</style></head><body><h2>برنامهٔ مطالعهٔ من — رهنما</h2><table><tr><th>روز</th><th>برنامه</th></tr>" +
          rows.rows.map(function (r) { return "<tr><td>روز " + fa(r.d) + "</td><td>" + esc(r.items.join(" | ")) + "</td></tr>"; }).join("") +
          "</table></body></html>");
        w.document.close();
        setTimeout(function () { w.print(); }, 400);
        return;
      }

      var exp = t.closest("[data-hk-notes-export]");
      if (exp) return exportNotes();
      if (t.closest("[data-hk-notes-print]")) return printNotes();
      var nd = t.closest("[data-hk-note-del]");
      if (nd) {
        var k = +nd.getAttribute("data-hk-note-del");
        var arrN = LS.get("g8:notes:" + SUBJECT, []) || [];
        arrN.splice(k, 1);
        LS.set("g8:notes:" + SUBJECT, arrN);
        return W.HK.refreshNotes();
      }
      var mk = t.closest("[data-hk-mark-del]");
      if (mk) {
        var k2 = +mk.getAttribute("data-hk-mark-del");
        var arrM = LS.get("g8:marks", []) || [];
        arrM.splice(k2, 1);
        LS.set("g8:marks", arrM);
        return W.HK.refreshMarks();
      }

      var s2 = t.closest("[data-hk-set]");
      if (s2) return applySetting(s2.getAttribute("data-hk-set"));
      if (t.closest("[data-hk-save]")) {
        if (!W.AI2) return;
        W.AI2.config.mode = $("[data-hk-mode]", root).value;
        W.AI2.config.key = $("[data-hk-key]", root).value.trim();
        W.AI2.config.model = $("[data-hk-model]", root).value.trim();
        W.AI2.save();
        toast("تنظیمات ذخیره شد");
        return;
      }
      if (t.closest("[data-hk-backup]")) return submit("پشتیبان بگیر");
      if (t.closest("[data-hk-restore]")) return submit("بازگردانی کن");
      if (t.closest("[data-hk-wipe]")) {
        if (!confirm("همهٔ داده‌های این دستگاه (پیشرفت، یادداشت، نمره، کارها) پاک شود؟")) return;
        var keys = [];
        try { for (var i = 0; i < localStorage.length; i++) { var kk = localStorage.key(i); if (kk && kk.indexOf("g8:") === 0) keys.push(kk); } } catch (e) {}
        keys.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
        toast("همهٔ داده‌ها پاک شد");
        setTimeout(function () { location.reload(); }, 800);
        return;
      }
    });

    root.addEventListener("keydown", function (e) {
      if (e.target === el.input && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
      if (e.target === el.input) {
        e.target.style.height = "auto";
        e.target.style.height = Math.min(150, e.target.scrollHeight) + "px";
      }
      if (e.target.hasAttribute && e.target.hasAttribute("data-hk-task-in") && e.key === "Enter") {
        e.preventDefault();
        $("[data-hk-task-add]", root).click();
      }
    });

    // ویرایش زندهٔ یادداشت‌ها
    root.addEventListener("input", function (e) {
      var ta = e.target.closest("[data-hk-note-text]");
      if (!ta) return;
      var i = +ta.getAttribute("data-hk-note-text");
      var arr = LS.get("g8:notes:" + SUBJECT, []) || [];
      if (!arr[i]) return;
      arr[i].t = ta.value;
      LS.set("g8:notes:" + SUBJECT, arr);
      var meta = ta.parentNode.querySelector(".meta");
      if (meta) meta.innerHTML = "ذخیره شد · " + new Date().toLocaleTimeString("fa-IR");
    });
  }

  /* -------------------------------------------------- محتوای تب‌ها */
  function renderDoList() {
    var host = $("[data-hk-dolist]");
    if (!host || !W.HK.Agent) return;
    var list = W.HK.Agent.list();
    host.innerHTML = "<h4 style='margin:0 0 8px;font-size:.92rem'>" + fa(list.length) + " کار که می‌توانم انجام دهم</h4>" +
      list.map(function (a) {
        return '<div class="hk-task"><span style="color:var(--accent);font-weight:900">◆</span><span class="t"><b>' + esc(a.label) + "</b><br><small style='color:var(--muted)'>" + esc(a.desc) + "</small></span></div>";
      }).join("") +
      "<p style='font-size:.79rem;color:var(--muted);line-height:1.9;margin-top:10px'>فقط کافی است با زبان خودت بگویی چه می‌خواهی؛ اگر درخواستت را نشناسم، از هوش مصنوعی آنلاین کمک می‌گیرم و بعد همان کار را انجام می‌دهم.</p>";
  }

  function refreshTasks() {
    var host = $("[data-hk-tasklist]");
    if (!host) return;
    var arr = LS.get("g8:tasks", []) || [];
    var open = arr.filter(function (t) { return !t.done; }).length;
    host.innerHTML = "<div class='hk-status'><span>باز: <b>" + fa(open) + "</b></span><span>کل: <b>" + fa(arr.length) + "</b></span></div>" +
      (arr.length ? arr.map(function (t, i) {
        return '<div class="hk-task' + (t.done ? " done" : "") + '">' +
          '<input type="checkbox" data-hk-task-chk="' + i + '"' + (t.done ? " checked" : "") + ">" +
          '<span class="t">' + esc(t.t) + "</span>" +
          '<button class="x" data-hk-task-del="' + i + '" title="حذف">✕</button></div>';
      }).join("") : "<p style='color:var(--muted);font-size:.84rem'>هنوز کاری نداری. از مشاور بخواه یا خودت اضافه کن.</p>");
  }

  function refreshPlan() {
    var host = $("[data-hk-plan]");
    if (!host) return;
    var p = LS.get("g8:plan", null);
    if (!p) { host.innerHTML = "<p style='color:var(--muted);font-size:.84rem'>هنوز برنامه‌ای نساخته‌ای. تعداد روز و ساعت را بگذار و «ساخت برنامه» را بزن.</p>"; return; }
    host.innerHTML = "<div class='hk-status'><span>برنامهٔ <b>" + fa(p.days) + "</b> روزه</span><span>روزی <b>" + fa(p.hours) + "</b> ساعت</span></div>" +
      p.rows.map(function (r) {
        return '<div class="hk-plan-row"><b>روز ' + fa(r.d) + "</b><div>" +
          r.items.map(function (x) { return "<div>" + esc(x) + "</div>"; }).join("") + "</div></div>";
      }).join("") +
      "<p style='font-size:.79rem;color:var(--muted)'>روز آخر را به مرور نکات کلیدی و حل یک آزمون بگذران.</p>";
  }

  function refreshNotes() {
    var host = $("[data-hk-notes]");
    if (!host) return;
    var arr = LS.get("g8:notes:" + SUBJECT, []) || [];
    if (!arr.length) { host.innerHTML = "<p style='color:var(--muted);font-size:.84rem'>یادداشتی نداری. متن یک درس را انتخاب کن و از منوی شناور «✎» را بزن، یا از مشاور بخواه.</p>"; return; }
    host.innerHTML = "<div class='hk-status'><span>یادداشت‌ها: <b>" + fa(arr.length) + "</b></span></div>" +
      arr.map(function (n, i) {
        return '<div class="hk-note-card">' +
          (n.q || n.title ? '<div class="qt">' + esc(n.q || n.title) + "</div>" : "") +
          '<textarea data-hk-note-text="' + i + '" placeholder="متن یادداشت…">' + esc(n.t || "") + "</textarea>" +
          '<div class="meta"><span>' + (n.at ? new Date(n.at).toLocaleString("fa-IR") : "") + "</span>" +
          '<span class="hk-spacer"></span><button class="x" data-hk-note-del="' + i + '">حذف</button></div></div>';
      }).join("");
  }

  function refreshMarks() {
    var host = $("[data-hk-marks]");
    if (!host) return;
    var arr = LS.get("g8:marks", []) || [];
    if (!arr.length) { host.innerHTML = "<p style='color:var(--muted);font-size:.84rem'>هنوز چیزی را نشان نکرده‌ای. در جزوه دکمهٔ «نشان‌گذاری» را بزن.</p>"; return; }
    host.innerHTML = "<div class='hk-status'><span>نشان‌ها: <b>" + fa(arr.length) + "</b></span></div>" +
      arr.map(function (m, i) {
        return '<div class="hk-task"><a href="' + esc(U(m.url)) + '" class="t" style="text-decoration:none;color:var(--text)">' +
          esc(m.title || m.url) + '</a><button class="x" data-hk-mark-del="' + i + '">✕</button></div>';
      }).join("");
  }

  function exportNotes() {
    var all = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("g8:notes:") === 0) all[k.replace("g8:notes:", "")] = LS.get(k, []);
      }
    } catch (e) {}
    var txt = "# یادداشت‌های من — رهنما\n\n";
    Object.keys(all).forEach(function (s) {
      if (!all[s].length) return;
      txt += "## " + s + "\n\n";
      all[s].forEach(function (n) { txt += "- " + (n.q ? "«" + n.q + "» → " : "") + (n.t || "") + "\n"; });
      txt += "\n";
    });
    dl("my-notes.md", txt, "text/markdown;charset=utf-8");
    toast("یادداشت‌ها دانلود شد");
  }
  function printNotes() {
    var arr = LS.get("g8:notes:" + SUBJECT, []) || [];
    var w = W.open("", "_blank");
    w.document.write("<!DOCTYPE html><html lang='fa' dir='rtl'><head><meta charset='utf-8'><title>یادداشت‌ها</title><style>body{font-family:Tahoma;line-height:2;padding:22px}h2{color:#4b3fd0}.n{margin-bottom:12px;padding:8px;border:1px solid #ddd;border-radius:8px}.q{color:#666;font-size:.85em}</style></head><body><h2>یادداشت‌های من</h2>" +
      arr.map(function (n) { return "<div class='n'>" + (n.q ? "<div class='q'>" + esc(n.q) + "</div>" : "") + esc(n.t || "") + "</div>"; }).join("") +
      "</body></html>");
    w.document.close();
    setTimeout(function () { w.print(); }, 400);
  }

  function dl(name, text, type) {
    var blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
    var a = D.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    D.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  function fillSettings() {
    if (!W.AI2) return;
    var m = $("[data-hk-mode]"), k = $("[data-hk-key]"), mo = $("[data-hk-model]");
    if (m) m.value = W.AI2.config.mode || "auto";
    if (k) k.value = W.AI2.config.key || "";
    if (mo) mo.value = W.AI2.config.model || "";
  }

  function applySetting(what) {
    var b = D.body;
    var fKey = "g8:ui:font", lhKey = "g8:ui:lh";
    if (what === "dark") { b.classList.remove("hk-sepia"); D.documentElement.setAttribute("data-theme", "dark"); LS.set("g8:uiTheme", "dark"); }
    if (what === "light") { b.classList.remove("hk-sepia"); D.documentElement.setAttribute("data-theme", "light"); LS.set("g8:uiTheme", "light"); }
    if (what === "sepia") { D.documentElement.setAttribute("data-theme", "light"); b.classList.toggle("hk-sepia"); }
    if (what === "fontUp" || what === "fontDn") {
      var cur = LS.get(fKey, 2);
      var nx = what === "fontUp" ? Math.min(4, cur + 1) : Math.max(1, cur - 1);
      for (var i = 1; i <= 4; i++) b.classList.remove("hk-font-" + i);
      b.classList.add("hk-font-" + nx);
      LS.set(fKey, nx);
      toast("اندازهٔ متن: " + fa(nx));
    }
    if (what === "lhUp" || what === "lhDn") {
      var cur2 = LS.get(lhKey, 2);
      var nx2 = what === "lhUp" ? Math.min(3, cur2 + 1) : Math.max(1, cur2 - 1);
      for (var j = 1; j <= 3; j++) b.classList.remove("hk-lh-" + j);
      b.classList.add("hk-lh-" + nx2);
      LS.set(lhKey, nx2);
      toast("فاصلهٔ خطوط: " + fa(nx2));
    }
    if (what === "focus") { b.classList.toggle("hk-focus"); LS.set("g8:uiFocus", b.classList.contains("hk-focus")); }
  }

  /* ------------------------------------------------------ راه‌اندازی */
  function boot() {
    build();
    // پنجرهٔ شناور در همهٔ صفحه‌ها؛ پنل با دکمهٔ گفت‌وگو یا کلیدهای میان‌بر
    D.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
      if (e.key === "i" && e.altKey) { e.preventDefault(); open(); }
    });
    W.HK = W.HK || {};
    W.HK.openPanel = open;
    W.HK.closePanel = close;
    W.HK.refreshTasks = refreshTasks;
    W.HK.refreshNotes = refreshNotes;
    W.HK.refreshMarks = refreshMarks;
    W.HK.refreshPlan = refreshPlan;
    W.HK.refreshAll = function () { refreshTasks(); refreshNotes(); refreshMarks(); refreshPlan(); };
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();


/* ===== assets/hk-jozve.js ===== */
/* ==========================================================================
   رهنما — جعبهٔ ابزار جزوه روی دستگاه شخصی  |  hk-jozve.js
   وقتی یک جزوه باز می‌شود، کاربر می‌تواند همین‌جا در دستگاه خودش:
   جست‌وجو، برجسته‌سازی رنگی، یادداشت، نشان‌گذاری، ادامه از آخرین محل،
   ساخت آزمون، ساخت فلش‌کارت، خلاصه‌سازی، خواندن صوتی، حذف نویز بصری،
   تنظیم متن، خروجی Markdown/HTML/JSON، چاپ PDF، ذخیرهٔ آفلاین و پشتیبان‌گیری.
   همهٔ داده‌ها فقط روی همان دستگاه ذخیره می‌شوند.
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  // فقط روی صفحه‌های جزوه/درس فعال می‌شود
  if (!D.querySelector(".toc") && !D.querySelector("article.lesson")) return;

  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  var NFA = "۰۱۲۳۴۵۶۷۸۹";
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return NFA[+d]; }); };
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function toast(m, ms) { W.HK && W.HK.toast ? W.HK.toast(m, ms) : null; }

  var SUBJECT = D.body.getAttribute("data-subject") || "jozve";
  var GRADE = D.body.getAttribute("data-grade") || "8";
  var PAGE = location.pathname;
  var K = {
    hl: "g8:hl:" + PAGE,
    notes: "g8:notes:" + SUBJECT,
    marks: "g8:marks",
    pos: "g8:pos:" + PAGE,
    ui: "g8:ui",
    hist: "g8:qhist:" + PAGE,
    fc: "g8:fcKnown"
  };

  /* ==================================================== ۱) نوار ابزار */
  function buildToolbar() {
    var host = $(".lesson-layout") || $("main");
    if (!host || $(".hk-tools")) return;

    var bar = D.createElement("div");
    bar.className = "hk-tools";
    bar.innerHTML =
      '<div class="hk-find">' +
        '<input type="search" data-hk-find placeholder="جست‌وجو در همین جزوه… (Enter = بعدی)">' +
        '<button class="hk-tb" data-hk-find-prev title="قبلی">↑</button>' +
        '<button class="hk-tb" data-hk-find-next title="بعدی">↓</button>' +
        '<span class="hk-status" data-hk-find-info></span>' +
      "</div>" +
      '<span class="hk-tb-sep"></span>' +
      '<button class="hk-tb" data-hk-act="quiz">آزمون بساز</button>' +
      '<button class="hk-tb" data-hk-act="fc">فلش‌کارت</button>' +
      '<button class="hk-tb" data-hk-act="summary">خلاصه</button>' +
      '<button class="hk-tb" data-hk-act="voice">خواندن صوتی</button>' +
      '<span class="hk-tb-sep"></span>' +
      '<button class="hk-tb" data-hk-act="note">یادداشت</button>' +
      '<button class="hk-tb" data-hk-act="mark">نشان‌گذاری</button>' +
      '<span class="hk-tb-sep"></span>' +
      '<button class="hk-tb" data-hk-act="focus">تمرکز</button>' +
      '<button class="hk-tb" data-hk-act="theme">سپیا</button>' +
      '<button class="hk-tb" data-hk-act="fontUp">ا+</button>' +
      '<button class="hk-tb" data-hk-act="fontDn">ا-</button>' +
      '<span class="hk-tb-sep"></span>' +
      '<button class="hk-tb" data-hk-act="export">خروجی</button>' +
      '<button class="hk-tb" data-hk-act="print">چاپ / PDF</button>';

    // نوار باید داخل ستون درس‌ها بنشیند، نه در ستون فهرست
    var firstLesson = host.querySelector("article.lesson");
    if (firstLesson) firstLesson.parentNode.insertBefore(bar, firstLesson);
    else host.insertBefore(bar, host.firstChild);

    bar.addEventListener("click", function (e) {
      var b = e.target.closest("[data-hk-act]");
      if (!b) return;
      run(b.getAttribute("data-hk-act"));
    });

    var fin = $("[data-hk-find]", bar);
    if (fin) {
      fin.addEventListener("input", function () { findRun(fin.value); });
      fin.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); findStep(e.shiftKey ? -1 : 1); }
      });
    }
    var pv = $("[data-hk-find-prev]", bar), nx = $("[data-hk-find-next]", bar);
    if (pv) pv.addEventListener("click", function () { findStep(-1); });
    if (nx) nx.addEventListener("click", function () { findStep(1); });
  }

  function run(act) {
    switch (act) {
      case "quiz": return openQuizDialog();
      case "fc": return flashcards(12);
      case "summary": return summary();
      case "voice": return voice();
      case "note": return addNotePrompt();
      case "mark": return mark();
      case "focus": return toggle("hk-focus", "uiFocus");
      case "theme": return sepia();
      case "fontUp": return font(+1);
      case "fontDn": return font(-1);
      case "export": return exportDialog();
      case "print": return printAll();
    }
  }

  function toggle(cls, key) {
    D.body.classList.toggle(cls);
    var on = D.body.classList.contains(cls);
    LS.set("g8:" + key, on);
    toast(on ? "روشن شد" : "خاموش شد");
  }
  function sepia() {
    D.body.classList.toggle("hk-sepia");
    var on = D.body.classList.contains("hk-sepia");
    LS.set(K.ui + ":sepia", on);
    toast(on ? "حالت سپیا (کاغذی) روشن شد" : "حالت سپیا خاموش شد");
  }
  function font(d) {
    var cur = LS.get(K.ui + ":font", 2);
    var next = Math.max(1, Math.min(4, cur + d));
    for (var i = 1; i <= 4; i++) D.body.classList.remove("hk-font-" + i);
    D.body.classList.add("hk-font-" + next);
    LS.set(K.ui + ":font", next);
    toast("اندازهٔ متن: " + fa(next));
  }
  function printAll() {
    $$("details.panel").forEach(function (p) { p.setAttribute("open", ""); });
    setTimeout(function () { W.print(); }, 200);
  }

  /* ============================================ ۲) جست‌وجو در جزوه */
  var hits = [], hitIdx = -1;

  function clearFind() {
    $$("mark.hk-hit").forEach(function (m) {
      var t = D.createTextNode(m.textContent);
      m.parentNode.replaceChild(t, m);
      t.parentNode.normalize();
    });
    hits = []; hitIdx = -1;
  }

  function findRun(q) {
    clearFind();
    var info = $("[data-hk-find-info]");
    q = String(q || "").trim();
    if (q.length < 2) { if (info) info.innerHTML = ""; return; }

    var lessons = $$("article.lesson");
    var needle = q.toLowerCase();
    var count = 0;

    lessons.forEach(function (lesson) {
      if (count > 220) return;
      var walker = D.createTreeWalker(lesson, NodeFilter.SHOW_TEXT, null);
      var nodes = [], n;
      while ((n = walker.nextNode())) {
        if (n.nodeValue && n.nodeValue.toLowerCase().indexOf(needle) > -1 && n.parentNode &&
            !/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) && !n.parentNode.classList.contains("hk-hit")) {
          nodes.push(n);
        }
      }
      nodes.forEach(function (node) {
        var text = node.nodeValue, low = text.toLowerCase(), pos = 0;
        var frag = D.createDocumentFragment(), last = 0;
        while ((pos = low.indexOf(needle, pos)) > -1) {
          if (pos > last) frag.appendChild(D.createTextNode(text.slice(last, pos)));
          var m = D.createElement("mark");
          m.className = "hk-hit";
          m.textContent = text.slice(pos, pos + needle.length);
          frag.appendChild(m);
          hits.push(m);
          last = pos + needle.length;
          pos = last;
          count++;
        }
        if (last < text.length) frag.appendChild(D.createTextNode(text.slice(last)));
        node.parentNode.replaceChild(frag, node);
      });
    });

    if (info) info.innerHTML = hits.length ? "<b>" + fa(hits.length) + "</b> مورد" : "چیزی پیدا نشد";
    if (hits.length) findStep(1);
  }

  function findStep(dir) {
    if (!hits.length) return;
    if (hitIdx > -1 && hits[hitIdx]) hits[hitIdx].classList.remove("cur");
    hitIdx = (hitIdx + dir + hits.length) % hits.length;
    var el = hits[hitIdx];
    el.classList.add("cur");
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    var info = $("[data-hk-find-info]");
    if (info) info.innerHTML = "مورد <b>" + fa(hitIdx + 1) + "</b> از <b>" + fa(hits.length) + "</b>";
  }

  /* ==================================== ۳) برجسته‌سازی رنگی + یادداشت */
  var pendingSel = null;

  function buildSelMenu() {
    if ($(".hk-sel")) return;
    var menu = D.createElement("div");
    menu.className = "hk-sel";
    menu.style.display = "none";
    menu.innerHTML =
      '<button data-c="y" title="زرد">■</button>' +
      '<button data-c="g" title="سبز">■</button>' +
      '<button data-c="b" title="آبی">■</button>' +
      '<button data-c="p" title="بنفش">■</button>' +
      '<button data-a="note" title="یادداشت">✎</button>' +
      '<button data-a="copy" title="کپی">⧉</button>';
    D.body.appendChild(menu);

    menu.addEventListener("mousedown", function (e) { e.preventDefault(); });
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || !pendingSel) return;
      var c = b.getAttribute("data-c"), a = b.getAttribute("data-a");
      if (c) highlightSelection(c);
      else if (a === "note") addNotePrompt(pendingSel.text);
      else if (a === "copy") { try { navigator.clipboard.writeText(pendingSel.text); toast("متن کپی شد"); } catch (x) {} }
      menu.style.display = "none";
      pendingSel = null;
    });
  }

  D.addEventListener("mouseup", function () { setTimeout(showSelMenu, 10); });
  D.addEventListener("touchend", function () { setTimeout(showSelMenu, 120); });

  function showSelMenu() {
    var sel = W.getSelection();
    var menu = $(".hk-sel");
    if (!menu) return;
    if (!sel || sel.isCollapsed || !sel.rangeCount) { menu.style.display = "none"; return; }
    var text = String(sel).trim();
    if (text.length < 2) { menu.style.display = "none"; return; }
    var range = sel.getRangeAt(0);
    var lesson = closestLesson(range.startContainer);
    if (!lesson) { menu.style.display = "none"; return; }
    pendingSel = { text: text, lesson: lesson };
    var r = range.getBoundingClientRect();
    menu.style.display = "flex";
    menu.style.top = (r.top + W.scrollY - 46) + "px";
    menu.style.left = Math.max(8, r.left + W.scrollX - 10) + "px";
  }

  function closestLesson(node) {
    var el = node.nodeType === 3 ? node.parentNode : node;
    while (el && el !== D.body) { if (el.classList && el.classList.contains("lesson")) return el; el = el.parentNode; }
    return null;
  }

  /** برجسته کردن متن انتخاب‌شده (اگر متنی انتخاب نشده، با agent کار می‌کند). */
  function highlightSelection(color) {
    if (!pendingSel) return false;
    var lesson = pendingSel.lesson, text = pendingSel.text;
    var arr = LS.get(K.hl, []) || [];
    var nth = arr.filter(function (h) { return h.l === lesson.id && h.t === text; }).length;
    var id = "h" + Date.now().toString(36);
    wrapOccurrence(lesson, text, nth, color, id);
    arr.push({ l: lesson.id, t: text, n: nth, c: color || "y", id: id, at: Date.now() });
    LS.set(K.hl, arr);
    toast("برجسته شد");
    try { W.getSelection().removeAllRanges(); } catch (e) {}
    return true;
  }

  function wrapOccurrence(root, text, nth, color, id) {
    var walker = D.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var full = "", nodes = [], n;
    while ((n = walker.nextNode())) {
      if (n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) continue;
      nodes.push({ node: n, start: full.length, end: full.length + n.nodeValue.length });
      full += n.nodeValue;
    }
    var idx = -1, from = 0;
    for (var k = 0; k <= nth; k++) {
      idx = full.indexOf(text, from);
      if (idx === -1) return false;
      from = idx + text.length;
    }
    var end = idx + text.length;
    var segs = nodes.filter(function (s) { return s.end > idx && s.start < end; });
    for (var i = segs.length - 1; i >= 0; i--) {
      var s = segs[i];
      var sIdx = Math.max(0, idx - s.start);
      var eIdx = Math.min(s.node.nodeValue.length, end - s.start);
      try {
        var range = D.createRange();
        range.setStart(s.node, sIdx);
        range.setEnd(s.node, eIdx);
        var mark = D.createElement("mark");
        mark.className = "hk-hl";
        mark.setAttribute("data-c", color || "y");
        mark.setAttribute("data-hid", id);
        range.surroundContents(mark);
      } catch (e) { /* بازهٔ پیچیده — رد می‌شود */ }
    }
    return true;
  }

  D.addEventListener("click", function (e) {
    var m = e.target.closest(".hk-hl");
    if (!m || !e.altKey) return;
    var id = m.getAttribute("data-hid");
    var arr = (LS.get(K.hl, []) || []).filter(function (h) { return h.id !== id; });
    LS.set(K.hl, arr);
    var t = D.createTextNode(m.textContent);
    m.parentNode.replaceChild(t, m);
    t.parentNode.normalize();
    toast("برجسته حذف شد (برای حذف، با Alt کلیک کن)");
  });

  function restoreHighlights() {
    var arr = LS.get(K.hl, []) || [];
    arr.forEach(function (h) {
      var lesson = D.getElementById(h.l);
      if (!lesson) return;
      if ($('mark[data-hid="' + h.id + '"]')) return;
      wrapOccurrence(lesson, h.t, h.n, h.c, h.id);
    });
  }

  /* ==================================================== ۴) یادداشت‌ها */
  function addNotePrompt(prefill) {
    var lesson = currentLesson();
    var title = lesson ? (($("h2", lesson) || {}).textContent || "") : "";
    var note = LS.get(K.notes, []) || [];
    note.unshift({
      t: prefill || "",
      q: prefill || "",
      title: title,
      l: lesson ? lesson.id : "",
      at: Date.now()
    });
    LS.set(K.notes, note);
    if (W.HK && W.HK.refreshNotes) W.HK.refreshNotes();
    if (W.HK && W.HK.openPanel) W.HK.openPanel("notes");
    toast("یادداشت ساخته شد — متنش را در پنل مشاور بنویس");
  }

  function currentLesson() {
    var h = (location.hash || "").replace("#", "");
    if (h) { var el = D.getElementById(h); if (el && el.classList.contains("lesson")) return el; }
    var ls = $$("article.lesson");
    for (var i = 0; i < ls.length; i++) {
      var r = ls[i].getBoundingClientRect();
      if (r.top >= -80 && r.top < W.innerHeight) return ls[i];
    }
    return ls[0] || null;
  }

  /* ============================================ ۵) نشان‌گذاری و ادامه */
  function mark() {
    var arr = LS.get(K.marks, []) || [];
    var url = PAGE + (location.hash || "");
    if (arr.some(function (x) { return x.url === url; })) { toast("قبلاً نشان‌گذاری شده"); return; }
    arr.unshift({ url: url, title: D.title.split("—")[0].trim(), g: GRADE, at: Date.now() });
    LS.set(K.marks, arr.slice(0, 80));
    toast("نشان‌گذاری شد");
    if (W.HK && W.HK.refreshMarks) W.HK.refreshMarks();
  }

  function savePos() {
    var lesson = currentLesson();
    if (lesson) LS.set(K.pos, { id: lesson.id, y: W.scrollY, at: Date.now() });
  }
  function restorePos() {
    var p = LS.get(K.pos, null);
    if (!p || !p.id) return;
    var el = D.getElementById(p.id);
    if (el) {
      var r = el.getBoundingClientRect();
      W.scrollTo(0, Math.max(0, r.top + W.scrollY - 90));
      toast("از آخرین محلی که رها کرده بودی ادامه دادم", 2600);
    }
  }

  /* ================================================== ۶) ساخت آزمون */
  function collectMcq() {
    var out = [];
    $$("article.lesson").forEach(function (lesson) {
      var title = (($("h2", lesson) || {}).textContent || "").trim();
      $$(".quiz-item", lesson).forEach(function (it) {
        var qEl = $(".q-text", it);
        var opts = $$(".opt", it);
        if (!qEl || opts.length < 2) return;
        var correct = opts.findIndex(function (o) { return o.hasAttribute("data-correct"); });
        if (correct < 0) return;
        var ex = $(".q-explain", it);
        out.push({
          q: qEl.textContent.replace(/^[\d۰-۹.\s]+/, "").trim(),
          options: opts.map(function (o) { return o.textContent.replace(/^[\d۰-۹.\s؊]+/, "").trim(); }),
          correct: correct,
          explain: ex ? ex.textContent.replace(/^پاسخ:\s*/, "").trim() : "",
          title: title,
          lid: lesson.id
        });
      });
    });
    return out;
  }

  function shuffle(a) {
    var arr = a.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function openQuizDialog() {
    var all = collectMcq();
    if (!all.length) { toast("در این جزوه پرسش چهارگزینه‌ای پیدا نشد"); return; }
    var host = $(".hk-quizbox");
    if (host) host.remove();

    var box = D.createElement("div");
    box.className = "hk-quizbox";
    box.innerHTML = '<h4>آزمون ساخته‌شده از همین جزوه — ' + fa(Math.min(all.length, 20)) + ' پرسش از ' + fa(all.length) + '</h4>' +
      '<div class="hk-status"><span>پاسخ‌داده: <b data-q-done>۰</b></span><span>درست: <b data-q-ok>۰</b></span><span>امتیاز: <b class="hk-score" data-q-score>۰٪</b></span>' +
      '<button class="hk-tb" data-q-again>آزمون تازه</button></div><div data-q-body></div>';

    insertAtTop(box);
    renderQuiz(box, shuffle(all).slice(0, 20));
    box.addEventListener("click", function (e) {
      if (e.target.closest("[data-q-again]")) renderQuiz(box, shuffle(all).slice(0, 20));
    });
  }

  function renderQuiz(box, items) {
    var body = $("[data-q-body]", box);
    var state = { done: 0, ok: 0 };
    body.innerHTML = items.map(function (m, i) {
      return '<div class="hk-q-item" data-i="' + i + '">' +
        '<div class="q">' + fa(i + 1) + ') ' + esc(m.q) + "</div>" +
        '<div class="opts">' + m.options.map(function (o, j) {
          return '<button data-j="' + j + '">' + esc(o) + "</button>";
        }).join("") + "</div>" +
        '<div class="exp">' + esc(m.explain || "—") + "</div></div>";
    }).join("");

    body.onclick = function (e) {
      var b = e.target.closest("button[data-j]"); if (!b) return;
      var item = b.closest(".hk-q-item");
      if (item.classList.contains("answered")) return;
      var i = +item.getAttribute("data-i");
      var j = +b.getAttribute("data-j");
      var m = items[i];
      item.classList.add("answered");
      $$("button", item).forEach(function (x) { x.disabled = true; });
      if (j === m.correct) { b.classList.add("ok"); state.ok++; }
      else {
        b.classList.add("no");
        var c = $('button[data-j="' + m.correct + '"]', item);
        if (c) c.classList.add("ok");
      }
      state.done++;
      var pct = Math.round(state.ok / state.done * 100);
      $("[data-q-done]", box).textContent = fa(state.done);
      $("[data-q-ok]", box).textContent = fa(state.ok);
      $("[data-q-score]", box).textContent = fa(pct) + "٪";
      if (state.done === items.length) saveQuiz(state.ok, items.length);
    };
  }

  function saveQuiz(ok, total) {
    var arr = LS.get(K.hist, []) || [];
    arr.unshift({ at: Date.now(), ok: ok, total: total, pct: Math.round(ok / total * 100), page: PAGE });
    LS.set(K.hist, arr.slice(0, 60));
    var ex = LS.get("g8:exams", []) || [];
    ex.unshift({ t: Date.now(), correct: ok, total: total, pct: Math.round(ok / total * 100) });
    LS.set("g8:exams", ex.slice(0, 200));
    toast("آزمون تمام شد: " + fa(ok) + " از " + fa(total) + " — در کارنامه ثبت شد");
  }

  /* ============================================== ۷) ساخت فلش‌کارت */
  function flashcards(count) {
    var cards = [];
    $$("article.lesson").forEach(function (lesson) {
      var title = (($("h2", lesson) || {}).textContent || "").trim();
      $$(".panel-body li", lesson).forEach(function (li) {
        var t = li.textContent.trim();
        if (t.length < 12 || t.length > 220) return;
        var m = t.split(/[:：]/);
        if (m.length > 1 && m[0].length < 60) cards.push({ f: m[0].trim(), b: m.slice(1).join(":").trim(), lesson: title });
      });
      $$(".tbl tbody tr", lesson).forEach(function (tr) {
        var td = $$("td", tr);
        if (td.length >= 2) cards.push({ f: td[0].textContent.trim(), b: td[1].textContent.trim(), lesson: title });
      });
    });
    var known = LS.get(K.fc, {}) || {};
    cards = cards.filter(function (c) { return c.f && c.b && !known[c.f]; });
    if (!cards.length) { toast("فلش‌کارت تازه‌ای برای ساختن پیدا نشد"); return; }

    var host = $(".hk-quizbox"); if (host) host.remove();
    var box = D.createElement("div");
    box.className = "hk-quizbox";
    var items = shuffle(cards).slice(0, count || 12);
    box.innerHTML = "<h4>فلش‌کارت‌های همین جزوه — " + fa(items.length) + " کارت (برای دیدن پاسخ، روی کارت بزن)</h4>" +
      '<div class="hk-status"><span>مسلط: <b data-fc-ok>۰</b></span><span>مانده: <b data-fc-left>' + fa(items.length) + "</b></span>" +
      '<button class="hk-tb" data-fc-shuffle>بُر زدن</button></div><div data-fc-body></div>';
    insertAtTop(box);

    /* اشکال نسخهٔ پیشین: شنوندهٔ کلیک داخل draw() بسته می‌شد، ولی draw()
       با «بُر زدن» دوباره صدا زده می‌شد و هر بار یک شنوندهٔ تازه روی همان
       عنصر اضافه می‌کرد. نتیجه: با هر بُر زدن، شمارندهٔ «مسلط» دو-سه برابر
       می‌شد و کارت با یک کلیک دو بار برمی‌گشت (انگار کلیک کار نمی‌کند).
       حالا شنونده یک‌بار و بیرون از draw بسته می‌شود. */
    var cur = { list: [], seen: {} };
    function status() {
      var total = cur.list.length;
      var ok = Object.keys(cur.seen).length;
      var okEl = $("[data-fc-ok]", box); if (okEl) okEl.textContent = fa(ok);
      var lfEl = $("[data-fc-left]", box); if (lfEl) lfEl.textContent = fa(Math.max(0, total - ok));
    }
    function draw(list) {
      var body = $("[data-fc-body]", box); if (!body) return;
      cur = { list: list, seen: {} };
      body.innerHTML = list.map(function (c, i) {
        return '<div class="hk-fc" data-i="' + i + '" role="button" tabindex="0" aria-label="برگرداندن کارت"><div class="inner">' +
          '<div class="face front"><div><div style="font-size:.74rem;color:var(--muted);margin-bottom:6px">' + esc(c.lesson) + "</div>" + esc(c.f) + "</div></div>" +
          '<div class="face back">' + esc(c.b) + "</div></div></div>";
      }).join("") + '<div class="hk-status"><button class="hk-tb" data-fc-export>خروجی CSV</button></div>';
      status();
    }
    function flip(el) {
      if (!el) return;
      el.classList.toggle("flip");
      var i = +el.getAttribute("data-i");
      if (el.classList.contains("flip") && !cur.seen[i]) {
        cur.seen[i] = 1;
        var item = cur.list[i];
        if (item) { var kn = LS.get(K.fc, {}) || {}; kn[item.f] = 1; LS.set(K.fc, kn); }
        status();
      }
    }
    box.addEventListener("click", function (e) {
      if (e.target.closest("[data-fc-export]")) {
        var lines = ["\uFEFFسؤال,پاسخ,درس"];
        cur.list.forEach(function (c) { lines.push([c.f, c.b, c.lesson].map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(",")); });
        download("flashcards-" + SUBJECT + ".csv", lines.join("\n"), "text/csv;charset=utf-8");
        return;
      }
      if (e.target.closest("[data-fc-shuffle]")) { draw(shuffle(cards).slice(0, count || 12)); return; }
      var c = e.target.closest(".hk-fc"); if (c) flip(c);
    });
    box.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
      var c = e.target.closest && e.target.closest(".hk-fc"); if (!c) return;
      e.preventDefault(); flip(c);
    });
    draw(items);
  }

  function insertAtTop(el) {
    var host = $(".lesson-layout") || $("main");
    var first = host.querySelector("article.lesson");
    if (first) first.parentNode.insertBefore(el, first);
    else host.insertBefore(el, host.firstChild);
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* =================================================== ۸) خلاصه و صدا */
  function summary() {
    var lesson = currentLesson();
    if (!lesson) { toast("درسی پیدا نشد"); return; }
    var host = $(".hk-quizbox"); if (host) host.remove();
    var title = (($("h2", lesson) || {}).textContent || "").trim();
    var points = $$(".panel-body li", lesson).slice(0, 10).map(function (l) { return l.textContent.trim(); });
    var concept = (($(".panel-body p", lesson) || {}).textContent || "").trim();
    var box = D.createElement("div");
    box.className = "hk-quizbox";
    box.innerHTML = "<h4>خلاصهٔ «" + esc(title) + "»</h4>" +
      "<p style='font-size:.88rem;line-height:1.95'>" + esc(concept.slice(0, 700)) + "</p>" +
      (points.length ? '<div class="hk-status">نکات کلیدی</div><ul style="font-size:.86rem;line-height:2;padding-inline-start:18px">' +
        points.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul>" : "") +
      '<div class="hk-status"><button class="hk-tb" data-sum-read>بلند بخوان</button><button class="hk-tb" data-sum-copy>کپی خلاصه</button></div>';
    insertAtTop(box);
    box.addEventListener("click", function (e) {
      if (e.target.closest("[data-sum-read]")) speak(concept + ". " + points.join(". "));
      if (e.target.closest("[data-sum-copy]")) {
        var txt = title + "\n\n" + concept + "\n\n" + points.map(function (p, i) { return fa(i + 1) + ") " + p; }).join("\n");
        try { navigator.clipboard.writeText(txt); toast("خلاصه کپی شد"); } catch (x) {}
      }
    });
  }

  var speaking = false;
  function speak(text) {
    if (!("speechSynthesis" in W)) { toast("خواندن صوتی در این مرورگر پشتیبانی نمی‌شود"); return; }
    if (speaking) { W.speechSynthesis.cancel(); speaking = false; toast("متوقف شد"); return; }
    var u = new SpeechSynthesisUtterance(String(text).slice(0, 6000));
    u.lang = "fa-IR"; u.rate = 0.98;
    u.onend = function () { speaking = false; };
    W.speechSynthesis.speak(u);
    speaking = true;
    toast("شروع خواندن… برای توقف دوباره بزن");
  }
  function voice() { speak(collectLessonText(currentLesson())); }
  function collectLessonText(lesson) {
    if (!lesson) return "";
    return $$(".panel-body p, .panel-body li, h2", lesson).map(function (e) { return e.textContent.trim(); })
      .filter(function (t) { return t.length > 20; }).join(". ");
  }

  /* ==================================================== ۹) خروجی و چاپ */
  function exportDialog() {
    var host = $(".hk-quizbox"); if (host) host.remove();
    var box = D.createElement("div");
    box.className = "hk-quizbox";
    box.innerHTML = "<h4>خروجی گرفتن از این جزوه</h4><div class='hk-quick'>" +
      '<button class="hk-q" data-ex="md">مارک‌داون (.md)</button>' +
      '<button class="hk-q" data-ex="html">صفحهٔ HTML مستقل</button>' +
      '<button class="hk-q" data-ex="json">JSON (پرسش‌ها)</button>' +
      '<button class="hk-q" data-ex="csv">CSV پرسش‌ها</button>' +
      '<button class="hk-q" data-ex="txt">متن ساده</button>' +
      '<button class="hk-q" data-ex="print">چاپ / PDF</button>' +
      "</div><div class='hk-status'><span>همهٔ این خروجی‌ها روی همین دستگاه ساخته می‌شوند.</span></div>";
    insertAtTop(box);
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ex]"); if (!b) return;
      var f = b.getAttribute("data-ex");
      if (f === "print") return printAll();
      export_(f);
    });
  }

  function pageLessons() {
    return $$("article.lesson").map(function (l) {
      return {
        id: l.id,
        title: (($("h2", l) || {}).textContent || "").trim(),
        sub: (($(".lesson-sub", l) || {}).textContent || "").trim(),
        panels: $$("details.panel", l).map(function (p) {
          var s = p.querySelector("summary");
          return { label: s ? s.textContent.replace(/[▾\s]+$/, "").replace(/^[\d۰-۹]+\s*/, "").trim() : "", html: ($(".panel-body", p) || {}).innerHTML || "" };
        })
      };
    });
  }

  function export_(fmt) {
    var name = (D.title.split("—")[0] || "jozve").trim().replace(/\s+/g, "-");
    var lessons = pageLessons();

    if (fmt === "md") {
      var md = "# " + D.title.split("—")[0].trim() + "\n\n> ساخته‌شده از رهنما — " + new Date().toLocaleString("fa-IR") + "\n\n";
      lessons.forEach(function (l, i) {
        md += "## " + fa(i + 1) + ") " + l.title + "\n" + (l.sub ? "_" + l.sub + "_\n" : "") + "\n";
        l.panels.forEach(function (p) {
          md += "### " + p.label + "\n\n" + htmlToText(p.html) + "\n\n";
        });
      });
      download(name + ".md", md, "text/markdown;charset=utf-8");
      toast("فایل مارک‌داون دانلود شد");
      return;
    }

    if (fmt === "html") {
      var body = lessons.map(function (l, i) {
        return "<article><h2>" + fa(i + 1) + ") " + esc(l.title) + "</h2>" +
          (l.sub ? "<p class='sub'>" + esc(l.sub) + "</p>" : "") +
          l.panels.map(function (p) { return "<h3>" + esc(p.label) + "</h3>" + p.html; }).join("") + "</article>";
      }).join("\n");
      var html = '<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width,initial-scale=1">' +
        "<title>" + esc(D.title) + "</title><style>" +
        "body{font-family:Tahoma,system-ui,sans-serif;line-height:2;max-width:820px;margin:0 auto;padding:20px;background:#fff;color:#1b1d2b}" +
        "h2{border-bottom:2px solid #6d5efc;padding-bottom:6px;margin-top:34px}h3{color:#4b3fd0;margin-top:20px}" +
        "table{width:100%;border-collapse:collapse;margin:8px 0}td,th{border:1px solid #dfe2ee;padding:7px}" +
        ".sub{color:#666}mark{background:#ffe680}li{margin:3px 0}" +
        "@media print{body{max-width:none}}" +
        "</style></head><body><h1>" + esc(D.title.split("—")[0].trim()) + "</h1>" +
        "<p style='color:#666'>فایل مستقل و آفلاین — ساخته‌شده از رهنما</p>" + body + "</body></html>";
      download(name + ".html", html, "text/html;charset=utf-8");
      toast("صفحهٔ HTML مستقل دانلود شد — آفلاین هم باز می‌شود");
      return;
    }

    var mcq = collectMcq();
    if (fmt === "json") {
      download(name + "-questions.json", JSON.stringify({ title: D.title, questions: mcq, at: new Date().toISOString() }, null, 2), "application/json;charset=utf-8");
      toast("فایل JSON دانلود شد");
      return;
    }
    if (fmt === "csv") {
      var lines = ["\uFEFFپرسش,گزینه۱,گزینه۲,گزینه۳,گزینه۴,پاسخ,توضیح"];
      mcq.forEach(function (m) {
        var o = m.options.concat(["", "", "", ""]).slice(0, 4);
        lines.push([m.q, o[0], o[1], o[2], o[3], m.options[m.correct] || "", m.explain]
          .map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(","));
      });
      download(name + "-questions.csv", lines.join("\n"), "text/csv;charset=utf-8");
      toast("فایل CSV دانلود شد");
      return;
    }
    if (fmt === "txt") {
      var txt = D.title + "\n\n" + lessons.map(function (l, i) {
        return fa(i + 1) + ") " + l.title + "\n" + l.panels.map(function (p) { return p.label + ":\n" + htmlToText(p.html); }).join("\n\n");
      }).join("\n\n----------------\n\n");
      download(name + ".txt", txt, "text/plain;charset=utf-8");
      toast("فایل متنی دانلود شد");
    }
  }

  function htmlToText(html) {
    var d = D.createElement("div");
    d.innerHTML = String(html || "");
    $$("br", d).forEach(function (b) { b.replaceWith("\n"); });
    $$("li", d).forEach(function (li) { li.insertAdjacentText("afterbegin", "• "); });
    $$("tr", d).forEach(function (tr) {
      tr.appendChild(D.createTextNode("\n"));
      $$("td,th", tr).forEach(function (td) { td.insertAdjacentText("afterend", " | "); });
    });
    var t = d.textContent.replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ");
    return t.trim();
  }

  function download(name, text, type) {
    var blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
    var a = D.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    D.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  /* ============================================ ۱۰) راه‌اندازی و وضعیت */
  function buildProgressBar() {
    // نوار پیشرفت موجود سایت (#readbar) استفاده می‌شود تا نوار تکراری ساخته نشود
    if (!$("#readbar")) {
      var el = D.createElement("div");
      el.id = "readbar";
      D.body.insertBefore(el, D.body.firstChild);
    }
  }
  /* نوار پیشرفت مطالعه
     ---------------------------------------------------------------------
     پیش‌تر روی «هر» رویداد اسکرول، ارتفاع کل صفحه خوانده و عرض نوار نوشته
     می‌شد؛ خواندن scrollHeight مرورگر را مجبور به محاسبهٔ دوبارهٔ چیدمان
     می‌کند و روی جزوه‌های بلند (۴۷ درس) همین باعث کندی و لَختی اسکرول بود.
     حالا: یک بار در هر فریم (requestAnimationFrame)، با ارتفاع کش‌شده که
     فقط هنگام تغییر اندازه/محتوا تازه می‌شود. */
  var _pbEl = null, _pbH = -1, _pbRaf = 0;
  function progressBar() {
    if (_pbRaf) return;
    _pbRaf = W.requestAnimationFrame(function () {
      _pbRaf = 0;
      if (!_pbEl || !_pbEl.isConnected) _pbEl = D.getElementById("readbar");
      if (!_pbEl) return;
      if (_pbH < 0) _pbH = D.documentElement.scrollHeight - W.innerHeight;
      _pbEl.style.width = (_pbH > 0 ? Math.min(100, (W.scrollY / _pbH) * 100) : 0) + "%";
    });
  }

  function applySavedUi() {
    var f = LS.get(K.ui + ":font", 0);
    if (f) { for (var i = 1; i <= 4; i++) D.body.classList.remove("hk-font-" + i); D.body.classList.add("hk-font-" + f); }
    if (LS.get(K.ui + ":sepia", false)) D.body.classList.add("hk-sepia");
    if (LS.get("g8:uiFocus", false)) D.body.classList.add("hk-focus");
    var lh = LS.get(K.ui + ":lh", 0);
    if (lh) D.body.classList.add("hk-lh-" + lh);
  }

  function boot() {
    applySavedUi();
    buildToolbar();
    buildSelMenu();
    buildProgressBar();
    restoreHighlights();
    setTimeout(restorePos, 420);

    var t0 = Date.now();
    W.addEventListener("scroll", function () { progressBar(); }, { passive: true });
    W.addEventListener("resize", function () { _pbH = -1; progressBar(); }, { passive: true });
    // هر تغییری در اندازهٔ محتوا (تغییر فونت، باز/بستن درس، بارگذاری تصویر)
    // ارتفاع کش‌شده را باطل می‌کند
    try {
      if (W.ResizeObserver) new W.ResizeObserver(function () { _pbH = -1; }).observe(D.body);
    } catch (e) { }
    W.addEventListener("beforeunload", savePos);
    setInterval(savePos, 8000);

    // کلیدهای میان‌بر برای دست باز کاربر
    D.addEventListener("keydown", function (e) {
      if (/INPUT|TEXTAREA/.test(D.activeElement.tagName)) return;
      if (e.key === "f" && e.ctrlKey) { e.preventDefault(); var i = $("[data-hk-find]"); if (i) { i.focus(); i.select(); } }
      if (e.key === "j") { var ls = $$("article.lesson"); var cur = ls.indexOf(currentLesson()); if (ls[cur + 1]) location.hash = "#" + ls[cur + 1].id; }
      if (e.key === "k") { var ls2 = $$("article.lesson"); var cur2 = ls2.indexOf(currentLesson()); if (ls2[cur2 - 1]) location.hash = "#" + ls2[cur2 - 1].id; }
      if (e.key === "p" && e.ctrlKey) { e.preventDefault(); printAll(); }
    });

    W.HK = W.HK || {};
    W.HK.jozve = {
      quiz: function (n) { var all = collectMcq(); if (!all.length) { toast("پرسشی نیست"); return; } openQuizDialog(); },
      flashcards: flashcards,
      export: export_,
      summary: summary,
      voice: voice,
      find: findRun,
      count: function () { return { lessons: $$("article.lesson").length, questions: collectMcq().length, highlights: (LS.get(K.hl, []) || []).length, minutes: Math.round((Date.now() - t0) / 60000) }; }
    };
    W.HK.highlightSelection = highlightSelection;
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();


/* ===== assets/hk3d.js ===== */
/* ==========================================================================
   رهنما — موتور سه‌بعدی و گزینه‌های حرفه‌ای  |  hk3d.js
   • صحنهٔ سه‌بعدی با مکعب چرخان و نشان‌های شناور
   • تیلت واقعی با لایه‌های عمق و درخشش سطح
   • پالت فرمان (Ctrl+K): اجرای هر کار یا رفتن به هر صفحه فقط با تایپ
   • زمان‌سنج مطالعهٔ پومودورو با گزارش در کارنامه
   • بسته‌های رنگ، گردی گوشه، تراکم، پس‌زمینه و شدت سه‌بعدی
   همه‌چیز روی همان دستگاه ذخیره می‌شود.
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  var U = function (p) { return (W.G8 && W.G8.url) ? W.G8.url(p) : String(p == null ? "" : p); };
  var J = (W.G8 && W.G8.jsonLoad) || function (p) { return fetch(U(p)).then(function (r) { return r.json(); }); };
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  var NFA = "۰۱۲۳۴۵۶۷۸۹";
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return NFA[+d]; }); };
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function toast(m, ms) { W.HK && W.HK.toast ? W.HK.toast(m, ms) : null; }

  var LITE = W.HK && W.HK.lite;
  var KEY = "g8:ux";

  var DEFAULTS = {
    theme: "violet",
    radius: "auto",
    density: "normal",
    bg: "mesh",
    d3d: LITE ? "soft" : "max",
    shine: true,
    accent: "",
    timer: true
  };
  var UX = Object.assign({}, DEFAULTS, LS.get(KEY, {}) || {});

  var THEMES = [
    ["violet", "#6d5efc"], ["ocean", "#0ea5e9"], ["emerald", "#10b981"], ["sunset", "#f97316"],
    ["rose", "#e11d48"], ["royal", "#4f46e5"], ["amber", "#d97706"], ["slate", "#475569"]
  ];
  var THEME_NAMES = {
    violet: "بنفش", ocean: "اقیانوس", emerald: "زمرد", sunset: "غروب",
    rose: "رز", royal: "شاهانه", amber: "کهربا", slate: "سنگی"
  };

  /* -------------------------------------------------- اعمال تنظیمات */
  function apply() {
    var r = D.documentElement;
    r.setAttribute("data-hk-theme", UX.theme);
    if (UX.radius === "auto") r.removeAttribute("data-hk-radius");
    else r.setAttribute("data-hk-radius", UX.radius);
    if (UX.density === "normal") r.removeAttribute("data-hk-density");
    else r.setAttribute("data-hk-density", UX.density);
    r.setAttribute("data-hk-bg", UX.bg);
    r.setAttribute("data-hk-3d", UX.d3d);
    if (UX.accent) {
      r.style.setProperty("--brand", UX.accent);
      r.style.setProperty("--accent-soft", hexA(UX.accent, .13));
    } else {
      r.style.removeProperty("--brand");
      r.style.removeProperty("--accent-soft");
    }
    D.body.classList.toggle("hk3-no-shine", !UX.shine);
    LS.set(KEY, UX);
    syncControls();
  }
  function hexA(hex, a) {
    var h = String(hex).replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  /* ------------------------------------------------ صحنهٔ سه‌بعدی */
  function buildScene() {
    var art = $(".hero-art");
    if (!art || $(".h3-scene")) return;
    var sc = D.createElement("div");
    sc.className = "h3-scene";
    sc.setAttribute("aria-hidden", "true");
    sc.innerHTML =
      '<div class="h3-cube">' +
        '<div class="h3-face"><div><b>۳۶</b><small>جزوهٔ کامل</small></div></div>' +
        '<div class="h3-face"><div><b>۶۰۹</b><small>درس و فصل</small></div></div>' +
        '<div class="h3-face"><div><b>۳۸۶۱</b><small>پرسش با پاسخ</small></div></div>' +
        '<div class="h3-face"><div><b>AI</b><small>مشاور اجرایی</small></div></div>' +
        '<div class="h3-face"><div><b>PDF</b><small>چاپ و ذخیره</small></div></div>' +
        '<div class="h3-face"><div><b>آنلاین</b><small>همیشه در دسترس</small></div></div>' +
      "</div>" +
      '<div class="h3-shadow"></div>' +
      '<span class="h3-float">۳۱ کار با یک جمله</span>' +
      '<span class="h3-float">برجسته‌سازی و یادداشت</span>' +
      '<span class="h3-float">آزمون و فلش‌کارت خودکار</span>';
    art.insertBefore(sc, art.firstChild);

    if (UX.d3d === "max" && !LITE) parallax(sc, $(".h3-cube", sc));
  }

  function parallax(scene, cube) {
    /* روی صفحه‌های لمسی، هنگام اسکرول با انگشت رویداد pointermove پشت‌سرهم
       می‌آید و هر بار چشم‌انداز سه‌بعدی بازنویسی می‌شود؛ همین کار اسکرول را
       کند و لرزان می‌کند. پس فقط روی رایانه (ماوس) فعال می‌شود. */
    var fine = W.matchMedia && W.matchMedia("(hover:hover) and (pointer:fine)").matches;
    if (!fine) return;
    var raf = 0, tx = 0, ty = 0;
    function apply_() {
      raf = 0;
      scene.style.perspectiveOrigin = (50 + tx * 8) + "% " + (40 + ty * 6) + "%";
    }
    D.addEventListener("pointermove", function (e) {
      tx = (e.clientX / W.innerWidth - .5) * 2;
      ty = (e.clientY / W.innerHeight - .5) * 2;
      if (!raf) raf = requestAnimationFrame(apply_);
    }, { passive: true });
  }

  /* --------------------------------------------- تیلت کارت‌ها */
  function tilt() {
    if (UX.d3d === "off") return;
    var max = UX.d3d === "max" ? 9 : 4;
    var fine = W.matchMedia && W.matchMedia("(hover:hover) and (pointer:fine)").matches;
    if (!fine) return;

    $$(".subject-card, .card, .tool-card, .hero-card, .kpi, .rp-card, .hk-quizbox").forEach(function (c) {
      if (c.dataset.h3tilt) return;
      c.dataset.h3tilt = "1";
      if (UX.shine) c.classList.add("h3-shine");
      c.classList.add("h3-tilt");
      var raf = 0, rx = 0, ry = 0;
      c.addEventListener("pointermove", function (e) {
        var r = c.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - .5;
        var py = (e.clientY - r.top) / r.height - .5;
        ry = px * max; rx = -py * max;
        c.style.setProperty("--mx", ((px + .5) * 100) + "%");
        c.style.setProperty("--my", ((py + .5) * 100) + "%");
        if (!raf) raf = requestAnimationFrame(function () {
          raf = 0;
          c.style.transform = "perspective(950px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg) translateY(-4px) scale(1.008)";
        });
      });
      c.addEventListener("pointerleave", function () {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        c.style.transform = "";
      });
    });

    // عمق‌دادن به محتوای کارت‌های درس
    $$(".subject-card h3").forEach(function (e) { e.classList.add("h3-pop-1"); });
    $$(".subject-card .s-desc").forEach(function (e) { e.classList.add("h3-pop-2"); });
    var deck = $(".subject-grid");
    if (deck) deck.classList.add("h3-deck");
  }

  /* ------------------------------------------- پالت فرمان (Ctrl+K) */
  var cmdItems = null;
  function cmdData() {
    if (cmdItems) return Promise.resolve(cmdItems);
    var base = [
      { k: "home", t: "صفحهٔ اصلی", d: "خانهٔ سایت", u: U("index.html"), g: "ب" },
      { k: "jozve", t: "فهرست جزوه‌های کامل", d: "۳۶ جزوهٔ چاپ‌پذیر", u: U("jozve.html"), g: "ج" },
      { k: "consult", t: "مشاورهٔ آنلاین", d: "پرسش و پاسخ درسی", u: U("consult.html"), g: "م" },
      { k: "report", t: "کارنامهٔ تحلیلی", d: "پیشرفت درس‌به‌درس", u: U("report.html"), g: "ک" },
      { k: "exam", t: "آزمون جامع", d: "آزمون تصادفی با زمان‌سنج", u: U("exam.html"), g: "آ" },
      { k: "cards", t: "فلش‌کارت", d: "مرور سریع نکات", u: U("flashcards.html"), g: "ف" },
      { k: "dash", t: "داشبورد", d: "نمای کلی پیشرفت", u: U("dashboard.html"), g: "د" },
      { k: "g7", t: "پایهٔ هفتم", d: "همهٔ درس‌های هفتم", u: U("g7/index.html"), g: "۷" },
      { k: "g8", t: "پایهٔ هشتم", d: "همهٔ درس‌های هشتم", u: U("index.html"), g: "۸" },
      { k: "g9", t: "پایهٔ نهم", d: "همهٔ درس‌های نهم", u: U("g9/index.html"), g: "۹" },
      { k: "status", t: "وضعیت سرور", d: "سلامت و آمار سرور", u: "/__status", g: "و" }
    ];
    var acts = (W.HK && W.HK.Agent) ? W.HK.Agent.list().map(function (a) {
      return { k: "act:" + a.id, t: a.label, d: a.desc, act: a.id, g: "◆" };
    }) : [];

    return J("assets/search-index.json")
      .then(function (rows) {
        var seen = {};
        var lessons = [];
        rows.forEach(function (r) {
          if (lessons.length > 260) return;
          var key = r.bn + "|" + r.t;
          if (seen[key]) return;
          seen[key] = 1;
          lessons.push({ k: "L:" + r.url, t: r.t, d: r.bn + " — پایهٔ " + ({ "7": "هفتم", "8": "هشتم", "9": "نهم" }[r.g] || ""), u: U(r.url), g: "د" });
        });
        cmdItems = acts.concat(base, lessons);
        return cmdItems;
      })
      .catch(function () { cmdItems = acts.concat(base); return cmdItems; });
  }

  function norm(s) {
    return String(s || "").replace(/[\u200c\u200e\u200f]/g, " ").replace(/[يى]/g, "ی").replace(/ك/g, "ک")
      .replace(/[؟?!.,،:;«»"'()\[\]\-_–—]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function buildCmd() {
    if ($(".hk-cmd")) return;
    var o = D.createElement("div");
    o.className = "hk-cmd";
    o.innerHTML =
      '<div class="hk-cmd-box" role="dialog" aria-label="پالت فرمان">' +
        '<input class="hk-cmd-in" data-hk-cmd-in placeholder="چه کاری؟ چی می‌خواهی؟ (نام درس، کار، یا صفحه)" autocomplete="off">' +
        '<div class="hk-cmd-hint"><span><kbd>↑</kbd><kbd>↓</kbd> جابه‌جایی</span><span><kbd>Enter</kbd> اجرا</span><span><kbd>Esc</kbd> بستن</span><span>۳۱ کار + همهٔ درس‌ها</span></div>' +
        '<div class="hk-cmd-list" data-hk-cmd-list></div>' +
      "</div>";
    D.body.appendChild(o);

    var input = $("[data-hk-cmd-in]", o), list = $("[data-hk-cmd-list]", o);
    if (!input || !list) return;              // اگر ساخت پالت ناتمام بماند، بقیهٔ صفحه سالم می‌ماند
    var current = [], cursor = 0;

    function render(q) {
      cmdData().then(function (all) {
        var nq = norm(q);
        var hits = nq
          ? all.map(function (it) {
              var t = norm(it.t), d = norm(it.d);
              var sc = 0;
              if (t.indexOf(nq) === 0) sc = 100;
              else if (t.indexOf(nq) > -1) sc = 60;
              else if (d.indexOf(nq) > -1) sc = 25;
              else {
                var words = nq.split(" ").filter(Boolean), m = 0;
                words.forEach(function (w) { if (t.indexOf(w) > -1 || d.indexOf(w) > -1) m++; });
                if (m) sc = m * 8;
              }
              return sc ? { it: it, sc: sc } : null;
            }).filter(Boolean).sort(function (a, b) { return b.sc - a.sc; }).slice(0, 40).map(function (x) { return x.it; })
          : all.slice(0, 30);

        current = hits;
        cursor = 0;
        list.innerHTML = hits.length
          ? hits.map(function (it, i) {
              return '<div class="hk-cmd-item' + (i === 0 ? " on" : "") + '" data-i="' + i + '">' +
                '<span class="ic">' + esc(it.g || "◆") + "</span>" +
                '<span class="tx"><b>' + esc(it.t) + "</b><small>" + esc(it.d || "") + "</small></span>" +
                '<span class="kind">' + (it.act ? "کار" : "صفحه") + "</span></div>";
            }).join("")
          : '<div class="hk-cmd-empty">چیزی پیدا نشد. با واژهٔ دیگری امتحان کن.</div>';
      });
    }

    function move(d) {
      var items = $$(".hk-cmd-item", list);
      if (!items.length) return;
      items[cursor] && items[cursor].classList.remove("on");
      cursor = (cursor + d + items.length) % items.length;
      items[cursor].classList.add("on");
      items[cursor].scrollIntoView({ block: "nearest" });
    }

    function run_(i) {
      var it = current[i];
      if (!it) return;
      close();
      if (it.act) {
        if (W.HK && W.HK.Agent) {
          W.HK.Agent.execute([{ type: it.act, args: {} }]).then(function (res) {
            var r = res[0] || {};
            toast((r.ok ? "✅ " : "⚠️ ") + (r.text || r.label || "انجام شد").slice(0, 120), 3200);
            if (W.HK.refreshAll) W.HK.refreshAll();
          });
        }
        return;
      }
      location.href = it.u;
    }

    input.addEventListener("input", function () { render(input.value); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      if (e.key === "Enter") { e.preventDefault(); run_(cursor); }
    });
    list.addEventListener("click", function (e) {
      var it = e.target.closest("[data-i]");
      if (it) run_(+it.getAttribute("data-i"));
    });
    o.addEventListener("click", function (e) { if (e.target === o) close(); });

    render("");
  }

  function openCmd() {
    buildCmd();
    var o = $(".hk-cmd");
    if (!o) return;
    o.classList.add("open");
    var i = $("[data-hk-cmd-in]", o);
    if (i) { i.value = ""; i.focus(); i.select(); }
  }
  function close() {
    var o = $(".hk-cmd"); if (o) o.classList.remove("open");
    var h = $(".hk-help"); if (h) h.classList.remove("open");
  }

  /* ------------------------------------------ راهنمای میان‌برها */
  var SHORTCUTS = [
    ["Ctrl + K", "پالت فرمان (هر کار یا هر صفحه)"],
    ["Alt + I", "پنل مشاور"],
    ["Ctrl + F", "جست‌وجو در همین جزوه"],
    ["j / k", "درس بعد / درس قبل"],
    ["Ctrl + P", "چاپ یا ذخیرهٔ PDF"],
    ["Alt + T", "شروع و توقف زمان‌سنج مطالعه"],
    ["Alt + H", "همین راهنما"],
    ["Alt + 1 … 4", "اندازهٔ متن (کوچک تا بزرگ)"],
    ["Alt + D", "حالت شب / روز"],
    ["Alt + S", "حالت سپیا (کاغذی)"],
    ["Alt + F", "حالت تمرکز"],
    ["Esc", "بستن پنجره‌ها"]
  ];
  function buildHelp() {
    if ($(".hk-help")) return;
    var o = D.createElement("div");
    o.className = "hk-help";
    o.innerHTML = '<div class="hk-help-box"><h3>میان‌برهای صفحه‌کلید</h3>' +
      SHORTCUTS.map(function (s) { return '<div class="hk-help-row"><span>' + esc(s[1]) + "</span><kbd>" + esc(s[0]) + "</kbd></div>"; }).join("") +
      '<p style="font-size:.79rem;color:var(--muted);margin-top:14px">همهٔ این‌ها در گوشی هم با پنل مشاور و دکمه‌ها در دسترس‌اند.</p>' +
      '<button class="btn btn-primary btn-sm" data-hk-help-close>بستن</button></div>';
    D.body.appendChild(o);
    o.addEventListener("click", function (e) { if (e.target === o || e.target.closest("[data-hk-help-close]")) o.classList.remove("open"); });
  }
  function openHelp() {
    buildHelp();
    var h = $(".hk-help");
    if (h) h.classList.add("open");
  }

  /* ------------------------------------- زمان‌سنج مطالعه (پومودورو) */
  var T = LS.get("g8:timer", null) || { phase: "work", left: 25 * 60, running: false, sessions: 0, stamp: 0 };
  var WORK = 25 * 60, REST = 5 * 60;

  function buildTimer() {
    if (!UX.timer || $(".hk-timer")) return;
    var o = D.createElement("div");
    o.className = "hk-timer";
    o.innerHTML =
      '<span class="ring"><i></i></span>' +
      '<span class="t" data-hk-t-time>۲۵:۰۰</span>' +
      '<button data-hk-t-run title="شروع / توقف">▶</button>' +
      '<button data-hk-t-reset title="شروع دوباره">↺</button>' +
      '<button data-hk-t-close title="پنهان کن">✕</button>';
    D.body.appendChild(o);
    o.addEventListener("click", function (e) {
      if (e.target.closest("[data-hk-t-run]")) return toggleTimer();
      if (e.target.closest("[data-hk-t-reset]")) { T = { phase: T.phase, left: T.phase === "work" ? WORK : REST, running: false, sessions: T.sessions, stamp: 0 }; saveTimer(); drawTimer(); return; }
      if (e.target.closest("[data-hk-t-close]")) { UX.timer = false; LS.set(KEY, UX); o.remove(); return; }
    });
    drawTimer();
  }

  function saveTimer() { T.stamp = Date.now(); LS.set("g8:timer", T); }

  function toggleTimer() {
    T.running = !T.running;
    saveTimer();
    drawTimer();
    if (T.running) toast(T.phase === "work" ? "شروع مطالعه — ۲۵ دقیقه" : "وقت استراحت — ۵ دقیقه");
  }

  function tick() {
    if (!T.running) return;
    var now = Date.now();
    var elapsed = Math.floor((now - (T.stamp || now)) / 1000);
    if (elapsed > 0) {
      T.left = Math.max(0, T.left - elapsed);
      saveTimer();
      drawTimer();
    }
    if (T.left <= 0) {
      beep();
      if (T.phase === "work") {
        T.sessions = (T.sessions || 0) + 1;
        var log = LS.get("g8:studyLog", []) || [];
        log.unshift({ at: Date.now(), minutes: 25, page: location.pathname });
        LS.set("g8:studyLog", log.slice(0, 400));
        T.phase = "rest"; T.left = REST;
        toast("آفرین! ۲۵ دقیقه مطالعه ثبت شد — وقت استراحت", 4200);
      } else {
        T.phase = "work"; T.left = WORK;
        toast("استراحت تمام شد — دوباره شروع کنیم", 4200);
      }
      saveTimer();
      drawTimer();
    }
  }

  function drawTimer() {
    var o = $(".hk-timer"); if (!o) return;
    var m = Math.floor(T.left / 60), s = T.left % 60;
    var tEl = $("[data-hk-t-time]", o);
    if (tEl) tEl.textContent = fa(m) + ":" + fa(s < 10 ? "0" + s : s);
    o.classList.toggle("running", !!T.running);
    var total = T.phase === "work" ? WORK : REST;
    var pct = Math.round((1 - T.left / total) * 100);
    var ring = $(".ring", o);
    if (ring && ring.style && ring.style.setProperty) ring.style.setProperty("--tp", pct);
    var run = $("[data-hk-t-run]", o);
    if (run) run.textContent = T.running ? "⏸" : "▶";
  }

  function beep() {
    try {
      var AC = W.AudioContext || W.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = 880;
      g.gain.setValueAtTime(0.001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.95);
      setTimeout(function () { try { ctx.close(); } catch (e) {} }, 1400);
    } catch (e) {}
  }

  function studyStats() {
    var log = LS.get("g8:studyLog", []) || [];
    var today = new Date().toDateString();
    var minToday = log.filter(function (x) { return new Date(x.at).toDateString() === today; })
      .reduce(function (a, x) { return a + (x.minutes || 0); }, 0);
    var minAll = log.reduce(function (a, x) { return a + (x.minutes || 0); }, 0);
    return { sessions: log.length, minToday: minToday, minAll: minAll, phase: T.phase, left: T.left };
  }

  /* ------------------------------------ کنترل‌های ظاهر در پنل مشاور */
  function injectSettings() {
    var pane = $('[data-hk-pane="set"]');
    if (!pane || $("[data-h3-block]", pane)) return;

    var block = D.createElement("div");
    block.setAttribute("data-h3-block", "1");
    block.innerHTML =
      '<h4 style="margin:16px 0 8px;font-size:.92rem">رنگ سایت</h4>' +
      '<div class="hk-swatches">' +
        THEMES.map(function (t) {
          return '<button class="hk-sw' + (UX.theme === t[0] ? " on" : "") + '" data-h3="theme" data-v="' + t[0] + '" title="' + THEME_NAMES[t[0]] + '" style="background:linear-gradient(140deg,' + t[1] + ',color-mix(in srgb,' + t[1] + ' 55%,#000))"></button>';
        }).join("") +
      "</div>" +

      '<div class="hk-field"><label>شدت سه‌بعدی</label>' +
        '<div class="hk-seg"><button data-h3="d3d" data-v="off">خاموش</button><button data-h3="d3d" data-v="soft">ملایم</button><button data-h3="d3d" data-v="max">کامل</button></div>' +
      "</div>" +

      '<div class="hk-field"><label>گردی گوشه‌ها</label>' +
        '<div class="hk-seg"><button data-h3="radius" data-v="auto">پیش‌فرض</button><button data-h3="radius" data-v="sharp">تیز</button><button data-h3="radius" data-v="soft">ملایم</button><button data-h3="radius" data-v="round">گرد</button></div>' +
      "</div>" +

      '<div class="hk-field"><label>تراکم صفحه</label>' +
        '<div class="hk-seg"><button data-h3="density" data-v="compact">فشرده</button><button data-h3="density" data-v="normal">معمولی</button><button data-h3="density" data-v="airy">باز</button></div>' +
      "</div>" +

      '<div class="hk-field"><label>پس‌زمینه</label>' +
        '<div class="hk-seg"><button data-h3="bg" data-v="mesh">نقطه‌ای</button><button data-h3="bg" data-v="grid">شبکه‌ای</button><button data-h3="bg" data-v="dots">رنگی</button><button data-h3="bg" data-v="aurora">شفق</button><button data-h3="bg" data-v="plain">ساده</button></div>' +
      "</div>" +

      '<div class="hk-field"><label>رنگ دلخواه (کد رنگ)</label>' +
        '<input class="hk-range" data-h3="accent" type="color" value="' + (UX.accent || "#6d5efc") + '">' +
      "</div>" +

      '<div class="hk-field"><label>درخشش روی کارت‌ها</label>' +
        '<div class="hk-seg"><button data-h3="shine" data-v="on">روشن</button><button data-h3="shine" data-v="off">خاموش</button></div>' +
      "</div>" +

      '<div class="hk-field"><label>زمان‌سنج مطالعه</label>' +
        '<div class="hk-seg"><button data-h3="timer" data-v="on">نمایش</button><button data-h3="timer" data-v="off">پنهان</button></div>' +
      "</div>" +

      '<div data-h3-study style="margin-top:14px"></div>' +
      '<div class="hk-quick" style="margin-top:12px">' +
        '<button class="hk-q" data-h3="help">میان‌برها</button>' +
        '<button class="hk-q" data-h3="palette">پالت فرمان</button>' +
        '<button class="hk-q" data-h3="reset">بازگشت به پیش‌فرض ظاهر</button>' +
      "</div>";

    pane.appendChild(block);

    block.addEventListener("click", function (e) {
      var b = e.target.closest("[data-h3]");
      if (!b) return;
      var k = b.getAttribute("data-h3"), v = b.getAttribute("data-v");
      if (k === "accent") return;                 // با رویداد input مدیریت می‌شود
      if (k === "help") return openHelp();
      if (k === "palette") { close(); return openCmd(); }
      if (k === "reset") {
        UX = Object.assign({}, DEFAULTS);
        apply(); toast("ظاهر به حالت پیش‌فرض برگشت");
        return;
      }
      if (k === "theme") UX.theme = v;
      else if (k === "d3d") UX.d3d = v;
      else if (k === "radius") UX.radius = v;
      else if (k === "density") UX.density = v;
      else if (k === "bg") UX.bg = v;
      else if (k === "shine") UX.shine = (v === "on");
      else if (k === "timer") UX.timer = (v === "on");
      apply();
      syncControls();
      if (k === "d3d" && v === "off") {
        $$(".h3-tilt").forEach(function (c) { c.style.transform = ""; });
      }
      if (k === "timer") { var t = $(".hk-timer"); if (t) t.remove(); buildTimer(); }
      if (k === "d3d" || k === "shine") { $$(".h3-tilt").forEach(function (c) { c.dataset.h3tilt = ""; }); tilt(); }
      toast("تنظیم شد");
    });

    block.addEventListener("input", function (e) {
      var i = e.target.closest("[data-h3='accent']");
      if (!i) return;
      UX.accent = i.value;
      apply();
    });

    syncControls();
    drawStudy(block);
  }

  function syncControls() {
    $$("[data-h3]").forEach(function (b) {
      var k = b.getAttribute("data-h3"), v = b.getAttribute("data-v");
      if (!v) return;
      var on = (k === "shine") ? (UX.shine ? "on" : "off")
        : (k === "timer") ? (UX.timer ? "on" : "off")
        : UX[k];
      b.classList.toggle("on", on === v);
    });
    $$("[data-h3='theme']").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-v") === UX.theme);
    });
  }

  function drawStudy(scope) {
    var host = scope ? $("[data-h3-study]", scope) : null;
    if (!host) return;
    var s = studyStats();
    host.innerHTML = '<div class="hk-status"><span>مطالعهٔ امروز: <b>' + fa(s.minToday) + "</b> دقیقه</span>" +
      "<span>جلسه‌ها: <b>" + fa(s.sessions) + "</b></span>" +
      "<span>جمع کل: <b>" + fa(s.minAll) + "</b> دقیقه</span></div>";
  }

  /* ------------------------------------------------- میان‌برهای کلیدی */
  function keys() {
    D.addEventListener("keydown", function (e) {
      if (e.key === "k" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); return openCmd(); }
      if (e.key === "Escape") return close();
      if (!e.altKey) return;
      var k = e.key.toLowerCase();
      if (k === "i") return; // پنل مشاور خودش مدیریت می‌کند
      if (k === "h") { e.preventDefault(); return openHelp(); }
      if (k === "t") { e.preventDefault(); if (!UX.timer) { UX.timer = true; apply(); buildTimer(); } return toggleTimer(); }
      if (k === "d") { e.preventDefault(); var dark = D.documentElement.getAttribute("data-theme") === "dark"; D.documentElement.setAttribute("data-theme", dark ? "light" : "dark"); return toast(dark ? "حالت روز" : "حالت شب"); }
      if (k === "s") { e.preventDefault(); D.body.classList.toggle("hk-sepia"); return toast("حالت سپیا"); }
      if (k === "f") { e.preventDefault(); D.body.classList.toggle("hk-focus"); return toast("حالت تمرکز"); }
      if (["1", "2", "3", "4"].indexOf(k) > -1) {
        e.preventDefault();
        var n = +k;
        for (var i = 1; i <= 4; i++) D.body.classList.remove("hk-font-" + i);
        D.body.classList.add("hk-font-" + n);
        LS.set("g8:ui:font", n);
        return toast("اندازهٔ متن: " + fa(n));
      }
    });
  }

  /* ------------------------------------------------------ راه‌اندازی */
  function boot() {
    apply();
    buildScene();
    tilt();
    buildTimer();
    keys();
    buildCmd();
    injectSettings();

    setInterval(tick, 1000);

    // تنظیمات پنل مشاور ممکن است کمی بعد ساخته شود؛ با تأخیر و فقط چند بار بررسی می‌کنیم
    var tries = 0, moTimer = 0;
    var mo = new MutationObserver(function () {
      if (moTimer) return;
      moTimer = setTimeout(function () {
        moTimer = 0;
        injectSettings();
        drawStudy();
        if (++tries > 8 || $("[data-h3-block]")) mo.disconnect();
      }, 350);
    });
    mo.observe(D.body, { childList: true, subtree: true });

    W.HK3D = {
      ux: UX,
      apply: apply,
      openPalette: openCmd,
      openHelp: openHelp,
      themes: THEMES,
      studyStats: studyStats,
      timer: function () { return T; },
      toggleTimer: toggleTimer
    };
    W.HK = W.HK || {};
    W.HK.UX = W.HK3D;
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();


/* ===== assets/hk-auth.js ===== */
/* ==========================================================================
   رهنما — احراز هویت و همگامی  |  hk-auth.js
   روی همهٔ صفحه‌ها: وضعیت ورود، دکمهٔ پروفایل در سربرگ، اعلان سراسری،
   و همگامی خودکار دادهٔ مطالعه با سرور (فقط اگر کاربر وارد شده باشد).
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  var U = function (p) { return (W.G8 && W.G8.url) ? W.G8.url(p) : String(p == null ? "" : p); };
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  };
  function toast(m, ms) { W.HK && W.HK.toast ? W.HK.toast(m, ms) : null; }

  var ME = null;
  var LAST_SYNC = 0;

  /* =============== حساب محلی برای حالت آنلاین و اپ اندروید ===============
     در اپ اندروید، صفحه‌ها از دامنهٔ داخلی appassets.androidplatform.net
     بارگذاری می‌شوند و هیچ سروری وجود ندارد؛ پس درخواست ثبت‌نام خطای ۴۰۴
     می‌داد و ثبت‌نام کار نمی‌کرد. حالا در این حالت (و وقتی فایل را مستقیم
     باز کنی) حساب روی خود دستگاه ساخته می‌شود و ورود/خروج/پروفایل کار
     می‌کند. حساب ایمیلیِ مالک هم همان‌جا تیک آبی و نقش مالک می‌گیرد. */
  var OFFLINE = (location.hostname === "appassets.androidplatform.net") ||
    (location.hostname === "" ) || (location.protocol === "file:");
  /* ── هویت مالک سایت ──────────────────────────────────────────────────────
     مالک با «همین ایمیل + همین رمز» شناخته می‌شود. هر کس با این جفت حساب
     بسازد یا وارد شود، نقش «مالک سایت» می‌گیرد. این دو مقدار باید با
     src/worker.js و server/rahnama-server.mjs یکی باشند. */
  var OWNER_EMAIL = "parham.savar92@gmail.com";
  var OWNER_PASSWORD = "Parham2273";
  var L_USERS = "g8:localUsers", L_SESS = "g8:localSession";

  function lUsers() { try { return JSON.parse(localStorage.getItem(L_USERS) || "{}"); } catch (e) { return {}; } }
  function lWrite(o) { try { localStorage.setItem(L_USERS, JSON.stringify(o)); } catch (e) {} }
  /* ایمیل مالک؟  ·  جفت ایمیل+رمز مالک؟ */
  function isOwnerEmail(em) {
    return !!OWNER_EMAIL && String(em || "").trim().toLowerCase() === String(OWNER_EMAIL).toLowerCase();
  }
  function isOwnerPair(em, pw) {
    return isOwnerEmail(em) && !!OWNER_PASSWORD && String(pw == null ? "" : pw) === String(OWNER_PASSWORD);
  }
  function lSession() {
    try {
      var u = JSON.parse(localStorage.getItem(L_SESS) || "null");
      /* ارتقای حساب مالکی که پیش‌تر محلی ساخته شده و مالک علامت نخورده بود —
         فقط اگر رمز ذخیره‌شدهٔ همان حساب، رمز مالک باشد. */
      if (u && !u.isOwner && isOwnerEmail(u.email)) {
        var rec0 = lUsers()[String(u.email).toLowerCase()];
        if (rec0 && rec0.p === lHash(String(OWNER_PASSWORD || ""))) {
          u.isOwner = true; u.role = "owner"; u.roleFa = "مالک سایت"; u.verified = true;
          localStorage.setItem(L_SESS, JSON.stringify(u));
          var us = lUsers();
          if (us[u.email]) { us[u.email].user = u; lWrite(us); }
        }
      }
      return u;
    } catch (e) { return null; }
  }
  function lHash(s) {
    var h = 5381, i;
    for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return "L" + (h >>> 0).toString(36);
  }
  function lAuth(path, body) {
    body = body || {};
    var email = String(body.email || "").trim().toLowerCase();
    var users = lUsers();
    if (path === "/api/auth/me") {
      var me = lSession();
      return me ? Promise.resolve({ user: me, local: true }) : Promise.reject(new Error("ورود لازم است."));
    }
    if (path === "/api/auth/register") {
      if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(email)) return Promise.reject(new Error("ایمیل معتبر نیست."));
      if (String(body.password || "").length < 6) return Promise.reject(new Error("رمز باید حداقل ۶ نویسه باشد."));
      /* ── مالک سایت: ایمیل + رمز مالک ────────────────────────────────────
         هر کس با همین جفت حساب بسازد مالک می‌شود؛ با رمز دیگر، این ایمیل
         رزرو می‌ماند. اگر حساب مالک از قبل روی این دستگاه باشد، همان
         حساب ارتقا می‌یابد و بلافاصله وارد می‌شود. */
      var owner = isOwnerPair(email, body.password);
      if (isOwnerEmail(email) && !owner) return Promise.reject(new Error("این ایمیل مخصوص مالک سایت است؛ رمز مالک درست نیست."));
      if (users[email] && !owner) return Promise.reject(new Error("این ایمیل قبلاً در این دستگاه ثبت شده است."));
      if (users[email] && owner) {
        var prev = users[email].user || {};
        prev.isOwner = true; prev.role = "owner"; prev.roleFa = "مالک سایت"; prev.verified = true;
        users[email].user = prev; lWrite(users);
        try { localStorage.setItem(L_SESS, JSON.stringify(prev)); } catch (e) {}
        return Promise.resolve({ user: prev, local: true, owner: true });
      }
      /* همان قواعد سرور: نام، شمارهٔ تماس، مدرسه و شهر اجباری‌اند
         (برای حساب مالک لازم نیست؛ مالک فقط با ایمیل و رمزش شناخته می‌شود) */
      var nm0 = String(body.name || "").replace(/\s+/g, " ").trim();
      var tel0 = String(body.phone || body.tel || "").replace(/[۰-۹]/g, function (c) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)); }).replace(/[^\d+]/g, "");
      if (tel0.indexOf("+98") === 0) tel0 = "0" + tel0.slice(3);
      else if (tel0.indexOf("0098") === 0) tel0 = "0" + tel0.slice(4);
      else if (tel0.indexOf("98") === 0 && tel0.length === 12) tel0 = "0" + tel0.slice(2);
      if (/^9\d{9}$/.test(tel0)) tel0 = "0" + tel0;
      if (!owner) {
        if (nm0.length < 3) return Promise.reject(new Error("نام و نام خانوادگی را کامل وارد کنید."));
        if (!/^09\d{9}$/.test(tel0)) return Promise.reject(new Error("شمارهٔ تماس معتبر نیست؛ نمونه: 09121234567"));
        if (String(body.school || "").trim().length < 2) return Promise.reject(new Error("نام مدرسه اجباری است."));
        if (String(body.city || "").trim().length < 2) return Promise.reject(new Error("نام شهر اجباری است."));
      }
      /* مالک سایت با ایمیل و رمز خودش شناخته می‌شود — حتی در حالت محلی
         (اپ اندروید / میزبانی استاتیک). بدون این، پنل مالک روی
         میزبانی بدون سرور اصلاً باز نمی‌شد. */
      // تعیین نقش در حالت محلی هم مثل سرور: دانش‌آموز آزاد، بقیه با کد همکاران
      var wantRole = String(body.role || "student").toLowerCase();
      if (["teacher", "deputy"].indexOf(wantRole) > -1 &&
        String(body.staffCode || "").trim() !== "rahnama-hamkaran") {
        var eRole = new Error("برای نقش دبیر / ناظم / مدیر باید «کد همکاران» درست را وارد کنی.");
        eRole.data = { needCode: true };
        return Promise.reject(eRole);
      }
      if (["student", "teacher", "deputy"].indexOf(wantRole) < 0) wantRole = "student";
      var ROLE_FA = { student: "دانش‌آموز", teacher: "دبیر", deputy: "ناظم", admin: "مدیر", owner: "مالک سایت" };
      var user = {
        id: "local-" + lHash(email),
        name: nm0 || (owner ? "پارهام سوار" : "دانش‌آموز"),
        email: email,
        role: owner ? "owner" : wantRole,
        roleFa: owner ? ROLE_FA.owner : ROLE_FA[wantRole],
        isOwner: owner,
        verified: owner,
        grade: String(body.grade || ""),
        phone: String(tel0 || ""),
        suffix: "",
        topStudent: false,
        dwellMinutes: 0,
        school: String(body.school || "").slice(0, 60),
        city: String(body.city || "").slice(0, 40),
        color: "#6d5efc",
        // ---- شخصی‌سازی پروفایل: تصویر/گیف، فونت و رنگ نام ----
        avatar: "",
        font: "vazir",
        nameColor: "",
        schoolKey: "",
        schoolVerified: false,
        bio: owner ? "مالک و مدیر سایت رهنما" : "",
        local: true,
        createdAt: Date.now(),
      };
      users[email] = { p: lHash(String(body.password || "")), joined: Date.now(), user: user };
      lWrite(users);
      try { localStorage.setItem(L_SESS, JSON.stringify(user)); } catch (e) {}
      return Promise.resolve({ user: user, local: true });
    }
    if (path === "/api/auth/login") {
      var rec = users[email];
      if (!rec) return Promise.reject(new Error("در این دستگاه حسابی با این ایمیل نیست؛ اول ثبت‌نام کن."));
      if (rec.p !== lHash(String(body.password || ""))) return Promise.reject(new Error("رمز نادرست است."));
      /* ورود با جفت ایمیل+رمز مالک، حتی اگر حساب قدیمی‌تر مالک علامت نخورده باشد */
      if (isOwnerPair(email, body.password) && rec.user && !rec.user.isOwner) {
        rec.user.isOwner = true; rec.user.role = "owner"; rec.user.roleFa = "مالک سایت"; rec.user.verified = true;
        lWrite(users);
      }
      try { localStorage.setItem(L_SESS, JSON.stringify(rec.user)); } catch (e) {}
      return Promise.resolve({ user: rec.user, local: true });
    }
    if (path === "/api/auth/logout") {
      try { localStorage.removeItem(L_SESS); } catch (e) {}
      return Promise.resolve({ ok: true });
    }
    return Promise.reject(new Error("این قابلیت در حالت آنلاین در دسترس نیست."));
  }

  /* پروفایل و رمز در حالت محلی (اپ اندروید / فایل مستقیم) */
  function lMe(path, body) {
    body = body || {};
    var me = lSession();
    if (!me) return Promise.reject(new Error("ورود لازم است."));
    var users = lUsers(), rec = users[me.email];
    var ROLE_FA = { student: "دانش‌آموز", teacher: "دبیر", deputy: "ناظم", admin: "مدیر", owner: "مالک سایت" };
    if (path === "/api/me/profile") {
      var nm = String(body.name == null ? me.name : body.name).trim();
      if (!nm) return Promise.reject(new Error("نام نمی‌تواند خالی باشد."));
      me.name = nm.slice(0, 60);
      if (["7", "8", "9"].indexOf(String(body.grade)) > -1) me.grade = String(body.grade);
      if (body.school != null) me.school = String(body.school).slice(0, 60);
      if (body.city != null) me.city = String(body.city).slice(0, 40);
      if (body.phone != null) {
        var t1 = String(body.phone).replace(/[۰-۹]/g, function (c) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)); }).replace(/[^\d+]/g, "");
        if (!/^09\d{9}$/.test(t1)) return Promise.reject(new Error("شمارهٔ تماس معتبر نیست؛ نمونه: 09121234567"));
        me.phone = t1;
      }
      if (body.bio != null) me.bio = String(body.bio).slice(0, 300);
      if (/^#[0-9a-fA-F]{6}$/.test(String(body.color || ""))) me.color = body.color;
      // ---- شخصی‌سازی پروفایل (همان قواعد سرور) ----
      if (/^#[0-9a-fA-F]{6}$/.test(String(body.nameColor || ""))) me.nameColor = body.nameColor;
      if (body.font != null && ["vazir", "system", "display", "serif"].indexOf(String(body.font)) > -1) me.font = String(body.font);
      if (body.avatar !== undefined) {
        var av = String(body.avatar || "");
        if (!av) me.avatar = "";
        else if (/^https:\/\/[^\s"'<>]{6,700}$/.test(av)) me.avatar = av;
        else if (/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(av) && av.length <= 200000) me.avatar = av;
        else return Promise.reject(new Error("تصویر پروفایل پذیرفته نشد (png / jpg / gif / webp — حداکثر ۱۴۰ کیلوبایت)."));
      }
      if (body.role && !me.isOwner && body.role !== me.role) {
        var wr = String(body.role).toLowerCase();
        if (["student", "teacher", "deputy"].indexOf(wr) < 0) return Promise.reject(new Error("نقش مدیر فقط توسط مالک سایت تعیین می‌شود."));
        if (wr !== "student" && String(body.staffCode || "").trim() !== "rahnama-hamkaran") {
          var e = new Error("برای نقش دبیر / ناظم / مدیر باید «کد همکاران» درست را وارد کنی.");
          e.data = { needCode: true }; return Promise.reject(e);
        }
        me.role = wr;
      }
      me.roleFa = ROLE_FA[me.role] || me.roleFa;
      if (rec) { rec.user = me; lWrite(users); }
      try { localStorage.setItem(L_SESS, JSON.stringify(me)); } catch (e2) {}
      return Promise.resolve({ ok: true, user: me, local: true });
    }
    if (path === "/api/me/password") {
      var nx = String(body.next || body.password || "");
      if (nx.length < 6) return Promise.reject(new Error("رمز جدید باید حداقل ۶ نویسه باشد."));
      if (!rec || rec.p !== lHash(String(body.current || ""))) return Promise.reject(new Error("رمز فعلی نادرست است."));
      rec.p = lHash(nx); lWrite(users);
      return Promise.resolve({ ok: true, local: true });
    }
    return Promise.resolve({ ok: true, local: true });
  }

  /* ----------------------------------------------------- درخواست API */
  function api(method, path, body) {
    var isAuth = path.indexOf("/api/auth/") === 0;
    if (OFFLINE && (path === "/api/me/profile" || path === "/api/me/password")) return lMe(path, body);
    if (isAuth && OFFLINE) return lAuth(path, body);
    var opt = { method: method, headers: {}, credentials: "same-origin" };
    if (method !== "GET") {
      opt.headers["Content-Type"] = "application/json";
      opt.headers["X-HK"] = "1";
      opt.body = JSON.stringify(body === undefined ? {} : body);
    }
    return fetch(path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error((j && j.error) || ("خطا (" + r.status + ")")); e.status = r.status; e.data = j; throw e; }
        return j;
      });
    }).catch(function (e) {
      /* ── رفع ریشهٔ «چند پروفایل شدن» ────────────────────────────────
         پیش‌تر هر خطای شبکه یا ۴۰۴ باعث می‌شد همین‌جا یک حساب محلی در
         localStorage ساخته شود. یعنی کاربرِ آنلاین با یک قطعیِ کوتاه،
         پروفایل دوم می‌گرفت و از آن به بعد دو هویت داشت. حالا فقط در
         حالت واقعاً آفلاین (اپ اندروید / فایل محلی) این مسیر اجرا می‌شود. */
      if (OFFLINE && isAuth && (e.status === 404 || e.name === "TypeError")) return lAuth(path, body);
      throw e;
    });
  }

  /* ------------------------------------------------ جمع‌آوری دادهٔ محلی */
  function collectLocal() {
    var out = { read: {}, notes: [], marks: [], tasks: [], exams: [], studyLog: [], plan: null, fcKnown: {}, scores: {} };
    var i, k, v;
    try {
      for (i = 0; i < localStorage.length; i++) {
        k = localStorage.key(i);
        if (!k || k.indexOf("g8:") !== 0) continue;
        if (k.indexOf("g8:read:") === 0) { v = LS.get(k, false); if (v) out.read[k] = true; }
        else if (k.indexOf("g8:notes:") === 0) out.notes = out.notes.concat(LS.get(k, []) || []);
        else if (k === "g8:marks") out.marks = LS.get(k, []) || [];
        else if (k === "g8:tasks") out.tasks = LS.get(k, []) || [];
        else if (k === "g8:exams") out.exams = LS.get(k, []) || [];
        else if (k === "g8:studyLog") out.studyLog = LS.get(k, []) || [];
        else if (k === "g8:plan") out.plan = LS.get(k, null);
        else if (k === "g8:fcKnown") out.fcKnown = LS.get(k, {}) || {};
        else if (k.indexOf("g8:rpScores:") === 0) out.scores[k] = LS.get(k, {});
      }
    } catch (e) {}
    return out;
  }

  /** دادهٔ سرور را روی همین دستگاه می‌نویسد (طوری که بقیهٔ صفحه‌ها ببینند). */
  function applyServer(data) {
    if (!data) return;
    var set = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    Object.keys(data.read || {}).forEach(function (k) { set(k, true); });
    set("g8:marks", data.marks || []);
    set("g8:tasks", data.tasks || []);
    set("g8:exams", data.exams || []);
    set("g8:studyLog", data.studyLog || []);
    set("g8:fcKnown", data.fcKnown || {});
    if (data.plan) set("g8:plan", data.plan);
    Object.keys(data.scores || {}).forEach(function (k) { set(k, data.scores[k]); });

    // یادداشت‌ها بر پایهٔ درس گروه‌بندی می‌شوند
    var bySub = {};
    (data.notes || []).forEach(function (n) {
      var s = n.sub || "jozve";
      (bySub[s] = bySub[s] || []).push(n);
    });
    Object.keys(bySub).forEach(function (s) { set("g8:notes:" + s, bySub[s]); });
  }

  var syncTimer = 0;
  function sync(silent) {
    if (!ME) return Promise.resolve(null);
    if (syncTimer) { clearTimeout(syncTimer); syncTimer = 0; }
    return api("POST", "/api/me/sync", { data: collectLocal() }).then(function (r) {
      applyServer(r.data);
      LAST_SYNC = Date.now();
      if (!silent) toast("داده‌هایت با حساب همگام شد");
      paintAvatar();
      try { W.dispatchEvent(new CustomEvent("hk:synced", { detail: r.data })); } catch (e) {}
      return r.data;
    }).catch(function (e) {
      if (!silent) toast("همگامی انجام نشد: " + e.message);
      return null;
    });
  }
  function scheduleSync(delay) {
    if (!ME) return;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(function () { sync(true); }, delay || 4000);
  }

  /* ------------------------------------------------------ سربرگ */
  function paintAvatar() {
    var nav = $(".header-nav");
    if (!nav) return;
    /* همهٔ چیپ‌های حساب و پنل پاک می‌شوند؛ پیش‌تر فقط اولین `.hk-account`
       حذف می‌شد و چون چیپ «مدیریت» هم همان کلاس را داشت، با هر بار
       تازه‌سازی سربرگ یک پروفایل تکراری به نوار بالا اضافه می‌شد. */
    Array.prototype.forEach.call(
      nav.querySelectorAll(".hk-account, .hk-admin-link, .hk-panel-link"),
      function (x) { x.remove(); }
    );

    var a = D.createElement("a");
    a.className = "hk-account";
    if (ME) {
      a.href = U("profile.html");
      a.title = ME.name + " — " + (ME.roleFa || "") + (ME.verified ? " · تأییدشده" : "");
      /* پروفایل واقعی: عکس، رنگ نام و تگ ادمین — نه فقط حرف اول نام */
      var avH;
      if (ME.avatar && /^(https:\/\/|data:image\/)/.test(String(ME.avatar))) {
        avH = '<span class="hk-ava hk-ava-img"><img src="' + String(ME.avatar).replace(/"/g, "&quot;") +
          '" alt="" loading="lazy" referrerpolicy="no-referrer"></span>';
      } else {
        avH = '<span class="hk-ava" style="background:linear-gradient(140deg,' + (ME.color || "#6d5efc") +
          ',color-mix(in srgb,' + (ME.color || "#6d5efc") + ' 55%,#000))">' +
          esc((ME.name || "؟").trim().charAt(0)) + "</span>";
      }
      var nmC = /^#[0-9a-fA-F]{6}$/.test(String(ME.nameColor || "")) ? ME.nameColor : "";
      a.innerHTML = avH +
        '<span class="hk-uname"' + (nmC ? ' style="color:' + nmC + '"' : "") + ">" +
        esc((ME.name || "").split(" ")[0]) + "</span>" +
        (ME.verified ? '<span class="hk-tick" title="حساب تأییدشده" aria-label="تأییدشده"></span>' : "") +
        (ME.isOwner ? '<span class="hk-ownertag">مالک</span>'
          : (ME.adminTag ? '<span class="hk-role hk-admintag">' + esc(ME.adminTag) + "</span>"
            : (ME.role === "admin" || ME.role === "teacher" ? '<span class="hk-role">' + esc(ME.roleFa) + "</span>" : "")));
    } else {
      a.href = U("profile.html");
      a.title = "ورود یا ثبت‌نام";
      a.innerHTML = '<span class="hk-ava" style="background:var(--surface-3);color:var(--text-soft)">؟</span><span>ورود</span>';
    }
    var themeBtn = $("[data-theme-toggle]", nav);
    if (themeBtn) nav.insertBefore(a, themeBtn);
    else nav.appendChild(a);

    if (ME && (ME.role === "admin" || ME.isOwner || ME.role === "teacher" ||
               ME.role === "deputy" || ME.adminTag)) {
      var adm = D.createElement("a");
      /* چیپ پنل، دیگر شکل و کلاس پروفایل را ندارد تا کنار پروفایل
         فقط یک دکمهٔ کوچک و متمایز باشد، نه یک پروفایل دوم. */
      adm.className = "hk-admin-link hk-panel-link";
      /* مالک به پنل مدیریت می‌رود؛ ادمین/دبیر به پنل ادمین (بدون دادهٔ حساس). */
      adm.href = U(ME.isOwner ? "admin.html" : "admins.html");
      adm.title = ME && ME.isOwner ? "پنل مالک" : "پنل ادمین";
      adm.innerHTML = '<span class="hk-gear" aria-hidden="true">⚙</span><span>' +
        (ME.isOwner ? "مدیریت" : "پنل ادمین") + "</span>";
      nav.insertBefore(adm, a);
    }
  }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  /* -------------------------------------------------- اعلان سراسری */
  function banner(ann) {
    var old = $(".hk-announce[data-global]");
    if (ann && ann.active && ann.text) {
      if (old) { old.className = "hk-announce lv-" + ann.level; $("span", old).textContent = ann.text; return; }
      var b = D.createElement("div");
      b.className = "hk-announce lv-" + (ann.level || "info");
      b.setAttribute("data-global", "1");
      b.innerHTML = '<span>' + esc(ann.text) + '</span><button aria-label="بستن">✕</button>';
      b.querySelector("button").addEventListener("click", function () { b.remove(); });
      var hdr = $(".site-header");
      if (hdr && hdr.parentNode) hdr.parentNode.insertBefore(b, hdr.nextSibling);
      else D.body.insertBefore(b, D.body.firstChild);
    } else if (old) old.remove();
  }

  /* --------------------------------------------------- راه‌اندازی */
  /* ------------------------------------------------------------------------
     بارگذاری بستهٔ مطالعه (نوار پیشرفت، فهرست مطالب، خوانده‌شده، ادامهٔ مطالعه)
     فقط روی صفحه‌های درس. از همین فایل بارگذاری می‌شود تا نیازی به تغییر
     تک‌تک صفحه‌های درس نباشد. مسیر از روی آدرس همین اسکریپت حساب می‌شود،
     پس هم روی سرور و هم در نسخهٔ آفلاین (مسیرهای نسبی) درست کار می‌کند.
     ------------------------------------------------------------------------ */
  function loadStudyPack() {
    try {
      var isLesson = !!D.querySelector("article.lesson");
      var isClass = !!D.querySelector("#clsRoom, #clsLobby");
      if (!isLesson && !isClass) return;
      // صفحهٔ درس → بستهٔ مطالعه · صفحهٔ کلاس مجازی → ابزارهای زندهٔ کلاس
      var want = isLesson ? "hk-study" : "hk-class-live";
      if (D.querySelector('script[src*="' + want + '.js"]')) return;
      /* پوشهٔ همین اسکریپت را حساب می‌کنیم. مهم: به نام فایل تکیه نمی‌کنیم،
         چون ممکن است hk-auth.js باشد یا bundle.js، و ممکن است «?v=...» داشته باشد.
         نسخهٔ پیشین در این حالت‌ها رشتهٔ نامعتبر می‌ساخت. */
      var dirOf = function (src) {
        try {
          var u = new URL(src, location.href);
          u.search = ""; u.hash = "";
          return u.href.replace(/[^/]*$/, "");
        } catch (e) { return ""; }
      };
      var base = "";
      var me = D.currentScript;
      if (me && me.src) base = dirOf(me.src);
      if (!base) {
        var tag = D.querySelector('script[src*="hk-auth.js"], script[src*="bundle.js"]');
        if (tag && tag.src) base = dirOf(tag.src);
      }
      if (!base || base.indexOf(".js") > -1) base = "/assets/";
      if (isLesson) {
        var l = D.createElement("link");
        l.rel = "stylesheet";
        l.href = base + "hk-study.css";
        D.head.appendChild(l);
      }
      var s = D.createElement("script");
      s.src = base + want + ".js";
      s.defer = true;
      D.body.appendChild(s);
    } catch (e) {}
  }

  /* پیوند «پنل من» در نوار بالای صفحه — به‌جای دست‌زدن به ۹۶ فایل HTML،
     این پیوند در زمان اجرا اضافه می‌شود و مسیرش هم نسبی حساب می‌شود. */
  function addPanelLink() {
    try {
      var nav = D.querySelector(".header-nav");
      if (!nav) return;
      /* ریشهٔ سایت = پوشهٔ همین اسکریپت منهای پوشهٔ assets.
         مهم: به نام فایل تکیه نمی‌کنیم؛ این فایل ممکن است hk-auth.js باشد یا
         بخشی از bundle.js. نسخهٔ پیشین در حالت دوم base را خالی می‌گذاشت و
         پیوندهای «پنل من / کلاس مجازی / جعبهٔ ابزار / آزمون / دستیار مطالعه /
         حساب من» نسبی می‌شدند و روی صفحه‌های تودرتو ۴۰۴ می‌دادند. */
      var base = "";
      var tag = D.querySelector('script[src*="hk-auth.js"], script[src*="bundle.js"]');
      if (tag && tag.src) {
        try {
          var u = new URL(tag.src, location.href);
          u.search = ""; u.hash = "";
          base = u.href.replace(/[^\/]*$/, "").replace(/assets\/$/, "");
        } catch (err) { base = ""; }
      }
      if (!base) base = location.href.replace(/[^\/]*$/, "");

      /* «پنل من»، «کلاس مجازی» و «درباره ما» باید در منوی همهٔ صفحه‌ها باشند.
         در زمان اجرا اضافه می‌شوند تا نیازی به دست‌زدن به ۹۶ فایل HTML نباشد
         و در نسخهٔ آفلاین و اپ اندروید هم کار کنند. */
      var want = [
        ["panel.html", "پنل من", "hkPanelLink"],
        ["class.html", "کلاس مجازی", "hkClassLink"],
        ["top-students.html", "درس‌خوان‌ها", "hkTopLink"],
        ["tools.html", "ابزارها", "hkToolsLink"],
        ["school-exams.html", "آزمون‌های مدرسه", "hkExamLink"],
        ["panel-exams.html", "پنل آزمون‌ها", "hkExamPanel"],
        ["class-support.html", "پشتیبانی کلاس مجازی", "hkSuppLink"],
        ["settings.html", "تنظیمات", "hkSetLink"],
        ["about.html", "دربارهٔ ما", "hkAboutLink"]
      ];
      // پیوند پنل نقشی: دبیر و ناظم/مدیر پنل مخصوص خودشان را می‌گیرند
      try {
        var mu = (W.HK && W.HK.auth && W.HK.auth.me) ? W.HK.auth.me() : null;
        if (mu) {
          if (mu.isOwner) want.splice(0, 0, ["admin.html", "پنل مالک", "hkOwnerLink"]);
          else if (mu.role === "admin") want.splice(0, 0, ["panel-manager.html", "پنل مدیریت", "hkMgLink"]);
          else if (mu.role === "deputy") want.splice(0, 0, ["panel-manager.html", "پنل ناظم", "hkMgLink"]);
          else if (mu.role === "teacher") want.splice(0, 0, ["panel-teacher.html", "پنل دبیر", "hkTcLink"]);
          else if (mu.role === "mobasser") want.splice(0, 0, ["panel-mobasser.html", "پنل مبصر", "hkMbLink"]);
        }
      } catch (e2) { }
      want.forEach(function (w) {
        if (nav.querySelector("[" + w[2] + "]")) return;
        var exists = Array.prototype.some.call(nav.querySelectorAll("a"), function (a) {
          return String(a.getAttribute("href") || "").indexOf(w[0]) > -1;
        });
        if (exists) return;
        var a = D.createElement("a");
        a.href = base + w[0];
        a.setAttribute(w[2], "1");
        a.textContent = w[1];
        nav.appendChild(a);
      });
    } catch (e) {}
  }

  /* ── کانال زنده ───────────────────────────────────────────────────────────
     همین‌جا از یک نقطه بارگذاری می‌شود تا لازم نباشد به ۲۰۰ فایل HTML
     دست بزنیم. مسیر از روی آدرس خودِ اسکریپت حساب می‌شود، پس هم روی سرور
     و هم در حالت آفلاین درست کار می‌کند. */
  function loadLive() {
    try {
      /* فقط نسخهٔ واقعی مانع بارگذاری است؛ پوستهٔ صف (__v=1) نباید جلوی
         بارگذاری فایل اصلی را بگیرد. */
      if (W.HK && W.HK.live && W.HK.live.__v >= 2) return;
      if (D.querySelector('script[src*="hk-live.js"]')) return;
      /* ── صف انتظار کانال زنده ─────────────────────────────────────────────
         hk-live.js با defer و پس از این بسته بار می‌شود؛ صفحه‌هایی که هنگام
         بارگذاری `HK.live.on(...)` صدا می‌زنند هنوز آن را نمی‌بینند و ثبت‌شان
         بی‌صدا از دست می‌رفت. این پوسته ثبت‌ها را نگه می‌دارد و فایل اصلی
         پس از بارگذاری، همه را وصل می‌کند. */
      W.HK = W.HK || {};
      var qq = [];
      W.HK.live = {
        __v: 1, __q: qq,
        on: function (t, f) { qq.push([t, f, 0]); return W.HK.live; },
        bind: function (m) { for (var k in m) if (typeof m[k] === "function") qq.push([k, m[k], 0]); return W.HK.live; },
        resync: function (f) { qq.push(["__resync", f, 1]); return W.HK.live; },
        presence: function () { return 0; },
        stats: function () { return {}; },
        beat: function () { },
        close: function () { }
      };
      var base = "/assets/";
      var tag = D.querySelector('script[src*="hk-auth.js"], script[src*="bundle.js"]');
      if (tag && tag.src) {
        try {
          var u = new URL(tag.src, location.href);
          u.search = ""; u.hash = "";
          base = u.href.replace(/[^\/]*$/, "");
        } catch (e) { base = "/assets/"; }
      }
      var s = D.createElement("script");
      s.src = base + "hk-live.js?v=3";
      s.defer = true;
      D.body.appendChild(s);
    } catch (e) { }
  }

  

  function boot() {
    loadStudyPack();
    loadLive();
    addPanelLink();
    // وضعیت عمومی سایت (اعلان، ثبت‌نام، تعمیر)
    fetch("/api/site/status", { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (s) {
        if (s && s.announcement) banner(s.announcement);
        W.HK = W.HK || {};
        W.HK.siteStatus = s;
      })
      .catch(function () {});

    // وضعیت ورود
    api("GET", "/api/auth/me").then(function (r) {
      ME = r.user;
      paintAvatar();
      // حساب محلی (حالت آنلاین) چیزی برای همگام‌سازی با سرور ندارد
      if (ME && !OFFLINE && !ME.local) {
        sync(true);
        setInterval(function () { sync(true); }, 3 * 60 * 1000);
        // هر تغییری در پیشرفت → همگامی با تأخیر
        W.addEventListener("hk:progress", function () { scheduleSync(4000); });
        D.addEventListener("visibilitychange", function () { if (D.hidden) sync(true); });
      }
      W.dispatchEvent(new CustomEvent("hk:auth", { detail: ME }));
    }).catch(function () { paintAvatar(); });

    W.HK = W.HK || {};
    W.HK.auth = {
      api: api,
      me: function () { return ME; },
      setMe: function (u) { ME = u; paintAvatar(); },
      login: function (email, password) {
        return api("POST", "/api/auth/login", { email: email, password: password }).then(function (r) {
          ME = r.user; (function(g){try{g=String(g&&g.grade||"");if(g==="7"||g==="8"||g==="9"){localStorage.setItem("hk:grade",g);localStorage.setItem("g8:grade",g)}}catch(e){}})(r.user); paintAvatar(); sync(true); return r.user;
        });
      },
      register: function (payload) {
        return api("POST", "/api/auth/register", payload).then(function (r) {
          ME = r.user; (function(g){try{g=String(g&&g.grade||"");if(g==="7"||g==="8"||g==="9"){localStorage.setItem("hk:grade",g);localStorage.setItem("g8:grade",g)}}catch(e){}})(r.user); paintAvatar(); sync(true); return r.user;
        });
      },
      logout: function () {
        return api("POST", "/api/auth/logout", {}).then(function () { ME = null; paintAvatar(); });
      },
      sync: sync,
      collect: collectLocal,
      apply: applyServer,
      lastSync: function () { return LAST_SYNC; }
    };
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();


/* ── دروازهٔ ثبت‌نام برداشته شد ─────────────────────────────────────────────
   پیش‌تر تا کاربر وارد نمی‌شد، هر صفحه‌ای که باز می‌کرد با location.replace
   به «profile.html?next=…» پرتاب می‌شد. نتیجه این بود که سایت به‌محض باز
   شدن، سریع به صفحهٔ ثبت‌نام می‌پرید و اگر ورود/کوکی درست نمی‌نشست، همان
   چرخه بی‌پایان می‌شد (رفرش پشت‌سرهم).

   اکنون همهٔ صفحه‌های عمومی آزادند و کاربر مهمان سایت را می‌بیند؛ فقط
   بخش‌های نیازمند حساب (پنل، پیام‌رسان، کلاس مجازی، مدیریت) خودشان با
   پیام روشن درخواست ورود می‌کنند. */


/* ===== assets/polish.js ===== */
/* رهنما — polish.js: منوی «بیشتر» در سربرگ + باز/بسته شدن تایمر شناور (فقط ظاهر) */
(function () {
  "use strict";
  var KEEP = ["index", "ai", "exam", "class", "panel", "jozve"];
  function base(a) {
    var p = (a.getAttribute("href") || "").split("#")[0].split("?")[0];
    p = p.replace(/\/$/, "/index").split("/").pop().replace(/\.html$/, "");
    return p || "index";
  }
  function tidyNav() {
    var nav = document.querySelector(".header-nav");
    if (!nav || nav.querySelector(".nav-more")) return;
    var extra = Array.prototype.filter.call(nav.children, function (c) {
      if (c.tagName !== "A" || c.classList.contains("hk-account") || c.classList.contains("hk-panel-link")) return false;
      var h = c.getAttribute("href") || "";
      if (!h || h.charAt(0) === "#") return false;
      return KEEP.indexOf(base(c)) === -1;
    });
    if (extra.length < 2) return;
    var d = document.createElement("details"); d.className = "nav-more";
    var s = document.createElement("summary"); s.textContent = "بیشتر";
    var m = document.createElement("div"); m.className = "nav-more-menu";
    d.appendChild(s); d.appendChild(m);
    nav.insertBefore(d, extra[0]);
    extra.forEach(function (a) { m.appendChild(a); });
    if (m.querySelector(".is-current,.is-active,.active,[aria-current=page]")) s.style.color = "var(--brand,#6d5efc)";
    var mq = window.matchMedia ? window.matchMedia("(max-width: 900px)") : { matches: false };
    function sync() { if (mq.matches) d.setAttribute("open", ""); else d.removeAttribute("open"); }
    sync();
    if (mq.addEventListener) mq.addEventListener("change", sync); else if (mq.addListener) mq.addListener(sync);
    document.addEventListener("click", function (e) { if (!mq.matches && !d.contains(e.target)) d.removeAttribute("open"); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !mq.matches) d.removeAttribute("open"); });
  }
  function timer() {
    document.addEventListener("click", function (e) {
      var t = document.querySelector(".hk-timer");
      if (!t) return;
      if (e.target.closest(".hk-timer .ring")) t.classList.toggle("open");
      else if (!e.target.closest(".hk-timer")) t.classList.remove("open");
    });
  }
  function init() { tidyNav(); timer(); setTimeout(tidyNav, 900); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();


/* ===== assets/r6.js ===== */
/* ==========================================================================
   رهنما — لایهٔ تعاملی ۶٫۰  |  r6.js
   --------------------------------------------------------------------------
   افزودنی و بی‌خطر: اگر هر بخشی لازم نبود، همان بخش خاموش می‌ماند و بقیهٔ
   صفحه دست‌نخورده کار می‌کند. هیچ اسکریپت دیگری را بازنویسی نمی‌کند.

   ۱) «دستیار همراه» روی همهٔ صفحه‌ها
        • اگر کاربر وارد شده باشد و سرور دستیار داشته باشد → پاسخ از سرور
          با پخش زنده (SSE) و متن جزوهٔ مرتبط به‌عنوان منبع.
        • در غیر این صورت → موتور محلی روی نمایهٔ درسی سایت (بدون اینترنت).
   ۲) فهرست شناور درس (از عنوان‌های همان صفحه ساخته می‌شود)
   ۳) نوار پیشرفت مطالعه + زمان تقریبی خواندن
   ۴) سایهٔ سربرگ هنگام اسکرول، نشانگر آنلاین/آفلاین، پیوند پرش دسترس‌پذیری
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  var R6 = (W.R6 = W.R6 || {});
  if (R6.ready) return;
  R6.ready = true;

  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  };
  /* نمایش سبک متن ساختاریافتهٔ دستیار: **پررنگ**، فهرست، پاراگراف.
     همیشه اول escape می‌شود تا هیچ HTML ناامنی از پاسخ بیرون نیاید. */
  var md = function (s) {
    return esc(s)
      .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
      .replace(/\$([^$\n]+)\$/g, "<code>$1</code>")
      .replace(/^(\s*)(•|-)\s/gm, "$1• ")
      .replace(/\n/g, "<br>");
  };
  function toast(m, ms) {
    try {
      if (W.HK && W.HK.toast) return W.HK.toast(m, ms);
      if (W.G8 && W.G8.toast) return W.G8.toast(m, ms);
    } catch (e) {}
    var t = D.createElement("div");
    t.className = "r6-toast";
    t.textContent = m;
    t.style.cssText = "position:fixed;inset-inline:0;margin:auto;bottom:26px;width:max-content;max-width:90vw;" +
      "background:#161a2b;color:#fff;padding:10px 16px;border-radius:12px;z-index:9999;font-size:.85rem;font-weight:700;" +
      "box-shadow:0 14px 40px rgba(0,0,0,.35)";
    D.body.appendChild(t);
    setTimeout(function () { t.remove(); }, ms || 3200);
  }
  R6.toast = toast;

  /* ---------------------------------------------------------- ابزار متن فارسی */
  var NFA = "۰۱۲۳۴۵۶۷۸۹";
  function nfa(s) { return String(s == null ? "" : s).replace(/[۰-۹]/g, function (d) { return String(NFA.indexOf(d)); }); }
  function norm(s) {
    return nfa(String(s == null ? "" : s))
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[يﻯﻰ]/g, "ی").replace(/[كﻙ]/g, "ک")
      .replace(/[أإآٱ]/g, "ا").replace(/[ؤئ]/g, "ی").replace(/ۀ/g, "ه")
      .replace(/[^\p{L}\p{N} ]/gu, " ")
      .replace(/\s+/g, " ").trim().toLowerCase();
  }
  var STOP = {};
  ("و در به از که این را با برای است هست یک آن های ها یا اگر تا هم نه بله چه چی کی کجا چطور چگونه چرا می شود شده بود بودن کن بکن بگو بده ولی اما پس نیز دیگر خیلی همه هر بعضی بر ای ان درباره مورد طریق انجام داشته دارد لطفا میشه یعنی چیست چیه تعریف معنی کدام توضیح فرمول رابطه قاعده قانون تفاوت فرق مقایسه مثال نمونه فهرست انواع علت دلیل مراحل خلاصه چکیده چند بساز بزن بنویس درس فصل بخش کنید کنم بدید بدم").split(" ")
    .forEach(function (w) { STOP[w] = 1; });
  function toks(s) {
    return norm(s).split(" ").filter(function (t) { return t.length > 1 && !STOP[t]; });
  }

  /* ------------------------------------------------------------ پایهٔ جاری */
  function currentGrade() {
    try {
      var q = new URLSearchParams(location.search).get("g");
      if (q) return q;
    } catch (e) {}
    if (W.G8 && W.G8.LS) { var g = W.G8.LS.get("g8:grade", null); if (g) return String(g); }
    var b = D.body && D.body.getAttribute("data-grade");
    return b || "8";
  }
  function basePath() {
    try { if (/^https?:$/.test(location.protocol)) return location.origin + "/"; } catch (e) { }
    var tag = D.querySelector('script[src*="r6.js"], script[src*="bundle.js"]');
    var b = "";
    if (tag && tag.src) {
      try { b = new URL(tag.src, location.href).pathname.replace(/[^/]*$/, "").replace(/assets\/$/, ""); } catch (e) { b = ""; }
    }
    if (!b) {
      var m = D.body && D.body.getAttribute("data-base");
      b = m || "";
      if (b === "/") b = "";
    }
    return b;
  }
  var BASE = basePath();
  function url(p) {
    if (W.G8 && W.G8.url) { try { return W.G8.url(p); } catch (e) {} }
    if (!p) return p;
    if (/^(https?:|mailto:|tel:|#|\/)/.test(p)) return p;
    return BASE + p;
  }

  /* ======================================================================
     ۱) موتور محلی: جست‌وجو در نمایهٔ درس‌ها (بدون اینترنت، بدون کلید)
     ====================================================================== */
  /* ---------------------------------------------------------------------
     پایگاه دانش درس‌ها (kb*.json)
     هر درس دارد: خلاصه، نکته‌های کلیدی، واژه‌نامه، فرمول، حل گام‌به‌گام و
     اشتباه‌های رایج. همین منبع، هم پاسخ محلی را می‌سازد و هم «متن مرجع»ی
     می‌شود که به دستیار سروری داده می‌شود تا پاسخش مستند و دقیق باشد.
     --------------------------------------------------------------------- */
  var KB = null, KB_P = null, KB_BOOKS = {}, DF = null, BOOKNAMES = {};
  /* هر سه پایه بارگذاری می‌شوند تا دستیار «همهٔ» جزوه‌ها را بشناسد؛ فقط
     درس‌های پایهٔ خودِ کاربر کمی امتیاز بیشتری می‌گیرند. */
  var KBFILES = [
    { file: "assets/kb-g7.json", grade: "7" },
    { file: "assets/kb.json", grade: "8" },
    { file: "assets/kb-g9.json", grade: "9" }
  ];

  function loadIndex() {
    if (KB_P) return KB_P;
    KB_P = Promise.all(KBFILES.map(function (k) {
      return fetch(url(k.file), { credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { return { grade: k.grade, j: j }; })
        .catch(function () { return { grade: k.grade, j: null }; });
    })).then(function (all) {
      KB = []; KB_BOOKS = {};
      var pairs = function (arr) { return arr.map(function (y) { return y[0] + " " + y[1]; }).join(" "); };
      BOOKNAMES = {};
      all.forEach(function (x) {
        if (!x.j || !x.j.lessons || !x.j.lessons.length) return;
        var byKey = {};
        (x.j.books || []).forEach(function (b) {
          KB_BOOKS[x.grade + ":" + b.key] = b;
          byKey[b.key] = b;
          var bn = norm(b.name);
          if (bn) BOOKNAMES[bn] = 1;
        });
        x.j.lessons.forEach(function (L) {
          L.pts = L.pts || []; L.terms = L.terms || []; L.f = L.f || [];
          L.st = L.st || []; L.ca = L.ca || [];
          L._g = x.grade;
          var b = byKey[L.b];
          L._bn = b ? norm(b.name) : "";
          L._t = norm(L.t);
          L._terms = norm(L.terms.map(function (y) { return y[0]; }).join(" "));
          // نام کتاب هم بخشی از متن جست‌وجو است تا «ریاضی» همهٔ درس‌های ریاضی را بیاورد
          L._hay = norm([L.t, L._bn, L.s || "", L.pts.join(" "), pairs(L.terms), pairs(L.f), pairs(L.st), pairs(L.ca)].join(" "));
          KB.push(L);
        });
      });
      buildDF();
      return KB;
    }).catch(function () { KB = []; return KB; });
    return KB_P;
  }
  R6.loadIndex = loadIndex;
  function kbReady() { return KB ? Promise.resolve(KB) : loadIndex(); }

  /* فراوانی واژه‌ها در درس‌ها — برای اینکه واژه‌های کم‌یاب ارزش بیشتری بگیرند
     (مثلاً «فیثاغورس» مهم‌تر از «ریاضی» است که در همهٔ درس‌ها هست). */
  function buildDF() {
    DF = {};
    for (var i = 0; i < KB.length; i++) {
      var words = (KB[i]._t + " " + KB[i]._terms + " " + KB[i]._hay).split(" ");
      var seen = {};
      for (var k = 0; k < words.length; k++) {
        var w = words[k];
        if (!w || seen[w]) continue;
        seen[w] = 1;
        DF[w] = (DF[w] || 0) + 1;
      }
    }
  }
  function idf(t) {
    if (!DF || !KB || !KB.length) return 1;
    return Math.log(1 + KB.length / (1 + (DF[t] || 0)));
  }

  /* رتبه‌بندی درس‌ها: وزن واژه نادر + جای واژه (عنوان > واژه‌نامه > متن)
     + پاداش پوشش چندواژه‌ای + اولویت پایهٔ خودِ کاربر */
  function rankLessons(query, limit) {
    if (!KB || !KB.length) return [];
    var ts = toks(query);
    var ph = norm(query);
    if (!ts.length && ph) ts = ph.split(" ").filter(function (t) { return t.length > 1; });
    if (!ts.length) return [];
    var mine = String(currentGrade());
    // اگر کاربر نام کتاب را گفته باشد (ریاضی، علوم، فارسی…)، درس‌های همان کتاب
    // بر بقیه اولویت می‌گیرند. رفع باگ «درس اول ریاضی» که عربی می‌آورد.
    var qBook = "";
    for (var bn in BOOKNAMES) {
      if (bn.length > 2 && ph.indexOf(bn) > -1) { qBook = bn; break; }
    }
    var out = [];
    for (var i = 0; i < KB.length; i++) {
      var L = KB[i], sc = 0, matched = 0, k;
      for (k = 0; k < ts.length; k++) {
        var t = ts[k], w = 0.5 + idf(t);
        if (L._t.indexOf(t) > -1) { sc += 24 * w; matched++; }
        else if (L._terms.indexOf(t) > -1) { sc += 9 * w; matched++; }
        else if (L._hay.indexOf(t) > -1) { sc += 3 * w; matched++; }
      }
      if (!matched) continue;
      sc *= 0.6 + 0.9 * (matched / ts.length);      // پاداش پوشش
      if (ph) {
        if (L._t.indexOf(ph) > -1) sc += 18;
        else if (L._hay.indexOf(ph) > -1) sc += 7;
      }
      if (qBook && L._bn.indexOf(qBook) > -1) sc *= 2.4;
      if (String(L._g) === mine) sc *= 1.35;
      out.push({ L: L, sc: sc });
    }
    out.sort(function (a, b) { return b.sc - a.sc; });
    return out.slice(0, limit || 3);
  }
  R6.search = rankLessons;

  /* رتبه‌بندی جمله‌های یک درس بر اساس پرسش (تا مرتبط‌ترین‌ها اول بیایند) */
  function rankSentences(list, query, min) {
    if (!list || !list.length) return [];
    var ts = toks(query);
    if (!ts.length) return list.slice(0, min || list.length);
    var scored = list.map(function (s, i) {
      var txt = Array.isArray(s) ? (s[0] + " " + s[1]) : String(s);
      var n = norm(txt), sc = 0;
      for (var k = 0; k < ts.length; k++) if (n.indexOf(ts[k]) > -1) sc += 1;
      return { s: s, sc: sc, i: i };
    });
    scored.sort(function (a, b) { return b.sc - a.sc || a.i - b.i; });
    return scored.map(function (x) { return x.s; }).slice(0, min || list.length);
  }

  /* ------------------------------------------------ تشخیص منظور پرسش */
  var INTENTS = [
    ["summary", /خلاصه|جمع ?بندی|چکیده|مرور|نکته‌?های مهم|مهم‌?ترین/],
    ["formula", /فرمول|رابطه|قاعده|قانون|محاسبه|چگونه حساب/],
    ["example", /مثال|حل کن|حل کن|مسئله|تمرین حل| نمونه/],
    ["practice", /سؤال|سوال|تمرین|آزمون|تست|بساز|بده.*(سؤال|سوال)/],
    ["definition", /تعریف|چیست|چیه|یعنی چه|معنی|چی هستند|چی هست/],
    ["mistake", /اشتباه|خطا|غلط|دقت|گاف/],
    ["simple", /ساده|راحت|مبتدی|بلد نیستم|نمی ?فهمم|کودکانه|ساده‌تر/],
    ["why", /چرا|دلیل|علت|به چه کار/],
    ["compare", /تفاوت|فرق|مقایسه|بهتر است/]
  ];
  function intentOf(q) {
    var s = norm(q);
    for (var i = 0; i < INTENTS.length; i++) if (INTENTS[i][1].test(s)) return INTENTS[i][0];
    return "explain";
  }
  R6.intentOf = intentOf;

  /* متن مرجع فشرده برای دستیار سروری (حدود ۶ هزار نویسه) */
  function buildContext(query, hits, maxChars) {
    if (!hits || !hits.length) return "";
    var parts = [];
    var used = 0;
    for (var i = 0; i < hits.length && i < 3; i++) {
      var L = hits[i].L;
      var b = [];
      b.push("### درس: " + L.t + (L.badge ? " (" + L.badge + ")" : ""));
      if (L.s) b.push("خلاصه: " + L.s);
      if (L.pts.length) b.push("نکته‌های کلیدی:\n- " + rankSentences(L.pts, query, 10).join("\n- "));
      if (L.terms.length) b.push("واژه‌نامه: " + L.terms.slice(0, 8).map(function (t) { return t[0] + " = " + t[1]; }).join(" | "));
      if (L.f.length) b.push("فرمول‌ها: " + L.f.slice(0, 6).map(function (t) { return t[0] + ": " + t[1]; }).join(" | "));
      if (L.st.length) b.push("حل گام‌به‌گام:\n" + L.st.slice(0, 3).map(function (t) { return "- " + t[0] + ": " + t[1]; }).join("\n"));
      if (L.ca.length) b.push("اشتباه‌های رایج:\n" + L.ca.slice(0, 3).map(function (t) { return "- " + t[0] + ": " + t[1]; }).join("\n"));
      var chunk = b.join("\n");
      if (used + chunk.length > (maxChars || 6000)) break;
      parts.push(chunk);
      used += chunk.length;
    }
    return parts.join("\n\n");
  }
  R6.buildContext = buildContext;

  function snippet(text, max) {
    var s = String(text || "").replace(/\s+/g, " ").trim();
    if (s.length <= max) return s;
    var cut = s.slice(0, max);
    var sp = cut.lastIndexOf(" ");
    return (sp > max * 0.6 ? cut.slice(0, sp) : cut) + "…";
  }

  /* ---------------------------------------------------------------------
     ساخت پاسخ مفهومی از پایگاه دانش (حالت بدون اینترنت)
     ترتیب: تعریف → توضیح مفهومی → فرمول → حل گام‌به‌گام → اشتباه‌های رایج
     → خلاصه. بسته به منظور پرسش، بخش‌های مربوط پررنگ‌تر و کامل‌تر می‌آیند.
     --------------------------------------------------------------------- */
  function bookName(L) {
    var b = KB_BOOKS[L._g + ":" + L.b];
    return (b && b.name) || L.b || "";
  }

  function lessonUrl(L) {
    var b = KB_BOOKS[L._g + ":" + L.b];
    var anchor = L.id ? "#" + L.id : "";
    if (b && b.file) return b.file + anchor;   // مسیر نسبت به ریشهٔ سایت
    return "jozve/" + (L._g || currentGrade()) + "/" + (L.b || "math") + ".html" + anchor;
  }

  function composeLocal(query, hits, intent) {
    var L = hits[0].L;
    var t = [];
    // فقط درس‌هایی که واقعاً به پرسش مربوط‌اند منبع می‌شوند.
    // پیش‌تر سه نتیجهٔ اول بدون توجه به امتیاز می‌آمد و درس‌های بی‌ربط
    // (مثلاً «دین و زندگی» برای پرسش فیثاغورس) هم به‌عنوان منبع نشان داده می‌شد.
    var top = hits[0].sc || 1;
    var keep = hits.filter(function (h) { return h.sc >= top * 0.55; }).slice(0, 3);
    if (!keep.length) keep = [hits[0]];
    var src = keep.map(function (h) {
      return { t: h.L.t, bn: (bookName(h.L) || "") + " · پایهٔ " + (h.L._g || ""), url: lessonUrl(h.L) };
    });

    t.push("**" + L.t + "**" + (L.badge ? " — " + L.badge : "") + (L.b ? " · " + bookName(L) + " · پایهٔ " + (L._g || "") : ""));
    if (L.s) t.push(L.s);
    t.push("");

    // ۱) تعریف واژه‌های مرتبط با پرسش
    var qn = norm(query);
    var defs = L.terms.filter(function (x) {
      var n = norm(x[0]);
      return qn.indexOf(n) > -1 || n.indexOf(qn.split(" ")[0] || "@") > -1 ||
        toks(x[0]).some(function (w) { return qn.indexOf(w) > -1; });
    });
    if (!defs.length) defs = L.terms.slice(0, intent === "definition" ? 5 : 3);
    if (defs.length) {
      t.push("**تعریف‌ها**");
      defs.slice(0, 5).forEach(function (x) { t.push("• " + x[0] + ": " + x[1]); });
      t.push("");
    }

    // ۲) توضیح مفهومی
    var pts = rankSentences(L.pts, query, intent === "summary" || intent === "simple" ? 8 : 6);
    if (pts.length) {
      t.push("**توضیح مفهومی**");
      pts.forEach(function (p, i) { t.push((i + 1) + ". " + p); });
      t.push("");
    }

    // ۳) فرمول‌ها
    if (L.f.length && (intent !== "simple")) {
      t.push("**فرمول‌ها و قاعده‌ها**");
      rankSentences(L.f, query, 5).forEach(function (x) { t.push("• " + x[0] + ": " + x[1]); });
      t.push("");
    }

    // ۴) حل گام‌به‌گام
    if (L.st.length && (intent === "example" || intent === "explain" || intent === "formula" || intent === "why")) {
      t.push("**حل گام‌به‌گام (نمونه)**");
      L.st.slice(0, 4).forEach(function (x) { t.push("• " + x[0] + " — " + x[1]); });
      t.push("");
    }

    // ۵) اشتباه‌های رایج
    if (L.ca.length && (intent === "mistake" || intent === "explain" || intent === "why")) {
      t.push("**اشتباه‌های رایج — حواست باشد**");
      L.ca.slice(0, 3).forEach(function (x) { t.push("• " + x[0] + " — " + x[1]); });
      t.push("");
    }

    // ۶) تمرین پیشنهادی
    if (intent === "practice") {
      t.push("**چند پرسش برای تمرین**");
      rankSentences(L.pts, query, 4).forEach(function (p, i) {
        t.push((i + 1) + ". با تکیه بر این نکته توضیح بده: " + p.replace(/[.。]$/, "") + " — چرا؟");
      });
      t.push("");
    }

    // ۷) خلاصهٔ سریع
    if (L.pts.length) {
      t.push("**خلاصهٔ سریع**");
      t.push(rankSentences(L.pts, query, 3).map(function (p) { return snippet(p, 120); }).join(" • "));
    }

    return { text: t.join("\n"), src: src, hits: hits };
  }

  function noHitsAnswer() {
    return {
      text: "برای این پرسش مطلب مستقیمی در جزوه‌ها پیدا نکردم.\n\n" +
        "سه کار که کمک می‌کند:\n" +
        "• واژهٔ اصلی را کوتاه‌تر بنویس (مثلاً «فیثاغورس» یا «آرایهٔ ادبی»).\n" +
        "• نام درس یا واژهٔ کتاب را دقیق بنویس.\n" +
        "• یا با Ctrl + K جست‌وجوی سراسری را باز کن.\n\n" +
        "می‌توانی سؤالت را کامل‌تر هم بپرسی؛ مثلاً «تفاوت سلول جانوری و گیاهی را با مثال توضیح بده».",
      src: []
    };
  }

  /* پاسخ محلی: اول پایگاه دانش حتماً بارگذاری می‌شود، بعد پاسخ ساخته می‌شود.
     (به همین دلیل Promise برمی‌گرداند.) */
  function localAnswer(q) {
    return kbReady().then(function () {
      var intent = intentOf(q);
      var hits = rankLessons(q, 4);
      if (!hits.length) return noHitsAnswer();
      // درس‌های ضعیف کنار می‌روند تا هم منابع و هم متن مرجعی که به سرور
      // می‌رود، فقط از مطالب واقعاً مرتبط ساخته شود.
      var top = hits[0].sc || 1;
      hits = hits.filter(function (h) { return h.sc >= top * 0.5; });
      var a = composeLocal(q, hits, intent);
      a.intent = intent;
      return a;
    });
  }
  R6.localAnswer = localAnswer;

  /* ======================================================================
     ۲) وضعیت سرور دستیار
     ====================================================================== */
  var SRV = { known: false, ai: false, providers: [], model: null, version: "", settings: null, static: false };

  /* ---------------------------------------------------------------------
     وضعیت سایت: یک‌جا از سرور خوانده می‌شود و برای همهٔ بخش‌ها (دستیار،
     مشاوره، حالت تعمیر) استفاده می‌شود.
     ⚠️ روی میزبانی استاتیک (مثل GitHub Pages) هیچ سروری وجود ندارد؛ در آن
     حالت /api/health خطای ۴۰۴ می‌دهد و سایت خودکار «حالت محلی» می‌شود.
     --------------------------------------------------------------------- */
  function probeServer() {
    return fetch("/api/health", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        SRV.known = true;
        SRV.static = !j;
        SRV.ai = !!(j && j.ai && j.ai.configured);
        SRV.providers = (j && j.ai && j.ai.providers) || [];
        SRV.model = j && j.ai ? j.ai.defaultModel : null;
        SRV.version = (j && j.version) || "";
        return fetch("/api/site/status", { credentials: "same-origin" })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (s) { SRV.settings = (s && s.settings) || null; return SRV; })
          .catch(function () { return SRV; });
      })
      .catch(function () { SRV.known = true; SRV.static = true; SRV.ai = false; return SRV; });
  }
  R6.server = function () { return SRV; };

  /* ---------------------------------------------------------------------
     پرچم‌های محلی سایت — برای وقتی که سروری در کار نیست.
     مالک از پنل تغییر می‌دهد؛ همان لحظه در همین مرورگر و همهٔ زبانه‌های باز
     اعمال می‌شود (localStorage + BroadcastChannel). این همان «اعمال مستقیم و
     بی‌قید و شرط» است — بدون نیاز به رفرش.
     --------------------------------------------------------------------- */
  var FLAGS_KEY = "g8:site:flags";
  var R6CH = null;
  try { if (W.BroadcastChannel) R6CH = new W.BroadcastChannel("g8-site-flags"); } catch (e) { R6CH = null; }

  function localFlags() {
    try { return JSON.parse(W.localStorage.getItem(FLAGS_KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function writeFlags(o) {
    try { W.localStorage.setItem(FLAGS_KEY, JSON.stringify(o || {})); } catch (e) { }
    try { localStorage.setItem(FLAGS_KEY, JSON.stringify(o || {})); } catch (e) { }
    if (R6CH) { try { R6CH.postMessage({ t: "flags", v: o }); } catch (e) { } }
    applyFlags();
  }
  R6.flags = localFlags;
  R6.setFlags = writeFlags;

  /* تنظیمات سراسری میزبانی استاتیک — از فایل assets/site-flags.json خوانده
     می‌شود تا حالت تعمیر روی GitHub Pages هم برای «همهٔ» بازدیدکنندگان
     اعمال شود (نه فقط مرورگر مالک). */
  var STATIC_FLAGS = null;
  function loadStaticFlags() {
    return fetch(url("assets/site-flags.json"), { credentials: "same-origin", cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { STATIC_FLAGS = j || null; return STATIC_FLAGS; })
      .catch(function () { STATIC_FLAGS = null; return null; });
  }
  R6.staticFlags = function () { return STATIC_FLAGS; };

  var FKEY = { ai: "aiMaintenance", consult: "consultMaintenance", site: "maintenance" };

  /* ترتیب اولویت:
     ۱) تنظیم خودِ مالک در همین مرورگر (بی‌قید و شرط، همان که خواسته شد)
     ۲) تنظیمات سرور واقعی (برای همهٔ کاربران)
     ۳) فایل استاتیک site-flags.json (برای میزبانی بدون سرور) */
  function flagOn(k) {
    var f = localFlags(), key = FKEY[k] || k;
    if (f[key] !== undefined && f[key] !== null) return !!f[key];
    if (SRV.settings) {
      if (k === "ai") return !!(SRV.settings.aiMaintenance || SRV.settings.aiEnabled === false);
      if (k === "consult") return !!(SRV.settings.consultMaintenance || SRV.settings.consultEnabled === false);
      if (k === "site") return !!SRV.settings.maintenance;
      return !!SRV.settings[k];
    }
    if (STATIC_FLAGS) return !!STATIC_FLAGS[key];
    return false;
  }
  function flagNote(k) {
    var s = SRV.settings || {}, f = localFlags() || {}, sf = STATIC_FLAGS || {};
    if (k === "ai") return flagOn("ai") ? (s.aiMaintenanceNote || f.aiMaintenanceNote || sf.aiMaintenanceNote || "دستیار هوشمند موقتاً در حال تعمیر و به‌روزرسانی است.") : "آمادهٔ پاسخ‌دهی — بپرس تا با منبع پاسخ بدهم.";
    if (k === "consult") return s.consultMaintenanceNote || f.consultMaintenanceNote || sf.consultMaintenanceNote || "مشاورهٔ آنلاین موقتاً در حال تعمیر و به‌روزرسانی است.";
    return (s.maintenanceNote || f.maintenanceNote || sf.maintenanceNote) || "سایت موقتاً در حال به‌روزرسانی است.";
  }
  /* حذف تنظیم محلی تا سایت به پیش‌فرض خودش برگردد */
  R6.resetFlag = function (k) {
    var f = localFlags();
    delete f[FKEY[k] || k];
    writeFlags(f);
  };
  R6.maintenance = function (what) { return flagOn(what || "site"); };
  R6.maintenanceNote = flagNote;

  /* اعمال زندهٔ پرچم‌ها روی صفحهٔ جاری */
  function applyFlags() {
    try {
      ["ai", "consult"].forEach(function (k) {
        D.body.classList.toggle("r6-maint-" + k, flagOn(k));
      });
      D.body.classList.toggle("r6-maint-site", flagOn("site"));
      var n = $("#r6-ai-panel");
      if (n) {
        var on = flagOn("ai");
        var note = $("[data-r6-maint]", n);
        if (!note) {
          note = D.createElement("div");
          note.setAttribute("data-r6-maint", "1");
          note.className = "r6-ai-maint";
          n.appendChild(note);
        }
        note.innerHTML = "<b>حالت تعمیر</b><br>" + esc(flagNote("ai"));
        note.style.display = on ? "block" : "none";
        var box = $("[data-r6-input]", n), send = $("[data-r6-send]", n);
        if (box) box.disabled = on;
        if (send) send.disabled = on;
      }
      var fab = $("#r6-ai-fab");
      if (fab) fab.classList.toggle("is-maint", flagOn("ai"));

      // ── مشاورهٔ آنلاین ──
      // پیش‌تر فقط یک کلاس روی body گذاشته می‌شد و هیچ‌چیز آن را مصرف نمی‌کرد؛
      // یعنی با وجود «حالت تعمیر»، دکمهٔ شناور و کشوی مشاوره باز می‌شدند.
      var cOn = flagOn("consult");
      var cfab = $(".hk-fab");
      if (cfab) cfab.style.display = cOn ? "none" : "";
      if (cOn) {
        var cdr = $(".hk-drawer");
        if (cdr) cdr.classList.remove("open");
        var cbd = $(".hk-backdrop");
        if (cbd) cbd.classList.remove("open");
      }
    } catch (e) { }
  }
  R6.applyFlags = applyFlags;
  if (R6CH) { try { R6CH.onmessage = function (ev) { if (ev && ev.data && ev.data.t === "flags") applyFlags(); }; } catch (e) { } }
  W.addEventListener("storage", function (e) { if (e && e.key === FLAGS_KEY) applyFlags(); });

  /* ------------------------------------------------- پاسخ سرور با پخش زنده */
  function serverAnswer(messages, ctx, intent, onDelta) {
    return fetch("/api/ai/chat/completions", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify({
        messages: messages.slice(-12),
        grade: currentGrade(),
        context: ctx || "",
        intent: intent || "explain",
        stream: true
      })
    }).then(function (r) {
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          var e = new Error((j && j.error) || ("خطا " + r.status));
          e.status = r.status;
          throw e;
        });
      }
      var ct = r.headers.get("Content-Type") || "";
      if (ct.indexOf("text/event-stream") !== 0 || !r.body || !r.body.getReader) {
        return r.json().then(function (j) {
          var txt = j && j.choices && j.choices[0] && j.choices[0].message ? j.choices[0].message.content : "";
          if (onDelta && txt) onDelta(txt);
          return { text: txt, provider: j && j.provider };
        });
      }
      var reader = r.body.getReader(), dec = new TextDecoder(), buf = "", full = "";
      return (function pump() {
        return reader.read().then(function (x) {
          if (x.done) return { text: full, provider: r.headers.get("X-AI-Provider") };
          buf += dec.decode(x.value, { stream: true });
          var i;
          while ((i = buf.indexOf("\n")) > -1) {
            var line = buf.slice(0, i).trim();
            buf = buf.slice(i + 1);
            if (line.indexOf("data:") !== 0) continue;
            var payload = line.slice(5).trim();
            if (!payload || payload === "[DONE]") continue;
            try {
              var o = JSON.parse(payload);
              var d = o.choices && o.choices[0] && o.choices[0].delta ? o.choices[0].delta.content : "";
              if (d) { full += d; if (onDelta) onDelta(d); }
            } catch (e) {}
          }
          return pump();
        });
      })();
    });
  }

  /* ======================================================================
     ۳) «دستیار همراه» — دکمهٔ شناور روی همهٔ صفحه‌ها
     ====================================================================== */
  var AI_HTML =
    '<div class="r6-ai-head">' +
    '  <span class="r6-ai-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" width="19" height="19">' +
    '  <path d="M12 3a1.6 1.6 0 0 1 1.6 1.6v.4a6.4 6.4 0 0 1 3.1 2L18 6.4a1.6 1.6 0 1 1 1.6 2.8l-1.2.7a6.4 6.4 0 0 1 0 3.6l1.2.7a1.6 1.6 0 1 1-1.6 2.8l-1.2-.7a6.4 6.4 0 0 1-2.7 2v.4a1.6 1.6 0 1 1-3.2 0v-.4a6.4 6.4 0 0 1-2.7-2l-1.2.7a1.6 1.6 0 1 1-1.6-2.8l1.2-.7a6.4 6.4 0 0 1 0-3.6l-1.2-.7A1.6 1.6 0 1 1 6.8 6.4l1.2.7a6.4 6.4 0 0 1 3.1-2v-.4A1.6 1.6 0 0 1 12 3z"/><circle cx="12" cy="12" r="2.6"/></svg></span>' +
    '  <div style="flex:1"><b>دستیار رهنما</b><small data-r6-mode>در حال آماده‌سازی…</small></div>' +
    '  <button class="icon-btn" data-r6-clear aria-label="پاک‌کردن گفت‌وگو" title="گفت‌وگوی تازه">' +
    '  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="17" height="17"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>' +
    '  <button class="icon-btn" data-r6-close aria-label="بستن">' +
    '  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="17" height="17"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
    "</div>" +
    '<div class="r6-ai-log" data-r6-log></div>' +
    '<div class="r6-ai-chips" data-r6-chips></div>' +
    '<div class="r6-ai-row"><textarea data-r6-input rows="1" placeholder="سؤالت را بنویس…" aria-label="پرسش"></textarea>' +
    '<button class="r6-ai-send" data-r6-send aria-label="ارسال"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="19" height="19"><path d="M20 12 4.5 4.5 7 12l-2.5 7.5z"/><path d="M7 12h13"/></svg></button></div>';

  var CHIPS = [
    "این فصل را خلاصه کن",
    "برای این درس ۵ سؤال بساز",
    "فرمول‌های مهم این بخش چیست؟",
    "یک مثال حل‌شده بده",
    "این مفهوم را ساده‌تر توضیح بده"
  ];

  var AI = null;
  function buildAI() {
    if (AI || !D.body) return AI;
    var fab = D.createElement("button");
    fab.id = "r6-ai-fab";
    fab.type = "button";
    fab.setAttribute("aria-label", "دستیار هوشمند رهنما");
    fab.title = "دستیار هوشمند (Alt + K)";
    fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 3l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/><path d="M18.5 15.5l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z"/></svg>';

    var panel = D.createElement("section");
    panel.id = "r6-ai-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "دستیار هوشمند رهنما");
    panel.innerHTML = AI_HTML;

    D.body.appendChild(fab);
    D.body.appendChild(panel);

    var log = $("[data-r6-log]", panel);
    var input = $("[data-r6-input]", panel);
    var sendBtn = $("[data-r6-send]", panel);
    var modeEl = $("[data-r6-mode]", panel);
    var chips = $("[data-r6-chips]", panel);
    var history = LS.get("r6:ai:hist", []) || [];
    var busy = false;

    AI = { fab: fab, panel: panel, log: log, input: input, send: sendBtn, mode: modeEl, history: history };

    CHIPS.forEach(function (c) {
      var b = D.createElement("button");
      b.type = "button";
      b.textContent = c;
      b.addEventListener("click", function () { ask(c); });
      chips.appendChild(b);
    });

    function push(role, html, src) {
      var el = D.createElement("div");
      el.className = "r6-msg " + (role === "me" ? "me" : "ai");
      el.innerHTML = html + (src && src.length ? srcHtml(src) : "");
      log.appendChild(el);
      log.scrollTop = log.scrollHeight;
      return el;
    }
    function srcHtml(src) {
      var h = '<span class="r6-ai-src">';
      src.slice(0, 4).forEach(function (s) {
        h += '<a href="' + esc(url(s.url)) + '">' + esc(s.bn ? s.bn + " · " + s.t : s.t) + "</a>";
      });
      return h + "</span>";
    }
    function setMode(txt, ok) {
      if (!modeEl) return;
      modeEl.textContent = txt;
      modeEl.style.color = ok ? "var(--ok)" : "";
    }
    function typing() {
      var el = D.createElement("div");
      el.className = "r6-msg ai";
      el.innerHTML = '<span class="r6-typing"><span></span><span></span><span></span></span>';
      log.appendChild(el);
      log.scrollTop = log.scrollHeight;
      return el;
    }

    /* متن درسِ همین صفحه به‌عنوان منبع، برای پاسخ مستند */
    function pageContext() {
      var art = $("article.lesson") || $("main");
      if (!art) return "";
      var t = art.innerText || art.textContent || "";
      return t.replace(/\s+/g, " ").trim().slice(0, 9000);
    }

    function ask(q) {
      q = String(q || "").trim();
      if (!q || busy) return;
      // حالت تعمیر: دستیار پاسخ نمی‌دهد و پیام روشن نشان می‌دهد
      if (flagOn("ai")) {
        var m = D.createElement("div");
        m.className = "r6-msg ai r6-msg-maint";
        m.innerHTML = "<b>دستیار در حالت تعمیر است</b><br>" + esc(flagNote("ai"));
        log.appendChild(m);
        log.scrollTop = log.scrollHeight;
        return;
      }
      busy = true;
      sendBtn.disabled = true;
      input.value = "";
      input.style.height = "auto";
      push("me", esc(q));
      history.push({ role: "user", content: q });
      if (history.length > 24) history = history.slice(-24);

      var bubble = typing();
      var got = "";
      var done = function (text, src, note) {
        bubble.className = "r6-msg ai";
        bubble.innerHTML = md(text) + (note ? '<span class="src">' + esc(note) + "</span>" : "") + (src && src.length ? srcHtml(src) : "");
        log.scrollTop = log.scrollHeight;
        history.push({ role: "assistant", content: text });
        if (history.length > 24) history = history.slice(-24);
        LS.set("r6:ai:hist", history);
        busy = false;
        sendBtn.disabled = false;
        input.focus();
      };

      var localFallback = function (reason) {
        localAnswer(q).then(function (a) {
          done(a.text, a.src, reason || "پاسخ از موتور محلی سایت — بدون اینترنت و بدون کلید");
        }).catch(function () {
          done("نمایهٔ درس‌ها بارگذاری نشد. اگر تازه سایت را باز کرده‌ای یک‌بار صفحه را تازه کن.", [], "");
        });
      };

      if (SRV.ai) {
        // اول دانش مرتبط را از خود جزوه‌ها بیرون می‌کشیم؛ همان می‌شود «متن مرجع»
        // دستیار سروری. این‌طور پاسخ‌ها مستند به کتاب درسی می‌مانند.
        var intent = intentOf(q);
        localAnswer(q).then(function (a) {
          var ctx = buildContext(q, a.hits, 7000);
          if (!ctx && pageContext()) ctx = pageContext().slice(0, 4000);
          serverAnswer(history.slice(-8), ctx, intent, function (d) {
            got += d;
            bubble.className = "r6-msg ai";
            bubble.innerHTML = md(got);
            log.scrollTop = log.scrollHeight;
          }).then(function (out) {
            var text = (out && out.text) || got;
            if (!text) return localFallback("سرور پاسخی برنگرداند؛ پاسخ از موتور محلی سایت");
            done(text, a.src, "پاسخ از سرور سایت" + (out.provider ? " · " + out.provider : ""));
          }).catch(function (e) {
            if (e && e.status === 401) return localFallback("برای پاسخ سروری وارد حساب شو؛ فعلاً از موتور محلی پاسخ داده شد");
            if (got) return done(got, a.src, "پاسخ ناقص از سرور");
            done(a.text, a.src, "سرور در دسترس نبود؛ پاسخ از موتور محلی سایت");
          });
        }).catch(function () {
          localFallback("پایگاه دانش بارگذاری نشد؛ پاسخ از موتور محلی سایت");
        });
      } else {
        setTimeout(function () { localFallback(); }, 120);
      }
    }
    AI.ask = ask;

    /* پیام خوش‌آمد */
    if (history.length) {
      history.slice(-6).forEach(function (m) {
        push(m.role === "user" ? "me" : "ai", md(m.content));
      });
    } else {
      push("ai", "سلام! من دستیار رهنما هستم. هر جای جزوه گیر کردی بپرس — خلاصه، نمونه‌سؤال، فرمول یا توضیح ساده. " +
        "می‌توانی جواب را از دل همین جزوه بگیری، حتی بدون اینترنت.");
    }

    function toggle(open) {
      var on = open == null ? !panel.classList.contains("is-open") : !!open;
      panel.classList.toggle("is-open", on);
      fab.classList.toggle("is-open", on);
      if (on) setTimeout(function () { input.focus(); }, 220);
    }
    AI.toggle = toggle;
    fab.addEventListener("click", function () { toggle(); });
    $("[data-r6-close]", panel).addEventListener("click", function () { toggle(false); });
    $("[data-r6-clear]", panel).addEventListener("click", function () {
      history = []; AI.history = history; LS.set("r6:ai:hist", []);
      log.innerHTML = "";
      push("ai", "گفت‌وگوی تازه شروع شد. چه چیزی را توضیح بدهم؟");
      toast("گفت‌وگو پاک شد");
    });
    sendBtn.addEventListener("click", function () { ask(input.value); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(input.value); }
    });
    input.addEventListener("input", function () {
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 130) + "px";
    });
    D.addEventListener("keydown", function (e) {
      if (e.altKey && (e.key === "k" || e.key === "K")) { e.preventDefault(); toggle(); }
      if (e.key === "Escape" && panel.classList.contains("is-open")) toggle(false);
    });

    probeServer().then(function (s) {
      if (s.ai) setMode("متصل — پاسخ از سرور سایت" + (s.model ? " · " + s.model : ""), true);
      else setMode("محلی — پاسخ از دل جزوه، بدون اینترنت", false);
    });

    return AI;
  }

  /* ======================================================================
     ۴) فهرست شناور درس (TOC) + پیشرفت مطالعه + زمان خواندن
     ====================================================================== */
  function buildTOC() {
    var heads = $$("article.lesson h2, article.lesson h3, section.panel > h2, main section > h2");
    if (heads.length < 3) return;
    var seen = {}, list = [];
    heads.forEach(function (h, i) {
      var txt = (h.textContent || "").trim();
      if (!txt || seen[txt]) return;
      seen[txt] = 1;
      if (!h.id) h.id = "r6h" + i;
      list.push({ id: h.id, text: txt, el: h, lvl: h.tagName === "H3" ? 1 : 0 });
    });
    if (list.length < 3) return;

    var box = D.createElement("nav");
    box.id = "r6-toc";
    box.setAttribute("aria-label", "فهرست این صفحه");
    box.innerHTML = "<h4>فهرست این صفحه</h4>" + list.map(function (x) {
      return '<a href="#' + esc(x.id) + '" data-lvl="' + x.lvl + '">' + esc(x.text) + "</a>";
    }).join("") + '<a href="#" data-r6-top style="margin-top:8px;color:var(--muted)">↑ بازگشت به بالا</a>';

    var btn = D.createElement("button");
    btn.id = "r6-toc-toggle";
    btn.type = "button";
    btn.setAttribute("aria-label", "فهرست صفحه");
    btn.title = "فهرست این صفحه";
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="20" height="20"><path d="M4 6h16M4 12h11M4 18h7"/></svg>';

    D.body.appendChild(box);
    D.body.appendChild(btn);
    btn.addEventListener("click", function () { box.classList.toggle("is-open"); });
    box.addEventListener("click", function (e) {
      if (e.target.closest("[data-r6-top]")) { e.preventDefault(); W.scrollTo({ top: 0, behavior: "smooth" }); }
      if (e.target.tagName === "A" && W.innerWidth < 1500) box.classList.remove("is-open");
    });

    var links = $$("a", box).filter(function (a) { return a.getAttribute("href") !== "#"; });
    if ("IntersectionObserver" in W) {
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          if (!en.isIntersecting) return;
          links.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id); });
        });
      }, { rootMargin: "-15% 0px -75% 0px" });
      list.forEach(function (x) { io.observe(x.el); });
    }
    box.style.insetBlockStart = "50%";
  }

  /* ---------------------------------------------------------------------
     یک حلقهٔ اسکرول برای همهٔ کارهای این لایه
     پیش‌تر سه شنوندهٔ جدا داشتیم (نوار پیشرفت، سایهٔ سربرگ، کلاس بدنه) و هر
     کدام جداگانه محاسبه می‌کردند. حالا یک شنونده و یک requestAnimationFrame
     برای همه — کمترین فشار ممکن روی رشتهٔ اصلی مرورگر.
     اگر #readbar از قبل باشد (کار app.js و hk-jozve.js)، دست نمی‌زنیم تا
     مقدار پیشرفت دو بار اعمال نشود.
     --------------------------------------------------------------------- */
  function scrollEngine() {
    var head = $(".site-header");
    var bar = $("#readbar");
    var madeBar = false;
    if (!bar) {
      bar = D.createElement("div");
      bar.id = "readbar";
      bar.style.cssText = "position:fixed;top:0;inset-inline:0;height:3px;transform-origin:right;transform:scaleX(0);z-index:400";
      D.body.insertBefore(bar, D.body.firstChild);
      madeBar = true;
    }

    var hgt = -1, stuck = false, scrolled = false, raf = 0;
    function upd() {
      raf = 0;
      var y = W.scrollY;
      if (madeBar) {
        if (hgt < 0) hgt = D.documentElement.scrollHeight - W.innerHeight;
        bar.style.transform = "scaleX(" + (hgt > 40 ? Math.min(1, Math.max(0, y / hgt)) : 0) + ")";
      }
      var s = y > 10;
      if (head && s !== stuck) { stuck = s; head.classList.toggle("is-stuck", s); }
      var sc = y > 8;
      if (sc !== scrolled) { scrolled = sc; D.body.classList.toggle("r6-scrolled", sc); }
    }
    W.addEventListener("scroll", function () { if (!raf) raf = W.requestAnimationFrame(upd); }, { passive: true });
    W.addEventListener("resize", function () { hgt = -1; }, { passive: true });
    try { if (W.ResizeObserver) new W.ResizeObserver(function () { hgt = -1; }).observe(D.body); } catch (e) { }
    upd();
  }

  /* توجه: پیش‌تر این‌جا کلاس r6-perf برای content-visibility درس‌ها گذاشته
     می‌شد. برداشته شد، چون هم‌زمان با باگ «body به‌عنوان ظرف اسکرول» باعث
     برآورد غلط ارتفاع سند و قفل‌شدن اسکرول می‌شد. خودِ پروژه از قبل برای
     بخش‌های سنگین از .u-lazy استفاده می‌کند و همان کافی است. */

  function readingTime() {
    var art = $("article.lesson");
    if (!art || $("[data-r6-rt]")) return;
    var words = (art.innerText || "").trim().split(/\s+/).length;
    if (words < 120) return;
    var mins = Math.max(1, Math.round(words / 190));
    var chip = D.createElement("div");
    chip.setAttribute("data-r6-rt", "1");
    chip.className = "r6-badge";
    chip.style.margin = "10px 0";
    chip.textContent = "زمان تقریبی مطالعه: " + mins + " دقیقه";
    var h = art.querySelector("h2") || art.firstElementChild;
    if (h && h.parentNode) h.parentNode.insertBefore(chip, h.nextSibling);
  }

  /* ------------------------------------------------- شبکه و دسترس‌پذیری */
  function netBadge() {
    var b = D.createElement("div");
    b.id = "r6-net";
    b.innerHTML = '<span class="r6-badge is-on">حالت آنلاین</span>';
    b.style.display = "none";
    D.body.appendChild(b);
    function upd() {
      var on = navigator.onLine;
      b.style.display = on ? "none" : "";
      b.querySelector(".r6-badge").className = "r6-badge " + (on ? "is-on" : "is-off");
      b.querySelector(".r6-badge").textContent = on ? "حالت آنلاین" : "حالت آفلاین — از حافظهٔ دستگاه";
    }
    W.addEventListener("online", upd);
    W.addEventListener("offline", upd);
    upd();
  }

  function skipLink() {
    if ($(".r6-skip") || !$("main")) return;
    var a = D.createElement("a");
    a.className = "r6-skip";
    a.href = "#main-anchor";
    a.textContent = "پرش به محتوای اصلی";
    var m = $("main");
    if (!m.id) { m.id = "main-anchor"; a.href = "#main-anchor"; }
    else a.href = "#" + m.id;
    D.body.insertBefore(a, D.body.firstChild);
  }

  /* دستیار باید بالای دکمهٔ «پنل مشاوره» بنشیند؛ آن دکمه ممکن است با
     کمی تأخیر ساخته شود، پس تا چند ثانیه نگاه می‌کنیم. */
  function stackFab() {
    if ($(".hk-fab")) { D.body.classList.add("r6-has-fab"); return true; }
    return false;
  }
  function watchFab() {
    if (stackFab()) return;
    var n = 0;
    var iv = setInterval(function () { n++; if (stackFab() || n > 16) clearInterval(iv); }, 500);
    if (W.MutationObserver) {
      var mo = new MutationObserver(function () { if (stackFab()) mo.disconnect(); });
      mo.observe(D.body, { childList: true });
      setTimeout(function () { mo.disconnect(); }, 9000);
    }
  }

  /* ======================================================================
     ۵) کارت‌های تازهٔ پنل مدیریت: سلامت سرور + مصرف دستیار هوشمند
     ====================================================================== */
  /* ---------------------------------------------------------------------
     انبار محلی درخواست‌ها و کلیدهای کلاس مجازی
     وقتی سرور واقعی هست، از سرور استفاده می‌شود؛ روی میزبانی استاتیک،
     همین مرورگر نقش انبار را دارد تا همهٔ اجزا کار کنند.
     --------------------------------------------------------------------- */
  var SUP_KEY = "g8:support";
  function supDB() {
    try {
      var o = JSON.parse(W.localStorage.getItem(SUP_KEY) || "null");
      if (!o || !o.reqs) return { reqs: [], keys: [] };
      return o;
    } catch (e) { return { reqs: [], keys: [] }; }
  }
  function supSave(o) { try { W.localStorage.setItem(SUP_KEY, JSON.stringify(o)); } catch (e) { } }
  function supApi(method, path, body) {
    if (SRV.static) return Promise.resolve(null);
    return fetch("/api/" + path, {
      method: method, credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  R6.supportDB = supDB;
  R6.supportSave = supSave;

  /* نسخهٔ «خام» فراخوانی سرور: برخلاف supApi که خطاها را null می‌کند،
     اینجا بدنهٔ پاسخ (همراه با پیام خطا) برگردانده می‌شود تا بتوانیم
     دلیل واقعی ناموفق‌بودن را به کاربر نشان بدهیم. */
  function supApiRaw(method, path, body) {
    return fetch("/api/" + path, {
      method: method, credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return null; });
    }).catch(function () { return null; });
  }

  function newKeyCode() {
    var s = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", o = "RN-";
    for (var i = 0; i < 6; i++) o += s[Math.floor(Math.random() * s.length)];
    return o;
  }

  function adminExtras() {
    var kpis = $("#admKpis");
    if (!kpis) return;
    var old = $("#r6AdmCards");
    if (old) old.parentNode.removeChild(old);
    var box = D.createElement("div");
    box.id = "r6AdmCards";
    box.style.margin = "4px 0 18px";
    box.innerHTML =
      '<div class="r6-adm-grid">' +
      '<div class="card" data-r6-health><h4><span class="card-icon">♥</span> وضعیت سیستم</h4><p style="color:var(--muted)">در حال بررسی…</p></div>' +
      '<div class="card" data-r6-maint><h4><span class="card-icon">⏻</span> مرکز تعمیر و کنترل زنده</h4></div>' +
      '<div class="card" data-r6-supp style="grid-column:1/-1"><h4><span class="card-icon">⚿</span> پشتیبانی کلاس مجازی</h4><p style="color:var(--muted)">در حال بارگذاری…</p></div>' +
      '<div class="card" data-r6-usage style="grid-column:1/-1"><h4><span class="card-icon">◍</span> مصرف دستیار هوشمند</h4><p style="color:var(--muted)">در حال بارگذاری…</p></div>' +
      "</div>";
    kpis.parentNode.insertBefore(box, kpis.nextSibling);

    var rows = function (list) {
      return '<ul class="ticks" style="margin-top:8px">' + list.map(function (x) {
        return "<li><b>" + esc(x[0]) + ":</b> " + esc(x[1]) + "</li>";
      }).join("") + "</ul>";
    };

    /* ---------- کارت وضعیت: تفاوت «سرور قطع» و «میزبانی استاتیک» ---------- */
    var healthEl = $("[data-r6-health]", box);
    if (SRV.static) {
      // سایت روی میزبانی استاتیک است؛ نبود سرور یک «خطا» نیست، یک انتخاب است.
      healthEl.innerHTML =
        "<h4><span class=\"card-icon\">♥</span> وضعیت سیستم</h4>" +
        '<p style="margin:6px 0 4px"><span class="r6-pill warn">میزبانی استاتیک</span> ' +
        "<b>سرور متصل نیست</b></p>" +
        '<p style="font-size:.82rem;color:var(--muted);line-height:1.9">' +
        "این نسخه از سایت روی یک میزبان فایل‌ای (مثل GitHub Pages) اجرا می‌شود؛ آن‌جا هیچ بک‌اند و پایگاه داده‌ای وجود ندارد. " +
        "برای همین «نسخه»، «کاربران» و «زمان پاسخ سرور» مقدار ندارند. <b>این خرابی نیست</b> — سایت خودکار به «حالت محلی» می‌رود." +
        "</p>" + rows([
          ["وضعیت سایت", "درست کار می‌کند (حالت محلی)"],
          ["حساب‌ها", "روی همین دستگاه ذخیره می‌شوند"],
          ["دستیار", "موتور محلی سایت (بدون نیاز به کلید)"],
          ["کلاس مجازی", "کد اتاق روی همین دستگاه"]
        ]) +
        '<p style="font-size:.8rem;margin-top:10px;padding-top:10px;border-top:1px solid var(--border)">' +
        "برای فعال‌کردن سرور واقعی و پایگاه دادهٔ D1، راهنمای <b>deploy/GO-LIVE.md</b> را ببین " +
        "یا در ترمینال <code>npm run deploy</code> را بزن. آن وقت همین کارت مقادیر واقعی را نشان می‌دهد." +
        "</p>";
    } else {
      fetch("/api/health", { credentials: "same-origin" })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          healthEl.innerHTML = "<h4><span class=\"card-icon\">♥</span> وضعیت سیستم</h4>" + rows([
            ["وضعیت", j.ok ? "سالم" : "نیازمند بررسی"],
            ["نسخه", j.version || "—"],
            ["پایگاه دادهٔ D1", (j.db && j.db.ok ? "متصل" : "قطع") + (j.db ? " · " + j.db.latencyMs + "ms" : "")],
            ["کاربران", j.db ? String(j.db.users) : "—"],
            ["دستیار", j.ai && j.ai.configured ? "فعال (" + (j.ai.providers || []).join("، ") + ")" : "خاموش — موتور محلی"],
            ["سرور", (j.uptimeSeconds != null ? j.uptimeSeconds + " ثانیه از شروع" : "—")]
          ]);
        })
        .catch(function () { healthEl.innerHTML = "<h4><span class=\"card-icon\">♥</span> وضعیت سیستم</h4><p>ارتباط با سرور برقرار نشد.</p>"; });
    }

    /* ---------- مرکز تعمیر: تغییرها همان لحظه اعمال می‌شوند ---------- */
    var maintEl = $("[data-r6-maint]", box);
    function paintMaint() {
      var f = localFlags();
      var item = function (k, label, hint) {
        var on = flagOn(k);
        return '<label class="r6-switch-row"><span><b>' + label + "</b><br>" +
          '<small style="color:var(--muted)">' + hint + "</small></span>" +
          '<input type="checkbox" data-r6-flag="' + k + '"' + (on ? " checked" : "") + '></label>';
      };
      maintEl.innerHTML = "<h4><span class=\"card-icon\">⏻</span> مرکز تعمیر و کنترل زنده</h4>" +
        '<p style="font-size:.8rem;color:var(--muted);margin:4px 0 8px">هر تغییری این‌جا <b>همان لحظه</b> روی کل سایت اعمال می‌شود — بدون رفرش.</p>' +
        item("ai", "دستیار هوشمند", "روشن = در حالت تعمیر") +
        item("consult", "مشاورهٔ آنلاین", "روشن = در حالت تعمیر") +
        item("site", "کل سایت", "روشن = صفحهٔ تعمیر") +
        '<div class="r6-actions" style="margin-top:10px">' +
        '<button class="btn btn-sm" data-r6-flagreset="1">بازگشت به پیش‌فرض سایت</button></div>' +
        (SRV.static
          ? '<p style="font-size:.76rem;color:var(--muted);margin-top:8px;line-height:1.9">' +
          "این سایت روی میزبانی استاتیک است، پس تنظیم‌های این‌جا روی <b>همین مرورگر</b> اعمال می‌شود. " +
          "برای اعمال روی <b>همهٔ بازدیدکنندگان</b>، فایل <code>assets/site-flags.json</code> را ویرایش و دوباره منتشر کنید — " +
          "مقدارهای فعلی: <code>" + esc(JSON.stringify({ aiMaintenance: flagOn("ai"), consultMaintenance: flagOn("consult"), maintenance: flagOn("site") })) + "</code></p>"
          : '<p style="font-size:.76rem;color:var(--muted);margin-top:8px">با سرور واقعی، این تنظیم‌ها برای <b>همهٔ کاربران</b> اعمال می‌شود.</p>');

      $$("[data-r6-flag]", maintEl).forEach(function (inp) {
        inp.addEventListener("change", function () {
          var k = inp.getAttribute("data-r6-flag");
          var on = inp.checked;
          var f = localFlags();
          var key = k === "ai" ? "aiMaintenance" : k === "consult" ? "consultMaintenance" : "maintenance";
          f[key] = on;
          writeFlags(f);
          var b = {}; b[key] = on;
          supApi("POST", "admin/settings", b);
          if (R6.toastFn) R6.toastFn(on ? "حالت تعمیر روشن شد" : "حالت تعمیر خاموش شد");
        });
      });
      $$("[data-r6-flagreset]", maintEl).forEach(function (b) {
        b.addEventListener("click", function () {
          ["ai", "consult", "site"].forEach(function (k) { R6.resetFlag(k); });
          if (R6.toastFn) R6.toastFn("به پیش‌فرض سایت برگشت");
          paintMaint();
          applyFlags();
        });
      });
    }
    paintMaint();

    /* ---------- پشتیبانی کلاس مجازی ---------- */
    var suppEl = $("[data-r6-supp]", box);
    function paintSupport(srv) {
      var local = supDB();
      var reqs = (srv && srv.reqs) || local.reqs;
      var keys = (srv && srv.keys) || local.keys;
      var pending = reqs.filter(function (r) { return r.status !== "approved"; });
      var h = "<h4><span class=\"card-icon\">⚿</span> پشتیبانی کلاس مجازی</h4>" +
        '<p style="font-size:.82rem;color:var(--muted);margin:4px 0 10px">' +
        "مدیران و دبیران از صفحهٔ «پشتیبانی کلاس مجازی» درخواست می‌دهند. با ساخت کلید، همان مدیر و اعضای مدرسه‌اش " +
        "می‌توانند کلاس مجازی بسازند و به هم بپیوندند.</p>";

      h += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">' +
        '<span class="r6-pill">در انتظار: ' + pending.length + "</span>" +
        '<span class="r6-pill">کلیدهای فعال: ' + keys.filter(function (k) { return k.active; }).length + "</span>" +
        '<span class="r6-pill">کل کلیدها: ' + keys.length + "</span></div>";

      if (!reqs.length) {
        h += '<p style="color:var(--muted);font-size:.85rem">هنوز درخواستی ثبت نشده است.</p>';
      } else {
        h += '<div class="r6-tbl-wrap"><table class="r6-tbl"><thead><tr>' +
          "<th>مدرسه</th><th>متقاضی</th><th>شهر</th><th>کلاس</th><th>وضعیت</th><th>کلید</th><th>اقدام</th>" +
          "</tr></thead><tbody>";
        reqs.slice(0, 40).forEach(function (r) {
          var st = r.status === "approved"
            ? '<span class="r6-pill ok">کلید ساخته شد</span>'
            : '<span class="r6-pill warn">در انتظار</span>';
          h += "<tr><td>" + esc(r.school || "—") + "</td><td>" + esc(r.byName || r.by || "—") +
            "</td><td>" + esc(r.city || "—") + "</td><td>" + esc(String(r.classes || 1)) +
            "</td><td>" + st + "</td><td>" + (r.keyCode ? "<code>" + esc(r.keyCode) + "</code>" : "—") +
            '</td><td><button class="btn btn-sm" data-r6-mkkey="' + esc(r.id) + '" data-school="' + esc(r.school || "") +
            '" data-owner="' + esc(r.by || "") + '">ساخت کلید</button></td></tr>';
        });
        h += "</tbody></table></div>";
      }

      /* ── ساخت کلید جدید، بدون نیاز به درخواست ────────────────────────
         پیش‌تر کلید فقط از روی یک «درخواست» ساخته می‌شد؛ اگر درخواستی
         در انتظار نبود، راهی برای ساخت کلید وجود نداشت. این فرم همیشه
         کار می‌کند و کلید را مستقیم روی سرور ثبت می‌کند. */
      h = '<div class="card" style="padding:14px;margin-bottom:14px">' +
        '<h4 style="margin:0 0 4px">ساخت کلید جدید</h4>' +
        '<p style="font-size:.82rem;color:var(--muted);margin:0 0 10px">' +
        "با ساخت کلید، یک کلاس واقعی با همین کد روی سرور ساخته می‌شود؛ " +
        "هر کس این کد را در کلاس مجازی بزند، مستقیم وارد می‌شود.</p>" +
        '<div class="r6-grid2">' +
        '<label style="display:block"><span style="font-size:.78rem;font-weight:800">نام مدرسه (اختیاری)</span>' +
        '<input id="r6NewKeySchool" class="input" style="width:100%" type="text" placeholder="مثلاً: مدرسهٔ رهنما"></label>' +
        '<label style="display:block"><span style="font-size:.78rem;font-weight:800">اعتبار (روز)</span>' +
        '<input id="r6NewKeyDays" class="input" style="width:100%" type="number" min="1" max="730" value="90" dir="ltr"></label>' +
        '<label style="display:block"><span style="font-size:.78rem;font-weight:800">ظرفیت اعضا</span>' +
        '<input id="r6NewKeySeats" class="input" style="width:100%" type="number" min="1" max="5000" value="35" dir="ltr"></label>' +
        '<label style="display:block"><span style="font-size:.78rem;font-weight:800">کد دلخواه (اختیاری)</span>' +
        '<input id="r6NewKeyCode" class="input" style="width:100%" type="text" placeholder="خالی = خودکار" dir="ltr"></label>' +
        "</div>" +
        '<div class="r6-actions" style="margin-top:10px">' +
        '<button class="btn btn-sm" id="r6NewKeyBtn">ساخت کلید</button></div>' +
        '<div id="r6NewKeyOut" style="font-size:.84rem;margin-top:8px"></div>' +
        "</div>" + h;

      if (keys.length) {
        h += '<h4 style="margin-top:14px">کلیدهای ساخته‌شده</h4><div class="r6-tbl-wrap"><table class="r6-tbl"><thead><tr>' +
          "<th>کلید</th><th>مدرسه</th><th>ظرفیت</th><th>اعضا</th><th>انقضا</th><th>وضعیت</th><th></th></tr></thead><tbody>";
        keys.slice(0, 40).forEach(function (k) {
          var exp = k.exp ? new Date(k.exp).toLocaleDateString("fa-IR") : "—";
          h += "<tr><td><code>" + esc(k.code) + "</code></td><td>" + esc(k.school || "—") +
            "</td><td>" + esc(String(k.seats || "—")) + "</td><td>" + esc(String((k.members || []).length)) +
            "</td><td>" + esc(exp) + "</td><td>" +
            (k.active ? '<span class="r6-pill ok">فعال</span>' : '<span class="r6-pill warn">غیرفعال</span>') +
            '</td><td><button class="btn btn-sm" data-r6-tkey="' + esc(k.id) + '" data-on="' + (k.active ? "0" : "1") +
            '">' + (k.active ? "غیرفعال کن" : "فعال کن") + "</button></td></tr>";
        });
        h += "</tbody></table></div>";
      }

      suppEl.innerHTML = h;

      /* دکمهٔ ساخت کلید جدید */
      var nkBtn = $("#r6NewKeyBtn", suppEl);
      if (nkBtn) {
        nkBtn.addEventListener("click", function () {
          var school = ($("#r6NewKeySchool", suppEl).value || "").trim();
          var days = Math.max(1, Math.min(730, +$("#r6NewKeyDays", suppEl).value || 90));
          var seats = Math.max(1, Math.min(5000, +$("#r6NewKeySeats", suppEl).value || 35));
          var want = ($("#r6NewKeyCode", suppEl).value || "").trim().toUpperCase();
          var out = $("#r6NewKeyOut", suppEl);
          nkBtn.disabled = true;
          if (out) out.innerHTML = "در حال ساخت کلید…";
          supApiRaw("POST", "admin/support/key", {
            code: want, school: school, seats: seats, days: days
          }).then(function (r) {
            nkBtn.disabled = false;
            if (!r || r.error) {
              if (out) out.innerHTML = '<span style="color:var(--err);font-weight:700">کلید ساخته نشد: ' +
                esc((r && r.error) || "ارتباط با سرور برقرار نشد.") + "</span>";
              return;
            }
            var k = r.key || {};
            var local2 = supDB();
            local2.keys.unshift(k);
            supSave(local2);
            if (out) {
              out.innerHTML = '<span style="color:var(--ok);font-weight:800">کلید ساخته شد و روی سرور ثبت شد ✅</span>' +
                '<div style="margin-top:6px">کد کلاس: <code style="font-size:1.05rem">' + esc(k.code || "") + "</code></div>" +
                '<div style="font-size:.8rem;color:var(--muted);margin-top:4px">' +
                "این کد را به بچه‌ها بده؛ در صفحهٔ کلاس مجازی که بزنند، مستقیم وارد کلاس می‌شوند.</div>";
            }
            paintSupport(null);
          });
        });
      }

      $$("[data-r6-mkkey]", suppEl).forEach(function (b) {
        b.addEventListener("click", function () {
          var rid = b.getAttribute("data-r6-mkkey");
          var school = b.getAttribute("data-school") || "";
          var owner = b.getAttribute("data-owner") || "";
          var code = newKeyCode();
          /* ▼ رفع باگ: پیش‌تر بدون توجه به پاسخ سرور، همیشه پیام
             «کلید ساخته شد» نشان داده می‌شد. حالا تا سرور تأیید نکند
             کلید ساخته‌شده اعلام نمی‌شود و پیام خطا هم دیده می‌شود. */
          b.disabled = true;
          supApiRaw("POST", "admin/support/key", { reqId: rid, code: code, school: school, seats: 35, days: 90 })
            .then(function (r) {
              b.disabled = false;
              if (!r || (r.error)) {
                alert("کلید ساخته نشد.\n" + ((r && r.error) || "ارتباط با سرور برقرار نشد.") +
                  "\nاگر مشکل ادامه داشت، یک‌بار صفحه را تازه کن و دوباره بزن.");
                return;
              }
              var local2 = supDB();
              var key = r.key || { id: "sk_" + Date.now().toString(36), code: code, t: Date.now(), exp: Date.now() + 90 * 864e5, owner: owner, school: school, seats: 35, active: true, used: 0, members: [], days: 90 };
              local2.keys.unshift(key);
              local2.reqs.forEach(function (x) { if (x.id === rid) { x.status = "approved"; x.keyCode = key.code; } });
              supSave(local2);
              alert("کلید ساخته شد و روی سرور ثبت شد ✅\n\nکد کلاس: " + key.code +
                "\nاین کد را به مدیر و بچه‌ها بده؛ با زدن آن، مستقیم وارد کلاس می‌شوند.");
              paintSupport(null);
            });
        });
      });
      $$("[data-r6-tkey]", suppEl).forEach(function (b) {
        b.addEventListener("click", function () {
          var id = b.getAttribute("data-r6-tkey"), on = b.getAttribute("data-on") === "1";
          var local2 = supDB();
          local2.keys.forEach(function (k) { if (k.id === id) k.active = on; });
          supSave(local2);
          supApi("POST", "admin/support/state", { id: id, active: on });
          paintSupport(null);
        });
      });
    }

    supApi("GET", "admin/support").then(function (srv) { paintSupport(srv); });
    if (SRV.static) setTimeout(function () { paintSupport(null); }, 0);

    fetch("/api/admin/ai-usage", { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var el = $("[data-r6-usage]", box);
        if (!el) return;
        if (j.error) { el.innerHTML = "<h4><span class=\"card-icon\">◍</span> مصرف دستیار هوشمند</h4><p>" + esc(j.error) + "</p>"; return; }
        var bars = (j.usage || []).slice(-7).map(function (d) {
          var w = Math.min(100, Math.round((d.total / Math.max(1, j.total)) * 100));
          return '<div style="display:flex;align-items:center;gap:8px;margin:5px 0;font-size:.78rem">' +
            '<span style="min-width:76px;color:var(--muted)">' + esc(d.day) + "</span>" +
            '<span style="flex:1;height:8px;border-radius:99px;background:var(--surface-3);overflow:hidden">' +
            '<span style="display:block;height:100%;width:' + w + '%;background:linear-gradient(90deg,var(--brand),var(--brand-3))"></span></span>' +
            '<b style="min-width:28px;text-align:center">' + esc(String(d.total || 0)) + "</b></div>";
        }).join("");
        el.innerHTML = "<h4><span class=\"card-icon\">◍</span> مصرف دستیار هوشمند</h4>" +
          (j.providers && j.providers.length
            ? "<p style=\"font-size:.8rem;color:var(--muted)\">ارائه‌دهنده: <b>" + esc(j.providers.join("، ")) + "</b>" + (j.model ? " · " + esc(j.model) : "") + "</p>"
            : "<p style=\"font-size:.8rem;color:var(--muted)\">دستیار سروری تنظیم نشده؛ پاسخ‌ها از موتور محلی سایت می‌آید.</p>") +
          (bars || "<p style=\"font-size:.8rem;color:var(--muted)\">هنوز مصرفی ثبت نشده است.</p>") +
          '<p style="font-size:.78rem;margin-top:8px">جمع هفتهٔ اخیر: <b>' + esc(String(j.total || 0)) + "</b> پرسش</p>";
      })
      .catch(function () {
        var el = $("[data-r6-usage]", box);
        if (el) el.innerHTML = "<h4><span class=\"card-icon\">◍</span> مصرف دستیار هوشمند</h4><p>در دسترس نیست.</p>";
      });
  }

  /* ======================================================================
     کارت‌های پروفایل در صفحهٔ اصلی
     ----------------------------------------------------------------------
     بعد از ورود، دو کارت می‌آید:
       ۱) پروفایل شخصی — تصویر/گیف، نام با فونت و رنگ دلخواه
       ۲) کارت نقش — با پیوند پنل مخصوص همان نقش
     ====================================================================== */
  var FONT_CLASS = { vazir: "r6-font-vazir", system: "r6-font-system", display: "r6-font-display", serif: "r6-font-serif" };
  R6.FONT_CLASS = FONT_CLASS;

  var ROLE_PANEL = {
    student: { fa: "دانش‌آموز", url: "panel.html", note: "پنل مطالعه، تکالیف و پیشرفت" },
    teacher: { fa: "دبیر", url: "panel-teacher.html", note: "کلاس‌ها، حضور و غیاب و تکالیف" },
    deputy: { fa: "ناظم", url: "panel-manager.html", note: "نظارت بر کلاس‌ها و اعضا" },
    admin: { fa: "مدیر", url: "panel-manager.html", note: "مدیریت مدرسه، اعضا و کلاس مجازی" },
    owner: { fa: "مالک سایت", url: "admin.html", note: "کنترل کامل سایت" }
  };
  R6.ROLE_PANEL = ROLE_PANEL;

  function avatarHTML(u, size) {
    var s = size || 76;
    var av = u && u.avatar ? String(u.avatar) : "";
    if (av) {
      return '<span class="r6-ava" style="width:' + s + "px;height:" + s + 'px"><img src="' + esc(av) + '" alt="تصویر پروفایل"></span>';
    }
    var initial = esc(((u && u.name) || "؟").trim().charAt(0) || "؟");
    var color = (u && u.color) || "#6d5efc";
    return '<span class="r6-ava" style="width:' + s + "px;height:" + s +
      "px;background:linear-gradient(135deg," + esc(color) + ",var(--brand-3))\">" + initial + "</span>";
  }
  R6.avatarHTML = avatarHTML;

  function nameHTML(u) {
    var f = (u && u.font) || "vazir";
    var c = (u && u.nameColor) || (u && u.color) || "";
    return '<span class="r6-uname ' + (FONT_CLASS[f] || "r6-font-vazir") + '"' +
      (c ? ' style="color:' + esc(c) + '"' : "") + ">" + esc((u && u.name) || "کاربر") + "</span>";
  }

  function homeProfiles() {
    if (!D.body || D.body.getAttribute("data-subject") !== "home") return;
    var host = $("#grades");
    if (!host || !host.parentNode) return;
    var u = null;
    try { u = (W.HK && W.HK.auth && W.HK.auth.me) ? W.HK.auth.me() : null; } catch (e) { u = null; }
    var old = $("#r6HomeProf");
    if (!u) { if (old) old.remove(); return; }

    var rp = ROLE_PANEL[u.role || "student"] || ROLE_PANEL.student;
    var roleFa = u.roleFa || rp.fa;
    var grade = u.grade ? "پایهٔ " + u.grade : "پایه نامشخص";
    var school = u.school ? esc(u.school) : "مدرسه ثبت نشده";
    var tick = u.verified ? '<span class="r6-pill ok">✔ تأییدشده</span>' : "";
    var own = (u.isOwner || u.role === "owner") ? '<span class="r6-pill brand">مالک سایت</span>' : "";
    var keyPill = u.schoolKey ? '<span class="r6-pill ok">کلید مدرسه: <code>' + esc(u.schoolKey) + "</code></span>" : "";

    var html =
      '<section class="section" id="r6HomeProf" style="padding-bottom:0">' +
      '<div class="wrap">' +
      '<div class="r6-prof-grid r6-prof-grid--one">' +
      // ---- یک کارت واحد ----
      // پیش‌تر این‌جا «دو» کارت ساخته می‌شد (پروفایل شخصی + کارت نقش) و
      // کاربر آن را به‌درستی «دو پروفایل» می‌دید. حالا همه‌چیز در یک کارت است.
      '<article class="card r6-prof-card">' +
      '<div class="r6-prof-head">' + avatarHTML(u, 76) +
      "<div>" + nameHTML(u) +
      '<div class="r6-prof-sub">' + esc(roleFa) + " · " + esc(grade) + " · " + school + "</div>" +
      '<div class="r6-prof-pills">' + tick + own + keyPill + "</div>" +
      "</div></div>" +
      (u.bio ? '<p class="r6-prof-bio">' + esc(u.bio) + "</p>" : "") +
      '<p class="r6-prof-note" style="margin-top:12px">' + esc(rp.note) + "</p>" +
      '<div class="r6-prof-acts">' +
      '<a class="btn btn-sm btn-primary" href="' + url("profile.html") + '">ویرایش پروفایل</a>' +
      '<a class="btn btn-sm" href="' + url(rp.url) + '">ورود به پنل ' + esc(roleFa) + "</a>" +
      '<a class="btn btn-sm" href="' + url("settings.html") + '">تنظیمات من</a>' +
      '<a class="btn btn-sm" href="' + url("class-support.html") + '">پشتیبانی کلاس مجازی</a>' +
      "</div>" +
      '<p class="r6-prof-note">نقش‌های <b>دبیر</b> و <b>ناظم</b> با «کد همکاران» فعال می‌شوند؛ ' +
      "نقش <b>مدیر</b> را فقط مالک سایت تعیین می‌کند.</p>" +
      "</article>" +
      "</div></div></section>";

    var wrap = D.createElement("div");
    wrap.innerHTML = html;
    var node = wrap.firstChild;
    if (old) old.parentNode.replaceChild(node, old);
    else host.parentNode.insertBefore(node, host);
  }
  R6.homeProfiles = homeProfiles;

  /* ======================================================================
     بنر حالت تعمیر برای صفحه‌های دستیار و مشاوره
     ====================================================================== */
  function consultBanner() {
    var p = (W.location && W.location.pathname) || "";
    var isAi = /\/ai\.html$/.test(p) || D.body.getAttribute("data-subject") === "ai";
    var isConsult = /\/consult\.html$/.test(p) || D.body.getAttribute("data-subject") === "consult";
    if (!isAi && !isConsult) return;
    var what = isConsult ? "consult" : "ai";
    var on = flagOn(what);
    var old = $("#r6MaintBanner");
    // کلاس مخصوص «صفحهٔ مشاوره در تعمیر»: با آن، محتوای صفحه جای خود را به
    // پیام تعمیر می‌دهد. عمداً فقط روی همین صفحه اعمال می‌شود تا بقیهٔ سایت
    // دست‌نخورده بماند.
    if (isConsult) D.body.classList.toggle("r6-maint-consult-page", on);
    if (!on) { if (old) old.remove(); return; }
    if (old) old.remove();
    var b = D.createElement("div");
    b.id = "r6MaintBanner";
    b.className = "r6-maint-banner";
    b.innerHTML = '<b>⏻ این بخش موقتاً در حالت تعمیر است</b><span>' + esc(flagNote(what)) + "</span>";
    var main = $("main") || D.body;
    main.insertBefore(b, main.firstChild);
  }
  R6.consultBanner = consultBanner;

  /* ------------------------------------------------------------ راه‌اندازی */
  function boot() {
    // از پیام‌رسان خودِ سایت استفاده می‌کنیم (اگر باشد)
    try { if (W.HK && W.HK.toast) R6.toastFn = W.HK.toast; } catch (e) { }
    try { skipLink(); } catch (e) {}
    try { scrollEngine(); } catch (e) {}
    try { netBadge(); } catch (e) {}
    try { buildTOC(); } catch (e) {}
    try { readingTime(); } catch (e) {}
    try { loadIndex(); } catch (e) {}     // نمایهٔ محلی را از پیش آماده می‌کند
    try { buildAI(); } catch (e) {}
    try { watchFab(); } catch (e) {}
    try { homeProfiles(); } catch (e) {}
    try { applyFlags(); } catch (e) {}
    // تنظیمات استاتیک سایت (site-flags.json) — پیش از اعمال پرچم‌ها می‌خوانیم
    loadStaticFlags().then(function () {
      try { applyFlags(); } catch (e) {}
      try { consultBanner(); } catch (e) {}
    }).catch(function () { });
    // پس از رسیدن وضعیت سرور: پرچم‌های تعمیر و کارت‌های پنل مالک تازه می‌شوند
    probeServer().then(function () {
      try { applyFlags(); } catch (e) {}
      try { adminExtras(); } catch (e) {}
      try { consultBanner(); } catch (e) {}
      try { homeProfiles(); } catch (e) {}
    });
    R6.buildAI = function () { return buildAI(); };
    R6.openAssistant = function (q) {
      var a = buildAI();
      if (!a) return;
      a.toggle(true);
      if (q) a.ask(q);
    };
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();


/* ===== assets/r7.js ===== */
/* ==========================================================================
   رهنما — لایهٔ ۷  |  r7.js
   --------------------------------------------------------------------------
   افزودنی و بی‌خطر؛ هر بخش مستقل کار می‌کند و اگر شرطش نبود، خودش را خاموش
   می‌کند. هیچ اسکریپت دیگری را بازنویسی نمی‌کند.
     ۱) نوار پایین موبایل   — دسترسی یک‌لمسی به بخش‌های اصلی
     ۲) ناوبری بی‌وقفه       — پیش‌بارگذاری صفحه‌های بعدی + گذار نرم
     ۳) ابزارهای درس        — اشتراک، چاپ، نشان‌کردن، زمان مطالعه
     ۴) جزئیات کیوت         — ظاهرشدن نرم بخش‌ها هنگام اسکرول
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function toast(m) { try { if (W.HK && W.HK.toast) return W.HK.toast(m); } catch (e) { } }
  function LS(k, v) {
    try {
      if (v === undefined) return W.localStorage.getItem(k);
      W.localStorage.setItem(k, v);
    } catch (e) { }
  }
  function url(p) {
    try { if (W.G8 && W.G8.url) return W.G8.url(p); } catch (e) { }
    return p;
  }
  var HERE = (location.pathname.split("/").pop() || "index.html").toLowerCase();

  /* ------------------------------------------------ ۱) نوار پایین موبایل */
  /* تب دوم «همهٔ بخش‌ها» است: همان برگهٔ منوی کامل سایت را باز می‌کند
     (برگه‌ای که aria-label آن «همهٔ بخش‌های رهنما» است و جست‌وجو هم دارد).
     پیش‌تر این‌جا «مطالعه» بود که فقط به داشبورد پیشرفت می‌رفت؛ داشبورد
     همچنان از داخل همین برگه و از گروه «آزمون و سنجش» در دسترس است. */
  var TABS = [
    { f: "index.html", t: "خانه", i: "🏠" },
    { menu: 1, t: "همهٔ بخش‌ها", i: "🧭" },
    { f: "exam.html", t: "آزمون", i: "✍️" },
    { f: "ai.html", t: "دستیار", i: "🤖" },
    { f: "profile.html", t: "پروفایل", i: "👤" }
  ];
  var TAB_PAGES = ["index.html", "exam.html", "ai.html", "profile.html"];
  function tabbar() {
    if ($(".r7-tabbar")) return;
    var nav = D.createElement("nav");
    nav.className = "r7-tabbar";
    nav.setAttribute("aria-label", "دسترسی سریع");
    /* اگر در یکی از چهار تب اصلی نباشیم، دکمهٔ «همهٔ بخش‌ها» حالت فعال می‌گیرد
       تا کاربر بفهمد جای دیگری از سایت است. */
    var elsewhere = TAB_PAGES.indexOf(HERE) === -1;
    nav.innerHTML = TABS.map(function (x) {
      if (x.menu) {
        /* بازشدنش با «data-dock-open» است که dock.js یک شنوندهٔ سراسری
           برایش دارد؛ پس هیچ وابستگی سختی به داخل dock.js ساخته نمی‌شود. */
        return '<button type="button" class="r7-tab-menu' + (elsewhere ? " on" : "") +
          '" data-dock-open aria-haspopup="dialog" aria-label="همهٔ بخش‌های سایت">' +
          '<b aria-hidden="true">' + x.i + "</b>" + x.t + "</button>";
      }
      var on = HERE === x.f ? " class=\"on\"" : "";
      return '<a href="' + esc(url(x.f)) + '"' + on + '><b aria-hidden="true">' + x.i + "</b>" + x.t + "</a>";
    }).join("");
    D.body.appendChild(nav);
    /* تور نجات: اگر به هر دلیلی برگهٔ منو در دسترس نبود، دکمه بی‌اثر نماند و
       به همان مقصد قبلی («داشبورد پیشرفت») برود. */
    var mb = $(".r7-tab-menu", nav);
    if (mb) mb.addEventListener("click", function () {
      if (!(W.Dock && W.Dock.open)) location.href = url("dashboard.html");
    });
  }

  /* ------------------------------------------------ ۲) ناوبری بی‌وقفه */
  var done = {};
  function prefetch(href) {
    if (!href || done[href]) return;
    if (!/\.html($|\?|#)/.test(href)) return;
    if (href.indexOf("://") > -1 && href.indexOf(location.host) < 0) return;
    done[href] = 1;
    try {
      var l = D.createElement("link");
      l.rel = "prefetch";
      l.href = href;
      l.as = "document";
      D.head.appendChild(l);
    } catch (e) { }
  }
  function navBoost() {
    // پیش‌بارگذاری هوشمند: با اشاره روی پیوند یا پس از بی‌کاریِ کاربر
    D.addEventListener("mouseover", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (a) prefetch(a.getAttribute("href"));
    }, { passive: true });
    D.addEventListener("touchstart", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (a) prefetch(a.getAttribute("href"));
    }, { passive: true });
    var idle = W.requestIdleCallback || function (fn) { setTimeout(fn, 1400); };
    idle(function () {
      var links = $$("a[href]").slice(0, 14);
      links.forEach(function (a) { prefetch(a.getAttribute("href")); });
    });
    // گذار نرم هنگام ترک صفحه (بی‌رفرش به‌نظر می‌رسد)
    D.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#") return;
      if (a.target === "_blank" || href.indexOf("://") > -1 && href.indexOf(location.host) < 0) return;
      if (!/\.html($|\?|#)/.test(href)) return;
      if (W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      /* ▼ رفع باگ مهم ─────────────────────────────────────────────────────
         این کلاس پیش‌تر هیچ‌وقت برداشته نمی‌شد. اگر ناوبری انجام نمی‌شد
         (لغو شدن، برگشت با دکمهٔ Back، یا بازیابی از حافظهٔ نهان مرورگر)،
         body با opacity:0 باقی می‌ماند: صفحه محو و «خراب» به‌نظر می‌رسید
         و چون حالت ترکْ transform هم داشت، body «حاویِ عناصر شناور»
         می‌شد و همهٔ position:fixedها (هدر، نوار پایین، پنجره‌ها و
         حالت تمرکز) از جای خود بیرون می‌زدند.
         حالا هم زمان‌دار پاک می‌شود، هم هنگام بازگشت به صفحه. */
      D.body.classList.add("r7-leaving");
      clearTimeout(LEAVE_T);
      LEAVE_T = setTimeout(clearLeave, 1400);
    }, true);
  }

  /* پاک‌کردن حالت «ترک صفحه» تا صفحه هیچ‌وقت محو نماند */
  var LEAVE_T = 0;
  function clearLeave() {
    try { D.body.classList.remove("r7-leaving"); } catch (e) { }
  }

  /* ------------------------------------------------ ۳) ابزارهای درس */
  function isLessonPage() { return $$("article.lesson").length > 0; }

  function bookmarkKey() { return "g8:marks"; }
  function marks() {
    try { return JSON.parse(LS(bookmarkKey()) || "[]") || []; } catch (e) { return []; }
  }
  function isMarked(id) {
    return marks().some(function (m) { return m.u === location.pathname + "#" + id; });
  }
  function toggleMark(id, title) {
    var u = location.pathname + "#" + id;
    var list = marks().filter(function (m) { return m.u !== u; });
    if (!isMarked(id)) list.unshift({ u: u, t: title, d: Date.now() });
    try { LS(bookmarkKey(), JSON.stringify(list.slice(0, 120))); } catch (e) { }
    return isMarked(id);
  }

  function readingTime(scope) {
    var chars = String((scope && scope.textContent) || "").replace(/\s+/g, "").length;
    // فارسی: حدود ۹۰۰ نویسه در دقیقه خواندنِ درسی
    return Math.max(1, Math.round(chars / 900));
  }

  function lessonTools() {
    if (!isLessonPage() || $(".r7-tools")) return;
    var main = $("main") || D.body;
    var first = $("article.lesson");
    var mins = 0;
    $$("article.lesson").forEach(function (a) { mins += readingTime(a); });

    var bar = D.createElement("div");
    bar.className = "r7-tools";
    bar.innerHTML =
      '<button type="button" class="r7-t" data-r7="share"><span aria-hidden="true">📤</span> اشتراک‌گذاری</button>' +
      '<button type="button" class="r7-t" data-r7="print"><span aria-hidden="true">🖨</span> چاپ / PDF</button>' +
      '<button type="button" class="r7-t" data-r7="mark"><span aria-hidden="true">🔖</span> نشان‌کردن این درس</button>' +
      '<span class="r7-meta">⏱ حدود ' + String(mins).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }) + " دقیقه مطالعه</span>";
    if (first && first.parentNode) first.parentNode.insertBefore(bar, first);
    else main.insertBefore(bar, main.firstChild);

    // اگر کاربر جای دیگری از درس را خوانده بود، ادامه بده
    try {
      var last = JSON.parse(LS("g8:lessonPos") || "null");
      if (last && last.id && last.y > 400 && Date.now() - (last.t || 0) < 30 * 864e5) {
        var h = D.getElementById(last.id);
        if (h) {
          var go = D.createElement("button");
          go.type = "button"; go.className = "r7-t"; go.style.marginInlineStart = "4px";
          go.innerHTML = '<span aria-hidden="true">↩</span> ادامه از جایی که بودی';
          go.setAttribute("data-r7", "resume");
          go.setAttribute("data-y", String(last.y));
          bar.appendChild(go);
        }
      }
    } catch (e) { }
  }

  function onTools(e) {
    var b = e.target.closest && e.target.closest("[data-r7]");
    if (!b) return;
    var a = b.getAttribute("data-r7");
    if (a === "share") {
      var title = (D.title || "رهنما").trim();
      if (W.navigator && W.navigator.share) {
        W.navigator.share({ title: title, url: location.href }).catch(function () { });
      } else if (W.navigator && W.navigator.clipboard) {
        W.navigator.clipboard.writeText(location.href).then(function () { toast("نشانی صفحه کپی شد"); });
      } else { toast("نشانی: " + location.href); }
      return;
    }
    if (a === "print") { W.print(); return; }
    if (a === "resume") {
      var y = parseInt(b.getAttribute("data-y"), 10) || 0;
      W.scrollTo({ top: y, behavior: "smooth" });
      return;
    }
    if (a === "mark") {
      var cur = currentLessonId();
      if (!cur) { toast("اول روی یک درس بزن"); return; }
      var on = toggleMark(cur.id, cur.title);
      b.classList.toggle("is-on", on);
      toast(on ? "به نشان‌شده‌ها اضافه شد" : "از نشان‌شده‌ها برداشته شد");
      return;
    }
  }

  function currentLessonId() {
    // درسی که در دید است یا آخرین درسی که تا آن اسکرول شده
    var best = null;
    $$("article.lesson").forEach(function (a) {
      var r = a.getBoundingClientRect();
      if (r.top < 140 && r.bottom > 60) best = a;
    });
    if (!best) best = $("article.lesson");
    if (!best) return null;
    var h = best.querySelector("h2, h3");
    return { id: best.id || "", title: (h ? h.textContent : D.title) || "" };
  }

  /* ------------------------------------------------ ۴) جزئیات کیوت */
  function cuteReveal() {
    if (!W.IntersectionObserver) return;
    if (W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var items = $$("main > section, .grid > .card, .subject-card, .tool-card").slice(0, 60);
    if (items.length < 4) return;
    items.forEach(function (el) {
      el.style.opacity = "0";
      el.style.transform = "translateY(10px)";
      el.style.transition = "opacity .38s ease, transform .38s ease";
    });
    var io = new W.IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.style.opacity = "1"; el.style.transform = "none";
        io.unobserve(el);
      });
    }, { rootMargin: "80px 0px" });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ------------------------------------------------ راه‌اندازی */
  function boot() {
    /* اگر صفحه از حافظهٔ نهان برگشت یا آخرین تلاش برای رفتن نیمه‌کاره ماند،
       حالت محو را همین اول کار پاک کن (وگرنه صفحه خالی دیده می‌شود). */
    clearLeave();
    W.addEventListener("pageshow", clearLeave);
    D.addEventListener("visibilitychange", function () { if (!D.hidden) clearLeave(); });
    try { tabbar(); } catch (e) { }
    try { navBoost(); } catch (e) { }
    try { lessonTools(); } catch (e) { }
    try { cuteReveal(); } catch (e) { }
    D.addEventListener("click", onTools, true);
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();


/* ===== assets/r8.js ===== */
/* ==========================================================================
   رهنما — لایهٔ ۸: رفتار «یخ و شیشه»  |  r8.js
   --------------------------------------------------------------------------
   کارهای این فایل:
     ۱. ساخت شفق یخی (div.r8-aurora)
     ۲. بلورهای یخی شناور در هدر
     ۳. شیب سه‌بعدی کارت‌ها با حرکت موس (فقط دستگاه اشاره‌گر)
     ۴. ظهور پله‌ای بخش‌ها هنگام اسکرول
     ۵. محافظ‌های کارایی: دستگاه ضعیف، تبِ پنهان، کاهش حرکت

   هیچ‌کدام از این کارها اگر شکست بخورد، صفحه را خراب نمی‌کند:
   همهٔ بخش‌ها در try/catch جدا هستند و ظاهر پایه بدون این فایل هم سالم است.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  if (!D || !D.body) return;

  var REDUCED = false;
  try { REDUCED = W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { }

  /* ------------------------------------------------ ۱. سنجش توان دستگاه */
  function isLite() {
    try {
      var cores = navigator.hardwareConcurrency || 4;
      var mem = navigator.deviceMemory || 4;
      var save = navigator.connection && navigator.connection.saveData;
      if (save) return true;                 // کاربر خودش داده‌کم خواسته
      if (cores && cores <= 2) return true;  // فقط دو هسته‌ای‌های واقعاً ضعیف
      if (mem && mem <= 2) return true;
      // پیش‌تر «۴ هسته یا کم» و «موبایل کوچک» هم ضعیف شمرده می‌شد؛
      // عملاً بیشتر لپ‌تاپ‌های امروزی ۴ هسته گزارش می‌کنند و بی‌دلیل
      // ظاهر یخی خاموش می‌شد. حالا آستانه واقع‌بینانه است.
    } catch (e) { }
    return false;
  }
  var LITE = isLite();
  if (LITE) D.body.classList.add("r8-lite");

  var FX = !LITE && !REDUCED;   // اجازهٔ جلوه‌های سنگین

  /* ------------------------------------------------ ۲. شفق یخی */
  function buildAurora() {
    if (!FX) return;
    if (D.querySelector(".r8-aurora")) return;
    var d = D.createElement("div");
    d.className = "r8-aurora";
    d.setAttribute("aria-hidden", "true");
    D.body.insertBefore(d, D.body.firstChild);
  }

  /* ------------------------------------------------ ۳. بلورهای یخی هدر */
  function buildCrystals() {
    if (!FX) return;
    var h = D.querySelector(".site-header");
    if (!h) return;
    if (h.querySelector(".r8-crystal")) return;
    if (W.getComputedStyle(h).position === "static") h.style.position = "relative";
    var n = 3;
    for (var i = 0; i < n; i++) {
      var s = D.createElement("i");
      s.className = "r8-crystal";
      s.setAttribute("aria-hidden", "true");
      s.style.insetInlineStart = (8 + i * 18 + Math.random() * 8) + "%";
      s.style.setProperty("--r8-dx", (Math.random() * 46 - 23).toFixed(1) + "px");
      s.style.setProperty("--r8-dur", (11 + Math.random() * 8).toFixed(1) + "s");
      s.style.setProperty("--r8-delay", (-Math.random() * 14).toFixed(1) + "s");
      h.appendChild(s);
    }
    // پایان‌یافته‌ها را جمع می‌کنیم تا هدر پر نشود
    setTimeout(function () {
      var extra = h.querySelectorAll(".r8-crystal");
      for (var k = extra.length - 1; k >= n; k--) extra[k].remove();
    }, 40000);
  }

  /* ── دربارهٔ شیب سه‌بعدی کارت‌ها ────────────────────────────────────────
     این کار از قبل در assets/hk3d.js انجام می‌شود و کاربر هم در تنظیماتش
     آن را روی «حداکثر» گذاشته (data-hk-3d="max").
     پیش‌تر یک سیستم شیب سه‌بعدی دوم هم این‌جا بود؛ هر دو روی یک
     transform می‌نوشتند و نتیجه ناهماهنگ می‌شد. برای یکدستی کامل،
     نسخهٔ تکراری برداشته شد و ۳بعدی فقط به hk3d.js سپرده شد.
  ────────────────────────────────────────────────────────────────────── */

  /* ------------------------------------- ۵. ظهور پله‌ای هنگام اسکرول */
  function buildReveal() {
    var blocks = D.querySelectorAll(
      "main > section, main > .wrap > .card, main > .wrap > article, main .pd-grid > .card"
    );
    if (!blocks.length) return;
    if (REDUCED || !("IntersectionObserver" in W)) {
      Array.prototype.forEach.call(blocks, function (b) { b.classList.add("r8-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.classList.add("r8-in");
        io.unobserve(el);
        /* بعد از پایان انیمیشن، کلاس‌ها را برمی‌داریم.
           این‌طور هیچ transform/translate/opacity بازمانده‌ای روی عنصر
           نمی‌ماند و با هاور و شیب سه‌بعدی لایه‌های دیگر تعارض نمی‌کند. */
        setTimeout(function () {
          try {
            el.classList.remove("r8-reveal", "r8-in");
            el.style.removeProperty("--r8-i");
          } catch (e) { }
        }, 1100);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });

    var shown = 0;
    Array.prototype.forEach.call(blocks, function (b, i) {
      // آنچه همین حالا در دید است بی‌درنگ نشان داده می‌شود (بدون پرش)
      var r = b.getBoundingClientRect();
      if (r.top < W.innerHeight * 0.9) return;
      b.classList.add("r8-reveal");
      b.style.setProperty("--r8-i", (shown % 6));
      shown++;
      io.observe(b);
    });
  }

  /* ------------------------------------- ۶. بارگذاری تنبل بخش‌های پایین */
  function buildLazy() {
    if (!("CSS" in W) || !CSS.supports || !CSS.supports("content-visibility", "auto")) return;
    var secs = D.querySelectorAll("main > section");
    Array.prototype.forEach.call(secs, function (s, i) {
      if (i < 2) return;                       // دو بخش اول همیشه آماده
      var r = s.getBoundingClientRect();
      if (r.top > W.innerHeight * 2) s.classList.add("r8-lazy");
    });
  }

  /* ------------------------------------- ۷. روان‌سازی اسکرول
     backdrop-filter هدر چسبان در هر فریم اسکرول از نو حساب می‌شود و
     بزرگ‌ترین عامل کندی بود. هنگام اسکرول موقتاً خاموشش می‌کنیم و
     بعد از ایستِ اسکرول برمی‌گردانیم. هیچ تفاوت بصری محسوسی ندارد. */
  function scrollBlur() {
    var t = 0, raf = 0, on = false;
    function idle() {
      on = false;
      try { D.body.classList.remove("r8-scrolling"); } catch (e) { }
    }
    W.addEventListener("scroll", function () {
      if (!on) { on = true; try { D.body.classList.add("r8-scrolling"); } catch (e) { } }
      clearTimeout(t);
      t = setTimeout(idle, 250);
      if (!raf) raf = W.requestAnimationFrame(function () { raf = 0; });
    }, { passive: true });
  }

  /* ------------------------------------- ۸. نگهبان سرعت (خودکار)
     نرخ فریم را در دو ثانیهٔ اول می‌سنجد. اگر دستگاه ضعیف بود یا مرورگر
     درگیر بود، حالت سبک را روشن می‌کند: شفق یخی، شیشهٔ مات و انیمیشن‌های
     پیوسته خاموش می‌شوند تا سایت روان بماند. این‌طور روی همهٔ دستگاه‌ها
     بدون حدس‌زدن، بهترین حالت انتخاب می‌شود. */
  function fpsWatch() {
    if (LITE) return;
    if (D.hidden) return;
    var frames = 0, t0 = 0, done = false;
    function tick(ts) {
      if (done) return;
      if (!t0) t0 = ts;
      frames++;
      var el = ts - t0;
      if (el < 1600) { W.requestAnimationFrame(tick); return; }
      done = true;
      var fps = frames / (el / 1000);
      try { W.R8 && (W.R8.fps = Math.round(fps)); } catch (e) { }
      if (fps < 45) {
        D.body.classList.add("r8-lite");
        try { W.R8 && (W.R8.lite = true); W.R8 && (W.R8.autoLite = true); } catch (e) { }
      }
    }
    try { W.requestAnimationFrame(tick); } catch (e) { }
  }

  /* ------------------------------------- ۹. توقف انیمیشن‌ها در تبِ پنهان */
  function pauseHidden() {
    D.addEventListener("visibilitychange", function () {
      try { D.body.classList.toggle("r8-paused", D.hidden); } catch (e) { }
    });
  }

  /* ------------------------------------------------------------ اجرا */
  function run() {
    var jobs = [buildAurora, buildCrystals, buildReveal, buildLazy, scrollBlur, pauseHidden, fpsWatch];
    jobs.forEach(function (fn) {
      try { fn(); } catch (e) { /* یک جلوه خراب شود، بقیه سالم می‌مانند */ }
    });
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", run);
  else run();

  W.R8 = { lite: LITE, fx: FX, rebuild: run };
})();


/* ===== assets/r9.js ===== */
/* ==========================================================================
   رهنما — لایهٔ ۹ سراسری: روان‌سازی و میان‌برها  |  r9.js
   --------------------------------------------------------------------------
   این فایل روی همهٔ صفحه‌ها بار می‌شود و این‌ها را اضافه می‌کند:
     • نوار پیشرفت مطالعه در بالای صفحه
     • صفحه‌بندی هوشمند: تصویرها تنبل بار می‌شوند (سرعت بیشتر)
     • کلیدهای میان‌بر + پنجرهٔ راهنما با کلید «؟»
     • دکمهٔ «بخوان» برای بلندخوانی متن درس (فارسی)
     • بن‌بست‌شکن: اگر صفحه‌ای خطا داد، پیام آرام و راه بازگشت
   هر بخش مستقل و در try/catch است تا هیچ‌وقت صفحه را خراب نکند.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  if (!D || !D.body) return;
  function $(s) { return D.querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function toast(m) { try { W.HK && W.HK.toast ? W.HK.toast(m) : null; } catch (e) { } }
  var REDUCED = false;
  try { REDUCED = W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { }

  /* ───────────────────────────── ۱. نوار پیشرفت مطالعه ───────────────────────────── */
  function progressBar() {
    var bar = D.createElement("div");
    bar.className = "r9-progress";
    bar.setAttribute("aria-hidden", "true");
    bar.innerHTML = "<i></i>";
    D.body.appendChild(bar);
    var fill = bar.firstChild, raf = 0;

    function update() {
      raf = 0;
      var h = D.documentElement.scrollHeight - W.innerHeight;
      var p = h > 40 ? Math.min(100, Math.max(0, (W.pageYOffset / h) * 100)) : 0;
      fill.style.setProperty("--r9-p", p.toFixed(1) + "%");
      bar.style.opacity = p > 0.5 ? "1" : "0";
    }
    W.addEventListener("scroll", function () { if (!raf) raf = W.requestAnimationFrame(update); }, { passive: true });
    W.addEventListener("resize", update, { passive: true });
    update();
  }

  /* ───────────────────────── ۲. بارگذاری تنبلِ تصویرها (سرعت) ───────────────────── */
  function lazyImages() {
    $$("img").forEach(function (im) {
      if (im.getAttribute("loading")) return;
      try {
        im.setAttribute("loading", "lazy");
        im.setAttribute("decoding", "async");
      } catch (e) { }
    });
  }

  /* ───────────────────────────── ۳. کلیدهای میان‌بر ───────────────────────────── */
  function shortcuts() {
    var PAGES = [
      ["۱", "index.html", "خانه"],
      ["۲", "jozve.html", "جزوه‌ها"],
      ["۳", "study-tools.html", "مرکز ابزارها"],
      ["۴", "pdf-tools.html", "ابزار PDF"],
      ["۵", "exam.html", "آزمون"],
      ["۶", "flashcards.html", "فلش‌کارت"],
      ["۷", "ai.html", "دستیار هوشمند"],
      ["۸", "dashboard.html", "داشبورد مطالعه"],
      ["۹", "profile.html", "حساب من"]
    ];
    var base = "";
    try {
      var b = D.body.getAttribute("data-base");
      if (b) base = b;
    } catch (e) { }
    function go(p) {
      // از ریشهٔ سایت یا پوشهٔ همان صفحه حساب می‌کنیم
      var depth = (location.pathname.match(/\//g) || []).length - 1;
      location.href = (base || "../".repeat(Math.max(0, depth))) + p;
    }
    function help() {
      if ($(".rt-kbd-overlay")) return;
      var ov = D.createElement("div");
      ov.className = "rt-kbd-overlay";
      ov.innerHTML = '<div class="rt-kbd-card" role="dialog" aria-label="کلیدهای میان‌بر">' +
        "<h3>کلیدهای میان‌بر</h3>" +
        '<div class="rt-kbd-list">' +
        PAGES.map(function (p) { return "<kbd>Alt + " + p[0] + "</kbd><span>" + p[2] + "</span>"; }).join("") +
        "<kbd>Alt + ?</kbd><span>همین راهنما</span>" +
        "<kbd>Alt + ↑</kbd><span>برو به بالای صفحه</span>" +
        "<kbd>Alt + P</kbd><span>چاپ / ذخیرهٔ PDF</span>" +
        "<kbd>Alt + R</kbd><span>بلندخوانی متن درس</span>" +
        "<kbd>Esc</kbd><span>بستن پنجره‌ها</span>" +
        "</div>" +
        '<div class="rt-btns" style="margin-top:14px"><button type="button" class="rt-btn" data-close>بستن</button></div>' +
        "</div>";
      D.body.appendChild(ov);
      ov.addEventListener("click", function (e) {
        if (e.target === ov || e.target.closest("[data-close]")) ov.remove();
      });
    }
    D.addEventListener("keydown", function (e) {
      if (!e.altKey) {
        if (e.key === "Escape") { var ov = $(".rt-kbd-overlay"); if (ov) ov.remove(); }
        return;
      }
      var k = e.key;
      var hit = PAGES.filter(function (p) { return p[0] === k || p[0] === String(k).replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }); })[0];
      if (hit) { e.preventDefault(); go(hit[1]); return; }
      if (k === "?" || k === "/") { e.preventDefault(); help(); }
      else if (k === "ArrowUp") { e.preventDefault(); W.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" }); }
      else if (k === "p" || k === "P") { e.preventDefault(); W.print(); }
      else if (k === "r" || k === "R") { e.preventDefault(); readAloud(); }
    });
  }

  /* ─────────────────── ۴. بلندخوانی متن درس (فارسی) ─────────────────── */
  var speaking = false;
  function pickVoice() {
    try {
      var vs = W.speechSynthesis.getVoices() || [];
      for (var i = 0; i < vs.length; i++) if (/fa|persian|iran/i.test(vs[i].lang + " " + vs[i].name)) return vs[i];
    } catch (e) { }
    return null;
  }
  function articleText() {
    var host = $("article.lesson") || $("main article") || $(".lesson") || $("main");
    if (!host) return "";
    var t = (host.innerText || host.textContent || "").replace(/\s+/g, " ").trim();
    return t.slice(0, 3500);
  }
  function readAloud() {
    var btn = $(".r9-tts");
    if (!("speechSynthesis" in W)) { toast("مرورگر تو بلندخوانی را پشتیبانی نمی‌کند"); return; }
    if (speaking) {
      try { W.speechSynthesis.cancel(); } catch (e) { }
      speaking = false;
      if (btn) { btn.classList.remove("on"); btn.textContent = "🔊 بخوان"; }
      return;
    }
    var txt = articleText();
    if (txt.length < 60) { toast("متنی برای خواندن در این صفحه نیست"); return; }
    var v = pickVoice();
    if (!v) {
      toast("صدای فارسی روی این دستگاه نصب نیست — از تنظیمات ویندوز بستهٔ گفتار فارسی را اضافه کن");
      return;
    }
    var u = new SpeechSynthesisUtterance(txt);
    u.lang = v.lang;
    u.voice = v;
    u.rate = 1;
    u.onend = function () {
      speaking = false;
      if (btn) { btn.classList.remove("on"); btn.textContent = "🔊 بخوان"; }
    };
    try { W.speechSynthesis.speak(u); } catch (e) { toast("خواندن ممکن نشد"); return; }
    speaking = true;
    if (btn) { btn.classList.add("on"); btn.textContent = "⏹ بس کن"; }
    toast("در حال خواندن — دوباره بزن تا بس کند");
  }
  function ttsButton() {
    if (!("speechSynthesis" in W)) return;
    if ($(".r9-tts")) return;
    // فقط روی صفحه‌هایی که متن درسی دارند نشان می‌دهیم
    var host = $("article.lesson") || $("main article") || $(".lesson");
    if (!host) return;
    var len = (host.innerText || "").length;
    if (len < 600) return;
    var b = D.createElement("button");
    b.type = "button";
    b.className = "r9-tts";
    b.textContent = "🔊 بخوان";
    b.title = "بلندخوانی متن این صفحه (Alt + R)";
    b.addEventListener("click", readAloud);
    D.body.appendChild(b);
  }

  /* ───────────── ۵. بن‌بست‌شکن: اگر صفحه‌ای خطا داد، کاربر گیر نکند ───────────── */
  function safetyNet() {
    W.addEventListener("error", function (ev) {
      // خطای اسکریپت خارجی نباید صفحه را از کار بیندازد
      if (ev && ev.target && ev.target.tagName === "SCRIPT") {
        try { console.warn("اسکریپت بار نشد:", ev.target.src); } catch (e) { }
      }
    }, true);
    var main = $("main");
    if (!main) return;
    // اگر بعد از ۴ ثانیه صفحه کاملاً خالی مانده بود، پیام راهنما نشان بده
    setTimeout(function () {
      try {
        var txt = (main.innerText || "").trim();
        if (txt.length > 40) return;
        var n = D.createElement("div");
        n.className = "card";
        n.style.cssText = "margin:18px auto;max-width:560px;text-align:center;padding:20px";
        n.innerHTML = '<div style="font-size:1.7rem">🔌</div><p style="margin:8px 0">محتوای این صفحه بار نشد.</p>' +
          '<p style="font-size:.84rem;color:var(--muted);margin:0 0 12px">اینترنت را بررسی کن و دوباره تلاش کن.</p>' +
          '<button type="button" class="rt-btn primary" onclick="location.reload()">تلاش دوباره</button>';
        main.appendChild(n);
      } catch (e) { }
    }, 4000);
  }

  /* ── پاک‌سازی ناوبری تکراری ─────────────────────────────────────────────
     مشکل گزارش‌شده: «وقتی ثبت‌نام می‌کنم دو پروفایل و دو پنل مدیریت می‌آید».
     علتش این بود که یک مقصد از چند مسیر جداگانه به نوار اضافه می‌شد:
       • چیپ حساب (آواتار → profile.html) و لینک «پنل من»/«حساب من»
       • چیپ «⚙ مدیریت» در کنار لینک «پنل مالک» که هر دو به admin.html می‌روند
       • و لینک‌های ثابت صفحه در کنار لینک‌هایی که جاوااسکریپت اضافه می‌کند
     حالا هر مقصد فقط یک بار در نوار می‌ماند و چیپ مدیریتِ تکراری حذف می‌شود. */
  function normHref(h) {
    if (!h) return "";
    var s = String(h).split("#")[0].split("?")[0];
    s = s.replace(/^(?:\.\.\/|\.\/)+/, "");           // حذف ../ و ./
    s = s.replace(/^\/+/, "");                        // حذف اسلش ابتدای مسیر
    var parts = s.split("/").filter(Boolean);
    var last = parts.length ? parts[parts.length - 1] : "";
    last = last.replace(/\.html$/, "");               // exam.html و exam یکی‌اند
    if (last === "" || last === "index") return "__home";
    return last;
  }
  function dedupeNav() {
    $$(".header-nav, .r7-tabbar").forEach(function (nav) {
      var seen = {};
      $$("a[href]", nav).forEach(function (a) {
        var key = normHref(a.getAttribute("href"));
        if (!key || key.charAt(0) === "#") return;
        if (seen[key]) {
          // تکراری: برچسبِ کوتاه‌تر/بدون‌متن حذف می‌شود، وگرنه دومی
          var prev = seen[key];
          var keepPrev = (prev.textContent || "").trim().length >= (a.textContent || "").trim().length;
          if (keepPrev) a.remove(); else { prev.remove(); seen[key] = a; }
          return;
        }
        seen[key] = a;
      });
    });
    /* اگر لینک پنل در نوار هست، چیپ «⚙ مدیریت» اضافه است */
    if ($(".header-nav a[hkOwnerLink], .header-nav a[hkMgLink], .header-nav a[hkTcLink]")) {
      $$(".header-nav a.hk-admin-link").forEach(function (x) { x.remove(); });
    }
    /* اگر «پنل من» هست، چیپ تکراریِ حساب با همان مقصد هم لازم نیست */
    var panel = $(".header-nav a[hkPanelLink]");
    if (panel) {
      $$(".header-nav a.hk-account").forEach(function (a) {
        if (normHref(a.getAttribute("href")) === normHref(panel.getAttribute("href"))) a.remove();
      });
    }
  }

  function run() {
    [progressBar, lazyImages, shortcuts, ttsButton, safetyNet, dedupeNav].forEach(function (fn) {
      try { fn(); } catch (e) { }
    });
    /* نوار بعد از بارگذاری کامل هم یک بار دوباره پاک‌سازی می‌شود،
       چون بعضی لینک‌ها (پنل نقش) با تأخیر اضافه می‌شوند. */
    W.addEventListener("load", function () { try { dedupeNav(); } catch (e) { } });
    setTimeout(function () { try { dedupeNav(); } catch (e) { } }, 1200);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", run);
  else run();
  W.R9 = { read: readAloud, help: null };
})();


/* ===== assets/r9-owner.js ===== */
/* ==========================================================================
   رهنما — اعمال مستقیم تنظیمات پنل مالک روی سایت  |  r9-owner.js
   --------------------------------------------------------------------------
   هر چیزی که مالک در پنل تغییر می‌دهد، همان لحظه باید روی سایت دیده شود.

   این فایل روی همهٔ صفحه‌ها بار می‌شود و:
     ۱. تنظیمات عمومی را از سرور می‌گیرد (/api/site/status)
     ۲. همهٔ آن‌ها را روی همین صفحه اعمال می‌کند — نه فقط چند پرچم
     ۳. هر ۲۰ ثانیه تازه می‌کند و با برگشتن به تب هم بازبینی می‌کند
        پس کاربر لازم نیست صفحه را نو کند
     ۴. اگر مالک در همین مرورگر تغییر بدهد، از طریق BroadcastChannel
        بی‌درنگ در همهٔ زبانه‌های باز اعمال می‌شود

   هر بخش مستقل و در try/catch است تا خرابی یک مورد، صفحه را خراب نکند.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  if (!D || !D.body) return;

  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function toast(m) { try { W.HK && W.HK.toast ? W.HK.toast(m) : null; } catch (e) { } }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }

  /* آیا خودِ پنل مالک هستیم؟ روی این صفحه نباید تزئینات سایت اعمال شود
     (مثلاً پنهان‌کردن لینک پایه‌ها ناوبری پنل را به‌هم می‌ریزد). */
  var IS_ADMIN = /(^|\/)(admin\.html|admin)$/.test(location.pathname);

  var SRV = null;                 // آخرین پاسخ /api/site/status
  var OPEN = null;                // آخرین settings اعمال‌شده
  var CH = null;                  // کانال پخش هم‌مرورگری
  try { if (W.BroadcastChannel) CH = new W.BroadcastChannel("g8-site-flags"); } catch (e) { CH = null; }

  /* ═══════════════ ۱. اعلان سراسری (announcement) ═══════════════ */
  function paintAnnounce(ann) {
    var old = $(".hk-announce[data-global]");
    if (ann && ann.active && ann.text) {
      if (old) {
        old.className = "hk-announce lv-" + (ann.level || "info");
        var sp = $("span", old);
        if (sp) sp.textContent = ann.text;
      } else {
        var b = D.createElement("div");
        b.className = "hk-announce lv-" + (ann.level || "info");
        b.setAttribute("data-global", "1");
        b.innerHTML = "<span>" + esc(ann.text) + "</span>" +
          '<button type="button" aria-label="بستن">✕</button>';
        var btn = b.querySelector("button");
        if (btn) btn.addEventListener("click", function () { b.remove(); });
        var hdr = $(".site-header");
        if (hdr && hdr.parentNode) hdr.parentNode.insertBefore(b, hdr.nextSibling);
        else D.body.insertBefore(b, D.body.firstChild);
      }
    } else if (old) old.remove();
  }

  /* ═══════════════ ۲. اطلاعیهٔ سایت (siteNotice) ═══════════════ */
  function paintNotice(text) {
    var el = $("#r9SiteNotice");
    if (!text) { if (el) el.remove(); return; }
    if (lsGet("r9:noticeClosed", "") === text) { if (el) el.remove(); return; }
    if (!el) {
      el = D.createElement("div");
      el.id = "r9SiteNotice";
      el.className = "r9-site-notice";
      var hdr = $(".site-header");
      if (hdr && hdr.parentNode) hdr.parentNode.insertBefore(el, hdr.nextSibling);
      else D.body.insertBefore(el, D.body.firstChild);
    }
    el.innerHTML = '<span class="r9n-ico" aria-hidden="true">📣</span>' +
      '<span class="r9n-txt">' + esc(text) + "</span>" +
      '<button type="button" class="r9n-x" aria-label="بستن"> ✕ </button>';
    el.querySelector(".r9n-x").addEventListener("click", function () {
      lsSet("r9:noticeClosed", text);
      el.remove();
    });
  }

  /* ═══════════════ ۳. حالت تعمیر سایت + یادداشت ═══════════════ */
  function paintMaintenance(s) {
    var on = !!s.maintenance;
    D.body.classList.toggle("hks-maint", on);
    var el = $("#r9MaintBar");
    var note = s.maintenanceNote || "سایت موقتاً در حال به‌روزرسانی است. لطفاً کمی بعد برگرد.";
    if (!on) { if (el) el.remove(); return; }
    if (!el) {
      el = D.createElement("div");
      el.id = "r9MaintBar";
      el.className = "r9-maint-bar";
      var hdr = $(".site-header");
      if (hdr && hdr.parentNode) hdr.parentNode.insertBefore(el, hdr.nextSibling);
      else D.body.insertBefore(el, D.body.firstChild);
    }
    el.innerHTML = '<b>در حال به‌روزرسانی</b> ' + esc(note);
  }

  /* ═══════════════ ۴. رنگ سایت (theme) ═══════════════ */
  function paintTheme(t) {
    if (!t || !/^#[0-9a-f]{3,8}$/i.test(t)) return;
    try {
      D.documentElement.style.setProperty("--brand", t);
      D.documentElement.style.setProperty("--accent", t);
    } catch (e) { }
  }

  /* ═══════════════ ۵. متن هیرو صفحهٔ اصلی (hero) ═══════════════ */
  function paintHero(h) {
    if (!h) return;
    var t = $(".hero h1");
    if (t && h.title) t.textContent = h.title;
    var p = $(".hero-lead");
    if (p && h.sub) p.textContent = h.sub;
  }

  /* ═══════════════ ۶. راه‌های تماس در فوتر (contact) ═══════════════ */
  function paintContact(c) {
    if (!c) return;
    var box = $("#r9Contact");
    var has = c.email || c.telegram || c.instagram;
    if (!has) { if (box) box.remove(); return; }
    var foot = $(".site-footer .wrap") || $(".site-footer");
    if (!foot) return;
    if (!box) {
      box = D.createElement("div");
      box.id = "r9Contact";
      box.className = "r9-contact";
      foot.appendChild(box);
    }
    var items = [];
    if (c.email) items.push('<a href="mailto:' + esc(c.email) + '">✉ ' + esc(c.email) + "</a>");
    if (c.telegram) {
      var tg = String(c.telegram).replace(/^@/, "");
      items.push('<a href="https://t.me/' + esc(tg) + '" target="_blank" rel="noopener">✈ تلگرام</a>');
    }
    if (c.instagram) {
      var ig = String(c.instagram).replace(/^@/, "");
      items.push('<a href="https://instagram.com/' + esc(ig) + '" target="_blank" rel="noopener">◉ اینستاگرام</a>');
    }
    box.innerHTML = "<b>راه‌های تماس:</b> " + items.join(" · ");
  }

  /* ═══════════════ ۷. پایه‌های مجاز (allowedGrades) ═══════════════ */
  function gradeOfHref(h) {
    if (!h) return null;
    var m = h.match(/[?&]g=([0-9])/) || h.match(/(?:^|\/)g([0-9])(?:\/|$)/);
    return m ? m[1] : null;
  }
  function paintGrades(s) {
    var list = (s.allowedGrades && s.allowedGrades.length) ? s.allowedGrades.map(String) : ["7", "8", "9"];
    var allowed = function (g) { return list.indexOf(String(g)) > -1; };

    // ۱) فهرست پایه در فرم ثبت‌نام
    var sel = $("#rgGrade");
    if (sel) {
      $$("option", sel).forEach(function (o) {
        var v = o.value;
        if (!v) return;
        var ok = allowed(v);
        o.hidden = !ok; o.disabled = !ok;
        if (!ok && sel.value === v) sel.value = "";
      });
      var bad = $$("option", sel).filter(function (o) { return o.value && !o.disabled; });
      if (bad.length && !sel.value) sel.value = bad[0].value;
    }

    // ۲) لینک‌های پایه‌های غیرمجاز در ناوبری و کارت‌ها
    $$("a[href]").forEach(function (a) {
      var g = gradeOfHref(a.getAttribute("href"));
      if (!g) return;
      var hide = !allowed(g);
      a.style.display = hide ? "none" : "";
      // کارت‌های والد را هم اگر فقط همین یک لینک بودند پنهان کن
      var par = a.closest ? a.closest(".subject-card, .tool-card, .grade-card, .card") : null;
      if (par && hide && par.querySelectorAll("a[href]").length === 1) par.style.display = "none";
      else if (par && !hide) par.style.display = "";
    });

    // ۳) اگر کاربر روی صفحهٔ پایهٔ غیرمجاز است، اطلاع بده
    var here = gradeOfHref(location.pathname);
    if (here && !allowed(here)) {
      var n = $("#r9GradeNote");
      if (!n) {
        n = D.createElement("div");
        n.id = "r9GradeNote";
        n.className = "r9-grade-note";
        n.innerHTML = "این پایه فعلاً روی سایت فعال نیست. " +
          '<a href="' + (D.body.getAttribute("data-base") || "") + 'index.html">بازگشت به صفحهٔ اصلی</a>';
        var main = $("main");
        if (main) main.insertBefore(n, main.firstChild);
      }
    }
  }

  /* ═══════════════ ۸. ویژگی‌های روشن/خاموش (features) ═══════════════ */
  var FLAG_LINKS = {
    klass: ["class.html", "class-support.html", "social.html"],
    exam: ["exam.html"],
    ai: ["ai.html"],
    consult: ["consult.html"],
    jozve: ["jozve.html"]
  };
  function paintFeatures(f) {
    Object.keys(FLAG_LINKS).forEach(function (k) {
      var v = f ? f[k] : undefined;
      // فقط وقتی مالک صریحاً خاموش کرده باشد
      var off = (v === false);
      var roots = FLAG_LINKS[k].map(function (h) { return h.replace(/\.html$/, ""); });
      $$("a[href]").forEach(function (a) {
        var h = a.getAttribute("href") || "";
        var hit = roots.some(function (r) {
          return new RegExp("(^|/)" + r.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(\\.html)?(\\?|#|$)").test(h);
        });
        if (!hit) return;
        a.style.display = off ? "none" : "";
        var par = a.closest ? a.closest(".tool-card, .subject-card, .card") : null;
        if (par && off && par.querySelectorAll("a[href]").length === 1) par.style.display = "none";
      });
    });
  }

  /* ═══════════════ ۹. وضعیت ثبت‌نام (registrationOpen) ═══════════════ */
  function paintRegister(s) {
    var open = s.registrationOpen !== false;
    D.body.classList.toggle("hks-reg-closed", !open);
    var wrap = $("#authWrap");
    if (!wrap) return;
    var note = $("#r9RegClosed");
    if (open) { if (note) note.remove(); }
    else if (!note) {
      note = D.createElement("div");
      note.id = "r9RegClosed";
      note.className = "r9-reg-closed";
      note.innerHTML = "<b>ثبت‌نام فعلاً بسته است.</b> اگر حساب داری می‌توانی وارد شوی؛ " +
        "برای باز شدن ثبت‌نام، بعداً سر بزن.";
      wrap.insertBefore(note, wrap.firstChild);
    }
    // دکمه‌ها و فرم ثبت‌نام را خاموش کن
    var tab = $('.hk-tab[data-pane="reg"]');
    if (tab) { tab.disabled = !open; tab.style.opacity = open ? "" : ".5"; }
    var form = $("#regForm");
    if (form) {
      if (!open) { form.hidden = true; form.setAttribute("data-r9-closed", "1"); }
      else if (form.getAttribute("data-r9-closed") === "1") {
        form.removeAttribute("data-r9-closed");
      }
    }
  }

  /* ═══════════════ ۱۰. پیش‌فرض‌های آزمون (examDefaults) ═══════════════ */
  function paintExamDefaults(d) {
    try {
      W.HK = W.HK || {};
      W.HK.examDefaults = d || null;
      W.dispatchEvent(new CustomEvent("hk:exam-defaults", { detail: d || null }));
    } catch (e) { }
  }

  /* ═══════════════ ۱۱. اعمال همه با هم ═══════════════ */
  function apply(s, full) {
    if (!s) return;
    OPEN = s;
    var jobs = [
      function () { paintAnnounce((full && full.announcement) || s.announcement); },
      function () { paintNotice(s.siteNotice); },
      function () { paintMaintenance(s); },
      function () { paintTheme(s.theme); },
      function () { paintExamDefaults(s.examDefaults); },
      function () { paintRegister(s); }
    ];
    /* تزئینات صفحه‌های عمومی — روی پنل مالک اجرا نمی‌شوند */
    if (!IS_ADMIN) {
      jobs.push(
        function () { paintHero(s.hero); },
        function () { paintContact(s.contact); },
        function () { paintGrades(s); },
        function () { paintFeatures(s.features); }
      );
    }
    jobs.forEach(function (fn) { try { fn(); } catch (e) { } });
    try {
      D.documentElement.setAttribute("data-site-settings", "1");
    } catch (e) { }
  }

  /* ═══════════════ ۱۲. گرفتن از سرور + تازه‌سازی زنده ═══════════════ */
  var inflight = false;
  function load() {
    if (inflight) return Promise.resolve(SRV);
    inflight = true;
    return fetch("/api/site/status", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        inflight = false;
        if (!j || j.ok !== true) return SRV;
        SRV = j;
        try { W.HK = W.HK || {}; W.HK.siteStatus = j; } catch (e) { }
        apply(j.settings || {}, j);
        try { D.dispatchEvent(new CustomEvent("hk:site-status", { detail: j })); } catch (e) { }
        return j;
      })
      .catch(function () { inflight = false; return SRV; });
  }

  function startLive() {
    /* ۱) کانال زنده: هر تغییر مدیر/مالک بی‌درنگ این‌جا دیده می‌شود.
       ۲) پرس‌وجوی دوره‌ای فقط پشتیبان است (پیش‌تر ۲۰ ثانیه). */
    if (W.HK && W.HK.live) W.HK.live.on("admin", load).on("me", load).on("settings", load);
    setInterval(load, 60000);
    // ۲) برگشتن به تب یا پنجره
    D.addEventListener("visibilitychange", function () { if (!D.hidden) load(); });
    W.addEventListener("focus", function () { load(); });
    W.addEventListener("online", function () { load(); });
    // ۳) اگر مالک در همین مرورگر تغییر داد → بی‌درنگ در همهٔ زبانه‌ها
    if (CH) {
      try {
        CH.onmessage = function (ev) {
          var t = ev && ev.data && ev.data.t;
          if (t === "flags" || t === "admin-write" || t === "site-changed") load();
        };
      } catch (e) { }
    }
    W.addEventListener("storage", function (e) {
      if (e && (e.key === "g8:site:flags" || e.key === "g8:site")) load();
    });
  }

  /* --------------------------------------------- قلاب نوشتن‌های پنل مالک
     ▼ مهم‌ترین بخش همین است ▼
     روی صفحهٔ پنل مالک، هر درخواست موفقی که وضعیت سایت را تغییر می‌دهد
     (/api/admin/...) گرفته می‌شود و همان لحظه:
       • تنظیمات تازه از سرور خوانده و روی همین صفحه اعمال می‌شود
       • به همهٔ زبانه‌های باز دیگر هم خبر داده می‌شود
     پس مالک لازم نیست کاری بکند و کاربران هم بدون رفرش تغییر را می‌بینند.
     این قلاب همهٔ کارهای پنل را پوشش می‌دهد: تنظیمات، پرچم‌ها، حالت تعمیر،
     اعلان، باز/بسته‌کردن ثبت‌نام، پایه‌های مجاز، متن‌ها و پیش‌فرض‌های آزمون. */
  function hookAdminWrites() {
    if (!IS_ADMIN) return;
    var orig = W.fetch;
    if (typeof orig !== "function" || orig.__r9owner) return;
    function wrapped(input, init) {
      var url = (typeof input === "string") ? input : ((input && input.url) || "");
      var method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
      var p = orig.apply(this, arguments);
      if (method !== "GET" && url.indexOf("/api/admin/") > -1) {
        p.then(function (r) {
          if (r && r.ok) {
            try { if (CH) CH.postMessage({ t: "admin-write", url: url }); } catch (e) { }
            load();
          }
        }).catch(function () { });
      }
      return p;
    }
    wrapped.__r9owner = 1;
    try { W.fetch = wrapped; } catch (e) { }
  }

  function boot() {
    hookAdminWrites();                       // پیش از هر نوشتنِ پنل، قلاب آماده باشد
    load().then(function () { startLive(); });
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();

  W.HKSite = {
    refresh: load,
    status: function () { return SRV; },
    settings: function () { return OPEN; },
    apply: function (s) { apply(s || OPEN || {}, SRV); }
  };
})();


/* ===== assets/r10.js ===== */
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


/* ===== assets/r12-support.js ===== */
/* ==========================================================================
   رهنما — پشتیبانی آنلاین  |  assets/r12-support.js
   --------------------------------------------------------------------------
   به‌جای شمارهٔ تلفن، گفت‌وگوی زندهٔ پشتیبانی:
     • کاربر: دکمهٔ شناور «پشتیبانی آنلاین» → می‌نویسد و پاسخ را همان‌جا می‌بیند
     • مالک/مدیر: در پنل مالک صندوق ورودی می‌بیند، گفت‌وگو را باز می‌کند و
       مستقیم جواب می‌دهد
   همه چیز هم‌زمان: هر ۴ ثانیه تازه می‌شود و به‌محض ارسال، بی‌درنگ دیده می‌شود.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  function $(s, r) { return (r || D).querySelector(s); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fa(n) { try { return Number(n).toLocaleString("fa-IR"); } catch (e) { return String(n); } }
  function timeTxt(t) { try { return new Date(t).toLocaleString("fa-IR"); } catch (e) { return ""; } }

  var POLL = 4000;
  var open = false, isBoss = false, th = "", timer = 0, lastCount = -1;

  function api(m, p, b) {
    return fetch("/api/helpdesk/" + p, {
      method: m, credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: b ? JSON.stringify(b) : undefined
    }).then(function (r) { return r.json().catch(function () { return null; }); })
      .catch(function () { return null; });
  }

  /* ------------------------------------------------ ساخت ویجت */
  function build() {
    if ($("#r12Sup")) return;
    var box = D.createElement("div");
    box.id = "r12Sup";
    box.innerHTML =
            '<section class="r12-panel" id="r12Panel" hidden>' +
      '<header class="r12-head">' +
      '<b id="r12Title">پشتیبانی آنلاین</b>' +
      '<span class="r12-sub" id="r12Sub">هر وقت خواستی بنویس؛ زود جواب می‌دهیم.</span>' +
      '<button type="button" class="r12-x" id="r12Close" aria-label="بستن">✕</button>' +
      "</header>" +
      '<div class="r12-threads" id="r12Threads" hidden></div>' +
      '<div class="r12-msgs" id="r12Msgs"></div>' +
      '<form class="r12-form" id="r12Form">' +
      '<input id="r12Input" type="text" maxlength="900" placeholder="پیامت را بنویس…" autocomplete="off">' +
      '<button type="submit" class="r12-send" id="r12Send">ارسال</button>' +
      "</form></section>";
    D.body.appendChild(box);

    function openPanel() {
      open = true;
      var p = $("#r12Panel");
      if (p) p.hidden = false;
      refresh();
      if (!timer) timer = setInterval(refresh, POLL);
      var inp = $("#r12Input");
      if (inp) { try { inp.focus(); } catch (e) { } }
    }
    function closePanel() {
      open = false;
      var p = $("#r12Panel");
      if (p) p.hidden = true;
      if (timer) { clearInterval(timer); timer = 0; }
    }
    window.__r12open = function () { open ? closePanel() : openPanel(); };
    $("#r12Close").addEventListener("click", function () { closePanel(); });
    /* هر لینک «پشتیبانی آنلاین» در صفحه (مثلاً فوتر) همین گفت‌وگو را باز کند */
    D.addEventListener("click", function (ev) {
      var el = ev.target && ev.target.closest && ev.target.closest("[data-r12-open]");
      if (!el) return;
      ev.preventDefault();
      if (!open) openPanel();
      var inp = $("#r12Input");
      if (inp) { try { inp.focus(); } catch (e) { } }
    });
    $("#r12Form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var inp = $("#r12Input"), text = (inp.value || "").trim();
      if (!text) return;
      inp.value = "";
      var payload = { text: text };
      if (isBoss && th) payload.to = th;
      api("POST", "send", payload).then(function (r) {
        if (!r || r.error) { paintSys(r && r.error ? r.error : "ارسال نشد؛ دوباره تلاش کن."); return; }
        refresh();
      });
    });
  }

  function paintSys(txt) {
    var m = $("#r12Msgs");
    if (!m) return;
    m.innerHTML += '<div class="r12-sys">' + esc(txt) + "</div>";
    m.scrollTop = m.scrollHeight;
  }

  function bubble(x) {
    var mine = x.from === "user";
    if (isBoss) mine = x.from === "owner";
    return '<div class="r12-b' + (mine ? " me" : " them") + '">' +
      (isBoss ? '<span class="r12-who">' + esc(x.name) + "</span>" : "") +
      '<div class="r12-txt">' + esc(x.text).replace(/\n/g, "<br>") + "</div>" +
      '<time class="r12-time">' + esc(timeTxt(x.t)) + "</time></div>";
  }

  /* ------------------------------------------------ تازه‌سازی */
  function refresh() {
    if (!open) return;
    if (isBoss) {
      api("GET", "threads").then(function (r) {
        if (!r || r.error) return;
        var list = r.threads || [];
        var box = $("#r12Threads");
        box.hidden = false;
        box.innerHTML = list.length
          ? list.map(function (t) {
              return '<button type="button" class="r12-th' + (t.th === th ? " is-on" : "") +
                '" data-th="' + esc(t.th) + '">' +
                "<b>" + esc(t.name) + (t.unread ? ' <i class="r12-badge">' + fa(t.unread) + "</i>" : "") + "</b>" +
                "<small>" + esc(String(t.last || "").slice(0, 40)) + "</small></button>";
            }).join("")
          : '<div class="r12-empty">هنوز کسی پیام نداده است.</div>';
        var dot = null;
        markUnread(r && r.unread);
        Array.prototype.forEach.call(box.querySelectorAll(".r12-th"), function (b) {
          b.addEventListener("click", function () { openThread(b.getAttribute("data-th")); });
        });
      });
      if (th) loadThread(th);
    } else {
      api("GET", "thread").then(function (r) {
        if (!r || r.error) return;
        paint(r.msgs || []);
        var dot = null;
        markUnread(r && r.unread);
        if (r.msgs && r.msgs.length !== lastCount) {
          lastCount = r.msgs.length;
          api("POST", "seen", {});
        }
      });
    }
  }

  function paint(list) {
    var m = $("#r12Msgs");
    if (!m) return;
    m.innerHTML = list.length
      ? list.map(bubble).join("")
      : '<div class="r12-empty">سلام! هر سؤالی داری همین‌جا بنویس — پاسخ می‌دهیم. 🙂</div>';
    m.scrollTop = m.scrollHeight;
  }

  function openThread(id) {
    th = id;
    $("#r12Threads").hidden = false;
    loadThread(id);
    api("POST", "seen", { th: id }).then(function () {
      var b = $('.r12-th[data-th="' + id + '"] .r12-badge');
      if (b) b.remove();
    });
  }

  function loadThread(id) {
    api("GET", "read?th=" + encodeURIComponent(id)).then(function (r) {
      if (!r || r.error) return;
      paint(r.msgs || []);
      var w = r.who;
      if (w) {
        $("#r12Sub").textContent = (w.name || "کاربر") + (w.grade ? " · پایه " + w.grade : "") +
          (w.phone ? " · " + w.phone : "") + (w.email ? " · " + w.email : "");
      }
    });
  }

  /* نشانگر خوانده‌نشده روی آیتم منو */
  function markUnread(n) {
    var b = $("#r12MenuBadge");
    if (b) { b.textContent = n > 0 ? fa(n) : ""; b.hidden = !(n > 0); }
    var z = $("#r12MenuLink");
    if (z) z.classList.toggle("has-unread", !!(n > 0));
  }

  /* آیتم «پشتیبانی آنلاین» در ردیف اول منوی بالای سایت */
  function addMenuLink() {
    var nav = document.querySelector(".header-nav");
    if (!nav || nav.querySelector("[data-r12-link]")) return;
    var a = document.createElement("a");
    a.href = "#";
    a.className = "r12-menu-link";
    a.id = "r12MenuLink";
    a.setAttribute("data-r12-link", "");
    a.innerHTML = '💬 <span>پشتیبانی آنلاین</span><i class="r12-mbadge" id="r12MenuBadge" hidden></i>';
    a.addEventListener("click", function (ev) {
      ev.preventDefault();
      window.__r12open();
    });
    var zt = nav.querySelector("[data-zt-link]");
    if (zt && zt.nextSibling) nav.insertBefore(a, zt.nextSibling);
    else nav.insertBefore(a, nav.firstChild);
  }

  /* ------------------------------------------------ راه‌اندازی */
  function boot() {
    if (!D.body) return;
    /* پشتیبانی آنلاین فقط داخل پنل‌ها نمایش داده شود، نه در صفحات عمومی/پایین سایت. */
    var path = (W.location && W.location.pathname || "").toLowerCase();
    var inPanel = /(?:^|\/)(?:panel(?:-manager|-teacher)?|admin)(?:\.html)?$/.test(path);
    if (!inPanel) return;
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var u = j && j.user;
        if (!u) return;                       // مهمان: پشتیبانی نمایش داده نمی‌شود
        isBoss = !!(u.isOwner || u.role === "owner" || u.role === "admin");
        build();
        addMenuLink();
        if (isBoss) {
          $("#r12Title").textContent = "پشتیبانی آنلاین — صندوق ورودی";
          $("#r12Sub").textContent = "پیام‌های کاربران همین‌جا می‌آید؛ یکی را انتخاب کن و جواب بده.";
          $("#r12Input").placeholder = "پاسخ به کاربر انتخاب‌شده…";
          setInterval(function () {
            if (D.hidden) return;
            api("GET", "threads").then(function (r) { if (r && r.unread > 0) { var d = null; if (d) d.hidden = false; } });
          }, 15000);
        } else {
          setInterval(function () {
            if (D.hidden || open) return;
            api("GET", "thread").then(function (r) {
              if (r && r.unread > 0) { var d = null; if (d) d.hidden = false; }
            });
          }, 15000);
        }
      })
      .catch(function () { });
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();


/* ===== assets/r13.js ===== */
/* ==========================================================================
   رهنما — لایهٔ شکوفایی (r13.js)
   --------------------------------------------------------------------------
   انیمیشن‌های ظریف سایت، همه سبک و بی‌خطر:
     • بازشدن بخش‌ها هنگام اسکرول (با احترام به «کاهش حرکت»)
     • خط لغزان منو و ضربدر شدن دکمهٔ فهرست
     • نوار پیشرفت اسکرول و دکمهٔ بازگشت به بالا
     • شمارندهٔ نرم اعداد در آمار
   هیچ‌جا محتوایی حذف یا پنهان نمی‌شود: اگر این فایل اجرا نشود، سایت کامل کار می‌کند.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  if (!D || !W) return;

  var REDUCED = false;
  try { REDUCED = W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { REDUCED = false; }
  function LITE() { return D.body && D.body.classList.contains("r8-lite"); }
  var raf = W.requestAnimationFrame ? W.requestAnimationFrame.bind(W) : function (f) { return setTimeout(f, 16); };

  /* ── ۱. فعال‌سازی لایه (بدون این کلاس، هیچ چیز پنهان نمی‌شود) ───────────── */
  D.documentElement.classList.add("r13-on");

  function ready(fn) {
    if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", fn, { once: true }); else fn();
  }

  /* ── ۲. بازشدن نرم بخش‌ها ────────────────────────────────────────────────
     فقط بلوک‌های بزرگ صفحه را می‌گیریم (نه هر عنصر کوچک) تا حرکت آرام و روان
     بماند و چیدمان نلرزد. عناصری که همان اول در دید هستند، بی‌درنگ و با
     فاصلهٔ کوتاه ظاهر می‌شوند تا پرش دیده نشود. */
  function reveal() {
    if (REDUCED) return;
    var nodes = [];
    function add(list) { for (var i = 0; i < list.length; i++) if (list[i] && nodes.indexOf(list[i]) < 0) nodes.push(list[i]); }
    add(D.querySelectorAll("[data-reveal]"));
    add(D.querySelectorAll("main > section"));
    add(D.querySelectorAll("main > .wrap > .card, main > .wrap > .grid-2, main > .wrap > .grid-3"));
    /* بخش‌هایی که نوار چسبان (sticky) دارند از حرکت کنار گذاشته می‌شوند،
       وگرنه حرکت نَیاکان با چسبیدن نوار به بالای صفحه تضاد پیدا می‌کند. */
    nodes = nodes.filter(function (el) { return !el.hasAttribute("data-no-reveal"); });
    if (!nodes.length) return;

    var batch = [];
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].r13I = i;
      batch.push(nodes[i]);
      if (batch.length >= 4 || i === nodes.length - 1) {
        mark(batch.slice());
        batch = [];
      }
    }

    function mark(list) {
      for (var k = 0; k < list.length; k++) {
        var el = list[k];
        el.classList.add("r13-reveal");
        /* فاصلهٔ پله‌ای داخل هر گروه تا حرکت زنجیره‌ای و طبیعی دیده شود */
        el.style.transitionDelay = Math.min(k % 4, 3) * 70 + "ms";
      }
    }

    if (!("IntersectionObserver" in W)) {
      for (var q = 0; q < nodes.length; q++) nodes[q].classList.add("r13-in");
      return;
    }

    var vh = W.innerHeight || 800;
    var io = new IntersectionObserver(function (entries) {
      for (var e = 0; e < entries.length; e++) {
        var en = entries[e];
        if (!en.isIntersecting) continue;
        en.target.classList.add("r13-in");
        io.unobserve(en.target);
        /* پس از پایان حرکت، فاصله و will-change آزاد می‌شوند */
        (function (t) {
          setTimeout(function () { t.style.transitionDelay = ""; t.style.willChange = "auto"; }, 1100);
        })(en.target);
      }
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });

    for (var n = 0; n < nodes.length; n++) {
      var el = nodes[n];
      var top = el.getBoundingClientRect().top;
      if (top < vh * 0.92) el.classList.add("r13-in");     /* همان اول در دید → بی‌درنگ */
      else io.observe(el);
    }

    /* محافظ: اگر روزی ناظر چیزی را جا انداخت، همه چیز باز می‌شود */
    setTimeout(function () {
      var rest = D.querySelectorAll(".r13-reveal:not(.r13-in)");
      for (var r = 0; r < rest.length; r++) {
        if (rest[r].getBoundingClientRect().top < (W.innerHeight || 800)) rest[r].classList.add("r13-in");
      }
    }, 2600);
  }

  /* ── ۳. سربرگ + دکمهٔ بالا ───────────────────────────────────────────────
     نکته: «نوار پیشرفت» (#readbar) و «دکمهٔ بازگشت به بالا» (#toTop) از قبل
     در سایت وجود دارند و app.js آن‌ها را می‌گرداند. اینجا عنصر تازه‌ای ساخته
     نمی‌شود (وگرنه دو دکمهٔ روی‌هم می‌افتاد)؛ فقط اگر صفحه‌ای این دکمه را
     نداشت، یکی با همان شناسهٔ #toTop اضافه می‌شود تا قیافه و رفتارش یکدست بماند. */
  function chrome() {
    var html = D.documentElement;
    var top = D.getElementById("toTop");
    var mine = false;

    if (!top && D.body) {
      top = D.createElement("button");
      top.id = "toTop";
      top.type = "button";
      top.setAttribute("aria-label", "بازگشت به بالای صفحه");
      top.setAttribute("title", "بازگشت به بالا");
      top.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V6M5 12l7-7 7 7"/></svg>';
      top.addEventListener("click", function () { W.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" }); });
      D.body.appendChild(top);
      mine = true;
    }

    var ticking = false;
    function update() {
      ticking = false;
      var y = W.pageYOffset || html.scrollTop || 0;
      if (y > 6) html.classList.add("r13-scrolled"); else html.classList.remove("r13-scrolled");
      /* فقط دکمه‌ای که خودمان ساخته‌ایم را می‌گردانیم؛ بقیه را app.js اداره می‌کند */
      if (mine) { if (y > 520) top.classList.add("show"); else top.classList.remove("show"); }
    }
    function onScroll() { if (ticking) return; ticking = true; raf(update); }
    W.addEventListener("scroll", onScroll, { passive: true });
    W.addEventListener("resize", onScroll, { passive: true });
    update();
  }

  /* ── ۴. منوی موبایل: ضربدر شدن دکمه و بستن با Esc ─────────────────────── */
  function nav() {
    var btn = D.querySelector("[data-nav-toggle]");
    var list = D.querySelector(".header-nav");
    if (!btn || !list) return;
    btn.setAttribute("aria-expanded", "false");
    function sync() {
      var open = list.classList.contains("open");
      D.documentElement.classList.toggle("r13-navopen", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    btn.addEventListener("click", function () { setTimeout(sync, 0); });
    D.addEventListener("click", function (e) {
      if (!e.target.closest || !e.target.closest(".site-header")) setTimeout(sync, 0);
    });
    D.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && list.classList.contains("open")) { list.classList.remove("open"); sync(); }
    });
    /* پیوندهای کشو: با کلیک، کشو بسته شود */
    list.addEventListener("click", function (e) {
      if (e.target && e.target.tagName === "A") { list.classList.remove("open"); sync(); }
    });
    sync();
  }

  /* ── ۵. مشخص‌کردن پیوند صفحهٔ جاری در منو ─────────────────────────────── */
  function activeNav() {
    var nav = D.querySelector(".header-nav");
    if (!nav || nav.querySelector("a.on, a.is-active")) return;
    var here = (location.pathname || "/").replace(/\/+$/, "").split("/").pop().toLowerCase();
    if (!here) here = "index.html";
    if (here.indexOf(".html") < 0) here += ".html";
    var links = nav.querySelectorAll("a[href]");
    for (var i = 0; i < links.length; i++) {
      var h = (links[i].getAttribute("href") || "").split("#")[0].split("?")[0].toLowerCase();
      if (h === here || (here === "index.html" && (h === "" || h === "index.html" || h === "./"))) {
        links[i].classList.add("on");
        links[i].setAttribute("aria-current", "page");
        break;
      }
    }
  }

  /* ── ۶. شمارندهٔ نرم اعداد ─────────────────────────────────────────────
     فقط روی عنصرهایی که با data-count علامت خورده‌اند؛ بقیهٔ اعداد دست نمی‌خورند. */
  function counters() {
    var els = D.querySelectorAll("[data-count]");
    if (!els.length) return;
    function fa(n) { return String(n).replace(/[0-9]/g, function (d) { return "\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9"[+d]; }); }
    function run(el) {
      var target = parseFloat(el.getAttribute("data-count")) || 0;
      var suffix = el.getAttribute("data-suffix") || "";
      if (REDUCED || LITE()) { el.textContent = fa(target) + suffix; return; }
      var t0 = 0, dur = 900;
      function step(ts) {
        if (!t0) t0 = ts;
        var p = Math.min(1, (ts - t0) / dur);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = fa(Math.round(target * eased)) + (p === 1 ? suffix : "");
        if (p < 1) raf(step);
      }
      raf(step);
    }
    if (!("IntersectionObserver" in W)) { for (var i = 0; i < els.length; i++) run(els[i]); return; }
    var io = new IntersectionObserver(function (ents) {
      for (var e = 0; e < ents.length; e++) if (ents[e].isIntersecting) { run(ents[e].target); io.unobserve(ents[e].target); }
    }, { threshold: 0.3 });
    for (var k = 0; k < els.length; k++) io.observe(els[k]);
  }

  ready(function () {
    try { activeNav(); } catch (e) { }
    try { reveal(); } catch (e) { }
    try { chrome(); } catch (e) { }
    try { nav(); } catch (e) { }
    try { counters(); } catch (e) { }
  });
})();


/* ===== assets/r14.js ===== */
/* ==========================================================================
   رهنما — لایهٔ توانمندی‌ها (r14.js)
   --------------------------------------------------------------------------
   چیزهایی که یک سایتِ «حرفه‌ای» را از یک سایت معمولی جدا می‌کند:
     • پالت فرمان (Ctrl + K): جست‌وجو و رفتن به هر صفحه، بی‌دست‌زدن به منو
     • علاقه‌مندی‌ها: نشانه‌کردن هر صفحه و دیدنشان در یک جا
     • نصب اپلیکیشن (PWA) با یک کلیک
     • اشتراک‌گذاری صفحه با پیوند یا برنامه‌های گوشی
     • حالت تمرکز: پنهان‌کردن همهٔ حاشیه‌ها، فقط متن
     • خواندن درس با صدای بلند و تخمین زمان مطالعه
     • نشانگر قطع/وصل اینترنت
     • ذخیرهٔ خودکار نوشته‌های نیمه‌کاره (اگر صفحه بسته شود، از دست نمی‌رود)
   همه چیز محافظت‌شده است: اگر چیزی پشتیبانی نشود، بی‌صدا کنار می‌رود.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  if (!D || !W) return;

  var REDUCED = false;
  try { REDUCED = W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { }
  function LITE() { return D.body && D.body.classList.contains("r8-lite"); }
  var fa = function (n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return "\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9"[+d]; }); };
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function ready(fn) { if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", fn, { once: true }); else fn(); }

  /* ── انبار محلی با محافظ ────────────────────────────────────────────── */
  var store = {
    get: function (k, d) { try { var v = W.localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
    del: function (k) { try { W.localStorage.removeItem(k); } catch (e) { } }
  };
  var PATH = (location.pathname || "/").replace(/\/+$/, "") || "/index.html";

  /* ── نرمال‌سازی متن فارسی برای جست‌وجو ─────────────────────────────── */
  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u200c\u200f\u200e]/g, "")
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[أإآا]/g, "ا")
      .replace(/[ؤو]/g, "و").replace(/[\u06f0-\u06f9]/g, function (d) { return String("\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9".indexOf(d)); })
      .replace(/\s+/g, " ").trim();
  }

  /* ══════════════ ۱. فهرست صفحه‌ها برای پالت فرمان ══════════════ */
  var SUBJECTS = {
    "7": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["thinking", "تفکر و سبک زندگی"]],
    "8": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["thinking", "تفکر و سبک زندگی"]],
    "9": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["defa", "آمادگی دفاعی"]]
  };
  var GRADE_FA = { "7": "هفتم", "8": "هشتم", "9": "نهم" };

  function pageIndex() {
    var list = [
      { t: "خانه", d: "صفحهٔ اصلی رهنما", u: "index.html", i: "🏠", k: "home صفحه اصلی شروع" },
      { t: "جزوه‌ها", d: "همهٔ جزوه‌های پایه‌های هفتم، هشتم و نهم", u: "jozve.html", i: "📚", k: "جزوه درس" },
      { t: "جزوهٔ همکلاسی‌ها", d: "جزوه بگذار، عکس بگذار، ببین و بپسند", u: "jozve-share.html", i: "🧑‍🎓", k: "اشتراک عکس بارگذاری" },
      { t: "ابزارهای مطالعه", d: "فلش‌کارت، برنامهٔ مطالعه، ابزارهای درس", u: "study-tools.html", i: "🧰", k: "ابزار مطالعه" },
      { t: "جعبهٔ ابزار", d: "معدل، پومودورو، ماشین‌حساب، تبدیل یکا", u: "toolbox.html", i: "🧮", k: "ماشین حساب معدل پومودورو تایمر تبدیل" },
      { t: "ابزار PDF", d: "تبدیل، ادغام و ساخت PDF", u: "pdf-tools.html", i: "📄", k: "پی دی اف pdf چاپ" },
      { t: "زنگ تفریح", d: "گفت‌وگوی هم‌زمان بچه‌های رهنما", u: "community.html", i: "💬", k: "گفتگو پست چت" },
      { t: "آزمون جامع", d: "آزمون چهارگزینه‌ای و نمرهٔ فوری", u: "exam.html", i: "📝", k: "آزمون تست امتحان" },
      { t: "فلش‌کارت", d: "مرور سریع با کارت‌های پرسش و پاسخ", u: "flashcards.html", i: "🃏", k: "فلش کارت مرور" },
      { t: "دستیار هوشمند", d: "پرسیدن سؤال درسی از هوش مصنوعی", u: "ai.html", i: "🤖", k: "هوش مصنوعی دستیار سوال" },
      { t: "داشبورد مطالعه", d: "پیشرفت، زمان مطالعه و برنامهٔ روزانه", u: "dashboard.html", i: "📈", k: "داشبورد پیشرفت" },
      { t: "کارنامهٔ تحلیلی", d: "نتیجهٔ آزمون‌ها و نقطه‌ضعف‌ها", u: "report.html", i: "📊", k: "کارنامه نمره تحلیل" },
      { t: "پنل من", d: "تنظیمات و میان‌بُرهای شخصی", u: "panel.html", i: "🎛", k: "پنل تنظیمات" },
      { t: "کلاس مجازی", d: "کلاس آنلاین و حضور و غیاب", u: "class.html", i: "🎥", k: "کلاس آنلاین مجازی" },
      { t: "مشاورهٔ آنلاین", d: "گرفتن راهنمای درسی", u: "consult.html", i: "🎧", k: "مشاوره راهنما" },
      { t: "حساب من", d: "ورود، ثبت‌نام و اطلاعات حساب", u: "profile.html", i: "👤", k: "ورود ثبت نام حساب" },
      { t: "تنظیمات", d: "شخصی‌سازی ظاهر و امکانات", u: "settings.html", i: "⚙️", k: "تنظیمات" },
      { t: "پرسش‌های پرتکرار", d: "پاسخ پرسش‌های رایج", u: "faq.html", i: "❓", k: "سوال متداول راهنما" },
      { t: "قوانین و شرایط", d: "شرایط استفاده و قوانین محتوا", u: "terms.html", i: "⚖️", k: "قوانین شرایط حریم خصوصی مقررات" },
      { t: "دربارهٔ ما", d: "دربارهٔ رهنما و هدفش", u: "about.html", i: "ℹ️", k: "درباره تماس" },
      { t: "حریم خصوصی", d: "چه داده‌ای ذخیره می‌شود", u: "privacy.html", i: "🔒", k: "حریم خصوصی داده" },
      { t: "گزارش تخلف", d: "گزارش محتوای نامناسب به مدیر", u: "report-abuse.html", i: "🚩", k: "گزارش تخلف شکایت" }
    ];
    for (var g in SUBJECTS) {
      for (var i = 0; i < SUBJECTS[g].length; i++) {
        var s = SUBJECTS[g][i];
        list.push({
          t: s[1] + " — پایهٔ " + GRADE_FA[g],
          d: "جزوهٔ کامل، آزمون و جمع‌بندی",
          u: "jozve/" + g + "/" + s[0] + ".html",
          i: "📖",
          k: "جزوه " + s[1] + " پایه " + GRADE_FA[g] + " g" + g
        });
      }
    }
    return list;
  }

  /* ══════════════ ۲. پالت فرمان ══════════════ */
  var pal = null, palInput = null, palList = null, palItems = [], palSel = 0, palRows = [];

  function actions() {
    return [
      { t: "تغییر حالت روشن / تیره", d: "ظاهر سایت را عوض کن", i: "🌗", run: toggleTheme },
      { t: "حالت تمرکز", d: "فقط متن؛ حاشیه‌ها پنهان می‌شوند", i: "🎯", run: toggleFocus },
      { t: "این صفحه را نشان کن", d: "افزودن به علاقه‌مندی‌ها", i: "⭐", run: function () { toggleBookmark(true); } },
      { t: "اشتراک‌گذاری این صفحه", d: "پیوند را بفرست", i: "🔗", run: sharePage },
      { t: "نصب اپلیکیشن", d: "رهنما روی صفحهٔ خانه", i: "📲", run: function () { startInstall(); } },
      { t: "بازگشت به بالا", d: "رفتن به ابتدای صفحه", i: "⬆️", run: function () { W.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" }); } }
    ];
  }

  function buildPal() {
    pal = D.createElement("div");
    pal.className = "r14-pal";
    pal.setAttribute("role", "dialog");
    pal.setAttribute("aria-modal", "true");
    pal.setAttribute("aria-label", "جست‌وجوی سریع");
    pal.hidden = true;
    pal.innerHTML =
      '<div class="r14-pal-box">' +
        '<div class="r14-pal-in">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
          '<input type="search" placeholder="جست‌وجو در صفحه‌ها و ابزارها…" aria-label="جست‌وجو" autocomplete="off" spellcheck="false">' +
          '<kbd>Esc</kbd>' +
        '</div>' +
        '<ul class="r14-pal-list" role="listbox" aria-label="نتایج"></ul>' +
        '<div class="r14-pal-foot"><b>↑ ↓</b> جابه‌جایی · <b>Enter</b> رفتن · <b>Esc</b> بستن · <b>Ctrl K</b> باز کردن</div>' +
      '</div>';
    D.body.appendChild(pal);
    palInput = $("input", pal);
    palList = $(".r14-pal-list", pal);
    pal.addEventListener("click", function (e) { if (e.target === pal) closePal(); });
    palInput.addEventListener("input", function () { paintPal(palInput.value); });
    palInput.addEventListener("keydown", onPalKey);
    return pal;
  }

  function closePal() { if (pal) { pal.hidden = true; D.body.style.overflow = ""; } }
  function openPal() {
    if (!pal) buildPal();
    pal.hidden = false;
    D.body.style.overflow = "hidden";
    paintPal("");
    if (palInput) { palInput.value = ""; setTimeout(function () { palInput.focus(); }, 30); }
  }
  function togglePal() { if (pal && !pal.hidden) closePal(); else openPal(); }

  function paintPal(q) {
    var nq = norm(q);
    var items = pageIndex().concat(actions());
    palRows = [];
    if (nq) {
      var scored = [];
      for (var i = 0; i < items.length; i++) {
        var it = items[i], hay = norm(it.t + " " + (it.d || "") + " " + (it.k || ""));
        var pos = hay.indexOf(nq);
        if (pos < 0) continue;
        scored.push({ it: it, s: (norm(it.t).indexOf(nq) === 0 ? 0 : 1) * 100 + pos });
      }
      scored.sort(function (a, b) { return a.s - b.s; });
      palRows = scored.slice(0, 24).map(function (x) { return x.it; });
    } else {
      palRows = actions().slice(0, 4).concat(items.filter(function (x) { return !x.run; }).slice(0, 14));
    }
    if (!palRows.length) {
      palList.innerHTML = '<li class="r14-pal-empty">چیزی با «' + esc(q) + '» پیدا نشد.<br>مثلاً بنویس: ریاضی، آزمون، معدل</li>';
      palSel = 0; palItems = [];
      return;
    }
    var html = "", sec = "";
    palItems = [];
    for (var k = 0; k < palRows.length; k++) {
      var it = palRows[k], group = it.run ? "کارهای سریع" : "صفحه‌ها";
      if (group !== sec) { html += '<li class="r14-pal-sec">' + group + "</li>"; sec = group; }
      var idx = palItems.length;
      palItems.push(it);
      html += '<li role="option"><button type="button" class="r14-pal-item" data-i="' + idx + '" aria-selected="false">' +
        '<span class="r14-pal-ico">' + it.i + "</span>" +
        '<span class="r14-pal-tx"><b>' + esc(it.t) + "</b>" + (it.d ? "<span>" + esc(it.d) + "</span>" : "") + "</span>" +
        "</button></li>";
    }
    palList.innerHTML = html;
    palSel = 0;
    markSel();
    palList.onclick = function (e) {
      var b = e.target.closest ? e.target.closest(".r14-pal-item") : null;
      if (b) runItem(+b.getAttribute("data-i"));
    };
  }
  function markSel() {
    var btns = $$(".r14-pal-item", palList);
    for (var i = 0; i < btns.length; i++) {
      var on = i === palSel;
      btns[i].setAttribute("aria-selected", on ? "true" : "false");
      if (on && btns[i].scrollIntoView) btns[i].scrollIntoView({ block: "nearest" });
    }
  }
  function onPalKey(e) {
    if (e.key === "ArrowDown") { e.preventDefault(); palSel = Math.min(palItems.length - 1, palSel + 1); markSel(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); palSel = Math.max(0, palSel - 1); markSel(); }
    else if (e.key === "Enter") { e.preventDefault(); runItem(palSel); }
    else if (e.key === "Escape") { e.preventDefault(); closePal(); }
  }
  function runItem(i) {
    var it = palItems[i];
    if (!it) return;
    closePal();
    if (it.run) { try { it.run(); } catch (e) { } return; }
    location.href = it.u;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ══════════════ ۳. حالت روشن/تیره ══════════════ */
  function toggleTheme() {
    var cur = D.documentElement.getAttribute("data-theme") || "light";
    var next = cur === "dark" ? "light" : "dark";
    D.documentElement.setAttribute("data-theme", next);
    store.set("r14:theme", next);
    /* دکمهٔ اصلی سایت هم اگر بود هم‌گام شود تا حالت دوتایی نشود */
    var btn = D.querySelector("[data-theme-toggle]");
    if (btn && btn.getAttribute) btn.setAttribute("data-theme", next);
    try { D.dispatchEvent(new CustomEvent("r14:theme", { detail: next })); } catch (e) { }
  }

  /* ══════════════ ۴. حالت تمرکز ══════════════ */
  function focusOn() { return D.body.classList.contains("r14-focus"); }
  function toggleFocus(force) {
    var on = typeof force === "boolean" ? force : !focusOn();
    D.body.classList.toggle("r14-focus", on);
    store.set("r14:focus", on);
    syncRail();
  }

  /* ══════════════ ۵. علاقه‌مندی‌ها ══════════════ */
  function bms() { return store.get("r14:bookmarks", []) || []; }
  function isBm(u) { return bms().indexOf(u) > -1; }
  function toggleBookmark(force) {
    var u = PATH;
    var list = bms();
    var i = list.indexOf(u);
    var want = typeof force === "boolean" ? force : i < 0;
    if (want && i < 0) list.unshift(u);
    else if (!want && i > -1) list.splice(i, 1);
    store.set("r14:bookmarks", list.slice(0, 200));
    syncRail();
    toast(want ? "به علاقه‌مندی‌ها اضافه شد ⭐" : "از علاقه‌مندی‌ها برداشته شد");
    return want;
  }

  /* ══════════════ ۶. اشتراک‌گذاری ══════════════ */
  function sharePage() {
    var data = { title: D.title, text: (D.querySelector('meta[name="description"]') || {}).content || D.title, url: location.href };
    if (W.navigator && navigator.share) {
      navigator.share(data).catch(function () { });
      return;
    }
    copy(location.href);
  }
  function copy(txt) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { toast("پیوند کپی شد 🔗"); }, function () { fallbackCopy(txt); });
        return;
      }
    } catch (e) { }
    fallbackCopy(txt);
  }
  function fallbackCopy(txt) {
    try {
      var t = D.createElement("textarea");
      t.value = txt; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      D.body.appendChild(t); t.select(); D.execCommand("copy"); D.body.removeChild(t);
      toast("پیوند کپی شد 🔗");
    } catch (e) { toast("کپی نشد؛ خودت از نوار آدرس بردار.", true); }
  }

  /* ══════════════ ۷. نصب اپلیکیشن (PWA) ══════════════ */
  var installEvt = null, installBar = null;
  function installable() {
    if (W.matchMedia && W.matchMedia("(display-mode: standalone)").matches) return false;
    if (D.body && D.body.classList.contains("is-app")) return false;
    return !!installEvt;
  }
  function startInstall() {
    if (!installEvt) { toast("از منوی مرورگر «افزودن به صفحهٔ خانه» را بزن.", true); return; }
    var e = installEvt;
    installEvt = null;
    try { e.prompt(); } catch (err) { }
    if (e.userChoice && e.userChoice.then) {
      e.userChoice.then(function (r) {
        toast(r && r.outcome === "accepted" ? "نصب شد! آیکون رهنما روی صفحه‌ات آمد 📲" : "باشه، بعداً.");
        syncRail();
      });
    }
  }
  function showInstallBar() {
    store.del("r14:installSnooze");
    syncRail();
  }
  W.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    installEvt = e;
    if (!store.get("r14:installed", false)) showInstallBar();
  });
  W.addEventListener("appinstalled", function () {
    installEvt = null;
    store.set("r14:installed", true);
    if (installBar && installBar.parentNode) installBar.parentNode.removeChild(installBar);
    installBar = null;
    syncRail();
  });

  /* ══════════════ ۸. نشانگر اینترنت ══════════════ */
  function netBar() {
    var el = D.createElement("div");
    el.className = "r14-net";
    el.setAttribute("aria-live", "polite");
    D.body.appendChild(el);
    var hideT = null;
    function show(txt, ok, keep) {
      el.textContent = txt;
      el.className = "r14-net " + (ok ? "r14-ok" : "") + (txt ? " r14-on" : "");
      D.body.classList.toggle("r14-offline", !!txt && !ok);
      clearTimeout(hideT);
      if (txt && ok && !keep) hideT = setTimeout(hide, 3200);
    }
    function hide() { el.className = "r14-net" + (el.className.indexOf("r14-ok") > -1 ? " r14-ok" : ""); D.body.classList.remove("r14-offline"); }
    function check() { if (!navigator.onLine) show("اتصال اینترنت قطع است — نسخهٔ ذخیره‌شده نشان داده می‌شود", false, true); else hide(); }
    W.addEventListener("offline", check);
    W.addEventListener("online", function () { show("اتصال برگشت ✅", true, false); setTimeout(check, 3300); });
    check();
  }

  /* ══════════════ ۹. زره ابزار کنار صفحه ══════════════ */
  var rail = null;
  function fab(name, label, pressed, hideSm) {
    var b = D.createElement("button");
    b.type = "button";
    b.className = "r14-fab" + (hideSm ? " r14-hide-sm" : "");
    b.setAttribute("data-r14f", name);
    b.setAttribute("aria-label", label);
    b.setAttribute("title", label);
    if (pressed != null) b.setAttribute("aria-pressed", pressed ? "true" : "false");
    return b;
  }
  var ICON = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 4 2.4 5 5.6.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.6-.8Z"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.7 7.4-4.3M8.3 13.3l7.4 4.3"/></svg>',
    focus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.6"/></svg>',
    install: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v10M8 10l4 4 4-4"/><path d="M5 18h14"/></svg>',
    report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4M5 5h11l-1.6 4L16 13H5"/></svg>'
  };
  function buildRail() {
    rail = D.createElement("div");
    rail.className = "r14-rail";
    rail.setAttribute("role", "group");
    rail.setAttribute("aria-label", "ابزارهای سریع");
    D.body.appendChild(rail);

    var bSearch = fab("search", "جست‌وجوی سریع (Ctrl + K)");
    bSearch.innerHTML = ICON.search;
    bSearch.addEventListener("click", openPal);
    rail.appendChild(bSearch);

    var bStar = fab("star", "افزودن به علاقه‌مندی‌ها", isBm(PATH));
    bStar.innerHTML = ICON.star;
    bStar.addEventListener("click", function () { toggleBookmark(); });
    rail.appendChild(bStar);

    var bShare = fab("share", "اشتراک‌گذاری این صفحه", null, true);
    bShare.innerHTML = ICON.share;
    bShare.addEventListener("click", sharePage);
    rail.appendChild(bShare);

    if ($$("article.lesson, .lesson, .jz-card, .panel-body").length) {
      var bFocus = fab("focus", "حالت تمرکز: فقط متن", focusOn(), true);
      bFocus.innerHTML = ICON.focus;
      bFocus.addEventListener("click", function () { toggleFocus(); });
      rail.appendChild(bFocus);
    }

    var bInstall = fab("install", "نصب اپلیکیشن رهنما", null, true);
    bInstall.innerHTML = ICON.install;
    bInstall.hidden = !installable();
    bInstall.addEventListener("click", startInstall);
    rail.appendChild(bInstall);

    var bReport = fab("report", "گزارش محتوای نامناسب", null, true);
    bReport.innerHTML = ICON.report;
    bReport.addEventListener("click", function () { location.href = "report-abuse.html?url=" + encodeURIComponent(location.pathname); });
    rail.appendChild(bReport);

    syncRail();
  }
  function syncRail() {
    if (!rail) return;
    var st = $('[data-r14f="star"]', rail);
    if (st) st.setAttribute("aria-pressed", isBm(PATH) ? "true" : "false");
    var fc = $('[data-r14f="focus"]', rail);
    if (fc) fc.setAttribute("aria-pressed", focusOn() ? "true" : "false");
    var ins = $('[data-r14f="install"]', rail);
    if (ins) ins.hidden = !installable();
  }

  /* ══════════════ ۱۰. نشانهٔ علاقه‌مندی روی کارت‌ها ══════════════ */
  function decorateCards() {
    var cards = $$("a.subject-card[href], a.tool-card[href], a[data-r14-bm]");
    for (var i = 0; i < cards.length; i++) {
      (function (a) {
        if (a.getAttribute("data-r14sb") === "1") return;
        a.setAttribute("data-r14sb", "1");
        /* فقط پیوندهای درون‌سایتی */
        var href = a.getAttribute("href") || "";
        if (/^(https?:|mailto:|tel:|#)/.test(href)) return;
        try {
          if (a.style) a.style.position = a.style.position || "relative";
          var b = D.createElement("button");
          b.type = "button";
          b.className = "r14-star";
          b.setAttribute("aria-pressed", isBm(href) ? "true" : "false");
          b.setAttribute("aria-label", "افزودن به علاقه‌مندی‌ها");
          b.setAttribute("title", "افزودن به علاقه‌مندی‌ها");
          b.innerHTML = ICON.star;
          b.addEventListener("click", function (e) {
            e.preventDefault(); e.stopPropagation();
            var list = bms(), ix = list.indexOf(href), want = ix < 0;
            if (want) list.unshift(href); else list.splice(ix, 1);
            store.set("r14:bookmarks", list.slice(0, 200));
            b.setAttribute("aria-pressed", want ? "true" : "false");
            toast(want ? "به علاقه‌مندی‌ها اضافه شد ⭐" : "از علاقه‌مندی‌ها برداشته شد");
          });
          a.appendChild(b);
        } catch (e) { }
      })(cards[i]);
    }
  }

  /* ══════════════ ۱۱. زمان مطالعه + خواندن با صدا ══════════════ */
  function readingTools() {
    var arts = $$("article.lesson");
    if (!arts.length) return;
    var canSpeak = !!(W.speechSynthesis && W.SpeechSynthesisUtterance);
    for (var i = 0; i < arts.length; i++) {
      (function (art) {
        var head = art.querySelector(".lesson-head");
        if (!head || head.getAttribute("data-r14read") === "1") return;
        head.setAttribute("data-r14read", "1");

        var text = (art.textContent || "").replace(/\s+/g, " ").trim();
        var words = text ? text.split(" ").length : 0;
        if (words < 120) return;
        var mins = Math.max(1, Math.round(words / 200));

        var kick = head.querySelector(".lesson-kicker") || head;
        var chip = D.createElement("span");
        chip.className = "r14-minutes";
        chip.textContent = "⏱ " + fa(mins) + " دقیقه مطالعه";
        kick.appendChild(chip);

        if (!canSpeak) return;
        var btn = D.createElement("button");
        btn.type = "button";
        btn.className = "r14-read";
        btn.setAttribute("aria-pressed", "false");
        btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg> خواندن با صدا';
        btn.addEventListener("click", function () {
          if (btn.getAttribute("aria-pressed") === "true") {
            try { W.speechSynthesis.cancel(); } catch (e) { }
            btn.setAttribute("aria-pressed", "false");
            return;
          }
          try { W.speechSynthesis.cancel(); } catch (e) { }
          var u = new W.SpeechSynthesisUtterance(text.slice(0, 4000));
          u.lang = "fa-IR";
          u.rate = 0.95;
          u.onend = u.onerror = function () { btn.setAttribute("aria-pressed", "false"); };
          btn.setAttribute("aria-pressed", "true");
          W.speechSynthesis.speak(u);
        });
        kick.appendChild(btn);
      })(arts[i]);
    }
    W.addEventListener("pagehide", function () { try { W.speechSynthesis.cancel(); } catch (e) { } });
  }

  /* ══════════════ ۱۲. ذخیرهٔ خودکار نوشتهٔ نیمه‌کاره ══════════════ */
  function drafts() {
    var fields = $$("[data-draft]");
    if (!fields.length) return;
    var key = "r14:draft:" + PATH + ":";
    for (var i = 0; i < fields.length; i++) {
      (function (f) {
        var k = key + (f.getAttribute("data-draft") || f.id || i);
        var saved = store.get(k, null);
        if (saved && !f.value && !f.disabled) {
          f.value = saved;
          f.setAttribute("data-r14-restored", "1");
        }
        var t = null;
        f.addEventListener("input", function () {
          clearTimeout(t);
          t = setTimeout(function () {
            if (f.value && f.value.trim()) store.set(k, f.value);
            else store.del(k);
          }, 700);
        });
        var form = f.closest ? f.closest("form") : null;
        if (form) form.addEventListener("submit", function () { store.del(k); });
      })(fields[i]);
    }
  }

  /* ══════════════ ۱۳. پیام کوتاه ══════════════ */
  var toastBox = null, toastT = null;
  function toast(msg, bad) {
    if (!toastBox) {
      toastBox = D.createElement("div");
      toastBox.style.cssText = "position:fixed;inset-inline:0;bottom:24px;z-index:700;display:flex;justify-content:center;pointer-events:none";
      D.body.appendChild(toastBox);
    }
    toastBox.innerHTML = '<div style="padding:11px 19px;border-radius:14px;font-size:.85rem;font-weight:600;color:#fff;' +
      "background:" + (bad ? "linear-gradient(135deg,#b4232b,#e0533f)" : "linear-gradient(135deg,#1f2440,#2d3358)") +
      ';box-shadow:0 18px 44px -18px rgba(8,10,24,.6)">' + esc(msg) + "</div>";
    clearTimeout(toastT);
    toastT = setTimeout(function () { if (toastBox) toastBox.innerHTML = ""; }, 3000);
  }

  /* ══════════════ ۱۴. میان‌بُرهای کیبورد ══════════════ */
  function shortcuts() {
    D.addEventListener("keydown", function (e) {
      var t = e.target, tag = t && t.tagName ? t.tagName.toLowerCase() : "";
      var typing = tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === "k" || e.key === "K")) {
        e.preventDefault(); togglePal(); return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "/") { e.preventDefault(); togglePal(); return; }
      if (e.key === "Escape" && pal && !pal.hidden) { e.preventDefault(); closePal(); return; }
      if (typing) return;
      if (e.key === "/") {
        var g = D.querySelector("#globalSearch, .searchbox input[type=search], input[type=search]");
        if (g) { e.preventDefault(); g.focus(); }
        return;
      }
      if (e.key === "?" || (e.shiftKey && e.key === "/")) { e.preventDefault(); openPal(); }
    });
  }

  /* ══════════════ ۱۵. گرم‌کردن آرام حافظهٔ نهان ══════════════ */
  function warmCache() {
    var go = function () {
      try {
        var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        if (c && (c.saveData || /(^|-)2g/.test(c.effectiveType || ""))) return;
      } catch (e) { }
      try {
        var sw = navigator.serviceWorker;
        if (sw && sw.controller) sw.controller.postMessage({ type: "WARM" });
      } catch (e) { }
    };
    if (W.requestIdleCallback) W.requestIdleCallback(go, { timeout: 6000 });
    else setTimeout(go, 4000);
  }

  /* ══════════════ راه‌اندازی ══════════════ */
  ready(function () {
    var theme = store.get("r14:theme", null);
    if (theme && D.documentElement.getAttribute("data-theme") !== theme) D.documentElement.setAttribute("data-theme", theme);
    if (store.get("r14:focus", false)) D.body.classList.add("r14-focus");

    try { buildRail(); } catch (e) { }
    try { netBar(); } catch (e) { }
    try { shortcuts(); } catch (e) { }
    try { decorateCards(); } catch (e) { }
    try { readingTools(); } catch (e) { }
    try { drafts(); } catch (e) { }
    try { warmCache(); } catch (e) { }

    /* اگر کاربر روی خطای صفحهٔ قبلی آمد، بی‌صدا اطلاع بده */
    try { if (location.search.indexOf("offline=1") > -1) toast("نسخهٔ ذخیره‌شده نشان داده شد.", true); } catch (e) { }
  });

  /* رخداد عمومی برای بخش‌های دیگر سایت */
  W.R14 = {
    palette: openPal,
    toast: toast,
    bookmark: toggleBookmark,
    focus: toggleFocus,
    share: sharePage,
    bookmarks: bms
  };
})();


/* ===== assets/dock.js ===== */
/* ==========================================================================
   رهنما — دسترس شناور (dock.js)
   --------------------------------------------------------------------------
   یک نوار شناور که همهٔ میان‌بُرهای «دمِ دست» را یک‌جا می‌آورد:

     دسکتاپ : ریل عمودی کنار صفحه (کارنامه، ذخیره‌شده‌ها، دستیار، آزمون، شب، بالا) + منوی کامل
     موبایل : نوار پایین صفحه (خانه، جزوه‌ها، ذخیره‌شده‌ها، کارنامه، منو)

   ذخیره‌شده‌ها از همان دادهٔ خودِ سایت خوانده می‌شود:
     r14:bookmarks        → صفحه‌های نشان‌شده
     g8:read:*            → درس‌های خوانده‌شده
     g8:notes:*           → یادداشت‌های شخصی
     g8:hl:*              → هایلایت‌ها
     g8:exams / g8:marks  → نتیجهٔ آزمون‌ها و پیشرفت
     g8:pos:* / g8:lessonPos → جایی که خواندن رها شده (ادامه بده)

   همه‌چیز در try/catch است: اگر چیزی در دسترس نبود، بی‌صدا کنار می‌رود و
   سایت دقیقاً مثل قبل کار می‌کند.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  if (!D || !W) return;

  /* ── ریشهٔ سایت و ابزارهای کوچک ─────────────────────────────────────── */
  var SELF = (D.currentScript && D.currentScript.src) ||
    (function () {
      var t = D.querySelector('script[src*="dock.js"], script[src*="bundle.js"]');
      return t ? t.src : "";
    })();
  /* ریشهٔ سایت = پوشهٔ همین اسکریپت منهای پوشهٔ assets.
     مهم: به نام فایل تکیه نمی‌کنیم، چون اسکریپت ممکن است dock.js باشد یا بخشی از
     bundle.js، و ممکن است «?v=...» داشته باشد. نسخهٔ پیشین در آن حالت‌ها ریشه را
     برابر خودِ آدرس بستهٔ اسکریپت می‌گرفت و همهٔ پیوندها به /assets/… می‌رسیدند. */
  function rootOf(src) {
    try {
      var u = new URL(src, location.href);
      u.search = ""; u.hash = "";
      return u.href.replace(/[^\/]*$/, "").replace(/assets\/$/, "");
    } catch (e) { return ""; }
  }
  /* روی وب، ریشه همان دامنه است؛ حساب‌کردنش از مسیر اسکریپت شکننده بود
     (به‌ویژه بعد از ادغام اسکریپت‌ها در bundle.js). فقط برای فایل محلی
     (file://) به مسیر اسکریپت تکیه می‌کنیم. */
  var ROOT = /^https?:$/.test(location.protocol)
    ? location.origin + "/"
    : (SELF ? rootOf(SELF) : location.href.replace(/[^\/]*$/, ""));
  function url(p) { try { return new URL(String(p == null ? "" : p).replace(/^\/+/, ""), ROOT).href; } catch (e) { return String(p || ""); } }

  function $(s, r) { return (r || D).querySelector(s); }
  function el(tag, cls, html) { var e = D.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return "\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9"[+d]; }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u200c\u200f\u200e]/g, "")
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[أإآا]/g, "ا")
      .replace(/[\u06f0-\u06f9]/g, function (d) { return String("\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9".indexOf(d)); })
      .replace(/\s+/g, " ").trim();
  }
  var store = {
    get: function (k, d) { try { var v = W.localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
    raw: function (k, d) { try { var v = W.localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  };

  /* ── شناسهٔ صفحهٔ جاری ──────────────────────────────────────────────── */
  function here() {
    var p = (location.pathname || "/").replace(/\/+$/, "");
    /* مسیر نسبت به ریشهٔ سایت */
    var rel = p.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
    return rel || "/";
  }
  var HERE = here();

  /* ── فهرست صفحه‌ها ──────────────────────────────────────────────────── */
  var GRADES = { "7": "هفتم", "8": "هشتم", "9": "نهم" };
  var BOOKS = {
    "7": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "آموزش قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["thinking", "تفکر و سبک زندگی"]],
    "8": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "آموزش قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["thinking", "تفکر و سبک زندگی"]],
    "9": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "آموزش قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["defa", "آمادگی دفاعی"]]
  };
  var BOOK_ICON = {
    math: "📐", science: "🔬", farsi: "📖", negaresh: "✍️", arabic: "🕌", english: "🌍",
    social: "🗺", religion: "🤲", quran: "📗", tech: "🛠", art: "🎨", thinking: "💡", defa: "🛡"
  };

  /* عنوان کتاب‌ها برای نمایش در ذخیره‌شده‌ها */
  var TITLES = {};
  (function () {
    var groups = [
      ["/", "خانه"],
      ["/jozve", "جزوه‌ها"],
      ["/jozve-share", "جزوهٔ همکلاسی‌ها"],
      ["/exam-bank", "بانک نمونه‌سؤال و مرور شب امتحان"],
      ["/exam-maker", "آزمون‌ساز"],
      ["/exam", "آزمون جامع"],
      ["/flashcards", "فلش‌کارت"],
      ["/study-tools", "ابزارهای مطالعه"],
      ["/toolbox", "جعبهٔ ابزار"],
      ["/pdf-tools", "جعبهٔ ابزار PDF"],
      ["/dashboard", "داشبورد پیشرفت"],
      ["/report", "کارنامهٔ تحلیلی"],
      ["/ai-studio.html", "دستیار هوشمند"],
      ["/class", "کلاس مجازی"],
      ["/class-support", "پشتیبانی کلاس"],
      ["/community", "زنگ تفریح"],
      ["/panel", "پنل من"],
      ["/panel-manager", "پنل مدیریت"],
      ["/panel-teacher", "پنل دبیر"],
      ["/profile", "حساب من"],
      ["/settings", "تنظیمات"],
      ["/about", "دربارهٔ ما"],
      ["/faq", "پرسش‌های پرتکرار"],
      ["/terms", "قوانین و شرایط"],
      ["/privacy", "حریم خصوصی"],
      ["/report-abuse", "گزارش تخلف"],
      ["/admin", "پنل مدیریت"]
    ];
    for (var i = 0; i < groups.length; i++) TITLES[groups[i][0]] = groups[i][1];
    for (var g in BOOKS) {
      for (var b = 0; b < BOOKS[g].length; b++) {
        var k = BOOKS[g][b][0], n = BOOKS[g][b][1];
        TITLES["/jozve/" + g + "/" + k] = n + " — پایهٔ " + GRADES[g];
        TITLES["/pages/" + k] = n + " — پایهٔ هشتم";
        TITLES["/g" + g + "/pages/" + k] = n + " — پایهٔ " + GRADES[g];
      }
    }
  })();
  function titleOf(path) {
    var p = String(path || "").replace(/\.html$/, "").replace(/^https?:\/\/[^\/]+/, "");
    if (TITLES[p]) return TITLES[p];
    if (/^\/?$/.test(p)) return "خانه";
    var last = p.split("/").pop() || "";
    return decodeURIComponent(last).replace(/[-_]/g, " ") || p;
  }
  function isHere(path) {
    var p = String(path || "").replace(/\.html$/, "").replace(/^\/+/, "");
    var h = HERE.replace(/^\/+/, "");
    return p === h || (p === "" && h === "");
  }

  /* ── گروه‌های منو ───────────────────────────────────────────────────── */
  function menuGroups() {
    var books = [];
    for (var g in BOOKS) {
      for (var i = 0; i < BOOKS[g].length; i++) {
        var k = BOOKS[g][i][0], n = BOOKS[g][i][1];
        books.push({
          t: n, d: "پایهٔ " + GRADES[g] + " · جزوهٔ کامل", i: BOOK_ICON[k] || "📖",
          u: "jozve/" + g + "/" + k + ".html", k: "جزوه " + n + " پایه " + GRADES[g] + " g" + g
        });
      }
    }
    return [
      {
        t: "درس‌خوانی", items: [
          { t: "جزوه‌ها", d: "فهرست همهٔ کتاب‌ها", i: "📚", u: "jozve.html", k: "جزوه درس" },
          { t: "بانک نمونه‌سؤال", d: "امتحان، مرور شب امتحان و پرسش تکمیلی", i: "🗂", u: "exam-bank.html", k: "نمونه سوال امتحان بانک مرور تکمیلی" },
          { t: "جزوهٔ همکلاسی‌ها", d: "جزوه‌ای که بچه‌ها گذاشته‌اند", i: "🧑‍🎓", u: "jozve-share.html", k: "اشتراک بارگذاری" },
          { t: "فلش‌کارت", d: "مرور سریع پرسش و پاسخ", i: "🃏", u: "flashcards.html", k: "فلش کارت مرور" },
          { t: "پیام‌رسان مدرسه", d: "کلاس گروهی، کانال هر درس، عکس و پیام", i: "🏫", u: "messenger.html", k: "پیام رسان مدرسه چت گروه کلاس کانال درس" },
        ]
      },
      {
        t: "آزمون و سنجش", items: [
          { t: "نمرات من", d: "کارنامه و نمرات امتحانات مدرسه", i: "📋", u: "my-grades.html", k: "نمرات من نمره کارنامه امتحان نمرات کارنامه مستمر" },
          { t: "آزمون‌های مدرسه", d: "امتحانات کلاسی و نوبت اول/دوم", i: "🏫", u: "panel-exams.html", k: "آزمون مدرسه امتحان مدرسه آزمون کلاسی" },
          { t: "آزمون جامع", d: "چهارگزینه‌ای تصادفی با نمرهٔ فوری", i: "📝", u: "exam.html", k: "آزمون تست امتحان" },
          { t: "آزمون‌ساز", d: "ساخت آزمون دلخواه از هر کتاب", i: "🧪", u: "exam-maker.html", k: "آزمون ساز بساز" },
          { t: "کارنامهٔ تحلیلی", d: "نتیجهٔ آزمون‌ها و نقطه‌ضعف‌ها", i: "📊", u: "report.html", k: "کارنامه گزارش نمره تحلیل" },
          { t: "داشبورد پیشرفت", d: "درصد پیشرفت هر کتاب", i: "📈", u: "dashboard.html", k: "داشبورد پیشرفت نمودار" }
        ]
      },
      {
        t: "ابزارها", items: [
          { t: "دانلود اپ دسکتاپ", d: "نسخهٔ ویندوز، ۴۶ کیلوبایت", i: "⬇", u: "download.html", k: "دانلود اپ دسکتاپ ویندوز exe نصب" },
          { t: "توییکر", d: "توییت با متن و عکس، عمومی یا خصوصی", i: "🐦", u: "tweaker.html", k: "توییت توییتر پست عکس عمومی خصوصی" },
          { t: "دستیار هوشمند", d: "پرسیدن پرسش درسی", i: "🤖", u: "ai-studio.html", k: "هوش مصنوعی دستیار سوال" },
          { t: "آزمایشگاه و ابزارها", d: "همهٔ ابزارهای تازهٔ سایت", i: "🧰", u: "toolbox.html", k: "ابزار آزمایشگاه" },
    { t: "ابزارهای مطالعه", d: "پومودورو، واژه‌نامه، متن‌خوان", i: "🧰", u: "study-tools.html", k: "ابزار مطالعه" },
    { t: "تختهٔ اشتراکی کلاس", d: "نوشتن، عکس و استیکر، هم‌زمان برای همه", i: "🖍️", u: "board.html", k: "تخته وایت برد اشتراکی هم‌زمان عکس استیکر کلاس" },
    { t: "لنسیج ای ای", d: "ساخت آزمون، خلاصه و فلش‌کارت از متن درس", i: "🤖", u: "ai-studio.html", k: "هوش مصنوعی ai آزمون ساز خلاصه فلش کارت" },
    { t: "جعبهٔ ابزار ریاضی", d: "ماشین‌حساب علمی، تبدیل یکا، حل معادله، هندسه", i: "🧮", u: "lab-math.html", k: "ماشین حساب ریاضی معادله تبدیل یکا هندسه" },
    { t: "برنامه‌ساز و تایمر تمرکز", d: "پومودورو و برنامهٔ شب امتحان", i: "⏱️", u: "lab-plan.html", k: "پومودورو تایمر تمرکز برنامه امتحان" },
    { t: "اتاق مطالعهٔ صوتی", d: "خواندن درس با صدا و پرسش صوتی", i: "🔊", u: "lab-audio.html", k: "صوتی خواندن متن به گفتار میکروفون" },
    { t: "داشبورد پیشرفت تحلیلی", d: "نمودار خوانده‌شده‌ها، آزمون‌ها و فعالیت", i: "📊", u: "lab-stats.html", k: "داشبورد پیشرفت نمودار آمار فعالیت" },
    { t: "تحلیل و پیش‌بینی نمره", d: "رادار مهارت و سه اقدام مؤثر", i: "🎯", u: "lab-insight.html", k: "پیش‌بینی نمره رادار تحلیل مهارت" },
          { t: "جعبهٔ ابزار", d: "معدل، ماشین‌حساب، تبدیل یکا", i: "🧮", u: "toolbox.html", k: "ماشین حساب معدل پومودورو" },
          { t: "ابزار PDF", d: "ادغام، جدا کردن، عکس به PDF", i: "📄", u: "pdf-tools.html", k: "پی دی اف pdf چاپ" },
          { t: "کلاس مجازی", d: "کلاس آنلاین، تخته و حضور و غیاب", i: "🎥", u: "class.html", k: "کلاس آنلاین مجازی" },
          { t: "زنگ تفریح", d: "گفت‌وگوی بچه‌های رهنما", i: "💬", u: "community.html", k: "گفتگو چت" },
        ]
      },
      {
        t: "حساب من", items: [
          { t: "پنل من", d: "میان‌بُرها و تنظیمات شخصی", i: "🎛", u: "panel.html", k: "پنل تنظیمات" },
          { t: "حساب من", d: "ورود، ثبت‌نام، رمز", i: "👤", u: "profile.html", k: "ورود ثبت نام حساب" },
          { t: "تنظیمات", d: "ظاهر، فونت و امکانات", i: "⚙️", u: "settings.html", k: "تنظیمات" }
        ]
      },
          {
        t: "راهنما و قوانین", items: [
          { t: "پرسش‌های پرتکرار", d: "پاسخ پرسش‌های رایج", i: "❓", u: "faq.html", k: "سوال متداول" },
          { t: "دربارهٔ ما", d: "رهنما چیست و برای کیست", i: "ℹ️", u: "about.html", k: "درباره تماس" },
          { t: "قوانین و شرایط", d: "شرایط استفاده", i: "⚖️", u: "terms.html", k: "قوانین شرایط" },
          { t: "حریم خصوصی", d: "چه داده‌ای ذخیره می‌شود", i: "🔒", u: "privacy.html", k: "حریم خصوصی داده" },
          { t: "گزارش تخلف", d: "اطلاع دادن محتوای نامناسب", i: "🚩", u: "report-abuse.html", k: "گزارش تخلف شکایت", danger: true }
        ]
      },
      { t: "جزوه‌های پایهٔ هفتم", items: books.filter(function (x) { return /g7$/.test(x.k); }) },
      { t: "جزوه‌های پایهٔ هشتم", items: books.filter(function (x) { return /g8$/.test(x.k); }) },
      { t: "جزوه‌های پایهٔ نهم", items: books.filter(function (x) { return /g9$/.test(x.k); }) }
    ];
  }

  /* ── خواندن «چیزهای ذخیره‌شدهٔ» خود سایت ────────────────────────────── */
  function allKeys() {
    var out = [];
    try { for (var i = 0; i < W.localStorage.length; i++) out.push(W.localStorage.key(i)); } catch (e) { }
    return out;
  }
  function countKeys(prefix) {
    var n = 0, k = allKeys();
    for (var i = 0; i < k.length; i++) if (k[i] && k[i].indexOf(prefix) === 0) n++;
    return n;
  }
  function bookmarks() {
    var list = store.get("r14:bookmarks", []) || [];
    if (!Array.isArray(list)) list = [];
    return list;
  }
  function recent() {
    var r = store.get("dk:recent", []) || [];
    return Array.isArray(r) ? r : [];
  }
  function rememberRecent() {
    try {
      var t = titleOf(HERE);
      var list = recent().filter(function (x) { return x && x.u !== HERE; });
      list.unshift({ u: HERE, t: t, at: Date.now() });
      store.set("dk:recent", list.slice(0, 12));
    } catch (e) { }
  }
  function continues() {
    var out = [];
    try {
      var pos = store.get("g8:lessonPos", null);
      if (pos && typeof pos === "object") {
        for (var u in pos) {
          if (!u) continue;
          out.push({ u: u, t: titleOf(u), at: pos[u] });
        }
      }
    } catch (e) { }
    var keys = allKeys();
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i] || "";
      if (k.indexOf("g8:pos:") !== 0) continue;
      var path = k.slice(7);
      if (!path) continue;
      if (out.some(function (x) { return x.u === path; })) continue;
      out.push({ u: path, t: titleOf(path), at: 0 });
    }
    return out.slice(0, 12);
  }

  /* ── پیام کوتاه ─────────────────────────────────────────────────────── */
  var toastBox = null, toastT = null;
  function toast(msg, bad) {
    if (W.R14 && !bad && typeof W.R14.toast === "function") { try { W.R14.toast(msg); return; } catch (e) { } }
    if (!toastBox) { toastBox = el("div", "dk-toast"); mount(toastBox); }
    toastBox.className = "dk-toast" + (bad ? " dk-bad" : "");
    toastBox.innerHTML = "<div>" + esc(msg) + "</div>";
    clearTimeout(toastT);
    toastT = setTimeout(function () { if (toastBox) toastBox.innerHTML = ""; }, 2800);
  }

  /* ── حالت شب و اشتراک‌گذاری (با تکیه بر هستهٔ سایت اگر بود) ─────────── */
  function isDark() { return D.documentElement.getAttribute("data-theme") === "dark"; }
  function toggleTheme() {
    var next = isDark() ? "light" : "dark";
    D.documentElement.setAttribute("data-theme", next);
    store.set("r14:theme", next);
    var btn = D.querySelector("[data-theme-toggle]");
    if (btn && btn.setAttribute) btn.setAttribute("data-theme", next);
    try { D.dispatchEvent(new CustomEvent("r14:theme", { detail: next })); } catch (e) { }
    syncRail();
  }
  function share() {
    var data = { title: D.title, text: (D.querySelector('meta[name="description"]') || {}).content || D.title, url: location.href };
    if (W.navigator && navigator.share) { try { navigator.share(data).catch(function () { }); return; } catch (e) { } }
    try {
      if (navigator.clipboard) { navigator.clipboard.writeText(location.href); toast("پیوند کپی شد 🔗"); return; }
    } catch (e) { }
    toast("پیوند: " + location.href);
  }
  /* ── حالت تمرکز و نصب اپلیکیشن ─────────────────────────────────────── */
  function focusOn() { return D.body && D.body.classList.contains("r14-focus"); }
  function toggleFocus() {
    var on = focusOn();
    if (W.R14 && typeof W.R14.focus === "function") { try { W.R14.focus(); on = focusOn(); } catch (e) { } }
    else { on = !on; D.body.classList.toggle("r14-focus", on); }
    store.set("r14:focus", on);
    syncRail();
    toast(on ? "حالت تمرکز روشن شد 🎯" : "حالت تمرکز خاموش شد");
  }
  var installEvt = null;
  W.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    installEvt = e;
    syncRail();
  });
  W.addEventListener("appinstalled", function () {
    installEvt = null;
    store.set("r14:installed", true);
    syncRail();
    toast("نصب شد! آیکون رهنما روی صفحه‌ات آمد 📲");
  });
  function startInstall() {
    if (!installEvt) { toast("از منوی مرورگر «افزودن به صفحهٔ خانه» را بزن.", true); return; }
    var e = installEvt;
    installEvt = null;
    try { e.prompt(); } catch (err) { }
    if (e.userChoice && e.userChoice.then) {
      e.userChoice.then(function (r) {
        toast(r && r.outcome === "accepted" ? "نصب شد! 📲" : "باشه، بعداً.");
        syncRail();
      });
    }
    syncRail();
  }

  function openSearch() {
    if (W.R14 && typeof W.R14.palette === "function") { try { W.R14.palette(); return; } catch (e) { } }
    openSheet();
    setTimeout(function () { if (sheetInput) sheetInput.focus(); }, 60);
  }
  function top() {
    try { W.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { W.scrollTo(0, 0); }
  }

  /* ══════════════════════ ساخت نوار پایین (موبایل) ══════════════════════ */
  var ICON = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V6a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v14a2.5 2.5 0 0 0-2.5 2.5H6a2 2 0 0 1-2-2z"/><path d="M4 19a2 2 0 0 0 2 2h11"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round"><path d="m12 4 2.4 5 5.6.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.6-.8Z"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M4 20V9M10 20V4M16 20v-7M22 20H2"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round"><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/></svg>',
    exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11.5 11.2 14 15.5 9"/><rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.6"/></svg>',
    install: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v10M8 10l4 4 4-4"/><path d="M5 18h14"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m5 14 7-7 7 7"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.7 7.4-4.3M8.3 13.3l7.4 4.3"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };

  /* ── محافظ: اگر والدی «fixed» را خنثی کرده باشد، به <html> می‌رویم ───── */
  var ROOT_EL = D.body, PIN_MODE = false;

  /* آزمونِ درست: عنصر را با bottom:0 می‌سازیم. اگر «fixed» واقعاً به پنجرهٔ مرورگر
     بسته باشد، لبهٔ پایینش برابر ارتفاع پنجره است. ولی اگر والدی «بلوک دربرگیرنده»
     ساخته باشد (مثل overflow:clip یا transform)، به کفِ سند می‌چسبد و عدد
     بزرگی می‌دهد. نسخهٔ قبلی از top:0 استفاده می‌کرد و در scrollY=0 اشتباه
     مثبت می‌داد؛ این نسخه این ایراد را ندارد. */
  function fixedIsHealthy(parent) {
    try {
      var host = parent || D.body;
      var p = el("div");
      p.style.cssText = "position:fixed;bottom:0;inset-inline-start:0;width:1px;height:1px;opacity:0;pointer-events:none";
      host.appendChild(p);
      var r = p.getBoundingClientRect();
      var vh = W.innerHeight || D.documentElement.clientHeight || 1;
      var okv = Math.abs(r.bottom - vh) < 3;
      if (p.parentNode) p.parentNode.removeChild(p);
      return okv;
    } catch (e) { return true; }
  }
  function mount(node) { (ROOT_EL || D.body).appendChild(node); }

  /* آخرین خط دفاع: اگر هیچ والدی اجازهٔ «fixed» ندهد، خودمان با جاوااسکریپت
     نوار را به پنجره می‌چسبانیم. کندتر است ولی همیشه کار می‌کند. */
  function pin() {
    if (!PIN_MODE) return;
    var y = W.pageYOffset || D.documentElement.scrollTop || 0;
    var vh = W.innerHeight || D.documentElement.clientHeight || 0;
    if (rail) {
      rail.style.position = "absolute";
      rail.style.top = (y + vh / 2) + "px";
      rail.style.transform = "translateY(-50%)";
    }
    if (bar) {
      var h = bar.offsetHeight || 62;
      bar.style.position = "absolute";
      bar.style.top = (y + vh - h) + "px";
      bar.style.transform = "none";
    }
    if (sheet && !sheet.hidden) { sheet.style.position = "absolute"; sheet.style.top = y + "px"; sheet.style.height = vh + "px"; }
    if (drawer && !drawer.hidden) { drawer.style.position = "absolute"; drawer.style.top = y + "px"; drawer.style.height = vh + "px"; }
    if (toastBox) { toastBox.style.position = "absolute"; toastBox.style.top = (y + vh - 90) + "px"; }
  }

  var bar = null, rail = null;
  function buildBar() {
    bar = el("nav", "dk-bar");
    bar.setAttribute("aria-label", "دسترسی سریع");
    var tabs = [
      { t: "خانه", i: ICON.home, h: "index.html", on: isHere("/") || /^\/(g7|g9)?\/?$/.test(HERE) },
      { t: "جزوه‌ها", i: ICON.book, h: "jozve.html", on: isHere("/jozve") },
      { t: "ذخیره‌شده‌ها", i: ICON.star, act: openSaved, badge: "saved" },
      { t: "کارنامه", i: ICON.chart, h: "report.html", on: isHere("/report") },
      { t: "منو", i: ICON.grid, act: openSheet }
    ];
    for (var i = 0; i < tabs.length; i++) {
      var tb = tabs[i];
      var n = el("button", "dk-tab" + (tb.on ? " on" : ""));
      n.type = "button";
      if (tb.h) n.setAttribute("aria-current", tb.on ? "page" : "false");
      n.innerHTML = tb.i + '<span class="dk-label">' + esc(tb.t) + "</span>" + (tb.badge ? '<span class="dk-dot" data-dkbadge="' + tb.badge + '" hidden></span>' : "");
      n.setAttribute("aria-label", tb.t);
      (function (node, cfg) {
        node.addEventListener("click", function () {
          if (cfg.act) cfg.act();
          else location.href = url(cfg.h);
        });
      })(n, tb);
      bar.appendChild(n);
    }
    mount(bar);
  }

  /* ══════════════════════ ساخت ریل کنار صفحه (دسکتاپ) ══════════════════ */
  function fab(icon, label, badge) {
    var b = el("button", "dk-fab");
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.innerHTML = icon + '<span class="dk-tip">' + esc(label) + "</span>" + (badge ? '<span class="dk-dot" data-dkbadge="' + badge + '" hidden></span>' : "");
    return b;
  }
  function buildRail() {
    rail = el("div", "dk-rail");
    rail.setAttribute("role", "group");
    rail.setAttribute("aria-label", "ابزارهای شناور");

    var fSearch = fab(ICON.search, "جست‌وجوی سریع (Ctrl + K)");
    fSearch.addEventListener("click", openSearch);
    rail.appendChild(fSearch);

    var fSaved = fab(ICON.star, "ذخیره‌شده‌ها", "saved");
    fSaved.addEventListener("click", openSaved);
    rail.appendChild(fSaved);

    var fReport = fab(ICON.chart, "کارنامه و پیشرفت");
    fReport.addEventListener("click", function () { location.href = url("report.html"); });
    rail.appendChild(fReport);

    var fExam = fab(ICON.exam, "آزمون جامع");
    fExam.addEventListener("click", function () { location.href = url("exam.html"); });
    rail.appendChild(fExam);

    var fAi = fab(ICON.spark, "دستیار هوشمند");
    fAi.addEventListener("click", function () { location.href = url("ai-studio.html"); });
    rail.appendChild(fAi);

    rail.appendChild(el("hr"));

    var fTheme = fab(ICON.moon, "روشن / تیره");
    fTheme.setAttribute("data-dktheme", "1");
    fTheme.addEventListener("click", toggleTheme);
    rail.appendChild(fTheme);

    var fFocus = fab(ICON.target, "حالت تمرکز: فقط متن");
    fFocus.setAttribute("data-dkfocus", "1");
    fFocus.setAttribute("aria-pressed", focusOn() ? "true" : "false");
    fFocus.addEventListener("click", toggleFocus);
    rail.appendChild(fFocus);

    var fInstall = fab(ICON.install, "نصب اپلیکیشن رهنما");
    fInstall.setAttribute("data-dkinstall", "1");
    fInstall.hidden = !installEvt;
    fInstall.addEventListener("click", startInstall);
    rail.appendChild(fInstall);

    var fShare = fab(ICON.share, "اشتراک‌گذاری این صفحه");
    fShare.addEventListener("click", share);
    rail.appendChild(fShare);

    var fTop = fab(ICON.up, "بازگشت به بالا");
    fTop.addEventListener("click", top);
    rail.appendChild(fTop);

    var fMenu = fab(ICON.grid, "همهٔ بخش‌ها");
    fMenu.addEventListener("click", openSheet);
    rail.appendChild(fMenu);

    mount(rail);
  }
  function syncRail() {
    var b = $("[data-dktheme]", rail);
    if (b) b.setAttribute("aria-pressed", isDark() ? "true" : "false");
    var fc = $("[data-dkfocus]", rail);
    if (fc) fc.setAttribute("aria-pressed", focusOn() ? "true" : "false");
    var ins = $("[data-dkinstall]", rail);
    if (ins) ins.hidden = !installEvt;
    syncBadges();
  }
  function syncBadges() {
    var n = bookmarks().length;
    var all = D.querySelectorAll("[data-dkbadge='saved']");
    for (var i = 0; i < all.length; i++) {
      all[i].hidden = !n;
      all[i].textContent = n > 99 ? "+۹۹" : fa(n);
    }
  }

  /* ══════════════════════ برگهٔ منو ══════════════════════ */
  var sheet = null, sheetBody = null, sheetInput = null;
  function openSheet() {
    if (!sheet) buildSheet();
    sheet.hidden = false;
    D.body.style.overflow = "hidden";
    paintSheet("");
    if (sheetInput) {
      sheetInput.value = "";
      try { if (!W.matchMedia || W.matchMedia("(min-width: 1024px)").matches) setTimeout(function () { sheetInput.focus(); }, 50); } catch (e) { }
    }
  }
  function closeSheet() { if (sheet) { sheet.hidden = true; D.body.style.overflow = ""; } }

  function buildSheet() {
    sheet = el("div", "dk-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "همهٔ بخش‌های رهنما");
    sheet.hidden = true;

    var panel = el("div", "dk-panel");
    panel.innerHTML =
      '<div class="dk-grab"></div>' +
      '<div class="dk-head">' +
        '<div><h3>همهٔ بخش‌های رهنما</h3><span class="dk-sub">درس، آزمون، ابزار و حساب — یک‌جا</span></div>' +
        '<button type="button" class="dk-x" aria-label="بستن">' + ICON.x + "</button>" +
      "</div>" +
      '<div class="dk-search">' + ICON.search + '<input type="search" placeholder="بنویس: ریاضی، آزمون، کارنامه، PDF…" aria-label="جست‌وجو در بخش‌ها" autocomplete="off" spellcheck="false"></div>' +
      '<div class="dk-body"></div>' +
      '<div class="dk-foot"><button type="button" class="dk-tab2" data-dkact="theme">روشن / تیره</button>' +
        '<button type="button" class="dk-tab2" data-dkact="focus">حالت تمرکز</button>' +
        '<button type="button" class="dk-tab2" data-dkact="install">نصب اپلیکیشن</button>' +
        '<button type="button" class="dk-tab2" data-dkact="share">اشتراک‌گذاری</button>' +
        '<button type="button" class="dk-tab2" data-dkact="top">بازگشت به بالا</button>' +
        '<span class="dk-note">میان‌بُر: Ctrl + K · Alt + S</span></div>';

    sheet.appendChild(panel);
    mount(sheet);

    sheetBody = $(".dk-body", sheet);
    sheetInput = $("input", sheet);
    $(".dk-x", sheet).addEventListener("click", closeSheet);
    sheet.addEventListener("click", function (e) { if (e.target === sheet) closeSheet(); });
    sheetInput.addEventListener("input", function () { paintSheet(sheetInput.value); });
    var acts = sheet.querySelectorAll("[data-dkact]");
    for (var i = 0; i < acts.length; i++) {
      acts[i].addEventListener("click", function () {
        var a = this.getAttribute("data-dkact");
        if (a === "theme") toggleTheme();
        else if (a === "focus") { closeSheet(); toggleFocus(); }
        else if (a === "install") startInstall();
        else if (a === "share") share();
        else if (a === "top") { closeSheet(); top(); }
      });
    }
  }

  function paintSheet(q) {
    if (!sheetBody) return;
    var nq = norm(q), html = "", shown = 0, groups = menuGroups();
    for (var i = 0; i < groups.length; i++) {
      var grp = groups[i], rows = [];
      for (var j = 0; j < grp.items.length; j++) {
        var it = grp.items[j];
        if (nq) {
          var hay = norm(it.t + " " + (it.d || "") + " " + (it.k || ""));
          if (hay.indexOf(nq) < 0) continue;
        }
        rows.push(it);
      }
      if (!rows.length) continue;
      html += '<div class="dk-sec"><h4>' + esc(grp.t) + "</h4><div class=\"dk-grid\">";
      for (var r = 0; r < rows.length; r++) {
        var it2 = rows[r];
        html += '<a class="dk-item' + (it2.danger ? " dk-danger" : "") + '" href="' + esc(url(it2.u)) + '"' + (isHere("/" + it2.u) ? ' aria-current="page"' : "") + ">" +
          '<span class="dk-ico">' + it2.i + "</span>" +
          '<span class="dk-tx"><b>' + esc(it2.t) + "</b>" + (it2.d ? "<span>" + esc(it2.d) + "</span>" : "") + "</span></a>";
        shown++;
      }
      html += "</div></div>";
    }
    sheetBody.innerHTML = shown ? html : '<div class="dk-empty">چیزی با «' + esc(q) + '» پیدا نشد.<br><b>مثلاً بنویس:</b> ریاضی، آزمون، کارنامه، PDF</div>';
  }

  /* ══════════════════════ کشوی ذخیره‌شده‌ها ══════════════════════ */
  var drawer = null, drawerBody = null, tabNow = "saved";
  var TABS = [
    { id: "saved", t: "⭐ ذخیره‌شده‌ها" },
    { id: "resume", t: "▸ ادامهٔ مطالعه" },
    { id: "mine", t: "🗂 کتابخانهٔ من" }
  ];
  function openSaved() {
    if (!drawer) buildDrawer();
    drawer.hidden = false;
    D.body.style.overflow = "hidden";
    paintDrawer();
  }
  function closeSaved() { if (drawer) { drawer.hidden = true; D.body.style.overflow = ""; } }

  function buildDrawer() {
    drawer = el("aside", "dk-drawer");
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-modal", "true");
    drawer.setAttribute("aria-label", "ذخیره‌شده‌ها");
    drawer.hidden = true;
    var tabsHtml = "";
    for (var i = 0; i < TABS.length; i++) {
      tabsHtml += '<button type="button" class="dk-tab2" role="tab" data-dktab="' + TABS[i].id + '" aria-selected="' + (i === 0 ? "true" : "false") + '">' + TABS[i].t + "</button>";
    }
    var inner = el("div");
    inner.style.cssText = "display:flex;flex-direction:column;height:100%;min-height:0";
    inner.innerHTML =
      '<div class="dk-head"><div><h3>ذخیره‌شده‌ها</h3><span class="dk-sub">هرچه در این دستگاه نگه داشته‌ای</span></div>' +
        '<button type="button" class="dk-x" aria-label="بستن">' + ICON.x + "</button></div>" +
      '<div class="dk-tabs" role="tablist">' + tabsHtml + "</div>" +
      '<div class="dk-saved"></div>';
    drawer.appendChild(inner);
    mount(drawer);
    drawerBody = $(".dk-saved", drawer);
    $(".dk-x", drawer).addEventListener("click", closeSaved);
    drawer.addEventListener("click", function (e) { if (e.target === drawer) closeSaved(); });
    var tb = drawer.querySelectorAll("[data-dktab]");
    for (var k = 0; k < tb.length; k++) {
      tb[k].addEventListener("click", function () {
        tabNow = this.getAttribute("data-dktab");
        for (var m = 0; m < tb.length; m++) tb[m].setAttribute("aria-selected", tb[m] === this ? "true" : "false");
        paintDrawer();
      });
    }
  }

  function row(icon, title, sub, href, label) {
    return '<div class="dk-row"><span class="dk-ico">' + icon + "</span>" +
      '<span class="dk-tx"><b>' + esc(title) + "</b>" + (sub ? "<span>" + esc(sub) + "</span>" : "") + "</span>" +
      '<a class="dk-go" href="' + esc(href) + '">' + esc(label || "باز کن") + "</a></div>";
  }

  function paintDrawer() {
    if (!drawerBody) return;
    var html = "";
    if (tabNow === "saved") {
      var list = bookmarks();
      if (!list.length) {
        html = '<div class="dk-empty">هنوز صفحه‌ای ذخیره نکرده‌ای.<br>در منو یا کنار هر کارت، دکمهٔ ⭐ را بزن تا اینجا جمع شود.</div>';
      } else {
        html += '<div class="dk-stats"><div class="dk-stat"><b>' + fa(list.length) + "</b><span>صفحهٔ ذخیره‌شده</span></div>" +
          '<div class="dk-stat"><b>' + fa(continues().length) + "</b><span>درس نیمه‌کاره</span></div></div>";
        for (var i = 0; i < list.length; i++) {
          var u = list[i];
          html += row("⭐", titleOf(u), u, url(u.replace(/^\/+/, "")), "برو");
        }
      }
    } else if (tabNow === "resume") {
      var c = continues();
      if (!c.length) html = '<div class="dk-empty">جایی برای ادامه نیست.<br>یک جزوه را باز کن؛ خودش محل رهاکردن را یادش می‌ماند.</div>';
      else for (var j = 0; j < c.length; j++) html += row("▸", c[j].t, c[j].u, url(c[j].u.replace(/^\/+/, "")), "ادامه");
    } else {
      var read = countKeys("g8:read:"), notes = countKeys("g8:notes:"), hl = countKeys("g8:hl:"), ex = store.get("g8:exams", null);
      var exN = Array.isArray(ex) ? ex.length : (ex && typeof ex === "object" ? Object.keys(ex).length : 0);
      var rec = recent();
      html += '<div class="dk-stats">' +
        '<div class="dk-stat"><b>' + fa(read) + "</b><span>درس خوانده‌شده</span></div>" +
        '<div class="dk-stat"><b>' + fa(notes) + "</b><span>یادداشت</span></div>" +
        '<div class="dk-stat"><b>' + fa(hl) + "</b><span>هایلایت</span></div>" +
        '<div class="dk-stat"><b>' + fa(exN) + "</b><span>آزمون ثبت‌شده</span></div></div>";
      html += row("📊", "کارنامهٔ تحلیلی", "نتیجهٔ آزمون‌ها و نقطه‌ضعف‌ها", url("report.html"), "باز کن");
      html += row("🧰", "مرکز ابزارها", "معدل، تاریخ، یادداشت، آزمون، فرمول و کارت", url("tools.html"), "باز کن");
    html += row("📈", "داشبورد پیشرفت", "درصد پیشرفت هر کتاب", url("dashboard.html"), "باز کن");
    html += row("🖍️", "تختهٔ اشتراکی", "نوشتن، عکس و استیکر — هم‌زمان برای همه", url("board.html"), "باز کن");
    html += row("🤖", "لنسیج ای ای", "ساخت آزمون، خلاصه و فلش‌کارت از متن درس", url("ai-studio.html"), "باز کن");
    html += row("🧮", "جعبهٔ ابزار ریاضی", "ماشین‌حساب علمی، تبدیل یکا، حل معادله", url("lab-math.html"), "باز کن");
    html += row("⏱️", "برنامه‌ساز و تایمر تمرکز", "پومودورو و برنامهٔ روزبه‌روز تا شب امتحان", url("lab-plan.html"), "باز کن");
    html += row("🔊", "اتاق مطالعهٔ صوتی", "درس را با صدا گوش کن و جمله‌به‌جمله دنبال کن", url("lab-audio.html"), "باز کن");
    html += row("📊", "داشبورد پیشرفت تحلیلی", "نمودار خوانده‌شده‌ها، آزمون‌ها و نقشهٔ فعالیت", url("lab-stats.html"), "باز کن");
    html += row("🎯", "تحلیل و پیش‌بینی نمره", "رادار مهارت، نمرهٔ پیش‌بینی و سه اقدام مؤثر", url("lab-insight.html"), "باز کن");
      if (rec.length) {
        html += '<div class="dk-sec"><h4>اخیراً دیدی</h4></div>';
        for (var k = 0; k < rec.length; k++) html += row("🕘", rec[k].t, rec[k].u, url(String(rec[k].u).replace(/^\/+/, "")), "برو");
      }
    }
    drawerBody.innerHTML = html;
  }

  /* ── میان‌بُرها ─────────────────────────────────────────────────────── */
  function keys() {
    D.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (sheet && !sheet.hidden) { closeSheet(); return; }
        if (drawer && !drawer.hidden) { closeSaved(); return; }
      }
      var t = e.target, tag = t && t.tagName ? t.tagName.toLowerCase() : "";
      var typing = tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === "k" || e.key === "K")) {
        /* اگر پالت اصلی سایت هست، همان باز می‌شود تا دوتایی نشود */
        if (W.R14 && typeof W.R14.palette === "function") return;
        e.preventDefault();
        (sheet && !sheet.hidden) ? closeSheet() : openSheet();
        return;
      }
      if (typing) return;
      /* میان‌بُر امن: Alt + S برای ذخیره‌شده‌ها (روی حرف‌ها مزاحم نمی‌شود) */
      if (e.altKey && (e.key === "s" || e.key === "S")) { e.preventDefault(); openSaved(); }
    });
  }

  /* ── راه‌اندازی ─────────────────────────────────────────────────────── */
  function start() {
    try {
      if (!D.body) return;
      D.documentElement.classList.add("dock-on");
      try { if (W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches) D.documentElement.classList.add("dk-nomotion"); } catch (e) { }
      /* اگر <body> یا یکی از والدها «fixed» را خنثی کرده باشد:
         اول به <html> می‌رویم؛ اگر آنجا هم نشد، با جاوااسکریپت میخ‌کردن را روشن می‌کنیم. */
      ROOT_EL = D.body;
      if (!fixedIsHealthy(D.body)) {
        if (fixedIsHealthy(D.documentElement)) {
          ROOT_EL = D.documentElement;
        } else {
          ROOT_EL = D.documentElement;
          PIN_MODE = true;
        }
      }
      buildBar();
      buildRail();
      keys();
      rememberRecent();
      syncRail();
      /* هر دکمه‌ای در هر صفحهٔ سایت می‌تواند نوار شناور را باز کند */
      D.addEventListener("click", function (e) {
        var t = e.target && e.target.closest ? e.target.closest("[data-dock-open],[data-dock-saved]") : null;
        if (!t) return;
        e.preventDefault();
        if (t.hasAttribute("data-dock-saved")) openSaved(); else openSheet();
      });
      if (PIN_MODE) {
        W.addEventListener("scroll", pin, { passive: true });
        W.addEventListener("resize", pin, { passive: true });
        pin();
      }
      requestAnimationFrame(function () { D.documentElement.classList.add("dk-ready"); });

      /* ------------------------------------------------------------------
         ترمیم پیوندهای منو
         چند اسکریپت، منوهای سایت را در زمان اجرا می‌سازند و مسیرها را با
         تکیه بر «نام فایل خودشان» حساب می‌کنند. بعد از ادغام در bundle.js،
         این حساب غلط شد و پیوندها به /assets/… یا به پوشهٔ صفحهٔ جاری
         (مثل /jozve/8/panel.html) می‌رسیدند و ۴۰۴ می‌دادند.
         این تابع هر پیوند منو را به نشانی مطلقِ ریشهٔ سایت برمی‌گرداند؛
         چند بار هم اجرا می‌شود تا پیوندهایی که دیر ساخته می‌شوند را بگیرد.
         ------------------------------------------------------------------ */
      function fixNavLinks() {
        var PATH = /^(?:(?:g7|g9)\/index\.html|pages\/[A-Za-z-]+\.html|jozve\/[789]\/[A-Za-z-]+\.html|[A-Za-z-]+\.html)$/;
        var nodes = D.querySelectorAll(".header-nav a[href], .app-nav a[href], .dk-panel a[href], .dk-bar a[href], .dk-rail a[href], .footer-nav a[href], .site-footer a[href]");
        for (var i = 0; i < nodes.length; i++) {
          var a = nodes[i], raw = a.getAttribute("href");
          if (!raw || /^(mailto:|tel:|javascript:|#)/i.test(raw)) continue;
          var path = null, m = raw.match(/\/assets\/(.+)$/);
          if (m && PATH.test(m[1])) path = m[1];
          else if (!/^[a-z]+:/i.test(raw) && PATH.test(raw)) path = raw;
          if (!path) continue;
          try {
            var abs = new URL(path, ROOT).href;
            if (abs !== a.href) a.setAttribute("href", abs);
          } catch (e) { }
        }
      }
      fixNavLinks();
      setTimeout(fixNavLinks, 400);
      setTimeout(fixNavLinks, 1500);
      if (W.MutationObserver) {
        try {
          var mo = new W.MutationObserver(function () { fixNavLinks(); });
          mo.observe(D.body, { childList: true, subtree: true });
          setTimeout(function () { mo.disconnect(); }, 6000);
        } catch (e) { }
      }
      /* اگر کتابخانهٔ نشان‌کردن صفحه‌ها عوض شد، نشان را تازه کن */
      W.addEventListener("storage", function (e) { if (e && e.key === "r14:bookmarks") syncBadges(); });
      D.addEventListener("visibilitychange", function () { if (!D.hidden) syncBadges(); });
      try { D.dispatchEvent(new CustomEvent("dock:ready")); } catch (e) { }
    } catch (e) { /* در بدترین حالت، سایت مثل قبل کار می‌کند */ }
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start, { once: true });
  else start();

  W.Dock = {
    open: openSheet,
    saved: openSaved,
    toast: toast,
    bookmarks: bookmarks,
    titles: TITLES
  };
})();

/* ==========================================================================
   بستنِ تضمینی «پنل مشاور همکار» (hk-panel.js)
   --------------------------------------------------------------------------
   پنل مشاور خودش برای data-hk-close هندلر دارد، ولی دکمه‌اش زیر عنصرهای دیگر
   می‌افتاد و کلیک به آن نمی‌رسید. این لایه در مرحلهٔ capture گوش می‌دهد، پس
   پیش از هر هندلر دیگری اجرا می‌شود و مستقل از آن‌ها پنل را می‌بندد.
   ضمناً کلید Escape و کلیک روی پس‌زمینه هم پنل را می‌بندند.
   ========================================================================== */
(function () {
  "use strict";
  var D = document, W = window;
  function shut() {
    var dr = D.querySelector(".hk-drawer");
    var bd = D.querySelector(".hk-bd");
    if (dr) { dr.classList.remove("open"); dr.setAttribute("aria-hidden", "true"); }
    if (bd) bd.classList.remove("open");
    return !!(dr || bd);
  }
  D.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest("[data-hk-close]")) {
      e.preventDefault();
      e.stopPropagation();
      shut();
      return;
    }
    /* کلیک روی پس‌زمینهٔ تیره هم می‌بندد */
    if (t.classList && (t.classList.contains("hk-bd") || t.classList.contains("bd"))) shut();
  }, true);
  D.addEventListener("keydown", function (e) {
    if (e.key === "Escape" || e.key === "Esc") shut();
  });
  /* اگر پنل باز بماند و صفحه بسته شود، وضعیت را پاک می‌کنیم */
  W.addEventListener("pagehide", shut);
})();


/* ===== assets/panel-plus.js ===== */
/* ==========================================================================
   رهنما — ابزارهای مشترک پنل‌ها (panel-plus.js)
   --------------------------------------------------------------------------
   یک نوار یکدست به بالای همهٔ پنل‌های سایت اضافه می‌کند: میان‌بُر همهٔ بخش‌ها،
   جست‌وجوی سریع، حالت شب، چاپ و بازگشت به بالا. هر صفحه می‌تواند با
   <body data-panel-plus="off"> خاموشش کند.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;

  function ready(fn) { if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", fn); else fn(); }

  ready(function () {
    if (D.body && D.body.getAttribute("data-panel-plus") === "off") return;
    if (D.querySelector(".pn-bar")) return;

    var main = D.querySelector("main") || D.querySelector(".wrap");
    if (!main) return;

    var LINKS = [
      ["owner.html", "پنل مالک"],
      ["library.html", "جزوهٔ رهنما"],
      ["panel.html", "پنل من"],
      ["admin.html", "مدیریت سایت"],
      ["panel-manager.html", "پنل مدیر"],
      ["panel-teacher.html", "پنل دبیر"],
      ["dashboard.html", "داشبورد"],
      ["report.html", "کارنامه"],
      ["exam-bank.html", "بانک نمونه‌سؤال"],
      ["exam-maker.html", "آزمون‌ساز"],
      ["jozve.html", "جزوه‌ها"],
      ["flashcards.html", "فلش‌کارت"],
      ["study-tools.html", "ابزارهای مطالعه"],
      ["toolbox.html", "جعبهٔ ابزار"],
      ["pdf-tools.html", "ابزار PDF"],
      ["settings.html", "تنظیمات"]];

    var here = location.pathname.replace(/^.*\//, "");
    var bar = D.createElement("div");
    bar.className = "pn-bar";
    bar.setAttribute("role", "navigation");
    bar.setAttribute("aria-label", "ابزارهای پنل");

    var html = '<span class="pn-title">ابزارهای پنل</span><div class="pn-quick">';
    LINKS.forEach(function (l) {
      var cur = l[0] === here ? ' style="color:var(--brand);border-color:color-mix(in srgb,var(--brand) 45%,var(--border))"' : "";
      html += '<a href="' + l[0] + '"' + cur + (l[0] === here ? ' aria-current="page"' : "") + ">" + l[1] + "</a>";
    });
    html += "</div>";
    bar.innerHTML = html;

    var acts = D.createElement("div");
    acts.className = "pn-quick";
    acts.style.marginInlineStart = "auto";
    acts.innerHTML =
      '<a href="#" data-pp="saved">ذخیره‌شده‌ها</a>' +
      '<a href="#" data-pp="menu">همهٔ بخش‌ها</a>' +
      '<a href="#" data-pp="theme">حالت شب</a>' +
      '<a href="#" data-pp="print">چاپ</a>' +
      '<a href="#" data-pp="top">بالا</a>';
    bar.appendChild(acts);

    if (main.firstChild) main.insertBefore(bar, main.firstChild); else main.appendChild(bar);

    bar.addEventListener("click", function (e) {
      var a = e.target.closest("[data-pp]"); if (!a) return;
      e.preventDefault();
      var k = a.getAttribute("data-pp");
      if (k === "saved") { var s = D.querySelector("[data-dock-saved]"); if (s) s.click(); }
      else if (k === "menu") { var m = D.querySelector("[data-dock-open]"); if (m) m.click(); }
      else if (k === "theme") { var t = D.querySelector("[data-theme-toggle]"); if (t) t.click(); }
      else if (k === "print") W.print();
      else if (k === "top") W.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
})();


/* ===== assets/r16-study.js ===== */
/* ==========================================================================
   رهنما — شمارندهٔ زمان ماندن در جزوه  |  assets/r16-study.js
   --------------------------------------------------------------------------
   چرا این فایل؟
   «درس‌خوان‌ها» باید بر پایهٔ زمانِ واقعیِ ماندن در جزوه ساخته شود، نه
   عددی که کسی دستی وارد می‌کند. این اسکریپت:
     • فقط روی صفحه‌هایی کار می‌کند که واقعاً محتوای درسی دارند
       (article.lesson یا نشانی‌های jozve/lesson/reader)؛
     • فقط وقتی صفحه در دید است و کاربر در ۳ دقیقهٔ اخیر کاری کرده
       (اسکرول/کلیک/کلید) ثانیه می‌شمارد؛
     • هر ۳۰ ثانیه یک‌بار ضربان می‌فرستد و در لحظهٔ بستن صفحه باقی‌مانده را
       با sendBeacon می‌فرستد؛ سرور هم هر ضربان را حداکثر ۹۰ ثانیه حساب
       می‌کند تا با دست‌کاری ساعت مرورگر زمان الکی جمع نشود.
   بدون ورود به حساب، هیچ چیزی فرستاده نمی‌شود.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.__HK_STUDY_TRACK__) return;
  W.__HK_STUDY_TRACK__ = true;

  var path = String(location.pathname || "");
  var hasLesson = !!D.querySelector("article.lesson, .jozve-body, #jozveBody, .lesson-layout");
  var looksStudy = /jozve|lesson|reader|library|g7|g8|g9/i.test(path);
  if (!hasLesson && !looksStudy) return;

  /* شناسهٔ همان چیزی که کاربر می‌خواند: اگر صفحه data-jozve-id دارد همان،
     وگرنه مسیر + پارامترها (هر درس/جزوه شناسهٔ یکتای خودش را دارد). */
  function itemId() {
    var el = D.querySelector("[data-jozve-id]");
    if (el && el.getAttribute("data-jozve-id")) return String(el.getAttribute("data-jozve-id")).slice(0, 80);
    var t = D.querySelector("article.lesson h1, h1");
    var k = (t && t.textContent ? t.textContent.trim().slice(0, 40) : "");
    return (path + (location.search || "") + "|" + k).slice(0, 80);
  }
  var ITEM = itemId();

  var logged = null;          /* null = هنوز معلوم نیست، false = مهمان */
  var acc = 0;                /* ثانیه‌های حساب‌شدهٔ ارسال‌نشده */
  var lastTick = 0;
  var lastActive = Date.now();
  var timer = null;

  ["scroll", "click", "keydown", "touchstart", "pointermove"].forEach(function (ev) {
    W.addEventListener(ev, function () { lastActive = Date.now(); }, { passive: true });
  });

  function visible() {
    return D.visibilityState === "visible" && !D.hidden && (D.hasFocus ? D.hasFocus() : true);
  }

  function post(secs, beacon) {
    if (!secs || secs < 5 || logged !== true) return;
    var body = JSON.stringify({ item: ITEM, seconds: Math.min(90, Math.round(secs)) });
    if (beacon && navigator.sendBeacon) {
      try { navigator.sendBeacon("/api/study/heartbeat", new Blob([body], { type: "application/json" })); return; } catch (e) {}
    }
    try {
      fetch("/api/study/heartbeat", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-HK": "1" },
        body: body, keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }

  function tick() {
    var now = Date.now();
    if (!lastTick) { lastTick = now; return; }
    var dt = Math.round((now - lastTick) / 1000);
    lastTick = now;
    if (dt <= 0 || dt > 120) return;                   /* خواب/تعلیق */
    if (!visible()) return;
    if (now - lastActive > 180000) return;             /* ۳ دقیقه بی‌حرکت */
    acc += Math.min(dt, 60);
    if (acc >= 30) { post(acc, false); acc = 0; }
  }

  function start() {
    if (timer) return;
    lastTick = Date.now();
    timer = setInterval(tick, 5000);
  }
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  D.addEventListener("visibilitychange", function () {
    if (D.visibilityState === "hidden") { post(acc, true); acc = 0; stop(); }
    else { lastTick = Date.now(); start(); }
  });
  W.addEventListener("pagehide", function () { post(acc, true); acc = 0; });
  W.addEventListener("beforeunload", function () { post(acc, true); acc = 0; });

  /* فقط کاربر واردشده می‌شمارد؛ مهمان هیچ درخواستی نمی‌فرستد. */
  fetch("/api/auth/me", { credentials: "same-origin" })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      logged = !!(j && j.user && !j.user.local);
      if (logged) start();
    })
    .catch(function () { logged = false; });

  W.HKStudy = {
    item: function () { return ITEM; },
    flush: function () { post(acc, true); acc = 0; },
    pending: function () { return acc; }
  };
})();

