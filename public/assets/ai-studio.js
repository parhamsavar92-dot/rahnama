/* ============================================================================
   ai-studio.js — مغز و رابط استودیوی هوش مصنوعی رهنما
   · گفتگو با حافظهٔ محلی، جست‌وجو، تغییر نام، حذف و خروجی مارک‌داون
   · پاسخ زندهٔ سرور (SSE) با توقف، تکرار و ویرایش
   · اگر سرور/کلید نبود: پاسخ از پایگاه دانش محلی سایت (بدون تولید متن)
   ========================================================================== */
(function () {
  "use strict";
  if (window.__aiStudio) return;
  window.__aiStudio = true;

  var D = document, W = window;
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };

  var LS_CHATS = "r15:chats";
  var LS_ACTIVE = "r15:activeChat";
  var MAX_CHATS = 60;
  var MAX_INPUT = 8000;

  var PERSONAS = {
    general: { title: "دستیار همه‌کاره", prompt: "تو دستیار هوشمند و جامع آموزشی سامانه رهنما هستی. با لحن صمیمی، دقیق و ساختارمند پاسخ بده." },
    math: { title: "استاد ریاضی و هندسه", prompt: "تو استاد تخصصی ریاضی و هندسه دوره اول متوسطه (پایه‌های ۷، ۸ و ۹) هستی. مسائل را مرحله‌به‌مرحله با فرمول‌های دقیق، ذکر نام قاعده و توضیح روان هر گام حل کن." },
    science: { title: "مدرس علوم تجربی", prompt: "تو مدرس باسابقه علوم تجربی (فیزیک، شیمی، زیست‌شناسی و زمین‌شناسی) هستی. مفاهیم را علمی، با مثال‌های آزمایشگاهی و کاربرد در زندگی روزمره توضیح بده." },
    farsi: { title: "ادبیات و نگارش فارسی", prompt: "تو استاد ادبیات و زبان فارسی هستی. در پاسخ به شعرها معنی روان، آرایه‌های ادبی (تشبیه، استعاره، کنایه، جناس و...) و نکات دستوری و نگارشی را دقیق بیان کن." },
    arabic: { title: "عربی و پیام‌های آسمان", prompt: "تو مدرس زبان عربی و پیام‌های آسمان هستی. ترجمه روان واژه‌ها، قواعد صرف و نحو (فعل ماضی، مضارع، ضمایر، ترکیب‌های وصفی و اضافی) و پیام آیات را موشکافانه شرح بده." },
    english: { title: "مکالمه و زبان انگلیسی", prompt: "You are an expert English teacher. Teach grammar, vocabulary, pronunciation, and daily conversations with simple Persian explanations and clear English examples." },
    exam: { title: "طراح آزمون و تست", prompt: "تو طراح حرفه‌ای آزمون‌های استاندارد و نهایی هستی. سوالات تستی چهارگزینه‌ای و تشریحی همراه با گزینه‌های چالشی، سطح‌بندی (ساده، متوسط، دشوار) و پاسخنامه تشریحی طراحی کن." },
    mindmap: { title: "فلش‌کارت و نقشه ذهنی", prompt: "تو متخصص خلاصه نویسی، طراحی نقشه ذهنی و فلش‌کارت لایتنر هستی. مباحث را در قالب دسته‌بندی‌های درختی، تیترهای کلیدی، تعاریف فشرده و فرمول‌های یک‌خطی مرتب کن." },
    planner: { title: "مشاور و برنامه‌ریز تحصیلی", prompt: "تو مشاور ارشد تحصیلی و انگیزشی هستی. برای دانش‌آموزان جدول برنامه‌ریزی زمان‌بندی‌شده، فواصل مرور فاصله‌دار، تکنیک‌های مدیریت استرس و روش‌های مطالعه پومودورو ارائه بده." }
  };

  var S = {
    chats: [],
    active: null,
    busy: false,
    abort: null,
    web: true,
    think: false,
    attach: null,
    img: null,
    online: null,       /* true | false | null */
    aiReady: null,
    auth: null,
    persona: "general"
  };

  var el = {
    thread: $("#thread"),
    inner: $("#threadInner"),
    welcome: $("#welcome"),
    list: $("#chatList"),
    input: $("#input"),
    send: $("#sendBtn"),
    count: $("#count"),
    title: $("#tbTitle"),
    search: $("#chatSearch"),
    sb: $("#sb"),
    backdrop: $("#backdrop"),
    model: $("#modelSel"),
    grade: $("#gradeSel"),
    chip: $("#netChip"),
    chipTxt: $("#netTxt"),
    quota: $("#quotaNote"),
    attachBox: $("#attachBox")
  };

  /* ---------- ابزار ---------- */
  function fa(n) {
    return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; });
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function nowISO() { return new Date().toISOString(); }

  /* ---------- فایل، تصویر و دانلود ---------- */
  var MAX_FILE_CHARS = 30000;
  function extOf(lang) {
    var m = { js: "js", javascript: "js", ts: "ts", jsx: "jsx", tsx: "tsx", html: "html", htm: "html", css: "css", json: "json", csv: "csv", md: "md", markdown: "md", py: "py", python: "py", java: "java", c: "c", cpp: "cpp", cs: "cs", php: "php", sql: "sql", sh: "sh", bash: "sh", xml: "xml", svg: "svg", yaml: "yml", yml: "yml", txt: "txt", text: "txt", diff: "diff", tex: "tex", latex: "tex" };
    return m[String(lang || "").toLowerCase()] || "txt";
  }
  function downloadText(name, text, mime) {
    try {
      var blob = new Blob([String(text == null ? "" : text)], { type: (mime || "text/plain") + ";charset=utf-8" });
      var a = D.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = String(name || "rahnama-file").replace(/[\\/:*?"<>|]/g, "-").slice(0, 80);
      D.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
      return true;
    } catch (e) { return false; }
  }
  function loadImg(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error("image-load")); };
      im.src = src;
    });
  }
  function shrinkImg(im, max, q) {
    var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
    if (!w || !h) return "";
    var r = Math.min(1, max / Math.max(w, h));
    var c = D.createElement("canvas");
    c.width = Math.max(1, Math.round(w * r)); c.height = Math.max(1, Math.round(h * r));
    var x = c.getContext("2d");
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(im, 0, 0, c.width, c.height);
    try { return c.toDataURL("image/jpeg", q); } catch (e) { return ""; }
  }
  function readImageFile(file, max, q) {
    return new Promise(function (res, rej) {
      var rd = new FileReader();
      rd.onload = function () { loadImg(String(rd.result)).then(function (im) { res(shrinkImg(im, max, q)); }).catch(rej); };
      rd.onerror = function () { rej(new Error("read")); };
      rd.readAsDataURL(file);
    });
  }
  function acceptImage(file) {
    var nm = (file && file.name) || "تصویر";
    readImageFile(file, 1400, 0.86).then(function (d) {
      if (!d) throw new Error("empty-image");
      S.img = { name: nm, data: d, thumb: "" };
      renderAttach();
      loadImg(d).then(function (im) {
        var th = shrinkImg(im, 420, 0.6);
        if (S.img && S.img.data === d && th) { S.img.thumb = th; renderAttach(); }
      }).catch(function () { });
    }).catch(function () {
      if (W.HK && W.HK.toast) W.HK.toast("خواندن تصویر ناموفق بود؛ تصویر دیگری امتحان کن.", "bad");
    });
  }

  function load() {
    try {
      var a = JSON.parse(W.localStorage.getItem(LS_CHATS) || "[]");
      if (Array.isArray(a)) S.chats = a.filter(function (c) { return c && c.id && Array.isArray(c.messages); });
    } catch (e) { S.chats = []; }
    S.active = W.localStorage.getItem(LS_ACTIVE) || null;
  }
  function save() {
    S.chats.sort(function (a, b) { return (b.updated || "").localeCompare(a.updated || ""); });
    if (S.chats.length > MAX_CHATS) S.chats.length = MAX_CHATS;
    try {
      W.localStorage.setItem(LS_CHATS, JSON.stringify(S.chats));
      if (S.active) W.localStorage.setItem(LS_ACTIVE, S.active);
      return;
    } catch (e) { }
    /* حافظه پر شد: ابتدا تصاویرِ گفتگوهای دیگر، سپس متن‌های بلند حذف می‌شوند */
    try {
      S.chats.forEach(function (c) {
        if (c.id === S.active) return;
        (c.messages || []).forEach(function (m) { delete m.image; delete m.img; delete m.thumb; });
      });
      W.localStorage.setItem(LS_CHATS, JSON.stringify(S.chats));
    } catch (e2) { }
  }
  function chat() {
    return S.chats.filter(function (c) { return c.id === S.active; })[0] || null;
  }
  function isNearBottom() {
    var t = el.thread;
    return t.scrollHeight - t.scrollTop - t.clientHeight < 140;
  }
  function scrollDown(force) {
    if (force || isNearBottom()) el.thread.scrollTop = el.thread.scrollHeight;
  }

  /* ---------- مارک‌داون سبک و امن ---------- */
  function inline(s) {
    s = s.replace(/`([^`]+)`/g, function (m, a) { return "<code>" + a + "</code>"; });
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[\s(])__([^_]+)__/g, "$1<strong>$2</strong>");
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (m, t, u) {
      return '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + t + "</a>";
    });
    s = s.replace(/(^|[\s>])(https?:\/\/[^\s<]+)/g, function (m, p, u) {
      return p + '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + u + "</a>";
    });
    return s;
  }

  function md(src) {
    var text = String(src || "").replace(/\r\n/g, "\n");
    var blocks = [];
    text = text.replace(/```([a-zA-Z0-9+#-]*)\n?([\s\S]*?)```/g, function (m, lang, code) {
      var lg = String(lang || "").toLowerCase();
      blocks.push('<pre data-lang="' + esc(lg) + '"><button class="cp" type="button">کپی</button><button class="cdl" type="button" title="دانلود این کد به صورت فایل">دانلود ' + esc(lang ? extOf(lg) : "txt") + '</button><code>' + esc(code.replace(/\n$/, "")) + "</code></pre>");
      return "\n\u0000B" + (blocks.length - 1) + "\u0000\n";
    });

    var lines = text.split("\n");
    var out = [], i = 0, listType = null, para = [];

    function flushPara() {
      if (para.length) {
        out.push("<p>" + inline(esc(para.join("\n")).replace(/\n/g, "<br>")) + "</p>");
        para = [];
      }
    }
    function closeList() { if (listType) { out.push("</" + listType + ">"); listType = null; } }

    while (i < lines.length) {
      var line = lines[i];

      if (/^\u0000B\d+\u0000$/.test(line.trim())) {
        flushPara(); closeList();
        var idx = +line.trim().replace(/\u0000B|\u0000/g, "");
        out.push(blocks[idx] || "");
        i++; continue;
      }

      /* جدول */
      if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])) {
        flushPara(); closeList();
        var head = line.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); });
        i += 2;
        var rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) {
          rows.push(lines[i].trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); }));
          i++;
        }
        var t = "<table><thead><tr>" + head.map(function (h) { return "<th>" + inline(esc(h)) + "</th>"; }).join("") + "</tr></thead><tbody>";
        rows.forEach(function (r) {
          t += "<tr>" + r.map(function (c) { return "<td>" + inline(esc(c)) + "</td>"; }).join("") + "</tr>";
        });
        out.push(t + "</tbody></table>");
        continue;
      }

      var h = /^(#{1,4})\s+(.*)$/.exec(line);
      if (h) { flushPara(); closeList(); out.push("<h" + h[1].length + ">" + inline(esc(h[2])) + "</h" + h[1].length + ">"); i++; continue; }

      if (/^\s*(---|\*\*\*|___)\s*$/.test(line)) { flushPara(); closeList(); out.push("<hr>"); i++; continue; }

      if (/^\s*>\s?/.test(line)) {
        flushPara(); closeList();
        var q = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, "")); i++; }
        out.push("<blockquote>" + inline(esc(q.join("\n")).replace(/\n/g, "<br>")) + "</blockquote>");
        continue;
      }

      var ul = /^\s*[-*•]\s+(.*)$/.exec(line);
      var ol = /^\s*(\d+)[.)]\s+(.*)$/.exec(line);
      if (ul || ol) {
        flushPara();
        var want = ul ? "ul" : "ol";
        if (listType !== want) { closeList(); out.push("<" + want + ">"); listType = want; }
        out.push("<li>" + inline(esc((ul ? ul[1] : ol[2]))) + "</li>");
        i++; continue;
      }

      if (!line.trim()) { flushPara(); closeList(); i++; continue; }

      para.push(line);
      i++;
    }
    flushPara(); closeList();
    return out.join("");
  }

  /* ---------- پایگاه دانش محلی ---------- */
  var KB = null, KB_LOADING = null;
  function norm(s) {
    return String(s || "")
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
      .replace(/[\u064B-\u065F\u0640\u200c]/g, " ")
      .replace(/[^\w\u0600-\u06FF\s]/g, " ").toLowerCase();
  }
  var STOP = "از به با در که این آن را برای هم چه چرا چگونه چی هست است بود شد می تو شما ما او آنها های ها یک دو سه و یا اگر تا بر بی پس هر همه خیلی بهتر خوب کدام کنید کنم بده بگو درباره‌ی".split(/\s+/);
  function words(q) {
    return norm(q).split(/\s+/).filter(function (w) { return w.length > 2 && STOP.indexOf(w) < 0; }).slice(0, 12);
  }
  function ensureKB() {
    if (KB) return Promise.resolve(KB);
    if (KB_LOADING) return KB_LOADING;
    KB_LOADING = fetch("assets/ai-kb.json", { cache: "force-cache" })
      .then(function (r) { return r.json(); })
      .then(function (j) { KB = (j.items || []).map(function (x) {
        return { title: x.title || "", subject: x.subject || "", chapter: x.chapter || "", g: x.g || "",
          url: x.url || "", text: x.text || "", nt: norm(x.title + " " + x.chapter + " " + x.subject) };
      }); return KB; })
      .catch(function () { KB = []; return KB; });
    return KB_LOADING;
  }
  /* جست‌وجوی آزاد و بدون کلید در ویکی‌پدیای فارسی — برای پرسش‌های عمومی */
  function wikiAnswer(q) {
    var url = "https://fa.wikipedia.org/w/api.php?action=query&format=json&origin=*" +
      "&generator=search&gsrlimit=3&gsrsearch=" + encodeURIComponent(q) +
      "&prop=extracts&exintro=1&explaintext=1&exsentences=8";
    return fetch(url, { mode: "cors" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var pages = j && j.query && j.query.pages;
        if (!pages) return null;
        var arr = Object.keys(pages).map(function (k) { return pages[k]; })
          .filter(function (p) { return p.extract && p.extract.length > 60; });
        if (!arr.length) return null;
        return arr.slice(0, 2).map(function (p) {
          return { title: p.title, text: p.extract, url: "https://fa.wikipedia.org/wiki/" + encodeURIComponent(p.title.replace(/ /g, "_")) };
        });
      })
      .catch(function () { return null; });
  }

  function localAnswer(q, grade) {
    return ensureKB().then(function (kb) {
      if (!kb.length) throw new Error("kb");
      var ws = words(q);
      var scored = [];
      kb.forEach(function (it) {
        var sc = 0;
        ws.forEach(function (w) {
          if (it.nt.indexOf(w) > -1) sc += 7;
          if (norm(it.text).indexOf(w) > -1) sc += 1;
        });
        if (sc > 0) {
          if (grade && String(it.g) === String(grade)) sc += 2;
          scored.push({ it: it, sc: sc });
        }
      });
      scored.sort(function (a, b) { return b.sc - a.sc; });
      var top = scored.slice(0, 4);
      var body = top.map(function (x, i) {
        var it = x.it;
        var t = it.text.length > 420 ? it.text.slice(0, 420) + "…" : it.text;
        return "### " + (i + 1) + ". " + (it.title || it.subject + " — " + it.chapter) + "\n\n" +
          (t ? t + "\n\n" : "") +
          (it.url ? "[مطالعهٔ کامل درس](" + it.url + ")" : "");
      }).join("\n\n");

      var needWeb = S.web && top.length < 2;
      var wiki = needWeb ? wikiAnswer(q) : Promise.resolve(null);

      return wiki.then(function (w) {
        var out = "";
        if (w && w.length) {
          out += "### پاسخ از ویکی‌پدیای فارسی\n\n" + w.map(function (p) {
            return "**" + p.title + "**\n\n" + p.text + "\n\n[مطالعهٔ کامل در ویکی‌پدیا](" + p.url + ")";
          }).join("\n\n") + "\n\n";
        }
        if (top.length) {
          out += (out ? "### از پایگاه دانش رهنما\n\n" : "بر پایهٔ پایگاه دانش رهنما:\n\n") + body;
        }
        if (!out) {
          out = "پاسخی پیدا نکردم.\n\n" +
            "برای پاسخ کامل‌تر:\n\n" +
            "- پرسش را با نام کتاب و فصل بنویس؛ مثلاً «ریاضی هشتم، فصل ۵، بردار».\n" +
            "- اتصال اینترنت را بررسی کن تا منابع وب هم جست‌وجو شوند.\n" +
            "- از [جزوه‌ها](jozve.html) یا [لنسیج ای ای](ai-studio.html) هم می‌توانی استفاده کنی.";
        }
        return out;
      });
    });
  }

  /* ---------- فهرست گفتگوها ---------- */
  function groupLabel(iso) {
    var d = new Date(iso || 0), n = new Date();
    var day = 864e5;
    var a = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
    var b = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    var diff = (a - b) / day;
    if (diff <= 0) return "امروز";
    if (diff === 1) return "دیروز";
    if (diff <= 7) return "۷ روز گذشته";
    return "قدیمی‌تر";
  }
  function renderList() {
    var q = norm(el.search.value || "").trim();
    var items = S.chats.slice().sort(function (a, b) { return (b.updated || "").localeCompare(a.updated || ""); });
    if (q) items = items.filter(function (c) { return norm(c.title || "").indexOf(q) > -1 || c.messages.some(function (m) { return norm(m.content).indexOf(q) > -1; }); });
    if (!items.length) {
      el.list.innerHTML = '<p class="sb-empty">' + (q ? "گفتگویی با این واژه پیدا نشد." : "هنوز گفتگویی نداری. اولین پرسشت را بنویس!") + "</p>";
      return;
    }
    var groups = {}, order = [];
    items.forEach(function (c) {
      var g = groupLabel(c.updated);
      if (!groups[g]) { groups[g] = []; order.push(g); }
      groups[g].push(c);
    });
    var html = "";
    order.forEach(function (g) {
      html += '<div class="sb-group"><b>' + g + "</b>";
      groups[g].forEach(function (c) {
        html += '<div class="chat-item' + (c.id === S.active ? " on" : "") + '" data-id="' + c.id + '" role="button" tabindex="0">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:14px;height:14px;flex:0 0 14px;opacity:.65"><path d="M21 12a8 8 0 0 1-8 8H7l-4 3V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z"/></svg>' +
          '<span class="ci-txt">' + esc(c.title || "گفتگوی بی‌نام") + "</span>" +
          '<span class="ci-act"><button data-act="ren" data-id="' + c.id + '" title="تغییر نام" aria-label="تغییر نام">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="m14 6 4 4"/></svg></button>' +
          '<button data-act="del" data-id="' + c.id + '" title="حذف" aria-label="حذف">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg></button></span>' +
          "</div>";
      });
      html += "</div>";
    });
    el.list.innerHTML = html;
  }

  /* ---------- رشتهٔ پیام ---------- */
  function ensureMsgs() {
    var box = $("#msgs");
    if (!box) {
      box = D.createElement("div");
      box.id = "msgs";
      el.inner.appendChild(box);
    }
    return box;
  }
  function avatar(role) {
    return '<span class="av">' + (role === "user" ? "تو" : "ره") + "</span>";
  }
  function actsHtml(role, idx) {
    if (role === "user") {
      return '<div class="msg-acts"><button data-mact="edit" data-i="' + idx + '" type="button">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4l10-10-4-4L4 16v4z"/></svg>ویرایش</button></div>';
    }
    return '<div class="msg-acts">' +
      '<button data-mact="copy" data-i="' + idx + '" type="button" title="کپی متن"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5h10"/></svg>کپی</button>' +
      '<button data-mact="speak" data-i="' + idx + '" type="button" title="خواندن با صدا"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 10v4h4l5 4V6L8 10z"/><path d="M17 9a4 4 0 0 1 0 6"/></svg>خواندن</button>' +
      '<button data-mact="simplify" data-i="' + idx + '" type="button" title="ساده‌تر و کوتاه‌تر کن"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4v10"/><path d="m8 10 4 4 4-4"/><path d="M5 19h14"/></svg>ساده‌تر</button>' +
      '<button data-mact="deepen" data-i="' + idx + '" type="button" title="عمیق‌تر و کامل‌تر کن"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20V10"/><path d="m8 14 4-4 4 4"/><path d="M5 5h14"/></svg>عمیق‌تر</button>' +
      '<button data-mact="continue" data-i="' + idx + '" type="button" title="ادامهٔ پاسخ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h12"/><path d="m13 8 4 4-4 4"/></svg>ادامه</button>' +
      '<button data-mact="cards" data-i="' + idx + '" type="button" title="از این پاسخ فلش‌کارت بساز"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="13" height="9" rx="2"/><path d="M7 18h11a2 2 0 0 0 2-2V9"/></svg>فلش‌کارت</button>' +
      '<button data-mact="dl" data-i="' + idx + '" type="button" title="دانلود این پاسخ به صورت فایل"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>دانلود فایل</button>' +
      '<button data-mact="regen" data-i="' + idx + '" type="button" title="پاسخ تازه"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/></svg>دوباره</button>' +
      "</div>";
  }
  function sourcesHtml(list) {
    if (!list || !list.length) return "";
    var seen = {}, out = [];
    list.forEach(function (s) {
      var key = (s.url || "") + "|" + (s.title || "");
      if (seen[key]) return; seen[key] = 1;
      var label = (s.from && s.from !== "سایت رهنما" ? s.from + " · " : "") + (s.title || "");
      out.push(s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + "</a>" : "<span>" + esc(label) + "</span>");
    });
    return '<div class="sources"><span style="border:0;background:none;padding:0;color:var(--muted)">منابع:</span>' + out.slice(0, 6).join("") + "</div>";
  }
  function renderThread() {
    var c = chat();
    var box = ensureMsgs();
    if (!c || !c.messages.length) {
      el.welcome.style.display = "";
      box.innerHTML = "";
      el.title.textContent = "گفتگوی تازه";
      return;
    }
    el.welcome.style.display = "none";
    box.innerHTML = c.messages.map(function (m, i) {
      var isUser = m.role === "user";
      return '<article class="msg ' + (isUser ? "user" : "bot") + '" data-i="' + i + '">' + avatar(m.role) +
        '<div class="msg-body"><div class="msg-who">' + (isUser ? "تو" : "لنسیج ای ای") + "</div>" +
        (m.img ? '<figure class="msg-att"><img src="' + esc(m.img) + '" alt="تصویر پیوست کاربر" loading="lazy"></figure>' : "") +
        (m.image ? '<figure class="msg-img"><img src="' + esc(m.image) + '" alt="تصویر ساخته‌شده" loading="lazy"><figcaption><a download="rahnama-image-' + (i + 1) + '.jpg" href="' + esc(m.image) + '">دانلود تصویر</a></figcaption></figure>' : "") +
        '<div class="msg-text md">' + md(m.content || "_(بدون متن)_") + "</div>" +
        (m.notice ? '<div class="notice" style="margin-top:8px">' + esc(m.notice) + "</div>" : "") +
        sourcesHtml(m.sources) + actsHtml(m.role, i) + "</div></article>";
    }).join("");
    el.title.textContent = c.title || "گفتگو";
  }

  /* ---------- پیام جدید ---------- */
  function newChat() {
    if (S.busy) stop();
    S.active = null;
    try { W.localStorage.removeItem(LS_ACTIVE); } catch (e) { }
    renderThread(); renderList(); closeSb();
    el.input.focus();
  }
  function openChat(id) {
    if (S.busy) stop();
    S.active = id;
    try { W.localStorage.setItem(LS_ACTIVE, id); } catch (e) { }
    renderThread(); renderList(); closeSb();
    scrollDown(true);
  }
  function deleteChat(id) {
    if (!confirm("این گفتگو حذف شود؟")) return;
    S.chats = S.chats.filter(function (c) { return c.id !== id; });
    if (S.active === id) S.active = null;
    save(); renderList(); renderThread();
  }
  function renameChat(id) {
    var c = S.chats.filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    var t = prompt("نام تازهٔ گفتگو:", c.title || "");
    if (t == null) return;
    c.title = String(t).trim().slice(0, 80) || c.title;
    save(); renderList(); if (S.active === id) el.title.textContent = c.title;
  }

  function detectIntent(t) {
    var s = String(t);
    if (/خلاصه|جمع‌بندی|جمع بندی/i.test(s)) return "summary";
    if (/فرمول|قاعده|رابطهٔ/i.test(s)) return "formula";
    if (/مثال حل|حل کن|گام‌به‌گام|گام به گام/i.test(s)) return "example";
    if (/تمرین|آزمون|سؤال|سوال|چهارگزینه/i.test(s)) return "practice";
    if (/تعریف|یعنی چه|یعنی چی/i.test(s)) return "definition";
    if (/اشتباه|خطای رایج/i.test(s)) return "mistake";
    if (/ساده|ساده‌تر|روان/i.test(s)) return "simple";
    if (/چرا|علت|دلیل/i.test(s)) return "why";
    if (/مقایسه|تفاوت|فرق/i.test(s)) return "compare";
    return "explain";
  }

  function addMsg(role, content, extra) {
    var c = chat();
    if (!c) {
      c = { id: uid(), title: "", created: nowISO(), updated: nowISO(), messages: [] };
      S.chats.unshift(c); S.active = c.id;
      try { W.localStorage.setItem(LS_ACTIVE, c.id); } catch (e) { }
    }
    var m = { role: role, content: content };
    if (extra && extra.sources) m.sources = extra.sources;
    if (extra && extra.notice) m.notice = extra.notice;
    if (extra && extra.img) m.img = extra.img;
    c.messages.push(m);
    c.updated = nowISO();
    if (!c.title && role === "user") {
      var ttl = (extra && extra.title) || content;
      c.title = String(ttl).replace(/\s+/g, " ").trim().slice(0, 42) || "گفتگوی تازه";
    }
    save();
    return m;
  }

  function setBusy(on) {
    S.busy = on;
    el.send.classList.toggle("stop", on);
    el.send.innerHTML = on
      ? '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12 20 4l-8 16-2-6z"/></svg>';
    el.send.setAttribute("aria-label", on ? "توقف" : "ارسال");
  }
  function stop() {
    if (S.abort) { try { S.abort.abort(); } catch (e) { } }
    setBusy(false);
  }

  function appendAssistantShell() {
    renderThread();
    var box = ensureMsgs();
    var wrap = D.createElement("article");
    wrap.className = "msg bot streaming";
    wrap.innerHTML = avatar("assistant") +
      '<div class="msg-body"><div class="msg-who">لنسیج ای ای</div>' +
      '<div class="msg-text md"><div class="thinking"><i></i><i></i><i></i></div></div></div>';
    box.appendChild(wrap);
    scrollDown(true);
    return wrap;
  }

  /* ---------- ساخت تصویر ---------- */
  function wantsImage(t) {
    var s = String(t || "").trim();
    if (!s) return false;
    if (/^\/(عکس|تصویر|نقاشی|image|img)\s+/i.test(s)) return true;
    if (/\b(draw|generate|create|make)\b[^.?!]{0,40}\b(image|picture|illustration|poster|drawing|photo)\b/i.test(s)) return true;
    if (/(عکس|تصویر|نقاشی|طرح|پوستر|تصویرسازی|ایلوستریشن)[^.?!؟]{0,40}(بساز|بکش|تولید|درست کن|رندر|بسازم|بکشید)/.test(s)) return true;
    return false;
  }
  function sendImage(prompt) {
    var text = String(prompt || "").trim().replace(/^\/(عکس|تصویر|نقاشی|image|img)\s+/i, "");
    if (!text) return;
    addMsg("user", text, { title: text });
    el.input.value = ""; autoGrow(); updateCount();
    renderThread(); renderList(); scrollDown(true);

    var shell = appendAssistantShell();
    var textEl = $(".msg-text", shell);
    if (textEl) textEl.innerHTML = '<div class="thinking"><i></i><i></i><i></i></div><div class="img-wait">در حال ساخت تصویر…</div>';
    setBusy(true);
    S.abort = (typeof AbortController !== "undefined") ? new AbortController() : null;

    fetch("/api/ai/image", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: text }),
      signal: S.abort ? S.abort.signal : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) { return { res: res, j: j || {} }; });
    }).then(function (r) {
      if (!r.res.ok || !r.j.image) {
        var msg = r.j.error || "ساخت تصویر انجام نشد.";
        throw { friendly: msg };
      }
      var c2 = chat();
      if (c2) {
        c2.messages.push({ role: "assistant", content: "🎨 تصویر ساخته شد: «" + text + "»", image: r.j.image });
        c2.updated = nowISO(); save();
      }
      setBusy(false); renderThread(); renderList(); scrollDown(true);
    }).catch(function (e) {
      if (e && e.name === "AbortError") { setBusy(false); renderThread(); return; }
      var c2 = chat();
      if (c2) {
        c2.messages.push({ role: "assistant", content: "ساخت تصویر انجام نشد. " + ((e && (e.friendly || e.message)) || "") + "\n\nمی‌توانی همان موضوع را به‌صورت متن از من بخواهی تا توضیح کامل بدهم." });
        c2.updated = nowISO(); save();
      }
      setBusy(false); renderThread(); renderList(); scrollDown(true);
    });
  }

  function send(forced) {
    if (S.busy) { stop(); return; }
    var text = (forced != null ? String(forced) : el.input.value).trim();
    if (!text && !S.attach && !S.img) return;
    if (text.length > MAX_INPUT) text = text.slice(0, MAX_INPUT);
    /* «یک عکس از ... بساز» → مسیر تصویرسازی */
    if (!S.attach && !S.img && wantsImage(text)) { sendImage(text); return; }

    var payloadText = text, attachName = "", filesPayload = null, imgName = "", imgData = "", imgThumb = "";
    if (S.attach) {
      attachName = S.attach.name;
      filesPayload = [{ name: S.attach.name, text: S.attach.text }];
      payloadText = (text ? text + "\n\n" : "") + "📎 فایل «" + S.attach.name + "» برای تحلیل پیوست شد. (" + fa(S.attach.text.length) + " نویسه)";
      S.attach = null;
    }
    if (S.img) {
      imgName = S.img.name; imgData = S.img.data; imgThumb = S.img.thumb || "";
      payloadText = (text || "این تصویر را تحلیل کن.") + "\n\n🖼 تصویر «" + imgName + "» برای تحلیل پیوست شد.";
      S.img = null;
    }
    renderAttach();

    addMsg("user", payloadText, { title: text || imgName || attachName, img: imgThumb || null });
    el.input.value = ""; autoGrow(); updateCount();
    renderThread(); renderList(); scrollDown(true);

    var shell = appendAssistantShell();
    setBusy(true);
    S.abort = (typeof AbortController !== "undefined") ? new AbortController() : null;

    var msgs = chat().messages.slice(-20).map(function (m) { return { role: m.role, content: m.content }; });
    if (!S.web) msgs.unshift({ role: "system", content: "از جست‌وجوی وب استفاده نکن و فقط بر پایگاه دانش سایت تکیه کن." });
    if (S.persona && PERSONAS[S.persona]) {
      msgs.unshift({ role: "system", content: PERSONAS[S.persona].prompt });
    }

    var uiLang = "fa";
    try { uiLang = localStorage.getItem("rhn:lang") || "fa"; } catch (e) { }
    var body = {
      messages: msgs,
      grade: el.grade.value || "",
      intent: detectIntent(text),
      lang: uiLang,
      stream: true
    };
    if (el.model.value) body.provider = el.model.value;
    if (S.think) body.thinking = true;
    if (filesPayload) body.files = filesPayload;
    if (imgData) body.images = [imgData];
    /* گزینه‌های پنل دستیار (حالت، عمق، طول، قالب، لحن، سخت‌گیری، منبع) —
       ai-pro.js آن‌ها را نگه می‌دارد و سرور اعتبارسنجی می‌کند. */
    try {
      if (W.RhnAI && W.RhnAI.payload) body.opts = W.RhnAI.payload();
    } catch (e) { }

    var acc = "", sources = [], notice = "";
    var textEl = $(".msg-text", shell);

    function paint() {
      textEl.innerHTML = md(acc) + '<span class="cursor-blink"></span>';
      scrollDown(false);
    }

    function finish() {
      var c2 = chat();
      if (c2) {
        var m = { role: "assistant", content: acc || "پاسخی دریافت نشد." };
        if (sources.length) m.sources = sources;
        if (notice) m.notice = notice;
        c2.messages.push(m);
        c2.updated = nowISO();
        save();
      }
      setBusy(false);
      renderThread(); renderList(); scrollDown(false);
    }

    fetch("/api/ai/chat/completions", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "Accept": "text/event-stream" },
      body: JSON.stringify(body),
      signal: S.abort ? S.abort.signal : undefined
    }).then(function (res) {
      var left = res.headers.get("X-AI-Quota-Left");
      if (left !== null) el.quota.textContent = "سهم امروز: " + fa(left) + " پرسش";
      if (res.status === 401 || res.status === 503 || res.status === 502) {
        return res.json().catch(function () { return {}; }).then(function (j) {
          throw { fallback: true, message: (j && j.error) || "" };
        });
      }
      if (res.status === 403) {
        return res.json().catch(function () { return {}; }).then(function (j) {
          throw { fatal: true, message: (j && j.error) || "دسترسی به هوش مصنوعی بسته است." };
        });
      }
      if (res.status === 429) {
        return res.json().catch(function () { return {}; }).then(function (j) {
          throw { quota: true, message: (j && j.error) || "سهم امروز تمام شد." };
        });
      }
      if (!res.ok) {
        return res.json().catch(function () { return {}; }).then(function (j) {
          throw { fallback: true, message: (j && j.error) || "خطای سرور" };
        });
      }

      var ct = res.headers.get("Content-Type") || "";
      if (ct.indexOf("text/event-stream") < 0) {
        return res.json().then(function (j) {
          acc = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || j.text || "";
          sources = j.sources || [];
          textEl.innerHTML = md(acc);
        });
      }

      var reader = res.body.getReader();
      var dec = new TextDecoder();
      var buf = "";
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) { paint(); return; }
          buf += dec.decode(r.value, { stream: true });
          var parts = buf.split("\n\n");
          buf = parts.pop();
          parts.forEach(function (ev) {
            ev.split("\n").forEach(function (line) {
              if (line.indexOf("data:") !== 0) return;
              var d = line.slice(5).trim();
              if (!d) return;
              if (d === "[DONE]") return;
              var j;
              try { j = JSON.parse(d); } catch (e) { return; }
              if (j.rahnama) { if (j.rahnama.sources) sources = j.rahnama.sources; return; }
              var ch = j.choices && j.choices[0];
              var t = ch && ((ch.delta && ch.delta.content) || (ch.message && ch.message.content));
              if (typeof t === "string" && t) { acc += t; paint(); }
            });
          });
          return pump();
        });
      }
      return pump();
    }).then(function () {
      if (!acc) acc = "پاسخی از سرور نرسید. یک بار دیگر امتحان کن.";
      finish();
    }).catch(function (e) {
      if (e && e.name === "AbortError") {
        if (!acc) acc = "_(متوقف شد)_";
        finish(); return;
      }
      if (e && e.fatal) {
        acc = "⛔ " + (e.message || "دسترسی به هوش مصنوعی بسته است.");
        notice = "این محدودیت از سوی سرور اعمال شده و با تغییر مرورگر برداشته نمی‌شود.";
        textEl.innerHTML = md(acc); finish(); return;
      }
      if (e && e.quota) {
        acc = "سهم امروز تو تمام شده است. " + (e.message || "");
        notice = "فردا سهم دوباره پر می‌شود. برای سقف بیشتر، مالک سایت از پنل مدیریت تنظیم می‌کند.";
        textEl.innerHTML = md(acc); finish(); return;
      }
      /* پاسخ محلی */
      ensureKB().then(function () { return localAnswer(payloadText.slice(0, 600), el.grade.value); })
        .then(function (ans) {
          acc = ans;
          notice = "دستیار سروری در دسترس نبود؛ این پاسخ از پایگاه دانش خود سایت ساخته شد (بدون تولید متن). " +
            (e && e.message ? "پیام سرور: " + e.message : "");
          textEl.innerHTML = md(acc);
          finish();
        })
        .catch(function () {
          acc = "الان نتوانستم به سرور یا پایگاه دانش دسترسی پیدا کنم. اتصال اینترنت را بررسی کن و دوباره امتحان کن.";
          textEl.innerHTML = md(acc); finish();
        });
    });
  }

  /* ---------- ویرایش، تکرار، کپی، خواندن ---------- */
  function msgAt(i) {
    var c = chat();
    return c && c.messages[i];
  }
  function editMsg(i) {
    var m = msgAt(i);
    if (!m) return;
    el.input.value = m.content;
    autoGrow(); updateCount(); el.input.focus();
    var c = chat();
    c.messages = c.messages.slice(0, i);
    save(); renderThread();
  }
  function regen(i) {
    var c = chat();
    if (!c) return;
    var cut = c.messages.slice(0, i).reverse().filter(function (m) { return m.role === "user"; })[0];
    if (!cut) return;
    var keep = c.messages.slice(0, i);
    if (keep.length && keep[keep.length - 1].role === "user") keep.pop();
    c.messages = keep;
    save(); renderThread();
    el.input.value = cut.content;
    send(cut.content);
  }
  function copyText(t, btn) {
    var done = function () {
      if (!btn) return;
      var old = btn.innerHTML;
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m5 13 4 4L19 7"/></svg>کپی شد';
      btn.classList.add("ok");
      setTimeout(function () { btn.innerHTML = old; btn.classList.remove("ok"); }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, done);
    else {
      var ta = D.createElement("textarea"); ta.value = t; D.body.appendChild(ta); ta.select();
      try { D.execCommand("copy"); } catch (e) { } ta.remove(); done();
    }
  }
  var speaking = null;
  function speak(t, btn) {
    if (!("speechSynthesis" in W)) return;
    if (speaking) { W.speechSynthesis.cancel(); if (speaking === btn) { speaking = null; return; } }
    var u = new SpeechSynthesisUtterance(t);
    u.lang = "fa-IR"; u.rate = 1;
    speaking = btn;
    u.onend = function () { speaking = null; };
    W.speechSynthesis.speak(u);
  }

  /* ---------- خروجی ---------- */
  function exportChat() {
    var c = chat();
    if (!c || !c.messages.length) return;
    var txt = "# " + (c.title || "گفتگو") + "\n\n";
    c.messages.forEach(function (m) {
      txt += (m.role === "user" ? "**تو:** " : "**لنسیج ای ای:** ") + "\n\n" + m.content + "\n\n";
      if (m.sources && m.sources.length) {
        txt += "منابع: " + m.sources.map(function (s) { return s.title || s.url; }).join(" · ") + "\n\n";
      }
    });
    var blob = new Blob([txt], { type: "text/markdown;charset=utf-8" });
    var a = D.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (c.title || "rahnama-chat").replace(/[\\/:*?"<>|]/g, "-").slice(0, 60) + ".md";
    D.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
  }

  /* ---------- ورودی ---------- */
  function autoGrow() {
    el.input.style.height = "auto";
    el.input.style.height = Math.min(el.input.scrollHeight, 190) + "px";
  }
  function updateCount() {
    var n = el.input.value.length;
    el.count.textContent = fa(n) + " / " + fa(MAX_INPUT);
    el.count.style.color = n > MAX_INPUT ? "#d92d20" : "";
  }
  function renderAttach() {
    var h = "";
    if (S.attach) {
      h += '<span class="attach-chip">📎 <span>' + esc(S.attach.name) + "</span>" +
        '<button type="button" id="rmAttach" aria-label="حذف فایل">✕</button></span>';
    }
    if (S.img) {
      h += '<span class="attach-chip attach-img">' + (S.img.thumb ? '<img src="' + esc(S.img.thumb) + '" alt="">' : "🖼") +
        "<span>" + esc(S.img.name) + "</span>" +
        '<button type="button" id="rmImg" aria-label="حذف تصویر">✕</button></span>';
    }
    el.attachBox.innerHTML = h;
  }

  /* ---------- وضعیت ---------- */
  function setNet(state, txt) {
    S.online = state;
    el.chip.classList.toggle("off", state !== true);
    el.chipTxt.textContent = txt;
  }
  function checkHealth() {
    fetch("/api/health", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var ai = j && j.ai;
        if (ai && ai.configured) {
          S.aiReady = true;
          var engines = ai.engines || [];
          if (engines.length) {
            if (engines.length === 1 && engines[0].id === "rahnama") {
              el.model.innerHTML = '<option value="rahnama">رهنما — مدل یکپارچه</option>';
            } else {
              el.model.innerHTML = '<option value="">خودکار — ' + esc(engines[0].label) + "</option>" +
                engines.map(function (e) {
                  return '<option value="' + esc(e.id) + '">' + esc(e.label) + " · " + esc(e.model) + "</option>";
                }).join("");
            }
            setNet(true, "آنلاین · " + engines[0].label);
          } else {
            setNet(true, "آنلاین");
          }
        } else {
          S.aiReady = false;
          setNet(false, "منابع وب + دانش سایت");
        }
      })
      .catch(function () { S.aiReady = false; setNet(false, "حالت محلی"); });
  }
  function checkAuth() {
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var u = j && (j.user || j.me);
        if (u && (u.name || u.email)) {
          S.auth = u;
          var nm = u.name || String(u.email).split("@")[0];
          $("#userName").innerHTML = esc(nm) + "<small>حساب فعال" + (u.isOwner ? " · مالک" : "") + "</small>";
          $("#userAv").textContent = String(nm).trim().charAt(0) || "م";
          $("#userCard").setAttribute("href", "profile.html");
        }
      })
      .catch(function () { });
  }

  /* ---------- نوار کناری موبایل ---------- */
  function openSb() { el.sb.classList.add("open"); el.backdrop.classList.add("on"); }
  function closeSb() { el.sb.classList.remove("open"); el.backdrop.classList.remove("on"); }

  /* ---------- رویدادها ---------- */
  function bind() {
    el.send.addEventListener("click", function () {
      if (S.busy) stop(); else send();
    });
    el.input.addEventListener("input", function () { autoGrow(); updateCount(); });
    el.input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); send(); }
    });
    $("#newChat").addEventListener("click", newChat);
    $("#newChatTop").addEventListener("click", newChat);
    $("#exportBtn").addEventListener("click", exportChat);
    $("#themeBtn").addEventListener("click", function () { if (W.rhnTheme) W.rhnTheme.open(); });
    $("#sbOpen").addEventListener("click", openSb);
    $("#sbClose").addEventListener("click", closeSb);
    el.backdrop.addEventListener("click", closeSb);
    el.search.addEventListener("input", renderList);

    el.list.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]");
      if (b) {
        e.stopPropagation();
        var id = b.getAttribute("data-id");
        if (b.getAttribute("data-act") === "del") deleteChat(id); else renameChat(id);
        return;
      }
      var it = e.target.closest(".chat-item");
      if (it) openChat(it.getAttribute("data-id"));
    });

    var pBar = $("#personaBar");
    if (pBar) {
      pBar.addEventListener("click", function(e) {
        var b = e.target.closest(".persona-btn");
        if (!b) return;
        var p = b.getAttribute("data-persona");
        S.persona = p;
        $$(".persona-btn", pBar).forEach(function(btn) { btn.classList.toggle("active", btn === b); });
        if (PERSONAS[p]) {
          var title = PERSONAS[p].title;
          if (el.title) el.title.textContent = title;
        }
      });
    }

    $("#suggests").addEventListener("click", function (e) {
      var b = e.target.closest("[data-prompt]");
      if (!b) return;
      el.input.value = b.getAttribute("data-prompt");
      autoGrow(); updateCount(); el.input.focus();
      el.input.setSelectionRange(el.input.value.length, el.input.value.length);
    });

    var tb = $("#thinkBtn");
    if (tb) tb.addEventListener("click", function () {
      S.think = !S.think;
      this.classList.toggle("on", S.think);
      this.setAttribute("aria-pressed", S.think ? "true" : "false");
    });
    $("#webBtn").addEventListener("click", function () {
      S.web = !S.web;
      this.classList.toggle("on", S.web);
      this.setAttribute("aria-pressed", S.web ? "true" : "false");
    });
    $("#clearBtn").addEventListener("click", function () {
      el.input.value = ""; autoGrow(); updateCount(); el.input.focus();
    });

    $("#attachBtn").addEventListener("click", function () { $("#fileInput").click(); });
    $("#fileInput").addEventListener("change", function () {
      var f = this.files && this.files[0];
      this.value = "";
      if (!f) return;
      if (/^image\//i.test(f.type)) { acceptImage(f); return; }
      var rd = new FileReader();
      rd.onload = function () {
        var txt = String(rd.result || "");
        var cut = false;
        if (txt.length > MAX_FILE_CHARS) { txt = txt.slice(0, MAX_FILE_CHARS); cut = true; }
        S.attach = { name: f.name, text: txt };
        renderAttach();
        if (cut) { if (W.HK && W.HK.toast) W.HK.toast("فایل بزرگ بود؛ " + fa(MAX_FILE_CHARS) + " نویسهٔ اول خوانده شد."); }
      };
      rd.onerror = function () { if (W.HK && W.HK.toast) W.HK.toast("خواندن فایل ناموفق بود."); };
      rd.readAsText(f);
    });
    /* چسباندن تصویر از کلیپ‌بورد (Ctrl+V) */
    el.input.addEventListener("paste", function (e) {
      var items = (e.clipboardData && e.clipboardData.items) || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf("image/") === 0) {
          var f = items[i].getAsFile();
          if (!f) continue;
          e.preventDefault();
          acceptImage(f);
          break;
        }
      }
    });
    el.attachBox.addEventListener("click", function (e) {
      if (e.target.id === "rmAttach") { S.attach = null; renderAttach(); }
      if (e.target.id === "rmImg") { S.img = null; renderAttach(); }
    });

    /* ورودی صوتی */
    $("#micBtn").addEventListener("click", function () {
      var SR = W.SpeechRecognition || W.webkitSpeechRecognition;
      if (!SR) { alert("مرورگر تو ورودی صوتی را پشتیبانی نمی‌کند."); return; }
      var r = new SR(); r.lang = "fa-IR"; r.interimResults = false;
      this.classList.add("on");
      var self = this;
      r.onresult = function (ev) {
        var t = ev.results[0][0].transcript;
        el.input.value = (el.input.value ? el.input.value + " " : "") + t;
        autoGrow(); updateCount();
      };
      r.onend = function () { self.classList.remove("on"); };
      r.onerror = function () { self.classList.remove("on"); };
      r.start();
    });

    /* مارک‌داون: کپی کد و اکشن پیام‌ها */
    el.thread.addEventListener("click", function (e) {
      var cp = e.target.closest(".cp");
      if (cp) {
        var code = cp.parentNode.querySelector("code");
        copyText(code ? code.textContent : "", cp);
        return;
      }
      var dlc = e.target.closest(".cdl");
      if (dlc) {
        var pre = dlc.closest("pre");
        var ccode = pre ? pre.querySelector("code") : null;
        var lg = pre ? (pre.getAttribute("data-lang") || "") : "";
        downloadText("rahnama-code." + extOf(lg), ccode ? ccode.textContent : "", "text/plain");
        return;
      }
      var b = e.target.closest("[data-mact]");
      if (!b) return;
      var i = +b.getAttribute("data-i");
      var m = msgAt(i);
      if (!m) return;
      var act = b.getAttribute("data-mact");
      if (act === "copy") copyText(m.content, b);
      else if (act === "dl") { var cc = chat(); downloadText(((cc && cc.title) || "rahnama") + ".md", m.content || "", "text/markdown"); }
      else if (act === "speak") speak(m.content, b);
      else if (act === "edit") editMsg(i);
      else if (act === "regen") regen(i);
      else if (W.RhnAI && W.RhnAI.quick) W.RhnAI.quick(act, m, i);
    });

    D.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); newChat(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") { e.preventDefault(); el.sb.classList.contains("open") ? closeSb() : openSb(); }
      if (e.key === "Escape") closeSb();
    });
  }

  function boot() {
    load(); renderList();
    if (S.active && chat()) { renderThread(); scrollDown(true); }
    else { renderThread(); }
    bind(); autoGrow(); updateCount(); checkHealth(); checkAuth();
    /* به ai-pro.js (پنل گزینه‌ها) خبر می‌دهیم که رشتهٔ پیام آماده است */
    try { if (W.RhnAI && W.RhnAI.refresh) W.RhnAI.refresh(); } catch (e) { }
    el.input.focus();
  }

  /* ---------- API عمومی برای افزونه‌های دستیار (ai-pro.js) ---------- */
  W.AIStudio = {
    send: function (t) { send(t); },
    stop: stop,
    isBusy: function () { return S.busy; },
    chat: chat,
    messages: function () { var c = chat(); return (c && c.messages) || []; },
    refresh: function () { renderThread(); renderList(); scrollDown(false); },
    setInput: function (t) { el.input.value = t || ""; autoGrow(); updateCount(); el.input.focus(); },
    grade: function () { return el.grade.value || ""; },
    web: function (on) {
      if (typeof on === "boolean") {
        S.web = on;
        var b = $("#webBtn");
        if (b) { b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); }
      }
      return S.web;
    },
    speak: speak,
    image: sendImage,
    attachImage: acceptImage,
    copy: copyText,
    exportChat: exportChat
  };

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
