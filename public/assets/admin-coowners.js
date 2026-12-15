/* ==========================================================================
   رهنما — تب‌های «مالکان همکار»، «انضباط و مبصر» و «استودیوی دبیر» در admin.html
   assets/admin-coowners.js
   ========================================================================== */
(function () {
  "use strict";
  var D = document;
  function $(s) { return D.querySelector(s); }
  function api(p, o) {
    return fetch(p, Object.assign({
      credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json" }
    }, o || {})).then(function (r) {
      return r.json().catch(function () { return { error: "پاسخ نامعتبر سرور" }; });
    });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function fa(n) { return String(n == null ? "" : n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; }); }
  function fdate(ts) {
    if (!ts) return "—";
    try { return new Date(ts).toLocaleDateString("fa-IR", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }); }
    catch (e) { return "—"; }
  }

  /* ------------------- مالکان همکار ------------------- */
  function loadCoOwners() {
    var host = $("#admCoList");
    if (!host) return;
    api("/api/admin/co-owners").then(function (j) {
      if (j && j.error) {
        host.innerHTML = '<div style="color:var(--muted);font-size:12.5px">' + esc(j.error) + '</div>';
        return;
      }
      var owners = j.owners || [];
      var root = j.rootOwnerEmail || "";
      if (!owners.length && root) {
        owners = [{ name: "مالک ارشد مؤسس", email: root, root: true, createdAt: 0 }];
        (j.coOwners || []).forEach(function (e) { owners.push({ name: "مالک همکار", email: e, root: false, createdAt: 0 }); });
      }
      owners.sort(function (a, b) { return (b.root ? 1 : 0) - (a.root ? 1 : 0); });
      host.innerHTML = owners.map(function (o) {
        var isRoot = !!o.root;
        return '<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border:1px solid var(--border);border-radius:14px;background:var(--surface-2);margin-bottom:8px">' +
          '<div style="display:flex;align-items:center;gap:12px">' +
            '<span style="width:40px;height:40px;border-radius:13px;display:grid;place-items:center;color:#fff;font-weight:900;' +
              'background:linear-gradient(140deg,' + (isRoot ? '#6d5efc,#4f46e5' : '#f59e0b,#ea580c') + ')">♛</span>' +
            '<div>' +
              '<b style="font-size:13.5px">' + esc(o.name || "بدون نام") + '</b> ' +
              (isRoot ? '<span class="adm-pill owner" style="background:#6d5efc;color:#fff">مالک ارشد</span>' : '<span class="adm-pill owner" style="background:#f59e0b;color:#fff">مالک همکار</span>') +
              '<div style="font-size:11px;color:var(--muted);margin-top:2px;direction:ltr;text-align:right">' + esc(o.email) + '</div>' +
            '</div>' +
          '</div>' +
          '<div>' +
            (isRoot ? '<span class="chip" style="font-size:10px">غیرقابل عزل</span>'
                    : '<button class="os-btn os-btn-ghost" style="color:#ef4444;font-size:11px" data-rm-co="' + esc(o.email) + '">عزل مالک</button>') +
          '</div>' +
        '</div>';
      }).join("");

      Array.prototype.slice.call(host.querySelectorAll("[data-rm-co]")).forEach(function (btn) {
        btn.onclick = function () {
          var em = btn.getAttribute("data-rm-co");
          if (!confirm("آیا دسترسی مالکیت «" + em + "» لغو شود؟")) return;
          api("/api/admin/co-owners", { method: "DELETE", body: JSON.stringify({ email: em }) })
            .then(function (res) {
              if (res && res.error) alert(res.error);
              else loadCoOwners();
            });
        };
      });
    });

    var pbox = $("#admCoPerms");
    if (pbox) {
      pbox.innerHTML = [
        ["👑 اختیارات برابر", "مالک همکار دقیقاً همان دسترسی کامل به پنل‌های مدیریت، ساخت جزوه و تنظیمات را دارد."],
        ["🔒 ایمنی کامل", "مالک ارشد مؤسس حذف‌شدنی نیست و ساختار چندمالکه در حافظهٔ پایدار نگهداری می‌شود."],
        ["⚡ تغییر آنی", "افزودن و عزل مالک همکار بدون نیاز به ری‌استارت سرور و بلافاصله اعمال می‌شود."]
      ].map(function (it) {
        return '<div class="adm-card" style="margin:0;padding:12px 14px"><b>' + it[0] + '</b><p style="font-size:11.5px;color:var(--muted);margin:4px 0 0;line-height:1.8">' + it[1] + '</p></div>';
      }).join("");
    }
  }

  function addCoOwner() {
    var em = ($("#admCoEmail") && $("#admCoEmail").value || "").trim().toLowerCase();
    var nm = ($("#admCoName") && $("#admCoName").value || "").trim();
    var msg = $("#admCoMsg");
    if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(em)) {
      if (msg) { msg.textContent = "ایمیل نامعتبر است."; msg.style.color = "#ef4444"; }
      return;
    }
    var btn = $("#admCoAdd");
    if (btn) { btn.disabled = true; btn.textContent = "…"; }
    api("/api/admin/co-owners", { method: "POST", body: JSON.stringify({ email: em, name: nm }) })
      .then(function (j) {
        if (j && j.error) {
          if (msg) { msg.textContent = j.error; msg.style.color = "#ef4444"; }
          return;
        }
        if (msg) { msg.textContent = "✓ مالک همکار «" + em + "» اضافه شد."; msg.style.color = "#22c55e"; }
        if ($("#admCoEmail")) $("#admCoEmail").value = "";
        if ($("#admCoName")) $("#admCoName").value = "";
        loadCoOwners();
      })
      .catch(function () {
        if (msg) { msg.textContent = "افزودن ناموفق بود."; msg.style.color = "#ef4444"; }
      })
      .then(function () { if (btn) { btn.disabled = false; btn.textContent = "♛ افزودن مالک همکار"; } });
  }

  /* ------------------- انضباط و مبصر ------------------- */
  function loadDiscipline() {
    var host = $("#admDiscList");
    if (!host) return;
    api("/api/mobser/discipline/list").then(function (j) {
      var cards = (j && j.cards) || [];
      if (!cards.length) {
        host.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:12px">هنوز کارت انضباطی صادر نشده است.</div>';
        return;
      }
      host.innerHTML = cards.map(function (c) {
        var col = c.type === "green" ? "#22c55e" : (c.type === "yellow" ? "#f59e0b" : "#ef4444");
        var label = c.type === "green" ? "⭐ کارت سبز (تشویق)" : (c.type === "yellow" ? "⚠️ کارت زرد (تذکر)" : "⛔ کارت قرمز (اخطار)");
        return '<div style="border-inline-start:4px solid ' + col + ';padding:8px 12px;background:var(--surface-2);border-radius:10px;margin-bottom:8px;font-size:12.5px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center">' +
            '<b>' + esc(c.studentName) + '</b>' +
            '<span style="color:' + col + ';font-weight:800;font-size:11px">' + label + ' (' + (c.score > 0 ? '+' : '') + fa(c.score) + ' نمره)</span>' +
          '</div>' +
          '<div style="margin:4px 0 2px;font-weight:700">' + esc(c.title) + '</div>' +
          (c.reason ? '<div style="color:var(--muted);font-size:11.5px">' + esc(c.reason) + '</div>' : '') +
          '<div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--muted);margin-top:4px">' +
            '<span>ثبت‌کننده: ' + esc(c.issuerName || "ناظم") + ' · ' + fdate(c.createdAt) + '</span>' +
            '<button class="os-btn os-btn-ghost" style="padding:2px 6px;font-size:10px" data-del-disc="' + esc(c.id) + '">حذف</button>' +
          '</div>' +
        '</div>';
      }).join("");

      Array.prototype.slice.call(host.querySelectorAll("[data-del-disc]")).forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute("data-del-disc");
          if (!confirm("این کارت انضباطی حذف شود؟")) return;
          api("/api/mobser/discipline/delete", { method: "POST", body: JSON.stringify({ id: id }) })
            .then(function () { loadDiscipline(); });
        };
      });
    });

    var aHost = $("#admAttendanceList");
    if (aHost) {
      api("/api/mobser/attendance/list").then(function (j) {
        var logs = (j && j.logs) || [];
        if (!logs.length) {
          aHost.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:8px">هنوز گزارش حضور و غیابی ثبت نشده است.</div>';
          return;
        }
        aHost.innerHTML = '<table class="os-table"><thead><tr><th>تاریخ</th><th>کلاس</th><th>ثبت‌کننده</th><th>حاضر</th><th>غایب</th><th>تاخیر</th><th>زمان ثبت</th></tr></thead><tbody>' +
          logs.map(function (l) {
            var s = l.summary || {};
            return '<tr><td><b>' + esc(l.date) + '</b></td><td>' + esc(l.className) + '</td><td>' + esc(l.issuerName) + '</td>' +
              '<td><span style="color:#22c55e;font-weight:800">' + fa(s.present || 0) + '</span></td>' +
              '<td><span style="color:#ef4444;font-weight:800">' + fa(s.absent || 0) + '</span></td>' +
              '<td><span style="color:#f59e0b;font-weight:800">' + fa(s.late || 0) + '</span></td>' +
              '<td>' + fdate(l.createdAt) + '</td></tr>';
          }).join("") + '</tbody></table>';
      });
    }
  }

  function issueDiscipline() {
    var st = ($("#admDiscStudent") && $("#admDiscStudent").value || "").trim();
    var ty = ($("#admDiscType") && $("#admDiscType").value || "green");
    var ti = ($("#admDiscTitle") && $("#admDiscTitle").value || "").trim();
    var re = ($("#admDiscReason") && $("#admDiscReason").value || "").trim();
    if (!st || !ti) { alert("نام دانش‌آموز و عنوان مورد الزامی است."); return; }
    api("/api/mobser/discipline/add", {
      method: "POST",
      body: JSON.stringify({ studentName: st, type: ty, title: ti, reason: re })
    }).then(function (j) {
      if (j && j.error) { alert(j.error); return; }
      if ($("#admDiscStudent")) $("#admDiscStudent").value = "";
      if ($("#admDiscTitle")) $("#admDiscTitle").value = "";
      if ($("#admDiscReason")) $("#admDiscReason").value = "";
      loadDiscipline();
    });
  }

  /* ------------------- استودیوی دبیر (نسخهٔ ۹: نمره‌های واقعی، ویرایش و حذف) ------------------- */
  var TS = { students: null, grades: [], editId: "" };
  var TS_GR_FA = { "7": "هفتم", "8": "هشتم", "9": "نهم" };
  function tsAttr(s) { return esc(s).replace(/"/g, "&quot;"); }

  function tsFillStudents() {
    var sel = $("#admGrStudent"); if (!sel) return;
    var q = (($("#admGrFilter") && $("#admGrFilter").value) || "").trim().toLowerCase();
    var cur = sel.value;
    var list = (TS.students || []).filter(function (s) {
      if (!q) return true;
      var hay = ((s.name || "") + " " + (TS_GR_FA[s.grade] || s.grade || "") + " " + (s.school || "") + " " + (s.email || "")).toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    if (TS.editId && cur) {
      /* در حال ویرایش: گزینهٔ همان نمره حتی اگر با جستجو فیلتر شده باشد بماند */
      if (!list.some(function (s) { return s.id === cur; })) {
        var curS = (TS.students || []).filter(function (s) { return s.id === cur; })[0];
        if (curS) list = [curS].concat(list);
      }
    }
    sel.innerHTML = list.length
      ? list.map(function (s) {
        return '<option value="' + tsAttr(s.id) + '">' + esc(s.name) + " — پایهٔ " + (TS_GR_FA[s.grade] || s.grade || "—") + (s.school ? " · " + esc(s.school) : "") + "</option>";
      }).join("")
      : '<option value="">' + ((TS.students && TS.students.length) ? "دانش‌آموزی با این جستجو پیدا نشد" : "هنوز حساب دانش‌آموزی در سایت نیست") + "</option>";
    if (cur && list.some(function (s) { return s.id === cur; })) sel.value = cur;
  }

  function tsLoadStudents() {
    api("/api/teacher/students").then(function (j) {
      if (j && j.error) { var sel0 = $("#admGrStudent"); if (sel0) sel0.innerHTML = '<option value="">' + esc(j.error) + "</option>"; return; }
      TS.students = (j && j.students) || [];
      tsFillStudents();
    }).catch(function () {
      var sel0 = $("#admGrStudent"); if (sel0) sel0.innerHTML = '<option value="">فهرست دانش‌آموزان در دسترس نیست</option>';
    });
  }

  function tsRenderGrades() {
    var gHost = $("#admGradesTable"); if (!gHost) return;
    var q = (($("#admGrSearch") && $("#admGrSearch").value) || "").trim().toLowerCase();
    var sub = ($("#admGrSubFilter") && $("#admGrSubFilter").value) || "";
    var all = TS.grades || [];
    var gr = all.filter(function (g) {
      if (sub && g.subject !== sub) return false;
      if (!q) return true;
      return ((g.studentName || "") + " " + (g.subject || "") + " " + (g.type || "") + " " + (g.comment || "") + " " + (g.teacherName || "")).toLowerCase().indexOf(q) >= 0;
    });
    var cnt = $("#admGrCount"); if (cnt) cnt.textContent = "(" + fa(all.length) + " نمره)";
    if (!gr.length) {
      gHost.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:8px">' +
        (all.length ? "چیزی با این جستجو پیدا نشد." : "هنوز نمره‌ای ثبت نشده است. از فرم بالا اولین نمره را ثبت کن.") + "</div>";
      return;
    }
    gHost.innerHTML = '<table class="os-table"><thead><tr><th>دانش‌آموز</th><th>درس</th><th>نوع</th><th>نمره</th><th>توضیح</th><th>دبیر</th><th>تاریخ ثبت</th><th>مدیریت</th></tr></thead><tbody>' +
      gr.map(function (g) {
        var linked = !!g.studentId;
        var scoreNum = +g.score || 0, mx = +g.maxScore || 20;
        var col = scoreNum >= 17 ? "#16a34a" : (scoreNum >= 10 ? "var(--brand)" : "#dc2626");
        return '<tr data-gid="' + tsAttr(g.id) + '"><td><b>' + esc(g.studentName) + "</b> " +
          (linked ? '<small title="به حساب دانش‌آموز وصل است و در کارنامهٔ او دیده می‌شود" style="color:#16a34a">✓</small>' : '<small title="به حساب دانش‌آموز وصل نیست؛ نام را در پروفایل دقیقاً یکی کن" style="color:#d97706">⚠</small>') +
          "</td><td>" + esc(g.subject) + "</td><td>" + esc(g.type) + "</td>" +
          '<td><b style="color:' + col + ';font-size:14px">' + fa(scoreNum) + "</b> <small>/ " + fa(mx) + "</small></td>" +
          "<td>" + esc(g.comment || "—") + "</td><td>" + esc(g.teacherName || "دبیر") + "</td><td>" + fdate(g.createdAt) +
          (g.updatedAt ? ' <small title="ویرایش‌شده در ' + tsAttr(fdate(g.updatedAt)) + '" style="color:var(--brand)">✎</small>' : "") + "</td>" +
          '<td style="white-space:nowrap"><button class="os-btn" data-gedit="' + tsAttr(g.id) + '" title="ویرایش این نمره" style="padding:4px 9px">✎ ویرایش</button> ' +
          '<button class="os-btn" data-gdel="' + tsAttr(g.id) + '" title="حذف این نمره" style="padding:4px 9px;color:#b91c1c;border-color:#fecaca">🗑 حذف</button></td></tr>';
      }).join("") + "</tbody></table>";
  }

  function tsSetSelect(sel, val) {
    if (!sel) return;
    val = String(val || "");
    var ok = false;
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === val) { ok = true; break; }
    if (!ok && val) {
      var o = document.createElement("option");
      o.value = val; o.textContent = val;
      sel.appendChild(o);
    }
    sel.value = val;
  }

  function loadTeacherHub() {
    tsLoadStudents();
    api("/api/teacher/grades/list").then(function (j) {
      if (j && j.error) {
        var gh = $("#admGradesTable"); if (gh) gh.innerHTML = '<div style="color:#b91c1c;font-size:12px;padding:8px">' + esc(j.error) + "</div>";
      } else {
        TS.grades = (j && j.grades) || [];
        var sf = $("#admGrSubFilter");
        if (sf) {
          var cur = sf.value, subs = (j && j.subjects) || [];
          sf.innerHTML = '<option value="">همهٔ درس‌ها</option>' + subs.map(function (s) { return '<option value="' + tsAttr(s) + '">' + esc(s) + "</option>"; }).join("");
          if (cur && subs.indexOf(cur) >= 0) sf.value = cur;
        }
        tsRenderGrades();
      }
    }).catch(function () {
      var gh = $("#admGradesTable"); if (gh) gh.innerHTML = '<div style="color:#b91c1c;font-size:12px;padding:8px">فهرست نمرات گرفته نشد؛ اتصال را بررسی کن.</div>';
    });
    var hHost = $("#admHwTable");
    if (hHost) {
      api("/api/teacher/homework/list").then(function (j) {
        var hw = (j && j.homework) || [];
        if (!hw.length) {
          hHost.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:8px">هنوز تکلیفی ثبت نشده است.</div>';
          return;
        }
        hHost.innerHTML = '<table class="os-table"><thead><tr><th>عنوان تکلیف</th><th>پایه</th><th>مهلت</th><th>شرح</th><th>دبیر</th><th>تاریخ ثبت</th></tr></thead><tbody>' +
          hw.map(function (h) {
            return '<tr><td><b>' + esc(h.title) + '</b></td><td>پایهٔ ' + esc(h.grade) + '</td><td>' + esc(h.dueDate || "—") + '</td>' +
              '<td>' + esc(h.desc || "—") + '</td><td>' + esc(h.teacherName || "دبیر") + '</td><td>' + fdate(h.createdAt) + '</td></tr>';
          }).join("") + '</tbody></table>';
      });
    }
  }

  function resetGradeForm() {
    TS.editId = "";
    var b = $("#admGrSave"); if (b) b.textContent = "ثبت نمره";
    var c = $("#admGrCancel"); if (c) c.style.display = "none";
    var cm = $("#admGrComment"); if (cm) cm.value = "";
    var h = $("#admGrEditHint"); if (h) h.textContent = "";
    var f = $("#admGrFilter"); if (f && f.value) { f.value = ""; tsFillStudents(); }
  }

  function editGrade(id) {
    var g = (TS.grades || []).filter(function (x) { return x.id === id; })[0];
    if (!g) { alert("این نمره پیدا نشد؛ فهرست را تازه کن."); return; }
    TS.editId = id;
    if ($("#admGrSubject")) tsSetSelect($("#admGrSubject"), g.subject || "ریاضی");
    if ($("#admGrType")) tsSetSelect($("#admGrType"), g.type || "مستمر");
    if ($("#admGrScore")) $("#admGrScore").value = g.score;
    if ($("#admGrComment")) $("#admGrComment").value = g.comment || "";
    if ($("#admGrFilter")) $("#admGrFilter").value = "";
    if (TS.students && g.studentId) {
      var sel = $("#admGrStudent");
      if (sel && !Array.prototype.some.call(sel.options, function (o) { return o.value === g.studentId; })) {
        var s0 = TS.students.filter(function (s) { return s.id === g.studentId; })[0];
        if (s0) { var op = document.createElement("option"); op.value = s0.id; op.textContent = s0.name + " — پایهٔ " + (TS_GR_FA[s0.grade] || s0.grade || "—"); sel.appendChild(op); }
      }
      tsFillStudents();
      if (sel) sel.value = g.studentId;
    }
    var b = $("#admGrSave"); if (b) b.textContent = "💾 ذخیرهٔ ویرایش";
    var c = $("#admGrCancel"); if (c) c.style.display = "";
    var h = $("#admGrEditHint"); if (h) h.textContent = "✎ در حال ویرایش نمرهٔ «" + g.studentName + "» — " + g.subject + " (" + g.type + ")";
    var st = $("#admGrStatus"); if (st) st.textContent = "";
    try { var sc = $("#admGrScore"); if (sc) { sc.focus(); if (sc.select) sc.select(); } } catch (e) { }
  }

  function deleteGrade(id) {
    var g = (TS.grades || []).filter(function (x) { return x.id === id; })[0];
    var label = g ? ("نمرهٔ «" + g.studentName + " — " + g.subject + " (" + g.type + ") " + g.score + "»") : "این نمره";
    if (!confirm(label + " برای همیشه حذف شود؟ این نمره از کارنامهٔ دانش‌آموز هم پاک می‌شود.")) return;
    api("/api/teacher/grades/delete", { method: "POST", body: JSON.stringify({ id: id }) }).then(function (j) {
      if (j && j.error) { alert(j.error); return; }
      if (TS.editId === id) resetGradeForm();
      loadTeacherHub();
      var st = $("#admGrStatus"); if (st) { st.style.color = "#047857"; st.textContent = "نمره حذف شد ✓"; setTimeout(function () { if (st.textContent.indexOf("حذف شد") >= 0) st.textContent = ""; }, 4000); }
    }).catch(function () { alert("حذف انجام نشد؛ اتصال را بررسی کن."); });
  }

  function saveGrade() {
    var sel = $("#admGrStudent");
    var sid = sel ? sel.value : "";
    var sub = ($("#admGrSubject") && $("#admGrSubject").value || "ریاضی");
    var ty = ($("#admGrType") && $("#admGrType").value || "مستمر");
    var scRaw = ($("#admGrScore") && $("#admGrScore").value || "").trim();
    var sc = parseFloat(scRaw.replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }));
    var cm = ($("#admGrComment") && $("#admGrComment").value || "").trim();
    var st = $("#admGrStatus");
    if (!TS.editId && !sid) { alert("اول دانش‌آموز را از فهرست انتخاب کن (یا نامش را در کادر جستجو بنویس)."); return; }
    if (!isFinite(sc) || sc < 0 || sc > 20) { alert("نمره باید عددی بین ۰ تا ۲۰ باشد."); return; }
    var payload = { subject: sub, type: ty, score: sc, maxScore: 20, comment: cm };
    if (sid) payload.studentId = sid;
    if (TS.editId) payload.id = TS.editId;
    if (st) { st.style.color = "var(--muted)"; st.textContent = "در حال ذخیره…"; }
    var wasEdit = !!TS.editId;
    api("/api/teacher/grades/save", { method: "POST", body: JSON.stringify(payload) }).then(function (j) {
      if (j && j.error) { if (st) { st.style.color = "#b91c1c"; st.textContent = j.error; } else alert(j.error); return; }
      resetGradeForm();
      loadTeacherHub();
      if (st) {
        st.style.color = "#047857";
        st.textContent = wasEdit
          ? "نمره ویرایش شد ✓ — کارنامهٔ دانش‌آموز همان لحظه به‌روز می‌شود."
          : "نمره ثبت شد ✓ — همین حالا در کارنامهٔ «" + ((j.record && j.record.studentName) || "دانش‌آموز") + "» دیده می‌شود.";
        setTimeout(function () { if (st.textContent.indexOf("✓") >= 0) st.textContent = ""; }, 5000);
      }
    }).catch(function () { if (st) { st.style.color = "#b91c1c"; st.textContent = "ذخیرهٔ نمره انجام نشد؛ اتصال را بررسی کن."; } });
  }

  function saveHomework() {
    var ti = ($("#admHwTitle") && $("#admHwTitle").value || "").trim();
    var gr = ($("#admHwGrade") && $("#admHwGrade").value || "8");
    var du = ($("#admHwDue") && $("#admHwDue").value || "").trim();
    var de = ($("#admHwDesc") && $("#admHwDesc").value || "").trim();
    if (!ti) { alert("عنوان تکلیف الزامی است."); return; }
    api("/api/teacher/homework/save", {
      method: "POST",
      body: JSON.stringify({ title: ti, grade: gr, dueDate: du, desc: de })
    }).then(function (j) {
      if (j && j.error) { alert(j.error); return; }
      if ($("#admHwTitle")) $("#admHwTitle").value = "";
      if ($("#admHwDue")) $("#admHwDue").value = "";
      if ($("#admHwDesc")) $("#admHwDesc").value = "";
      loadTeacherHub();
    });
  }

  function boot() {
    var coAdd = $("#admCoAdd"); if (coAdd) coAdd.onclick = addCoOwner;
    var coRel = $("#admCoReload"); if (coRel) coRel.onclick = loadCoOwners;
    var discIss = $("#admDiscIssue"); if (discIss) discIss.onclick = issueDiscipline;
    var discRel = $("#admDiscReload"); if (discRel) discRel.onclick = loadDiscipline;
    var grSave = $("#admGrSave"); if (grSave) grSave.onclick = saveGrade;
    var grCancel = $("#admGrCancel"); if (grCancel) grCancel.onclick = resetGradeForm;
    D.addEventListener("click", function (e) {
      var ed = e.target && e.target.closest ? e.target.closest("[data-gedit]") : null;
      if (ed) { editGrade(ed.getAttribute("data-gedit")); return; }
      var dl = e.target && e.target.closest ? e.target.closest("[data-gdel]") : null;
      if (dl) { deleteGrade(dl.getAttribute("data-gdel")); return; }
    });
    D.addEventListener("input", function (e) {
      if (!e.target || !e.target.id) return;
      if (e.target.id === "admGrSearch") tsRenderGrades();
      if (e.target.id === "admGrFilter") tsFillStudents();
    });
    D.addEventListener("change", function (e) {
      if (e.target && e.target.id === "admGrSubFilter") tsRenderGrades();
    });
    var hwSave = $("#admHwSave"); if (hwSave) hwSave.onclick = saveHomework;

    D.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-nav]");
      if (!btn) return;
      var nv = btn.getAttribute("data-nav");
      if (nv === "coowners") setTimeout(loadCoOwners, 40);
      if (nv === "discipline") setTimeout(loadDiscipline, 40);
      if (nv === "teacher-hub") setTimeout(loadTeacherHub, 40);
    });

    var h = (location.hash || "").replace("#", "");
    if (h === "coowners") setTimeout(loadCoOwners, 100);
    if (h === "discipline") setTimeout(loadDiscipline, 100);
    if (h === "teacher-hub") setTimeout(loadTeacherHub, 100);
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();
