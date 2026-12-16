/* رهنما — مرکز تنظیمات مستقل
   همهٔ گزینه‌ها از APIهای موجود سایت استفاده می‌کنند و در localStorage همین دستگاه می‌مانند. */
(function () {
  "use strict";
  var W = window, D = document, root;
  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(v) { return String(v == null ? "" : v).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function esc(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function read(k, d) { try { var v = W.localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function write(k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function oplGet(k, d) { try { return W.OPL && W.OPL.get ? (W.OPL.get(k) == null ? d : W.OPL.get(k)) : read("rahnama.plus.v1", {})[k] == null ? d : read("rahnama.plus.v1", {})[k]; } catch (e) { return d; } }
  function oplSet(k, v) { try { if (W.OPL && W.OPL.set) W.OPL.set(k, v); else { var o = read("rahnama.plus.v1", {}); o[k] = v; write("rahnama.plus.v1", o); } } catch (e) { } }
  function toast(msg, good) {
    var t = $("#shToast");
    if (!t) { t = D.createElement("div"); t.id = "shToast"; t.className = "sh-toast"; D.body.appendChild(t); }
    t.textContent = msg; t.classList.toggle("good", good !== false); t.classList.add("on");
    clearTimeout(t._timer); t._timer = setTimeout(function () { t.classList.remove("on"); }, 2600);
  }
  function closePanels() { $$(".sh-navbtn").forEach(function (b) { b.classList.remove("on"); }); $$(".sh-pane").forEach(function (p) { p.hidden = true; }); }
  function panel(id) { closePanels(); var b = $("[data-sh-tab='" + id + "']"); var p = $("[data-sh-pane='" + id + "']"); if (b) b.classList.add("on"); if (p) p.hidden = false; }
  function opt(k, d) { return oplGet(k, d); }
  function check(k, label, hint) { var on = !!opt(k, false); return '<div class="sh-row"><div class="sh-lbl"><b>' + label + '</b><small>' + hint + '</small></div><label class="sh-sw"><input type="checkbox" data-sh-opl="' + k + '"' + (on ? " checked" : "") + '><i aria-hidden="true"></i></label></div>'; }
  function range(k, label, hint, min, max, step, suffix) { var v = +opt(k, min); return '<div class="sh-row"><div class="sh-lbl"><b>' + label + '</b><small data-sh-label="' + k + '">' + hint + "</small></div><div class=\"sh-ctl\"><input type=\"range\" min=\"" + min + "\" max=\"" + max + "\" step=\"" + step + "\" value=\"" + v + '\" data-sh-opl="' + k + '" data-sh-suffix="' + (suffix || "") + '"><span class="sh-val" data-sh-val="' + k + '">' + fa(v) + " " + (suffix || "") + "</span></div></div>"; }
  function select(k, label, hint, options) { var v = opt(k, options[0][0]); return '<div class="sh-row"><div class="sh-lbl"><b>' + label + '</b><small>' + hint + '</small></div><select data-sh-opl="' + k + '">' + options.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(v) === String(x[0]) ? " selected" : "") + '>' + esc(x[1]) + "</option>"; }).join("") + "</select></div>"; }
  function btn(text, action, cls) { return '<button type="button" class="sh-btn' + (cls ? " " + cls : "") + '" data-sh-action="' + action + '">' + text + "</button>"; }
  function nav(id, icon, title, sub, section) { return (section ? '<div class="sh-nav-sec">' + section + "</div>" : "") + '<button type="button" class="sh-navbtn" data-sh-tab="' + id + '"><span class="sh-navic">' + icon + '</span><span class="sh-navtxt"><b>' + title + '</b><small>' + sub + "</small></span></button>"; }
  function pane(id, title, intro, body) { return '<section class="sh-pane" data-sh-pane="' + id + '" hidden><div class="sh-pane-head"><h3>' + title + '</h3><p>' + intro + "</p></div>" + body + "</section>"; }
  function r15() { return W.rhnTheme && W.rhnTheme.state ? W.rhnTheme : null; }
  function r15state() { var t = r15(); return t ? t.state() : { accent: "ocean", mode: "light", density: "comfortable", radius: "round", fs: "1" }; }
  function palette() {
    var p = [{ id: "ink", c: "#111827", n: "مشکی" }, { id: "ocean", c: "#2563eb", n: "اقیانوسی" }, { id: "teal", c: "#0f766e", n: "فیروزه‌ای" }, { id: "emerald", c: "#047857", n: "زمردی" }, { id: "amber", c: "#b45309", n: "کهربایی" }, { id: "rose", c: "#be123c", n: "گلبهی" }, { id: "indigo", c: "#3730a3", n: "نیلی" }];
    var active = r15state().accent;
    return '<div class="sh-row"><div class="sh-lbl"><b>رنگ اصلی سایت</b><small>رنگ انتخابی روی همهٔ صفحه‌ها اعمال می‌شود.</small></div><div class="sh-swatches">' + p.map(function (x) { return '<button type="button" class="sh-sw-btn" title="' + x.n + '" aria-label="' + x.n + '" aria-pressed="' + (active === x.id) + '" style="background:' + x.c + '" data-sh-accent="' + x.id + '"></button>'; }).join("") + "</div></div>";
  }
  function r15row(key, label, hint, options, curOverride) {
    var cur = curOverride != null ? String(curOverride) : String(r15state()[key]);
    return '<div class="sh-row"><div class="sh-lbl"><b>' + label + '</b><small>' + hint + '</small></div><select data-sh-r15="' + key + '">' + options.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(cur) === String(x[0]) ? " selected" : "") + '>' + esc(x[1]) + "</option>"; }).join("") + "</select></div>";
  }
  function applyOpl(k, v) { oplSet(k, v); paintValues(); }
  function paintValues() {
    $$('[data-sh-opl]').forEach(function (e) { var k = e.getAttribute("data-sh-opl"); var v = opt(k, e.type === "checkbox" ? false : e.value); if (e.type === "checkbox") e.checked = !!v; else e.value = v; var out = $('[data-sh-val="' + k + '"]'); if (out) out.textContent = fa(v) + " " + (e.getAttribute("data-sh-suffix") || ""); });
  }
  function exportData() {
    var out = {};
    try { for (var i = 0; i < W.localStorage.length; i++) { var k = W.localStorage.key(i); if (/^(g8:|rhn:|r15:|rahnama\.plus|os:)/.test(k)) out[k] = W.localStorage.getItem(k); } } catch (e) { }
    var a = D.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" })); a.download = "rahnama-settings-" + new Date().toISOString().slice(0, 10) + ".json"; D.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast("فایل پشتیبان تنظیمات ساخته شد.");
  }
  function clearKeys(re) { try { var keys = []; for (var i = 0; i < W.localStorage.length; i++) { var k = W.localStorage.key(i); if (re.test(k)) keys.push(k); } keys.forEach(function (k) { W.localStorage.removeItem(k); }); } catch (e) { } }
  function me() { try { return W.HK && W.HK.auth && W.HK.auth.me ? W.HK.auth.me() : null; } catch (e) { return null; } }
  function api(path, options) { return fetch(path, Object.assign({ credentials: "same-origin", headers: { "Content-Type": "application/json" } }, options || {})).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && (j.error || j.message)) || "خطا"); return j; }); }); }
  function when(v) { try { return fa(new Date(v).toLocaleDateString("fa-IR")) + " · " + fa(new Date(v).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })); } catch (e) { return "—"; } }
  function renderProfile() {
    var u = me();
    if (!u) return '<div class="sh-note warn">برای دیدن اطلاعات حساب، ابتدا از بخش <a href="profile.html">حساب من</a> وارد شو.</div>';
    return '<div class="sh-profile"><span class="av">' + esc((u.name || "؟").trim().charAt(0)) + '</span><div><b>' + esc(u.name || "کاربر") + '</b><small>' + esc(u.email || "") + ' · ' + esc(u.roleFa || u.role || "دانش‌آموز") + '</small></div></div><div class="sh-actions"><a class="sh-btn primary" href="profile.html">ویرایش پروفایل</a><a class="sh-btn" href="panel.html">پنل من</a></div>';
  }
  function renderNotes(items) { if (!items || !items.length) return '<div class="sh-empty">اعلان تازه‌ای وجود ندارد.</div>'; return items.map(function (n) { return '<article class="sh-noteitem' + (n.read ? "" : " unread") + '"><span class="ic">' + (n.level === "ok" ? "✓" : n.level === "danger" ? "×" : "i") + '</span><div><b>' + esc(n.title || "اعلان") + '</b>' + (n.body ? '<p>' + esc(n.body) + "</p>" : "") + '<time>' + when(n.t) + (n.byName ? " · " + esc(n.byName) : "") + "</time></div></article>"; }).join(""); }
  var lastNotes = [];
  function loadNotifications() {
    var el = $("#shNotifications"); if (!el) return;
    el.innerHTML = '<div class="sh-empty">در حال بارگذاری اعلان‌ها…</div>';
    api("/api/notify").then(function (j) {
      lastNotes = (j && j.items) || [];
      el.innerHTML = renderNotes(lastNotes);
      var c = $("#shNotifyCount"); if (c) c.textContent = j.unread ? fa(j.unread) + " خوانده‌نشده" : "همه خوانده شده";
    }).catch(function () { el.innerHTML = '<div class="sh-note warn">اعلان‌ها فعلاً در دسترس نیستند؛ بعداً دوباره تلاش کن.</div>'; });
  }
  function render() {
    root.innerHTML = '<div class="sh-head"><div class="sh-head-txt"><span class="sh-eyebrow">مرکز کنترل رهنما</span><h2>تنظیمات پیشرفته و مستقل</h2><p>هر بخش جداگانه کار می‌کند؛ تغییرها را همان لحظه ببین و هر وقت خواستی بازنشانی کن.</p></div><div class="sh-head-tools"><label class="sh-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path></svg><input id="shSearch" type="search" placeholder="جست‌وجوی پنل‌ها" aria-label="جست‌وجوی پنل‌ها"></label><span class="sh-count" id="shCount">۹ پنل</span></div></div><div class="sh-layout"><nav class="sh-nav" aria-label="پنل‌های تنظیمات">' + nav("appearance", "◉", "ظاهر و رنگ", "پوسته، رنگ و چگالی", "شخصی‌سازی") + nav("reading", "Aa", "خوانایی", "متن، قلم و تمرکز") + nav("study", "◷", "مطالعه", "پومودورو و پیشرفت", "مطالعه") + nav("access", "✓", "دسترس‌پذیری", "حرکت و دسترسی") + nav("layout", "▦", "چیدمان", "عرض و نوارهای صفحه") + nav("language", "文", "زبان", "فارسی، English، العربية", "سایت") + nav("alerts", "◌", "اعلان‌ها", "پیام‌های مالک و به‌روزرسانی") + nav("account", "●", "حساب و داده", "پروفایل و پشتیبان") + nav("help", "?", "راهنما", "میان‌برها و بازنشانی") + '<div class="sh-noresult" id="shNoResult" hidden>پنلی با این جست‌وجو پیدا نشد.</div></nav><div class="sh-panes">' +
      pane("appearance", "ظاهر و رنگ", "ظاهر سایت را به سلیقهٔ خودت تنظیم کن.", palette() + r15row("mode", "حالت رنگ", "روشن، تیره یا کاغذی برای همهٔ صفحه‌ها", [["light", "روشن"], ["dark", "تیره"], ["sepia", "کاغذی"]], D.body.classList.contains("hk-sepia") ? "sepia" : null) + r15row("density", "چگالی صفحه", "فاصلهٔ کارت‌ها و بخش‌ها", [["comfortable", "راحت"], ["compact", "فشرده"]]) + r15row("radius", "گوشهٔ کارت‌ها", "تیز، نرم یا گرد", [["sharp", "تیز"], ["round", "گرد"], ["soft", "نرم"]]) + r15row("fs", "اندازهٔ متن سایت", "کوچک، معمولی یا بزرگ", [["0.94", "کوچک"], ["1", "معمولی"], ["1.08", "بزرگ"]]) + '<div class="sh-actions">' + btn("استودیوی ظاهر", "themeStudio", "primary") + btn("بازنشانی ظاهر", "resetAppearance", "danger") + "</div>") +
      pane("reading", "خوانایی و تمرکز", "اندازه و حالت متن را برای مطالعهٔ طولانی کنترل کن.", range("fsize", "اندازهٔ متن", "", 90, 130, 5, "٪") + range("lineh", "فاصلهٔ خطوط", "", 140, 220, 10, "٪") + check("simplefont", "قلم ساده", "قلم سیستم برای خوانایی بیشتر") + select("contrast", "کنتراست", "برای نور زیاد یا پروژکتور", [["none", "معمولی"], ["high", "بالا"]]) + check("bionic", "خواندن بایونیک", "آغاز واژه‌ها پررنگ می‌شود.") + check("focusmode", "حالت تمرکز", "حاشیه‌های مزاحم پنهان می‌شوند.") + '<div class="sh-actions">' + btn("اعمال حالت آرام", "calmPreset", "primary") + "</div>") +
      pane("study", "مطالعه و زمان", "ابزارهای مطالعه را برای برنامهٔ روزانه‌ات تنظیم کن.", check("dock", "نوار ابزار مطالعه", "تایمر، ذخیره و ابزارهای مطالعه را نشان بده.") + check("pomo", "تایمر پومودورو", "جلسه‌های تمرکز و استراحت.") + range("pomoWork", "مدت تمرکز", "", 10, 60, 5, "دقیقه") + range("pomoBreak", "مدت استراحت", "", 3, 20, 1, "دقیقه") + range("goal", "هدف روزانه", "", 15, 240, 15, "دقیقه") + range("autoscroll", "پیمایش خودکار", "صفر یعنی خاموش", 0, 5, 1, "سطح") + check("bookmark", "ذخیرهٔ صفحهٔ جاری", "صفحهٔ درس را برای ادامه نگه می‌دارد.") + '<div class="sh-actions">' + btn("باز کردن ابزار مطالعه", "studyTools", "primary") + "</div>") +
      pane("access", "دسترس‌پذیری", "حرکت، کنتراست و ابزارهای کمکی را کنترل کن.", select("speed", "سرعت حرکت‌ها", "بدون حرکت یا سریع‌تر", [["instant", "فوری"], ["fast", "سریع"], ["normal", "معمولی"], ["slow", "آرام"]]) + check("cursor", "نشانگر بزرگ", "مکان‌نمای درشت‌تر و واضح‌تر.") + check("underline", "خط زیر پیوندها", "پیوندها راحت‌تر دیده می‌شوند.") + check("notrans", "حذف شفافیت و بلور", "برای دستگاه‌های ضعیف یا چشم حساس.") + check("keyhelp", "راهنمای میان‌برها", "راهنمای کلیدهای سریع فعال باشد.") + '<div class="sh-actions">' + btn("باز کردن راهنما", "showHelp", "primary") + "</div>") +
      pane("layout", "چیدمان صفحه", "بخش‌های صفحه و اندازهٔ فضای مطالعه را مدیریت کن.", check("wide", "عرض پهن", "در نمایشگرهای بزرگ محتوا گسترده‌تر شود.") + check("stickyheader", "نوار بالای چسبان", "منو هنگام اسکرول بماند.") + check("bignav", "دکمه‌های بزرگ", "هدف لمس برای گوشی بزرگ‌تر شود.") + check("warm", "پردهٔ گرم شبانه", "نور گرم ملایم روی صفحه.") + check("hideheader", "پنهان‌کردن نوار بالا", "برای مطالعهٔ بدون حواس‌پرتی.") + check("hidefooter", "پنهان‌کردن پانویس", "پانویس صفحه نشان داده نشود.") + check("hidedock", "پنهان‌کردن نوار پایین", "نوار ابزار شناور بسته بماند.") + '<div class="sh-actions">' + btn("حالت مطالعهٔ خلوت", "quietLayout", "primary") + "</div>") +
      pane("language", "زبان سایت", "زبان رابط را انتخاب کن؛ انتخابت در همهٔ صفحه‌ها می‌ماند.", '<div class="sh-row"><div class="sh-lbl"><b>زبان رابط</b><small>ترجمهٔ متن‌های ثابت سایت</small></div><select id="shLanguage"><option value="fa">فارسی</option><option value="en">English</option><option value="ar">العربية</option></select></div><div class="sh-note">ترجمهٔ برخی متن‌های پویای درس ممکن است به اتصال اینترنت نیاز داشته باشد.</div><div class="sh-actions">' + btn("اعمال زبان", "language", "primary") + "</div>") +
      pane("alerts", "مرکز اعلان‌ها", "پیام‌های مالک، به‌روزرسانی‌ها و اعلان‌های حساب را اینجا ببین.", '<div class="sh-actions"><span class="sh-pill info" id="shNotifyCount">در حال بررسی…</span>' + btn("تازه‌سازی", "refreshAlerts") + btn("خواندن همه", "readAlerts") + '</div><div id="shNotifications"><div class="sh-empty">یک پنل را باز کن تا اعلان‌ها بارگذاری شوند.</div></div>') +
      pane("account", "حساب و داده‌ها", "حساب، پشتیبان و داده‌های ذخیره‌شده روی این دستگاه.", '<div data-sh-profile>' + renderProfile() + "</div>" + '<div class="sh-actions">' + btn("ساخت پشتیبان", "backup", "primary") + btn("پاک‌کردن تاریخچهٔ جست‌وجو", "clearSearch", "danger") + btn("پاک‌کردن جای مطالعه", "clearPosition", "danger") + "</div><div class=\"sh-note\">پشتیبان شامل تنظیمات و داده‌های محلی سایت است؛ رمز عبور هیچ‌وقت در آن ذخیره نمی‌شود.</div>") +
      pane("help", "راهنما و بازنشانی", "میان‌برهای سریع و راه‌های برگشت به حالت استاندارد.", '<div class="sh-kv"><b>جست‌وجوی سراسری</b><span class="sh-kbd">Ctrl K</span></div><div class="sh-kv"><b>دستیار</b><span class="sh-kbd">Alt K</span></div><div class="sh-kv"><b>مشاوره</b><span class="sh-kbd">Alt I</span></div><div class="sh-kv"><b>استودیوی ظاهر</b><span class="sh-kbd">Shift T</span></div><div class="sh-actions"><a class="sh-btn" href="faq.html">پرسش‌های پرتکرار</a>' + btn("بازنشانی گزینه‌های مطالعه", "resetOptions", "danger") + btn("بازنشانی همهٔ تنظیمات", "resetAll", "danger") + "</div><p class=\"sh-note warn\">بازنشانی همه برگشت‌پذیر نیست؛ فقط تنظیمات همین دستگاه پاک می‌شود و حساب کاربری حذف نمی‌شود.</p>") + "</div></div>";
    panel("appearance"); bind(); paintValues();
  }
  function bind() {
    $$('[data-sh-tab]').forEach(function (b) { b.addEventListener("click", function () { panel(b.getAttribute("data-sh-tab")); if (b.getAttribute("data-sh-tab") === "alerts") loadNotifications(); }); });
    var q = $("#shSearch");
    if (q) q.addEventListener("input", function () { var v = q.value.trim().toLowerCase(), shown = 0; $$('[data-sh-tab]').forEach(function (b) { var ok = !v || b.textContent.toLowerCase().indexOf(v) > -1; b.hidden = !ok; if (ok) shown++; }); var no = $("#shNoResult"); if (no) no.hidden = shown > 0; var c = $("#shCount"); if (c) c.textContent = fa(shown) + " پنل"; });
    $$('[data-sh-opl]').forEach(function (e) { var ev = e.type === "range" ? "input" : "change"; e.addEventListener(ev, function () { var v = e.type === "checkbox" ? e.checked : e.value; if (e.type === "range") v = +v; applyOpl(e.getAttribute("data-sh-opl"), v); }); });
    $$('[data-sh-r15]').forEach(function (s) { s.addEventListener("change", function () { var k = s.getAttribute("data-sh-r15"), v = s.value, T = r15(); try { if (k === "mode" && v === "sepia") { if (T && T.mode) T.mode("light"); D.body.classList.add("hk-sepia"); W.localStorage.setItem("g8:ui:sepia", "true"); } else if (k === "mode" && T && T.mode) { D.body.classList.remove("hk-sepia"); W.localStorage.setItem("g8:ui:sepia", "false"); T.mode(v); } else if (k === "density" && T && T.density) T.density(v); else if (k === "radius" && T && T.radius) T.radius(v); else if (k === "fs" && T && T.fs) T.fs(v); else { W.localStorage.setItem("r15:" + k + ".v2", v); } } catch (e) { } toast("ظاهر ذخیره شد."); }); });
    $$('[data-sh-accent]').forEach(function (b) { b.addEventListener("click", function () { var v = b.getAttribute("data-sh-accent"); if (W.rhnTheme && W.rhnTheme.set) W.rhnTheme.set(v); else D.documentElement.setAttribute("data-accent", v); $$('[data-sh-accent]').forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); toast("رنگ سایت ذخیره شد."); }); });
    $$('[data-sh-action]').forEach(function (b) { b.addEventListener("click", function () { action(b.getAttribute("data-sh-action")); }); });
  }
  function action(a) {
    if (a === "themeStudio") return W.rhnTheme && W.rhnTheme.open ? W.rhnTheme.open() : toast("استودیوی ظاهر در حال بارگذاری است.", false);
    if (a === "studyTools") return (W.location.href = "study-tools.html");
    if (a === "showHelp") return (W.location.href = "faq.html");
    if (a === "refreshAlerts") return loadNotifications();
    if (a === "readAlerts") { var ids = (lastNotes || []).filter(function (n) { return !n.read && n.id; }).map(function (n) { return n.id; }); if (!ids.length) { toast("اعلان خوانده‌نشده‌ای نیست."); return; } return api("/api/notify/read", { method: "POST", body: JSON.stringify({ ids: ids }) }).then(function () { toast("همه خوانده شد."); try { if (W.OS && W.OS.loadNotes) W.OS.loadNotes(); } catch (e) { } loadNotifications(); }).catch(function () { toast("اعلان‌ها فعلاً در دسترس نیستند.", false); }); }
    if (a === "backup") return exportData();
    if (a === "clearSearch") { clearKeys(/^(g8:qhist:|r6:ai:hist)/); return toast("تاریخچهٔ جست‌وجو پاک شد."); }
    if (a === "clearPosition") { clearKeys(/^g8:(pos:|lessonPos)/); return toast("جای مطالعه پاک شد."); }
    if (a === "resetOptions") { if (!confirm("گزینه‌های مطالعه بازنشانی شوند؟")) return; try { W.localStorage.removeItem("rahnama.plus.v1"); } catch (e) { } return W.location.reload(); }
    if (a === "resetAppearance") { var T = r15(); if (T && T.reset) { T.reset(); toast("ظاهر به حالت پیش‌فرض برگشت."); return W.location.reload(); } try { ["accent", "mode", "density", "radius", "fs"].forEach(function (k) { W.localStorage.removeItem("r15:" + k + ".v2"); }); } catch (e) { } return W.location.reload(); }
    if (a === "calmPreset") { oplSet("speed", "instant"); oplSet("fadein", false); oplSet("lift", false); oplSet("bg", "cream"); oplSet("beep", false); paintValues(); return toast("حالت آرام اعمال شد."); }
    if (a === "quietLayout") { oplSet("wide", false); oplSet("hideheader", true); oplSet("hidefooter", true); oplSet("hidedock", true); paintValues(); return toast("حالت مطالعهٔ خلوت اعمال شد."); }
    if (a === "language") { var l = $("#shLanguage"); if (l && W.rhnLang && W.rhnLang.set) return W.rhnLang.set(l.value); return toast("ابزار زبان هنوز آماده نیست.", false); }
    if (a === "resetAll") { if (!confirm("همهٔ تنظیمات این دستگاه پاک شود؟")) return; clearKeys(/^(g8:|rhn:|r15:|rahnama\.plus|os:)/); return W.location.reload(); }
  }
  function init() {
    root = $("#settingsHub"); if (!root) return;
    render();
    var syncProfile = function () { var host = $("[data-sh-profile]", root); if (host) host.innerHTML = renderProfile(); };
    W.addEventListener("hk:auth", function () { syncProfile(); panel($(".sh-navbtn.on") ? $(".sh-navbtn.on").getAttribute("data-sh-tab") : "appearance"); });
    var setLang = function () { var l = $("#shLanguage"); if (l && W.rhnLang && W.rhnLang.get) { try { l.value = W.rhnLang.get(); } catch (e) { } } };
    setLang(); var tries = 0; var tm = setInterval(function () { setLang(); if (W.rhnLang || ++tries > 20) clearInterval(tm); }, 400);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", init); else init();
})();
