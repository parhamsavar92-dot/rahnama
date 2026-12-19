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
  /* پایهٔ حساب کاربر (۷/۸/۹) را برای همهٔ صفحه‌های سایت به خاطر بسپار */
  function keepGrade(u) {
    try {
      var g = String((u && u.grade) || "");
      if (g === "7" || g === "8" || g === "9") {
        localStorage.setItem("hk:grade", g);
        localStorage.setItem("g8:grade", g);
      }
    } catch (e) { }
  }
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
  var L_USERS = "g8:localUsers", L_SESS = "g8:localSession", L_OWNERS = "g8:co_owners";

  function getCoOwners() {
    var raw = LS.get(L_OWNERS, []);
    return Array.isArray(raw) ? raw.map(function (e) { return String(e || "").trim().toLowerCase(); }).filter(Boolean) : [];
  }
  function setCoOwners(list) {
    try { localStorage.setItem(L_OWNERS, JSON.stringify(Array.isArray(list) ? list : [])); } catch (e) {}
  }

  function lUsers() { try { return JSON.parse(localStorage.getItem(L_USERS) || "{}"); } catch (e) { return {}; } }
  function lWrite(o) { try { localStorage.setItem(L_USERS, JSON.stringify(o)); } catch (e) {} }
  /* ایمیل مالک؟  ·  جفت ایمیل+رمز مالک؟ */
  function isOwnerEmail(em) {
    var e = String(em || "").trim().toLowerCase();
    if (!e) return false;
    return e === String(OWNER_EMAIL).toLowerCase() || getCoOwners().indexOf(e) > -1;
  }
  function isOwnerPair(em, pw) {
    var e = String(em || "").trim().toLowerCase();
    if (!e) return false;
    if (e === String(OWNER_EMAIL).toLowerCase()) return !!OWNER_PASSWORD && String(pw == null ? "" : pw) === String(OWNER_PASSWORD);
    return getCoOwners().indexOf(e) > -1;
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
      if (["teacher", "deputy", "admin"].indexOf(wantRole) > -1 &&
        String(body.staffCode || "").trim() !== "rahnama-hamkaran") {
        var eRole = new Error("برای نقش دبیر / ناظم / مدیر باید «کد همکاران» درست را وارد کنی.");
        eRole.data = { needCode: true };
        return Promise.reject(eRole);
      }
      if (["student", "mobser", "teacher", "deputy", "admin", "parent"].indexOf(wantRole) < 0) wantRole = "student";
      var ROLE_FA = { student: "دانش‌آموز", mobser: "مبصر / سرگروه", teacher: "دبیر", deputy: "ناظم", admin: "مدیر", parent: "اولیا", owner: "مالک سایت" };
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
    if (path === "/api/admin/co-owners" || path === "/api/admin/owners") {
      if (method === "GET") {
        var meU = lSession();
        var allCo = getCoOwners();
        var allU = [];
        try {
          var lu = lUsers();
          Object.keys(lu).forEach(function (k) {
            var us = lu[k].user;
            if (us && (us.isOwner || us.role === "owner" || isOwnerEmail(us.email))) allU.push(us);
          });
        } catch (e) {}
        return Promise.resolve({
          rootOwnerEmail: OWNER_EMAIL,
          coOwners: allCo,
          owners: allU,
          canManage: !!(meU && (meU.isOwner || meU.role === "owner"))
        });
      }
      if (method === "POST") {
        var addEm = String(body.email || "").trim().toLowerCase();
        if (addEm) {
          var curCo = getCoOwners();
          if (curCo.indexOf(addEm) < 0 && addEm !== String(OWNER_EMAIL).toLowerCase()) {
            curCo.push(addEm);
            setCoOwners(curCo);
          }
          var lu2 = lUsers();
          if (lu2[addEm] && lu2[addEm].user) {
            lu2[addEm].user.isOwner = true;
            lu2[addEm].user.role = "owner";
            lu2[addEm].user.roleFa = "مالک همکار";
            lu2[addEm].user.verified = true;
            lWrite(lu2);
          }
        }
        return Promise.resolve({ ok: true, coOwners: getCoOwners() });
      }
      if (method === "DELETE") {
        var rmEm = String((body && body.email) || "").trim().toLowerCase();
        if (rmEm && rmEm !== String(OWNER_EMAIL).toLowerCase()) {
          var nCo = getCoOwners().filter(function (x) { return x !== rmEm; });
          setCoOwners(nCo);
        }
        return Promise.resolve({ ok: true, coOwners: getCoOwners() });
      }
    }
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
      /* ── «پروفایل من، همه‌جا» (رفع باگ نسخهٔ ۷) ────────────────────────
         پیش‌تر سربرگ همیشه فقط حرف اول نام را نشان می‌داد؛ اگر کاربر عکس،
         رنگ نام یا فونت انتخاب می‌کرد، هیچ‌جای سایت دیده نمی‌شد و حس می‌کرد
         پروفایل ذخیره نشده است. حالا همان چیزی که در پروفایل دیده می‌شود
         (عکس، رنگ، فونت) در سربرگ همهٔ صفحه‌ها هم نمایش داده می‌شود. */
      var nmCol = /^#[0-9a-fA-F]{6}$/.test(String(ME.nameColor || "")) ? ME.nameColor : "";
      var fontMap = { vazir: "Vazirmatn,system-ui,sans-serif", system: "system-ui,-apple-system,Segoe UI,sans-serif",
        display: "Vazirmatn,system-ui,sans-serif", serif: "Georgia,serif" };
      var nmFont = fontMap[ME.font] || "";
      var avHtml;
      if (ME.avatar && /^(https:\/\/|data:image\/)/.test(String(ME.avatar))) {
        avHtml = '<span class="hk-ava hk-ava-img"><img src="' + String(ME.avatar).replace(/"/g, "&quot;") +
          '" alt="" loading="lazy" referrerpolicy="no-referrer"></span>';
      } else {
        avHtml = '<span class="hk-ava" style="background:linear-gradient(140deg,' + (ME.color || "#6d5efc") +
          ',color-mix(in srgb,' + (ME.color || "#6d5efc") + ' 55%,#000))">' +
          esc((ME.name || "؟").trim().charAt(0)) + "</span>";
      }
      a.innerHTML = avHtml +
        '<span class="hk-uname"' + (nmCol ? ' style="color:' + nmCol + ";" : "") +
        (nmFont ? "font-family:" + nmFont : "") + '">' +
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

    if (ME && (ME.role === "admin" || ME.isOwner || ME.role === "teacher" || ME.role === "deputy" || ME.adminTag)) {
      var adm = D.createElement("a");
      /* چیپ پنل، دیگر شکل و کلاس پروفایل را ندارد تا کنار پروفایل
         فقط یک دکمهٔ کوچک و متمایز باشد، نه یک پروفایل دوم. */
      adm.className = "hk-admin-link hk-panel-link";
      adm.href = U(ME && ME.isOwner ? "admin.html" : "admins.html");
      adm.title = ME && ME.isOwner ? "پنل مالک" : "پنل ادمین";
      adm.innerHTML = '<span class="hk-gear" aria-hidden="true">⚙</span><span>' +
        (ME && ME.isOwner ? "مدیریت" : "پنل ادمین") + "</span>";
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
      keepGrade(ME);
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
      setMe: function (u) {
        ME = u; keepGrade(u); paintAvatar();
        /* اعلان تغییر هویت: هر بخشی که نام/عکس کاربر را نشان می‌دهد
           بدون رفرش تازه می‌شود (رفع باگ «پروفایل همه‌جا دیده نمی‌شود»). */
        W.dispatchEvent(new CustomEvent("hk:auth", { detail: ME }));
      },
      login: function (email, password) {
        return api("POST", "/api/auth/login", { email: email, password: password }).then(function (r) {
          ME = r.user; keepGrade(r.user); paintAvatar(); sync(true); return r.user;
        });
      },
      register: function (payload) {
        return api("POST", "/api/auth/register", payload).then(function (r) {
          ME = r.user; keepGrade(r.user); paintAvatar(); sync(true); return r.user;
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
