/* ==========================================================================
   رهنما — لنسیج ای ای  |  lab-ai.js   (پنج ابزار روی دستیار خودِ سایت)
   ۱) تولید آزمون از متن ۲) خلاصه‌ساز ۳) ساده‌تر توضیح بده ۴) کارت مطالعه ۵) پرسش از درس
   قرارداد سرویس (استخراج‌شده از src/worker.js و public/assets/ai2.js — بدون اختراع):
     POST /api/ai   body: { messages:[{role,content}], grade, intent, context, stream, provider }
     200 -> { provider, model, choices:[{ index, message:{ role, content }, finish_reason }] }
     خطا -> { error:"…" } با کد وضعیت: ۴۰۱ ورود لازم · ۴۲۹ سقف نرخ · ۵۰۳ خاموش/تعمیر/تنظیم‌نشده · ۵۰۲ خطای سرویس
   هیچ کلید API در این صفحه نیست و داده‌ای جز به سرویس خودِ سایت فرستاده نمی‌شود.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document, FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function toEn(s) {
    return String(s == null ? "" : s)
      .replace(/[۰-۹]/g, function (d) { return String(FA.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(id) { return D.getElementById(id); }
  function norm(s) {
    return toEn(String(s || "")).replace(/[يى]/g, "ی").replace(/ك/g, "ک")
      .replace(/[\u200c\u200e\u200f]/g, " ").replace(/[«»"'`]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  }
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var REDUCE = (function () { try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } })();
  function scrollTo(n) { try { n.scrollIntoView({ behavior: REDUCE ? "auto" : "smooth", block: "start" }); } catch (e) {} }
  function faDate(ts) { try { return String(new Date(ts).toLocaleDateString("fa-IR")); } catch (e) { return ""; } }
  function download(name, text, mime) {
    try {
      var a = D.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type: mime || "application/json" }));
      a.download = name; D.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      return true;
    } catch (e) { return false; }
  }
  function copy(text, key, label) {
    try { navigator.clipboard.writeText(text); toolMsg(key, "good", label + " کپی شد.", 1); }
    catch (e) { toolMsg(key, "info", "کپی در این مرورگر ممکن نشد؛ می‌توانی فایل JSON را ذخیره کنی.", 1); }
  }

  /* ------------------------------------------------------ قرارداد سرویس */
  var AI_URL = "/api/ai", AI_TIMEOUT = 45000, CTX_MAX = 16000, QUOTA_MAX = 40, QUOTA_WIN = 600e3;
  function mkErr(status, msg) { var e = new Error(msg || "خطا"); e.__lab = true; e.status = status || 0; return e; }
  function humanError(status, msg) {
    var m = String(msg || "").trim();
    if (status === 429) return "«سهم امروز تمام شد» — " + (m || "سؤال‌های زیادی پرسیدی؛ چند دقیقه بعد دوباره امتحان کن.") +
      " (سقف سایت: " + fa(QUOTA_MAX) + " درخواست در هر ۱۰ دقیقه برای هر حساب)";
    if (status === 401) return "برای استفاده از دستیار باید وارد حساب شوی. " + (m || "از صفحهٔ ورود وارد شو و برگرد.");
    if (status === 503) return "دستیار هوشمند سایت در دسترس نیست. " + (m || "کمی بعد دوباره تلاش کن.");
    if (status === 502) return "سرویس دستیار الان پاسخ نداد. " + (m || "کمی بعد دوباره امتحان کن.");
    if (status === 413) return "متن یا درخواست بیش از حد بلند است. " + m;
    return m || "ارتباط با سرور برقرار نشد.";
  }
  function callStamps() {
    var a = LS.get("lab:aiCalls", []);
    if (!(a instanceof Array)) a = [];
    return a.filter(function (t) { return typeof t === "number" && Date.now() - t < QUOTA_WIN; });
  }
  function noteCall() { var a = callStamps(); a.push(Date.now()); LS.set("lab:aiCalls", a.slice(-80)); }
  function quotaLeft() { return Math.max(0, QUOTA_MAX - callStamps().length); }
  function aiRequest(body, onCtrl) {
    var ctrl = null;
    try { ctrl = new AbortController(); } catch (e1) { ctrl = null; }
    if (onCtrl) onCtrl(ctrl);
    var timer = setTimeout(function () { if (ctrl) { try { ctrl.abort(); } catch (e) {} } }, AI_TIMEOUT);
    var init = { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", cache: "no-store", body: JSON.stringify(body) };
    if (ctrl) init.signal = ctrl.signal;
    noteCall();
    return fetch(AI_URL, init).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok || (j && j.error)) throw mkErr(r.status, (j && j.error) || "پاسخ نامعتبر از سرور");
        var c = j && j.choices && j.choices[0], txt = c ? (c.message ? c.message.content : c.text) : "";
        if (!txt) throw mkErr(502, "پاسخ دستیار خالی بود.");
        return { text: String(txt), provider: j.provider || "", model: j.model || "" };
      });
    }).catch(function (e) {
      if (e && (e.name === "AbortError" || e.code === 20)) throw mkErr(0, "درخواستت لغو شد.");
      if (e && e.__lab) throw e;
      throw mkErr(0, "ارتباط با سرور برقرار نشد؛ اینترنت یا دسترسی سایت را بررسی کن.");
    }).then(
      function (v) { clearTimeout(timer); paintStatus(); paintKpis(); return v; },
      function (e) { clearTimeout(timer); paintStatus(); paintKpis(); throw e; }
    );
  }

  /* ------------------------------------------------ چرخهٔ کار ابزارها */
  var TOOLS = {
    quiz: { run: "quizRun", stop: "quizStop", msg: "quizMsg", label: "ساخت آزمون" },
    summary: { run: "sumRun", stop: "sumStop", msg: "sumMsg", label: "ساخت خلاصه" },
    simple: { run: "simpRun", stop: "simpStop", msg: "simpMsg", label: "ساده‌سازی" },
    cards: { run: "cardRun", stop: "cardStop", msg: "cardMsg", label: "ساخت کارت" },
    ask: { run: "askSend", stop: "askStop", msg: "askMsg", label: "پرسش از درس" }
  };
  var RUN_LABEL = { quiz: "ساخت آزمون", summary: "ساخت خلاصه", simple: "ساده‌اش کن", cards: "ساخت کارت‌ها", ask: "بپرس" };
  var state = { active: null, ctrl: null, aiReady: null, detail: "", boss: false, libItems: [], quiz: null, newCards: [], study: null };

  function toolMsg(key, kind, text, keep) {
    var box = $(TOOLS[key].msg); if (!box) return;
    box.className = "ow-msg" + (kind ? " " + kind : "");
    box.textContent = text || ""; box.hidden = !text;
    if (keep) { state.detail = state.detail; }
  }
  function startTask(key, body) {
    state.active = key;
    Object.keys(TOOLS).forEach(function (k) {
      var r = $(TOOLS[k].run), s = $(TOOLS[k].stop);
      if (r) { r.disabled = true; if (k === key) r.textContent = "در حال انجام…"; }
      if (s) s.hidden = (k !== key);
    });
    toolMsg(key, "info", "در حال پردازش «" + TOOLS[key].label + "»… (مهلت " + fa(AI_TIMEOUT / 1000) + " ثانیه؛ با «لغو درخواست» می‌توانی متوقف کنی)", 1);
    return aiRequest(body, function (c) { state.ctrl = c; });
  }
  function endTask() {
    var key = state.active;
    Object.keys(TOOLS).forEach(function (k) {
      var r = $(TOOLS[k].run), s = $(TOOLS[k].stop);
      if (r) { r.disabled = false; r.textContent = RUN_LABEL[k]; }
      if (s) s.hidden = true;
    });
    state.active = null; state.ctrl = null;
    return key;
  }
  function stopTask() { if (state.ctrl) { try { state.ctrl.abort(); } catch (e) {} } }
  function finish(key, e, fail) {
    toolMsg(key, /لغو/.test(String(e.message)) ? "info" : (fail === "info" ? "info" : "bad"), humanError(e.status, e.message), 1);
  }

  /* ------------------------------------------------------ منبع متن درس */
  function grade() { var g = $("labGrade").value; return ["7", "8", "9"].indexOf(g) > -1 ? g : "8"; }
  function gradeFa() { return { "7": "هفتم", "8": "هشتم", "9": "نهم" }[grade()] || "هشتم"; }
  function sourceContext() {
    var t = String($("labText").value || "").replace(/[ \t]+/g, " ").trim();
    var subj = String($("labSubject").value || "").trim();
    if (t.length > CTX_MAX) t = t.slice(0, CTX_MAX);
    return (subj ? "موضوع/درس: " + subj + "\n" : "") + t;
  }
  function paintChars() {
    var t = String($("labText").value || ""), cut = t.length > CTX_MAX, box = $("labChars");
    box.className = "ow-msg " + (cut ? "bad" : "info");
    box.textContent = "متن فعلی: " + fa(t.length) + " نویسه" +
      (cut ? " — بلند است؛ فقط " + fa(CTX_MAX) + " نویسهٔ اول به دستیار فرستاده می‌شود." : "");
  }
  function needText(key) {
    if (String($("labText").value || "").trim().length < 40) {
      toolMsg(key, "bad", "متن درس خیلی کوتاه است. دست‌کم چند خط از درس یا جزوه را در کادر «متن درس» بگذار.", 1);
      var ta = $("labText"); ta.focus(); scrollTo(ta);
      return false;
    }
    return true;
  }
  function apiGet(path, q) {
    return fetch(path + (q ? "?" + new URLSearchParams(q).toString() : ""), { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.text(); })
      .then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} if (!j) throw new Error("پاسخ نامعتبر"); return j; });
  }
  function loadJozveList() {
    var sel = $("labJozve"), keep = sel.value;
    sel.innerHTML = '<option value="">— در حال بارگذاری… —</option>';
    return apiGet("/api/library/list", { grade: grade() }).then(function (j) {
      if (!j.ok) throw new Error(j.error || "خطا");
      state.libItems = j.items || [];
      if (!state.libItems.length) { sel.innerHTML = '<option value="">— هنوز جزوه‌ای منتشر نشده است —</option>'; return; }
      sel.innerHTML = '<option value="">— خودم متن را می‌نویسم —</option>' + state.libItems.map(function (it) {
        return '<option value="' + esc(it.id) + '">' + esc(it.title) + " · " + esc(it.kindFa || "جزوه") + "</option>";
      }).join("");
      if (keep && state.libItems.filter(function (x) { return x.id === keep; }).length) sel.value = keep;
    }).catch(function () { sel.innerHTML = '<option value="">— فهرست جزوه‌ها در دسترس نیست —</option>'; });
  }
  function loadJozveBody() {
    var id = $("labJozve").value;
    if (!id) { toolMsg("quiz", "info", "برای بارگذاری، یک جزوه از فهرست انتخاب کن.", 1); return; }
    toolMsg("quiz", "info", "در حال خواندن جزوه…", 1);
    apiGet("/api/library/get", { id: id }).then(function (j) {
      if (!j.ok || !j.item) throw new Error((j && j.error) || "جزوه پیدا نشد.");
      var it = j.item, body = String(it.body || "");
      if (it.format === "html") body = body.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h[1-6]|li)>/gi, "\n").replace(/<[^>]+>/g, "");
      $("labText").value = body.replace(/[ \t]+\n/g, "\n").trim();
      if (!$("labSubject").value.trim()) $("labSubject").value = String(it.title || "").slice(0, 90);
      paintChars();
      toolMsg("quiz", "good", "متن جزوهٔ «" + it.title + "» بارگذاری شد (" + fa(String(it.body || "").length) + " نویسه).", 1);
    }).catch(function (e) { toolMsg("quiz", "bad", String(e.message || e), 1); });
  }

  /* ---------------------------------------------------------- زبانه‌ها */
  function tab(name) {
    if (!name || !D.querySelector('.ow-pane[data-pane="' + name + '"]')) name = "quiz";
    [].slice.call(D.querySelectorAll(".ow-tab")).forEach(function (b) {
      b.setAttribute("aria-selected", b.getAttribute("data-tab") === name ? "true" : "false");
    });
    [].slice.call(D.querySelectorAll(".ow-pane")).forEach(function (p) {
      p.setAttribute("data-on", p.getAttribute("data-pane") === name ? "1" : "0");
    });
    try { history.replaceState(null, "", "#" + name); } catch (e) {}
    if (name === "saved") paintSaved();
  }
  function bindTabs() {
    [].slice.call(D.querySelectorAll(".ow-tab")).forEach(function (b) {
      b.addEventListener("click", function () { tab(b.getAttribute("data-tab")); });
    });
    D.querySelector(".ow-tabs").addEventListener("keydown", function (e) {
      if (["ArrowRight", "ArrowLeft", "Home", "End", "Enter", " "].indexOf(e.key) === -1) return;
      var tabs = [].slice.call(D.querySelectorAll(".ow-tab")), i = tabs.indexOf(D.activeElement);
      if (i === -1) return;
      e.preventDefault();
      if (e.key === "Enter" || e.key === " ") { tab(tabs[i].getAttribute("data-tab")); return; }
      var n = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (i + (e.key === "ArrowLeft" ? 1 : -1) + tabs.length) % tabs.length;
      tabs[n].focus(); tab(tabs[n].getAttribute("data-tab"));
    });
  }

  /* ========================= ابزار ۱ — تولید آزمون از متن ================ */
  var QT = { mcq: "همهٔ پرسش‌ها چهارگزینه‌ای با دقیقاً ۴ گزینه", short: "همهٔ پرسش‌ها تشریحی و پاسخ‌محور", mixed: "حدود نیمی چهارگزینه‌ای و نیمی تشریحی" };
  var QL = { easy: "آسان: یادآوری مستقیم تعریف‌ها و اصطلاح‌های متن", mid: "متوسط: فهم، مقایسه و کاربرد در مثال", hard: "سخت: تحلیل، استدلال و ترکیب چند بخش متن" };
  var TYPEF = { mcq: "چهارگزینه‌ای", short: "تشریحی", mixed: "ترکیبی" };
  var LEVELF = { easy: "آسان", mid: "متوسط", hard: "سخت" };
  var QSHAPE = "پاسخ را «فقط» در این قالب بده؛ بدون مقدمه، جمع‌بندی یا جملهٔ اضافه.\n\n" +
    "[[Q]]\ntype: mcq\nq: متن پرسش\noptions:\n- گزینهٔ یک\n- گزینهٔ دو\n- گزینهٔ سه\n- گزینهٔ چهار\n" +
    "answer: شمارهٔ گزینهٔ درست (۱ تا ۴)\nwhy: توضیح کوتاه اینکه چرا این گزینه درست است\n[[/Q]]\n\n" +
    "و برای پرسش تشریحی:\n\n[[Q]]\ntype: short\nq: متن پرسش\nanswer: پاسخ کامل و تشریحی\nwhy: نکتهٔ نمره‌آور\n[[/Q]]\n";
  function quizSystem(count, type, level) {
    return "تو طراح آزمون برای دانش‌آموز دورهٔ متوسطهٔ اول ایران (پایه‌های هفتم تا نهم) هستی. " +
      "پرسش‌ها را فقط از متن منبعی که در بخش «متن جزوهٔ مرتبط» آمده بساز و هیچ اطلاعاتی از بیرون آن اضافه نکن.\n" +
      "تعداد پرسش‌ها: " + fa(count) + " پرسش. نوع: " + QT[type] + ". سطح دشواری: " + QL[level] + ".\n" +
      "قواعد: گزینه‌های نادرست باورپذیر باشند؛ پاسخ درست را فقط با شماره مشخص کن و در متن گزینه ننویس «گزینهٔ درست». " +
      "همهٔ متن فارسی روان و پرسش‌ها کوتاه و روشن باشند.\n" + QSHAPE;
  }
  function splitInlineOptions(q) {
    var chunks = String(q).split(/(?:^|\s)([۱۲۳۴1234])\s*[)\-.]\s*/), opts = [];
    for (var i = 2; i < chunks.length; i += 2) if (chunks[i] && chunks[i].trim()) opts.push(chunks[i].trim());
    return opts.length >= 3 ? { head: chunks[0].trim(), options: opts } : null;
  }
  function resolveIndex(answer, options) {
    var a = toEn(String(answer || "")).trim();
    if (!a) return -1;
    var m = a.match(/^[(\[«]?\s*([1-4])\s*[)\].:،-]?/);
    if (m && a.length <= 8) { var i1 = +m[1] - 1; if (i1 >= 0 && i1 < options.length) return i1; }
    var na = norm(a);
    for (var i = 0; i < options.length; i++) {
      var no = norm(options[i]);
      if (no && (no === na || (na.length > 3 && (no.indexOf(na) > -1 || na.indexOf(no) > -1)))) return i;
    }
    var map = { a: 0, b: 1, c: 2, d: 3, "ا": 0, "آ": 0, "ب": 1, "پ": 1, "ج": 2, "د": 3 };
    var letter = a.toLowerCase().charAt(0);
    if (a.length <= 3 && map[letter] != null && map[letter] < options.length) return map[letter];
    return -1;
  }
  function finalizeQ(o) {
    var type = /short|تشریحی|شرحی|desc|open/i.test(o.type || "") ? "short"
      : (/mcq|چهار|test/i.test(o.type || "") ? "mcq" : (o.options.length >= 3 ? "mcq" : "short"));
    if (o.options.length < 3) {
      var inl = splitInlineOptions(o.q);
      if (inl) { o.q = inl.head; o.options = inl.options; type = "mcq"; }
    }
    if (!o.q || !o.q.trim()) return null;
    var q = { type: type, q: o.q.trim(), options: o.options.slice(0, 4), answerRaw: String(o.answer || "").trim(), why: String(o.why || "").trim(), ci: -1 };
    if (q.type === "mcq") q.ci = resolveIndex(q.answerRaw, q.options);
    return q;
  }
  function parseKeyLines(o, L) {
    var m;
    if ((m = L.match(/^\s*(type|نوع)\s*[:：]\s*(.+)$/))) { o.type = m[2]; return true; }
    if ((m = L.match(/^\s*(q|question|سؤال|سوال|پرسش)\s*[:：]\s*(.*)$/))) { o.q = m[2]; o.mode = "q"; return true; }
    if (/^\s*(options|گزینه‌ها|گزینه ها)\s*[:：]?\s*$/.test(L)) { o.mode = "o"; return true; }
    if ((m = L.match(/^\s*(answer|correct|پاسخ|جواب)\s*[:：]\s*(.*)$/))) { o.answer = m[2]; o.mode = "a"; return true; }
    if ((m = L.match(/^\s*(why|explanation|توضیح|دلیل|شرح)\s*[:：]\s*(.*)$/))) { o.why = m[2]; o.mode = "w"; return true; }
    return false;
  }
  function parseBlockText(block) {
    var o = { type: "", q: "", options: [], answer: "", why: "", mode: "" };
    String(block).split("\n").forEach(function (raw) {
      var L = raw.replace(/\s+$/, "");
      if (parseKeyLines(o, L) || !L.trim()) return;
      if (o.mode === "o") {
        var mm = L.match(/^\s*(?:[-*•]|\d+\s*[.)\-]|[A-Da-d]\s*[.)]|[الفبجد]\s*[.)])\s*(.+)$/);
        o.options.push((mm ? mm[1] : L).trim()); return;
      }
      if (o.mode === "q") o.q += " " + L.trim();
      else if (o.mode === "w") o.why += " " + L.trim();
      else if (o.mode === "a") o.answer += " " + L.trim();
      else if (!o.q) o.q = L.trim();
    });
    return finalizeQ(o);
  }
  function parseJsonQuiz(text) {
    var t = String(text).replace(/```[a-z]*/gi, "").trim(), a = t.indexOf("["), b = t.lastIndexOf("]");
    if (a === -1 || b <= a) return [];
    var arr = null; try { arr = JSON.parse(t.slice(a, b + 1)); } catch (e) { return []; }
    if (!(arr instanceof Array)) return [];
    return arr.map(function (x) {
      if (!x || typeof x !== "object") return null;
      var opts = x.options || x.opts || x.choices || [];
      if (typeof opts === "string") opts = opts.split(/\n|،/);
      var ans = x.answer != null ? x.answer : (x.correct != null ? x.correct : x.answerIndex);
      if (typeof ans === "number") ans = String(ans < 4 ? ans + 1 : ans);
      return finalizeQ({
        type: String(x.type || x.kind || ""), q: String(x.q || x.question || x.text || ""),
        options: (opts || []).map(function (s) { return String(s).trim(); }).filter(Boolean),
        answer: ans == null ? "" : String(ans), why: String(x.why || x.explanation || x.ex || "")
      });
    }).filter(Boolean);
  }
  function parseLooseQuiz(text) {
    var out = [], cur = null;
    String(text).split("\n").forEach(function (raw) {
      var L = raw.replace(/\s+$/, "");
      if (/^\s*(?:\[\[\s*Q\s*\]\]|Q\s*\d*\s*[:.)\-]|(?:پرسش|سؤال|سوال)\s*\d*\s*[:.)\-]|\d+\s*[)\-]\s+\S)/.test(L)) {
        if (cur) { var f = finalizeQ(cur); if (f) out.push(f); }
        cur = { type: "", q: L.replace(/^\s*(?:\[\[\s*Q\s*\]\]|Q\s*\d*\s*[:.)\-]|(?:پرسش|سؤال|سوال)\s*\d*\s*[:.)\-]|\d+\s*[)\-])\s*/, ""), options: [], answer: "", why: "", mode: "q" };
        return;
      }
      if (!cur) return;
      parseKeyLines(cur, L);
      if (cur.mode === "o" && L.trim()) cur.options.push(L.replace(/^\s*(?:[-*•]|\d+\s*[.)\-]|[A-Da-d]\s*[.)])\s*/, "").trim());
    });
    if (cur) { var f2 = finalizeQ(cur); if (f2) out.push(f2); }
    return out;
  }
  function parseQuiz(raw) {
    var text = String(raw || "").replace(/\r/g, ""), out = [];
    if (/\[\[\s*Q\s*\]\]/i.test(text)) {
      text.split(/\[\[\s*Q\s*\]\]/i).slice(1).forEach(function (b) {
        var q = parseBlockText(b.split(/\[\[\s*\/\s*Q\s*\]\]/i)[0]);
        if (q) out.push(q);
      });
    }
    if (!out.length) out = parseJsonQuiz(text);
    if (!out.length) out = parseLooseQuiz(text);
    return out.filter(function (q) { return q.type !== "mcq" || q.options.length >= 2; });
  }
  function quizToText(qs) {
    return qs.map(function (q, i) {
      if (q.type === "mcq") {
        return (i + 1) + ") " + q.q + "\n" + q.options.map(function (o, oi) { return "   " + fa(oi + 1) + ") " + o; }).join("\n") +
          "\n   پاسخ درست: " + (q.ci > -1 ? fa(q.ci + 1) + ") " + q.options[q.ci] : q.answerRaw) + (q.why ? "\n   توضیح: " + q.why : "");
      }
      return (i + 1) + ") " + q.q + "\n   پاسخ: " + q.answerRaw + (q.why ? "\n   نکته: " + q.why : "");
    }).join("\n\n");
  }

  /* ---------- نمایش آزمون و نمره‌دهی ---------- */
  function renderQuiz(qs, meta) {
    state.quiz = { qs: qs, answered: {} };
    $("quizBody").innerHTML = qs.map(function (q, i) {
      var head = "<legend>پرسش " + fa(i + 1) + " از " + fa(qs.length) + " — " + (q.type === "mcq" ? "چهارگزینه‌ای" : "تشریحی") + "</legend>";
      if (q.type === "mcq") {
        var opts = q.options.map(function (o, oi) {
          return '<label class="ow-opt"><input type="radio" name="labq' + i + '" value="' + oi + '"><span class="t"><b>' +
            fa(oi + 1) + ") " + esc(o) + "</b></span></label>";
        }).join("");
        return '<fieldset class="lab-qbox" data-qi="' + i + '">' + head + '<p class="lab-line">' + esc(q.q) + "</p>" +
          '<div class="ow-opts" role="group" aria-label="گزینه‌های پرسش ' + fa(i + 1) + '">' + opts + "</div>" +
          '<div class="ow-acts"><button class="ow-btn sm primary" type="button" data-check="' + i + '">بررسی پاسخ</button>' +
          '<button class="ow-btn sm" type="button" data-retry="' + i + '" hidden>انتخاب دوباره</button></div>' +
          '<div class="ow-msg" data-fb="' + i + '" hidden></div></fieldset>';
      }
      return '<fieldset class="lab-qbox" data-qi="' + i + '">' + head + '<p class="lab-line">' + esc(q.q) + "</p>" +
        '<label class="ow-f"><span>پاسخ تو</span><textarea data-ans="' + i + '" style="min-height:120px" placeholder="پاسخ خودت را بنویس…"></textarea></label>' +
        '<div class="ow-acts"><button class="ow-btn sm primary" type="button" data-reveal="' + i + '">نمایش پاسخ درست</button>' +
        '<button class="ow-btn sm ok" type="button" data-mark="' + i + '" data-ok="1" hidden>درست بود</button>' +
        '<button class="ow-btn sm danger" type="button" data-mark="' + i + '" data-ok="0" hidden>نادرست بود</button></div>' +
        '<div class="ow-msg" data-fb="' + i + '" hidden></div></fieldset>';
    }).join("");
    $("quizOutTitle").textContent = "آزمون ساخته‌شده — " + fa(qs.length) + " پرسش";
    $("quizMeta").textContent = "نوع: " + (TYPEF[meta.type] || meta.type) + " · سطح: " + (LEVELF[meta.level] || meta.level) +
      (meta.model ? " · مدل سرور: " + meta.model : "");
    $("quizResult").hidden = true;
    paintQuizActs();
    $("quizOut").hidden = false;
    updateScore();
    scrollTo($("quizOut"));
  }
  function fb(i, kind, text) {
    var n = D.querySelector('[data-fb="' + i + '"]'); if (!n) return;
    n.className = "ow-msg" + (kind ? " " + kind : ""); n.innerHTML = text; n.hidden = false;
  }
  function answerText(q) {
    if (q.type === "mcq" && q.ci > -1) return "پاسخ درست: گزینهٔ " + fa(q.ci + 1) + ") " + esc(q.options[q.ci]);
    if (q.type === "mcq") return "پاسخ اعلام‌شدهٔ دستیار: " + esc(q.answerRaw || "با شماره مشخص نشده بود");
    return "پاسخ درست: " + esc(q.answerRaw || "—");
  }
  function box(i) { return D.querySelector('.lab-qbox[data-qi="' + i + '"]'); }
  function checkMcq(i) {
    var q = state.quiz.qs[i], b = box(i), radio = b.querySelector('input[name="labq' + i + '"]:checked');
    if (!radio) { fb(i, "info", "اول یکی از گزینه‌ها را انتخاب کن."); return; }
    b.querySelectorAll('input[name="labq' + i + '"]').forEach(function (r) { r.disabled = true; });
    b.querySelector('[data-check="' + i + '"]').hidden = true;
    b.querySelector('[data-retry="' + i + '"]').hidden = false;
    if (q.ci === -1) {
      state.quiz.answered[i] = { ok: null };
      fb(i, "info", answerText(q) + (q.why ? "<br>توضیح دستیار: " + esc(q.why) : "") + "<br><b>این پرسش در درصد پایانی حساب نمی‌شود.</b>");
    } else if (+radio.value === q.ci) {
      state.quiz.answered[i] = { ok: true };
      fb(i, "good", "<b>درست است.</b> " + answerText(q) + (q.why ? "<br>توضیح: " + esc(q.why) : ""));
    } else {
      state.quiz.answered[i] = { ok: false };
      fb(i, "bad", "<b>نادرست بود.</b> " + answerText(q) + (q.why ? "<br>توضیح: " + esc(q.why) : ""));
    }
    updateScore();
  }
  function retryQ(i) {
    var b = box(i);
    b.querySelectorAll('input[name="labq' + i + '"]').forEach(function (r) { r.disabled = false; r.checked = false; });
    b.querySelector('[data-check="' + i + '"]').hidden = false;
    b.querySelector('[data-retry="' + i + '"]').hidden = true;
    var n = b.querySelector('[data-fb="' + i + '"]'); n.hidden = true; n.innerHTML = "";
    delete state.quiz.answered[i];
    updateScore();
  }
  function revealShort(i) {
    var q = state.quiz.qs[i], b = box(i);
    fb(i, "info", answerText(q) + (q.why ? "<br>نکتهٔ نمره‌آور: " + esc(q.why) : "") + "<br>پاسخ خودت را با این بسنج و بعد اعلام کن:");
    b.querySelector('[data-reveal="' + i + '"]').hidden = true;
    b.querySelector('[data-mark="' + i + '"][data-ok="1"]').hidden = false;
    b.querySelector('[data-mark="' + i + '"][data-ok="0"]').hidden = false;
  }
  function markShort(i, ok) {
    var b = box(i);
    b.querySelector('[data-mark="' + i + '"][data-ok="1"]').hidden = true;
    b.querySelector('[data-mark="' + i + '"][data-ok="0"]').hidden = true;
    b.querySelector('[data-reveal="' + i + '"]').hidden = false;
    state.quiz.answered[i] = { ok: ok };
    fb(i, ok ? "good" : "bad", (ok ? "<b>خوب بود!</b> " : "<b>اشکال را برطرف کن.</b> ") + answerText(state.quiz.qs[i]));
    updateScore();
  }
  function updateScore() {
    var s = state.quiz; if (!s) return;
    var keys = Object.keys(s.answered), total = s.qs.length;
    var scored = keys.filter(function (k) { return s.answered[k].ok != null; }).length;
    var good = keys.filter(function (k) { return s.answered[k].ok === true; }).length;
    var pct = scored ? Math.round(good / scored * 100) : 0, done = keys.length, boxr = $("quizResult");
    var txt = "پیشرفت: " + fa(done) + " از " + fa(total) + " پرسش · درست: " + fa(good) + (scored ? " · درصد تا این لحظه: " + fa(pct) + "٪" : "");
    if (done === total) txt += (pct >= 60 ? " — آفرین! " : " — جای کار دارد. ") + "درصد پایانی: " + fa(pct) + "٪";
    boxr.hidden = false;
    boxr.className = "ow-msg " + (done === total ? (pct >= 60 ? "good" : "bad") : "info");
    boxr.textContent = txt;
    $("quizMeta").textContent = $("quizMeta").textContent.replace(/ · پیشرفت.*$/, "") + " · پیشرفت " + fa(done) + "/" + fa(total);
  }
  function paintQuizActs() {
    $("quizActs").innerHTML = '<button class="ow-btn primary" type="button" data-q="json">ذخیرهٔ آزمون (JSON)</button>' +
      '<button class="ow-btn sm" type="button" data-q="text">کپی متن آزمون</button>';
  }
  /* ذخیرهٔ آزمون فقط روی همین دستگاه: فایل JSON با Blob (هیچ درخواست نوشتنی به سرور فرستاده نمی‌شود) */
  function saveQuizLocal() {
    if (!state.quiz) return;
    var subject = String($("labSubject").value || "").trim() || "متن بدون عنوان";
    var rec = {
      title: "آزمون لنسیج ای ای — " + subject, grade: grade(), type: $("quizType").value,
      level: $("quizLevel").value, createdAt: Date.now(), questions: state.quiz.qs
    };
    var ok = download("rahnama-lab-quiz.json", JSON.stringify(rec, null, 2));
    toolMsg("quiz", ok ? "good" : "info", ok ? "آزمون در فایل JSON ذخیره شد." : "ذخیرهٔ فایل ممکن نشد؛ می‌توانی متن آزمون را کپی کنی.", 1);
  }
  function runQuiz() {
    if (state.active || !needText("quiz")) return;
    if (quotaLeft() <= 0) { toolMsg("quiz", "bad", humanError(429, ""), 1); return; }
    var count = +$("quizCount").value, type = $("quizType").value, level = $("quizLevel").value;
    $("quizOut").hidden = true; $("quizRaw").hidden = true;
    startTask("quiz", {
      messages: [
        { role: "system", content: quizSystem(count, type, level) },
        { role: "user", content: "از «متن منبع» دقیقاً " + fa(count) + " پرسش بساز و پاسخ را فقط در همان قالب بلوکی بده." }
      ],
      grade: grade(), intent: "practice", context: sourceContext(), stream: false
    }).then(function (res) {
      var qs = parseQuiz(res.text);
      if (qs.length) {
        endTask();
        renderQuiz(qs, { type: type, level: level, model: res.model });
        toolMsg("quiz", "good", "آزمون با " + fa(qs.length) + " پرسش آماده شد: گزینه را انتخاب کن و «بررسی پاسخ» را بزن.", 1);
        return;
      }
      /* بیشتر شکست‌های آزمون‌سازی از پرحرفی مدل است، نه از نبود پاسخ.
         یک تلاش دوبارهٔ خودکار با تأکید سخت بر قالب می‌گیریم. */
      toolMsg("quiz", "info", "قالب پاسخ درست نبود؛ یک تلاش دوبارهٔ خودکار با تأکید بر قالب…", 1);
      return startTask("quiz", {
        messages: [
          { role: "system", content: quizSystem(count, type, level) },
          { role: "user", content: "پاسخ قبلی‌ات قالب را رعایت نکرد. این بار «هیچ» متن توضیحی ننویس: نه مقدمه، نه جمع‌بندی، نه بلوک کد، نه شماره‌گذاری. فقط و فقط " + fa(count) + " بلوک [[Q]] … [[/Q]] را پشت سر هم بده." }
        ],
        grade: grade(), intent: "practice", context: sourceContext(), stream: false
      }).then(function (r2) {
        endTask();
        var qs2 = parseQuiz(r2.text);
        if (!qs2.length) {
          $("quizRawBody").textContent = r2.text || res.text; $("quizRaw").hidden = false;
          toolMsg("quiz", "bad", "پاسخ دستیار به پرسش‌های جداگانه تبدیل نشد؛ متن خام را پایین ببین و «تلاش دوباره» را بزن.", 1);
          scrollTo($("quizRaw")); return;
        }
        renderQuiz(qs2, { type: type, level: level, model: r2.model });
        toolMsg("quiz", "good", "آزمون با " + fa(qs2.length) + " پرسش آماده شد (در تلاش دوم).", 1);
      });
    }).catch(function (e) { finish(endTask(), e); });
  }
  function bindQuiz() {
    $("quizBody").addEventListener("click", function (e) {
      var t = e.target.closest("button"), d = t && t.dataset;
      if (!d) return;
      if (d.check != null) checkMcq(+d.check);
      else if (d.retry != null) retryQ(+d.retry);
      else if (d.reveal != null) revealShort(+d.reveal);
      else if (d.mark != null) markShort(+d.mark, d.ok === "1");
    });
    $("quizActs").addEventListener("click", function (e) {
      var t = e.target.closest("button"); if (!t || !t.dataset.q) return;
      if (t.dataset.q === "json") saveQuizLocal();
      else copy(quizToText(state.quiz.qs), "quiz", "متن آزمون");
    });
    $("quizRawCopy").addEventListener("click", function () { copy($("quizRawBody").textContent, "quiz", "متن خام"); });
    ["quizRun", "quizAgain", "quizRetry"].forEach(function (id) { $(id).addEventListener("click", runQuiz); });
    $("quizStop").addEventListener("click", stopTask);
  }

  /* =========================== ابزار ۲ — خلاصه‌ساز ===================== */
  var HEAD_SUM = /^(?:خلاصه|چکیده|جمع‌بندی|summary)\s*[:：]?\s*$/i;
  var HEAD_PTS = /^(?:نکته‌های کلیدی|نکات کلیدی|نکته‌های مهم|key\s*points)\s*[:：]?\s*$/i;
  var HEAD_KEY = /^(?:واژه‌های کلیدی|واژگان کلیدی|واژه‌های مهم|کلیدواژه‌ها|key\s*words?)\s*[:：]?\s*$/i;
  function cleanItem(s) { return String(s).replace(/^\s*(?:[-*•▪●]|\(?\d+\)?[.)\-]|[الفبج]{1}[.)])\s*/, "").replace(/^\s*[•-]\s*/, "").trim(); }
  function splitKeys(s) {
    return cleanItem(s).split(/[،,؛;·|]|\s-\s/).map(cleanItem).filter(function (x) { return x.length > 1; });
  }
  function parseSections(t) {
    var out = { sum: "", points: [], keys: [] }, sec = null;
    String(t || "").replace(/\r/g, "").split("\n").forEach(function (raw) {
      var L = raw.trim();
      if (HEAD_SUM.test(L)) { sec = "sum"; return; }
      if (HEAD_PTS.test(L)) { sec = "pts"; return; }
      if (HEAD_KEY.test(L)) { sec = "keys"; return; }
      var m = L.match(/^(خلاصه|چکیده|جمع‌بندی|نکته‌های کلیدی|نکات کلیدی|واژه‌های کلیدی|واژگان کلیدی)\s*[:：]\s*(.+)$/);
      if (m) {
        if (/خلاصه|چکیده|جمع/.test(m[1])) { out.sum += m[2] + "\n"; sec = "sum"; }
        else if (/نکته|نکات/.test(m[1])) { out.points.push(cleanItem(m[2])); sec = "pts"; }
        else { splitKeys(m[2]).forEach(function (k) { out.keys.push(k); }); sec = "keys"; }
        return;
      }
      if (!L) return;
      if (!sec) { if (/^[-*•]/.test(L)) { out.points.push(cleanItem(L)); return; } sec = "sum"; }
      if (sec === "sum") out.sum += L + "\n";
      else if (sec === "pts") out.points.push(cleanItem(L));
      else splitKeys(L).forEach(function (k) { out.keys.push(k); });
    });
    out.sum = out.sum.replace(/\n{3,}/g, "\n\n").trim();
    out.points = out.points.filter(function (x) { return x && x.length > 2; });
    out.keys = out.keys.filter(function (x, i, a) { return x && x.length > 1 && a.indexOf(x) === i; }).slice(0, 24);
    return out;
  }
  function runSummary() {
    if (state.active || !needText("summary")) return;
    if (quotaLeft() <= 0) { toolMsg("summary", "bad", humanError(429, ""), 1); return; }
    var len = $("sumLen").value === "short" ? "حداکثر ۳ تا ۴ جمله" : "یک بند پیوسته و حداکثر ۶ جمله";
    var sys = "تو خلاصه‌ساز درسی برای دانش‌آموز پایهٔ " + gradeFa() + " در ایران هستی. " +
      "فقط بر پایهٔ «متن منبع» کار کن و چیزی از بیرون آن اضافه نکن. خلاصه: " + len +
      ". نکته‌های کلیدی: ۴ تا ۸ مورد کوتاه و امتحانی. واژه‌های کلیدی: ۵ تا ۱۰ اصطلاح مهم.\n" +
      "پاسخ را دقیقاً با همین سه سرتیتر و بدون متن اضافه بده:\n\nخلاصه:\n<متن خلاصه>\n\nنکته‌های کلیدی:\n- <نکته>\n\nواژه‌های کلیدی:\n- <واژه>";
    startTask("summary", {
      messages: [{ role: "system", content: sys }, { role: "user", content: "از «متن منبع» خلاصه، نکته‌های کلیدی و واژه‌های کلیدی را بساز." }],
      grade: grade(), intent: "summary", context: sourceContext(), stream: false
    }).then(function (res) {
      endTask();
      var s = parseSections(res.text);
      $("sumText").textContent = s.sum || res.text;
      $("sumPoints").innerHTML = s.points.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("");
      $("sumKeys").innerHTML = s.keys.map(function (k) { return '<span class="ow-tag">' + esc(k) + "</span>"; }).join("");
      $("sumOut").hidden = false;
      toolMsg("summary", "good", "خلاصه آماده شد: " + fa(s.points.length) + " نکتهٔ کلیدی و " + fa(s.keys.length) + " واژهٔ کلیدی.", 1);
      scrollTo($("sumOut"));
    }).catch(function (e) { finish(endTask(), e); });
  }
  function summaryText() {
    var pts = [].slice.call($("sumPoints").children).map(function (li) { return "- " + li.textContent; }).join("\n");
    var keys = [].slice.call($("sumKeys").children).map(function (s) { return s.textContent; }).join("، ");
    return $("sumText").textContent + (pts ? "\n\nنکته‌های کلیدی:\n" + pts : "") + (keys ? "\n\nواژه‌های کلیدی: " + keys : "");
  }

  /* ======================= ابزار ۳ — ساده‌تر توضیح بده ================== */
  function runSimple() {
    if (state.active || !needText("simple")) return;
    if (quotaLeft() <= 0) { toolMsg("simple", "bad", humanError(429, ""), 1); return; }
    var lv = $("simpLevel").value, words = String($("simpWords").value || "").trim();
    var lvl = lv === "young" ? "خیلی ساده و روزمره با یک تشبیه از زندگی روزمره"
      : lv === "exam" ? "ساده و روان، و در پایان یک «نکتهٔ امتحانی» کوتاه" : "در سطح فهم یک دانش‌آموز ۱۲ ساله";
    var sys = "تو معلم دلسوز پایهٔ " + gradeFa() + " هستی که مفاهیم سخت را ساده می‌کند. متن منبع را با زبان " + lvl + " بازنویسی کن.\n" +
      "ساختار پاسخ: ۱) توضیح ساده در چند جملهٔ کوتاه ۲) یک مثال ملموس ۳) یک اشتباه رایج ۴) " +
      (lv === "exam" ? "نکتهٔ امتحانی" : "جمع‌بندی یک‌خطی") + ".\n" +
      "از اصطلاح دشوار پرهیز کن و هر واژهٔ فنی را همان‌جا ساده کن. فقط فارسی بنویس و از متن منبع بیرون نرو." +
      (words ? "\nاین واژه‌ها را حتماً ساده کن: " + words : "");
    startTask("simple", {
      messages: [{ role: "system", content: sys }, { role: "user", content: "این بند را ساده‌تر توضیح بده." }],
      grade: grade(), intent: "simple", context: sourceContext(), stream: false
    }).then(function (res) {
      endTask();
      $("simpBody").textContent = res.text; $("simpOut").hidden = false;
      toolMsg("simple", "good", "توضیح ساده آماده شد.", 1);
      scrollTo($("simpOut"));
    }).catch(function (e) { finish(endTask(), e); });
  }

  /* ======================== ابزار ۴ — کارت مطالعه ====================== */
  function cardsSystem(count) {
    return "تو سازندهٔ فلش‌کارت (کارت مطالعه) برای دانش‌آموز پایهٔ " + gradeFa() + " هستی. " +
      "دقیقاً " + fa(count) + " کارت از «متن منبع» بساز؛ رو = پرسش کوتاه و دقیق، پشت = پاسخ کوتاه (حداکثر دو جمله). " +
      "فقط از متن منبع استفاده کن.\nپاسخ را فقط در این قالب بده و هیچ متن اضافه ننویس:\n\n" +
      "[[C]]\nfront: پرسش روی کارت\nback: پاسخ کارت\n[[/C]]\n";
  }
  function parseCards(text) {
    var t = String(text || "").replace(/\r/g, ""), out = [];
    function add(front, back) {
      front = cleanItem(front); back = cleanItem(back);
      if (front && back && front.length > 1) out.push({ front: front, back: back });
    }
    var blocks = /\[\[\s*C\s*\]\]/i.test(t) ? t.split(/\[\[\s*C\s*\]\]/i).slice(1) : [t];
    blocks.forEach(function (b) {
      var front = "", back = "", mode = "";
      b.split(/\[\[\s*\/\s*C\s*\]\]/i)[0].split("\n").forEach(function (raw) {
        var L = raw.trim(); if (!L) return;
        var m1 = L.match(/^(?:front|رو|سؤال|سوال|پرسش|q)\s*[:：]\s*(.*)$/i);
        var m2 = L.match(/^(?:back|پشت|پاسخ|جواب|a)\s*[:：]\s*(.*)$/i);
        if (m1) { if (front && back) { add(front, back); back = ""; } front = m1[1]; mode = "f"; return; }
        if (m2) { back = m2[1]; mode = "b"; return; }
        if (mode === "f") front += " " + L;
        else if (mode === "b") back += " " + L;
      });
      add(front, back);
    });
    if (!out.length) {
      var lines = t.split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
      for (var i = 0; i + 1 < lines.length; i += 2) add(lines[i], lines[i + 1]);
    }
    return out.slice(0, 40);
  }
  function runCards() {
    if (state.active || !needText("cards")) return;
    if (quotaLeft() <= 0) { toolMsg("cards", "bad", humanError(429, ""), 1); return; }
    startTask("cards", {
      messages: [{ role: "system", content: cardsSystem(+$("cardCount").value) }, { role: "user", content: "کارت‌های مطالعه را بساز." }],
      grade: grade(), intent: "practice", context: sourceContext(), stream: false
    }).then(function (res) {
      endTask();
      state.newCards = parseCards(res.text);
      if (!state.newCards.length) {
        toolMsg("cards", "bad", "کارت‌ها از پاسخ دستیار جدا نشدند؛ «ساخت کارت‌ها» را دوباره بزن.", 1);
        return;
      }
      var subj = String($("cardSubject").value || "").trim() || String($("labSubject").value || "").trim() || "متن دلخواه";
      state.newCards.forEach(function (c) { c.subject = subj; });
      paintNewCards();
      toolMsg("cards", "good", fa(state.newCards.length) + " کارت ساخته شد؛ با «ذخیره در حافظهٔ دستگاه» نگهشان دار.", 1);
    }).catch(function (e) { finish(endTask(), e); });
  }
  function paintNewCards() {
    $("cardNew").innerHTML = state.newCards.map(function (c, i) {
      return '<article class="ow-item"><div><h4>' + fa(i + 1) + ") " + esc(c.front) + "</h4>" +
        '<div class="ow-meta">' + esc(c.back) + " · موضوع: " + esc(c.subject) + "</div></div>" +
        '<div class="ow-item-acts"><button class="ow-btn sm" type="button" data-drop="' + i + '">حذف</button></div></article>';
    }).join("");
    $("cardOut").hidden = false;
    scrollTo($("cardOut"));
  }
  function allCards() { var a = LS.get("lab:cards", []); return (a instanceof Array) ? a : []; }
  function saveCards() {
    if (!state.newCards.length) return;
    var list = allCards();
    state.newCards.forEach(function (c) {
      list.push({ front: String(c.front).slice(0, 300), back: String(c.back).slice(0, 600), subject: String(c.subject || "").slice(0, 60), createdAt: Date.now() });
    });
    LS.set("lab:cards", list.slice(-400));
    var n = state.newCards.length;
    state.newCards = []; $("cardNew").innerHTML = ""; $("cardOut").hidden = true;
    toolMsg("cards", "good", fa(n) + " کارت در حافظهٔ مرورگر (lab:cards) ذخیره شد. جمع کارت‌ها: " + fa(allCards().length) + ".", 1);
    paintKpis(); paintSaved();
  }
  function study(cards, fromSaved) {
    if (!cards || !cards.length) return;
    var st = LS.get("lab:cardStats", { know: 0, dont: 0 });
    state.study = { list: cards, i: 0, flipped: false, know: +st.know || 0, dont: +st.dont || 0 };
    $("studyOut").hidden = false;
    if (fromSaved) tab("cards");
    paintStudy();
    scrollTo($("studyOut"));
  }
  function paintStudy() {
    var s = state.study; if (!s || !s.list.length) return;
    var c = s.list[s.i];
    $("studyPos").textContent = "کارت " + fa(s.i + 1) + " از " + fa(s.list.length) + " · موضوع: " + (c.subject || "—");
    $("studyFront").textContent = c.front;
    $("studyBack").textContent = c.back;
    $("studyBack").hidden = !s.flipped;
    $("studyFlip").textContent = s.flipped ? "پنهان‌کردن پاسخ" : "برگرداندن کارت";
    $("studyCount").textContent = "می‌دانم: " + fa(s.know) + " · نمی‌دانم: " + fa(s.dont);
  }
  function studyStep(ok) {
    var s = state.study; if (!s) return;
    if (ok != null) {
      if (ok) s.know++; else s.dont++;
      LS.set("lab:cardStats", { know: s.know, dont: s.dont });
      s.i = (s.i + 1) % s.list.length; s.flipped = false;
    }
    paintStudy();
  }
  function studyMove(d) {
    var s = state.study; if (!s) return;
    s.i = (s.i + d + s.list.length) % s.list.length; s.flipped = false; paintStudy();
  }
  function bindCards() {
    $("cardRun").addEventListener("click", runCards);
    $("cardStop").addEventListener("click", stopTask);
    $("cardSave").addEventListener("click", saveCards);
    $("cardNew").addEventListener("click", function (e) {
      var b = e.target.closest("[data-drop]"); if (!b) return;
      state.newCards.splice(+b.dataset.drop, 1);
      if (!state.newCards.length) { $("cardOut").hidden = true; return; }
      paintNewCards();
    });
    $("cardStudy").addEventListener("click", function () { study(state.newCards.slice(), false); });
    $("studyFlip").addEventListener("click", function () { if (state.study) { state.study.flipped = !state.study.flipped; paintStudy(); } });
    $("studyNext").addEventListener("click", function () { studyMove(1); });
    $("studyPrev").addEventListener("click", function () { studyMove(-1); });
    $("studyKnow").addEventListener("click", function () { studyStep(true); });
    $("studyDont").addEventListener("click", function () { studyStep(false); });
  }

  /* ========================= ابزار ۵ — پرسش از درس ===================== */
  var askHistory = [];
  function askSystem() {
    return "تو دستیار آموزشی رهنما برای دانش‌آموز پایهٔ " + gradeFa() + " هستی. " +
      "پاسخ را فقط بر پایهٔ «متن جزوهٔ مرتبط» و گفت‌وگوی همین جلسه بده. " +
      "اگر پاسخ در متن نبود، صریح بگو «در این متن نبود» و بعد با جمله‌ای کوتاه از دانش عمومی همان پایه پاسخ بده. " +
      "فارسی ساده، ساخت‌یافته و کوتاه بنویس (حداکثر ۱۵۰ واژه) و در پایان یک سؤال تمرینی کوتاه بگذار.";
  }
  function askPush(role, text) {
    var n = D.createElement("div");
    n.className = "ow-msg" + (role === "me" ? " info" : "");
    n.innerHTML = "<b>" + (role === "me" ? "من:" : "دستیار رهنما:") + "</b><br>" + esc(text).replace(/\n/g, "<br>");
    $("askLog").appendChild(n);
    try { n.scrollIntoView({ behavior: REDUCE ? "auto" : "smooth", block: "nearest" }); } catch (e) {}
    return n;
  }
  function askSend() {
    if (state.active) return;
    var q = String($("askInput").value || "").trim();
    if (!q) { toolMsg("ask", "info", "پرسشت را بنویس.", 1); return; }
    if (quotaLeft() <= 0) { toolMsg("ask", "bad", humanError(429, ""), 1); return; }
    if (!$("labText").value.trim()) toolMsg("ask", "info", "نکته: کادر «متن درس» خالی است؛ پاسخ بدون منبع درسی داده می‌شود.", 1);
    $("askInput").value = "";
    askPush("me", q);
    askHistory.push({ role: "user", content: q });
    var wait = askPush("ai", "…");
    startTask("ask", {
      messages: [{ role: "system", content: askSystem() + (function () {
        /* سبک درخواستی پاسخ: از فهرست کنار کادر پرسش خوانده می‌شود. */
        var el = document.getElementById("askStyle");
        return el && el.value ? "\n\n— سبک درخواستی پاسخ —\n" + el.value : "";
      })() }].concat(askHistory.slice(-6)),
      grade: grade(), intent: "explain", context: sourceContext(), stream: false
    }).then(function (res) {
      endTask();
      wait.innerHTML = "<b>دستیار رهنما:</b><br>" + esc(res.text).replace(/\n/g, "<br>");
      askHistory.push({ role: "assistant", content: res.text });
      toolMsg("ask", "good", "پاسخ داده شد.", 1);
    }).catch(function (e) {
      endTask();
      wait.className = "ow-msg bad";
      wait.innerHTML = "<b>دستیار رهنما:</b><br>" + esc(humanError(e.status, e.message));
      finish("ask", e);
    });
  }
  function bindAsk() {
    $("askSend").addEventListener("click", askSend);
    $("askStop").addEventListener("click", stopTask);
    $("askClear").addEventListener("click", function () {
      askHistory = []; $("askLog").innerHTML = "";
      toolMsg("ask", "info", "گفت‌وگوی تازه آماده است.", 1);
    });
    $("askInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); askSend(); }
    });
  }

  /* ================= کارت‌های ذخیره‌شده (lab:cards) ==================== */
  function paintSavedCards() {
    var cs = allCards();
    $("savedCards").innerHTML = cs.length ? cs.map(function (c, i) {
      return '<article class="ow-item"><div><h4>' + esc(c.front) + "</h4>" +
        '<div class="ow-meta">' + esc(c.back) + " · موضوع: " + esc(c.subject || "—") + " · " + esc(faDate(c.createdAt)) + "</div></div>" +
        '<div class="ow-item-acts"><button class="ow-btn sm" type="button" data-cstudy="' + i + '">تمرین</button>' +
        '<button class="ow-btn sm danger" type="button" data-cdel="' + i + '">حذف</button></div></article>';
    }).join("") : '<div class="ow-empty">هنوز کارتی ذخیره نشده است. از ابزار «کارت مطالعه بساز» کارت بساز و ذخیره کن.</div>';
  }
  function bindSaved() {
    $("savedCards").addEventListener("click", function (e) {
      var t = e.target.closest("button"); if (!t) return;
      var d = t.dataset;
      if (d.cstudy != null) { study([allCards()[+d.cstudy]], true); return; }
      if (d.cdel != null) { var cs = allCards(); cs.splice(+d.cdel, 1); LS.set("lab:cards", cs); paintSavedCards(); paintKpis(); }
    });
    $("savedStudyAll").addEventListener("click", function () { study(allCards(), true); });
    $("savedExport").addEventListener("click", function () { var cs = allCards(); if (cs.length) download("rahnama-lab-cards.json", JSON.stringify(cs, null, 2)); });
    $("savedWipe").addEventListener("click", function () {
      if (!allCards().length || !W.confirm("همهٔ کارت‌های ذخیره‌شده در این دستگاه پاک شود؟")) return;
      LS.set("lab:cards", []); paintSavedCards(); paintKpis();
    });
  }

  /* ======================== وضعیت، شاخص‌ها، راه‌اندازی ================== */
  function paintStatus() {
    var box = $("labStatus"); if (!box) return;
    var left = quotaLeft();
    if (state.aiReady === null) { box.className = "ow-msg info"; box.textContent = "در حال بررسی دستیار هوشمند سایت…"; return; }
    if (state.aiReady && left <= 0) { box.className = "ow-msg bad"; box.textContent = humanError(429, ""); return; }
    if (state.aiReady) {
      box.className = "ow-msg good";
      box.innerHTML = "دستیار هوشمند سایت فعال است — سهم باقی‌ماندهٔ این ۱۰ دقیقه: <b>" + fa(left) + "</b> از " + fa(QUOTA_MAX) +
        (state.detail ? " · " + esc(state.detail) : "");
      return;
    }
    box.className = "ow-msg bad";
    box.innerHTML = "دستیار هوشمند در دسترس نیست — " + esc(state.detail || "ارتباط با سرویس برقرار نشد.") +
      "<br>در این حالت «تولید آزمون»، «خلاصه‌ساز»، «ساده‌تر توضیح بده»، «کارت مطالعه» و «پرسش از درس» پاسخ نمی‌دهند و پیام خطای خود سرور را نشان می‌دهند؛ ولی کارت‌ها و آزمون‌های ذخیره‌شدهٔ همین دستگاه و خواندن متن درسی سر جای خود کار می‌کنند." +
      ' <button class="ow-btn sm" type="button" id="labProbe">بررسی دوباره</button>';
  }
  function paintKpis() {
    var k = $("labKpis"); if (!k) return;
    var st = state.aiReady === null ? "در حال بررسی" : (state.aiReady ? "آماده" : "در دسترس نیست");
    k.innerHTML = '<div class="ow-kpi"><b>' + fa(quotaLeft()) + "</b><span>سهم باقی‌ماندهٔ ۱۰ دقیقه</span></div>" +
      '<div class="ow-kpi"><b>' + fa(allCards().length) + "</b><span>کارت مطالعهٔ ذخیره‌شده</span></div>" +
      '<div class="ow-kpi"><b>' + fa((LS.get("lab:quizzes", []) || []).length) + "</b><span>آزمون ذخیره‌شده</span></div>" +
      '<div class="ow-kpi"><b>' + esc(st) + "</b><span>وضعیت دستیار</span></div>";
  }
  function probe() {
    state.aiReady = null; state.detail = ""; paintStatus(); paintKpis();
    fetch("/api/health", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.text(); })
      .then(function (t) { try { return t ? JSON.parse(t) : null; } catch (e) { return null; } })
      .catch(function () { return null; })
      .then(function (j) {
        if (j && j.ok && j.ai && j.ai.configured) { state.aiReady = true; state.detail = "مدل سرور: " + (j.ai.defaultModel || "—"); }
        else if (j && j.ai && !j.ai.configured) { state.aiReady = false; state.detail = "دستیار روی سرور تنظیم نشده است (هیچ ارائه‌دهندهٔ هوش مصنوعی فعال نیست)."; }
        else { state.aiReady = false; state.detail = "سرور اصلی سایت پاسخ نداد؛ سایت در حالت محلی و بدون سرویس هوش مصنوعی است."; }
        paintStatus(); paintKpis();
      });
  }
  function checkBoss() {
    apiGet("/api/auth/me").then(function (j) {
      var u = j && j.user;
      state.boss = !!(u && (u.isOwner || u.role === "owner" || u.role === "admin"));
      if (state.quiz) paintQuizActs();
    }).catch(function () {});
  }
  function init() {
    if (!$("labKpis") || !D.querySelector(".ow-tabs")) return;
    bindTabs(); bindQuiz(); bindCards(); bindAsk(); bindSaved();
    var savedGrade = LS.get("g8:grade", null);
    if (savedGrade && ["7", "8", "9"].indexOf(String(savedGrade)) > -1) $("labGrade").value = String(savedGrade);
    $("labText").addEventListener("input", paintChars);
    $("labClear").addEventListener("click", function () {
      $("labText").value = ""; $("labSubject").value = ""; $("labJozve").value = "";
      paintChars(); toolMsg("quiz", "info", "متن پاک شد.", 1);
    });
    $("labReload").addEventListener("click", loadJozveList);
    $("labLoadJozve").addEventListener("click", loadJozveBody);
    $("labGrade").addEventListener("change", function () { loadJozveList(); paintKpis(); });
    $("sumRun").addEventListener("click", runSummary);
    $("sumStop").addEventListener("click", stopTask);
    $("sumCopy").addEventListener("click", function () { copy(summaryText(), "summary", "خلاصه"); });
    $("simpRun").addEventListener("click", runSimple);
    $("simpStop").addEventListener("click", stopTask);
    $("simpCopy").addEventListener("click", function () { copy($("simpBody").textContent, "simple", "توضیح ساده"); });
    D.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("#labProbe")) probe(); });
    paintChars(); paintKpis(); paintStatus(); paintSaved();
    var h = String(location.hash || "").replace("#", "");
    tab(h && D.querySelector('.ow-pane[data-pane="' + h + '"]') ? h : "quiz");
    loadJozveList(); probe(); checkBoss();
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", init); else init();
})();
