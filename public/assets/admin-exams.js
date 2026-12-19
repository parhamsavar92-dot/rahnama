/* ==========================================================================
   رهنما — مرکز برگزاری آزمون مدرسه در پنل مدیریت  |  assets/admin-exams.js
   --------------------------------------------------------------------------
   • ساخت آزمون با بازهٔ زمانی، مدت پاسخ‌دهی، PDF و سوالات
   • سازندهٔ سوال: چندگزینه‌ای / صحیح-غلط / تشریحی با بارم و کلید
   • تنظیمات: تصادفی‌سازی، نمرهٔ قبولی، کسر نمره، تلاش مجاز، تأخیر
   • فهرست آزمون‌ها + حذف + انتشار
   • نتایج، میانگین، تعداد قبول/رد و تصحیح دستی
   ========================================================================== */
(function () {
  "use strict";
  var D = document;
  function $(s) { return D.querySelector(s); }
  function api(m, p, b) {
    return fetch(p, {
      method: m, credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: b ? JSON.stringify(b) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || ("خطا " + r.status));
        return j;
      });
    });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  function fa(n) { return String(n == null ? "" : n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function fdt(ts) {
    if (!ts) return "—";
    try {
      return new Intl.DateTimeFormat("fa-IR", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
    } catch (e) { return "—"; }
  }
  function toLocalInput(ts) {
    if (!ts) return "";
    var d = new Date(ts), p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function msg(text, ok) {
    var el = $("#exMsg");
    if (!el) return;
    el.textContent = text || "";
    el.style.color = ok ? "#16a34a" : "#dc2626";
  }

  var S = { exams: [], questions: [], pdf: "", pdfName: "", editing: null, examFile: null };

  /* ── بارگذاری PDF برگهٔ آزمون تا ۲۰ مگابایت (قطعه‌قطعه) ──────────────── */
  var UP_CHUNK = 500000;
  function uploadExamPdf(file, examId, onProg) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error("فایلی انتخاب نشده است."));
      if (file.size > 20 * 1024 * 1024) return reject(new Error("حجم PDF بیش از ۲۰ مگابایت است."));
      var rd = new FileReader();
      rd.onerror = function () { reject(new Error("خواندن فایل ممکن نشد.")); };
      rd.onload = function () {
        var durl = String(rd.result || "");
        var b64 = durl.slice(durl.indexOf(",") + 1);
        var total = Math.max(1, Math.ceil(b64.length / UP_CHUNK));
        var id = "exf" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        var i = 0;
        function next() {
          if (i >= total) { resolve({ id: id, name: file.name, size: file.size }); return; }
          var part = b64.slice(i * UP_CHUNK, (i + 1) * UP_CHUNK);
          api("POST", "/api/schoolfile/put", { id: id, index: i, total: total, data: part, name: file.name, size: file.size, kind: "exam", examId: examId || "" })
            .then(function () { i++; if (onProg) onProg(Math.round((i / total) * 100)); next(); })
            .catch(reject);
        }
        next();
      };
      rd.readAsDataURL(file);
    });
  }

  /* ---------------------------------------------------------- کارت سوال */
  function qCard(q0, i) {
    var typeFa = q0.type === "mcq" ? "چندگزینه‌ای" : (q0.type === "tf" ? "صحیح / غلط" : "تشریحی");
    var body = "";
    if (q0.type === "mcq" || q0.type === "tf") {
      var opts = q0.type === "tf" ? ["صحیح", "غلط"] : q0.options;
      body += '<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">';
      opts.forEach(function (o, oi) {
        body += '<div style="display:flex;gap:6px;align-items:center">' +
          '<input type="radio" name="qcorrect-' + i + '" data-qc="' + i + '" data-qi="' + oi + '"' + (+q0.correct === oi ? " checked" : "") + '>' +
          (q0.type === "tf"
            ? '<span style="font-size:12.5px">' + esc(o) + '</span>'
            : '<input class="os-input" data-qo="' + i + '" data-oi="' + oi + '" value="' + esc(o) + '" placeholder="گزینه ' + fa(oi + 1) + '" style="flex:1;padding:6px 9px">') +
          (q0.type === "mcq" && opts.length > 2 ? '<button type="button" class="os-btn os-btn-ghost" data-qdel="' + i + '" data-di="' + oi + '" style="padding:3px 7px;font-size:11px">✕</button>' : '') +
          '</div>';
      });
      body += '</div>';
      if (q0.type === "mcq") body += '<button type="button" class="os-btn os-btn-ghost" data-qaddopt="' + i + '" style="margin-top:6px;font-size:11px;padding:4px 9px">＋ گزینه</button>';
      body += '<small style="font-size:11px;color:var(--muted);display:block;margin-top:4px">گزینهٔ درست را با رادیو انتخاب کن.</small>';
    } else {
      body += '<textarea class="os-input" rows="2" data-qans="' + i + '" placeholder="پاسخ نمونه / راهنمای تصحیح (اختیاری)" style="width:100%;margin-top:8px;resize:vertical;font-size:12.5px">' + esc(q0.explain || "") + '</textarea>';
    }

    return '<div class="ex-q" data-qi-wrap="' + i + '" style="border:1px solid var(--border);border-radius:12px;padding:10px 12px;margin-bottom:8px;background:var(--surface)">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">' +
        '<b style="font-size:12.5px">سوال ' + fa(i + 1) + ' <span style="color:var(--muted);font-weight:600">· ' + typeFa + '</span></b>' +
        '<div style="display:flex;gap:6px;align-items:center">' +
          '<span style="font-size:11px;color:var(--muted)">بارم</span>' +
          '<input class="os-input" type="number" min="0" max="100" step="0.25" value="' + (+q0.score || 1) + '" data-qscore="' + i + '" style="width:60px;padding:4px 6px;font-size:12px">' +
          '<button type="button" class="os-btn os-btn-ghost" data-qrm="' + i + '" style="padding:3px 7px;font-size:11px;color:#dc2626">حذف</button>' +
        '</div>' +
      '</div>' +
      '<textarea class="os-input" rows="2" data-qtext="' + i + '" placeholder="متن سوال…" style="width:100%;resize:vertical;font-size:12.5px">' + esc(q0.text || '') + '</textarea>' +
      body +
    '</div>';
  }

  function paintQuestions() {
    var host = $("#exQList");
    if (!host) return;
    host.innerHTML = S.questions.map(qCard).join("");
    var total = S.questions.reduce(function (a, q0) { return a + (+q0.score || 0); }, 0);
    var cnt = $("#exQCount");
    if (cnt) cnt.textContent = S.questions.length ? "(" + fa(S.questions.length) + " سوال · مجموع بارم " + fa(total) + ")" : "";
    if ($("#exQEmpty")) $("#exQEmpty").hidden = S.questions.length > 0;
  }

  function addQ(type) {
    var n = S.questions.length;
    if (type === "mcq") S.questions.push({ type: "mcq", text: "", options: ["", "", "", ""], correct: 0, score: 1 });
    else if (type === "tf") S.questions.push({ type: "tf", text: "", options: ["صحیح", "غلط"], correct: 0, score: 1 });
    else S.questions.push({ type: "short", text: "", options: [], correct: null, score: 2, explain: "" });
    paintQuestions();
  }

  /* ---------------------------------------------------------- فهرست آزمون */
  function paintList() {
    var host = $("#exList");
    if (!host) return;
    if (!S.exams.length) {
      host.innerHTML = '<div style="color:var(--muted);font-size:12.5px;padding:8px">هنوز آزمونی ساخته نشده است. با دکمهٔ «آزمون جدید» شروع کن.</div>';
      return;
    }
    host.innerHTML = S.exams.map(function (x) {
      var stCol = x.status === "open" ? "#16a34a" : (x.status === "upcoming" ? "#d97706" : "#6b7280");
      var stFa = x.status === "open" ? "در حال برگزاری" : (x.status === "upcoming" ? "شروع نشده" : "پایان‌یافته");
      var typeFa = x.examType === "quiz" ? "آنلاین" : (x.examType === "pdf" ? "PDF" : "ترکیبی");
      return '<div style="border:1px solid var(--border);border-inline-start:4px solid ' + stCol + ';border-radius:12px;padding:11px 13px;margin-bottom:9px;background:var(--surface-2)">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:flex-start">' +
          '<div style="flex:1;min-width:180px">' +
            '<b style="font-size:13.5px">' + esc(x.title) + '</b> ' +
            '<span style="font-size:10.5px;color:' + stCol + ';font-weight:800">● ' + stFa + '</span>' +
            '<div style="font-size:11.5px;color:var(--muted);margin-top:3px;line-height:1.8">' +
              'از ' + fdt(x.startAt) + ' تا ' + fdt(x.endAt) +
              (x.duration ? ' · مدت ' + fa(x.duration) + ' دقیقه' : '') +
              ' · ' + typeFa +
              (x.questionCount ? ' · ' + fa(x.questionCount) + ' سوال' : '') +
              (x.totalScore ? ' · بارم ' + fa(x.totalScore) : '') +
              (x.subject ? ' · ' + esc(x.subject) : '') +
              (x.grade ? ' · پایه ' + fa(x.grade) : '') +
            '</div>' +
          '</div>' +
          '<div style="display:flex;gap:5px;flex-wrap:wrap">' +
            (x.pdf ? '<a class="os-btn os-btn-ghost" href="' + x.pdf + '" target="_blank" rel="noopener" style="font-size:11px;padding:5px 9px">PDF</a>' : '') +
            '<button class="os-btn os-btn-ghost" data-exedit="' + esc(x.id) + '" style="font-size:11px;padding:5px 9px">ویرایش</button>' +
            '<button class="os-btn os-btn-ghost" data-exdel="' + esc(x.id) + '" style="font-size:11px;padding:5px 9px;color:#dc2626">حذف</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join("");
  }

  function paintKpi() {
    var host = $("#exKpi");
    if (!host) return;
    var open = S.exams.filter(function (x) { return x.status === "open"; }).length;
    var soon = S.exams.filter(function (x) { return x.status === "upcoming"; }).length;
    var subs = S.exams.reduce(function (a, x) { return a + (+x.subCount || 0); }, 0);
    host.innerHTML = [
      ["📝", "کل آزمون‌ها", S.exams.length, "#6d5efc"],
      ["🟢", "در حال برگزاری", open, "#16a34a"],
      ["⏳", "شروع‌نشده", soon, "#d97706"],
      ["📥", "پاسخنامه‌های دریافتی", subs, "#0ea5e9"]
    ].map(function (k) {
      return '<div class="adm-card" style="margin:0;padding:12px 14px"><div style="font-size:1.4rem">' + k[0] + '</div>' +
        '<b style="display:block;font-size:1.5rem;color:' + k[3] + '">' + fa(k[2]) + '</b>' +
        '<small style="color:var(--muted);font-size:11.5px">' + k[1] + '</small></div>';
    }).join("");
  }

  function load() {
    return api("GET", "/api/school/exams").then(function (j) {
      S.exams = j.exams || [];
      paintKpi(); paintList();
      var sel = $("#exResultFilter");
      if (sel) {
        var cur = sel.value;
        sel.innerHTML = '<option value="">همهٔ آزمون‌ها</option>' + S.exams.map(function (x) {
          return '<option value="' + esc(x.id) + '">' + esc(x.title) + '</option>';
        }).join("");
        sel.value = cur;
      }
    }).catch(function (e) {
      var host = $("#exList");
      if (host) host.innerHTML = '<div style="color:#dc2626;font-size:12.5px">' + esc(e.message) + '</div>';
    });
  }

  /* ---------------------------------------------------------- فرم */
  function openForm(ex) {
    S.editing = ex || null;
    S.editedPdfFileId = ex ? (ex.pdfFileId || "") : "";
    S.editedPdfName = ex ? (ex.pdfName || "") : "";
    S.questions = ex ? (ex.questions || []).map(function (q0) {
      return { type: q0.type, text: q0.text, options: (q0.options || []).slice(), correct: q0.correct, score: q0.score, explain: q0.explain || "" };
    }) : [];
    S.pdf = ""; S.pdfName = "";

    $("#exFormWrap").hidden = false;
    $("#exFormTitle").textContent = ex ? "ویرایش آزمون: " + ex.title : "ایجاد آزمون جدید";
    $("#exId").value = ex ? ex.id : "";
    $("#exTitle").value = ex ? ex.title : "";
    $("#exType").value = ex ? (ex.examType || "pdf") : "pdf";
    $("#exSubject").value = ex ? (ex.subject || "") : "";
    $("#exGrade").value = ex ? (ex.grade || "") : "8";
    $("#exDuration").value = ex ? (ex.duration || 0) : 30;
    $("#exStart").value = ex ? toLocalInput(ex.startAt) : toLocalInput(Date.now() + 3600000);
    $("#exEnd").value = ex ? toLocalInput(ex.endAt) : toLocalInput(Date.now() + 5400000);
    $("#exDesc").value = ex ? (ex.desc || "") : "";
    $("#exInstructions").value = ex ? (ex.instructions || "") : "";
    if ($("#exShuffle")) $("#exShuffle").checked = !!(ex && ex.shuffle);
    if ($("#exShowResults")) $("#exShowResults").checked = !ex || ex.showResults !== false;
    if ($("#exAllowLate")) $("#exAllowLate").checked = !!(ex && ex.allowLate);
    if ($("#exPass")) $("#exPass").value = ex ? (ex.passScore == null ? 10 : ex.passScore) : 10;
    if ($("#exPdf")) $("#exPdf").value = "";
    S.examFile = null;
    if ($("#exPdfNote")) $("#exPdfNote").textContent = ex && ex.pdfName ? "PDF فعلی: " + ex.pdfName + " (برای جایگزینی فایل جدید انتخاب کن)" : "فایل PDF تا ۲۰ مگابایت";
    msg("");
    paintQuestions();
    $("#exFormWrap").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function closeForm() {
    $("#exFormWrap").hidden = true;
    S.editing = null; S.questions = []; S.pdf = ""; S.pdfName = ""; S.examFile = null;
    if ($("#exQList")) $("#exQList").innerHTML = "";
  }

  function save() {
    var title = ($("#exTitle").value || "").trim();
    if (title.length < 2) { msg("عنوان آزمون را بنویس."); return; }
    var type = $("#exType").value || "pdf";
    // در آزمون‌های بر پایه PDF و مشخصات، نیازی به ثبت سوالات تشریحی نیست
    var sAt = $("#exStart").value, eAt = $("#exEnd").value;
    if (!sAt || !eAt) { msg("زمان شروع و پایان را مشخص کن."); return; }
    if (new Date(eAt) <= new Date(sAt)) { msg("زمان پایان باید بعد از شروع باشد."); return; }

    var btn = $("#exSave");
    if (btn) { btn.disabled = true; btn.textContent = "…"; }
    var payload = {
      id: $("#exId").value || "",
      title: title,
      desc: $("#exDesc").value,
      instructions: $("#exInstructions").value,
      examType: type,
      subject: $("#exSubject").value,
      grade: $("#exGrade").value,
      duration: +$("#exDuration").value || 0,
      startAt: new Date(sAt).toISOString(),
      endAt: new Date(eAt).toISOString(),
      shuffle: $("#exShuffle").checked,
      showResults: $("#exShowResults").checked,
      allowLate: $("#exAllowLate").checked,
      passScore: +$("#exPass").value || 10,
      negativeMark: 0,
      maxAttempts: 1,
      questions: S.questions
    };
    if (S.pdf) { payload.pdf = S.pdf; payload.pdfName = S.pdfName; }
    if (payload.pdfFileId === undefined && S.editedPdfFileId) { payload.examFileId = S.editedPdfFileId; payload.pdfName = S.editedPdfName || ""; }

    var pre = S.examFile
      ? uploadExamPdf(S.examFile, payload.id || "", function (pc) { var n = $("#exPdfNote"); if (n) n.textContent = "در حال بارگذاری PDF: " + fa(pc) + "٪"; }).then(function (f) {
          payload.examFileId = f.id; payload.pdfName = f.name;
        })
      : Promise.resolve();

    pre.then(function () {
      return api("POST", "/api/school/exams/save", payload);
    }).then(function (j) {
      msg("✓ آزمون ذخیره شد (" + fa(j.questions || 0) + " سوال).", true);
      closeForm();
      load();
      loadResults();
    }).catch(function (e) { msg(e.message); })
      .then(function () { if (btn) { btn.disabled = false; btn.textContent = "💾 ذخیرهٔ آزمون"; } });
  }

  /* ---------------------------------------------------------- نتایج */
  function loadResults() {
    var sel = $("#exResultFilter");
    var q = sel && sel.value ? "?exam=" + encodeURIComponent(sel.value) : "";
    api("GET", "/api/school/exams/results" + q).then(function (j) {
      var stats = $("#exResultsStats");
      if (stats) {
        stats.innerHTML = [
          ["دریافتی", j.total, "#0ea5e9"],
          ["تصحیح‌شده", j.graded, "#16a34a"],
          ["در انتظار", j.pending, "#d97706"],
          ["میانگین", j.avg, "#6d5efc"],
          ["قبول", j.passed, "#16a34a"],
          ["رد", j.failed, "#dc2626"]
        ].map(function (k) {
          return '<span style="font-size:12px;background:var(--surface-2);border:1px solid var(--border);border-radius:9px;padding:5px 10px">' +
            k[0] + ': <b style="color:' + k[2] + '">' + fa(k[1]) + '</b></span>';
        }).join("");
      }
      var host = $("#exResultsTable");
      if (!host) return;
      var rows = j.rows || [];
      if (!rows.length) {
        host.innerHTML = '<div style="color:var(--muted);font-size:12.5px;padding:8px">هنوز پاسخنامه‌ای برای نمایش نیست.</div>';
        return;
      }
      host.innerHTML = '<table class="os-table" style="width:100%;font-size:12.5px">' +
        '<thead><tr><th>دانش‌آموز</th><th>آزمون</th><th>پایه</th><th>شروع</th><th>پایان/ارسال</th><th>پاسخنامه</th><th>درصد خودکار</th><th>نمره</th><th>وضعیت</th><th>تصحیح</th></tr></thead><tbody>' +
        rows.map(function (r) {
          var dlCell = "—";
          if (r.answerFileId) {
            dlCell = '<a class="os-btn os-btn-ghost" style="font-size:11px;padding:3px 8px;text-decoration:none" target="_blank" rel="noopener" href="/api/schoolfile/raw?id=' + encodeURIComponent(r.answerFileId) + '&dl=1" title="دانلود پاسخنامهٔ ' + esc(r.name) + '">⬇ دانلود پاسخنامه — ' + esc(r.name) + '</a>' +
              (r.answerFileSize ? ' <small style="color:var(--muted)">' + fa(Math.max(1, Math.round(r.answerFileSize / 1024))) + ' KB</small>' : '');
          } else if (r.photos) {
            dlCell = '<span style="color:var(--muted)">' + fa(r.photos) + ' عکس</span>';
          }
          return '<tr><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.examTitle) + '</td><td>' + fa(r.grade || "—") + '</td>' +
            '<td>' + (r.startedAt ? fdt(r.startedAt) : '—') + '</td>' +
            '<td>' + (r.at ? fdt(r.at) : '—') + '</td>' +
            '<td>' + dlCell + '</td>' +
            '<td>' + (r.percent == null ? '—' : fa(r.percent) + '٪') + '</td>' +
            '<td><b>' + (r.score == null ? '—' : fa(r.score)) + '</b></td>' +
            '<td>' + (r.pendingManual ? '<span style="color:#d97706">در انتظار تصحیح</span>' : '<span style="color:#16a34a">تصحیح‌شده</span>') + '</td>' +
            '<td><button class="os-btn os-btn-ghost" data-exgrade="' + esc(r.id) + '" data-exscore="' + (r.score == null ? '' : r.score) + '" style="font-size:11px;padding:3px 8px">ثبت نمره</button></td></tr>';
        }).join("") + '</tbody></table>';
    }).catch(function (e) {
      var host = $("#exResultsTable");
      if (host) host.innerHTML = '<div style="color:#dc2626;font-size:12.5px">' + esc(e.message) + '</div>';
    });
  }

  /* ---------------------------------------------------------- رویدادها */
  function boot() {
    if ($("#exNew")) $("#exNew").onclick = function () { openForm(null); };
    if ($("#exReload")) $("#exReload").onclick = function () { load(); loadResults(); };
    if ($("#exCancel")) $("#exCancel").onclick = closeForm;
    if ($("#exSave")) $("#exSave").onclick = save;
    if ($("#exAddMcq")) $("#exAddMcq").onclick = function () { addQ("mcq"); };
    if ($("#exAddTf")) $("#exAddTf").onclick = function () { addQ("tf"); };
    if ($("#exAddShort")) $("#exAddShort").onclick = function () { addQ("short"); };
    if ($("#exResultsReload")) $("#exResultsReload").onclick = loadResults;
    if ($("#exResultFilter")) $("#exResultFilter").onchange = loadResults;

    /* PDF به Base64 */
    if ($("#exPdf")) {
      $("#exPdf").onchange = function () {
        var f = this.files && this.files[0];
        if (!f) return;
        if (f.size > 20 * 1024 * 1024) { msg("حجم PDF بیش از ۲۰ مگابایت است."); this.value = ""; return; }
        if (f.type && f.type !== "application/pdf" && !/\.pdf$/i.test(f.name || "")) { msg("فقط فایل PDF پذیرفته می‌شود."); this.value = ""; return; }
        S.pdf = ""; S.pdfName = f.name; S.examFile = f;
        if ($("#exPdfNote")) $("#exPdfNote").textContent = "✓ " + f.name + " (" + fa(Math.max(1, Math.round(f.size / 1024))) + " کیلوبایت) — هنگام ذخیره بارگذاری می‌شود";
        msg("");
      };
    }

    /* ویرایش و حذف از فهرست */
    D.addEventListener("click", function (e) {
      var ed = e.target.closest("[data-exedit]");
      if (ed) {
        var id = ed.getAttribute("data-exedit");
        var ex = S.exams.filter(function (x) { return x.id === id; })[0];
        if (ex) openForm(ex);
        return;
      }
      var dl = e.target.closest("[data-exdel]");
      if (dl) {
        var did = dl.getAttribute("data-exdel");
        if (!confirm("این آزمون و همهٔ پاسخنامه‌هایش حذف شود؟")) return;
        api("POST", "/api/school/exams/delete", { id: did }).then(function () { load(); loadResults(); })
          .catch(function (err) { alert(err.message); });
        return;
      }
      var gd = e.target.closest("[data-exgrade]");
      if (gd) {
        var sid = gd.getAttribute("data-exgrade");
        var cur = gd.getAttribute("data-exscore");
        var v = prompt("نمره از ۲۰ را وارد کن (خالی = پاک کردن):", cur || "");
        if (v === null) return;
        var num = v === "" ? null : Math.max(0, Math.min(20, parseFloat(v)));
        if (num !== null && isNaN(num)) { alert("نمرهٔ نامعتبر"); return; }
        api("POST", "/api/school/subs/review", { id: sid, score: num, comment: "" })
          .then(function () { loadResults(); })
          .catch(function (err) { alert(err.message); });
        return;
      }
    });

    /* ورودی‌های سازندهٔ سوال */
    D.addEventListener("input", function (e) {
      var t = e.target;
      var qi;
      if (t.hasAttribute && t.hasAttribute("data-qtext")) {
        qi = +t.getAttribute("data-qtext");
        if (S.questions[qi]) S.questions[qi].text = t.value;
      } else if (t.hasAttribute && t.hasAttribute("data-qscore")) {
        qi = +t.getAttribute("data-qscore");
        if (S.questions[qi]) S.questions[qi].score = +t.value || 0;
      } else if (t.hasAttribute && t.hasAttribute("data-qo")) {
        qi = +t.getAttribute("data-qo");
        var oi = +t.getAttribute("data-oi");
        if (S.questions[qi] && S.questions[qi].options) S.questions[qi].options[oi] = t.value;
      } else if (t.hasAttribute && t.hasAttribute("data-qans")) {
        qi = +t.getAttribute("data-qans");
        if (S.questions[qi]) S.questions[qi].explain = t.value;
      }
    });

    D.addEventListener("change", function (e) {
      var t = e.target;
      if (t.hasAttribute && t.hasAttribute("data-qc")) {
        var qi = +t.getAttribute("data-qc");
        if (S.questions[qi]) S.questions[qi].correct = +t.getAttribute("data-qi");
      }
    });

    D.addEventListener("click", function (e) {
      var rm = e.target.closest("[data-qrm]");
      if (rm) {
        S.questions.splice(+rm.getAttribute("data-qrm"), 1);
        paintQuestions();
        return;
      }
      var add = e.target.closest("[data-qaddopt]");
      if (add) {
        var i = +add.getAttribute("data-qaddopt");
        if (S.questions[i] && S.questions[i].options.length < 8) {
          S.questions[i].options.push("");
          paintQuestions();
        }
        return;
      }
      var delo = e.target.closest("[data-qdel]");
      if (delo) {
        var qi2 = +delo.getAttribute("data-qdel");
        var oi2 = +delo.getAttribute("data-di");
        if (S.questions[qi2] && S.questions[qi2].options.length > 2) {
          S.questions[qi2].options.splice(oi2, 1);
          if (S.questions[qi2].correct >= S.questions[qi2].options.length) S.questions[qi2].correct = 0;
          paintQuestions();
        }
      }
    });

    /* بارگذاری هنگام ورود به تب */
    D.addEventListener("click", function (e) {
      var nav = e.target.closest("[data-nav]");
      if (nav && nav.getAttribute("data-nav") === "exams") {
        setTimeout(function () { load(); loadResults(); }, 50);
      }
    });
    if ((location.hash || "").replace("#", "") === "exams") {
      setTimeout(function () { load(); loadResults(); }, 120);
    }
    if ($("#exList")) load();
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();
