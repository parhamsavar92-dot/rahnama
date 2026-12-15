/* ==========================================================================
   رهنما — اتاق مطالعهٔ صوتی | lab-audio.js
   متن را از سه راه می‌گیرد (نوشتن، جزوهٔ رهنما، نکته‌های درس)، به جمله می‌شکند و با speechSynthesis
   جمله‌به‌جمله می‌خواند؛ جملهٔ جاری نور می‌گیرد و خودکار در دید می‌آید. پرسش صوتی با
   SpeechRecognition به دستیار سایت (POST /api/ai/chat/completions) می‌رود و پاسخ بلند خوانده
   می‌شود. اگر مرورگر قابلیتی را نداشته باشد، پیام «پشتیبانی نمی‌شود» می‌آید و خطایی پرت نمی‌شود.
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document, FA = "۰۱۲۳۴۵۶۷۸۹";
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || D).querySelectorAll(s)); }
  function fa(n) { return String(n == null ? "" : n).replace(/[0-9]/g, function (d) { return FA[+d]; }); }
  function faNum(v) { return fa(String(v)).replace(/\./g, "٫"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function hasText(s) { return /[A-Za-z0-9\u0600-\u06FF]/.test(String(s || "")); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  /* --- تنظیمات ذخیره‌شده زیر کلید lab: --- */
  var LS_KEY = "lab:audio", LS_TEXT = "lab:audio:text";
  function loadCfg() {
    var o = { rate: 1, pitch: 1, volume: 1, voice: "" };
    try {
      var j = JSON.parse(W.localStorage.getItem(LS_KEY) || "null");
      if (j && typeof j === "object") {
        if (isFinite(j.rate) && +j.rate) o.rate = clamp(+j.rate, 0.5, 2);
        if (isFinite(j.pitch) && +j.pitch) o.pitch = clamp(+j.pitch, 0.5, 2);
        if (isFinite(j.volume)) o.volume = clamp(+j.volume, 0, 1);
        if (typeof j.voice === "string") o.voice = j.voice;
      }
    } catch (e) { /* حافظهٔ محلی نیست — پیش‌فرض‌ها */ }
    return o;
  }
  function saveCfg() { try { W.localStorage.setItem(LS_KEY, JSON.stringify(CFG)); } catch (e) { } }
  function loadDraft() { try { return W.localStorage.getItem(LS_TEXT) || ""; } catch (e) { return ""; } }
  function saveDraft(v) { try { W.localStorage.setItem(LS_TEXT, String(v || "").slice(0, 60000)); } catch (e) { } }
  var CFG = loadCfg();
  /* --- وضعیت دستگاه و صفحه --- */
  var tts = W.speechSynthesis || null;
  var SR = W.SpeechRecognition || W.webkitSpeechRecognition || null;
  var reduce = false;
  try { reduce = !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { reduce = false; }
  var SENT = [], IDX = -1, DONE = 0, playing = false, paused = false;
  var curU = null, estTimer = null, estStart = 0, estDur = 0, gotBoundary = false;
  var REC = null, recOn = false, LAST_ANSWER = "", LIB = [], NOTES = null;
  /* --- پیام‌ها و شمارنده‌ها --- */
  function note(sel, bad, text) {
    var el = $(sel);
    if (!el) return;
    if (!text) { el.hidden = true; el.textContent = ""; return; }
    el.hidden = false; el.className = "ow-msg " + (bad ? "bad" : "info"); el.textContent = text;
  }
  function voiceNote(kind, text) {            // پیام «پشتیبانی نمی‌شود» را پاک نمی‌کند
    var m = $("#laTtsMsg");
    if (!m || m.getAttribute("data-kind") === "miss") return;
    if (kind) m.setAttribute("data-kind", kind);
    if (!text && m.getAttribute("data-kind") === "voice") note("#laTtsMsg", false, "");
    else if (text) note("#laTtsMsg", false, text);
  }
  function setKpi(id, v) { var el = $(id); if (el) el.textContent = v; }
  function setState(t) { setKpi("#laKpiState", t); }
  /* --- شکستن متن به جمله (پاراگراف‌ها حفظ می‌شوند) --- */
  function splitSentences(text) {
    var out = [];
    function push(s, brk) {
      s = String(s || "").replace(/\s+/g, " ").trim();
      if (!s || !hasText(s)) return;
      out.push({ raw: s, disp: fa(s), brk: !!brk });
    }
    String(text || "").replace(/\r\n?/g, "\n").split(/\n+/).forEach(function (line) {
      line = line.replace(/[ \t\u00a0]+/g, " ").trim();
      if (!line) return;
      var first = true, buf = "";
      for (var i = 0; i < line.length; i++) {
        var ch = line.charAt(i); buf += ch;
        if (/[.!?؟…]/.test(ch)) {                     // پایان جمله: سرِ خط، فاصله یا گیومه
          var nx = line.charAt(i + 1);
          if (nx === "" || nx === " " || nx === "\u00a0" || /[«"'”)]/.test(nx)) { push(buf, first); first = false; buf = ""; i++; continue; }
        }
        if (buf.length >= 200) {                      // جملهٔ خیلی بلند را می‌شکنیم
          var cut = buf.lastIndexOf(" "); if (cut < 80) cut = buf.length;
          push(buf.slice(0, cut), first); first = false; buf = buf.slice(cut);
        }
      }
      push(buf, first);
    });
    return out;
  }
  function wordCount(t) { var m = String(t || "").trim().match(/\S+/g); return m ? m.length : 0; }
  function sentencesText() { return SENT.map(function (s) { return s.raw; }).join(" "); }
  function progressPct() { return SENT.length ? Math.round(DONE / SENT.length * 100) : 0; }
  function updateKpis() {
    setKpi("#laKpiSent", fa(SENT.length));
    setKpi("#laKpiWords", fa(wordCount(sentencesText())));
    setKpi("#laKpiVoice", voiceLabel());
  }
  /* --- خواننده: نور روی جملهٔ جاری + پیمایش خودکار --- */
  function renderReader() {
    var box = $("#laReader");
    if (!box) return;
    if (!SENT.length) {
      box.innerHTML = '<div class="ow-empty">هنوز متنی آماده نشده است. از کارت ۱ یک متن بساز.</div>';
      updateKpis(); paintProgress(); return;
    }
    var tr = reduce ? "none" : "background .25s ease, box-shadow .25s ease";
    box.innerHTML = SENT.map(function (s, i) {
      return '<span data-i="' + i + '" style="display:block;margin:0 0 6px' + (s.brk ? ";margin-top:12px" : "") +
        ";padding:3px 5px;border-radius:8px;transition:" + tr + '">' + esc(s.disp) + "</span>";
    }).join("");
    box.scrollTop = 0; updateKpis(); paintProgress();
  }
  function sentEl(i) { return $("#laReader [data-i=\"" + i + "\"]"); }
  function paintEl(el, mode) {                    // now = جملهٔ جاری، done = خوانده‌شده
    if (!el) return;
    el.style.background = mode === "now" ? "rgba(109,94,252,.16)" : mode === "done" ? "rgba(22,163,74,.10)" : "";
    el.style.boxShadow = mode === "now" ? "inset 0 0 0 1.5px rgba(109,94,252,.5)" : "none";
    if (mode === "now") el.setAttribute("aria-current", "true"); else el.removeAttribute("aria-current");
  }
  function highlight(i, scroll) {
    $$("#laReader [data-i]").forEach(function (el) {
      var n = +el.getAttribute("data-i");
      paintEl(el, n === i ? "now" : (n < i && n < DONE) ? "done" : "");
    });
    if (scroll && i > -1) {
      var el = sentEl(i);
      if (el && el.scrollIntoView) {
        try { el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" }); } catch (e) { el.scrollIntoView(); }
      }
    }
  }
  function markDone(i) { paintEl(sentEl(i), "done"); }
  function paintProgress() {
    var total = SENT.length, pct = progressPct();
    var fill = $("#laBarFill"); if (fill) fill.style.width = pct + "%";
    var bar = $("#laBar"); if (bar) bar.setAttribute("aria-valuenow", String(pct));
    var txt = $("#laProgTxt");
    if (txt) {
      txt.textContent = total
        ? fa(DONE) + " از " + fa(total) + " جمله خوانده شد — " + fa(pct) + "٪" + (IDX > -1 && IDX < total ? " · جملهٔ جاری: " + fa(IDX + 1) : "")
        : "۰ از ۰ جمله";
    }
  }
  /* --- فهرست صداها (فارسی در اولویت) --- */
  function voices() { if (!tts) return []; try { return tts.getVoices() || []; } catch (e) { return []; } }
  function isFa(v) {
    var l = String((v && v.lang) || "").toLowerCase(), n = String((v && v.name) || "").toLowerCase();
    return l.indexOf("fa") === 0 || n.indexOf("persian") > -1 || n.indexOf("farsi") > -1 || n.indexOf("فارسی") > -1;
  }
  function pickedVoice() {
    var vs = voices();
    if (!vs.length) return null;
    if (CFG.voice) {
      var hit = vs.filter(function (v) { return v.voiceURI === CFG.voice || v.name === CFG.voice; })[0];
      if (hit) return hit;
    }
    return vs.filter(isFa)[0] || null;
  }
  function voiceLabel() {
    var v = pickedVoice();
    return v ? String(v.name || v.lang || "صدا").slice(0, 22) : (tts ? "پیش‌فرض مرورگر" : "—");
  }
  function opt(v) { return '<option value="' + esc(v.voiceURI || v.name) + '">' + esc(v.name + " (" + v.lang + ")") + "</option>"; }
  function fillVoices() {
    var sel = $("#laVoice");
    if (!sel) return;
    var vs = voices();
    if (!vs.length) { sel.innerHTML = '<option value="">صدای پیش‌فرض مرورگر</option>'; setKpi("#laKpiVoice", voiceLabel()); return; }
    var faList = vs.filter(isFa), other = vs.filter(function (v) { return !isFa(v); });
    var html = '<option value="">صدای پیش‌فرض مرورگر</option>';
    if (faList.length) html += '<optgroup label="صداهای فارسی">' + faList.map(opt).join("") + "</optgroup>";
    if (other.length) html += '<optgroup label="صداهای دیگر">' + other.map(opt).join("") + "</optgroup>";
    sel.innerHTML = html;
    var want = "";
    if (CFG.voice) {
      var chk = vs.filter(function (v) { return v.voiceURI === CFG.voice || v.name === CFG.voice; })[0];
      if (chk) want = chk.voiceURI || chk.name;
    }
    if (!want && faList[0]) want = faList[0].voiceURI || faList[0].name;
    sel.value = want; setKpi("#laKpiVoice", voiceLabel());
    if (!faList.length) voiceNote("voice", "روی این دستگاه صدای فارسی نصب نیست؛ نزدیک‌ترین صدای موجود استفاده می‌شود. صدا را می‌توانی از همین فهرست عوض کنی.");
    else voiceNote("", "");
  }
  /* --- پخش صوتی --- */
  function stopEstimate() { if (estTimer) { clearInterval(estTimer); estTimer = null; } }
  function stopSpeech() { stopEstimate(); curU = null; if (tts) { try { tts.cancel(); } catch (e) { } } }
  function syncButtons() {
    var can = !!tts && SENT.length > 0;
    var play = $("#laPlay"), pause = $("#laPause"), stop = $("#laStop"), prev = $("#laPrev"), next = $("#laNext");
    if (play) play.disabled = !can;
    if (pause) {
      pause.disabled = !can || !playing;
      pause.setAttribute("aria-pressed", paused ? "true" : "false");
      pause.textContent = paused ? "▶ ادامه" : "⏸ توقف موقت";
    }
    if (stop) stop.disabled = !can || !playing;
    if (prev) prev.disabled = !can || IDX <= 0;
    if (next) next.disabled = !can || IDX >= SENT.length - 1;
    setState(!can ? "آماده" : paused ? "متوقف موقت" : playing ? "در حال پخش" : (SENT.length && DONE >= SENT.length) ? "پایان" : "آماده");
  }
  function startEstimate(i) {                 // اگر رویداد boundary نیاید، پیشرفت را تخمین می‌زنیم
    stopEstimate(); gotBoundary = false; estStart = Date.now();
    estDur = Math.max(900, (SENT[i].raw.length / 13) * 1000 / Math.max(0.6, CFG.rate));
    estTimer = setInterval(function () {
      if (gotBoundary || !playing || IDX !== i) return;
      var frac = clamp((Date.now() - estStart) / estDur, 0, 0.99), el = $("#laWord");
      if (el) el.textContent = "در حال خواندن جملهٔ " + fa(i + 1) + " — حدود " + fa(Math.round(frac * 100)) + "٪ (تخمین)";
    }, 260);
  }
  function markWord(i, charIndex) {
    var raw = SENT[i] ? SENT[i].raw : "";
    if (!raw) return;
    var ci = clamp(charIndex || 0, 0, raw.length);
    var m = raw.slice(ci).match(/^\s*(\S+)/), el = $("#laWord");
    if (el) el.textContent = (m && m[1] ? "واژهٔ جاری: «" + fa(m[1]) + "»" : "در حال خواندن…") + " — " + fa(raw.length ? Math.round(ci / raw.length * 100) : 0) + "٪ از این جمله";
  }
  function speakAt(i) {
    if (!tts || !SENT.length) return;
    if (i < 0) i = 0;
    if (i >= SENT.length) { finishReading(); return; }
    stopSpeech();
    IDX = i; playing = true; paused = false;
    highlight(i, true); paintProgress(); syncButtons();
    var u;
    try { u = new W.SpeechSynthesisUtterance(SENT[i].raw); }
    catch (e) { note("#laTtsMsg", true, "ساخت پیام صوتی در این مرورگر ممکن نشد."); playing = false; syncButtons(); return; }
    var v = pickedVoice();
    if (v) { try { u.voice = v; } catch (e) { } }
    u.lang = (v && v.lang) || "fa-IR";
    u.rate = CFG.rate; u.pitch = CFG.pitch; u.volume = CFG.volume;
    u.onstart = function () { paused = false; startEstimate(i); syncButtons(); };
    u.onboundary = function (ev) { gotBoundary = true; markWord(i, (ev && ev.charIndex) || 0); };
    u.onend = function () {
      stopEstimate();
      if (DONE <= i) DONE = i + 1;
      paintProgress(); markDone(i);
      if (playing && IDX === i) {
        if (i + 1 < SENT.length) setTimeout(function () { if (playing && IDX === i) speakAt(i + 1); }, 90);
        else finishReading();
      }
    };
    u.onerror = function (ev) {
      var code = (ev && ev.error) || "";
      if (code === "interrupted" || code === "canceled") return;
      stopEstimate(); playing = false; paused = false;
      if (code === "not-allowed") note("#laTtsMsg", true, "مرورگر اجازهٔ پخش صدا را نداد؛ یک بار روی صفحه کلیک کن و دوباره «پخش» را بزن.");
      syncButtons();
    };
    curU = u;
    // cancel و speak در برخی مرورگرها به وقفهٔ کوتاه نیاز دارند
    setTimeout(function () {
      try { tts.speak(u); }
      catch (e) { note("#laTtsMsg", true, "پخش صدا در این مرورگر ممکن نشد."); playing = false; syncButtons(); }
    }, 40);
  }
  function finishReading() {
    playing = false; paused = false; stopEstimate();
    if (SENT.length) { DONE = SENT.length; IDX = SENT.length - 1; }
    paintProgress(); syncButtons();
    var el = $("#laWord"); if (el) el.textContent = "خواندن این متن تمام شد.";
  }
  function togglePause() {
    if (!tts || !playing) return;
    try {
      if (paused) { tts.resume(); paused = false; startEstimate(IDX); }
      else { tts.pause(); paused = true; stopEstimate(); }
    } catch (e) { }
    syncButtons();
  }
  function fullStop() {
    stopSpeech(); playing = false; paused = false; highlight(-2, false);
    var el = $("#laWord"); if (el) el.textContent = "پخش متوقف شد.";
    syncButtons();
  }
  function step(d) {
    if (!SENT.length) return;
    var n = clamp((IDX < 0 ? 0 : IDX) + d, 0, SENT.length - 1);
    if (playing) { speakAt(n); return; }
    IDX = n; highlight(n, true); paintProgress(); syncButtons();
    var w = $("#laWord"); if (w) w.textContent = "جملهٔ " + fa(n + 1) + " انتخاب شد.";
  }
  /* --- منابع متن --- */
  function setText(text, label) {
    fullStop();
    SENT = splitSentences(text);
    IDX = -1; DONE = 0;
    renderReader(); syncButtons();
    var el = $("#laWord"); if (el) el.textContent = SENT.length ? "آمادهٔ پخش است." : "—";
    if (label) note("#laSrcMsg", false, label);
  }
  function stripHtml(html) {                   // تگ‌ها پاک می‌شوند، شکست پاراگراف می‌ماند
    var s = String(html || "");
    s = s.replace(/<\s*(script|style)[\s\S]*?<\s*\/\s*\1\s*>/gi, "");
    s = s.replace(/<\s*br\s*\/?\s*>/gi, "\n").replace(/<\s*\/\s*(p|div|li|h[1-6]|tr)\s*>/gi, "\n");
    s = s.replace(/<\s*[^>]+>/g, " ");
    s = s.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"').replace(/&#39;/g, "'").replace(/&hellip;/gi, "…");
    return s.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  }
  function loadLibrary() {
    note("#laSrcMsg", false, "در حال گرفتن فهرست جزوه‌ها…");
    fetch("/api/library/list?grade=8", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return { error: "پاسخ نامعتبر" }; }); })
      .then(function (j) {
        if (!j || !j.ok) { note("#laSrcMsg", true, (j && j.error) || "فهرست جزوه‌ها گرفته نشد."); return; }
        LIB = j.items || [];
        var sel = $("#laLibSel");
        if (!LIB.length) {
          sel.innerHTML = '<option value="">جزوهٔ منتشرشده‌ای نیست</option>';
          note("#laSrcMsg", false, "هنوز جزوهٔ منتشرشده‌ای وجود ندارد؛ مالک سایت می‌تواند از پنل مالک جزوه بسازد.");
          return;
        }
        sel.innerHTML = LIB.map(function (it) {
          return '<option value="' + esc(it.id) + '">' + esc(it.title) + (it.kindFa ? " — " + esc(it.kindFa) : "") + "</option>";
        }).join("");
        note("#laSrcMsg", false, fa(LIB.length) + " جزوه پیدا شد. یکی را انتخاب کن و «بار کردن این جزوه» را بزن.");
      })
      .catch(function () { note("#laSrcMsg", true, "ارتباط با سرور برقرار نشد."); });
  }
  function openLibrary() {
    var sel = $("#laLibSel"), id = sel ? sel.value : "";
    if (!id) { note("#laSrcMsg", true, "اول فهرست را بگیر و یک جزوه انتخاب کن."); return; }
    note("#laSrcMsg", false, "در حال بار کردن جزوه…");
    fetch("/api/library/get?id=" + encodeURIComponent(id), { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return { error: "پاسخ نامعتبر" }; }); })
      .then(function (j) {
        if (!j || !j.ok || !j.item) { note("#laSrcMsg", true, (j && j.error) || "این جزوه بار نشد."); return; }
        var item = j.item, txt = stripHtml(item.format === "html" ? item.body : String(item.body || ""));
        if (!hasText(txt)) { note("#laSrcMsg", true, "متن این جزوه خالی است."); return; }
        var ta = $("#laText"); if (ta) ta.value = txt;
        setText(txt, "جزوهٔ «" + item.title + "» بار شد (" + fa(splitSentences(txt).length) + " جمله).");
      })
      .catch(function () { note("#laSrcMsg", true, "ارتباط با سرور برقرار نشد."); });
  }
  /* نکته‌های درس — assets/notes-g8.json
     {g, books:[{key, subject, lessons:[{id, n, t, s, points:[], formulas:[{n,v}], mistakes:[]}]}]} */
  function loadNotes() {
    var bookSel = $("#laBook"), lesSel = $("#laLesson");
    if (!bookSel || !lesSel) return;
    fetch("assets/notes-g8.json", { cache: "force-cache" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        NOTES = j && j.books && j.books.length ? j : null;
        if (!NOTES) { bookSel.innerHTML = '<option value="">—</option>'; lesSel.innerHTML = '<option value="">—</option>'; return; }
        bookSel.innerHTML = NOTES.books.map(function (b) {
          return '<option value="' + esc(b.key) + '">' + esc(b.subject || b.key) + " (" + fa((b.lessons || []).length) + " درس)</option>";
        }).join("");
        fillLessons();
      })
      .catch(function () {
        bookSel.innerHTML = '<option value="">نکته‌های درس در دسترس نیست</option>';
        lesSel.innerHTML = '<option value="">—</option>';
      });
  }
  function curBook() {
    var k = $("#laBook") ? $("#laBook").value : "";
    return NOTES ? (NOTES.books.filter(function (b) { return b.key === k; })[0] || null) : null;
  }
  function fillLessons() {
    var sel = $("#laLesson"); if (!sel) return;
    var b = curBook();
    if (!b) { sel.innerHTML = '<option value="">—</option>'; return; }
    sel.innerHTML = (b.lessons || []).map(function (l) {
      return '<option value="' + esc(l.id) + '">' + esc((l.n ? l.n + " — " : "") + (l.t || l.id)) + "</option>";
    }).join("");
  }
  function buildFromLesson() {
    var b = curBook(), les = null;
    if (b) {
      var id = $("#laLesson") ? $("#laLesson").value : "";
      les = (b.lessons || []).filter(function (l) { return l.id === id; })[0] || (b.lessons || [])[0];
    }
    if (!b || !les) { note("#laSrcMsg", true, "کتاب و درس را انتخاب کن."); return; }
    var L = [], pts = les.points || [], forms = les.formulas || [], mis = les.mistakes || [];
    L.push((b.subject || b.key) + " — " + (les.n ? les.n + ": " : "") + (les.t || ""));
    if (les.s) L.push(String(les.s));
    if (pts.length) { L.push(""); L.push("نکته‌های کلیدی:"); pts.forEach(function (p, i) { L.push(fa(i + 1) + ". " + String(p)); }); }
    if (forms.length) {
      L.push(""); L.push("فرمول‌ها و قواعد:");
      forms.forEach(function (f, i) {
        var n = (f && (f.n || f.name)) ? String(f.n || f.name) : "";
        var v = (f && (f.v || f.value || f.f)) ? String(f.v || f.value || f.f) : "";
        L.push(fa(i + 1) + ". " + (n ? n + ": " : "") + v);
      });
    }
    if (mis.length) { L.push(""); L.push("اشتباه‌های رایج:"); mis.forEach(function (m, i) { L.push(fa(i + 1) + ". " + String(m)); }); }
    var txt = L.join("\n");
    if (!hasText(txt)) { note("#laSrcMsg", true, "برای این درس متنی ثبت نشده است."); return; }
    var ta = $("#laText"); if (ta) ta.value = txt;
    setText(txt, "متن از " + (b.subject || b.key) + " — " + (les.t || les.id) + " ساخته شد (" + fa(splitSentences(txt).length) + " جمله).");
  }
  /* --- دستیار سایت: POST /api/ai/chat/completions (همان مسیر واقعی رهنما) --- */
  var AI_URL = "/api/ai/chat/completions";
  function aiPayload(q) {
    return {
      messages: [
        { role: "system", content: "تو «رهنما» هستی؛ دستیار آموزشی فارسی‌زبان پایه‌های هفتم تا نهم. پاسخ را کوتاه، روشن و کامل به فارسی بده و مسائل را گام‌به‌گام توضیح بده." },
        { role: "user", content: String(q) }
      ],
      grade: "8",
      context: SENT.length ? sentencesText().slice(0, 1200) : "",
      intent: "chat",
      stream: false
    };
  }
  function pickAnswer(j) {
    if (!j) return "";
    try {
      var c = j.choices && j.choices[0];
      if (c) {
        if (c.message && c.message.content) return String(c.message.content);
        if (c.delta && c.delta.content) return String(c.delta.content);
        if (c.text) return String(c.text);
      }
      return String(j.text || j.answer || j.reply || j.content || j.message || "");
    } catch (e) { return ""; }
  }
  function readStream(body) {          // پاسخ جریانی (SSE)
    var reader = body.getReader(), dec = new TextDecoder(), buf = "", full = "";
    return (function pump() {
      return reader.read().then(function (x) {
        if (x.done) return full;
        buf += dec.decode(x.value, { stream: true });
        var lines = buf.split("\n"); buf = lines.pop() || "";
        lines.forEach(function (ln) {
          ln = ln.trim();
          if (ln.indexOf("data:") !== 0) return;
          var p = ln.slice(5).trim();
          if (!p || p === "[DONE]") return;
          try {
            var o = JSON.parse(p), d = o.choices && o.choices[0] && o.choices[0].delta ? o.choices[0].delta.content : "";
            if (d) full += d;
          } catch (e) { }
        });
        return pump();
      });
    })();
  }
  function askAssistant(q) {
    q = String(q || "").trim();
    var ans = $("#laAnswer");
    if (!q) { if (ans) ans.textContent = "پرسشی نوشته نشده است."; return; }
    if (ans) ans.textContent = "در حال گرفتن پاسخ از دستیار…";
    fetch(AI_URL, {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(aiPayload(q))
    }).then(function (r) {
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          throw new Error((j && (j.error || j.message)) || ("خطای سرور " + r.status));
        });
      }
      var ct = (r.headers.get("Content-Type") || "").toLowerCase();
      if (ct.indexOf("text/event-stream") === 0 && r.body && r.body.getReader) return readStream(r.body);
      return r.json().catch(function () { return {}; }).then(function (j) { return pickAnswer(j); });
    }).then(function (text) {
      text = String(text || "").trim();
      if (!text) throw new Error("پاسخ خالی بود.");
      LAST_ANSWER = text;
      var a = $("#laAnswer"); if (a) a.textContent = text;
      speakPlain(text);
    }).catch(function (e) {
      var m = (e && e.message) ? e.message : "ارتباط با دستیار برقرار نشد.";
      var a = $("#laAnswer");
      if (a) a.textContent = m + "\n(اگر روی نسخهٔ محلی هستی، دستیار آنلاین وصل نیست.)";
    });
  }
  function speakPlain(text) {
    if (!tts) { note("#laSttMsg", true, "پشتیبانی نمی‌شود: این مرورگر بلندخوانی ندارد؛ پاسخ را می‌توانی بخوانی."); return; }
    stopSpeech(); playing = false; paused = false;
    var u;
    try { u = new W.SpeechSynthesisUtterance(String(text).slice(0, 2500)); } catch (e) { return; }
    var v = pickedVoice();
    if (v) { try { u.voice = v; } catch (e) { } }
    u.lang = (v && v.lang) || "fa-IR";
    u.rate = CFG.rate; u.pitch = CFG.pitch; u.volume = CFG.volume;
    try { tts.cancel(); } catch (e) { }
    setTimeout(function () { try { tts.speak(u); } catch (e) { } }, 40);
    syncButtons();
  }
  /* --- پرسش صوتی (میکروفن) و راه بازگشتی نوشتاری --- */
  function setupRecognition() {
    var mic = $("#laMic"), stopBtn = $("#laMicStop"), input = $("#laAskText");
    if (!SR) {
      if (mic) mic.hidden = true;
      if (stopBtn) stopBtn.hidden = true;
      note("#laSttMsg", true, "پشتیبانی نمی‌شود: مرورگر تو «تشخیص گفتار» ندارد. پرسشت را در کادر زیر بنویس و «فرستادن پرسش» را بزن.");
      return;
    }
    if (mic) mic.hidden = false;
    if (stopBtn) stopBtn.hidden = false;
    note("#laSttMsg", false, "میکروفن آماده است. «پرسش صوتی» را بزن و پرسشت را بگو.");
    try {
      REC = new SR();
      REC.lang = "fa-IR"; REC.continuous = false; REC.interimResults = false; REC.maxAlternatives = 1;
    } catch (e) {
      REC = null;
      if (mic) mic.hidden = true;
      if (stopBtn) stopBtn.hidden = true;
      note("#laSttMsg", true, "پشتیبانی نمی‌شود: راه‌اندازی تشخیص گفتار ممکن نشد. پرسشت را بنویس.");
      return;
    }
    REC.onstart = function () { recOn = true; note("#laSttMsg", false, "در حال شنیدن… پرسشت را بگو."); if (mic) mic.disabled = true; };
    REC.onend = function () { recOn = false; if (mic) mic.disabled = false; };
    REC.onerror = function (ev) {
      recOn = false; if (mic) mic.disabled = false;
      var c = (ev && ev.error) || "";
      if (c === "not-allowed" || c === "service-not-allowed") note("#laSttMsg", true, "دسترسی میکروفن داده نشد؛ پرسشت را بنویس.");
      else if (c === "no-speech") note("#laSttMsg", true, "صدایی شنیده نشد؛ دوباره امتحان کن یا پرسش را بنویس.");
      else if (c !== "aborted") note("#laSttMsg", true, "تشخیص گفتار کار نکرد (" + c + ")؛ پرسشت را بنویس.");
    };
    REC.onresult = function (ev) {
      var t = "";
      try { t = String(ev.results[0][0].transcript || "").trim(); } catch (e) { t = ""; }
      if (input && t) input.value = t;
      if (t) { note("#laSttMsg", false, "شنیده شد: «" + t + "»"); askAssistant(t); }
      else note("#laSttMsg", true, "چیزی شنیده نشد؛ دوباره امتحان کن.");
    };
    if (mic) mic.addEventListener("click", function () {
      if (!REC) return;
      if (recOn) { try { REC.stop(); } catch (e) { } return; }
      try { REC.start(); } catch (e) { note("#laSttMsg", true, "شروع ضبط ممکن نشد؛ دوباره امتحان کن."); }
    });
    if (stopBtn) stopBtn.addEventListener("click", function () { if (REC) { try { REC.stop(); } catch (e) { } } });
  }
  /* --- رویدادها --- */
  function readSlider(id, key, outId) {
    var el = $(id);
    if (!el) return;
    el.value = String(CFG[key]);
    var out = $(outId), fmt = key === "volume" ? 2 : 1;
    if (out) out.textContent = faNum((+CFG[key]).toFixed(fmt));
    el.addEventListener("input", function () {
      CFG[key] = +el.value;
      if (out) out.textContent = faNum(CFG[key].toFixed(fmt));
      saveCfg();
    });
  }
  function bind() {
    var ta = $("#laText");
    if (ta) { ta.value = loadDraft(); ta.addEventListener("input", function () { saveDraft(ta.value); }); }
    $("#laUse").addEventListener("click", function () {
      var txt = ta ? ta.value : "";
      if (!hasText(txt)) { note("#laSrcMsg", true, "متنی برای خواندن نیست؛ بنویس، بچسبان یا از جزوه و نکته‌ها بار کن."); return; }
      setText(txt, fa(splitSentences(txt).length) + " جمله آماده شد. دکمهٔ «پخش» را بزن.");
    });
    $("#laClear").addEventListener("click", function () {
      if (ta) ta.value = "";
      saveDraft(""); note("#laSrcMsg", false, ""); setText("", "");
      var el = $("#laWord"); if (el) el.textContent = "—";
    });
    $("#laDemo").addEventListener("click", function () {
      var demo = "قضیهٔ فیثاغورس در مثلث قائم‌الزاویه به کار می‌رود. در هر مثلث قائم‌الزاویه، مربع وتر برابر است با مجموع مربع‌های دو ضلع دیگر.\n" +
        "اگر دو ضلع زاویهٔ راست a و b باشند و وتر c باشد، رابطه چنین است: c² = a² + b².\n" +
        "برای پیدا کردن وتر، ابتدا مربع دو ضلع را جمع کن و سپس جذر بگیر. مثلاً اگر a برابر 3 و b برابر 4 باشد، وتر برابر 5 می‌شود.\n" +
        "نکتهٔ مهم: وتر همیشه بزرگ‌ترین ضلع مثلث قائم‌الزاویه است و در مقابل زاویهٔ ۹۰ درجه قرار دارد.";
      if (ta) ta.value = demo;
      saveDraft(demo); setText(demo, "متن نمونه آماده شد.");
    });
    $("#laLibLoad").addEventListener("click", loadLibrary);
    $("#laLibOpen").addEventListener("click", openLibrary);
    $("#laLibSel").addEventListener("dblclick", openLibrary);
    $("#laBook").addEventListener("change", fillLessons);
    $("#laBuildNotes").addEventListener("click", buildFromLesson);
    $("#laPlay").addEventListener("click", function () {
      if (!tts) { note("#laTtsMsg", true, "پشتیبانی نمی‌شود: این مرورگر بلندخوانی متن ندارد."); return; }
      if (!SENT.length) { note("#laSrcMsg", true, "اول متن را آماده کن."); return; }
      speakAt(DONE >= SENT.length ? 0 : (IDX < 0 ? 0 : IDX));
    });
    $("#laPause").addEventListener("click", togglePause);
    $("#laStop").addEventListener("click", fullStop);
    $("#laPrev").addEventListener("click", function () { step(-1); });
    $("#laNext").addEventListener("click", function () { step(1); });
    readSlider("#laRate", "rate", "#laRateV");
    readSlider("#laPitch", "pitch", "#laPitchV");
    readSlider("#laVol", "volume", "#laVolV");
    $("#laVoice").addEventListener("change", function () {
      CFG.voice = this.value || "";
      saveCfg(); setKpi("#laKpiVoice", voiceLabel());
    });
    $("#laAsk").addEventListener("click", function () { askAssistant($("#laAskText") ? $("#laAskText").value : ""); });
    var askText = $("#laAskText");
    if (askText) askText.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); askAssistant(this.value); } });
    $("#laReadAnswer").addEventListener("click", function () {
      if (!LAST_ANSWER) { note("#laSttMsg", false, "پاسخی برای خواندن نیست؛ اول پرسشی بفرست."); return; }
      speakPlain(LAST_ANSWER);
    });
    D.addEventListener("keydown", function (e) {          // میان‌بر کیبورد
      var tag = String((e.target || {}).tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || tag === "button") return;
      if (e.altKey && e.key === "ArrowLeft") { e.preventDefault(); step(1); return; }
      if (e.altKey && e.key === "ArrowRight") { e.preventDefault(); step(-1); return; }
      if (e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        if (playing) togglePause();
        else { var p = $("#laPlay"); if (p && !p.disabled) p.click(); }
      }
    });
    W.addEventListener("beforeunload", function () { try { if (tts) tts.cancel(); } catch (e) { } });
    D.addEventListener("visibilitychange", function () { if (D.hidden && playing && !paused) togglePause(); });
  }
  /* --- راه‌اندازی --- */
  function start() {
    bind();
    if (!tts) {
      var m = $("#laTtsMsg");
      if (m) m.setAttribute("data-kind", "miss");
      note("#laTtsMsg", true, "پشتیبانی نمی‌شود: این مرورگر «بلندخوانی متن» (speechSynthesis) ندارد؛ می‌توانی متن را بخوانی و از پرسش نوشتاری استفاده کنی.");
      ["#laPlay", "#laPause", "#laStop", "#laPrev", "#laNext"].forEach(function (s) { var el = $(s); if (el) el.disabled = true; });
    } else {
      fillVoices();
      try { if (tts.addEventListener) tts.addEventListener("voiceschanged", fillVoices); else tts.onvoiceschanged = fillVoices; } catch (e) { }
      var tries = 0;                                   // برخی مرورگرها فهرست صداها را با تأخیر می‌دهند
      var t = setInterval(function () { tries++; if (voices().length || tries > 12) { clearInterval(t); fillVoices(); } }, 250);
    }
    setupRecognition();
    loadNotes();
    var draft = loadDraft();
    if (draft) setText(draft, "پیش‌نویس متن قبلی بار شد؛ می‌توانی پخش کنی.");
    else { updateKpis(); paintProgress(); }
    syncButtons();
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start);
  else start();
})();