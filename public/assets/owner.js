/* ==========================================================================
   رهنما — پنل مالک (owner.js)
   --------------------------------------------------------------------------
   مالک سایت از این‌جا محتوای درسی می‌سازد و در بخش «جزوه» منتشر می‌کند:
   چسباندن متن، بارگذاری فایل، ساخت پیش‌نویس، انتشار، ویرایش، حذف، ورود گروهی،
   آمار، و تنظیمات سریع سایت.
   ========================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function el(tag, cls, html) { var e = D.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  var SUBJECTS = {
    "7": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "آموزش قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["thinking", "تفکر و سبک زندگی"]],
    "8": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "آموزش قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["thinking", "تفکر و سبک زندگی"]],
    "9": [["math", "ریاضی"], ["science", "علوم تجربی"], ["farsi", "فارسی"], ["negaresh", "نگارش و انشا"], ["arabic", "عربی"], ["english", "زبان انگلیسی"], ["social", "مطالعات اجتماعی"], ["religion", "پیام‌های آسمان"], ["quran", "آموزش قرآن"], ["tech", "کار و فناوری"], ["art", "فرهنگ و هنر"], ["defa", "آمادگی دفاعی"]]
  };
  var KINDS = [["jozve", "جزوهٔ کامل"], ["notes", "نکته‌های کلیدی"], ["cheatsheet", "مرور شب امتحان"], ["exam", "نمونه‌سؤال"]];

  var ME = null, STATS = null, LIST = [], EDIT_ID = "";
  var bookIndex = {};      /* key → chapter list، از lessons-g*.json */

  /* ---------------- شبکه ---------------- */
  function api(path, opts) {
    opts = opts || {};
    var init = { credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" } };
    if (opts.method) init.method = opts.method;
    if (opts.body) init.body = JSON.stringify(opts.body);
    return fetch(path + (opts.q ? "?" + new URLSearchParams(opts.q) : ""), init).then(function (r) {
      return r.json().catch(function () { return { error: "پاسخ نامعتبر از سرور" }; });
    });
  }
  function say(kind, text) {
    var box = $("#owMsg");
    if (!box) return;
    box.className = "ow-msg " + kind;
    box.textContent = text;
    if (kind === "good") setTimeout(function () { if (box.textContent === text) box.className = "ow-msg"; }, 6000);
  }

  /* ---------------- کمکی‌های فرم ---------------- */
  function fillBooks(grade, keep) {
    var sel = $("#fBook"); if (!sel) return;
    var list = SUBJECTS[String(grade)] || [];
    sel.innerHTML = '<option value="">— انتخاب کتاب —</option>' + list.map(function (s) {
      return '<option value="' + s[0] + '">' + esc(s[1]) + "</option>";
    }).join("");
    if (keep) sel.value = keep;
  }
  function fillChapters() {
    var g = $("#fGrade").value, bk = $("#fBook").value, dl = $("#fChapList");
    if (!dl) return;
    var arr = (bookIndex[g] && bookIndex[g][bk]) || [];
    dl.innerHTML = arr.map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join("");
  }
  function loadIndex(g) {
    if (bookIndex[g]) return Promise.resolve();
    return fetch("assets/lessons-g" + g + ".json", { cache: "force-cache" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var m = {};
        (j.books || []).forEach(function (b) { m[b.key] = (b.chapters || []).map(function (c) { return c.s; }); });
        bookIndex[g] = m;
      }).catch(function () { bookIndex[g] = {}; });
  }

  /* ---------------- خواندن فایل ---------------- */
  var EXT_KIND = { txt: "text", md: "md", markdown: "md", html: "html", htm: "html", json: "json", csv: "text" };
  function readFile(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onerror = function () { rej(new Error("فایل خوانده نشد.")); };
      fr.onload = function () {
        var name = file.name || "file.txt";
        var ext = (name.split(".").pop() || "").toLowerCase();
        res({ name: name, ext: ext, size: file.size, text: String(fr.result || "") });
      };
      fr.readAsText(file, "utf-8");
    });
  }
  function applyFile(f) {
    var fmt = EXT_KIND[f.ext] || "text";
    if (fmt === "json") return importJson(f.text);
    $("#fFormat").value = fmt === "json" ? "text" : fmt;
    $("#fBody").value = f.text.slice(0, 200000);
    if (!$("#fTitle").value) {
      var base = f.name.replace(/\.[^.]+$/, "");
      $("#fTitle").value = base.slice(0, 130);
    }
    if (!$("#fSummary").value) $("#fSummary").value = f.text.replace(/[#*`>\-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
    $("#fFiles").value = "";
    attach({ name: f.name, mime: fmt === "html" ? "text/html" : "text/plain", size: f.size });
    paintPreview(); paintCount();
    say("good", "فایل «" + f.name + "» خوانده شد (" + fa(Math.round(f.size / 1024)) + " کیلوبایت).");
  }

  var ATT = [];
  function attach(f) { ATT.push(f); paintAtt(); }
  function paintAtt() {
    var box = $("#owAtt"); if (!box) return;
    if (!ATT.length) { box.innerHTML = ""; return; }
    box.innerHTML = ATT.map(function (f, i) {
      return '<span class="ow-tag">' + esc(f.name) + " · " + fa(Math.round((f.size || 0) / 1024)) + "KB " +
        '<a href="#" data-attdel="' + i + '" title="حذف پیوست" style="font-weight:900;text-decoration:none;margin-inline-start:4px">×</a></span>';
    }).join(" ");
  }

  /* ---------------- پیش‌نمایش و شمارنده ---------------- */
  function paintCount() {
    var t = String($("#fBody").value || "");
    var words = t.trim() ? t.trim().split(/\s+/).length : 0;
    var box = $("#owCount");
    if (box) box.textContent = fa(t.length) + " نویسه · " + fa(words) + " واژه · حدود " + fa(Math.max(1, Math.round(t.length / 900))) + " دقیقه مطالعه";
  }
  function paintPreview() {
    var p = $("#owPrev"); if (!p) return;
    var t = $("#fTitle").value.trim() || "بدون عنوان";
    var g = $("#fGrade").value, bk = $("#fBook").value, kind = $("#fKind").value;
    var chap = $("#fChapter").value, les = $("#fLesson").value;
    var subj = "";
    (SUBJECTS[g] || []).forEach(function (s) { if (s[0] === bk) subj = s[1]; });
    var kf = ""; KINDS.forEach(function (k) { if (k[0] === kind) kf = k[1]; });
    var tags = $("#fTags").value.split(/[،,]/).map(function (x) { return x.trim(); }).filter(Boolean);
    var body = String($("#fBody").value || "");
    var fmt = $("#fFormat").value;
    var shown = fmt === "html"
      ? body.replace(/<script[\s\S]*?<\/script>/gi, "")
      : esc(body);
    p.innerHTML = "<h4>" + esc(t) + "</h4>" +
      '<div class="ow-meta">پایهٔ ' + esc({ "7": "هفتم", "8": "هشتم", "9": "نهم" }[g] || g) +
      (subj ? " · " + esc(subj) : "") + " · " + esc(kf) +
      (chap ? " · فصل: " + esc(chap) : "") + (les ? " · " + esc(les) : "") +
      '<br>حدود ' + fa(Math.max(1, Math.round(body.length / 900))) + " دقیقه مطالعه · " + fa(body.length) + " نویسه</div>" +
      (tags.length ? tags.map(function (x) { return '<span class="ow-tag">' + esc(x) + "</span>"; }).join("") + "<br>" : "") +
      '<div class="ow-body">' + (shown || '<span style="color:var(--muted)">هنوز متنی وارد نشده است…</span>') + "</div>";
  }

  /* ---------------- جمع‌آوری فرم ---------------- */
  function collect() {
    return {
      id: EDIT_ID || undefined,
      title: $("#fTitle").value.trim(),
      subject: (SUBJECTS[$("#fGrade").value] || []).filter(function (s) { return s[0] === $("#fBook").value; }).map(function (s) { return s[1]; })[0] || "",
      grade: $("#fGrade").value,
      book: $("#fBook").value,
      chapter: $("#fChapter").value.trim(),
      lesson: $("#fLesson").value.trim(),
      kind: $("#fKind").value,
      format: $("#fFormat").value,
      body: $("#fBody").value,
      summary: $("#fSummary").value.trim(),
      tags: $("#fTags").value.split(/[،,]/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 8),
      min: +$("#fMin").value || 0,
      files: ATT,
      published: $("#fPublish").getAttribute("aria-pressed") === "true"
    };
  }
  function fillForm(it) {
    EDIT_ID = it.id || "";
    $("#fTitle").value = it.title || "";
    $("#fGrade").value = it.grade || "8";
    fillBooks(it.grade || "8", it.book || "");
    loadIndex(it.grade || "8").then(fillChapters);
    $("#fChapter").value = it.chapter || "";
    $("#fLesson").value = it.lesson || "";
    $("#fKind").value = it.kind || "jozve";
    $("#fFormat").value = it.format || "text";
    $("#fBody").value = it.body || "";
    $("#fSummary").value = it.summary || "";
    $("#fTags").value = (it.tags || []).join("، ");
    $("#fMin").value = it.min || "";
    ATT = (it.files || []).slice(); paintAtt();
    $("#fPublish").setAttribute("aria-pressed", it.published ? "true" : "false");
    $("#owEditHint").textContent = EDIT_ID ? "در حال ویرایش: " + it.title : "";
    $("#owSave").textContent = EDIT_ID ? "ذخیرهٔ تغییرات" : "ذخیرهٔ جزوه";
    paintPreview(); paintCount();
    window.scrollTo({ top: $("#owTabs").offsetTop - 90, behavior: "smooth" });
  }
  function resetForm() {
    EDIT_ID = ""; ATT = [];
    ["fTitle", "fBody", "fSummary", "fTags", "fChapter", "fLesson", "fMin"].forEach(function (id) { $("#" + id).value = ""; });
    $("#fFormat").value = "text"; $("#fKind").value = "jozve";
    $("#fPublish").setAttribute("aria-pressed", "false");
    $("#owEditHint").textContent = "";
    $("#owSave").textContent = "ذخیرهٔ جزوه";
    paintAtt(); paintPreview(); paintCount();
  }

  /* ---------------- زبانه‌ها ---------------- */
  function tab(name) {
    if (!name || !D.querySelector('.ow-pane[data-pane="' + name + '"]')) name = "compose";
    $$(".ow-tab").forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-tab") === name ? "true" : "false"); });
    $$(".ow-pane").forEach(function (p) { p.setAttribute("data-on", p.getAttribute("data-pane") === name ? "1" : "0"); });
    try { history.replaceState(null, "", "#" + name); } catch (e) { }
    if (name === "library") loadList();
    if (name === "insights") loadStats();
    if (name === "tools") loadOpts();
  }

  /* ---------------- کتابخانه ---------------- */
  function loadList() {
    var q = { grade: $("#lGrade").value, kind: $("#lKind").value, q: $("#lSearch").value.trim() };
    Object.keys(q).forEach(function (k) { if (!q[k]) delete q[k]; });
    $("#owListBox").innerHTML = '<div class="ow-empty">در حال بارگذاری…</div>';
    api("/api/library/list", { q: q }).then(function (j) {
      if (!j.ok) { $("#owListBox").innerHTML = '<div class="ow-empty">' + esc(j.error || "خطا") + "</div>"; return; }
      LIST = j.items || [];
      paintList(j);
    });
  }
  function paintList(j) {
    var box = $("#owListBox");
    if (!LIST.length) { box.innerHTML = '<div class="ow-empty">هنوز جزوه‌ای ثبت نشده است. از زبانهٔ «ساخت جزوه» شروع کن — یا از «تنظیمات سریع» دو نمونهٔ آماده بساز.</div>'; return; }
    box.innerHTML = LIST.map(function (it) {
      return '<div class="ow-item"><div><h4>' + esc(it.title) +
        ' <span class="ow-pill ' + (it.published ? "live" : "draft") + '">' + (it.published ? "منتشرشده" : "پیش‌نویس") + "</span></h4>" +
        '<div class="ow-meta"><b>' + esc(it.kindFa) + "</b> · پایهٔ " + esc({ "7": "هفتم", "8": "هشتم", "9": "نهم" }[it.grade] || it.grade) +
        (it.subject ? " · " + esc(it.subject) : "") + (it.chapter ? " · فصل: " + esc(it.chapter) : "") +
        (it.lesson ? " · " + esc(it.lesson) : "") +
        "<br>" + fa(it.chars) + " نویسه · حدود " + fa(it.min) + " دقیقه · " + fa(it.views) + " بازدید · به‌روزرسانی " + esc(String(it.updatedAt || "").slice(0, 16).replace("T", " ")) + "</div></div>" +
        '<div class="ow-item-acts">' +
        '<button class="ow-btn sm" data-act="edit" data-id="' + it.id + '">ویرایش</button>' +
        '<button class="ow-btn sm ' + (it.published ? "" : "ok") + '" data-act="pub" data-id="' + it.id + '">' + (it.published ? "پیش‌نویس کن" : "منتشر کن") + "</button>" +
        '<a class="ow-btn sm" href="library.html?id=' + it.id + '" target="_blank" rel="noopener">نمایش</a>' +
        '<button class="ow-btn sm danger" data-act="del" data-id="' + it.id + '">حذف</button>' +
        "</div></div>";
    }).join("") + '<div class="ow-msg info">' + fa(j.total) + " مورد یافت شد · " + fa(j.published) + " مورد منتشرشده در سایت</div>";
  }
  function findItem(id) { return LIST.filter(function (x) { return x.id === id; })[0]; }

  /* ---------------- آمار ---------------- */
  function loadStats() {
    var box = $("#owStatBox"); if (!box) return;
    api("/api/library/stats").then(function (j) {
      if (!j.ok) { box.innerHTML = '<div class="ow-empty">' + esc(j.error || "خطا") + "</div>"; return; }
      STATS = j;
      var byKind = Object.keys(j.byKind || {}).map(function (k) {
        return '<div class="ow-opt"><div class="t"><b>' + esc(k) + "</b><span>" + fa(j.byKind[k]) + " مورد</span></div></div>";
      }).join("") || '<div class="ow-empty">—</div>';
      var byGrade = ["7", "8", "9"].map(function (g) {
        return '<div class="ow-opt"><div class="t"><b>پایهٔ ' + esc({ "7": "هفتم", "8": "هشتم", "9": "نهم" }[g]) + "</b><span>" + fa(j.byGrade[g] || 0) + " مورد</span></div></div>";
      }).join("");
      box.innerHTML =
        '<div class="ow-kpis">' +
        '<div class="ow-kpi"><b>' + fa(j.total) + "</b><span>کل جزوه‌ها</span></div>" +
        '<div class="ow-kpi"><b>' + fa(j.published) + "</b><span>منتشرشده</span></div>" +
        '<div class="ow-kpi"><b>' + fa(j.drafts) + "</b><span>پیش‌نویس</span></div>" +
        '<div class="ow-kpi"><b>' + fa(j.views) + "</b><span>بازدید</span></div>" +
        '<div class="ow-kpi"><b>' + fa(Math.round(j.chars / 1000)) + "هزار</b><span>نویسه</span></div>" +
        '<div class="ow-kpi"><b>' + fa(j.cap) + "</b><span>سقف ظرفیت</span></div>" +
        "</div>" +
        '<div class="ow-grid" style="margin-top:14px"><div class="ow-card"><h3>بر پایهٔ نوع</h3><div class="ow-opts">' + byKind + "</div></div>" +
        '<div class="ow-card"><h3>بر پایهٔ پایهٔ تحصیلی</h3><div class="ow-opts">' + byGrade + "</div></div></div>";
    });
  }

  /* ---------------- ورود گروهی ---------------- */
  function importJson(text) {
    var j;
    try { j = JSON.parse(text); } catch (e) { say("bad", "JSON نامعتبر است: " + e.message); return Promise.resolve(); }
    var items = j instanceof Array ? j : (j.items instanceof Array ? j.items : [j]);
    return api("/api/library/import", { method: "POST", body: { items: items } }).then(function (r) {
      if (!r.ok) { say("bad", r.error || "ورود انجام نشد."); return; }
      say("good", fa(r.added) + " جزوه وارد شد." + (r.errors && r.errors.length ? " خطاها: " + r.errors.join(" | ") : ""));
      loadList(); loadStats();
    });
  }

  /* ---------------- تنظیمات سریع ---------------- */
  var OPTS = [
    ["registrationOpen", "ثبت‌نام کاربران", "اگر خاموش باشد، هیچ حساب تازه‌ای ساخته نمی‌شود."],
    ["maintenance", "حالت تعمیر سایت", "همهٔ بازدیدکننده‌ها پیام تعمیر می‌بینند."],
    ["aiEnabled", "دستیار هوشمند", "پرسش‌وپاسخ هوش مصنوعی برای دانش‌آموزها."],
    ["consultEnabled", "مشاورهٔ آنلاین", "درخواست مشاورهٔ درسی از دبیران."]
  ];
  function loadOpts() {
    var box = $("#owOptBox"); if (!box) return;
    api("/api/site/status").then(function (j) {
      var s = (j && j.settings) || {};
      box.innerHTML = OPTS.map(function (o) {
        var on = o[0] === "maintenance" ? !!s.maintenance : s[o[0]] !== false;
        return '<div class="ow-opt"><div class="t"><b>' + esc(o[1]) + "</b><span>" + esc(o[2]) + "</span></div>" +
          '<button class="ow-sw" data-opt="' + o[0] + '" aria-pressed="' + (on ? "true" : "false") + '" aria-label="' + esc(o[1]) + '"></button></div>';
      }).join("");
    });
  }
  function setOpt(key, on) {
    /* سرور کلیدها را مستقیم روی settings می‌نشاند: { registrationOpen: false } */
    var b = {}; b[key] = on;
    api("/api/admin/settings", { method: "POST", body: b }).then(function (r) {
      if (r && r.settings) { say("good", "ذخیره شد."); }
      else { say("bad", (r && r.error) || "ذخیره نشد."); loadOpts(); }
    }).catch(function () { say("bad", "ارتباط با سرور برقرار نشد."); });
  }

  /* ---------------- آغاز ---------------- */
  function start() {
    api("/api/auth/me").then(function (j) {
      ME = (j && j.user) || null;
      var boss = !!(ME && (ME.isOwner || ME.role === "owner" || ME.role === "admin"));
      $("#owGate").hidden = boss;
      $("#owMain").hidden = !boss;
      if (!boss) {
        $("#owGateMsg").innerHTML = ME
          ? "این صفحه فقط برای <b>مالک سایت</b> و <b>مدیرها</b> است. نقش فعلی شما: <b>" + esc(ME.roleFa || ME.role || "—") + "</b>."
          : "برای ورود به پنل مالک باید نخست <b>وارد حساب</b> شوی.";
        return;
      }
      $("#owWho").textContent = (ME.name || ME.email) + " — " + (ME.isOwner || ME.role === "owner" ? "مالک سایت" : "مدیر");

      fillBooks("8");
      loadIndex("8").then(fillChapters);
      paintPreview(); paintCount(); loadOpts(); loadStats();

      /* زبانه‌ها */
      $$(".ow-tab").forEach(function (b) {
        b.addEventListener("click", function () { tab(b.getAttribute("data-tab")); });
      });
      /* زبانه از نشانی صفحه هم قابل اشتراک است: owner.html#library */
      var h = String(location.hash || "").replace("#", "");
      if (h && D.querySelector('.ow-pane[data-pane="' + h + '"]')) tab(h);
      W.addEventListener("hashchange", function () {
        var k = String(location.hash || "").replace("#", "");
        if (k && D.querySelector('.ow-pane[data-pane="' + k + '"]')) tab(k);
      });
      /* فرم */
      ["fTitle", "fChapter", "fLesson", "fSummary", "fTags"].forEach(function (id) {
        $("#" + id).addEventListener("input", paintPreview);
      });
      $("#fBody").addEventListener("input", function () { paintPreview(); paintCount(); });
      ["fKind", "fFormat"].forEach(function (id) { $("#" + id).addEventListener("change", paintPreview); });
      $("#fGrade").addEventListener("change", function () { fillBooks($("#fGrade").value); loadIndex($("#fGrade").value).then(fillChapters); paintPreview(); });
      $("#fBook").addEventListener("change", function () { fillChapters(); paintPreview(); });
      $("#fPublish").addEventListener("click", function () {
        var on = this.getAttribute("aria-pressed") === "true";
        this.setAttribute("aria-pressed", on ? "false" : "true");
      });
      $("#owSave").addEventListener("click", function () {
        var payload = collect();
        if (!payload.title) { say("bad", "عنوان را وارد کن."); return; }
        if (!payload.body.trim()) { say("bad", "متن جزوه خالی است."); return; }
        var btn = this; btn.disabled = true;
        api("/api/library/save", { method: "POST", body: payload }).then(function (r) {
          btn.disabled = false;
          if (!r.ok) { say("bad", r.error || "ذخیره نشد."); return; }
          say("good", "جزوه ذخیره شد" + (r.item && r.item.published ? " و روی سایت منتشر شد." : " (پیش‌نویس)."));
          resetForm(); loadList(); loadStats();
        }).catch(function () { btn.disabled = false; say("bad", "ارتباط با سرور برقرار نشد."); });
      });
      $("#owReset").addEventListener("click", function () { resetForm(); say("info", "فرم پاک شد."); });
      $("#owTpl").addEventListener("click", function () {
        $("#fBody").value = "## خلاصهٔ فصل\n- \n\n## نکته‌های کلیدی\n۱) \n۲) \n۳) \n\n## قاعده‌ها و فرمول‌ها\n- \n\n## اشتباه‌های رایج\n! \n\n## پرسش و پاسخ\nپ) \nج) ";
        paintPreview(); paintCount(); say("info", "قالب آماده درج شد؛ جاهای خالی را پر کن.");
      });
      /* فایل */
      var drop = $("#owDrop"), fi = $("#owFile");
      drop.addEventListener("click", function () { fi.click(); });
      fi.addEventListener("change", function () { if (fi.files[0]) readFile(fi.files[0]).then(applyFile).catch(function (e) { say("bad", e.message); }); });
      ["dragenter", "dragover"].forEach(function (ev) {
        drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); });
      });
      ["dragleave", "drop"].forEach(function (ev) {
        drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("over"); });
      });
      drop.addEventListener("drop", function (e) {
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) readFile(f).then(applyFile).catch(function (er) { say("bad", er.message); });
      });
      $("#owAtt").addEventListener("click", function (e) {
        var a = e.target.closest("[data-attdel]"); if (!a) return;
        e.preventDefault(); ATT.splice(+a.getAttribute("data-attdel"), 1); paintAtt();
      });
      /* کتابخانه */
      $("#lSearch").addEventListener("input", debounce(loadList, 320));
      $("#lGrade").addEventListener("change", loadList);
      $("#lKind").addEventListener("change", loadList);
      $("#owListBox").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]"); if (!b) return;
        var id = b.getAttribute("data-id"), act = b.getAttribute("data-act");
        if (act === "edit") {
          api("/api/library/get", { q: { id: id } }).then(function (r) {
            if (!r.ok) { say("bad", r.error || "خطا"); return; }
            tab("compose"); fillForm(r.item);
          });
        } else if (act === "pub") {
          api("/api/library/publish", { method: "POST", body: { id: id } }).then(function (r) {
            if (!r.ok) { say("bad", r.error || "خطا"); return; }
            say("good", r.item.published ? "منتشر شد." : "به پیش‌نویس برگشت.");
            loadList(); loadStats();
          });
        } else if (act === "del") {
          if (!W.confirm("این جزوه برای همیشه حذف شود؟")) return;
          api("/api/library/delete", { method: "POST", body: { id: id } }).then(function (r) {
            if (!r.ok) { say("bad", r.error || "خطا"); return; }
            say("good", "حذف شد."); loadList(); loadStats();
          });
        }
      });
      /* ورود گروهی */
      $("#owImpRun").addEventListener("click", function () {
        var t = $("#owImpText").value.trim();
        if (!t) { say("bad", "چیزی برای ورود نیست."); return; }
        importJson(t);
      });
      $("#owImpFile").addEventListener("change", function () {
        var f = this.files[0]; if (!f) return;
        readFile(f).then(function (x) { $("#owImpText").value = x.text; importJson(x.text); });
      });
      $("#owImpDemo").addEventListener("click", function () {
        $("#owImpText").value = JSON.stringify([
          { title: "جزوهٔ نمونه — ریاضی هشتم، فصل ۱", grade: "8", book: "math", subject: "ریاضی", chapter: "عددهای صحیح و گویا", lesson: "درس ۱", kind: "jozve", format: "md", summary: "نمونهٔ ساختار ورودی گروهی.", tags: ["نمونه"], body: "## خلاصه\nمتن جزوه این‌جا…\n\n## نکته‌ها\n۱) …\n۲) …", published: false }
        ], null, 2);
      });
      /* تنظیمات */
      $("#owOptBox").addEventListener("click", function (e) {
        var b = e.target.closest("[data-opt]"); if (!b) return;
        var on = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", on ? "true" : "false");
        setOpt(b.getAttribute("data-opt"), on);
      });
      function seedDemo() {
        api("/api/library/seed-demo", { method: "POST", body: {} }).then(function (r) {
          if (!r.ok) { say("bad", r.error || "خطا"); return; }
          say("good", fa(r.added) + " نمونهٔ آماده ساخته شد."); loadList(); loadStats();
        });
      }
      ["#owSeed", "#owSeed2"].forEach(function (sel) {
        var el2 = $(sel);
        if (el2) el2.addEventListener("click", seedDemo);
      });
    }).catch(function () {
      $("#owGate").hidden = false;
      $("#owGateMsg").textContent = "ارتباط با سرور برقرار نشد.";
    });
  }

  function debounce(fn, ms) { var t; return function () { clearTimeout(t); var a = arguments, s = this; t = setTimeout(function () { fn.apply(s, a); }, ms); }; }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
