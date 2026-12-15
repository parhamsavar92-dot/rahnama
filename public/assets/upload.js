/* ==========================================================================
   رهنما — بارگذاری سریع فایل  |  assets/upload.js
   --------------------------------------------------------------------------
   یک پنجرهٔ واحد برای فرستادن فایل در کلاس مجازی و پیام‌رسان:
     • کشیدن و رها کردن (drag & drop)، انتخاب با کلیک، یا چسباندن از کلیپ‌بورد
     • پیش‌نمایش تصویر، حجم، نوع و حذف هر مورد پیش از ارسال
     • نوار پیشرفت واقعی هر فایل
     • فشرده‌سازی خودکار تصویر در مرورگر (تا ۱۶۰۰ پیکسل، کیفیت ۸۲٪) تا
       روی اینترنت ایران سریع بالا بیاید
     • محدودیت ۷۰۰ کیلوبایت برای هر فایل، همراه با پیام روشن
   API:
     HKUpload.open({ multiple:true, accept:"image/*", note:"", onDone(list) })
     list = [{ id, name, mime, size, url }]
   ========================================================================== */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.HKUpload) return;

  var MAX = 700 * 1024;
  var CSS = '' +
    '.up-bg{position:fixed;inset:0;z-index:2147482000;background:rgba(9,11,24,.55);backdrop-filter:blur(3px);' +
    'display:flex;align-items:center;justify-content:center;padding:18px}' +
    '.up-card{width:100%;max-width:520px;background:#fff;border-radius:20px;box-shadow:0 30px 70px -30px rgba(0,0,0,.5);' +
    'font-family:Vazirmatn,system-ui,sans-serif;direction:rtl;overflow:hidden;animation:upIn .18s ease-out}' +
    '@keyframes upIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}' +
    '.up-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid #eef0f7}' +
    '.up-head b{font-size:14px}.up-x{border:0;background:#f4f5fb;width:30px;height:30px;border-radius:9px;cursor:pointer;font-size:15px;color:#5b6070}' +
    '.up-body{padding:16px}' +
    '.up-drop{border:2px dashed #d9dcef;border-radius:16px;padding:22px 14px;text-align:center;cursor:pointer;' +
    'transition:.18s;background:#fbfbff}' +
    '.up-drop:hover,.up-drop.over{border-color:#5b54f5;background:#f4f2ff}' +
    '.up-drop .ic{font-size:26px;display:block;margin-bottom:6px}' +
    '.up-drop b{display:block;font-size:13px;color:#22253a}' +
    '.up-drop small{display:block;margin-top:5px;font-size:11.5px;color:#7a7f95;line-height:1.8}' +
    '.up-list{margin:12px 0 0;display:grid;gap:8px;max-height:230px;overflow:auto}' +
    '.up-item{display:flex;align-items:center;gap:10px;border:1px solid #eef0f7;border-radius:12px;padding:8px 10px}' +
    '.up-thumb{width:40px;height:40px;border-radius:9px;object-fit:cover;background:#f2f3fa;flex:none;display:grid;place-items:center;font-size:17px}' +
    '.up-meta{flex:1;min-width:0}.up-meta b{display:block;font-size:12px;color:#22253a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.up-meta small{font-size:10.5px;color:#8a8fa5}' +
    '.up-bar{height:4px;border-radius:99px;background:#eef0f7;overflow:hidden;margin-top:5px}' +
    '.up-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#5b54f5,#8b5cf6);transition:width .2s}' +
    '.up-del{border:0;background:#fff;color:#c0392b;cursor:pointer;font-size:14px;width:28px;height:28px;border-radius:8px;flex:none}' +
    '.up-foot{display:flex;gap:8px;padding:0 16px 16px}' +
    '.up-btn{flex:1;border:0;border-radius:12px;padding:12px;font:inherit;font-weight:800;font-size:13px;cursor:pointer;' +
    'background:linear-gradient(135deg,#5b54f5,#8b5cf6);color:#fff}' +
    '.up-btn.ghost{background:#f4f5fb;color:#3a3f57}' +
    '.up-btn:disabled{opacity:.55;cursor:not-allowed}' +
    '.up-note{font-size:11px;color:#8a8fa5;padding:0 16px 12px;line-height:1.8}' +
    '@media(max-width:480px){.up-card{max-width:100%}}';

  function boot() {
    if (D.getElementById("up-css")) return;
    var s = D.createElement("style"); s.id = "up-css"; s.textContent = CSS;
    (D.head || D.documentElement).appendChild(s);
  }
  function fa(n) { return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }
  function sizeTxt(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + " مگابایت" : Math.max(1, Math.round(b / 1024)) + " کیلوبایت"; }
  function ext(f) { var m = /\.([a-z0-9]{2,5})$/i.exec(f.name || ""); return m ? m[1].toUpperCase() : "FILE"; }

  /* فشرده‌سازی تصویر در مرورگر */
  function shrink(file) {
    return new Promise(function (res) {
      if (!/^image\//.test(file.type) || /gif|svg/.test(file.type)) return res(file);
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var max = 1600, w = img.width, h = img.height, sc = Math.min(1, max / Math.max(w, h));
        if (sc === 1 && file.size < MAX) return res(file);
        var cv = D.createElement("canvas");
        cv.width = Math.round(w * sc); cv.height = Math.round(h * sc);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        cv.toBlob(function (b) {
          if (!b) return res(file);
          res(new File([b], (file.name || "image").replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }));
        }, "image/jpeg", 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); res(file); };
      img.src = url;
    });
  }

  function readB64(file) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result)); };
      r.onerror = function () { rej(new Error("خواندن فایل ممکن نشد.")); };
      r.readAsDataURL(file);
    });
  }

  function put(file, onProgress) {
    return readB64(file).then(function (data) {
      return new Promise(function (res, rej) {
        var x = new XMLHttpRequest();
        x.open("POST", "/api/files/put");
        x.setRequestHeader("Content-Type", "application/json");
        x.withCredentials = true;
        x.upload.onprogress = function (e) { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
        x.onload = function () {
          var j = null; try { j = JSON.parse(x.responseText); } catch (e) { }
          if (x.status >= 200 && x.status < 300 && j && j.id) { if (onProgress) onProgress(1); res(j); }
          else rej(new Error((j && j.error) || "بارگذاری ناموفق بود."));
        };
        x.onerror = function () { rej(new Error("اینترنت قطع شد؛ دوباره تلاش کن.")); };
        x.send(JSON.stringify({ name: file.name, mime: file.type || "application/octet-stream", data: data }));
      });
    });
  }

  function open(opt) {
    opt = opt || {};
    boot();
    var multiple = opt.multiple !== false;
    var accept = opt.accept || "image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip";
    var picked = [], done = [], busy = false;

    var bg = D.createElement("div");
    bg.className = "up-bg";
    bg.innerHTML =
      '<div class="up-card" role="dialog" aria-modal="true" aria-label="بارگذاری فایل">' +
      '<div class="up-head"><b>' + (opt.title || "فرستادن فایل") + '</b><button class="up-x" aria-label="بستن">✕</button></div>' +
      '<div class="up-body">' +
      '<div class="up-drop" tabindex="0" role="button"><span class="ic">⬆</span>' +
      '<b>فایل را این‌جا رها کن</b>' +
      '<small>یا کلیک کن · یا از کلیپ‌بورد بچسبان (Ctrl+V)<br>' + (opt.note || "حداکثر ۷۰۰ کیلوبایت برای هر فایل؛ تصویرها خودکار فشرده می‌شوند.") + '</small></div>' +
      '<input type="file" hidden ' + (multiple ? "multiple" : "") + ' accept="' + accept + '">' +
      '<div class="up-list"></div>' +
      '</div>' +
      '<div class="up-note">' + (multiple ? "چند فایل هم‌زمان مجاز است." : "یک فایل.") + '</div>' +
      '<div class="up-foot"><button class="up-btn ghost" data-x>انصراف</button><button class="up-btn" data-send disabled>فرستادن</button></div>' +
      '</div>';
    (D.body || D.documentElement).appendChild(bg);

    var drop = bg.querySelector(".up-drop"), inp = bg.querySelector("input[type=file]"),
      listEl = bg.querySelector(".up-list"), sendBtn = bg.querySelector("[data-send]");

    function paint() {
      listEl.innerHTML = picked.map(function (f, i) {
        var thumb = /^image\//.test(f.type)
          ? '<img class="up-thumb" src="' + f._prev + '" alt="">'
          : '<span class="up-thumb">' + ext(f) + '</span>';
        return '<div class="up-item">' + thumb +
          '<div class="up-meta"><b>' + (f.name || "file") + '</b><small>' + sizeTxt(f.size) + ' · ' + ext(f) + '</small>' +
          '<div class="up-bar"><i data-p="' + i + '"></i></div></div>' +
          '<button class="up-del" data-del="' + i + '" aria-label="حذف">✕</button></div>';
      }).join("");
      sendBtn.disabled = busy || !picked.length;
      sendBtn.textContent = busy ? "در حال فرستادن…" : (picked.length > 1 ? "فرستادن " + fa(picked.length) + " فایل" : "فرستادن");
    }

    function add(files) {
      var arr = Array.prototype.slice.call(files || []);
      arr.forEach(function (f) {
        if (f.size > MAX * 1.6) { W.alert("«" + f.name + "» بزرگ‌تر از حد مجاز است."); return; }
        if (/^image\//.test(f.type)) { try { f._prev = URL.createObjectURL(f); } catch (e) { } }
        picked.push(f);
        if (!multiple) picked = [f];
      });
      if (!multiple) picked = picked.slice(-1);
      paint();
    }

    drop.addEventListener("click", function () { inp.click(); });
    drop.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") inp.click(); });
    inp.addEventListener("change", function () { add(inp.files); inp.value = ""; });
    ["dragenter", "dragover"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("over"); });
    });
    drop.addEventListener("drop", function (e) { if (e.dataTransfer && e.dataTransfer.files) add(e.dataTransfer.files); });
    D.addEventListener("paste", onPaste);
    function onPaste(e) {
      if (!bg.parentNode) { D.removeEventListener("paste", onPaste); return; }
      var items = (e.clipboardData && e.clipboardData.files) || [];
      if (items.length) { e.preventDefault(); add(items); }
    }
    listEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-del]"); if (!b || busy) return;
      picked.splice(+b.getAttribute("data-del"), 1); paint();
    });
    bg.addEventListener("click", function (e) { if (e.target === bg && !busy) close(); });
    bg.querySelector(".up-x").onclick = close;
    bg.querySelector("[data-x]").onclick = close;
    function close() { try { bg.remove(); } catch (e) { } D.removeEventListener("paste", onPaste); }

    sendBtn.onclick = function () {
      if (busy || !picked.length) return;
      busy = true; paint();
      var i = 0;
      function next() {
        if (i >= picked.length) {
          busy = false;
          var out = done.slice();
          close();
          if (opt.onDone) opt.onDone(out);
          return;
        }
        var f = picked[i];
        var bar = bg.querySelector('[data-p="' + i + '"]');
        shrink(f).then(function (sf) {
          if (sf.size > MAX) { throw new Error("«" + sf.name + "» بعد از فشرده‌سازی هم بزرگ است (حداکثر ۷۰۰ کیلوبایت)."); }
          return put(sf, function (p) { if (bar) bar.style.width = Math.round(Math.min(1, p) * 100) + "%"; });
        }).then(function (j) {
          done.push(j); i++; next();
        }).catch(function (er) {
          busy = false; paint();
          W.alert(er.message || "بارگذاری ناموفق بود.");
        });
      }
      next();
    };
    paint();
  }

  W.HKUpload = { open: open, MAX: MAX, shrink: shrink };
})();
