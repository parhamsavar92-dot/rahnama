// فایل تولیدشده از public/assets/hk-server.js با tools/build-engine.py — دستی ویرایش نکنید.
/* eslint-disable */
/* ==========================================================================
   رهنما — لایهٔ سرورِ سایت  |  hk-server.js
   --------------------------------------------------------------------------
   همهٔ درخواست‌های ‎/api/*‎ را در همین مرورگر پاسخ می‌دهد تا پنل مالک، حساب
   کاربری، کلاس مجازی، کارنامه، مشاور و پیام‌ها بدون خطای «۴۰۴» کار کنند و
   هر اقدامی واقعاً تأثیر بگذارد. داده‌ها در localStorage ذخیره می‌شوند.

   این فایل باید «اولین» اسکریپت هر صفحه باشد.
   ========================================================================== */
export function createEngine(LS, CFG) {
  "use strict";
  var W = {}, D = {};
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

  /* ── کد ملی ایران ────────────────────────────────────────────────────────
     قاعدهٔ رسمی: ده رقم، رقم دهم «رقم کنترل» است و از جمع وزن‌دار نُه رقم
     اول به‌دست می‌آید. اعدادی مثل ۱۱۱۱۱۱۱۱۱۱ هم با وجود درست‌بودن رقم
     کنترل، معتبر نیستند و رد می‌شوند. ورودی فارسی هم پذیرفته می‌شود. */
  function normNationalId(v) {
    var s = String(v == null ? "" : v)
      .replace(/[۰-۹]/g, function (c) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)); })
      .replace(/[٠-٩]/g, function (c) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(c)); })
      .replace(/\D/g, "");
    return s;
  }
  function validNationalId(s) {
    s = normNationalId(s);
    if (!/^\d{10}$/.test(s)) return false;
    if (/^(\d)\1{9}$/.test(s)) return false;
    var sum = 0;
    for (var i = 0; i < 9; i++) sum += (+s.charAt(i)) * (10 - i);
    var r = sum % 11, check = +s.charAt(9);
    return (r < 2 && check === r) || (r >= 2 && check === 11 - r);
  }
  /* پوشاندن کد ملی در پاسخ‌های عمومی: فقط سه رقم آخر می‌ماند. */
  function maskNationalId(s) {
    s = normNationalId(s);
    if (!s) return "";
    return "***" + s.slice(-3);
  }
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
  function setPass(u, pw) { u._np = String(pw); delete u.ph; delete u.pass; }

  /* ── هویت مالک سایت ──────────────────────────────────────────────────────
     مالک با «ایمیل + رمز» شناخته می‌شود: هر کس با این جفت حساب بسازد یا
     وارد شود نقش «مالک سایت» می‌گیرد. این دو مقدار باید با src/worker.js،
     server/rahnama-server.mjs و public/assets/hk-auth.js یکی باشند. */
  var OWNER_EMAIL = String((CFG && CFG.ownerEmail) || "").toLowerCase();
  var OWNER_PASSWORD = String((CFG && CFG.ownerPassword) || "");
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
    /* کدهای همکاران کلاس مجازی — از پنل مالک قابل تغییر */
    staffCode: "", teachCode: "", deputyCode: "", clsMinutes: 60, clsWbOpen: false,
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
  var MERGE_ON_SAVE = false;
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
    /* کد ملی هرگز کامل برنمی‌گردد؛ فقط شکل پوشانده برای نمایش در پروفایل. */
    c.nationalIdMasked = maskNationalId(u.nationalId);
    c.hasNationalId = !!normNationalId(u.nationalId);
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

  function fa(n) { return String(n == null ? 0 : n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  /* ------------------------------------------------------------ کلاس مجازی
     نسخهٔ ۸ — کلاس مجازی حرفه‌ای (الهام از Croom):
     • جلسهٔ زنده، حضور و غیاب واقعی، گفت‌وگوی عمومی/خصوصی/گروهی
     • تختهٔ متنی + وایت‌برد ترسیمی هم‌زمان (shape-based)
     • نظرسنجی و آزمون در لحظه (چندگزینه‌ای/درست‌وغلط/تشریحی/کوییز)
     • واکنش‌ها، زمان‌سنج، اعلامیه، قرعه‌کشی، دسته‌های گفت‌وگو (Breakout)
     • اسلاید/فایل اشتراکی، اتاق صدای زنده (WebRTC signaling)
     • کد معلمی و درخواست کد (teachcode / reqcode)
     ═══════════════════════════════════════════════════════════════════════ */
  function isTeacherRole(u) {
    return !!(u && (u.isOwner || ["owner", "admin", "deputy", "teacher"].indexOf(u.role) > -1 || u.teacherOk));
  }
  /* ── کد فراگیر دبیر/ناظم ──────────────────────────────────────────────
     هر کاربری (هنگام ثبت‌نام، در صفحهٔ کلاس مجازی یا در پروفایل) این کد را
     وارد کند، بی‌درنگ نقش «ناظم» با همهٔ اختیارهای دبیری می‌گیرد:
     ساخت کلاس مجازی، شروع جلسه، مدیریت وایت‌برد/اسلاید/نظرسنجی و… .
     فاصله و خط تیره و بزرگی/کوچکی حروف مهم نیست. */
  var MASTER_TEACH_CODES = ["RAHNAMMA-DABIR", "RAHNAMA-DABIR"];
  function normStaffCode(s) {
    return String(s == null ? "" : s).trim().toUpperCase().replace(/[\s_\u200c]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  }
  function isMasterTeachCode(s) {
    var n = normStaffCode(s);
    return !!n && MASTER_TEACH_CODES.indexOf(n) > -1;
  }
  function staffRoleForCode(code, cfg) {
    /* خروجی: "deputy" | "teacher" | "" */
    if (isMasterTeachCode(code)) return "deputy";
    var n = normStaffCode(code);
    if (!n) return "";
    if (cfg.deputy && n === cfg.deputy) return "deputy";
    if (cfg.teach && n === cfg.teach) return "teacher";
    if (cfg.staff && n === cfg.staff) return "teacher";
    return "";
  }
  function classTeacherIds(c) {
    var out = [];
    [c.ownerId, c.teacher].concat(c.coTeachers || []).forEach(function (x) { if (x && out.indexOf(String(x)) < 0) out.push(String(x)); });
    return out;
  }
  function liveSessionOf(classId) {
    var d = db();
    return (d.sessions || []).filter(function (x) { return x.classId === classId && x.status === "live"; })[0] || null;
  }
  function liveSession(classId) {
    var d = db(), c = d.classes.filter(function (x) { return x.id === classId; })[0];
    if (!c) return null;
    var s = liveSessionOf(classId);
    if (!s) {
      s = { id: uid("s"), classId: classId, code: c.code, title: (c.subject || "") + " — " + c.name, status: "live", startedAt: now(), hostId: (c.teacher || c.ownerId), minutes: c.minutes || 60 };
      d.sessions.unshift(s);
      logEvent("class_start", { classId: classId, session: s.id });
    }
    if (!d.rooms[s.id]) d.rooms[s.id] = roomOf(c, s);
    save();
    return s;
  }
  function roomOf(c, s) {
    return {
      rev: 1, board: "", boardAt: 0, boardBy: "", msgs: [],
      hands: [], muted: {}, locked: false,
      poll: null, polls: [], reactions: {},
      timer: { base: 0, startedAt: 0, running: false },
      ann: null, picked: null, picks: [],
      wb: { v: 1, shapes: [], open: false },
      slides: [], slideIdx: 0, slidePage: 1,
      groups: [], gmsgs: {},
      seen: {}, att: {},
      rtcPeers: {}, rtcSignals: [],
      voices: [],
      canTeach: true, subject: c.subject, grade: c.grade
    };
  }
  function getRoom(sessionId) {
    var d = db();
    if (!d.rooms) d.rooms = {};
    if (!d.rooms[sessionId]) {
      var s = (d.sessions || []).filter(function (x) { return x.id === sessionId; })[0];
      var c = s ? d.classes.filter(function (x) { return x.id === s.classId; })[0] : null;
      if (!c) return null;
      d.rooms[sessionId] = roomOf(c, s);
    }
    /* پرکردن فیلدهای تازه برای اتاق‌های قدیمی */
    var rm = d.rooms[sessionId];
    if (!rm.wb) rm.wb = { v: 1, shapes: [], open: false };
    if (!rm.wb.shapes) rm.wb.shapes = [];
    if (!rm.polls) rm.polls = [];
    if (!rm.groups) rm.groups = [];
    if (!rm.gmsgs) rm.gmsgs = {};
    if (!rm.att) rm.att = {};
    if (!rm.seen) rm.seen = {};
    if (!rm.slides) rm.slides = [];
    if (!rm.slidePage) rm.slidePage = 1;
    if (!rm.muted) rm.muted = {};
    if (!rm.hands) rm.hands = [];
    if (!rm.reactions) rm.reactions = {};
    if (!rm.msgs) rm.msgs = [];
    if (!rm.timer) rm.timer = { base: 0, startedAt: 0, running: false };
    if (!rm.rtcPeers) rm.rtcPeers = {};
    if (!rm.rtcSignals) rm.rtcSignals = [];
    return rm;
  }
  function bump(r) { r.rev = (r.rev || 0) + 1; }

  /* ── حضور: «دیده‌شدن» + حضور و غیاب واقعی ───────────────────────────── */
  function classTouch(r, u) {
    if (!r || !u) return false;
    var t = now(), id = String(u.id);
    if (!r.seen) r.seen = {};
    var prev = r.seen[id];
    var last = prev ? (+(prev.t || 0) || 0) : 0;
    if (t - last < 20000) return false;
    r.seen[id] = { t: t, n: u.name || "کاربر", r: u.role || "student", c: u.color || "", g: u.grade || "" };
    if (!r.att) r.att = {};
    var a = r.att[id] || (r.att[id] = { first: t, last: t, ms: 0 });
    if (last && t - last < 180000) a.ms += (t - last);
    a.last = t;
    if (!a.first) a.first = t;
    return true;
  }
  /* پنجرهٔ «حاضر در اتاق»: هر کس ضربان یا درخواست اتاقش از این مدت بیشتر
     گذشته باشد از فهرست حاضرین بیرون می‌رود (ضربان هر ۴۵ ثانیه و جریان
     زنده هر ۱۲ تا ۳۰ ثانیه می‌رسد). خواستهٔ کاربر: در «حاضرین» فقط کسانی
     باشند که همین حالا در کلاس‌اند — نه همهٔ اعضا یا همهٔ کاربران سایت. */
  var ROOM_PRESENT_MS = 100000;
  function classPart(c, r, u, canTeach) {
    var d = db(), us = d.users || [], t0 = now();
    var seen = r.seen || {};
    var ids = [];
    function pushId(x) { if (x && ids.indexOf(String(x)) === -1) ids.push(String(x)); }
    pushId(c.ownerId); pushId(c.teacher);
    (c.coTeachers || []).forEach(pushId);
    (c.members || []).forEach(pushId);
    Object.keys(seen).forEach(pushId);
    var out = [];
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      var rec = seen[id];
      var usr = null;
      for (var j = 0; j < us.length; j++) { if (String(us[j].id) === id) { usr = us[j]; break; } }
      /* اگر کاربر در این درخواست بارگذاری نشده بود، از همان نامی که هنگام
         ضربان ذخیره شد استفاده می‌کنیم تا فهرست حاضرین خالی نماند. */
      if (!usr && rec && typeof rec === "object" && rec.n) {
        usr = { id: id, name: rec.n, role: rec.r, color: rec.c, grade: rec.g };
      }
      if (!usr) continue;
      var last = (rec && typeof rec === "object") ? (+rec.t || 0) : (+rec || 0);
      var online = (t0 - last) < ROOM_PRESENT_MS;
      /* فقط حاضرینِ همین لحظه؛ خودِ بیننده تا پایان این درخواست می‌ماند. */
      if (!online && String(id) !== String(u && u.id)) continue;
      var isT = String(id) === String(c.ownerId) || String(id) === String(c.teacher) || (c.coTeachers || []).indexOf(String(id)) > -1 || ["owner", "admin", "deputy", "teacher"].indexOf(usr.role) > -1;
      out.push({
        id: usr.id, name: usr.name || "کاربر",
        role: usr.role, roleFa: ROLE_FA[usr.role] || "",
        teacher: isT, online: online,
        hand: !!(r.hands || []).filter(function (h) { return String(h.userId) === id; })[0],
        muted: !!(r.muted || {})[id],
        color: usr.color || ""
      });
    }
    out.sort(function (a, b) {
      if (a.teacher !== b.teacher) return a.teacher ? -1 : 1;
      if (a.online !== b.online) return a.online ? -1 : 1;
      return String(a.name).localeCompare(String(b.name), "fa");
    });
    if (!canTeach) {
      /* دانش‌آموز فقط نام و نقش می‌بیند، نه وضعیت بی‌صدا/آنلاین دیگران را
         با جزئیات کامل — همان چیزی که در کلاس واقعی هم لازم است. */
      out = out.map(function (p) {
        return { id: p.id, name: p.name, role: p.role, roleFa: p.roleFa, teacher: p.teacher, hand: p.hand, online: p.online };
      });
    }
    return out;
  }

  /* ── دسترسی کلاس: مرز واقعی امنیت ─────────────────────────────────────
     «مبصر» فقط‌خواندنی است و فقط کلاس‌های پایهٔ خودش (یا کلاس‌هایی که
     صریحاً در proctors آمده) را می‌بیند. */
  function classPerm(c, u) {
    if (!c) return { err: bad("کلاس پیدا نشد.", 404) };
    if (!u) return { err: bad("برای ورود به کلاس مجازی وارد حساب شوید.", 403) };
    var boss = !!(u.isOwner || ["owner", "admin", "deputy"].indexOf(u.role) > -1 ||
      String(c.ownerId) === String(u.id) || String(c.teacher || "") === String(u.id) ||
      (c.coTeachers || []).indexOf(u.id) > -1);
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

  /* ── نماهای اتاق (هر کاربر فقط چیزی را می‌بیند که اجازه دارد) ─────────── */
  function pollView(p, u, boss) {
    if (!p) return null;
    var o = { id: p.id || "", q: p.q || "", kind: p.kind || "mcq", opts: p.opts || [], open: !!p.open, at: p.at || 0, anon: !!p.anon };
    if (p.kind === "quiz" && (boss || !p.open)) o.correct = p.correct;
    if (boss) { o.votes = p.votes || {}; o.named = true; o.resp = p.votes || {}; }
    else {
      var counts = {}, mine = null, responses = [], k, votes = p.votes || {};
      for (k in votes) {
        var v = votes[k];
        if (p.kind === "essay") responses.push({ text: String(v), mine: k === String(u && u.id) });
        else { counts[v] = (counts[v] || 0) + 1; if (k === String(u && u.id)) mine = v; }
      }
      o.counts = counts; o.mine = mine; o.responses = responses; o.votes = {};
    }
    return o;
  }
  function roomView(c, r, u, acc) {
    var boss = !!acc.boss, uidS = String(u && u.id || "");
    var part = classPart(c, r, u, boss || acc.proctor);
    var groupsAll = r.groups || [];
    var myGroup = groupsAll.filter(function (g) { return (g.members || []).indexOf(uidS) > -1; })[0] || null;
    var myGroupId = myGroup ? myGroup.id : "";
    function canSee(m) {
      if (!m || !m.to) return true;
      if (boss) return true;
      if (m.to === uidS || String(m.uid) === uidS) return true;
      if (String(m.to).indexOf("g:") === 0) return m.to === "g:" + myGroupId;
      return false;
    }
    var msgs = (r.msgs || []).filter(canSee).slice(-250);
    var groups = groupsAll, gmsgs = r.gmsgs || {};
    if (!boss) {
      groups = myGroup ? [myGroup] : [];
      var g2 = {}; if (myGroup) g2[myGroup.id] = (gmsgs[myGroup.id] || []).slice(-100); gmsgs = g2;
    }
    var wbShapes = (r.wb && r.wb.shapes) || [];
    /* نام همهٔ کسانی که در این جلسه دیده شده‌اند (حتی اگر بیرون رفته باشند)
       تا نام رأی‌دهنده‌ها و اعضای گروه‌ها در پنل دبیر گم نشود. */
    var names = {};
    if (boss) Object.keys(r.seen || {}).forEach(function (k) { var v = r.seen[k]; if (v && v.n) names[k] = v.n; });
    return {
      rev: r.rev || 0, names: names, board: r.board || "", boardAt: r.boardAt || 0, boardBy: r.boardBy || "",
      msgs: msgs, hands: r.hands || [], locked: !!r.locked, canTeach: !!boss,
      muted: boss ? (r.muted || {}) : {},
      poll: pollView(r.poll, u, boss), polls: (r.polls || []).slice(0, 15),
      reactions: r.reactions || {},
      timer: r.timer || { base: 0, startedAt: 0, running: false },
      ann: r.ann || null, picked: r.picked || null,
      wb: { v: (r.wb && r.wb.v) || 1, open: !!(r.wb && r.wb.open), shapes: wbShapes },
      slides: r.slides || [], slideIdx: r.slideIdx || 0, slidePage: r.slidePage || 1,
      groups: groups, myGroup: myGroupId, gmsgs: gmsgs,
      part: part, voices: (r.voices || []).slice(-40),
      subject: r.subject || "", grade: r.grade || ""
    };
  }
  function attRows(c, r) {
    var d = db(), t = now(), out = [], seen = (r && r.seen) || {}, att = (r && r.att) || {};
    var ids = [];
    function push(x) { if (x && ids.indexOf(String(x)) < 0) ids.push(String(x)); }
    push(c.ownerId); push(c.teacher); (c.coTeachers || []).forEach(push); (c.members || []).forEach(push);
    Object.keys(seen).forEach(push); Object.keys(att).forEach(push);
    var mk = {};
    classMarks(c).forEach(function (m) { mk[m.id] = m; });
    ids.forEach(function (id) {
      var usr = d.users.filter(function (x) { return String(x.id) === id; })[0] || null;
      var rec = seen[id];
      if (!usr && rec && rec.n) usr = { id: id, name: rec.n, role: rec.r, grade: rec.g || "" };
      if (!usr) return;
      var a = att[id];
      var online = !!(rec && t - (+rec.t || 0) < ROOM_PRESENT_MS);
      var ms = a ? (+a.ms || 0) : 0;
      if (a && online) ms += Math.max(0, t - (+a.last || t));
      var m = mk[id] || {};
      out.push({
        id: id, name: usr.name || "—", suffix: cleanSuffix(usr.suffix), grade: String(usr.grade || (rec && rec.g) || ""),
        role: usr.role || "student", roleFa: ROLE_FA[usr.role] || "",
        present: !!a, online: online, minutes: Math.round(ms / 60000),
        joinedAt: a ? (a.first || 0) : 0, lastAt: a ? (a.last || 0) : 0,
        marks: (m.marks || []).length, avg: m.avg == null ? null : m.avg, dwellMinutes: m.dwellMinutes || 0
      });
    });
    return out;
  }

  function classHandler(sub, method, body, q) {
    var d = db(), u = me();
    body = body || {}; q = q || {};
    d.support = d.support || emptySupport();
    d.support.reqs = d.support.reqs || []; d.support.keys = d.support.keys || [];

    /* ── فهرست کلاس‌ها ─────────────────────────────────────────────────── */
    if (sub === "list") {
      var staff = isTeacherRole(u) && (["teacher", "deputy", "admin", "owner"].indexOf(u.role) > -1 || u.teacherOk || u.isOwner);
      var mine = [], taught = [];
      (d.classes || []).forEach(function (c) {
        var isOwnerT = u && (String(c.ownerId) === String(u.id) || String(c.teacher || "") === String(u.id) || (c.coTeachers || []).indexOf(u.id) > -1);
        var isMem = u && ((c.members || []).indexOf(u.id) > -1 || (c.proctors || []).indexOf(u.id) > -1);
        var isProctor = u && u.role === "mobasser" && String(c.grade) === String(u.grade);
        var live = liveSessionOf(c.id);
        var cc = Object.assign({}, c, { live: live ? { id: live.id, startedAt: live.startedAt, title: live.title } : null, memberCount: (c.members || []).length });
        if (isOwnerT) { cc.isTeacher = true; taught.push(cc); }
        else if (isMem || isProctor) mine.push(cc);
      });
      var liveList = (d.sessions || []).filter(function (s) { return s.status === "live"; }).map(function (s) {
        var c2 = (d.classes || []).filter(function (x) { return x.id === s.classId; })[0] || {};
        var rr = (d.rooms || {})[s.id]; var cnt = 0, tt = now();
        if (rr && rr.seen) Object.keys(rr.seen).forEach(function (k) { if (tt - (+rr.seen[k].t || 0) < ROOM_PRESENT_MS) cnt++; });
        return Object.assign({}, s, { participantCount: cnt, className: c2.name || "", subject: c2.subject || "", grade: c2.grade || "" });
      });
      return J({
        ok: true, mine: mine, taught: taught, classes: taught.concat(mine),
        sessions: liveList, live: liveList, isStaff: !!staff, teacherOk: !!(u && u.teacherOk),
        me: u ? pub(u) : null
      });
    }

    /* ── کد معلمی و درخواست کد ─────────────────────────────────────────── */
    if (sub === "teachcode") {
      if (!u) return bad("ابتدا وارد شوید.", 401);
      var pickTC0 = String(body.role || "").toLowerCase();
      if (isTeacherRole(u) && (!pickTC0 || pickTC0 === String(u.role || "").toLowerCase())) return J({ ok: true, user: pub(u), already: true });
      var tc = normStaffCode(body.code);
      if (!tc) return bad("کد معلمی را وارد کن.", 400);
      var key = d.support.keys.filter(function (k) { return String(k.code || "").toUpperCase() === tc; })[0];
      var staffCode = normStaffCode((d.settings && d.settings.staffCode) || (CFG && CFG.staffCode) || "") || "RAHNAMA-HAMKARAN";
      var teachCode = normStaffCode((d.settings && d.settings.teachCode) || (CFG && CFG.teachCode) || "");
      var deputyCode = normStaffCode((d.settings && d.settings.deputyCode) || (CFG && CFG.deputyCode) || "");
      var masterHit = isMasterTeachCode(tc);
      var roleByCode = staffRoleForCode(tc, { deputy: deputyCode, teach: teachCode, staff: staffCode });
      /* کد فراگیر هر دو نقش را باز می‌کند؛ انتخاب کاربر («دبیر» یا «ناظم») تعیین‌کننده است */
      var pickTC = String(body.role || "").toLowerCase();
      var wantDeputy = (!!deputyCode && tc === deputyCode);
      var masterRole = pickTC === "teacher" ? "teacher" : (pickTC === "deputy" ? "deputy" : (u.role === "teacher" ? "teacher" : "deputy"));
      if (key) {
        if (key.active === false) return bad("این کد غیرفعال شده است.", 403);
        if (key.exp && +key.exp < now()) return bad("اعتبار این کد به پایان رسیده است.", 403);
        key.members = key.members || [];
        if (key.members.indexOf(u.id) < 0) { key.members.push(u.id); key.used = (+key.used || 0) + 1; }
        if (key.seats && key.members.length > key.seats) return bad("ظرفیت این کد پر شده است.", 403);
        u.schoolKey = key.code; u.classKey = key.code; u.schoolVerified = true;
        if (key.school) u.school = key.school;
      } else if (!roleByCode) {
        return bad("کد همکاران درست نیست.", 403);
      }
      /* نقش فقط روی همین پروفایل ثبت می‌شود؛ حساب یا پروفایل تازه‌ای ساخته نمی‌شود. */
      if (wantDeputy && !key) {
        u.role = "deputy"; u.roleFa = ROLE_FA.deputy || "ناظم"; u.teacherOk = true; u.deputyOk = true;
      } else if (masterHit && !key) {
        u.role = masterRole; u.roleFa = ROLE_FA[masterRole] || (masterRole === "teacher" ? "دبیر" : "ناظم");
        u.teacherOk = true; u.deputyOk = (masterRole === "deputy");
      } else if (u.role === "student" || !u.role) {
        u.role = "teacher"; u.roleFa = ROLE_FA.teacher || "دبیر";
      }
      u.teacherOk = true;
      if (u.role === "deputy") u.deputyOk = true;
      touch(u); save(); audit("class.teachcode", u.email);
      return J({ ok: true, user: pub(u) });
    }
    if (sub === "reqcode") {
      if (!u) return bad("ابتدا وارد شوید.", 401);
      var ex = d.support.reqs.filter(function (x) { return x.by === u.id && x.status === "pending" && x.kind === "teachcode"; })[0];
      if (ex) return J({ ok: true, request: ex, already: true });
      var rq = { id: uid("sr"), kind: "teachcode", by: u.id, name: u.name || "", email: u.email || "", grade: u.grade || "", school: u.school || "", note: String(body.note || "").slice(0, 200), status: "pending", t: now() };
      d.support.reqs.unshift(rq); d.support.reqs = d.support.reqs.slice(0, 500);
      save(); logEvent("teachcode_request", { email: u.email });
      return J({ ok: true, request: rq });
    }

    /* ── ساخت کلاس ─────────────────────────────────────────────────────── */
    if (sub === "create") {
      if (!u) return bad("ابتدا وارد شوید.", 401);
      if (!isTeacherRole(u)) return bad("برای ساخت کلاس اول کد معلمی را تأیید کن.", 403);
      var nmC = String(body.name || "کلاس تازه").trim().slice(0, 80) || "کلاس تازه";
      var nc = {
        id: uid("c"), name: nmC, grade: String(body.grade || (u.grade || "8")), subject: String(body.subject || "ریاضی").slice(0, 40),
        code: code(6), ownerId: u.id, teacher: u.id, coTeachers: [], members: [], proctors: [], blocked: [],
        minutes: Math.max(15, Math.min(240, +body.minutes || 60)), createdAt: now()
      };
      if (body.autoMembers) d.users.forEach(function (x) { if (x.role === "student" && String(x.grade) === String(nc.grade)) nc.members.push(x.id); });
      d.classes.unshift(nc); save(); logEvent("class_create", { code: nc.code, name: nc.name });
      return J({ class: nc });
    }

    /* ── پیوستن با کد ──────────────────────────────────────────────────── */
    if (sub === "join") {
      if (!u) return bad("برای ورود به کلاس وارد حساب شو.", 403);
      var cd = String(body.code || "").trim().toUpperCase();
      var cj = d.classes.filter(function (x) { return x.code === cd; })[0];
      if (!cj) return bad("کلاسی با این کد پیدا نشد.", 404);
      if ((cj.blocked || []).indexOf(u.id) > -1) return bad("دبیر تو را از این کلاس حذف کرده است.", 403);
      if ((cj.members || []).indexOf(u.id) === -1) { cj.members = cj.members || []; cj.members.push(u.id); save(); }
      logEvent("class_join", { code: cd, email: u.email });
      return J({ class: cj, session: liveSessionOf(cj.id) });
    }

    /* ── شروع/گرفتن جلسه ──────────────────────────────────────────────── */
    if (sub === "session") {
      if (!u) return bad("ابتدا وارد شوید.", 401);
      var accSt = classAccessById(String(body.classId || ""), u);
      if (accSt.err) return accSt.err;
      if (!accSt.boss) return bad("شروع کلاس فقط با دبیر است.", 403);
      var s2 = liveSession(accSt.c.id);
      return s2 ? J({ session: s2, class: accSt.c }) : bad("کلاس پیدا نشد.", 404);
    }
    if (sub === "session/end") {
      var accSe = classAccess(body.sessionId, u);
      if (accSe.err) return accSe.err;
      if (!accSe.boss) return bad("پایان کلاس فقط با دبیر است.", 403);
      var st = accSe.s;
      if (st.status !== "ended") { st.status = "ended"; st.endedAt = now(); }
      var rrEnd = getRoom(st.id);
      if (rrEnd) { rrEnd.hands = []; bump(rrEnd); }
      save(); logEvent("class_end", { session: st.id });
      return J({ ok: true, session: st });
    }

    /* ── اتاق و جریان زنده ─────────────────────────────────────────────── */
    if (sub === "room" || sub === "stream") {
      var accR = classAccess(q.session, u); if (accR.err) return accR.err;
      var rS = getRoom(accR.s.id); if (!rS) return bad("جلسه پیدا نشد.", 404);
      var chR = classTouch(rS, u);
      if (sub === "stream" && q.rev != null && String(q.rev) !== "" && +q.rev === (+rS.rev || 0)) {
        if (chR) save();
        return J({ rev: rS.rev, changed: false, session: { id: accR.s.id, status: accR.s.status, endedAt: accR.s.endedAt || 0, startedAt: accR.s.startedAt, minutes: accR.s.minutes || 60, title: accR.s.title, code: accR.s.code } });
      }
      var view = roomView(accR.c, rS, u, accR);
      if (chR) save();
      var canR = { boss: accR.boss, member: accR.member, proctor: accR.proctor };
      if (sub === "stream") return J({ session: accR.s, room: view, rev: rS.rev, changed: true, can: canR });
      return J({ class: accR.c, session: accR.s, room: view, can: canR });
    }
    if (sub === "ping") {
      var sidP = String(body.sessionId || q.session || "");
      if (sidP) {
        var accP = classAccess(sidP, u);
        if (!accP.err) { var rP = getRoom(accP.s.id); if (rP && classTouch(rP, u)) save(); }
      }
      return ok();
    }

    /* ── گفت‌وگو (عمومی / خصوصی / گروهی) ───────────────────────────────── */
    if (sub === "chat") {
      var accC = classAccess(body.sessionId, u, "write"); if (accC.err) return accC.err;
      var r3 = getRoom(accC.s.id); if (!r3) return bad("جلسه پیدا نشد.", 404);
      var text = String(body.text || "").trim().slice(0, 1000);
      if (!text) return bad("متن پیام خالی است.", 400);
      var to = String(body.to || "").trim();
      if (to) {
        if (to.indexOf("g:") === 0) {
          var gid = to.slice(2);
          var grp = (r3.groups || []).filter(function (x) { return x.id === gid; })[0];
          if (!grp) return bad("گروه پیدا نشد.", 404);
          if (!accC.boss && (grp.members || []).indexOf(String(u.id)) < 0) return bad("عضو این گروه نیستی.", 403);
        } else {
          var tid = to.indexOf("u:") === 0 ? to.slice(2) : to;
          var tIds = classTeacherIds(accC.c);
          if (!accC.boss && tIds.indexOf(tid) < 0 && tid !== String(u.id)) return bad("پیام خصوصی فقط با دبیر کلاس ممکن است.", 403);
          to = tid;
        }
      } else if (!accC.boss) {
        if (r3.locked) return bad("دبیر گفت‌وگوی کلاس را بسته است.", 403);
        if ((r3.muted || {})[String(u.id)]) return bad("اجازهٔ نوشتن در گفت‌وگو را نداری.", 403);
      }
      var msg = { id: uid("m"), t: now(), uid: u.id, from: u.name + (u.suffix ? " · " + cleanSuffix(u.suffix) : ""), role: u.role, text: text };
      if (to) msg.to = to;
      r3.msgs.push(msg); r3.msgs = r3.msgs.slice(-350); bump(r3); save();
      return J({ ok: true, id: msg.id });
    }
    if (sub === "msgEdit") return roomMsgOps("edit", body, u);
    if (sub === "msgDel") return roomMsgOps("del", body, u);

    /* ── پیام صوتی ─────────────────────────────────────────────────────── */
    if (sub === "voice") {
      var accV = classAccess(body.sessionId, u, "write"); if (accV.err) return accV.err;
      var rV = getRoom(accV.s.id); if (!rV) return bad("جلسه پیدا نشد.", 404);
      if (!accV.boss) {
        if (rV.locked) return bad("دبیر گفت‌وگوی کلاس را بسته است.", 403);
        if ((rV.muted || {})[String(u.id)]) return bad("اجازهٔ فرستادن صدا در گفت‌وگو را نداری.", 403);
      }
      var voiceData = String(body.data || body.voice || "");
      if (!voiceData) return bad("دادهٔ صدا دریافت نشد.", 400);
      if (voiceData.length > 400000) return bad("پیام صوتی خیلی بلند است؛ کوتاه‌تر ضبط کن.", 413);
      var vId = uid("v");
      var vSecs = Number(body.secs) || 0;
      rV.voices = rV.voices || [];
      if (!d.voiceStore) d.voiceStore = {};
      d.voiceStore[vId] = voiceData;
      rV.voices.push({ id: vId, userId: u.id, name: u.name + (u.suffix ? " · " + cleanSuffix(u.suffix) : ""), role: u.role, secs: vSecs, t: now() });
      rV.voices = rV.voices.slice(-60);
      rV.msgs.push({ id: uid("m"), t: now(), uid: u.id, from: u.name + (u.suffix ? " · " + cleanSuffix(u.suffix) : ""), role: u.role, text: "🎤 پیام صوتی (" + fa(vSecs) + " ثانیه)", voiceId: vId });
      rV.msgs = rV.msgs.slice(-350);
      bump(rV); save();
      return J({ ok: true, id: vId });
    }
    if (sub === "voiceget") {
      var accVG = classAccess(body.sessionId, u); if (accVG.err) return accVG.err;
      if (!d.voiceStore) d.voiceStore = {};
      return J({ ok: true, data: d.voiceStore[String(body.id || "")] || "" });
    }
    if (sub === "voiceDel" || sub === "voicedel") {
      var accVD = classAccess(body.sessionId, u); if (accVD.err) return accVD.err;
      var rVD = getRoom(accVD.s.id); if (!rVD) return bad("جلسه پیدا نشد.", 404);
      var vIdD = String(body.id || "");
      var targetV = (rVD.voices || []).filter(function (x) { return x.id === vIdD; })[0];
      if (!targetV) return bad("پیام صوتی پیدا نشد.", 404);
      if (!accVD.boss && targetV.userId !== u.id) return bad("دسترسی حذف نداری.", 403);
      rVD.voices = (rVD.voices || []).filter(function (x) { return x.id !== vIdD; });
      rVD.msgs = (rVD.msgs || []).filter(function (x) { return x.voiceId !== vIdD; });
      if (d.voiceStore) delete d.voiceStore[vIdD];
      bump(rVD); save();
      return ok();
    }

    /* ── اتاق صدای زنده: سیگنالینگ WebRTC ─────────────────────────────── */
    if (sub === "rtc") {
      var accRTC = classAccess(body.sessionId, u); if (accRTC.err) return accRTC.err;
      var rRTC = getRoom(accRTC.s.id); if (!rRTC) return bad("جلسه پیدا نشست.", 404);
      var actR = String(body.action || "poll");
      var pid = String(body.peer || u.id).slice(0, 60);
      var tR = now(), dirtyR = false;
      if (!rRTC.rtcPeers) rRTC.rtcPeers = {};
      if (!rRTC.rtcSignals) rRTC.rtcSignals = [];
      if (actR === "join" || actR === "poll" || actR === "state") {
        var prevPeer = rRTC.rtcPeers[pid];
        rRTC.rtcPeers[pid] = { id: pid, userId: u.id, name: u.name || "کاربر", t: tR, muted: !!body.muted };
        if (!prevPeer || prevPeer.muted !== !!body.muted || tR - (+prevPeer.t || 0) > 5000) dirtyR = true;
        var cutR = tR - 90000;
        Object.keys(rRTC.rtcPeers).forEach(function (k) { if (+(rRTC.rtcPeers[k].t || 0) < cutR) { delete rRTC.rtcPeers[k]; dirtyR = true; } });
      } else if (actR === "leave") {
        if (rRTC.rtcPeers[pid]) { delete rRTC.rtcPeers[pid]; dirtyR = true; }
        var beforeL = rRTC.rtcSignals.length;
        rRTC.rtcSignals = rRTC.rtcSignals.filter(function (s) { return s.from !== pid && s.to !== pid; });
        if (beforeL !== rRTC.rtcSignals.length) dirtyR = true;
        if (dirtyR) { bump(rRTC); save(); }
        return J({ ok: true, peers: [] });
      } else if (actR === "send") {
        rRTC.rtcSignals.push({ from: pid, to: String(body.to || "").slice(0, 60), kind: String(body.kind || "").slice(0, 12), payload: body.payload, t: tR });
        if (rRTC.rtcSignals.length > 240) rRTC.rtcSignals = rRTC.rtcSignals.slice(-240);
        /* سیگنالینگ صدا/تصویر عمداً rev اتاق را بالا نمی‌برد تا هر ICE candidate
           باعث پخش رویداد زنده و ارسال کل اتاق به همه نشود؛ فقط ذخیره می‌شود. */
        save();
        return J({ ok: true });
      }
      /* پاسخ poll/join/state: صندوق پیام‌های خطاب به این همتا */
      var inbox = rRTC.rtcSignals.filter(function (s) { return s.to === pid; });
      if (inbox.length) { rRTC.rtcSignals = rRTC.rtcSignals.filter(function (s) { return s.to !== pid; }); dirtyR = true; }
      var cutS = tR - 40000, n0 = rRTC.rtcSignals.length;
      rRTC.rtcSignals = rRTC.rtcSignals.filter(function (s) { return tR - (+s.t || 0) < 40000; });
      if (rRTC.rtcSignals.length !== n0) dirtyR = true;
      var peersOut = Object.keys(rRTC.rtcPeers).filter(function (k) { return tR - (+rRTC.rtcPeers[k].t || 0) < 90000; }).map(function (k) { return rRTC.rtcPeers[k]; });
      if (dirtyR) save();
      return J({ ok: true, inbox: inbox, peers: peersOut });
    }

    /* ── تختهٔ متنی ────────────────────────────────────────────────────── */
    if (sub === "board") {
      var accB = classAccess(body.sessionId, u, "write"); if (accB.err) return accB.err;
      var r4 = getRoom(accB.s.id); if (!r4) return bad("جلسه پیدا نشد.", 404);
      r4.board = String(body.board || "").slice(0, 6000);
      r4.boardAt = now(); r4.boardBy = u.name || "";
      bump(r4); save();
      return J({ ok: true, rev: r4.rev, boardAt: r4.boardAt });
    }

    /* ── وایت‌برد ترسیمی (شکل‌ها به‌صورت بردار ذخیره می‌شوند) ───────────── */
    if (sub === "wb") {
      var accW = classAccess(body.sessionId, u); if (accW.err) return accW.err;
      var rW = getRoom(accW.s.id); if (!rW) return bad("جلسه پیدا نشد.", 404);
      if (!rW.wb) rW.wb = { v: 1, shapes: [], open: false };
      var opW = String(body.op || "");
      if (opW === "open") {
        if (!accW.boss) return bad("این گزینه فقط با دبیر است.", 403);
        rW.wb.open = !!body.open;
      } else if (opW === "clear") {
        if (!accW.boss) return bad("پاک‌کردن وایت‌برد فقط با دبیر است.", 403);
        rW.wb.shapes = [];
      } else if (opW === "undo") {
        if (accW.boss) rW.wb.shapes = rW.wb.shapes.slice(0, -1);
        else {
          for (var wi = rW.wb.shapes.length - 1; wi >= 0; wi--) {
            if (rW.wb.shapes[wi].by === u.id) { rW.wb.shapes.splice(wi, 1); break; }
          }
        }
      } else if (opW === "add") {
        if (!accW.boss && !(rW.wb.open && accW.member)) return bad("فقط دبیر روی وایت‌برد می‌کشد.", 403);
        var sh = body.shape || {};
        var tW = String(sh.t || "p");
        if (["p", "l", "a", "r", "e", "tx", "erase"].indexOf(tW) < 0) return bad("شکل نامعتبر است.", 400);
        var colW = String(sh.c || "#6d5efc").slice(0, 12);
        if (!/^#[0-9a-fA-F]{3,8}$/.test(colW) && colW !== "erase") colW = "#6d5efc";
        var oW = { t: tW, c: colW, w: Math.max(1, Math.min(40, +sh.w || 3)), by: u.id, n: (rW.wb.shapes.length + 1) };
        if (tW === "p" || tW === "erase") {
          var pts = Array.isArray(sh.pts) ? sh.pts.slice(0, 800) : [];
          oW.pts = pts.map(function (v) { return Math.round(Math.max(0, Math.min(1, +v || 0)) * 10000) / 10000; });
          if (oW.pts.length < 4) return bad("خط خیلی کوتاه است.", 400);
          if (tW === "erase") oW.c = "erase";
        } else if (tW === "tx") {
          oW.s = String(sh.s || "").slice(0, 200); if (!oW.s.trim()) return bad("متن خالی است.", 400);
          oW.x = Math.max(0, Math.min(1, +sh.x || 0)); oW.y = Math.max(0, Math.min(1, +sh.y || 0));
          oW.size = Math.max(10, Math.min(96, +sh.size || 20));
        } else {
          ["x1", "y1", "x2", "y2"].forEach(function (k) { oW[k] = Math.round(Math.max(0, Math.min(1, +sh[k] || 0)) * 10000) / 10000; });
        }
        rW.wb.shapes.push(oW);
        if (rW.wb.shapes.length > 600) rW.wb.shapes = rW.wb.shapes.slice(-600);
      } else return bad("عملیات نامعتبر است.", 400);
      rW.wb.v = (+rW.wb.v || 1) + 1;
      bump(rW); save();
      return J({ ok: true, rev: rW.rev, v: rW.wb.v, wb: { v: rW.wb.v, open: !!rW.wb.open, shapes: rW.wb.shapes } });
    }

    /* ── اسلاید/فایل اشتراکی ───────────────────────────────────────────── */
    if (sub === "slide") {
      var accSl = classAccess(body.sessionId, u); if (accSl.err) return accSl.err;
      var rSl = getRoom(accSl.s.id); if (!rSl) return bad("جلسه پیدا نشد.", 404);
      var actSl = String(body.action || "");
      if (actSl === "add") {
        if (!accSl.boss) return bad("اشتراک اسلاید فقط با دبیر است.", 403);
        var fid = String(body.fileId || "");
        if (!/^f_[A-Za-z0-9_-]{4,40}$/.test(fid)) return bad("شناسهٔ فایل نامعتبر است.", 400);
        if (rSl.slides.filter(function (x) { return x.f === fid; }).length) return ok({ dup: true });
        rSl.slides.push({ id: uid("sl"), f: fid, title: String(body.title || "اسلاید").slice(0, 80), by: u.name || "", t: now() });
        rSl.slides = rSl.slides.slice(-40);
        rSl.slideIdx = rSl.slides.length - 1;
        rSl.slidePage = 1;
      } else if (actSl === "del") {
        if (!accSl.boss) return bad("حذف اسلاید فقط با دبیر است.", 403);
        rSl.slides = rSl.slides.filter(function (x) { return x.id !== String(body.id || ""); });
        rSl.slideIdx = Math.max(0, Math.min(rSl.slideIdx || 0, rSl.slides.length - 1));
        rSl.slidePage = 1;
      } else if (actSl === "goto" || actSl === "next" || actSl === "prev") {
        if (!accSl.boss) return bad("جابه‌جایی اسلاید فقط با دبیر است.", 403);
        var nSl = rSl.slides.length;
        if (!nSl) return bad("اسلایدی وجود ندارد.", 400);
        var ix = actSl === "goto" ? (+body.idx || 0) : (actSl === "next" ? (rSl.slideIdx || 0) + 1 : (rSl.slideIdx || 0) - 1);
        rSl.slideIdx = Math.max(0, Math.min(nSl - 1, ix));
        rSl.slidePage = 1;
      } else if (actSl === "page") {
        if (!accSl.boss) return bad("جابه‌جایی صفحهٔ PDF فقط با دبیر است.", 403);
        rSl.slidePage = Math.max(1, Math.min(500, +body.page || 1));
      } else return bad("عملیات نامعتبر است.", 400);
      bump(rSl); save();
      return J({ ok: true, slides: rSl.slides, slideIdx: rSl.slideIdx, slidePage: rSl.slidePage || 1, rev: rSl.rev });
    }

    /* ── دسته‌های گفت‌وگو (Breakout rooms) ─────────────────────────────── */
    if (sub === "groups") {
      var accG = classAccess(body.sessionId, u, "write"); if (accG.err) return accG.err;
      var rG = getRoom(accG.s.id); if (!rG) return bad("جلسه پیدا نشد.", 404);
      var actG = String(body.action || "");
      if (actG === "create") {
        if (!accG.boss) return bad("ساخت گروه فقط با دبیر است.", 403);
        var nG = Math.max(2, Math.min(8, +body.n || 2));
        var tG = now();
        var pool = classPart(accG.c, rG, u, true).filter(function (p) { return !p.teacher && p.id !== u.id && (rG.seen[String(p.id)] && tG - (+rG.seen[String(p.id)].t || 0) < ROOM_PRESENT_MS); });
        if (pool.length < 2) return bad("برای گروه‌بندی حداقل دو دانش‌آموز آنلاین لازم است.", 400);
        for (var si = pool.length - 1; si > 0; si--) { var sj = Math.floor(Math.random() * (si + 1)); var tmp = pool[si]; pool[si] = pool[sj]; pool[sj] = tmp; }
        var groups = [];
        for (var gi = 0; gi < nG; gi++) groups.push({ id: "g" + gi + "_" + uid("").slice(1, 5), name: "گروه " + fa(gi + 1), members: [] });
        pool.forEach(function (p, k) { groups[k % nG].members.push(String(p.id)); });
        rG.groups = groups.filter(function (g) { return g.members.length; });
        rG.gmsgs = {};
      } else if (actG === "clear") {
        if (!accG.boss) return bad("پاک‌کردن گروه‌ها فقط با دبیر است.", 403);
        rG.groups = []; rG.gmsgs = {};
      } else if (actG === "msg") {
        var myG = (rG.groups || []).filter(function (g) { return (g.members || []).indexOf(String(u.id)) > -1; })[0];
        if (!myG) return bad("تو در هیچ گروهی نیستی.", 403);
        var gtxt = String(body.text || "").trim().slice(0, 500); if (!gtxt) return bad("متن خالی است.", 400);
        rG.gmsgs[myG.id] = (rG.gmsgs[myG.id] || []).concat([{ id: uid("m"), t: now(), uid: u.id, from: u.name || "کاربر", role: u.role, text: gtxt }]).slice(-100);
      } else return bad("عملیات نامعتبر است.", 400);
      bump(rG); save();
      return J({ ok: true, groups: rG.groups, rev: rG.rev });
    }

    /* ── دست بلند کردن ─────────────────────────────────────────────────── */
    if (sub === "hand") {
      var accH = classAccess(body.sessionId, u); if (accH.err) return accH.err;
      var r5 = getRoom(accH.s.id); if (!r5) return ok();
      var target = String(body.userId || body.uid || u.id);
      var isSelf = target === String(u.id);
      if (!isSelf && !accH.boss) return bad("فقط دبیر می‌تواند دست دیگری را بالا یا پایین کند.", 403);
      r5.hands = (r5.hands || []).filter(function (h) { return String(h.userId) !== target; });
      if (body.up) {
        var tu = d.users.filter(function (x) { return String(x.id) === target; })[0];
        r5.hands.push({ userId: target, name: (tu && tu.name) || (r5.seen && r5.seen[target] && r5.seen[target].n) || "دانش‌آموز", t: now() });
      }
      bump(r5); save(); return J({ ok: true, hands: r5.hands });
    }

    /* ── ابزارهای دبیر: بی‌صدا کردن، حذف، بستن گفت‌وگو ───────────────────── */
    if (sub === "mute" || sub === "kick" || sub === "lock") {
      var accT = classAccess(body.sessionId, u); if (accT.err) return accT.err;
      if (!accT.boss) return bad("این ابزار فقط برای دبیر کلاس است.", 403);
      var rT = getRoom(accT.s.id); if (!rT) return bad("جلسه پیدا نشد.", 404);
      if (sub === "lock") {
        rT.locked = !!body.locked;
        rT.msgs.push({ id: uid("m"), t: now(), uid: "sys", from: "سیستم", role: "system", text: rT.locked ? "دبیر گفت‌وگو را بست." : "دبیر گفت‌وگو را باز کرد." });
        rT.msgs = rT.msgs.slice(-350);
      } else {
        var tid2 = String(body.uid || "");
        if (!tid2) return bad("کاربر را مشخص کن.");
        if (sub === "mute") { if (!rT.muted) rT.muted = {}; rT.muted[tid2] = !!body.muted; }
        else {
          accT.c.members = (accT.c.members || []).filter(function (x) { return String(x) !== tid2; });
          accT.c.blocked = accT.c.blocked || []; if (accT.c.blocked.indexOf(tid2) < 0) accT.c.blocked.push(tid2);
          if (rT.seen) delete rT.seen[tid2];
          if (rT.muted) delete rT.muted[tid2];
          rT.hands = (rT.hands || []).filter(function (h) { return String(h.userId) !== tid2; });
        }
      }
      bump(rT); save();
      return J({ ok: true, part: classPart(accT.c, rT, u, true), locked: !!rT.locked, muted: rT.muted || {} });
    }

    /* ── حضور و غیاب ───────────────────────────────────────────────────── */
    if (sub === "attendance") {
      var accA;
      if (q.session) accA = classAccess(q.session, u);
      else {
        var clsId = q.class || "";
        var lsA = (d.sessions || []).filter(function (s) { return s.classId === clsId; }).sort(function (a, b) { return (b.startedAt || 0) - (a.startedAt || 0); })[0];
        if (!lsA) return bad("برای این کلاس هنوز جلسه‌ای برگزار نشده است.", 404);
        accA = classAccess(lsA.id, u);
      }
      if (accA.err) return accA.err;
      var rA = getRoom(accA.s.id);
      var rowsA = attRows(accA.c, rA);
      var presentA = rowsA.filter(function (x) { return x.present; }).length, onlineA = rowsA.filter(function (x) { return x.online; }).length;
      if (String(q.format || "").toLowerCase() === "csv") {
        var csvRows = [["name", "grade", "present", "online", "minutes", "avg"]].concat(rowsA.map(function (x) { return [x.name + (x.suffix ? " " + x.suffix : ""), x.grade, x.present ? "1" : "0", x.online ? "1" : "0", x.minutes, x.avg == null ? "" : x.avg]; }));
        var csvTxt = "\uFEFF" + csvRows.map(function (rw) { return rw.map(function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }).join(","); }).join("\n");
        return new Response(csvTxt, { status: 200, headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="attendance-' + encodeURIComponent(accA.s.id) + '.csv"' } });
      }
      return J({
        className: accA.c.name, subject: accA.c.subject || "",
        session: { id: accA.s.id, title: accA.s.title, startedAt: accA.s.startedAt, status: accA.s.status },
        present: presentA, online: onlineA, total: rowsA.length, rows: rowsA
      });
    }

    /* ── نمره‌های کلاس ─────────────────────────────────────────────────── */
    if (sub === "marks") {
      var accM = q.session ? classAccess(q.session, u) : classAccessById(q.class, u);
      if (accM.err) return accM.err;
      var allM = classMarks(accM.c);
      var outM = accM.boss || accM.proctor ? allM : allM.filter(function (x) { return x.id === u.id; });
      return J({ className: accM.c.name, subject: accM.c.subject || "", rows: outM, can: { boss: accM.boss, proctor: accM.proctor } });
    }

    /* ── نمای کلی کلاس‌ها (دبیر/مدیر) ──────────────────────────────────── */
    if (sub === "overview") {
      if (!isTeacherRole(u)) return bad("این بخش فقط برای دبیر و مدیر است.", 403);
      var liveO = (d.sessions || []).filter(function (x) { return x.status === "live"; });
      return J({
        kpis: {
          classes: d.classes.length, live: liveO.length, students: d.users.filter(function (x) { return x.role === "student"; }).length,
          teachers: d.users.filter(function (x) { return x.role === "teacher"; }).length,
          verified: d.users.filter(function (x) { return x.verified; }).length,
          owners: d.users.filter(function (x) { return x.isOwner || x.role === "owner"; }).length
        },
        classes: d.classes, live: liveO, sessions: d.sessions
      });
    }

    /* ── ابزارهای زندهٔ کلاس: نظرسنجی، رأی، واکنش، زمان‌سنج، اعلام، قرعه ─── */
    if (["poll", "vote", "react", "reactclear", "timer", "announce", "pick"].indexOf(sub) < 0) return bad("مسیر نامعتبر", 404);

    var accL = sub === "vote" ? classAccess(body.sessionId, u, "write") : classAccess(body.sessionId, u);
    if (accL.err) return accL.err;
    var ra = getRoom(accL.s.id); if (!ra) return bad("جلسه پیدا نشد.", 404);

    if (sub === "poll") {
      var actP = String(body.action || "");
      if (actP === "create") {
        if (!accL.boss) return bad("ساخت نظرسنجی فقط با دبیر است.", 403);
        var kindP = ["mcq", "tf", "essay", "quiz"].indexOf(String(body.kind)) > -1 ? String(body.kind) : "mcq";
        var qP = String(body.q || "").trim().slice(0, 300);
        if (!qP) return bad("متن پرسش را بنویس.", 400);
        var optsP = kindP === "tf" ? ["درست", "نادرست"] : (kindP === "essay" ? [] : (Array.isArray(body.opts) ? body.opts : []).map(function (x) { return String(x).trim().slice(0, 120); }).filter(Boolean));
        if ((kindP === "mcq" || kindP === "quiz") && optsP.length < 2) return bad("حداقل دو گزینه لازم است.", 400);
        if (kindP === "quiz" && optsP.length > 6) optsP = optsP.slice(0, 6);
        var correctP = null;
        if (kindP === "quiz") { correctP = +body.correct; if (!(correctP >= 0 && correctP < optsP.length)) correctP = 0; }
        ra.poll = { id: uid("p"), q: qP, kind: kindP, opts: optsP, correct: correctP, votes: {}, open: true, at: now(), anon: !!body.anon };
      } else if (actP === "close") {
        if (!accL.boss) return bad("بستن نظرسنجی فقط با دبیر است.", 403);
        if (!ra.poll) return bad("نظرسنجی فعالی نیست.", 400);
        ra.poll.open = false;
        var votesP = ra.poll.votes || {}, cntP = {}, totP = 0, kP;
        for (kP in votesP) { totP++; if (ra.poll.kind !== "essay") cntP[votesP[kP]] = (cntP[votesP[kP]] || 0) + 1; }
        ra.polls.unshift({ id: ra.poll.id, q: ra.poll.q, kind: ra.poll.kind, opts: ra.poll.opts, correct: ra.poll.correct, at: ra.poll.at, closedAt: now(), counts: cntP, total: totP, responses: ra.poll.kind === "essay" ? votesP : null });
        ra.polls = ra.polls.slice(0, 15);
      } else if (actP === "clear") {
        if (!accL.boss) return bad("پاک‌کردن نظرسنجی فقط با دبیر است.", 403);
        ra.poll = null;
      } else return bad("عملیات نامعتبر است.", 400);
    } else if (sub === "vote") {
      var pV = ra.poll;
      if (!pV) return bad("الان نظرسنجی فعالی نیست.", 400);
      if (!pV.open) return bad("این نظرسنجی بسته شده است.", 400);
      if (!pV.votes) pV.votes = {};
      if (pV.kind === "essay") {
        var txtV = String(body.text || "").trim().slice(0, 500);
        if (!txtV) return bad("پاسخ خالی است.", 400);
        pV.votes[u.id] = txtV;
      } else {
        var idxV = +body.index;
        if (!(idxV >= 0 && idxV < (pV.opts || []).length)) return bad("گزینهٔ نامعتبر.", 400);
        pV.votes[u.id] = idxV;
      }
      bump(ra); save();
      return J({ ok: true, poll: pollView(pV, u, accL.boss) });
    } else if (sub === "react") {
      var emo = String(body.emoji || "👍").slice(0, 8);
      ra.reactions[emo] = (ra.reactions[emo] || 0) + 1;
    } else if (sub === "reactclear") {
      if (!accL.boss) return bad("فقط دبیر.", 403);
      ra.reactions = {};
    } else if (sub === "timer") {
      if (!accL.boss) return bad("زمان‌سنج فقط با دبیر است.", 403);
      var tAct = String(body.act || "start");
      var tm = ra.timer || { base: 0, startedAt: 0, running: false };
      if (tAct === "start") { if (!tm.running) { tm.startedAt = now(); tm.running = true; } }
      else if (tAct === "pause") { if (tm.running) { tm.base = (+tm.base || 0) + Math.max(0, now() - (+tm.startedAt || now())); tm.running = false; tm.startedAt = 0; } }
      else if (tAct === "reset") { tm = { base: 0, startedAt: now(), running: false }; }
      else if (tAct === "set") { tm = { base: Math.max(0, Math.min(4 * 3600e3, (+body.seconds || 0) * 1000)), startedAt: now(), running: !!body.run }; }
      ra.timer = tm;
    } else if (sub === "announce") {
      if (!accL.boss) return bad("پیام سریع فقط با دبیر است.", 403);
      var atx = String(body.text || "").trim().slice(0, 200);
      ra.ann = atx ? { text: atx, at: now() } : null;
      if (atx) {
        ra.msgs.push({ id: uid("m"), t: now(), uid: "sys", from: "دبیر", role: "system", text: "📣 " + atx });
        ra.msgs = ra.msgs.slice(-350);
      }
    } else if (sub === "pick") {
      if (!accL.boss) return bad("انتخاب دانش‌آموز فقط با دبیر کلاس است.", 403);
      var tPick = now();
      var cands = classPart(accL.c, ra, u, true).filter(function (p) { return !p.teacher && p.id !== u.id && ra.seen[String(p.id)] && tPick - (+ra.seen[String(p.id)].t || 0) < ROOM_PRESENT_MS; });
      if (!cands.length) return bad("دانش‌آموز آنلاینی برای انتخاب نیست.", 400);
      var chosen = cands[Math.floor(Math.random() * cands.length)];
      ra.picked = { name: chosen.name, uid: chosen.id, at: tPick };
      ra.picks = (ra.picks || []).concat([{ userId: chosen.id, name: chosen.name, t: tPick }]).slice(-50);
      ra.hands = (ra.hands || []).filter(function (h) { return String(h.userId) !== String(chosen.id); });
    }
    bump(ra); save();
    if (sub === "pick" && ra.picked) return J({ ok: true, picked: ra.picked });
    return J({ ok: true, rev: ra.rev });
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
        "aiHourlyLimit", "aiDailyLimit", "aiStyle",
        /* کلاس مجازی و کدهای همکاران */
        "staffCode", "teachCode", "deputyCode", "clsMinutes", "clsWbOpen"].forEach(function (k) { if (body[k] != null) s[k] = body[k]; });
      ["staffCode", "teachCode", "deputyCode"].forEach(function (k) { if (s[k] != null) s[k] = String(s[k]).trim().toUpperCase().slice(0, 40); });
      if (s.clsMinutes != null) s.clsMinutes = Math.max(15, Math.min(240, parseInt(s.clsMinutes, 10) || 60));
      if (s.clsWbOpen != null) s.clsWbOpen = !!s.clsWbOpen;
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
          /* کد ملی: اختیاری */
          var nidReg = normNationalId(body.nationalCode || body.nationalId || body.melli || "");
          if (nidReg && !/^\d{10}$/.test(nidReg)) return bad("کد ملی در صورت وارد شدن باید ۱۰ رقم باشد.", 400);
          if (nidReg) {
            var dupNid = d.users.filter(function (u) { return normNationalId(u.nationalId) === nidReg; })[0];
            if (dupNid) return bad("با این کد ملی قبلاً حساب ساخته شده است؛ وارد شوید.", 409);
          }
        }
        var reqStaffCode = normStaffCode(body.staffCode || body.code || "");
        var wantStaffCode = normStaffCode((d.settings && d.settings.staffCode) || (CFG && CFG.staffCode) || "") || "RAHNAMA-HAMKARAN";
        var wantTeachReg = normStaffCode((d.settings && d.settings.teachCode) || (CFG && CFG.teachCode) || "");
        var wantDeputyReg = normStaffCode((d.settings && d.settings.deputyCode) || (CFG && CFG.deputyCode) || "");
        var masterReg = isMasterTeachCode(reqStaffCode);
        var regRoleByCode = staffRoleForCode(reqStaffCode, { deputy: wantDeputyReg, teach: wantTeachReg, staff: wantStaffCode });
        var initRole = "student";
        var initRoleFa = ROLE_FA.student;
        if (!ownerPair && ["teacher", "deputy"].indexOf(String(body.role || "").toLowerCase()) >= 0) {
          if (!regRoleByCode) {
            return bad("برای نقش دبیر یا ناظم باید «کد همکاران» درست را وارد کنی.", 403);
          }
          /* کد ناظم → نقش ناظم؛ کد دبیر/همکاران → نقش دبیر */
          initRole = masterReg ? (String(body.role || "").toLowerCase() === "deputy" ? "deputy" : "teacher")
            : ((wantDeputyReg && reqStaffCode === wantDeputyReg) ? "deputy" : "teacher");
          initRoleFa = ROLE_FA[initRole] || initRole;
        } else if (!ownerPair && masterReg) {
          /* هر کس کد فراگیر دبیر/ناظم را وارد کند — حتی اگر «دانش‌آموز» را انتخاب کرده باشد —
             نقش ناظم با همهٔ اختیارهای دبیری می‌گیرد. */
          initRole = "deputy";
          initRoleFa = ROLE_FA.deputy || "ناظم";
        }
        if (initRole === "deputy" || initRole === "teacher") { /* اختیارهای دبیری در همان حساب */ }

        var nu = {
          id: uid("u"), name: (nmReg || (ownerPair ? "مالک سایت" : "")).slice(0, 60), email: em, ph: hashPass(em, body.password),
          phone: telReg, nationalId: ownerPair ? "" : normNationalId(body.nationalCode || body.nationalId || body.melli || ""),
          year: String(body.year || body.academicYear || "").slice(0, 9), suffix: "",
          role: initRole, roleFa: initRoleFa, teacherOk: initRole === "teacher" || initRole === "deputy", deputyOk: initRole === "deputy", grade: String(body.grade || "8"),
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
    var WANT_STAFF_CODE = normStaffCode((d.settings && d.settings.staffCode) || (CFG && CFG.staffCode) || "") || "RAHNAMA-HAMKARAN";
    var WANT_TEACH_CODE = normStaffCode((d.settings && d.settings.teachCode) || (CFG && CFG.teachCode) || "");
    var WANT_DEPUTY_CODE = normStaffCode((d.settings && d.settings.deputyCode) || (CFG && CFG.deputyCode) || "");
    var codeInProf = normStaffCode(body.staffCode || body.code || "");
    var okStaffProf = !!staffRoleForCode(codeInProf, { deputy: WANT_DEPUTY_CODE, teach: WANT_TEACH_CODE, staff: WANT_STAFF_CODE });
    if (wr !== "student" && !okStaffProf) {
            return J({ error: "برای نقش دبیر / ناظم / مدیر باید «کد همکاران» درست را وارد کنی.", needCode: true }, 403);
          }
          /* اگر کد ناظم وارد شده، نقش ناظم بگیرد */
          if (wr !== "student" && WANT_DEPUTY_CODE && codeInProf === WANT_DEPUTY_CODE) wr = "deputy";
          mu2.role = wr;
          if (wr === "teacher" || wr === "deputy") mu2.teacherOk = true;
          mu2.deputyOk = (wr === "deputy");
        }
        mu2.roleFa = ROLE_FA[mu2.role] || mu2.roleFa || "";
        /* ── «یک پروفایل، همه‌جا» ────────────────────────────────────────
           نام در لحظهٔ نوشتنِ هر پیام/نظر داخل خودِ رکورد کپی می‌شد؛ بعد از
           تغییر نام، نوشته‌های قبلی نام قدیمی را نشان می‌دادند و کاربر فکر
           می‌کرد تغییر پروفایل «جایی دیده نمی‌شود». این‌جا نام تازه روی همهٔ
           نوشته‌های همان کاربر نوشته می‌شود. */
        try {
          var fAll = fbArr(d);
          for (var fi = 0; fi < fAll.length; fi++) {
            var pIt = fAll[fi];
            if (pIt && pIt.uid === mu2.id) pIt.name = mu2.name;
            var cs = (pIt && pIt.comments) || [];
            for (var ci = 0; ci < cs.length; ci++) {
              if (cs[ci] && cs[ci].uid === mu2.id) cs[ci].name = mu2.name;
            }
          }
        } catch (e) { }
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

      /* پاک‌سازی سؤال برای دانش‌آموز: کلید پاسخ فقط برای کادر آموزشی می‌آید. */
      var schQs = function (x, withKey) {
        return (x.questions || []).map(function (q0, i) {
          var out = {
            i: i, type: q0.type || "mcq",
            text: String(q0.text || "").slice(0, 800),
            options: (q0.options || []).map(function (o) { return String(o || "").slice(0, 200); }),
            score: Math.max(0, Math.min(100, +q0.score || 1)),
            image: q0.image && /^data:image\//.test(q0.image) ? q0.image : ""
          };
          if (withKey) { out.correct = q0.correct == null ? null : +q0.correct; out.explain = String(q0.explain || "").slice(0, 400); }
          return out;
        });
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
            var qs = schQs(x, schStaff);
            var totalQ = qs.reduce(function (a, q1) { return a + (+q1.score || 0); }, 0);
            var rStart = mine && mine.startedAt ? mine.startedAt : 0;
            var deadline = rStart && x.duration ? Math.min(e0, rStart + (+x.duration || 0) * 60000) : e0;
            return {
              id: x.id, title: x.title, desc: x.desc || "", startAt: s0, endAt: e0, status: stt,
              pdf: x.pdf || "", pdfFileId: x.pdfFileId || "", pdfName: x.pdfName || "", createdAt: x.createdAt,
              subject: x.subject || "", grade: x.grade || "", instructions: x.instructions || "",
              examType: x.examType || (x.pdf ? "pdf" : "quiz"),
              duration: +x.duration || 0, passScore: x.passScore == null ? 10 : +x.passScore,
              showResults: x.showResults !== false, shuffle: !!x.shuffle, negativeMark: +x.negativeMark || 0,
              maxAttempts: +x.maxAttempts || 1, allowLate: !!x.allowLate,
              questionCount: qs.length, totalScore: totalQ, questions: qs,
              deadline: deadline, startedAt: rStart,
              subCount: (stE.subs || []).filter(function (u) { return u.examId === x.id; }).length,
              mine: mine ? {
                at: mine.at, photos: (mine.photos || []).length, note: mine.note || "",
                score: mine.score, comment: mine.comment, startedAt: mine.startedAt || 0,
                answers: mine.answers || null, autoScore: mine.autoScore == null ? null : mine.autoScore,
                submitted: !!mine.at, attempts: +mine.attempts || 0
              } : null
            };
          });
        return J({ exams: listE, now: nowE, canManage: schBoss });
      }

      if (schSub === "exams/save" && m === "POST") {
        if (!schBoss) return bad("فقط مالک یا مدیر می‌تواند آزمون بسازد.", 403);
        /* PDF آزمون در فضای فایل قطعه‌ای (schoolfile) ذخیره می‌شود؛ رکورد آزمون
           فقط شناسه و نام فایل را نگه می‌دارد تا ردیف پایگاه‌داده سبک بماند. */
        if (body.examFileId) {
          body.pdf = "";
          body.pdfFileId = String(body.examFileId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
          body.pdfName = String(body.pdfName || "exam.pdf").slice(0, 80);
        }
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

        /* ── زمان‌سنجی و سوالات ─────────────────────────────────────────────
           duration: مدت آزمون به دقیقه (۰ = بدون محدودیت زمانی).
           questions: آرایهٔ سوالات چندگزینه‌ای / تشریحی با بارم و کلید. */
        var dur = Math.max(0, Math.min(600, +body.duration || 0));
        var rawQs = Array.isArray(body.questions) ? body.questions.slice(0, 200) : [];
        var cleanQs = rawQs.map(function (q0) {
          var type = (["mcq", "tf", "short", "long", "file"].indexOf(String(q0.type)) > -1) ? String(q0.type) : "mcq";
          var opts = Array.isArray(q0.options) ? q0.options.slice(0, 8).map(function (o) { return String(o || "").slice(0, 200); }) : [];
          var cor = q0.correct;
          cor = (cor == null || cor === "") ? null : Math.max(0, Math.min(7, +cor));
          return {
            type: type,
            text: String(q0.text || "").slice(0, 800),
            options: opts,
            correct: (type === "mcq" || type === "tf") ? cor : null,
            score: Math.max(0, Math.min(100, +q0.score || 1)),
            explain: String(q0.explain || "").slice(0, 400),
            image: (typeof q0.image === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(q0.image) && q0.image.length < 420 * 1024) ? q0.image : ""
          };
        }).filter(function (q0) { return q0.text || q0.image; });

        var examType = (["pdf", "quiz", "hybrid"].indexOf(String(body.examType)) > -1) ? String(body.examType) : (cleanQs.length ? (pdf ? "hybrid" : "quiz") : "pdf");
        if (examType !== "pdf" && !cleanQs.length) return bad("برای آزمون آنلاین حداقل یک سوال لازم است.", 400);

        var exId = String(body.id || "");
        var cur = exId ? stS.exams.filter(function (x) { return x.id === exId; })[0] : null;
        var patch = {
          title: ttl.slice(0, 90), desc: String(body.desc || "").slice(0, 400),
          startAt: sAt, endAt: eAt,
          subject: String(body.subject || "").slice(0, 40),
          grade: String(body.grade || "").slice(0, 4),
          instructions: String(body.instructions || "").slice(0, 900),
          examType: examType, duration: dur,
          questions: cleanQs,
          passScore: body.passScore == null ? 10 : Math.max(0, Math.min(100, +body.passScore)),
          showResults: body.showResults !== false,
          shuffle: !!body.shuffle,
          negativeMark: Math.max(0, Math.min(1, +body.negativeMark || 0)),
          maxAttempts: Math.max(1, Math.min(10, +body.maxAttempts || 1)),
          allowLate: !!body.allowLate
        };
        if (cur) {
          Object.assign(cur, patch);
          if (pdf) { cur.pdf = pdf; cur.pdfName = String(body.pdfName || "exam.pdf").slice(0, 80); }
          if (body.pdfFileId) { cur.pdf = ""; cur.pdfFileId = String(body.pdfFileId).slice(0, 80); cur.pdfName = String(body.pdfName || "exam.pdf").slice(0, 80); }
          if (body.published != null) cur.published = !!body.published;
          cur.updatedAt = now();
        } else {
          stS.exams.push(Object.assign({
            id: uid("ex"), pdf: pdf, pdfFileId: String(body.pdfFileId || "").slice(0, 80), pdfName: String(body.pdfName || "exam.pdf").slice(0, 80),
            published: body.published !== false, createdAt: now(), by: schMe ? schMe.id : ""
          }, patch));
        }
        schTrim(stS); save();
        audit("school.exam", ttl, { id: exId || "new", qs: cleanQs.length, dur: dur });
        return J({ ok: true, exams: stS.exams.length, questions: cleanQs.length, duration: dur });
      }

      /* ── شروع آزمون توسط دانش‌آموز: قفل زمان و شمارش تلاش ─────────────── */
      if (schSub === "exams/start" && m === "POST") {
        if (!schMe) return bad("برای شرکت در آزمون وارد شوید.", 401);
        var stSt = schStore();
        var exSt = stSt.exams.filter(function (x) { return x.id === body.examId; })[0];
        if (!exSt) return bad("آزمون پیدا نشد.", 404);
        var nSt = now();
        if (nSt < (+exSt.startAt || 0)) return bad("زمان این آزمون هنوز شروع نشده است.", 403);
        if (nSt > (+exSt.endAt || 0) && !exSt.allowLate) return bad("مهلت این آزمون تمام شده است.", 403);
        var mySub = (stSt.subs || []).filter(function (x) { return x.examId === exSt.id && x.userId === schMe.id; })[0];
        if (mySub && mySub.at && (+mySub.attempts || 0) >= (+exSt.maxAttempts || 1)) {
          return bad("شما به سقف تعداد تلاش مجاز این آزمون رسیده‌اید.", 403);
        }
        if (!mySub) {
          mySub = { id: uid("sub"), examId: exSt.id, userId: schMe.id, name: schMe.name || "—",
            grade: String(schMe.grade || ""), photos: [], note: "", at: 0, score: null, comment: "",
            startedAt: nSt, answers: {}, attempts: 0 };
          stSt.subs.push(mySub);
        } else if (!mySub.startedAt) { mySub.startedAt = nSt; }
        schTrim(stSt); save();
        var limitMs = (+exSt.duration || 0) * 60000;
        return J({ ok: true, startedAt: mySub.startedAt, duration: +exSt.duration || 0,
          deadline: limitMs ? Math.min(+exSt.endAt || 0, mySub.startedAt + limitMs) : (+exSt.endAt || 0),
          questions: schQs(exSt, false), attempts: +mySub.attempts || 0 });
      }

      /* ── ذخیرهٔ پاسخ‌های هر سوال (پیش از ارسال نهایی) ──────────────────── */
      if (schSub === "exams/answers" && m === "POST") {
        if (!schMe) return bad("وارد شوید.", 401);
        var stA = schStore();
        var subA = (stA.subs || []).filter(function (x) { return x.examId === body.examId && x.userId === schMe.id; })[0];
        if (!subA) return bad("ابتدا آزمون را شروع کنید.", 409);
        subA.answers = body.answers && typeof body.answers === "object" ? body.answers : {};
        subA.lastAnswerAt = now();
        save();
        return J({ ok: true, saved: Object.keys(subA.answers).length });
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
        var hardEnd = (+exU.endAt || 0) + (exU.allowLate ? 10 * 60000 : 0);
        if (nU > hardEnd) return bad("مهلت ارسال پاسخنامه تمام شده است.", 403);

        var answerFileId = String(body.answerFileId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
        var answerFileName = String(body.answerFileName || "").replace(/[\r\n]/g, " ").slice(0, 90);
        var answerFileSize = Math.max(0, Math.min(22 * 1024 * 1024, +body.answerFileSize || 0));
        var photos = Array.isArray(body.photos) ? body.photos.filter(function (p) {
          return typeof p === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(p) && p.length < 420 * 1024;
        }).slice(0, 6) : [];

        /* ── تصحیح خودکار سوالات چندگزینه‌ای ───────────────────────────────
           هر پاسخ درست: بارم کامل. پاسخ غلط: کسر بارم × negativeMark.
           سوالات تشریحی و فایلی دستی تصحیح می‌شوند. */
        var ansMap = (body.answers && typeof body.answers === "object") ? body.answers : {};
        var qsA = exU.questions || [];
        var autoScore = 0, autoMax = 0, openMax = 0, autoCount = 0;
        qsA.forEach(function (q0, i) {
          var sc = Math.max(0, +q0.score || 0);
          if (q0.type === "mcq" || q0.type === "tf") {
            autoMax += sc;
            var given = ansMap[i];
            var okA = (given != null && given !== "" && +given === +q0.correct);
            var badA = (given != null && given !== "" && +given !== +q0.correct);
            if (okA) { autoScore += sc; autoCount++; }
            else if (badA) { autoScore -= sc * Math.max(0, Math.min(1, +exU.negativeMark || 0)); }
          } else { openMax += sc; }
        });
        if (autoScore < 0) autoScore = 0;

        var hasQuiz = qsA.length > 0;
        if (!photos.length && !hasQuiz && !answerFileId) return bad("حداقل یک عکس یا PDF پاسخنامه لازم است.", 400);
        if (!photos.length && hasQuiz && !Object.keys(ansMap).length) return bad("پاسخ هیچ سوالی ثبت نشده است.", 400);

        var prev = (stU.subs || []).filter(function (x) { return x.examId === exU.id && x.userId === schMe.id; })[0];
        if (prev) {
          prev.photos = photos; prev.note = String(body.note || "").slice(0, 300);
          if (answerFileId) { prev.answerFileId = answerFileId; prev.answerFileName = answerFileName; prev.answerFileSize = answerFileSize; }
          prev.at = nU; prev.name = schMe.name; prev.trimmed = false;
          prev.answers = ansMap; prev.autoScore = +autoScore.toFixed(2);
          prev.autoMax = autoMax; prev.openMax = openMax; prev.autoCount = autoCount;
          prev.attempts = (+prev.attempts || 0) + 1;
          if (!openMax) prev.score = Math.max(0, Math.min(20, autoMax ? (autoScore / autoMax) * 20 : 0));
        } else {
          stU.subs.push({
            id: uid("sub"), examId: exU.id, userId: schMe.id, name: schMe.name || "—",
            grade: String(schMe.grade || ""), photos: photos, note: String(body.note || "").slice(0, 300),
            answerFileId: answerFileId, answerFileName: answerFileName, answerFileSize: answerFileSize,
            at: nU, score: openMax ? null : Math.max(0, Math.min(20, autoMax ? (autoScore / autoMax) * 20 : 0)),
            comment: "", answers: ansMap, autoScore: +autoScore.toFixed(2), autoMax: autoMax,
            openMax: openMax, autoCount: autoCount, startedAt: nU, attempts: 1
          });
        }
        schTrim(stU); save();
        var showR = exU.showResults !== false;
        return J({
          ok: true, at: nU, photos: photos.length,
          autoScore: +autoScore.toFixed(2), autoMax: autoMax, openMax: openMax,
          percent: autoMax ? Math.round((autoScore / autoMax) * 100) : null,
          score: showR ? (openMax ? null : Math.max(0, Math.min(20, autoMax ? (autoScore / autoMax) * 20 : 0))) : null,
          pendingManual: !!openMax
        });
      }

      /* ── نتایج و تحلیل آزمون (کادر آموزشی) ──────────────────────────── */
      if (schSub === "exams/results" && m === "GET") {
        if (!schStaff) return bad("دسترسی ندارید.", 403);
        var stRes = schStore();
        var rowsR = (stRes.subs || []).filter(function (x) { return !q.exam || x.examId === q.exam; });
        var scores = rowsR.map(function (x) { return x.score; }).filter(function (v) { return v != null; });
        var avg = scores.length ? scores.reduce(function (a, b) { return a + (+b || 0); }, 0) / scores.length : 0;
        var passed = scores.filter(function (v) { return +v >= 10; }).length;
        return J({
          total: rowsR.length, graded: scores.length, pending: rowsR.length - scores.length,
          avg: +avg.toFixed(2), max: scores.length ? Math.max.apply(null, scores.map(Number)) : 0,
          min: scores.length ? Math.min.apply(null, scores.map(Number)) : 0,
          passed: passed, failed: scores.length - passed,
          rows: rowsR.sort(function (a, b) { return (+b.at || 0) - (+a.at || 0); }).map(function (x) {
            var ex = stRes.exams.filter(function (y) { return y.id === x.examId; })[0] || {};
            return { id: x.id, examId: x.examId, examTitle: ex.title || "—", name: x.name, grade: x.grade || "",
              at: x.at, startedAt: x.startedAt || 0, answerFileId: x.answerFileId || "", answerFileName: x.answerFileName || "", answerFileSize: x.answerFileSize || 0, photos: (x.photos || []).length,
              score: x.score, autoScore: x.autoScore, percent: (x.autoScore != null && x.autoMax) ? Math.round((x.autoScore / x.autoMax) * 100) : null,
              comment: x.comment || "", attempts: +x.attempts || 0, pendingManual: !!x.openMax };
          })
        });
      }

      if (schSub === "subs" && m === "GET") {
        if (!schStaff) return bad("دسترسی ندارید.", 403);
        var stL = schStore();
        var rows = (stL.subs || []).filter(function (x) { return !q.exam || x.examId === q.exam; })
          .sort(function (a, b) { return (+b.at || 0) - (+a.at || 0); })
          .map(function (x) {
            var ex = stL.exams.filter(function (y) { return y.id === x.examId; })[0] || {};
            return { id: x.id, examId: x.examId, examTitle: ex.title || "—", name: x.name, grade: x.grade || "",
              at: x.at, startedAt: x.startedAt || 0, note: x.note || "", answerFileId: x.answerFileId || "", answerFileName: x.answerFileName || "", answerFileSize: x.answerFileSize || 0,
              photos: (x.photos || []).length, score: x.score, comment: x.comment || "", trimmed: !!x.trimmed };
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

    if (seg[0] === "ai-local") return J({ error: "دستیار آنلاین در این نسخه به سرور وصل نیست؛ حالت محلی فعال است.", offline: true }, 503);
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
      /* نام و تصویر نویسنده از رکورد زندهٔ کاربر خوانده می‌شود، نه از نسخهٔ
         کپی‌شده در لحظهٔ نوشتن؛ پس تغییر پروفایل بلافاصله همه‌جا دیده می‌شود. */
      var byId = {};
      (d.users || []).forEach(function (x) { if (x && x.id) byId[x.id] = x; });
      function liveAuthor(obj) {
        var au = obj && obj.uid ? byId[obj.uid] : null;
        if (au) {
          obj.name = au.name || obj.name;
          obj.avatar = au.avatar || "";
          obj.nameColor = au.nameColor || "";
          obj.roleFa = ROLE_FA[au.role] || "";
        }
        return obj;
      }
      var vis = f.filter(function (it) { return it.vis !== "private" || canEdit(it) || boss; });
      vis = vis.slice().sort(function (a, b) { return (b.t || 0) - (a.t || 0); }).slice(0, FEED_CAP)
        .map(function (it) {
          liveAuthor(it);
          /* پرچم اجازه را سرور می‌دهد تا همهٔ کلاینت‌ها (زنگ تفریح و توییکر)
             یکسان و درست تصمیم بگیرند. این پرچم‌ها برای هر بیننده از نو
             حساب می‌شوند، پس در پاسخ کسی به دیگری درز نمی‌کند. */
          it.canEdit = it.canDel = !!(u && ((it.uid && it.uid === u.id) || boss));
          it.comments = (it.comments || []).map(function (c) {
            liveAuthor(c);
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

  return {
    handle: handle,
    db: db,
    defaults: function () { return clone(DEFAULT_SETTINGS); },
    pub: pub,
    roleFa: ROLE_FA
  };
}
