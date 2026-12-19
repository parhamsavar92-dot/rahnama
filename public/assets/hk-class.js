/* ==========================================================================
   رهنما — کلاس مجازی  |  assets/hk-class.js  (نسخهٔ ۹ — Classroom Ultra (یک‌صفحه‌ای، زنده، صوتی))
   --------------------------------------------------------------------------
   الهام‌گرفته از بهترین بسترهای کلاس آنلاین (Croom):
   • لابی: ساخت کلاس، کد ورود، کد معلمی، درخواست کد، کلاس‌های من/تدریس
   • اتاق: تختهٔ متنی، وایت‌برد ترسیمی هم‌زمان، اسلاید/فایل، نظرسنجی و
     آزمون در لحظه (چندگزینه‌ای/درست‌وغلط/تشریحی/کوییز)، دسته‌های گفت‌وگو
     (Breakout)، گفت‌وگوی عمومی/خصوصی/گروهی، پیام صوتی و اتاق صدای زنده،
     دست بلند، واکنش، زمان‌سنج، اعلامیه، قرعه‌کشی، حضور و غیاب واقعی + CSV،
     دستیار هوش مصنوعی کلاس (خلاصه، ساخت سؤال، طرح درس)
   • رندر جزئی (DOM پایدار) تا وایت‌برد، فوکوس و اسکرول هنگام به‌روزرسانی
     پاک نشوند؛ وایت‌برد فقط وقتی تغییر کرده بازترسیم می‌شود.
   API عمومی برای r11-voice.js:  HK.Class = { api, state, load, join, start }
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  var U = function (p) { return (W.G8 && W.G8.url) ? W.G8.url(p) : String(p == null ? "" : p); };
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  var toast = function (m, ms) { if (W.HK && W.HK.toast) W.HK.toast(m, ms); else if (m) try { console.log(m); } catch (e) { } };
  var fa = function (n) { return String(n == null ? 0 : n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); };
  var pad2 = function (n) { return (n < 10 ? "0" : "") + n; };
  var ROLE_FA = { owner: "مالک سایت", admin: "مدیر", deputy: "ناظم", teacher: "دبیر", mobasser: "مبصر", student: "دانش‌آموز", system: "سیستم" };

  /* پیام‌هایی که فایل دارند با نشانهٔ [[f:ID:نام]] می‌آیند؛ این‌جا به
     پیش‌نمایش تصویر یا دکمهٔ دانلود تبدیل می‌شوند. */
  function fileHtml(t) {
    var s = esc(t || "");
    return s.replace(/\[\[f:([A-Za-z0-9_-]{4,40}):([^\]]{1,90})\]\]/g, function (_, id, name) {
      var src = "/api/files/get?id=" + encodeURIComponent(id);
      if (/\.(png|jpe?g|webp|gif|avif)$/i.test(name)) {
        return '<a href="' + src + '" target="_blank" rel="noopener"><img src="' + src +
          '" alt="' + name + '" loading="lazy" style="max-width:100%;border-radius:12px;margin-top:6px;display:block"></a>';
      }
      return '<a href="' + src + '" target="_blank" rel="noopener" style="display:inline-flex;gap:7px;align-items:center;' +
        'margin-top:6px;padding:8px 11px;border:1px solid var(--border);border-radius:10px;text-decoration:none;color:inherit">📎 ' +
        name + '</a>';
    });
  }

  function api(method, path, body) {
    var opt = { method: method, credentials: "same-origin", headers: {} };
    if (method !== "GET") {
      opt.headers["Content-Type"] = "application/json";
      opt.headers["X-HK"] = "1";
      opt.body = JSON.stringify(body === undefined ? {} : body);
    }
    return fetch(path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error((j && j.error) || ("خطا (" + r.status + ")")); e.status = r.status; throw e; }
        return j;
      });
    });
  }

  var C = {
    me: null, mine: [], taught: [], sessions: [], isStaff: false, teacherOk: false,
    cls: null, session: null, room: null, rev: 0, can: {},
    tab: "wb", side: "chat", pdfZoom: "page-fit",
    alive: false, loopTimer: 0, hbTimer: 0, tick: 0,
    sending: false, dmTo: "", aiBusy: false, aiLast: "",
    sig: {},
    wb: { tool: "p", color: "#6d5efc", size: 4, cur: null, down: false, sig: "", pendingTxt: null },
    boardTimer: 0, boardDirty: false
  };

  /* ═══════════════════════════ لابی ═══════════════════════════ */
  function classCard(c, forTeacher) {
    var live = c.live;
    var mc = c.memberCount != null ? c.memberCount : (c.members || []).length;
    return '<article class="cls-card' + (live ? " is-live" : "") + '">' +
      '<div class="cls-card-top"><h4>' + esc(c.name) + "</h4>" +
      (live ? '<span class="cls-chip is-live">● زنده</span>' : "") + "</div>" +
      '<div class="cls-meta">' +
      (c.subject ? '<span class="cls-chip">' + esc(c.subject) + "</span>" : "") +
      (c.grade ? '<span class="cls-chip">پایهٔ ' + esc(c.grade) + "</span>" : "") +
      '<span class="cls-chip">' + fa(mc) + " عضو</span>" +
      (forTeacher || c.isTeacher ? '<span class="cls-chip is-code" title="کد ورود کلاس">' + esc(c.code) + "</span>" : "") +
      "</div>" +
      '<div class="cls-actions">' +
      (c.isTeacher || forTeacher
        ? (live ? '<button class="btn btn-primary" data-act="enter" data-id="' + esc(live.id) + '">ادامهٔ کلاس</button>'
          : '<button class="btn btn-primary" data-act="start" data-id="' + esc(c.id) + '">شروع کلاس مجازی</button>') +
        '<button class="btn btn-ghost" data-act="attendance" data-id="' + esc(c.id) + '">حضور و غیاب</button>'
        : (live ? '<button class="btn btn-primary" data-act="enter" data-id="' + esc(live.id) + '">ورود به کلاس</button>'
          : '<span class="cls-wait">منتظر شروع کلاس باش</span>')) +
      "</div></article>";
  }

  /* ═══════════ گیت نقش: اول بپرس «معلمی یا دانش‌آموز؟» ═══════════ */
  function rolePick() {
    try { return localStorage.getItem("cls:role") || ""; } catch (e) { return ""; }
  }
  function setRole(r) {
    try { localStorage.setItem("cls:role", r); } catch (e) { }
  }

  function gateHTML() {
    return '<section class="wrap" style="padding-top:24px;padding-bottom:34px">' +
      '<div class="card cls-gate">' +
      '<h4><span class="card-icon">◆</span> کلاس مجازی رهنما</h4>' +
      '<p style="margin:0 0 14px">اول بگو با چه نقشی وارد می‌شوی — بعد گزینه‌های مخصوص خودت را می‌بینی.</p>' +
      '<div class="cls-gate-grid">' +
      '<button type="button" class="cls-gate-btn" data-act="pickRole" data-role="student">' +
      '<span class="ic">🎓</span><b>دانش‌آموز</b><small>با کد کلاس وارد شو و در درس شرکت کن</small></button>' +
      '<button type="button" class="cls-gate-btn" data-act="pickRole" data-role="teacher">' +
      '<span class="ic">👨‍🏫</span><b>دبیر</b><small>ساخت کلاس، تدریس و ثبت نمره — با کد همکاران</small></button>' +
      '<button type="button" class="cls-gate-btn" data-act="pickRole" data-role="deputy">' +
      '<span class="ic">🗂️</span><b>ناظم</b><small>مدیریت کلاس‌ها و حضورغیاب — با کد همکاران</small></button>' +
      "</div></div></section>";
  }

  function codeHTML() {
    return '<section class="wrap" style="padding-top:24px;padding-bottom:34px">' +
      '<div class="card">' +
      '<h4><span class="card-icon">🔑</span> کد همکاران</h4>' +
      '<p style="margin:0 0 12px">کد همکاران را وارد کن. با کد <b dir="ltr">rahnama-dabir</b> نقشی را که انتخاب کرده‌ای می‌گیری: «دبیر» یا «ناظم». ' +
      "تا تأیید نشود، امکان ساخت کلاس و صدور کد ورود وجود ندارد.</p>" +
      '<div class="hk-field"><input id="clsTeachCode" type="text" autocomplete="off" ' +
      'placeholder="کد معلمی" style="letter-spacing:3px;text-align:center;direction:ltr"></div>' +
      '<div class="flex" style="gap:8px;margin-top:10px;flex-wrap:wrap">' +
      '<button class="btn btn-primary" data-act="teachcode">تأیید کد و ورود</button>' +
      '<button class="btn" data-act="reqcode">کد ندارم — درخواست می‌دهم</button>' +
      '<button class="btn" data-act="pickRole" data-role="student">من دانش‌آموزم</button>' +
      "</div>" +
      '<div id="clsReqBox" style="margin-top:12px"></div>' +
      "</div></section>";
  }

  function renderLobby() {
    var host = $("#clsLobby");
    if (!host) return;
    var hasTeach = !!(C.isStaff || C.teacherOk);
    var pick = rolePick();
    if (!hasTeach && pick !== "student") {
      host.innerHTML = (pick === "teacher" || pick === "deputy") ? codeHTML() : gateHTML();
      return;
    }
    var liveSessions = C.sessions.filter(function (s) { return s.status === "live"; });
    host.innerHTML =
      '<section class="wrap" style="padding-top:22px">' +
      '<div class="clsx-hero">' +
      '<div class="clsx-hero-txt"><h2>کلاس مجازی رهنما</h2>' +
      "<p>کلاس زنده با وایت‌برد، نظرسنجی و آزمون در لحظه، اسلاید، گروه‌بندی، گفت‌وگوی خصوصی، اتاق صدا، حضور و غیاب و دستیار هوش مصنوعی.</p></div>" +
      '<button type="button" class="cls-rolechg" data-act="pickRole" data-role="student">تغییر نقش (من دانش‌آموزم)</button>' +
      "</div>" +
      '<div class="clsx-lobby-grid">' +
      '<div class="card" style="margin:0"><h4>ورود با کد کلاس</h4>' +
      '<div class="hk-field"><input id="clsCode" type="text" inputmode="latin" autocomplete="off" placeholder="مثلاً A7K2QP" style="letter-spacing:4px;text-align:center;font-family:var(--font-mono);direction:ltr;font-size:1.05rem"></div>' +
      '<button class="btn btn-primary" data-act="join" style="margin-top:10px;width:100%">ورود به کلاس</button>' +
      "</div>" +
      (C.isStaff
        ? '<div class="card" style="margin:0"><h4>ساخت کلاس تازه</h4>' +
        '<div class="hk-field"><input id="newName" placeholder="نام کلاس (مثلاً ریاضی هشتم — الف)"></div>' +
        '<div class="flex mt-2" style="gap:8px">' +
        '<div class="hk-field" style="flex:1"><select id="newGrade"><option value="">پایه…</option><option value="7">هفتم</option><option value="8">هشتم</option><option value="9">نهم</option></select></div>' +
        '<div class="hk-field" style="flex:1"><input id="newSubject" placeholder="درس"></div>' +
        "</div>" +
        '<label style="display:flex;gap:8px;align-items:center;margin:8px 0;font-size:.82rem"><input id="newAuto" type="checkbox" checked> همهٔ دانش‌آموزان همان پایه خودکار عضو شوند</label>' +
        '<button class="btn btn-primary" data-act="create" style="width:100%">ساخت کلاس و گرفتن کد</button>' +
        "</div>"
        : "") +
      "</div></section>" +

      (liveSessions.length
        ? '<section class="wrap" style="padding-top:18px"><div class="section-head" style="text-align:start"><h2 style="margin:0">جلسه‌های زندهٔ امروز</h2></div><div class="cls-grid">' +
        liveSessions.map(function (s) {
          return '<article class="cls-card is-live"><div class="cls-card-top"><h4>' + esc(s.title || s.className || "کلاس زنده") + "</h4>" +
            '<span class="cls-chip is-live">● در حال برگزاری</span></div>' +
            '<div class="cls-meta"><span class="cls-chip">' + fa(s.participantCount || 0) + " نفر حاضر</span>" +
            '<span class="cls-chip is-code">' + esc(s.code) + "</span></div>" +
            '<div class="cls-actions"><button class="btn btn-primary" data-act="enter" data-id="' + esc(s.id) + '">ورود به کلاس</button></div></article>';
        }).join("") + "</div></section>"
        : "") +

      "<section class=\"wrap\" style=\"padding-top:18px;padding-bottom:34px\">" +
      (C.taught.length ? '<div class="section-head" style="text-align:start"><h2 style="margin:0">کلاس‌هایی که تدریس می‌کنم</h2></div><div class="cls-grid">' +
        C.taught.map(function (c) { return classCard(c, true); }).join("") + "</div>" : "") +
      (C.mine.length ? '<div class="section-head" style="text-align:start;margin-top:18px"><h2 style="margin:0">کلاس‌های من</h2></div><div class="cls-grid">' +
        C.mine.map(function (c) { return classCard(c, false); }).join("") + "</div>"
        : (C.taught.length ? "" : '<div class="hk-empty"><b>هنوز عضو هیچ کلاسی نیستی</b>کد کلاس را از دبیرت بگیر و از کادر بالا وارد شو.</div>')) +
      "</section>";
  }

  function paintAuthWall() {
    var lobby = $("#clsLobby");
    if (!lobby) return;
    lobby.hidden = false;
    lobby.innerHTML = '<section class="wrap" style="padding-top:26px"><div class="cls-lobby">' +
      "<h2>کلاس مجازی رهنما</h2>" +
      "<p>برای ورود به کلاس مجازی، اول وارد حساب کاربری‌ات شو. اگر کد کلاس داری، بعد از ورود همان کد را وارد کن.</p>" +
      '<div class="flex mt-2" style="justify-content:center"><a class="btn btn-primary" href="' + U("profile.html") + '">ورود / ثبت‌نام</a>' +
      "</div></div></section>";
  }

  /* ═══════════════════════════ داده‌های لابی ═══════════════════════════ */
  function loadList() {
    return api("GET", "/api/class/list").then(function (r) {
      C.taught = r.taught || [];
      /* اگر کاربری با کد همکاران نقش دبیر/ناظم گرفته، کلاسش هم در «تدریس می‌کنم»
         و هم در «کلاس‌های من» می‌آمد و دو بار نشان داده می‌شد؛ این‌جا یک‌بار
         نگه داشته می‌شود تا «پروفایل/کارت» کسی که نقش گرفته چندتایی نشود. */
      var taughtIds = {};
      C.taught.forEach(function (c) { if (c && c.id) taughtIds[String(c.id)] = 1; });
      var seenMine = {};
      C.mine = (r.mine || []).filter(function (c) {
        if (!c || !c.id) return false;
        var k = String(c.id);
        if (taughtIds[k] || seenMine[k]) return false;
        seenMine[k] = 1; return true;
      });
      var seenTaught = {};
      C.taught = C.taught.filter(function (c) { if (!c || !c.id) return false; var k = String(c.id); if (seenTaught[k]) return false; seenTaught[k] = 1; return true; });
      C.sessions = r.sessions || [];
      C.isStaff = !!r.isStaff;
      C.teacherOk = !!r.teacherOk || !!(r.me && r.me.teacherOk) || C.isStaff;
      if (!C.session) paint();
      return r;
    });
  }

  function paint() {
    var lobby = $("#clsLobby"), room = $("#clsRoom");
    try { D.body.classList.toggle("cls-inroom", !!(C.session && C.room)); } catch (e) { }
    if (C.session && C.room) {
      if (lobby) lobby.hidden = true;
      if (room) room.hidden = false;
    } else {
      if (lobby) { lobby.hidden = false; renderLobby(); }
      if (room) room.hidden = true;
    }
  }

  function startClass(classId) {
    try { if (W.HKFocus) W.HKFocus.enter(); } catch (e) { }
    api("POST", "/api/class/session", { classId: classId }).then(function (r) {
      return enterRoom(r.session.id);
    }).catch(function (e) { try { if (W.HKFocus) W.HKFocus.exit(); } catch (e2) { } toast(e.message); });
  }

  function joinByCode(code) {
    if (!code || code.trim().length < 4) { toast("کد کلاس را کامل وارد کن."); return; }
    try { if (W.HKFocus) W.HKFocus.enter(); } catch (e) { }
    api("POST", "/api/class/join", { code: code.trim().toUpperCase() }).then(function (r) {
      if (r.session && r.session.status === "live") {
        enterRoom(r.session.id);
      } else {
        try { if (W.HKFocus) W.HKFocus.exit(); } catch (e2) { }
        toast("به کلاس «" + r.class.name + "» پیوستی. الان جلسهٔ زنده‌ای نیست.");
        loadList().catch(function () { });
        paint();
      }
    }).catch(function (e) { try { if (W.HKFocus) W.HKFocus.exit(); } catch (e2) { } toast(e.message); });
  }

  function createClass() {
    var name = ($("#newName") || {}).value || "";
    var grade = ($("#newGrade") || {}).value || "";
    var subject = ($("#newSubject") || {}).value || "";
    var auto = $("#newAuto") ? $("#newAuto").checked : true;
    if (name.trim().length < 2) { toast("نام کلاس را بنویس."); return; }
    api("POST", "/api/class/create", { name: name, grade: grade, subject: subject, autoMembers: auto })
      .then(function (r) {
        toast("کلاس ساخته شد · کد ورود: " + r.class.code);
        loadList().catch(function () { });
      }).catch(function (e) { toast(e.message); });
  }

  function showAttendance(classId) {
    var sid = C.session && C.session.status === "live" ? C.session.id : "";
    var url = sid ? "/api/class/attendance?session=" + encodeURIComponent(sid)
      : "/api/class/attendance?class=" + encodeURIComponent(classId || "");
    if (!sid && !classId) { toast("برای این کلاس هنوز جلسه‌ای برگزار نشده است."); return; }
    api("GET", url).then(function (r) {
      var all = r.rows || [];
      /* مثل زبانهٔ داخل اتاق: اول حاضرینِ همین جلسه؛ غایب‌های عضو کلاس
         جمع‌شده زیر «غایب‌های این جلسه» می‌آیند تا شلوغ نکنند. */
      var presentRows = all.filter(function (x) { return x.present; });
      var absentRows = all.filter(function (x) { return !x.present; });
      function rowHtml(x) {
        return "<tr><td>" + esc(x.name + (x.suffix ? " " + x.suffix : "")) + "</td><td>" + esc(x.grade || "—") + "</td><td>" +
          (x.present ? '<span class="clsx-yes">✓</span>' : '<span class="clsx-no">—</span>') + "</td><td>" + (x.online ? '<span class="clsx-on"></span>' : "—") + "</td><td>" + fa(x.minutes) + "</td><td>" +
          (x.avg == null ? "—" : fa(x.avg) + "٪") + "</td></tr>";
      }
      var head = '<thead><tr><th>نام</th><th>پایه</th><th>حاضر</th><th>آنلاین</th><th>دقیقه</th><th>میانگین</th></tr></thead>';
      var html = '<div class="clsx-att-sum">' +
        "<b>" + esc(r.className) + "</b>" +
        '<span class="clsx-pill ok">' + fa(presentRows.length) + " حاضر</span>" +
        '<span class="clsx-pill info">' + fa(r.online) + " آنلاین</span>" +
        '<span class="clsx-pill">' + fa(all.length) + " عضو کلاس</span></div>" +
        '<div style="max-height:52vh;overflow:auto"><table class="cls-att">' + head + "<tbody>" +
        (presentRows.length ? presentRows.map(rowHtml).join("")
          : '<tr><td colspan="6" class="clsx-empty">هنوز کسی در این جلسه حاضر نشده.</td></tr>') +
        "</tbody></table></div>" +
        (absentRows.length ? '<details class="clsx-att-more"><summary>غایب‌های این جلسه (' + fa(absentRows.length) + ")</summary>" +
          '<div style="max-height:30vh;overflow:auto"><table class="cls-att">' + head + "<tbody>" +
          absentRows.map(rowHtml).join("") + "</tbody></table></div></details>" : "") +
        '<div class="flex mt-2" style="gap:8px;flex-wrap:wrap"><a class="btn btn-primary" href="' + url + '&format=csv" target="_blank" rel="noopener">دانلود CSV</a>' +
        '<button class="btn btn-ghost" data-act="closeModal">بستن</button></div>';
      modal("حضور و غیاب — حاضرین این جلسه", html);
    }).catch(function (e) { toast(e.message); });
  }

  function modal(title, html, opts) {
    var m = $("#clsModal");
    if (!m) {
      m = D.createElement("div");
      m.id = "clsModal";
      m.className = "clsx-modal";
      D.body.appendChild(m);
    }
    m.innerHTML = '<div class="card clsx-modal-card' + ((opts && opts.wide) ? " is-wide" : "") + '">' +
      '<div class="clsx-modal-head"><h4>' + esc(title) + '</h4><button type="button" class="clsx-x" data-act="closeModal" aria-label="بستن">✕</button></div>' +
      '<div class="clsx-modal-body">' + html + "</div></div>";
    m.hidden = false;
    m.onclick = function (e) { if (e.target === m || (e.target.closest && e.target.closest('[data-act="closeModal"]'))) m.hidden = true; };
  }
  function closeModal() { var m = $("#clsModal"); if (m) m.hidden = true; }

  /* ═══════════════════════════ اتاق کلاس ═══════════════════════════ */
  var TABS = [
    { id: "wb", ic: "🎨", short: "تخته", label: "وایت‌برد ترسیمی" },
    { id: "slides", ic: "📄", short: "PDF", label: "PDF و اسلاید درس" },
    { id: "board", ic: "📝", short: "متنی", label: "تختهٔ متنی" },
    { id: "poll", ic: "📊", short: "نظرسنجی", label: "نظرسنجی و آزمون" },
    { id: "groups", ic: "👥", short: "گروه‌ها", label: "گروه‌ها" },
    { id: "att", ic: "✅", short: "حضور", label: "حضور و غیاب" },
    { id: "ai", ic: "✨", short: "هوشمند", label: "دستیار هوشمند" }
  ];
  var AVATAR_COLORS = ["#6d5efc", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#ef4444", "#14b8a6"];
  function colorOf(name) {
    var h = 0, s = String(name || "?");
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
  }
  function initialOf(name) { return String(name || "؟").trim().charAt(0) || "؟"; }
  function clockOf(t) {
    try { return new Date(t).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }); }
    catch (e) { var dt = new Date(t); return pad2(dt.getHours()) + ":" + pad2(dt.getMinutes()); }
  }
  function sig(key, val) {
    if (C.sig[key] === val) return false;
    C.sig[key] = val; return true;
  }

  function enterRoom(sessionId) {
    /* حالت تمرکز خودکار: هم‌گام و پیش از هر درخواست شبکه، تا در همان لحظهٔ کلیک/ورود روشن شود */
    try { if (W.HKFocus) W.HKFocus.enter(); } catch (e) { }
    api("GET", "/api/class/room?session=" + encodeURIComponent(sessionId)).then(function (r) {
      C.cls = r.class || {};
      C.session = r.session || { id: sessionId };
      C.can = r.can || {};
      C.rev = (r.room && r.room.rev) || 0;
      C.alive = true;
      C.tab = "wb";
      C.sending = false;
      C.aiLast = "";
      C.sig = {};
      C.att = null;
      C.attAll = false;
      C.chatMode = "all";
      C.dmTo = "";
      C.boardDirty = false;
      C.wb.down = false; C.wb.cur = null;
      buildShell();
      paint();
      applyView(r.room || {}, { rev: C.rev, can: C.can, session: C.session });
      loop();
      hb();
      liveConnect();
    }).catch(function (e) {
      try { if (W.HKFocus) W.HKFocus.exit(); } catch (e2) { }
      toast(e.message || "ورود به کلاس ممکن نشد.");
      loadList().catch(function () { });
      paint();
    });
  }

  function leaveRoom(silent) {
    /* خروج از کلاس = خاموشی فوری حالت تمرکز */
    try { if (W.HKFocus) W.HKFocus.exit(); } catch (e) { }
    C.alive = false;
    liveClose();
    try { rtcCleanup(); } catch (e) { }
    if (C.loopTimer) { clearTimeout(C.loopTimer); C.loopTimer = 0; }
    if (C.hbTimer) { clearInterval(C.hbTimer); C.hbTimer = 0; }
    C.session = null; C.room = null; C.rev = 0; C.cls = null; C.can = {};
    var room = $("#clsRoom"); if (room) { room.hidden = true; room.innerHTML = ""; }
    if (!silent) toast("از کلاس خارج شدی.");
    loadList().catch(function () { });
    paint();
  }

  function loop() {
    if (!C.alive) return;
    if (C.loopTimer) clearTimeout(C.loopTimer);
    var wait = D.hidden ? 30000 : 12000;
    C.loopTimer = setTimeout(function () {
      if (!C.alive || !C.session) return;
      streamPull().then(function () { loop(); }, function () { loop(); });
    }, wait);
  }
  function hb() {
    if (C.hbTimer) clearInterval(C.hbTimer);
    C.hbTimer = setInterval(function () {
      if (!C.alive || !C.session || D.hidden) return;
      api("POST", "/api/class/ping", { sessionId: C.session.id }).catch(function () { });
    }, 45000);
  }
  function streamPull(force) {
    if (!C.session) return Promise.resolve();
    var q = "/api/class/stream?session=" + encodeURIComponent(C.session.id) + (force ? "" : "&rev=" + encodeURIComponent(C.rev));
    return api("GET", q).then(function (r) {
      if (!C.alive) return;
      setNet(true);
      var st = r.session || {};
      if (st.status === "ended") { onEnded(); return; }
      if (r.changed === false) return;
      applyView(r.room || {}, { rev: r.rev, can: r.can, session: st });
    }).catch(function (e) {
      setNet(false);
      if (e && (e.status === 403 || e.status === 404)) {
        toast(e.message || "دسترسی به این کلاس نداری.");
        leaveRoom(true);
      }
    });
  }
  var liveES = null, liveT = 0;
  /* کانال زندهٔ کلاس: هر تغییری در اتاق (پیام، رسم، اسلاید، دست…) همان لحظه خبر می‌دهد */
  function liveConnect() {
    if (!W.EventSource || liveES) return;
    try { liveES = new W.EventSource("/api/live?topics=class", { withCredentials: true }); } catch (e) { liveES = null; return; }
    liveES.onmessage = function (ev) {
      if (!C.alive) return;
      try { var j = JSON.parse(ev.data); if (j && j.type === "change" && j.topic && j.topic !== "class" && j.topic !== "*") return; } catch (e) { }
      if (liveT) clearTimeout(liveT);
      liveT = setTimeout(function () { if (C.alive) streamPull(false); }, 110);
    };
    liveES.onerror = function () { };
  }
  function liveClose() {
    try { if (liveES) liveES.close(); } catch (e) { }
    liveES = null;
    if (liveT) { clearTimeout(liveT); liveT = 0; }
  }
  function setNet(ok) {
    var el = $("#clsxNet"); if (!el) return;
    el.classList.toggle("is-off", !ok);
    el.textContent = ok ? "● متصل" : "● قطع — تلاش دوباره";
  }

  function onEnded() {
    if (!C.alive) return;
    C.alive = false;
    try { if (W.HKFocus) W.HKFocus.exit(); } catch (e) { }
    if (C.loopTimer) { clearTimeout(C.loopTimer); C.loopTimer = 0; }
    if (C.hbTimer) { clearInterval(C.hbTimer); C.hbTimer = 0; }
    var sid = C.session ? C.session.id : "";
    modal("پایان کلاس", '<div class="clsx-endbox"><div class="clsx-endic">🎓</div>' +
      "<h3>جلسهٔ کلاس پایان یافت</h3><p>خسته نباشی! می‌توانی حضور و غیاب و نتیجهٔ نظرسنجی‌ها را ببینی یا به لابی برگردی.</p>" +
      '<div class="flex" style="gap:8px;justify-content:center;flex-wrap:wrap">' +
      '<a class="btn btn-primary" href="/api/class/attendance?session=' + encodeURIComponent(sid) + '&format=csv" target="_blank" rel="noopener">دانلود حضور و غیاب (CSV)</a>' +
      '<button class="btn" data-act="leaveRoom">بازگشت به لابی</button></div></div>');
  }

  /* ── ساخت پوستهٔ اتاق (یک‌بار) ─────────────────────────────────────── */
  function buildShell() {
    var host = $("#clsRoom");
    if (!host) return;
    host.hidden = false;
    host.innerHTML =
      '<div class="clsx-app">' +
      /* نوار بالا */
      '<div class="clsx-top">' +
      '<div class="clsx-top-r">' +
      '<button type="button" class="clsx-ic" data-act="leaveRoom" title="خروج از کلاس" aria-label="خروج">✕</button>' +
      '<div class="clsx-titles"><h3 id="clsxTitle">کلاس مجازی</h3><div class="clsx-chips" id="clsxChips"></div></div>' +
      "</div>" +
      '<div class="clsx-top-m" id="clsxTopMid"></div>' +
      '<div class="clsx-top-l">' +
      '<button type="button" class="clsx-vbtn" id="clsxVoiceJoin" data-act="voiceJoin" title="اتاق صدای زندهٔ کلاس">🎙 صدای کلاس</button>' +
      '<button type="button" class="clsx-vbtn is-on" id="clsxVoiceLeave" data-act="voiceLeave" hidden>✕ خروج از صدا</button>' +
      '<button type="button" class="clsx-vbtn" id="clsxScreenBtn" data-act="screenShare" hidden>🖥 اشتراک صفحه</button>' +
      '<button type="button" class="clsx-vbtn clsx-only-narrow" data-act="toggleDock">💬 گفت‌وگو</button>' +
      '<span class="clsx-net" id="clsxNet">● متصل</span>' +
      '<button type="button" class="clsx-end" id="clsxEndBtn" data-act="endClass" hidden>پایان کلاس</button>' +
      "</div>" +
      "</div>" +
      '<div class="clsx-ann" id="clsxAnn" hidden></div>' +
      '<div class="clsx-grid">' +
      /* ریل ابزار */
      '<nav class="clsx-tabs clsx-rail" id="clsxTabs" role="tablist" aria-label="ابزارهای کلاس"></nav>' +
      /* صحنه */
      '<section class="clsx-stage">' +
      '<div class="clsx-panes">' +
      /* وایت‌برد (پیش‌فرض) */
      '<div class="clsx-pane" data-pane="wb">' +
      '<div class="clsx-wb-bar" id="clsxWbBar">' +
      '<div class="clsx-wbtools" role="group" aria-label="ابزارها">' +
      '<button type="button" class="clsx-tool" data-act="wbTool" data-tool="p" title="قلم">✏️</button>' +
      '<button type="button" class="clsx-tool" data-act="wbTool" data-tool="l" title="خط">╱</button>' +
      '<button type="button" class="clsx-tool" data-act="wbTool" data-tool="a" title="پیکان">↗</button>' +
      '<button type="button" class="clsx-tool" data-act="wbTool" data-tool="r" title="مستطیل">▭</button>' +
      '<button type="button" class="clsx-tool" data-act="wbTool" data-tool="e" title="دایره">◯</button>' +
      '<button type="button" class="clsx-tool is-magic" data-act="wbTool" data-tool="tx" title="✨ متن جادویی — روی تخته کلیک کن و تایپ کن">✨</button>' +
      '<button type="button" class="clsx-tool" data-act="wbTool" data-tool="erase" title="پاک‌کن">🧽</button>' +
      "</div>" +
      '<div class="clsx-wbcolors" id="clsxWbColors"></div>' +
      '<div class="clsx-wbsizes" role="group" aria-label="ضخامت">' +
      '<button type="button" class="clsx-size" data-act="wbSize" data-size="2"><i style="width:4px;height:4px"></i></button>' +
      '<button type="button" class="clsx-size" data-act="wbSize" data-size="4"><i style="width:7px;height:7px"></i></button>' +
      '<button type="button" class="clsx-size" data-act="wbSize" data-size="8"><i style="width:11px;height:11px"></i></button>' +
      '<button type="button" class="clsx-size" data-act="wbSize" data-size="14"><i style="width:16px;height:16px"></i></button>' +
      "</div>" +
      '<span class="clsx-sp"></span>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="wbUndo" title="واگرد">↩ واگرد</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="wbClear" id="clsxWbClear">پاک‌کردن</button>' +
      '<label class="clsx-switch" id="clsxWbOpenWrap" title="اجازهٔ رسم به دانش‌آموزان"><input type="checkbox" id="clsxWbOpen"> <span>دانش‌آموزان هم بکشند</span></label>' +
      "</div>" +
      '<div class="clsx-wb-note" id="clsxWbNote"></div>' +
      '<div class="clsx-wbwrap"><canvas id="clsxWbCanvas" class="clsx-canvas"></canvas><div class="clsx-wb-empty" id="clsxWbEmpty">وایت‌برد خالی است — از نوار بالا ابزار انتخاب کن و بکش؛ با ✨ روی تخته متن بنویس.</div></div>' +
      "</div>" +
      /* تختهٔ متنی */
      '<div class="clsx-pane" data-pane="board" hidden>' +
      '<div class="clsx-pane-h"><h4>تختهٔ متنی کلاس</h4><span class="clsx-sub" id="clsxBoardMeta"></span></div>' +
      '<textarea id="clsxBoard" class="clsx-board" placeholder="جزوهٔ سریع، نکته‌ها و جمع‌بندی امروز را این‌جا بنویس… (همهٔ کلاس همین را می‌بینند؛ ذخیره خودکار است)"></textarea>' +
      '<div class="clsx-pane-f"><span class="clsx-hint" id="clsxBoardHint">همه می‌توانند بنویسند</span>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="insertBoard" data-text="📌 ">افزودن نشانه</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-act="saveBoardNow">ذخیرهٔ فوری</button></div>' +
      "</div>" +
      /* اسلاید / PDF */
      '<div class="clsx-pane" data-pane="slides" hidden>' +
      '<div class="clsx-pane-h"><h4>اسلاید و PDF درس</h4><div class="flex" style="gap:6px;flex-wrap:wrap" id="clsxSlidesCtl"></div></div>' +
      '<div class="clsx-slides" id="clsxSlides"></div>' +
      "</div>" +
      '<div class="clsx-pane" data-pane="poll" hidden><div id="clsxPoll"></div></div>' +
      '<div class="clsx-pane" data-pane="groups" hidden><div id="clsxGroups"></div></div>' +
      '<div class="clsx-pane" data-pane="att" hidden><div id="clsxAtt"><div class="clsx-empty">در حال گرفتن گزارش حضور…</div></div></div>' +
      /* دستیار هوشمند */
      '<div class="clsx-pane" data-pane="ai" hidden>' +
      '<div class="clsx-pane-h"><h4>✨ دستیار هوشمند کلاس</h4><span class="clsx-sub">از محتوای همین کلاس استفاده می‌کند</span></div>' +
      '<div class="clsx-ai-quick">' +
      '<button type="button" class="clsx-chipbtn" data-act="aiQuick" data-p="summary">📋 خلاصهٔ کلاس</button>' +
      '<button type="button" class="clsx-chipbtn" data-act="aiQuick" data-p="quiz">❓ ساخت ۵ سؤال</button>' +
      '<button type="button" class="clsx-chipbtn" data-act="aiQuick" data-p="plan">🗺 طرح درس جلسهٔ بعد</button>' +
      '<button type="button" class="clsx-chipbtn" data-act="aiQuick" data-p="weak">🎯 نقطهٔ ضعف دانش‌آموزان</button>' +
      "</div>" +
      '<div class="clsx-ai-out" id="clsxAiOut"><div class="clsx-ai-hint">یکی از دکمه‌های بالا را بزن یا سؤالت را بنویس؛ مثلاً «از تختهٔ امروز یک آزمون کوتاه بساز».</div></div>' +
      '<form class="clsx-ai-form" id="clsxAiForm"><input id="clsxAiIn" type="text" placeholder="سؤال از دستیار کلاس…" autocomplete="off"><button type="submit" class="btn btn-primary btn-sm">بپرس</button></form>' +
      "</div>" +
      "</div>" +
      /* نوار ابزار پایین صحنه */
      '<div class="clsx-actionbar" id="clsxTools"></div>' +
      "</section>" +
      /* داک گفت‌وگو و حاضرین */
      '<aside class="clsx-dock" id="clsxDock">' +
      '<div class="clsx-dockpeople">' +
      '<div class="clsx-side-h"><b title="کسانی که همین حالا در کلاس هستند">حاضرین</b><span class="clsx-pill" id="clsxCnt">۰</span><span class="clsx-sp"></span><button type="button" class="clsx-x sm clsx-only-narrow" data-act="toggleDock" title="بستن">✕</button></div>' +
      '<div class="clsx-people" id="clsxPeople"></div>' +
      "</div>" +
      '<div class="clsx-chat">' +
      '<div class="clsx-chat-head"><b>گفت‌وگو</b><div class="clsx-seg" id="clsxChatSegs">' +
      '<button type="button" data-act="chatMode" data-mode="all" class="is-on">عمومی</button>' +
      '<button type="button" data-act="chatMode" data-mode="dm">خصوصی</button>' +
      '<button type="button" data-act="chatMode" data-mode="group">گروه</button>' +
      "</div></div>" +
      '<div class="clsx-chat-target" id="clsxChatTarget" hidden></div>' +
      '<div class="clsx-chat-list" id="clsxChatList"></div>' +
      '<form class="clsx-chat-form" id="clsxChatForm">' +
      '<button type="button" class="clsx-ic" data-act="voiceRec" id="clsxVoiceBtn" title="ضبط پیام صوتی">🎤</button>' +
      '<textarea id="clsxMsg" rows="1" placeholder="پیام بنویس… (Enter ارسال)" maxlength="1000"></textarea>' +
      '<button type="submit" class="clsx-send" title="ارسال">فرستادن</button>' +
      "</form>" +
      "</div>" +
      "</aside>" +
      "</div>" +
      /* اشتراک صفحه */
      '<div class="clsx-screen" id="clsxScreen" hidden>' +
      '<div class="clsx-screen-h"><b>🖥 صفحهٔ اشتراکی کلاس</b><span id="clsxScreenWho"></span><button type="button" class="clsx-ic" data-act="screenClose" title="بستن">✕</button></div>' +
      '<div class="clsx-screen-body"><video id="clsxScreenVideo" autoplay playsinline muted></video><div class="clsx-screen-wait" id="clsxScreenWait">در حال دریافت تصویر صفحه…</div></div>' +
      "</div>" +
      "</div>";

    /* رنگ‌ها */
    var cols = ["#6d5efc", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#111827"];
    var cbox = $("#clsxWbColors");
    if (cbox) cbox.innerHTML = cols.map(function (c) {
      return '<button type="button" class="clsx-col' + (c === C.wb.color ? " is-on" : "") + '" data-act="wbColor" data-color="' + c + '" style="--c:' + c + '" aria-label="رنگ"></button>';
    }).join("");

    var ta = $("#clsxBoard");
    if (ta) ta.addEventListener("input", function () {
      C.boardDirty = true;
      if (C.boardTimer) clearTimeout(C.boardTimer);
      C.boardTimer = setTimeout(function () { saveBoard(false); }, 900);
    });
    var form = $("#clsxChatForm");
    if (form) form.addEventListener("submit", function (e) { e.preventDefault(); sendChat(); });
    var msg = $("#clsxMsg");
    if (msg) msg.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) { if (e.isComposing) return; e.preventDefault(); sendChat(); }
    });
    var aiForm = $("#clsxAiForm");
    if (aiForm) aiForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var inp = $("#clsxAiIn"); var v = inp ? inp.value.trim() : "";
      if (v) { inp.value = ""; aiAsk(v); }
    });

    bindCanvas();
  }

  /* ── سربرگ، اعلامیه، نوار ابزار بالا ─────────────────────────────── */
  function renderHead() {
    var r = C.room || {}, c = C.cls || {};
    var t = $("#clsxTitle"); if (!t) return;
    t.textContent = c.name || "کلاس مجازی";
    var chips = "";
    if (c.subject) chips += '<span class="clsx-chip">' + esc(c.subject) + "</span>";
    if (c.grade) chips += '<span class="clsx-chip">پایهٔ ' + esc(c.grade) + "</span>";
    if (!C.can.boss && C.session && C.session.code) chips += '<span class="clsx-chip is-code" title="کد کلاس">' + esc(C.session.code) + "</span>";
    if (C.can.proctor) chips += '<span class="clsx-chip is-warn">مبصر — فقط مشاهده</span>';
    var ch = $("#clsxChips");
    if (ch && sig("chips", chips)) ch.innerHTML = chips;

    var mid = $("#clsxTopMid");
    if (mid) {
      var h = "";
      if (r.timer) h += '<span class="clsx-clock" id="clsxClock" title="زمان سپری‌شدهٔ جلسه">⏱ ۰۰:۰۰</span>';
      if (r.picked && r.picked.name) h += '<span class="clsx-pill is-pick" title="قرعه‌کشی">🎯 ' + esc(r.picked.name) + "</span>";
      if ((r.hands || []).length) h += '<span class="clsx-pill is-hand" title="دست‌های بلند">✋ ' + fa((r.hands || []).length) + " دست بلند</span>";
      var reactKeys = Object.keys(r.reactions || {});
      if (reactKeys.length) h += '<span class="clsx-reactbar" id="clsxReactBar">' + reactKeys.map(function (k) {
        return "<span>" + esc(k) + " " + fa(r.reactions[k]) + "</span>";
      }).join("") + "</span>";
      if (mid.innerHTML !== h) mid.innerHTML = h;
    }
    var endBtn = $("#clsxEndBtn"); if (endBtn) endBtn.hidden = !C.can.boss;
  }

  function renderAnn() {
    var r = C.room || {}, el = $("#clsxAnn"); if (!el) return;
    var a = r.ann;
    if (!a || !a.text) { el.hidden = true; if (sig("ann", "")) el.innerHTML = ""; return; }
    if (sig("ann", a.text + "|" + a.at)) {
      el.hidden = false;
      el.innerHTML = '<span class="clsx-ann-ic">📣</span><b>اعلام دبیر:</b> <span>' + esc(a.text) + "</span>" +
        (C.can.boss ? '<button type="button" class="clsx-x sm" data-act="annClear" title="برداشتن اعلامیه">✕</button>' : "");
    }
  }

  /* ── حاضرین ──────────────────────────────────────────────────────── */
  function renderPeople() {
    var r = C.room || {}, box = $("#clsxPeople"); if (!box) return;
    var part = r.part || [];
    var cnt = $("#clsxCnt"); if (cnt) cnt.textContent = fa(part.length) + " نفر";
    var key = JSON.stringify(part.map(function (p) { return [p.id, p.name, p.online, p.hand, p.muted, p.teacher]; })) + "|" + (C.can.boss ? "1" : "0") + "|" + (C.me ? C.me.id : "") + "|" + ((r.timer && r.timer.running) ? "1" : "0") + "|" + (r.locked ? "1" : "0") + "|" + ((r.hands || []).length) + "|" + Object.keys(r.reactions || {}).map(function (k) { return k + r.reactions[k]; }).join("");
    if (!sig("people", key)) return;
    var meId = C.me ? C.me.id : "";
    box.innerHTML = part.length ? part.map(function (p) {
      var col = p.color || colorOf(p.name);
      var isMe = p.id === meId;
      return '<div class="clsx-person' + (p.online ? "" : " is-off") + (p.hand ? " has-hand" : "") + '">' +
        '<span class="clsx-av" style="background:' + esc(col) + '">' + esc(initialOf(p.name)) +
        (p.online ? '<i class="clsx-dot"></i>' : "") + "</span>" +
        '<span class="clsx-pn"><b>' + esc(p.name) + (isMe ? " <small>(تو)</small>" : "") + "</b>" +
        '<small>' + (p.teacher ? "دبیر" : (ROLE_FA[p.role] || "دانش‌آموز")) + (p.hand ? " · ✋ دست بلند" : "") + (p.muted ? " · 🔇 بی‌صدا" : "") + "</small></span>" +
        (C.can.boss && !p.teacher && !isMe
          ? '<span class="clsx-pacts">' +
          '<button type="button" class="clsx-mini' + (p.muted ? " is-on" : "") + '" data-act="mute" data-uid="' + esc(p.id) + '" data-on="' + (p.muted ? "0" : "1") + '" title="' + (p.muted ? "اجازهٔ نوشتن" : "بی‌صدا کردن") + '">' + (p.muted ? "🔊" : "🔇") + "</button>" +
          (p.teacher ? "" : '<button type="button" class="clsx-mini danger" data-act="kick" data-uid="' + esc(p.id) + '" data-name="' + esc(p.name) + '" title="حذف از کلاس">✕</button>') +
          "</span>" : "") +
        "</div>";
    }).join("") : '<div class="clsx-empty">هنوز کسی حاضر نیست.</div>';

    /* نوار ابزار پایین صحنه: دست، واکنش، قرعه، زمان‌سنج، اعلامیه، قفل */
    var tools = $("#clsxTools"); if (tools) {
      var myHand = !!(r.hands || []).filter(function (h) { return h.userId === meId; })[0];
      var lockOn = !!r.locked;
      var runT = !!(r.timer && r.timer.running);
      var t = '<div class="clsx-actbar">' +
        '<button type="button" class="clsx-abtn' + (myHand ? " is-on" : "") + '" data-act="hand" data-up="' + (myHand ? "0" : "1") + '" title="دست بلند کردن">✋ ' + (myHand ? "پایین آوردن دست" : "دست بلند") + "</button>" +
        '<div class="clsx-reactpick" role="group" aria-label="واکنش سریع">' + ["👍", "🔥", "👏", "❤️", "😂", "😮"].map(function (e) {
          return '<button type="button" class="clsx-emo" data-act="react" data-emoji="' + e + '" title="واکنش ' + e + '">' + e + "</button>";
        }).join("") + "</div>";
      if (C.can.boss) {
        t += '<span class="clsx-absep"></span>' +
          '<button type="button" class="clsx-abtn" data-act="pick" title="انتخاب تصادفی یک دانش‌آموز آنلاین">🎲 قرعه‌کشی</button>' +
          '<button type="button" class="clsx-abtn' + (runT ? " is-on" : "") + '" data-act="timer" data-act2="' + (runT ? "pause" : "start") + '" title="زمان‌سنج کلاس">' + (runT ? "⏸ توقف زمان‌سنج" : "▶ زمان‌سنج") + "</button>" +
          '<button type="button" class="clsx-abtn" data-act="timer" data-act2="reset" title="صفر کردن زمان‌سنج">↺ صفر</button>' +
          '<button type="button" class="clsx-abtn" data-act="annEdit" title="اعلامیه روی صفحهٔ همه">📣 اعلامیه</button>' +
          '<button type="button" class="clsx-abtn' + (lockOn ? " is-on" : "") + '" data-act="lock" data-on="' + (lockOn ? "0" : "1") + '">' + (lockOn ? "🔓 بازکردن گفت‌وگو" : "🔒 بستن گفت‌وگو") + "</button>" +
          '<button type="button" class="clsx-abtn" data-act="reactClear" title="پاک کردن واکنش‌های روی صفحه">🧹 پاک‌کردن واکنش‌ها</button>';
      }
      t += "</div>";
      if (tools.innerHTML !== t) tools.innerHTML = t;
    }
  }

  /* ── تب‌ها (ریل کنار صحنه) ─────────────────────────────────────────── */
  function renderTabs() {
    var nav = $("#clsxTabs"); if (!nav) return;
    var r = C.room || {};
    var badge = {};
    if (r.poll && r.poll.open) badge.poll = "●";
    if (r.slides && r.slides.length) badge.slides = fa(r.slides.length);
    var h = TABS.map(function (t) {
      var b = badge[t.id] ? '<i class="clsx-badge">' + badge[t.id] + "</i>" : "";
      return '<button type="button" role="tab" class="clsx-tab' + (C.tab === t.id ? " is-on" : "") + '" data-act="tab" data-tab="' + t.id + '" title="' + t.label + '" aria-label="' + t.label + '" aria-selected="' + (C.tab === t.id) + '"><span class="clsx-ticon">' + t.ic + "</span><em>" + t.short + "</em>" + b + "</button>";
    }).join("");
    if (nav.innerHTML !== h) nav.innerHTML = h;
    $$(".clsx-pane", hostEl()).forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== C.tab; });
  }
  function hostEl() { return $("#clsRoom") || D; }
  function setTab(id) {
    C.tab = id;
    renderTabs();
    if (id === "wb") { resizeCanvas(); drawWb(); }
    else if (id === "att") loadAtt();
    else if (id === "board") { var ta = $("#clsxBoard"); if (ta && !C.boardDirty) ta.value = (C.room && C.room.board) || ""; }
    else if (id === "poll") { /* رندر در applyView انجام شده */ }
  }

  /* ── گفت‌وگو ─────────────────────────────────────────────────────── */
  function chatMode() { return C.chatMode || "all"; }
  function teacherIds() {
    var out = [];
    ((C.room && C.room.part) || []).forEach(function (p) { if (p.teacher && p.id !== (C.me && C.me.id)) out.push(p.id); });
    return out;
  }
  function chatFilter(m) {
    var me = C.me ? C.me.id : "";
    var mode = chatMode();
    var to = m.to || "";
    if (mode === "all") return !to;
    if (mode === "group") return to.indexOf("g:") === 0 && to === "g:" + ((C.room && C.room.myGroup) || "");
    /* dm */
    if (!to || to.indexOf("g:") === 0) return false;
    return m.uid === me || to === me;
  }
  function msgHTML(m) {
    var me = C.me || {};
    if (m.role === "system" || m.uid === "sys") {
      return '<div class="clsx-msg is-sys"><span>' + esc(m.text) + "</span></div>";
    }
    var mine = m.uid === me.id;
    var isDm = !!m.to && m.to.indexOf("g:") !== 0;
    var body;
    if (m.voiceId) {
      body = '<button type="button" class="clsx-voice" data-act="playVoice" data-id="' + esc(m.voiceId) + '">▶ پخش پیام صوتی</button>';
    } else {
      body = fileHtml(m.text);
    }
    var canEdit = mine || C.can.boss;
    var acts = "";
    if (!m.voiceId && canEdit) {
      acts = '<span class="clsx-macts">' +
        '<button type="button" data-act="msgEdit" data-id="' + esc(m.id) + '" title="ویرایش">✎</button>' +
        '<button type="button" data-act="msgDel" data-id="' + esc(m.id) + '" title="حذف">🗑</button></span>';
    }
    return '<div class="clsx-msg' + (mine ? " from-me" : "") + (isDm ? " is-dm" : "") + '" data-mid="' + esc(m.id) + '">' +
      '<span class="clsx-av" style="background:' + colorOf(m.from) + '">' + esc(initialOf(m.from)) + "</span>" +
      '<div class="clsx-mwrap">' +
      '<div class="clsx-mh"><b>' + esc(m.from || "کاربر") + "</b>" +
      (ROLE_FA[m.role] && m.role !== "student" ? '<i class="clsx-role r-' + esc(m.role) + '">' + ROLE_FA[m.role] + "</i>" : "") +
      (isDm ? '<i class="clsx-role is-priv">' + (mine ? "خصوصی" : "خصوصی برای تو") + "</i>" : "") +
      (m.edited ? '<i class="clsx-edited">ویرایش‌شده</i>' : "") +
      '<time>' + clockOf(m.t) + "</time>" + acts + "</div>" +
      '<div class="clsx-bubble">' + body + "</div>" +
      "</div></div>";
  }
  function renderChat() {
    var r = C.room || {}, list = $("#clsxChatList"); if (!list) return;
    var msgs = (r.msgs || []).filter(chatFilter);
    var key = chatMode() + "|" + msgs.length + "|" + (msgs.length ? msgs[msgs.length - 1].id + msgs[msgs.length - 1].text + msgs[msgs.length - 1].edited : "");
    /* مودها */
    $$("#clsxChatSegs button").forEach(function (b) { b.classList.toggle("is-on", b.getAttribute("data-mode") === chatMode()); });
    /* انتخاب مخاطب خصوصی */
    var tgt = $("#clsxChatTarget");
    if (tgt) {
      if (chatMode() === "dm") {
        tgt.hidden = false;
        var who = "";
        if (C.can.boss) {
          var studs = ((r.part || []).filter(function (p) { return !p.teacher && p.id !== (C.me && C.me.id); }));
          who = '<select id="clsxDmSel"><option value="">دانش‌آموز…</option>' + studs.map(function (p) {
            return '<option value="' + esc(p.id) + '"' + (C.dmTo === p.id ? " selected" : "") + ">" + esc(p.name) + "</option>";
          }).join("") + "</select>";
        } else {
          var tId = teacherIds()[0] || "";
          who = tId ? '<span class="clsx-dmto">پیام خصوصی به دبیر کلاس</span>' : '<span class="clsx-dmto is-warn">دبیری در کلاس حاضر نیست.</span>';
        }
        if (tgt.innerHTML !== who) tgt.innerHTML = who;
      } else if (chatMode() === "group") {
        tgt.hidden = false;
        var g = (r.groups || []).filter(function (x) { return x.id === r.myGroup; })[0];
        var gwho = g ? '<span class="clsx-dmto">💬 ' + esc(g.name) + " — فقط اعضای گروه تو می‌بینند</span>" : '<span class="clsx-dmto is-warn">الان در هیچ گروهی نیستی؛ دبیر باید گروه‌بندی کند.</span>';
        if (tgt.innerHTML !== gwho) tgt.innerHTML = gwho;
      } else { tgt.hidden = true; if (tgt.innerHTML !== "") tgt.innerHTML = ""; }
    }
    if (!sig("chat", key)) return;
    var near = list.scrollHeight - list.scrollTop - list.clientHeight < 90;
    list.innerHTML = msgs.length ? msgs.map(msgHTML).join("") : '<div class="clsx-empty">' + (chatMode() === "all" ? "هنوز پیامی نیست — اولین نفر باش!" : chatMode() === "dm" ? "پیام خصوصی‌ای نیست." : "پیامی در گروه نیست.") + "</div>";
    if (near || msgs.length < 2) list.scrollTop = list.scrollHeight;

    var inp = $("#clsxMsg");
    if (inp) {
      var lockBlock = !C.can.boss && (r.locked || ((r.muted || {})[String(C.me && C.me.id)]));
      inp.disabled = !!lockBlock || (chatMode() === "dm" && !C.can.boss && !teacherIds().length);
      inp.placeholder = lockBlock ? (r.locked ? "دبیر گفت‌وگو را بسته است." : "اجازهٔ نوشتن در گفت‌وگو را نداری.") : (chatMode() === "dm" ? "پیام خصوصی به دبیر…" : chatMode() === "group" ? "پیام به گروه…" : "پیام بنویس… (Enter ارسال)");
    }
  }
  function changeChatMode(mode) {
    C.chatMode = mode;
    C.sig.chat = "";
    renderChat();
    var inp = $("#clsxMsg"); if (inp && mode !== "group") { try { inp.focus(); } catch (e) { } }
  }
  function sendChat() {
    if (C.sending || !C.session) return;
    var inp = $("#clsxMsg"); if (!inp) return;
    var text = inp.value.trim(); if (!text) return;
    var to = "";
    var mode = chatMode();
    if (mode === "dm") {
      if (C.can.boss) {
        var sel = $("#clsxDmSel"); to = sel && sel.value ? "u:" + sel.value : "";
        if (!to) { toast("این‌بار «عمومی» را بزن تا همه ببینند."); return; }
      } else {
        var tId = teacherIds()[0]; if (!tId) { toast("دبیری در کلاس حاضر نیست."); return; }
        to = "u:" + tId;
      }
    } else if (mode === "group") {
      var gid = (C.room && C.room.myGroup) || "";
      if (!gid) { toast("تو در هیچ گروهی نیستی."); return; }
      to = "g:" + gid;
    }
    C.sending = true;
    inp.value = ""; autoGrow(inp);
    var body = { sessionId: C.session.id, text: text };
    if (to) body.to = to;
    api("POST", "/api/class/chat", body).then(function () {
      C.sending = false;
      streamPull(true);
    }).catch(function (e) {
      C.sending = false;
      inp.value = text;
      toast(e.message || "پیام فرستاده نشد.");
    });
  }
  function autoGrow(el) { el.style.height = "auto"; el.style.height = Math.min(120, el.scrollHeight) + "px"; }

  /* ── تختهٔ متنی ──────────────────────────────────────────────────── */
  function syncBoard() {
    var r = C.room || {}, ta = $("#clsxBoard"); if (!ta) return;
    if (!C.boardDirty && D.activeElement !== ta) {
      var v = r.board || "";
      if (ta.value !== v) ta.value = v;
    }
    var meta = $("#clsxBoardMeta");
    if (meta) meta.textContent = r.boardAt ? ("آخرین به‌روزرسانی " + clockOf(r.boardAt) + (r.boardBy ? " · " + r.boardBy : "")) : "هنوز چیزی نوشته نشده";
    var hint = $("#clsxBoardHint");
    if (hint) hint.textContent = C.can.boss ? "دانش‌آموزان می‌خوانند و می‌توانند بنویسند" : (r.locked ? "دبیر گفت‌وگو را بسته؛ تخته باز است" : "هر چه بنویسی برای همه ذخیره می‌شود");
  }
  function saveBoard(manual) {
    if (!C.session) return;
    if (C.boardSaving) { C.boardDirty = true; return; }
    var ta = $("#clsxBoard"); if (!ta) return;
    if (!C.boardDirty && !manual) return;
    if (manual && !C.boardDirty) { toast("تخته از قبل ذخیره است."); return; }
    var txt = ta.value;
    C.boardDirty = false; C.boardSaving = true;
    api("POST", "/api/class/board", { sessionId: C.session.id, board: txt }).then(function (r) {
      C.boardSaving = false;
      if (C.room) { C.room.board = txt; C.room.boardAt = (r && r.boardAt) || Date.now(); C.room.boardBy = (C.me && C.me.name) || C.room.boardBy; }
      if (manual) toast("تخته ذخیره شد.");
      syncBoard();
    }).catch(function (e) {
      C.boardSaving = false; C.boardDirty = true;
      toast((e && e.message) || "تخته ذخیره نشد.");
    });
  }
  function insertBoard(txt) {
    var ta = $("#clsxBoard"); if (!ta) return;
    var s = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
    ta.value = ta.value.slice(0, s) + txt + ta.value.slice(ta.selectionEnd == null ? s : ta.selectionEnd);
    ta.focus();
    C.boardDirty = true;
    saveBoard(false);
  }

  /* ── وایت‌برد ترسیمی ─────────────────────────────────────────────── */
  function wbState() { return (C.room && C.room.wb) || { v: 0, open: false, shapes: [] }; }
  function canDrawWb() { return !!(C.can.boss || (wbState().open && C.can.member)); }

  function resizeCanvas() {
    var cv = $("#clsxWbCanvas"); if (!cv) return;
    var wrap = cv.parentElement; if (!wrap) return;
    var w = wrap.clientWidth || 800, h = wrap.clientHeight || 460;
    var dpr = Math.min(2, W.devicePixelRatio || 1);
    if (cv.width === Math.round(w * dpr) && cv.height === Math.round(h * dpr) && cv._w === w) return;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv._w = w; cv._h = h; cv._dpr = dpr;
  }
  function drawShape(ctx, s, W, H) {
    if (!s) return;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    var col = (s.t === "erase" || s.c === "erase") ? "#ffffff" : (s.c || "#6d5efc");
    ctx.strokeStyle = col; ctx.fillStyle = col;
    ctx.lineWidth = Math.max(1, +s.w || 3);
    var i;
    if (s.t === "p" || s.t === "erase") {
      var pts = s.pts || [];
      if (pts.length < 4) return;
      ctx.beginPath();
      ctx.moveTo(pts[0] * W, pts[1] * H);
      for (i = 2; i < pts.length - 1; i += 2) ctx.lineTo(pts[i] * W, pts[i + 1] * H);
      ctx.stroke();
    } else if (s.t === "l") {
      ctx.beginPath(); ctx.moveTo(s.x1 * W, s.y1 * H); ctx.lineTo(s.x2 * W, s.y2 * H); ctx.stroke();
    } else if (s.t === "a") {
      var x1 = s.x1 * W, y1 = s.y1 * H, x2 = s.x2 * W, y2 = s.y2 * H;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      var ang = Math.atan2(y2 - y1, x2 - x1), hl = Math.max(12, ctx.lineWidth * 3.2);
      ctx.beginPath();
      ctx.moveTo(x2, y2); ctx.lineTo(x2 - hl * Math.cos(ang - 0.42), y2 - hl * Math.sin(ang - 0.42));
      ctx.moveTo(x2, y2); ctx.lineTo(x2 - hl * Math.cos(ang + 0.42), y2 - hl * Math.sin(ang + 0.42));
      ctx.stroke();
    } else if (s.t === "r") {
      var rx = Math.min(s.x1, s.x2) * W, ry = Math.min(s.y1, s.y2) * H;
      var rw = Math.abs(s.x2 - s.x1) * W, rh = Math.abs(s.y2 - s.y1) * H;
      ctx.strokeRect(rx, ry, rw, rh);
    } else if (s.t === "e") {
      ctx.beginPath();
      ctx.ellipse(((s.x1 + s.x2) / 2) * W, ((s.y1 + s.y2) / 2) * H,
        Math.abs(s.x2 - s.x1) * W / 2, Math.abs(s.y2 - s.y1) * H / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (s.t === "tx") {
      var fs = Math.max(12, (+s.size || 20) * (W / 900));
      ctx.font = "700 " + fs + "px Vazirmatn, Tahoma, sans-serif";
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      try { ctx.direction = "rtl"; } catch (e) { }
      ctx.fillText(String(s.s || ""), s.x * W, Math.max(fs * 0.6, s.y * H));
    }
  }
  function drawWb() {
    var cv = $("#clsxWbCanvas"); if (!cv || !cv.getContext) return;
    if (!cv._w) resizeCanvas();
    if (!cv._w) return;
    var ctx = cv.getContext("2d"), Wd = cv._w, Hd = cv._h, dpr = cv._dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, Wd, Hd);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, Wd, Hd);
    var shapes = wbState().shapes || [];
    shapes.forEach(function (s) { drawShape(ctx, s, Wd, Hd); });
    if (C.wb.cur) drawShape(ctx, C.wb.cur, Wd, Hd);
    var empty = $("#clsxWbEmpty"); if (empty) empty.hidden = shapes.length > 0 || !!C.wb.cur;
  }
  function syncWb() {
    var wb = wbState();
    var shapes = wb.shapes || [];
    if (C.tab === "wb" || C.sig.wb === undefined) {
      if (sig("wb", wb.v + "|" + shapes.length + "|" + (wb.open ? 1 : 0))) {
        if (C.tab === "wb") { resizeCanvas(); drawWb(); }
      }
    } else {
      if (sig("wb", wb.v + "|" + shapes.length + "|" + (wb.open ? 1 : 0)) && C.tab === "wb") { resizeCanvas(); drawWb(); }
    }
    $$(".clsx-tool").forEach(function (b) { b.classList.toggle("is-on", b.getAttribute("data-tool") === C.wb.tool); });
    $$(".clsx-col").forEach(function (b) { b.classList.toggle("is-on", b.getAttribute("data-color") === C.wb.color); });
    $$(".clsx-size").forEach(function (b) { b.classList.toggle("is-on", +b.getAttribute("data-size") === +C.wb.size); });
    var wrapOpen = $("#clsxWbOpenWrap"), chk = $("#clsxWbOpen");
    if (wrapOpen) wrapOpen.hidden = !C.can.boss;
    if (chk) chk.checked = !!wb.open;
    var note = $("#clsxWbNote");
    if (note) {
      var html = C.can.boss
        ? (wb.open ? "🟢 دانش‌آموزان هم می‌توانند بکشند؛ هر کس فقط شکل‌های خودش را می‌تواند واگرد کند." : "🔒 الان فقط تو می‌کشی. برای مشارکت دانش‌آموزان، سوئیچ «دانش‌آموزان هم بکشند» را روشن کن.")
        : (wb.open ? "🟢 دبیر اجازه داده تو هم بکشی!" : "👁 فعلاً فقط تماشا — دبیر باید وایت‌برد را برای دانش‌آموزان باز کند.");
      if (note.innerHTML !== html) note.innerHTML = html;
    }
    var clearBtn = $("#clsxWbClear"); if (clearBtn) clearBtn.hidden = !C.can.boss;
    var cv = $("#clsxWbCanvas");
    if (cv) cv.style.cursor = canDrawWb() ? "crosshair" : "not-allowed";
  }
  function wbOp(op, extra, confirmMsg) {
    if (confirmMsg && !W.confirm(confirmMsg)) return;
    var body = Object.assign({ sessionId: C.session.id, op: op }, extra || {});
    return api("POST", "/api/class/wb", body).then(function (r) {
      if (C.room && r.wb) { C.room.wb = r.wb; C.sig.wb = ""; syncWb(); }
      return r;
    }).catch(function (e) { toast((e && e.message) || "خطا در وایت‌برد"); });
  }
  /* ✨ متن جادویی: روی تخته کلیک می‌کنی و همان‌جا (روی خود تخته) تایپ می‌کنی */
  function wbTextClose() {
    var el = $("#clsxWbInline"); if (el) { try { el._off = true; el.remove(); } catch (e) { } }
    C.wb.pendingTxt = null;
  }
  function wbTextAt(x, y, prefill) {
    if (!canDrawWb()) {
      if (!C.can.boss) toast(wbState().open ? "الان نمی‌توانی روی تخته بنویسی." : "وایت‌برد فعلاً فقط برای تماشاست.");
      return;
    }
    wbTextClose();
    var wrap = $(".clsx-wbwrap"); if (!wrap) return;
    C.wb.pendingTxt = { x: x, y: y };
    var inp = D.createElement("input");
    inp.id = "clsxWbInline"; inp.type = "text"; inp.maxLength = 200;
    inp.className = "clsx-wb-inline";
    inp.placeholder = "بنویس و Enter بزن…";
    inp.value = prefill || "";
    inp.style.insetInlineStart = Math.max(2, Math.min(70, x * 100 - 8)) + "%";
    inp.style.top = Math.max(1, Math.min(92, y * 100 - 4)) + "%";
    inp.style.color = C.wb.color || "#111827";
    inp.style.fontSize = Math.max(15, Math.round(24 * Math.max(0.7, Math.min(2.2, (wrap.clientWidth || 900) / 900)))) + "px";
    wrap.appendChild(inp);
    try { inp.focus(); } catch (e) { }
    var done = false;
    function commit() {
      if (done) return; done = true;
      var v = String(inp.value || "").trim();
      var pos = C.wb.pendingTxt || { x: x, y: y };
      wbTextClose();
      if (!v) return;
      /* نمایش خوش‌بینانه: همان لحظه روی تخته می‌نشیند، بعد به سرور می‌رود */
      var shape = { t: "tx", c: C.wb.color, size: 24, x: pos.x, y: Math.max(0.04, pos.y), s: v };
      if (C.room) {
        C.room.wb = C.room.wb || { v: 0, shapes: [], open: false };
        C.room.wb.shapes = (C.room.wb.shapes || []).concat([shape]);
        C.room.wb.v = +C.room.wb.v + 1;
      }
      C.sig.wb = "";
      syncWb();
      api("POST", "/api/class/wb", { sessionId: C.session.id, op: "add", shape: shape })
        .then(function (r) { if (C.room && r.wb) { C.room.wb = r.wb; C.sig.wb = ""; syncWb(); } })
        .catch(function (e) { toast((e && e.message) || "متن ذخیره نشد."); streamPull(true); });
      /* ابزار برای نوشتن بعدی فعال می‌ماند تا چند متن پشت‌سرهم بنویسی */
    }
    inp.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); commit(); }
      else if (e.key === "Escape") { e.preventDefault(); done = true; wbTextClose(); }
    });
    inp.addEventListener("blur", function () { if (!inp._off) commit(); });
    inp.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
  }
  function wbTextSend() { /* سازگاری با دکمهٔ قدیمی */ wbTextCommitLegacy(); }
  function wbTextCommitLegacy() {
    var t = $("#clsxWbTxt"); var v = t ? t.value.trim() : "";
    if (!v) return;
    closeModal();
    var pos = C.wb.pendingTxt || { x: 0.88, y: 0.12 };
    C.wb.pendingTxt = null;
    api("POST", "/api/class/wb", { sessionId: C.session.id, op: "add", shape: { t: "tx", c: C.wb.color, size: 24, x: pos.x, y: Math.max(0.04, pos.y), s: v } })
      .then(function (r) { if (C.room && r.wb) { C.room.wb = r.wb; C.sig.wb = ""; syncWb(); } })
      .catch(function (e) { toast(e.message); });
  }

  function bindCanvas() {
    var cv = $("#clsxWbCanvas"); if (!cv) return;
    function norm(e) {
      var rc = cv.getBoundingClientRect();
      return [Math.max(0, Math.min(1, (e.clientX - rc.left) / rc.width)), Math.max(0, Math.min(1, (e.clientY - rc.top) / rc.height))];
    }
    cv.addEventListener("pointerdown", function (e) {
      if (!canDrawWb()) {
        if (!C.can.boss) toast(wbState().open ? "الان نمی‌توانی بکشی." : "وایت‌برد فعلاً فقط برای تماشاست.");
        return;
      }
      if (e.button != null && e.button !== 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (er) { }
      var p = norm(e), tool = C.wb.tool;
      if (tool === "tx") { wbTextAt(p[0], p[1]); return; }
      C.wb.down = true;
      if (tool === "p" || tool === "erase") {
        C.wb.cur = { t: tool, c: tool === "erase" ? "erase" : C.wb.color, w: tool === "erase" ? Math.max(14, C.wb.size * 4) : C.wb.size, pts: [p[0], p[1]] };
      } else {
        C.wb.cur = { t: tool, c: C.wb.color, w: C.wb.size, x1: p[0], y1: p[1], x2: p[0], y2: p[1] };
      }
      drawWb();
    });
    cv.addEventListener("pointermove", function (e) {
      if (!C.wb.down || !C.wb.cur) return;
      var p = norm(e), cur = C.wb.cur;
      if (cur.t === "p" || cur.t === "erase") {
        var n = cur.pts.length;
        if (Math.abs(cur.pts[n - 2] - p[0]) + Math.abs(cur.pts[n - 1] - p[1]) < 0.003) return;
        cur.pts.push(p[0], p[1]);
        if (!cv._w) resizeCanvas();
        var ctx = cv.getContext("2d"), dpr = cv._dpr || 1;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.strokeStyle = cur.c === "erase" ? "#ffffff" : cur.c;
        ctx.lineWidth = cur.w; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(cur.pts[n - 2] * cv._w, cur.pts[n - 1] * cv._h); ctx.lineTo(p[0] * cv._w, p[1] * cv._h); ctx.stroke();
        var empty = $("#clsxWbEmpty"); if (empty) empty.hidden = true;
      } else {
        cur.x2 = p[0]; cur.y2 = p[1];
        drawWb();
      }
    });
    var finish = function () {
      if (!C.wb.down) return;
      C.wb.down = false;
      var cur = C.wb.cur; C.wb.cur = null;
      if (!cur) return;
      if (cur.t === "p" || cur.t === "erase") {
        if (cur.pts.length < 4) { drawWb(); return; }
      } else {
        var dx = Math.abs(cur.x2 - cur.x1), dy = Math.abs(cur.y2 - cur.y1);
        if ((cur.t === "l" || cur.t === "a") && (dx * dx + dy * dy < 0.0003)) { drawWb(); return; }
        if ((cur.t === "r" || cur.t === "e") && dx < 0.006 && dy < 0.006) { drawWb(); return; }
      }
      api("POST", "/api/class/wb", { sessionId: C.session.id, op: "add", shape: cur }).then(function (r) {
        if (C.room && r.wb) { C.room.wb = r.wb; C.sig.wb = ""; syncWb(); }
      }).catch(function (e) { toast((e && e.message) || "رسم ذخیره نشد."); drawWb(); });
    };
    cv.addEventListener("dblclick", function (e) {
      if (!canDrawWb()) return;
      var p = norm(e);
      wbTextAt(p[0], p[1]);
    });
    cv.addEventListener("pointerup", finish);
    cv.addEventListener("pointercancel", finish);
    cv.addEventListener("pointerleave", function (e) { if (C.wb.down && e.buttons === 0) finish(); });
    try {
      if (W.ResizeObserver) new ResizeObserver(function () { if (C.tab === "wb") { resizeCanvas(); drawWb(); } }).observe(cv.parentElement);
      else W.addEventListener("resize", function () { if (C.tab === "wb") { resizeCanvas(); drawWb(); } });
    } catch (e) { }
  }

  /* ── اسلاید و PDF ────────────────────────────────────────────────── */
  function isPdfName(n) { return /\.pdf(\?|$)/i.test(String(n || "")); }
  function renderSlides() {
    var r = C.room || {}, box = $("#clsxSlides"); if (!box) return;
    var slides = r.slides || [], idx = Math.max(0, Math.min(slides.length - 1, +r.slideIdx || 0)), cur = slides[idx];
    var page = Math.max(1, +r.slidePage || 1);
    var ctl = $("#clsxSlidesCtl");
    var isPdf = !!cur && isPdfName(cur.title);
    var key = slides.length + "|" + idx + "|" + (cur ? cur.id : "") + "|" + (C.can.boss ? 1 : 0) + "|" + (isPdf ? page : 0);
    if (!sig("slides", key)) return;
    if (ctl) {
      var c = "";
      if (C.can.boss) c += '<button type="button" class="btn btn-primary btn-sm" data-act="slideAdd">＋ افزودن PDF / تصویر</button>';
      if (slides.length) {
        c += '<button type="button" class="btn btn-ghost btn-sm" data-act="slideNav" data-dir="prev">‹ فایل قبلی</button>' +
          '<span class="clsx-pill is-dark">' + fa(idx + 1) + " از " + fa(slides.length) + "</span>" +
          '<button type="button" class="btn btn-ghost btn-sm" data-act="slideNav" data-dir="next">فایل بعدی ›</button>';
      }
      if (isPdf) {
        c += '<span class="clsx-pdfnav">' +
          '<button type="button" class="clsx-pdfbtn" data-act="pdfPage" data-dir="prev" title="صفحهٔ قبل"' + (page <= 1 ? " disabled" : "") + ">‹</button>" +
          '<span class="clsx-pill is-dark">صفحهٔ ' + fa(page) + "</span>" +
          '<button type="button" class="clsx-pdfbtn" data-act="pdfPage" data-dir="next" title="صفحهٔ بعد">›</button>' +
          (C.can.boss ? '<input id="clsxPdfIn" type="number" min="1" max="500" value="' + page + '" title="برو به صفحه" aria-label="شمارهٔ صفحه"><button type="button" class="clsx-pdfbtn" data-act="pdfGo" title="برو">↵</button>' : "") +
          "</span>";
      }
      if (C.can.boss && slides.length) c += '<button type="button" class="btn btn-ghost btn-sm clsx-danger" data-act="slideDelAll" title="حذف همهٔ اسلایدها">حذف همه</button>';
      ctl.innerHTML = c;
    }
    if (!cur) {
      box.innerHTML = '<div class="clsx-empty"><b>هنوز PDF یا اسلایدی نیست</b>' +
        (C.can.boss ? "PDF یا عکس درس را بارگذاری کن؛ بلافاصله برای همهٔ کلاس نمایش داده می‌شود و می‌توانی صفحه‌به‌صفحه جلو بروی." : "دبیر هنوز PDF یا اسلایدی به اشتراک نگذاشته است.") + "</div>";
      return;
    }
    var base = "/api/files/get?id=" + encodeURIComponent(cur.f);
    if (isPdf) {
      var src = base + "#page=" + page + "&view=FitH&navpanes=0&toolbar=" + (C.can.boss ? 1 : 0);
      box.innerHTML = '<div class="clsx-slide-frame is-pdf"><iframe id="clsxPdfFrame" src="' + src + '" title="PDF درس"></iframe></div>' +
        '<div class="clsx-slide-cap"><b>' + esc(cur.title || "PDF") + "</b> · صفحهٔ " + fa(page) + " · " + esc(cur.by || "") +
        (C.can.boss ? " — با دکمه‌های ‹ › یا شمارهٔ صفحه جابه‌جا شو" : " — دبیر صفحه‌ها را جابه‌جا می‌کند") + "</div>";
    } else {
      box.innerHTML = '<div class="clsx-slide-frame"><img id="clsxSlideImg" src="' + base + '" alt="' + esc(cur.title || "اسلاید") + '" loading="lazy"></div>' +
        '<div class="clsx-slide-cap"><b>' + esc(cur.title || "اسلاید") + "</b> · " + esc(cur.by || "") + "</div>";
    }
  }
  function slideAdd() {
    if (!C.can.boss) return;
    if (!W.HKUpload) { toast("ابزار بارگذاری فایل در دسترس نیست."); return; }
    W.HKUpload.open({
      multiple: true, accept: "image/*,application/pdf", note: "PDF یا عکس اسلایدهای درس (هر فایل تا ۷۰۰ کیلوبایت؛ تصویرها خودکار فشرده می‌شوند).",
      onDone: function (list) {
        if (!list || !list.length) return;
        var i = 0;
        (function next() {
          if (i >= list.length) { toast("فایل‌ها اضافه شد."); streamPull(true); return; }
          var f = list[i++];
          api("POST", "/api/class/slide", { sessionId: C.session.id, action: "add", fileId: f.id, title: f.name || "اسلاید" })
            .then(next).catch(function (e) { toast(e.message); next(); });
        })();
      }
    });
  }
  function slideOp(action, extra) {
    var body = Object.assign({ sessionId: C.session.id, action: action }, extra || {});
    return api("POST", "/api/class/slide", body).then(function (r) {
      if (C.room && r.slides) { C.room.slides = r.slides; C.room.slideIdx = r.slideIdx; C.room.slidePage = r.slidePage || 1; C.sig.slides = ""; renderSlides(); }
      streamPull(true);
    }).catch(function (e) { toast((e && e.message) || "خطا"); });
  }
  function pdfPage(delta) {
    if (!C.can.boss) { toast("جابه‌جایی صفحه‌های PDF فقط با دبیر است."); return; }
    var cur = Math.max(1, +(C.room && C.room.slidePage) || 1);
    var np = Math.max(1, cur + delta);
    slideOp("page", { page: np });
  }
  function pdfGo() {
    if (!C.can.boss) return;
    var inp = $("#clsxPdfIn"); var p = Math.max(1, Math.min(500, parseInt(inp ? inp.value : "1", 10) || 1));
    slideOp("page", { page: p });
  }

  /* ── گفت‌وگوی صوتی زنده + اشتراک صفحه (WebRTC) ─────────────────────
     صدا و تصویر مستقیم بین مرورگرها می‌رود؛ سرور فقط نقش «پیام‌رسان»
     را دارد (rtc signaling). هر کلاینت یک شناسهٔ کوتاه دارد و با هر
     هم‌صحبت یک اتصال همتا (peer connection) می‌سازد. */
  var RTC = {
    on: false, muted: false, id: "", pcs: {}, local: null, screen: null, screenOn: false,
    peers: [], pollTimer: 0, remoteStream: null
  };

  function rtcId() {
    if (!RTC.id) RTC.id = String((C.me && C.me.id) || "u").slice(-8) + "-" + Math.random().toString(36).slice(2, 6);
    return RTC.id;
  }
  function rtcSend(to, kind, payload) {
    if (!C.session) return Promise.resolve();
    return api("POST", "/api/class/rtc", { sessionId: C.session.id, action: "send", peer: rtcId(), to: to, kind: kind, payload: payload === undefined ? null : payload }).catch(function () { });
  }
  function rtcPoll() {
    if (!RTC.on || !C.session) return;
    api("POST", "/api/class/rtc", { sessionId: C.session.id, action: "poll", peer: rtcId(), muted: RTC.muted }).then(function (r) {
      if (!RTC.on) return;
      var peers = r.peers || [];
      var alive = {};
      peers.forEach(function (p) { if (p && p.id !== rtcId()) alive[p.id] = p; });
      /* همتایانی که رفتند */
      Object.keys(RTC.pcs).forEach(function (pid) { if (!alive[pid]) rtcDrop(pid); });
      /* همتایان تازه: فقط آن که شناسهٔ بزرگ‌تری دارد پیشنهاد می‌سازد */
      Object.keys(alive).forEach(function (pid) {
        if (!RTC.pcs[pid] && rtcId() > pid) rtcOffer(pid);
      });
      (r.inbox || []).forEach(rtcHandle);
      RTC.peers = peers;
      paintVoice();
    }).catch(function () { });
    if (RTC.pollTimer) clearTimeout(RTC.pollTimer);
    RTC.pollTimer = setTimeout(rtcPoll, 1200);
  }
  function rtcPC(peerId) {
    var pc = RTC.pcs[peerId];
    if (pc) return pc;
    try {
      pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] });
    } catch (e) { toast("مرورگر از تماس صوتی پشتیبانی نمی‌کند."); return null; }
    RTC.pcs[peerId] = pc;
    pc.onicecandidate = function (ev) { if (ev.candidate) rtcSend(peerId, "ice", ev.candidate); };
    pc.onnegotiationneeded = function () { rtcNegotiate(peerId); };
    pc.ontrack = function (ev) {
      var stream = (ev.streams && ev.streams[0]) || new MediaStream([ev.track]);
      if (ev.track && ev.track.kind === "video") attachRemoteScreen(stream);
      else attachRemoteAudio(stream, peerId);
    };
    pc.onconnectionstatechange = function () { paintVoice(); };
    return pc;
  }
  function rtcNegotiate(peerId) {
    var pc = RTC.pcs[peerId]; if (!pc || pc._neg) return;
    if (pc.signalingState && pc.signalingState !== "stable") return;
    pc._neg = true;
    pc.createOffer().then(function (o) { return pc.setLocalDescription(o); })
      .then(function () { return rtcSend(peerId, "offer", pc.localDescription); })
      .catch(function () { })
      .then(function () { pc._neg = false; });
  }
  function rtcOffer(peerId) {
    var pc = rtcPC(peerId); if (!pc) return;
    addLocalTracks(pc);
    rtcNegotiate(peerId);
  }
  function addLocalTracks(pc) {
    if (RTC.local && !pc._micAdded) {
      try { pc.addTrack(RTC.local.getAudioTracks()[0], RTC.local); pc._micAdded = true; } catch (e) { }
    }
    if (!pc._micAdded && !pc._hasRecv) {
      try { pc.addTransceiver("audio", { direction: "recvonly" }); pc._hasRecv = true; } catch (e) { }
    }
    if (RTC.screenOn && RTC.screen && !pc._screenSender) {
      try { pc._screenSender = pc.addTrack(RTC.screen.getVideoTracks()[0], RTC.screen); } catch (e) { }
    }
  }
  function rtcHandle(m) {
    if (!m || !m.from || m.from === rtcId()) return;
    var from = m.from, pc;
    if (m.kind === "offer") {
      pc = rtcPC(from); if (!pc) return;
      pc._neg = true;
      addLocalTracks(pc);
      pc.setRemoteDescription(new RTCSessionDescription(m.payload))
        .then(function () { return pc.createAnswer(); })
        .then(function (a) { return pc.setLocalDescription(a); })
        .then(function () { pc._neg = false; return rtcSend(from, "answer", pc.localDescription); })
        .catch(function () { pc._neg = false; });
    } else if (m.kind === "answer") {
      pc = RTC.pcs[from]; if (!pc) return;
      pc.setRemoteDescription(new RTCSessionDescription(m.payload)).catch(function () { });
    } else if (m.kind === "ice") {
      pc = RTC.pcs[from]; if (!pc || !m.payload) return;
      pc.addIceCandidate(new RTCIceCandidate(m.payload)).catch(function () { });
    } else if (m.kind === "bye") {
      rtcDrop(from);
    } else if (m.kind === "screenon") {
      showScreenOverlay(true, true);
    } else if (m.kind === "screenoff") {
      hideScreenOverlay();
    }
  }
  function rtcDrop(pid) {
    var pc = RTC.pcs[pid];
    if (pc) { try { pc.onicecandidate = null; pc.ontrack = null; pc.close(); } catch (e) { } delete RTC.pcs[pid]; }
    var a = D.getElementById("clsxAudio-" + pid); if (a) { try { a.srcObject = null; a.remove(); } catch (e) { } }
  }
  function attachRemoteAudio(stream, peerId) {
    var el = D.getElementById("clsxAudio-" + peerId);
    if (!el) {
      el = D.createElement("audio");
      el.id = "clsxAudio-" + peerId; el.autoplay = true; el.playsInline = true; el.style.display = "none";
      D.body.appendChild(el);
    }
    try { el.srcObject = stream; var p = el.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { }
  }
  function attachRemoteScreen(stream) {
    var v = $("#clsxScreenVideo"); if (!v) return;
    RTC.remoteStream = stream;
    try { v.srcObject = stream; var p = v.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { }
    showScreenOverlay(true, false);
  }
  function showScreenOverlay(on, waiting) {
    var o = $("#clsxScreen"); if (!o) return;
    o.hidden = !on;
    var w = $("#clsxScreenWait"); if (w) w.hidden = !waiting;
    var who = $("#clsxScreenWho");
    if (who) who.textContent = C.can.boss && RTC.screenOn ? "در حال پخش صفحهٔ تو برای کلاس" : (waiting ? "در انتظار تصویر…" : "");
  }
  function hideScreenOverlay() {
    var o = $("#clsxScreen"); if (o) o.hidden = true;
    var v = $("#clsxScreenVideo"); if (v && !RTC.screenOn) { try { v.srcObject = null; } catch (e) { } }
    RTC.remoteStream = null;
  }

  function voiceJoin() {
    if (RTC.on) { toggleMic(); return; }
    if (!C.session) return;
    function joinNow(stream, muted) {
      RTC.local = stream || null; RTC.muted = !!muted; RTC.on = true;
      api("POST", "/api/class/rtc", { sessionId: C.session.id, action: "join", peer: rtcId(), muted: RTC.muted }).catch(function () { });
      rtcPoll();
      paintVoice();
      toast(muted ? "به اتاق صدا پیوستی (فقط شنونده)." : "به اتاق صدای کلاس پیوستی 🎙");
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (W.confirm("مرورگر میکروفون را در دسترس نگذاشت. فقط شنوندهٔ صدا باشی؟")) joinNow(null, true);
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false }).then(function (st) {
      joinNow(st, false);
    }).catch(function () {
      if (W.confirm("میکروفون در دسترس نیست یا اجازه داده نشد. بدون میکروفون فقط صدای کلاس را بشنوی؟")) joinNow(null, true);
    });
  }
  function toggleMic() {
    if (!RTC.on) return;
    RTC.muted = !RTC.muted;
    if (RTC.local) RTC.local.getAudioTracks().forEach(function (t) { t.enabled = !RTC.muted; });
    api("POST", "/api/class/rtc", { sessionId: C.session.id, action: "state", peer: rtcId(), muted: RTC.muted }).catch(function () { });
    paintVoice();
    toast(RTC.muted ? "میکروفونت بی‌صدا شد." : "میکروفونت باز است.");
  }
  function voiceLeave() {
    if (!RTC.on && !Object.keys(RTC.pcs).length) return;
    Object.keys(RTC.pcs).forEach(function (pid) { rtcSend(pid, "bye", null); rtcDrop(pid); });
    RTC.on = false;
    if (RTC.pollTimer) { clearTimeout(RTC.pollTimer); RTC.pollTimer = 0; }
    if (C.session) api("POST", "/api/class/rtc", { sessionId: C.session.id, action: "leave", peer: rtcId() }).catch(function () { });
    if (RTC.local) { try { RTC.local.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } RTC.local = null; }
    if (RTC.screenOn) stopScreen(true);
    paintVoice();
  }
  function paintVoice() {
    var b = $("#clsxVoiceJoin"), lv = $("#clsxVoiceLeave"), sb = $("#clsxScreenBtn");
    if (b) {
      b.classList.toggle("is-on", RTC.on);
      b.textContent = RTC.on ? (RTC.muted ? "🔇 بی‌صدا — برای باز کردن بزن" : "🎙 در اتاق صدا") : "🎙 صدای کلاس";
      b.title = RTC.on ? (RTC.muted ? "میکروفون بسته است؛ کلیک = باز کردن" : "میکروفون باز است؛ کلیک = بی‌صدا") : "ورود به اتاق صدای زندهٔ کلاس";
    }
    if (lv) lv.hidden = !RTC.on;
    if (sb) { sb.hidden = !(C.can && C.can.boss); sb.classList.toggle("is-on", RTC.screenOn); sb.textContent = RTC.screenOn ? "⏹ پایان اشتراک صفحه" : "🖥 اشتراک صفحه"; }
  }
  function paintTopTools() { paintVoice(); }

  function startScreen() {
    if (!C.can.boss) { toast("اشتراک صفحه فقط با دبیر است."); return; }
    if (RTC.screenOn) { stopScreen(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { toast("مرورگر از اشتراک صفحه پشتیبانی نمی‌کند."); return; }
    navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }).then(function (st) {
      RTC.screen = st; RTC.screenOn = true;
      var tr = st.getVideoTracks()[0];
      if (tr) tr.onended = function () { stopScreen(); };
      /* پیش‌نمایش برای خود دبیر */
      var v = $("#clsxScreenVideo");
      if (v) { try { v.srcObject = st; v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { } }
      showScreenOverlay(true, false);
      Object.keys(RTC.pcs).forEach(function (pid) {
        var pc = RTC.pcs[pid];
        if (!pc) return;
        rtcSend(pid, "screenon", null);
        try { if (pc._screenSender) { pc.removeTrack(pc._screenSender); pc._screenSender = null; } } catch (e) { }
        try { pc._screenSender = pc.addTrack(tr, st); } catch (e) { }
        rtcNegotiate(pid);
      });
      paintVoice();
      toast("اشتراک صفحه شروع شد. برای پایان دوباره دکمه را بزن.");
    }).catch(function () { /* کاربر لغو کرد */ });
  }
  function stopScreen(silent) {
    if (!RTC.screenOn && !RTC.screen) return;
    RTC.screenOn = false;
    Object.keys(RTC.pcs).forEach(function (pid) {
      var pc = RTC.pcs[pid];
      rtcSend(pid, "screenoff", null);
      if (!pc) return;
      try { if (pc._screenSender) { pc.removeTrack(pc._screenSender); pc._screenSender = null; } } catch (e) { }
      rtcNegotiate(pid);
    });
    if (RTC.screen) { try { RTC.screen.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } RTC.screen = null; }
    var v = $("#clsxScreenVideo");
    if (v && v.srcObject) { try { v.srcObject = null; } catch (e) { } }
    hideScreenOverlay();
    paintVoice();
    if (!silent) toast("اشتراک صفحه پایان یافت.");
  }
  function rtcCleanup() {
    try { if (RTC.on || Object.keys(RTC.pcs).length) voiceLeave(); } catch (e) { }
    try { if (RTC.screenOn) stopScreen(true); } catch (e) { }
  }
  function toggleDock() {
    try { D.body.classList.toggle("clsx-dock-open"); } catch (e) { }
  }

  /* ابزارهای تازه (PDF، صدا، اشتراک صفحه، داک) */
  D.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
    if (!el) return;
    var act = el.getAttribute("data-act");
    if (act === "pdfPage") { pdfPage(el.getAttribute("data-dir") === "next" ? 1 : -1); return; }
    if (act === "pdfGo") { pdfGo(); return; }
    if (act === "slideDelAll") {
      if (!C.room || !C.can.boss) return;
      if (!W.confirm("همهٔ اسلایدهای این جلسه حذف شود؟")) return;
      var list = (C.room.slides || []).slice();
      var i = 0;
      (function next() {
        if (i >= list.length) { streamPull(true); return; }
        var s = list[i++];
        api("POST", "/api/class/slide", { sessionId: C.session.id, action: "del", id: s.id }).then(next).catch(next);
      })();
      return;
    }
    if (act === "screenClose") { if (C.can.boss && RTC.screenOn) stopScreen(); else hideScreenOverlay(); return; }
    if (!C.session) return;
    if (act === "voiceJoin") { voiceJoin(); return; }
    if (act === "voiceLeave") { voiceLeave(); toast("از اتاق صدا خارج شدی."); return; }
    if (act === "screenShare") { startScreen(); return; }
    if (act === "toggleDock") { toggleDock(); return; }
  });

  /* ── نظرسنجی / کوییز ─────────────────────────────────────────────── */
  var KIND_FA = { mcq: "نظرسنجی", tf: "درست / نادرست", essay: "تشریحی", quiz: "کوییز" };
  function pollBars(p) {
    var boss = !!C.can.boss, total = 0, counts = {};
    if (boss) {
      var votes = p.votes || {};
      Object.keys(votes).forEach(function (k) { var v = votes[k]; counts[v] = (counts[v] || 0) + 1; total++; });
    } else {
      counts = p.counts || {};
      Object.keys(counts).forEach(function (k) { total += +counts[k] || 0; });
    }
    return (p.opts || []).map(function (o, i) {
      var n = +counts[i] || +counts[String(i)] || 0;
      var pct = total ? Math.round(n / total * 100) : 0;
      var mine = p.mine != null && String(p.mine) === String(i);
      var corr = (p.kind === "quiz" && p.correct != null && +p.correct === i);
      return '<div class="clsx-optrow' + (mine ? " is-mine" : "") + (corr ? " is-correct" : "") + '">' +
        '<button type="button" class="clsx-opt" data-act="vote" data-idx="' + i + '"' + (p.open ? "" : " disabled") + ">" +
        '<span class="clsx-optk">' + fa(i + 1) + '</span><span class="clsx-optt">' + esc(o) + "</span>" +
        (mine ? "<i>✓ انتخاب تو</i>" : "") + (corr ? '<i class="ok">✓ پاسخ درست</i>' : "") + "</button>" +
        '<div class="clsx-bar"><i style="width:' + pct + '%"></i></div>' +
        '<span class="clsx-barc">' + fa(n) + " رأی · " + fa(pct) + "٪</span></div>";
    }).join("");
  }
  function renderPoll() {
    var r = C.room || {}, box = $("#clsxPoll"); if (!box) return;
    var p = r.poll || null, boss = !!C.can.boss;
    /* اگر فرم ساخته شده و کاربر در حال تایپ است، تا وقتی نظرسنجی فعال/تاریخ عوض نشده دست نزن */
    var key = JSON.stringify(p) + "|" + (r.polls || []).length + "|" + (boss ? 1 : 0);
    if (!sig("poll", key)) return;
    var h = "";
    if (p) {
      h += '<div class="clsx-pollcard' + (p.open ? " is-open" : " is-closed") + '">' +
        '<div class="clsx-pollhead"><span class="clsx-kind k-' + esc(p.kind) + '">' + (KIND_FA[p.kind] || "نظرسنجی") + "</span>" +
        '<span class="clsx-pill">' + (p.open ? "● باز — رأی بده" : "بسته") + "</span>" +
        (boss ? '<span class="clsx-sp"></span><button type="button" class="btn btn-ghost btn-sm" data-act="pollClose">بستن و ثبت نتیجه</button>' +
          '<button type="button" class="btn btn-ghost btn-sm clsx-danger" data-act="pollClear">حذف</button>' : "") + "</div>" +
        '<h4 class="clsx-pollq">' + esc(p.q) + "</h4>";
      if (p.kind === "essay") {
        if (boss) {
          var votes = p.votes || {}, part = r.part || [];
          var nameOf = Object.assign({}, r.names || {}); part.forEach(function (x) { nameOf[x.id] = x.name; });
          var keys = Object.keys(votes);
          h += '<div class="clsx-essays">' + (keys.length ? keys.map(function (k) {
            return '<div class="clsx-essay"><b>' + esc(nameOf[k] || "دانش‌آموز") + "</b><p>" + esc(votes[k]) + "</p></div>";
          }).join("") : '<div class="clsx-empty">هنوز پاسخی نرسیده.</div>') + "</div>";
        } else {
          if (p.mine) h += '<div class="clsx-myans"><b>پاسخ تو:</b> ' + esc(p.mine) + "</div>";
          if (p.open) h += '<div class="clsx-essayform"><textarea id="clsxEssayIn" class="clsx-input" rows="2" maxlength="500" placeholder="پاسخ خود را بنویس…">' + esc(p.mine || "") + "</textarea>" +
            '<button type="button" class="btn btn-primary btn-sm" data-act="voteEssay">' + (p.mine ? "ویرایش پاسخ" : "فرستادن پاسخ") + "</button></div>";
        }
      } else {
        h += pollBars(p);
        if (boss) {
          var votes2 = p.votes || {}, part2 = r.part || [], nm = Object.assign({}, r.names || {});
          part2.forEach(function (x) { nm[x.id] = x.name; });
          var vk = Object.keys(votes2);
          if (vk.length) h += '<div class="clsx-voters">' + vk.map(function (k) {
            var v = votes2[k];
            return '<span class="clsx-vchip">' + esc(nm[k] || "دانش‌آموز") + " ← " + esc((p.opts || [])[v] != null ? p.opts[v] : (fa(+v + 1))) + "</span>";
          }).join("") + "</div>";
        }
      }
      h += "</div>";
    } else if (boss) {
      h += '<div class="clsx-pollcard"><h4 class="clsx-pollq">ساخت نظرسنجی / کوییز تازه</h4>' +
        '<form id="clsxPollForm" class="clsx-form">' +
        '<div class="flex" style="gap:8px;flex-wrap:wrap;align-items:center">' +
        '<select id="clsxPollKind"><option value="mcq">نظرسنجی چندگزینه‌ای</option><option value="tf">درست / نادرست</option><option value="essay">پرسش تشریحی</option><option value="quiz">کوییز با پاسخ درست</option></select>' +
        '<input id="clsxPollQ" type="text" maxlength="300" placeholder="متن پرسش…" style="flex:1;min-width:180px">' +
        "</div>" +
        '<div id="clsxPollOptsBox"><div class="clsx-pollopts">' +
        [0, 1, 2, 3].map(function (i) { return '<input class="clsx-pollopt" type="text" maxlength="120" placeholder="گزینهٔ ' + fa(i + 1) + '">'; }).join("") +
        "</div>" +
        '<label class="clsx-correctorow" id="clsxCorrRow" hidden>گزینهٔ درست: <select id="clsxPollCorrect"><option value="0">گزینهٔ ۱</option><option value="1">گزینهٔ ۲</option><option value="2">گزینهٔ ۳</option><option value="3">گزینهٔ ۴</option></select></label>' +
        "</div>" +
        '<div class="flex" style="gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center">' +
        '<button type="submit" class="btn btn-primary">انتشار برای کلاس</button>' +
        '<span class="clsx-sub">نتیجهٔ زنده برای همه نمایش داده می‌شود؛ دانش‌آموز هر زمان می‌تواند رأی‌اش را عوض کند.</span>' +
        "</div></form></div>";
    } else {
      h += '<div class="clsx-empty"><b>الان نظرسنجی فعالی نیست</b>وقتی دبیر نظرسنجی یا کوییز بسازد، همین‌جا ظاهر می‌شود و می‌توانی رأی بدهی.</div>';
    }
    var hist = r.polls || [];
    if (hist.length) {
      h += '<h5 class="clsx-h5">نتیجه‌های قبلی</h5><div class="clsx-polllist">' + hist.map(function (x) {
        return '<div class="clsx-past"><div><span class="clsx-kind k-' + esc(x.kind) + '">' + (KIND_FA[x.kind] || "") + "</span> <b>" + esc(x.q) + "</b></div>" +
          '<small>' + fa(x.total || 0) + " رأی · " + clockOf(x.closedAt || x.at) + "</small></div>";
      }).join("") + "</div>";
    }
    box.innerHTML = h;
  }
  function pollKindChange() {
    var k = ($("#clsxPollKind") || {}).value || "mcq";
    var optsBox = $("#clsxPollOptsBox"); if (!optsBox) return;
    optsBox.hidden = (k === "tf" || k === "essay");
    var corr = $("#clsxCorrRow"); if (corr) corr.hidden = (k !== "quiz");
  }
  function pollCreateSubmit() {
    var kind = ($("#clsxPollKind") || {}).value || "mcq";
    var q = (($("#clsxPollQ") || {}).value || "").trim();
    if (!q) { toast("متن پرسش را بنویس."); return; }
    var opts = $$(".clsx-pollopt").map(function (i) { return i.value.trim(); }).filter(Boolean);
    if (kind === "mcq" || kind === "quiz") {
      if (opts.length < 2) { toast("حداقل دو گزینه لازم است."); return; }
    }
    var body = { sessionId: C.session.id, action: "create", kind: kind, q: q, opts: opts };
    if (kind === "quiz") body.correct = +(($("#clsxPollCorrect") || {}).value || 0);
    api("POST", "/api/class/poll", body).then(function () {
      C.sig.poll = ""; toast("نظرسنجی منتشر شد.");
      streamPull(true);
    }).catch(function (e) { toast(e.message); });
  }
  function votePoll(index) {
    if (!C.session) return;
    api("POST", "/api/class/vote", { sessionId: C.session.id, index: index }).then(function (r) {
      if (r.poll && C.room) { C.room.poll = r.poll; C.sig.poll = ""; renderPoll(); }
      streamPull(true);
    }).catch(function (e) { toast(e.message); });
  }
  function voteEssay() {
    var t = $("#clsxEssayIn"); var v = t ? t.value.trim() : "";
    if (!v) { toast("پاسخ را بنویس."); return; }
    api("POST", "/api/class/vote", { sessionId: C.session.id, text: v }).then(function (r) {
      if (r.poll && C.room) { C.room.poll = r.poll; C.sig.poll = ""; renderPoll(); }
      toast("پاسخت ثبت شد.");
      streamPull(true);
    }).catch(function (e) { toast(e.message); });
  }
  function pollAction(action) {
    api("POST", "/api/class/poll", { sessionId: C.session.id, action: action }).then(function () {
      C.sig.poll = ""; streamPull(true);
    }).catch(function (e) { toast(e.message); });
  }

  /* ── واکنش شناور (جلوهٔ بصری) ────────────────────────────────────── */
  function burstReactions(prev, next) {
    var out = [];
    Object.keys(next || {}).forEach(function (k) {
      var d = (+next[k] || 0) - (+((prev || {})[k]) || 0);
      for (var i = 0; i < Math.min(d, 4); i++) out.push(k);
    });
    if (!out.length) return;
    out.forEach(function (emo, i) {
      var el = D.createElement("span");
      el.className = "clsx-burst";
      el.textContent = emo;
      el.style.insetInlineStart = (18 + Math.random() * 64) + "%";
      el.style.animationDelay = (i * 70) + "ms";
      D.body.appendChild(el);
      setTimeout(function () { try { el.remove(); } catch (e) { } }, 1900);
    });
  }

  /* ── گروه‌ها (Breakout) ──────────────────────────────────────────── */
  function renderGroups() {
    var r = C.room || {}, box = $("#clsxGroups"); if (!box) return;
    var groups = r.groups || [], myG = r.myGroup || "", boss = !!C.can.boss;
    var gmsgs = r.gmsgs || {};
    var gkey = Object.keys(gmsgs).map(function (k) {
      var arr = gmsgs[k] || [];
      return k + ":" + arr.length + ":" + (arr.length ? arr[arr.length - 1].id : "");
    }).join(",");
    var key = JSON.stringify(groups) + "|" + myG + "|" + gkey + "|" + (boss ? 1 : 0);
    if (!sig("groups", key)) return;
    var nm = Object.assign({}, r.names || {}); (r.part || []).forEach(function (p) { nm[p.id] = p.name; });
    var h = "";
    if (boss) {
      h += '<div class="clsx-gctl"><div class="clsx-pane-h" style="margin:0"><h4>گروه‌بندی تصادفی کلاس</h4>' +
        '<span class="clsx-sub">دانش‌آموزان آنلاین به‌طور تصادفی بین گروه‌ها پخش می‌شوند تا در گروه گفت‌وگو کنند.</span></div>' +
        '<div class="flex" style="gap:6px;align-items:center;flex-wrap:wrap">' +
        '<select id="clsxGroupsN"><option value="2">۲ گروه</option><option value="3" selected>۳ گروه</option><option value="4">۴ گروه</option><option value="5">۵ گروه</option><option value="6">۶ گروه</option></select>' +
        '<button type="button" class="btn btn-primary btn-sm" data-act="groupsCreate">🎲 گروه‌بندی کن</button>' +
        (groups.length ? '<button type="button" class="btn btn-ghost btn-sm clsx-danger" data-act="groupsClear">پاک‌کردن گروه‌ها</button>' : "") +
        "</div></div>";
    }
    if (!groups.length) {
      h += '<div class="clsx-empty"><b>هنوز گروهی ساخته نشده</b>' +
        (boss ? "با دکمهٔ بالا گروه‌بندی تصادفی بساز؛ سپس همه در ستون گفت‌وگو ← تب «گروه» با هم‌گروهی‌هایشان حرف می‌زنند." : "وقتی دبیر گروه‌بندی کند، این‌جا اسم گروه و هم‌گروهی‌هایت را می‌بینی.") + "</div>";
    } else {
      h += '<div class="clsx-groups">' + groups.map(function (g) {
        var mine = g.id === myG;
        var members = (g.members || []).map(function (id) { return "<span>" + esc(nm[id] || "دانش‌آموز") + "</span>"; }).join("");
        return '<div class="clsx-group' + (mine ? " is-mine" : "") + '">' +
          '<div class="clsx-group-h"><b>' + esc(g.name) + "</b>" + (mine ? '<i class="clsx-chip is-ok">گروه تو</i>' : "") +
          '<span class="clsx-pill">' + fa((g.members || []).length) + " نفر</span></div>" +
          '<div class="clsx-group-m">' + (members || '<span class="clsx-sub">خالی</span>') + "</div></div>";
      }).join("") + "</div>";
      var arr = gmsgs[myG] || [];
      h += '<div class="clsx-gchat"><div class="clsx-pane-h" style="margin:0 0 6px"><h4>گفت‌وگوی گروه تو</h4>' +
        '<span class="clsx-sub">' + (myG ? "برای فرستادن پیام، در ستون گفت‌وگو تب «گروه» را بزن." : "تو در گروهی نیستی.") + "</span></div>" +
        (arr.length ? arr.map(function (m) {
          return '<div class="clsx-gmsg' + (m.uid === (C.me && C.me.id) ? " from-me" : "") + '"><b>' + esc(m.from) + "</b><span>" + esc(m.text) + "</span></div>";
        }).join("") : '<div class="clsx-empty">هنوز پیامی در گروه نیست.</div>') + "</div>";
    }
    box.innerHTML = h;
  }
  function groupsCreate() {
    var sel = $("#clsxGroupsN"); var n = sel ? +sel.value : 3;
    api("POST", "/api/class/groups", { sessionId: C.session.id, action: "create", n: n }).then(function () {
      C.sig.groups = ""; toast("گروه‌ها ساخته شد."); streamPull(true);
    }).catch(function (e) { toast(e.message); });
  }
  function groupsClear() {
    if (!W.confirm("همهٔ گروه‌ها پاک شود؟")) return;
    api("POST", "/api/class/groups", { sessionId: C.session.id, action: "clear" }).then(function () {
      C.sig.groups = ""; streamPull(true);
    }).catch(function (e) { toast(e.message); });
  }

  /* ── حضور و غیاب ─────────────────────────────────────────────────── */
  function loadAtt() {
    if (!C.session) return;
    var box = $("#clsxAtt");
    if (box && !C.att) box.innerHTML = '<div class="clsx-empty">در حال گرفتن گزارش حضور…</div>';
    api("GET", "/api/class/attendance?session=" + encodeURIComponent(C.session.id)).then(function (j) {
      C.att = j; C.sig.att = ""; renderAtt();
    }).catch(function (e) {
      if (box) box.innerHTML = '<div class="clsx-empty">' + esc((e && e.message) || "گزارش حضور گرفته نشد.") + "</div>";
    });
  }
  function renderAtt() {
    var box = $("#clsxAtt"); if (!box || !C.att || !C.session) return;
    var j = C.att, all = j.rows || [];
    /* خواستهٔ کاربر: در «حضور و غیاب» فقط کسانی دیده شوند که واقعاً در این
       جلسه حاضر شده‌اند؛ غایب‌های عضو کلاس پشت دکمهٔ «همهٔ اعضا» می‌مانند
       (و در CSV کامل هم هستند). */
    var present = all.filter(function (x) { return x.present; });
    var rows = C.attAll ? all : present;
    box.innerHTML = '<div class="clsx-att-sum"><b>' + esc(j.className || "") + "</b>" +
      '<span class="clsx-pill ok">' + fa(present.length) + " حاضر</span>" +
      '<span class="clsx-pill info">' + fa(j.online || 0) + " آنلاین</span>" +
      '<span class="clsx-sp"></span>' +
      '<button type="button" class="clsx-pill clsx-att-toggle' + (C.attAll ? " is-on" : "") + '" data-act="attAll">' +
      (C.attAll ? "فقط حاضرین" : "همهٔ اعضا (" + fa(all.length) + ")") + "</button>" +
      '<a class="btn btn-ghost btn-sm" href="/api/class/attendance?session=' + encodeURIComponent(C.session.id) + '&format=csv" target="_blank" rel="noopener">دانلود CSV</a></div>' +
      '<div class="clsx-att-wrap"><table class="clsx-att"><thead><tr><th>نام</th><th>پایه</th><th>نقش</th><th>حاضر</th><th>آنلاین</th><th>دقیقه</th><th>میانگین</th><th>آزمون‌ها</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (x) {
        return "<tr><td>" + esc(x.name + (x.suffix ? " " + x.suffix : "")) + "</td><td>" + esc(x.grade || "—") + "</td><td>" + esc(x.roleFa || ROLE_FA[x.role] || "—") + "</td><td>" +
          (x.present ? '<span class="clsx-yes">✓ حاضر</span>' : '<span class="clsx-no">—</span>') + "</td><td>" +
          (x.online ? '<span class="clsx-on"></span> آنلاین' : "—") + "</td><td>" + fa(x.minutes || 0) + "</td><td>" +
          (x.avg == null ? "—" : fa(x.avg) + "٪") + "</td><td>" + fa(x.marks || 0) + "</td></tr>";
      }).join("") : '<tr><td colspan="8" class="clsx-empty">هنوز کسی در این جلسه حاضر نشده.</td></tr>') +
      "</tbody></table></div>";
  }

  /* ── دستیار هوشمند کلاس ─────────────────────────────────────────── */
  function aiContext() {
    var r = C.room || {}, c = C.cls || {};
    var lines = [];
    lines.push("کلاس: " + (c.name || "—") + " | درس: " + (c.subject || "—") + " | پایه: " + (c.grade || "—"));
    if (r.board) lines.push("تختهٔ کلاس:\n" + String(r.board).slice(0, 2600));
    if (r.poll) lines.push("نظرسنجی فعال: " + r.poll.q + " | گزینه‌ها: " + (r.poll.opts || []).join("، "));
    var msgs = (r.msgs || []).filter(function (m) { return !m.to; }).slice(-18).map(function (m) {
      return (m.from || "کاربر") + ": " + String(m.text || "").replace(/\[\[f:[^\]]+\]\]/g, "[فایل پیوست]");
    });
    if (msgs.length) lines.push("گفت‌وگوی کلاس:\n" + msgs.join("\n"));
    var polls = (r.polls || []).slice(0, 5).map(function (p) { return p.q + " (" + (p.total || 0) + " رأی)"; });
    if (polls.length) lines.push("نظرسنجی‌های قبلی: " + polls.join(" | "));
    return lines.join("\n\n");
  }
  var AI_SYS = "تو دستیار هوشمند «کلاس مجازی رهنما» برای دانش‌آموزان پایه‌های هفتم تا نهم ایران هستی. " +
    "پاسخ‌ها را کوتاه، دقیق، فارسی و با لحن گرم معلمی بنویس. از محتوای کلاس (تخته، گفت‌وگو، نظرسنجی) استفاده کن و چیزی از خودت نساز. " +
    "برای ساخت سؤال، سطح پایه را در نظر بگیر و پاسخ درست را هم بنویس. اگر اطلاعات کلاس برای پاسخ کافی نیست صادقانه بگو.";
  var AI_QUICK = {
    summary: "خلاصه‌ای مرتب و کوتاه از کلاس امروز بنویس: مفاهیم اصلی که روی تخته آمده، پرسش‌های مهم و نتیجهٔ نظرسنجی‌ها. حداکثر ۸ مورد.",
    quiz: "از محتوای تخته و گفت‌وگوی امروز ۵ سؤال چهارگزینه‌ای استاندارد بساز؛ برای هر سؤال ۴ گزینه و پاسخ درست را با یک خط توضیح کوتاه بنویس.",
    plan: "بر اساس آنچه در کلاس امروز گذشت، یک طرح درس کوتاه برای جلسهٔ بعد بنویس: ۳ هدف یادگیری، ۳ فعالیت کلاسی و یک تکلیف خانگی.",
    weak: "با توجه به گفت‌وگو، نظرسنجی‌ها و پاسخ‌ها، ۳ نقطهٔ ضعف احتمالی دانش‌آموزان را حدس بزن و برای هر کدام یک اقدام کلاسی سریع پیشنهاد بده."
  };
  function mdLite(s) {
    var x = esc(s || "");
    x = x.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    x = x.replace(/^#{1,4}\s*(.+)$/gm, "<b>$1</b>");
    x = x.replace(/^\s*[-•]\s+/gm, "• ");
    return x;
  }
  function scrollAi() { var o = $("#clsxAiOut"); if (o) o.scrollTop = o.scrollHeight; }
  function aiAsk(prompt) {
    if (C.aiBusy || !C.session) return;
    C.aiBusy = true;
    var out = $("#clsxAiOut");
    if (out) {
      var hint = $(".clsx-ai-hint", out); if (hint) hint.remove();
      out.insertAdjacentHTML("beforeend", '<div class="clsx-ai-q">' + esc(prompt) + '</div><div class="clsx-ai-a" id="clsxAiCur"><span class="clsx-typing"><i></i><i></i><i></i></span></div>');
      scrollAi();
    }
    var payload = {
      messages: [{ role: "system", content: AI_SYS }, { role: "user", content: "محتوای کلاس:\n" + aiContext() + "\n\nدرخواست:\n" + prompt }],
      stream: false, grade: (C.cls && C.cls.grade) || "", intent: "class"
    };
    fetch("/api/ai/chat/completions", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-HK": "1" }, body: JSON.stringify(payload)
    }).then(function (res) {
      return res.text().then(function (txt) {
        var content = "", errMsg = "";
        try {
          var j = JSON.parse(txt);
          if (j && j.choices && j.choices[0] && j.choices[0].message) content = j.choices[0].message.content || "";
          else if (j && j.error) errMsg = (j.error.message || j.error || "")
          else if (j && j.text) content = j.text;
          else if (j && j.reply) content = j.reply;
        } catch (e) {
          String(txt || "").split(/\r?\n/).forEach(function (line) {
            if (line.indexOf("data:") !== 0) return;
            var d = line.slice(5).trim(); if (!d || d === "[DONE]") return;
            try {
              var o = JSON.parse(d);
              if (o.choices && o.choices[0]) content += (o.choices[0].delta && o.choices[0].delta.content) || (o.choices[0].message && o.choices[0].message.content) || "";
              else if (o.response) content += o.response;
            } catch (er) { }
          });
        }
        if (!content && !errMsg) errMsg = "پاسخی از دستیار نرسید؛ دوباره تلاش کن.";
        finishAi(content, errMsg);
      });
    }).catch(function () { finishAi("", "ارتباط با دستیار برقرار نشد؛ اتصال اینترنت را بررسی کن."); });
  }
  function finishAi(content, errMsg) {
    C.aiBusy = false;
    var cur = $("#clsxAiCur");
    if (!cur) return;
    cur.removeAttribute("id");
    if (errMsg) { cur.className = "clsx-ai-a is-err"; cur.textContent = errMsg; }
    else { cur.innerHTML = mdLite(content); C.aiLast = content; }
    scrollAi();
  }

  /* ── اعمال نما / به‌روزرسانی کامل ─────────────────────────────────── */
  function applyView(view, meta) {
    var prevReact = (C.room && C.room.reactions) || {};
    C.room = view || {};
    if (meta) {
      if (meta.rev != null) C.rev = Math.max(0, +meta.rev || 0);
      if (meta.can) C.can = meta.can;
      if (meta.session) C.session = Object.assign({}, C.session || {}, meta.session);
    }
    renderHead(); renderAnn(); renderPeople(); renderTabs(); renderChat(); paintVoice();
    syncBoard(); syncWb(); renderSlides(); renderPoll(); renderGroups();
    if (C.tab === "att" && C.att) renderAtt();
    burstReactions(prevReact, C.room.reactions || {});
  }

  /* ── پیام‌های کلاسی: ویرایش، حذف، صدا ─────────────────────────────── */
  function findMsg(id) {
    var arr = (C.room && C.room.msgs) || [];
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return null;
  }
  function msgEdit(id) {
    var m = findMsg(id); if (!m) return;
    modal("ویرایش پیام", '<textarea id="clsxEditTxt" class="clsx-input" rows="3" maxlength="1000">' + esc(m.text || "") + "</textarea>" +
      '<div class="flex" style="gap:8px;margin-top:8px;justify-content:flex-end"><button type="button" class="btn btn-primary" data-act="msgEditSend" data-id="' + esc(id) + '">ذخیره</button></div>');
    setTimeout(function () { var t = $("#clsxEditTxt"); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }, 50);
  }
  function msgEditSend(id) {
    var t = $("#clsxEditTxt"); var v = t ? t.value.trim() : "";
    if (!v) { toast("متن پیام خالی است."); return; }
    closeModal();
    api("POST", "/api/class/msgEdit", { sessionId: C.session.id, id: id, text: v }).then(function () { streamPull(true); })
      .catch(function (e) { toast(e.message); });
  }
  function msgDel(id) {
    if (!W.confirm("این پیام برای همه حذف شود؟")) return;
    api("POST", "/api/class/msgDel", { sessionId: C.session.id, id: id }).then(function () { streamPull(true); })
      .catch(function (e) { toast(e.message); });
  }
  var voiceCache = {};
  function playVoice(id) {
    if (!id) return;
    if (voiceCache[id]) { try { voiceCache[id].play(); } catch (e) { } return; }
    api("POST", "/api/class/voiceget", { sessionId: C.session.id, id: id }).then(function (r) {
      if (!r || !r.data) { toast("صدای این پیام در دسترس نیست."); return; }
      var au = new Audio(r.data);
      voiceCache[id] = au;
      au.play().catch(function () { toast("برای پخش، دوباره روی دکمه بزن."); });
    }).catch(function (e) { toast((e && e.message) || "صدا گرفته نشد."); });
  }
  var recState = { rec: null, chunks: [], t0: 0 };
  function toggleRec() {
    if (recState.rec) { stopRec(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !W.MediaRecorder) { toast("مرورگر از ضبط صدا پشتیبانی نمی‌کند."); return; }
    if (!C.session) return;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mr = new MediaRecorder(stream);
      recState.rec = mr; recState.chunks = []; recState.t0 = Date.now();
      mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) recState.chunks.push(ev.data); };
      mr.onstop = function () {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
        var secs = Math.max(1, Math.round((Date.now() - recState.t0) / 1000));
        recState.rec = null;
        var btn = $("#clsxVoiceBtn"); if (btn) { btn.classList.remove("is-rec"); btn.textContent = "🎤"; }
        var blob = new Blob(recState.chunks, { type: mr.mimeType || "audio/webm" });
        if (blob.size > 320000) { toast("پیام صوتی خیلی بلند است؛ کوتاه‌تر ضبط کن."); return; }
        var fr = new FileReader();
        fr.onload = function () {
          api("POST", "/api/class/voice", { sessionId: C.session.id, data: fr.result, secs: secs })
            .then(function () { toast("پیام صوتی فرستاده شد."); streamPull(true); })
            .catch(function (e) { toast(e.message); });
        };
        fr.readAsDataURL(blob);
      };
      mr.start();
      var btn = $("#clsxVoiceBtn"); if (btn) { btn.classList.add("is-rec"); btn.textContent = "⏹"; }
      toast("در حال ضبط… برای پایان دوباره 🎤 را بزن.");
    }).catch(function () { toast("اجازهٔ میکروفون داده نشد."); });
  }
  function stopRec() { try { if (recState.rec && recState.rec.state !== "inactive") recState.rec.stop(); } catch (e) { } }

  function toastOk(msg) { toast(msg); }
  function announceEdit() {
    modal("اعلامیه به کلاس", '<input id="clsxAnnIn" class="clsx-input" type="text" maxlength="200" placeholder="پیام سریع؛ روی صفحهٔ همه ظاهر می‌شود…">' +
      '<div class="flex" style="gap:8px;margin-top:8px;justify-content:flex-end"><button type="button" class="btn btn-primary" data-act="annSend">پخش اعلامیه</button></div>');
    setTimeout(function () { var i = $("#clsxAnnIn"); if (i) i.focus(); }, 50);
  }

  /* ── رویدادها ────────────────────────────────────────────────────── */
  D.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
    if (!el) return;
    var act = el.getAttribute("data-act");
    if (!act) return;
    if (act === "pickRole") { setRole(el.getAttribute("data-role")); paint(); return; }
    if (act === "closeModal") { closeModal(); return; }
    if (act === "leaveRoom") { leaveRoom(false); return; }

    if (act === "teachcode") {
      var inp = $("#clsTeachCode"); var code = inp ? inp.value.trim() : "";
      if (!code) { toast("کد همکاران را وارد کن."); return; }
      var wantRole = rolePick() === "deputy" ? "deputy" : "teacher";
      api("POST", "/api/class/teachcode", { code: code, role: wantRole }).then(function (r) {
        C.teacherOk = true; C.isStaff = true;
        if (C.me) { C.me.teacherOk = true; if (r && r.user) { C.me.role = r.user.role; C.me.roleFa = r.user.roleFa; } }
        toast((wantRole === "deputy" ? "نقش ناظم" : "نقش دبیر") + " فعال شد.");
        loadList().then(function () { paint(); }, function () { paint(); });
      }).catch(function (e2) { toast(e2.message || "کد معلمی درست نیست."); });
      return;
    }
    if (act === "reqcode") {
      api("POST", "/api/class/reqcode", {}).then(function (r) {
        var box = $("#clsReqBox");
        if (box) box.innerHTML = '<div class="clsx-okbox">✓ ' + (r.already ? "درخواست تو ثبت شده و در صف بررسی است." : "درخواست کد ثبت شد؛ مدیر سایت کد را برایت می‌فرستد.") + "</div>";
      }).catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "join") { joinByCode((($("#clsCode") || {}).value || "")); return; }
    if (act === "create") { createClass(); return; }
    if (act === "start") { startClass(el.getAttribute("data-id")); return; }
    if (act === "enter") { enterRoom(el.getAttribute("data-id")); return; }
    if (act === "attendance") { showAttendance(el.getAttribute("data-id")); return; }

    /* از این‌جا به بعد فقط داخل اتاق */
    if (!C.room || !C.session) return;

    if (act === "tab") { setTab(el.getAttribute("data-tab")); return; }
    if (act === "attAll") { C.attAll = !C.attAll; C.sig.att = ""; renderAtt(); return; }
    if (act === "chatMode") { changeChatMode(el.getAttribute("data-mode")); return; }
    if (act === "hand") {
      api("POST", "/api/class/hand", { sessionId: C.session.id, up: el.getAttribute("data-up") === "1" })
        .then(function () { streamPull(true); }).catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "react") {
      api("POST", "/api/class/react", { sessionId: C.session.id, emoji: el.getAttribute("data-emoji") })
        .then(function () { streamPull(true); }).catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "reactClear") {
      api("POST", "/api/class/reactclear", { sessionId: C.session.id })
        .then(function () { streamPull(true); }).catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "pick") {
      api("POST", "/api/class/pick", { sessionId: C.session.id }).then(function (r) {
        if (r.picked) toast("🎯 قرعه به نام " + r.picked.name + " افتاد!");
        streamPull(true);
      }).catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "timer") {
      api("POST", "/api/class/timer", { sessionId: C.session.id, act: el.getAttribute("data-act2") })
        .then(function () { streamPull(true); }).catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "annEdit") { announceEdit(); return; }
    if (act === "annSend") {
      var ai = $("#clsxAnnIn"); var atxt = ai ? ai.value.trim() : "";
      if (!atxt) { toast("متن اعلامیه خالی است."); return; }
      closeModal();
      api("POST", "/api/class/announce", { sessionId: C.session.id, text: atxt }).then(function () { streamPull(true); })
        .catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "annClear") {
      api("POST", "/api/class/announce", { sessionId: C.session.id, text: "" }).then(function () { streamPull(true); })
        .catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "lock") {
      api("POST", "/api/class/lock", { sessionId: C.session.id, locked: el.getAttribute("data-on") === "1" })
        .then(function () { streamPull(true); }).catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "mute") {
      api("POST", "/api/class/mute", { sessionId: C.session.id, uid: el.getAttribute("data-uid"), muted: el.getAttribute("data-on") === "1" })
        .then(function () { streamPull(true); }).catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "kick") {
      var nmk = el.getAttribute("data-name") || "این دانش‌آموز";
      if (!W.confirm(nmk + " از کلاس حذف شود؟")) return;
      api("POST", "/api/class/kick", { sessionId: C.session.id, uid: el.getAttribute("data-uid") })
        .then(function () { toast(nmk + " از کلاس حذف شد."); streamPull(true); }).catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "endClass") {
      if (!W.confirm("کلاس برای همه تمام شود؟")) return;
      api("POST", "/api/class/session/end", { sessionId: C.session.id }).then(function () { onEnded(); })
        .catch(function (e2) { toast(e2.message); });
      return;
    }
    if (act === "saveBoardNow") { saveBoard(true); return; }
    if (act === "insertBoard") { insertBoard(el.getAttribute("data-text") || ""); return; }

    if (act === "wbTool") { C.wb.tool = el.getAttribute("data-tool"); syncWb(); return; }
    if (act === "wbColor") { C.wb.color = el.getAttribute("data-color"); syncWb(); return; }
    if (act === "wbSize") { C.wb.size = +el.getAttribute("data-size") || 4; syncWb(); return; }
    if (act === "wbUndo") { wbOp("undo"); return; }
    if (act === "wbClear") { wbOp("clear", null, "همهٔ شکل‌های وایت‌برد پاک شود؟"); return; }
    if (act === "wbTextSend") { wbTextSend(); return; }

    if (act === "slideAdd") { slideAdd(); return; }
    if (act === "slideNav") { slideOp(el.getAttribute("data-dir") === "next" ? "next" : "prev"); return; }
    if (act === "slideGo") {
      var gi = el.getAttribute("data-idx");
      if (C.can.boss) slideOp("goto", { idx: +gi });
      else { toast("دبیر اسلایدها را جلو می‌برد."); }
      return;
    }
    if (act === "slideDel") { if (W.confirm("این اسلاید حذف شود؟")) slideOp("del", { id: el.getAttribute("data-id") }); return; }

    if (act === "vote") { votePoll(+el.getAttribute("data-idx")); return; }
    if (act === "voteEssay") { voteEssay(); return; }
    if (act === "pollClose") { pollAction("close"); return; }
    if (act === "pollClear") { if (W.confirm("نظرسنجی فعال حذف شود؟")) pollAction("clear"); return; }

    if (act === "groupsCreate") { groupsCreate(); return; }
    if (act === "groupsClear") { groupsClear(); return; }

    if (act === "msgEdit") { msgEdit(el.getAttribute("data-id")); return; }
    if (act === "msgEditSend") { msgEditSend(el.getAttribute("data-id")); return; }
    if (act === "msgDel") { msgDel(el.getAttribute("data-id")); return; }
    if (act === "playVoice") { playVoice(el.getAttribute("data-id")); return; }
    if (act === "voiceRec") { toggleRec(); return; }
    if (act === "aiQuick") { var p = AI_QUICK[el.getAttribute("data-p")]; if (p) aiAsk(p); return; }
  });

  D.addEventListener("change", function (e) {
    var t = e.target; if (!t || !t.id) return;
    if (t.id === "clsxWbOpen") wbOp("open", { open: !!t.checked });
    else if (t.id === "clsxPollKind") pollKindChange();
    else if (t.id === "clsxDmSel") C.dmTo = t.value;
  });
  D.addEventListener("submit", function (e) {
    if (e.target && e.target.id === "clsxPollForm") { e.preventDefault(); pollCreateSubmit(); }
  });
  D.addEventListener("keydown", function (e) {
    if (e.key !== "Enter") return;
    var t = e.target; if (!t) return;
    if (t.id === "clsCode") { e.preventDefault(); joinByCode(t.value); }
    else if (t.id === "clsTeachCode") { e.preventDefault(); var b = $('[data-act="teachcode"]'); if (b) b.click(); }
    else if (t.id === "clsxBoard") { /* newline معمولی */ }
    else if (t.id === "clsxAnnIn") { e.preventDefault(); var s = $('[data-act="annSend"]'); if (s) s.click(); }
    else if (t.id === "clsxMsg" && !e.shiftKey && !e.isComposing) { /* فرم خودش هندل می‌کند */ }
  });

  /* ── ساعت زمان‌سنج ───────────────────────────────────────────────── */
  setInterval(function () {
    if (!C.alive || !C.room || !C.room.timer) return;
    var el = $("#clsxClock"); if (!el) return;
    var tm = C.room.timer;
    var ms = (+tm.base || 0) + (tm.running ? Math.max(0, Date.now() - (+tm.startedAt || Date.now())) : 0);
    var s = Math.floor(ms / 1000), hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    el.textContent = "⏱ " + fa(hh ? (hh + ":" + pad2(mm) + ":" + pad2(ss)) : (pad2(mm) + ":" + pad2(ss)));
    el.classList.toggle("is-run", !!tm.running);
  }, 500);
  setInterval(function () { if (C.alive && C.session && C.tab === "att" && D.activeElement && !D.hidden) { /* شمارش آنلاین هر ۲۰ ثانیه */ } }, 20000);

  /* ── شروع ────────────────────────────────────────────────────────── */
  function init() {
    if (!$("#clsLobby") || !$("#clsRoom")) return;
    api("GET", "/api/class/list").then(function (r) {
      C.me = r.me || null;
      if (!C.me) { paintAuthWall(); return; }
      C.mine = r.mine || []; C.taught = r.taught || []; C.sessions = r.sessions || [];
      C.isStaff = !!r.isStaff; C.teacherOk = !!r.teacherOk || !!(r.me && r.me.teacherOk);
      var qp = {};
      try { qp = new URLSearchParams(W.location.search); } catch (e) { }
      var jc = qp.get("code") || qp.get("join");
      var ss = qp.get("session") || qp.get("s");
      if (ss) { paint(); enterRoom(ss); return; }
      if (jc) { paint(); joinByCode(jc); return; }
      paint();
    }).catch(function () { paintAuthWall(); });
  }

  /* برگشت به تب: همان لحظه دوباره «حاضر» شو تا از فهرست حاضرین نیفتیم */
  D.addEventListener("visibilitychange", function () {
    if (D.hidden || !C.alive || !C.session) return;
    api("POST", "/api/class/ping", { sessionId: C.session.id }).then(function () { streamPull(false); }, function () { });
  });
  W.addEventListener("beforeunload", function () { try { if (W.HKFocus) W.HKFocus.exit(); } catch (e) { } try { rtcCleanup(); } catch (e) { } liveClose(); });
  W.HK = W.HK || {};
  W.HK.Class = {
    state: C, api: api, load: loadList, join: enterRoom, start: startClass,
    leave: leaveRoom, streamPull: streamPull, refresh: streamPull
  };

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", init);
  else init();
})();
