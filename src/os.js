/* ==========================================================================
   رهنما — سرویس‌های نسخهٔ ۷ (Rahnama OS)  |  src/os.js
   --------------------------------------------------------------------------
   این فایل «مغز» پنل‌های تازه است و هیچ‌جای منطق قبلی را عوض نمی‌کند:
     • اعلان‌ها (مرکز پیام سراسری)          /api/notify
     • گزارش رخداد مدیر (audit)             /api/console/audit
     • آمار و مدیریت کاربران                /api/console/*
     • پرچم‌های ویژگی (feature flags)        /api/os/flags
     • تنظیمات کاربر (دسترس‌پذیری/ظاهر)      /api/os/prefs
     • خطاهای مرورگر (تلمتری سبک)            /api/os/errors
     • جعبهٔ مرور فاصله‌دار (SRS)             /api/srs
   همهٔ داده‌ها در همان جدول kv (D1 یا SQLite) و با همان الگوی rev ذخیره
   می‌شوند؛ پس روی Cloudflare و روی VPS یکسان کار می‌کند.
   ========================================================================== */

const CAP = { notify: 200, audit: 400, err: 200 };
const COOKIE_NAME = "hk_sid";

/* ── ابزارهای پایه ──────────────────────────────────────────────────────── */
function J(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}
const E = (m, s) => J({ error: m }, s || 400);
const nowMs = () => Date.now();
function nid(p) {
  const a = crypto.getRandomValues(new Uint8Array(6));
  let s = "";
  for (let i = 0; i < a.length; i++) s += a[i].toString(36);
  return (p || "n") + "_" + Date.now().toString(36) + s.slice(0, 4);
}
function clean(s, n) {
  return String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n || 200);
}
async function sha256hex(s) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(h)).map((x) => x.toString(16).padStart(2, "0")).join("");
}
function cookieOf(req) {
  const m = new RegExp("(?:^|;\\s*)" + COOKIE_NAME + "=([A-Za-z0-9_-]{20,64})").exec(req.headers.get("Cookie") || "");
  return m ? m[1] : "";
}
function clientIp(req) {
  const g = (n) => String(req.headers.get(n) || "").trim();
  return (g("CF-Connecting-IP") || g("X-Real-IP") || "x").slice(0, 60);
}

/* ── خواندن/نوشتن سند در kv با شمارندهٔ نسخه ───────────────────────────── */
async function kvGet(env, key, def) {
  try {
    const r = await env.DB.prepare("SELECT v FROM kv WHERE k = ?").bind(key).first();
    if (!r || !r.v) return def;
    const v = JSON.parse(r.v);
    return v == null ? def : v;
  } catch (e) { return def; }
}
async function kvSet(env, key, val) {
  const js = JSON.stringify(val);
  try {
    await env.DB.prepare("INSERT INTO kv(k,v,rev) VALUES(?,?,1) ON CONFLICT(k) DO UPDATE SET v = excluded.v, rev = kv.rev + 1")
      .bind(key, js).run();
    return true;
  } catch (e) {
    try {
      await env.DB.prepare("UPDATE kv SET v = ?, rev = rev + 1 WHERE k = ?").bind(js, key).run();
      return true;
    } catch (e2) { return false; }
  }
}

/* ── سقف نرخ ساده روی همان جدول rate ───────────────────────────────────── */
async function limit(env, key, max, windowMs) {
  const t = nowMs();
  try {
    const r = await env.DB.prepare("SELECT n, reset FROM rate WHERE k = ?").bind(key).first();
    if (!r || !r.reset || r.reset < t) {
      await env.DB.prepare("INSERT INTO rate(k,n,reset) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n = 1, reset = excluded.reset")
        .bind(key, t + windowMs).run();
      return true;
    }
    if (r.n >= max) return false;
    await env.DB.prepare("UPDATE rate SET n = n + 1 WHERE k = ?").bind(key).run();
    return true;
  } catch (e) { return true; }
}

/* ── کاربر جاری از روی کوکی نشست ───────────────────────────────────────── */
async function meOf(env, req) {
  const tk = cookieOf(req);
  if (!tk) return null;
  try {
    const th = await sha256hex(tk);
    const r = await env.DB.prepare(
      "SELECT u.json AS json FROM sessions s JOIN users u ON u.id = s.uid WHERE s.th = ? AND s.exp > ?"
    ).bind(th, nowMs()).first();
    if (!r || !r.json) return null;
    const u = JSON.parse(r.json);
    if (u.banned && !u.isOwner) return null;
    return u;
  } catch (e) { return null; }
}
function isStaff(me) {
  /* داشتن «تگ ادمین» هم کافی است: اگر مالک فقط تگ بدهد و نقش را دست نزند،
     کاربر باید همان لحظه به پنل ادمین دسترسی بگیرد. */
  return !!me && (me.isOwner || me.role === "owner" || me.role === "admin" ||
    me.role === "teacher" || me.role === "deputy" || !!me.adminTag);
}
function isOwner(me) { return !!me && (me.isOwner || me.role === "owner"); }
function pubUser(u) {
  if (!u) return null;
  return {
    id: u.id, name: u.name || "کاربر", email: u.email || "", role: u.role || "student",
    roleFa: u.roleFa || "", grade: u.grade || "", school: u.school || "", banned: !!u.banned,
    verified: !!u.verified, isOwner: !!u.isOwner, lastAt: +u.lastAt || 0, createdAt: +u.createdAt || 0,
    lessonsRead: +u.lessonsRead || 0, exams: +u.exams || 0, studyMinutes: +u.studyMinutes || 0
  };
}

/* ── audit ──────────────────────────────────────────────────────────────── */
async function audit(env, me, action, target, meta) {
  try {
    const list = await kvGet(env, "os:audit", []);
    list.unshift({
      id: nid("a"), t: nowMs(), by: me ? me.id : "", byName: me ? (me.name || "") : "سیستم",
      action: clean(action, 60), target: clean(target, 120), meta: meta ? clean(meta, 300) : ""
    });
    await kvSet(env, "os:audit", list.slice(0, CAP.audit));
  } catch (e) { /* audit نباید عملیات اصلی را بشکند */ }
}

/* ── پخش رویداد زنده (اگر لایهٔ live در دسترس باشد) ─────────────────────── */
async function pingLive(env, topic) {
  try {
    const m = await import("./live.js");
    if (m && typeof m.publishLive === "function") await m.publishLive(topic, null);
  } catch (e) { /* بی‌اهمیت */ }
}

/* ── اعلان‌ها ───────────────────────────────────────────────────────────── */
async function notifyList(env, me) {
  const all = await kvGet(env, "os:notify", []);
  const t = nowMs();
  const mine = (await kvGet(env, "os:read:" + (me ? me.id : "guest"), [])) || [];
  const seen = new Set(mine);
  const items = (Array.isArray(all) ? all : []).filter((n) => {
    if (!n || !n.id) return false;
    if (n.until && n.until < t) return false;
    if (!n.audience || n.audience === "all") return true;
    if (!me) return false;
    if (n.audience === "students") return me.role === "student";
    if (n.audience === "staff") return ["teacher", "deputy", "admin", "owner"].indexOf(me.role) > -1 || me.isOwner;
    if (n.audience === "owner") return isOwner(me);
    if (n.audience.indexOf("uid:") === 0) return n.audience.slice(4) === me.id;
    return true;
  }).map((n) => ({
    id: n.id, t: n.t, title: n.title, body: n.body, level: n.level || "info",
    pin: !!n.pin, byName: n.byName || "", read: seen.has(n.id)
  }));
  items.sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.t - a.t);
  return { items: items.slice(0, 60), unread: items.filter((x) => !x.read).length, at: t };
}

/* ── پرچم‌های ویژگی ─────────────────────────────────────────────────────── */
const FLAG_DEF = {
  signup: true, ai: true, messenger: true, exams: true, community: true,
  library: true, hub: true, maintenance: false, notice: ""
};
function cleanFlags(src) {
  const s = (src && typeof src === "object") ? src : {};
  const o = Object.assign({}, FLAG_DEF);
  for (const k of ["signup", "ai", "messenger", "exams", "community", "library", "hub", "maintenance"]) {
    if (typeof s[k] === "boolean") o[k] = s[k];
  }
  o.notice = clean(s.notice, 240);
  return o;
}

/* ── آمار کنسول ─────────────────────────────────────────────────────────── */
async function consoleStats(env) {
  const out = {
    users: 0, students: 0, staff: 0, banned: 0, online: 0,
    jozve: 0, abuseOpen: 0, sessions: 0, notifications: 0, errors: 0
  };
  try {
    const rows = await env.DB.prepare("SELECT json FROM users").all();
    const list = (rows && rows.results) || [];
    out.users = list.length;
    for (const r of list) {
      let u = null; try { u = JSON.parse(r.json); } catch (e) { continue; }
      if (!u) continue;
      if (u.banned) out.banned++;
      if (u.role === "student") out.students++;
      else out.staff++;
    }
  } catch (e) { }
  const one = async (sql) => { try { const r = await env.DB.prepare(sql).first(); return r ? (+r.n || 0) : 0; } catch (e) { return 0; } };
  out.jozve = await one("SELECT COUNT(*) AS n FROM jozve");
  out.sessions = await one("SELECT COUNT(*) AS n FROM sessions WHERE exp > " + nowMs());
  out.abuseOpen = await one("SELECT COUNT(*) AS n FROM abuse WHERE status IS NULL OR status = 'open'");
  try {
    const p = await env.DB.prepare("SELECT COUNT(*) AS n FROM presence WHERE seen > ?").bind(nowMs() - 90000).first();
    out.online = p ? (+p.n || 0) : 0;
  } catch (e) { }
  const nt = await kvGet(env, "os:notify", []);
  out.notifications = Array.isArray(nt) ? nt.length : 0;
  const er = await kvGet(env, "os:err", []);
  out.errors = Array.isArray(er) ? er.length : 0;
  return out;
}

/* ── وضعیت سلامت با جزئیات ──────────────────────────────────────────────── */
async function osPing(env) {
  const t0 = nowMs();
  let db = false, users = 0, tables = 0;
  try {
    const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first();
    users = r ? +r.n || 0 : 0; db = true;
    try {
      const t = await env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'").first();
      tables = t ? +t.n || 0 : 0;
    } catch (e) { }
  } catch (e) { db = false; }
  return {
    ok: db, online: true, server: "d1", at: nowMs(),
    db: { ok: db, latencyMs: nowMs() - t0, users, tables }
  };
}

/* ── ورودی اصلی ────────────────────────────────────────────────────────── */
export async function handleOs(req, env, route, method, body, q) {
  if (!(route === "os" || route.indexOf("os/") === 0 ||
        route === "notify" || route.indexOf("notify/") === 0 ||
        route === "console" || route.indexOf("console/") === 0 ||
        route === "srs" || route.indexOf("srs/") === 0 ||
        route === "files" || route.indexOf("files/") === 0)) return null;

  const me = await meOf(env, req);

  /* ── سلامت ───────────────────────────────────────────────────────────── */
  if (route === "os/ping" && method === "GET") {
    const p = await osPing(env);
    return J(Object.assign({ version: env.__VERSION || "7.0.0" }, p));
  }

  if (route === "os/flags" && method === "GET") {
    const f = cleanFlags(await kvGet(env, "os:flags", null));
    return J({ flags: f });
  }
  if (route === "os/flags" && method === "POST") {
    if (!isStaff(me)) return E("این بخش فقط برای مدیر است.", 403);
    const f = cleanFlags(body);
    await kvSet(env, "os:flags", f);
    await audit(env, me, "flags:set", "os:flags", JSON.stringify(f).slice(0, 200));
    await pingLive(env, "settings");
    return J({ ok: true, flags: f });
  }

  /* ── نمای کلی برای «مرکز فرمان» ─────────────────────────────────────── */
  if (route === "os/overview" && method === "GET") {
    const t0 = nowMs();
    const n = await notifyList(env, me);
    const flags = cleanFlags(await kvGet(env, "os:flags", null));
    let online = 0;
    try {
      const p = await env.DB.prepare("SELECT COUNT(*) AS n FROM presence WHERE seen > ?").bind(nowMs() - 90000).first();
      online = p ? +p.n || 0 : 0;
    } catch (e) { }
    let jozve = 0, myJozve = 0;
    try {
      const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM jozve").first();
      jozve = r ? +r.n || 0 : 0;
      if (me) {
        const r2 = await env.DB.prepare("SELECT COUNT(*) AS n FROM jozve WHERE uid = ?").bind(me.id).first();
        myJozve = r2 ? +r2.n || 0 : 0;
      }
    } catch (e) { }
    return J({
      ok: true, at: nowMs(), version: env.__VERSION || "7.0.0",
      latencyMs: nowMs() - t0, online, flags,
      me: pubUser(me), notify: n, jozve: { all: jozve, mine: myJozve }
    });
  }

  /* ── اعلان‌ها ────────────────────────────────────────────────────────── */
  if ((route === "notify" || route === "notify/list") && method === "GET") {
    return J(await notifyList(env, me));
  }
  if (route === "notify" && method === "POST") {
    if (!isStaff(me)) return E("فقط مدیر می‌تواند اعلان بفرستد.", 403);
    const title = clean(body.title, 120);
    const text = clean(body.body, 800);
    if (!title) return E("عنوان اعلان لازم است.");
    let aud = ["all", "students", "staff", "owner"].indexOf(String(body.audience)) > -1 ? String(body.audience) : "all";
    /* پیام مستقیم به یک کاربر مشخص: audience = "uid:<id>".
       این پیام فقط در فهرست اعلان‌های همان کاربر دیده می‌شود. */
    if (String(body.audience || "").indexOf("uid:") === 0) {
      if (!(isOwner(me) || me.role === "admin")) return E("ارسال پیام مستقیم فقط با مالک یا مدیر است.", 403);
      const tid = clean(String(body.audience).slice(4), 80);
      if (!tid) return E("کاربر مقصد مشخص نیست.", 400);
      let target = null;
      try { target = await env.DB.prepare("SELECT json FROM users WHERE id = ?").bind(tid).first(); } catch (e) { }
      if (!target) return E("کاربر مقصد پیدا نشد.", 404);
      aud = "uid:" + tid;
    }
    const n = {
      id: nid("nt"), t: nowMs(), title, body: text,
      level: ["info", "ok", "warn", "danger"].indexOf(String(body.level)) > -1 ? String(body.level) : "info",
      audience: aud, pin: !!body.pin, by: me.id, byName: me.name || "",
      until: body.until ? nowMs() + Math.min(Math.max(+body.until, 0), 30 * 864e5) : 0
    };
    const list = await kvGet(env, "os:notify", []);
    const out = [n].concat(Array.isArray(list) ? list : []).slice(0, CAP.notify);
    await kvSet(env, "os:notify", out);
    await audit(env, me, "notify:send", aud, title);
    await pingLive(env, "notify");
    return J({ ok: true, item: n });
  }
  if (route === "notify/read" && method === "POST") {
    const ids = Array.isArray(body.ids) ? body.ids.map((x) => clean(x, 40)).filter(Boolean) : [];
    if (!ids.length) return J({ ok: true, unread: (await notifyList(env, me)).unread });
    const key = "os:read:" + (me ? me.id : "guest");
    const cur = (await kvGet(env, key, [])) || [];
    const set = new Set(cur.concat(ids));
    await kvSet(env, key, Array.from(set).slice(-400));
    return J({ ok: true, unread: (await notifyList(env, me)).unread });
  }
  if (route.indexOf("notify/") === 0 && method === "DELETE") {
    if (!isStaff(me)) return E("این بخش فقط برای مدیر است.", 403);
    const id = clean(route.slice(7), 40);
    const list = await kvGet(env, "os:notify", []);
    const out = (Array.isArray(list) ? list : []).filter((n) => n && n.id !== id);
    await kvSet(env, "os:notify", out);
    await audit(env, me, "notify:delete", id, "");
    await pingLive(env, "notify");
    return J({ ok: true, removed: list.length - out.length });
  }

  /* ── تنظیمات کاربر ───────────────────────────────────────────────────── */
  if (route === "os/prefs" && method === "GET") {
    if (!me) return J({ prefs: null, guest: true });
    return J({ prefs: (await kvGet(env, "os:prefs:" + me.id, null)), guest: false });
  }
  if (route === "os/prefs" && method === "POST") {
    if (!me) return E("برای ذخیرهٔ تنظیمات باید وارد شوی.", 401);
    const src = (body && typeof body === "object") ? body : {};
    const p = {
      fontScale: Math.min(Math.max(+src.fontScale || 100, 85), 140),
      lineHeight: Math.min(Math.max(+src.lineHeight || 1.8, 1.4), 2.6),
      contrast: src.contrast === "high" ? "high" : "normal",
      motion: src.motion === "off" ? "off" : "on",
      theme: ["light", "dark", "auto"].indexOf(String(src.theme)) > -1 ? String(src.theme) : "auto",
      grade: ["7", "8", "9"].indexOf(String(src.grade)) > -1 ? String(src.grade) : "",
      at: nowMs()
    };
    await kvSet(env, "os:prefs:" + me.id, p);
    return J({ ok: true, prefs: p });
  }

  /* ── خطاهای مرورگر ───────────────────────────────────────────────────── */
  if (route === "os/errors" && method === "POST") {
    if (!(await limit(env, "oserr:" + clientIp(req), 30, 36e5))) return J({ ok: false, dropped: true });
    const msg = clean(body.msg || body.message, 300);
    if (!msg) return J({ ok: true });
    const list = await kvGet(env, "os:err", []);
    list.unshift({
      id: nid("er"), t: nowMs(), msg, url: clean(body.url, 200),
      line: +body.line || 0, col: +body.col || 0, stack: clean(body.stack, 600),
      uid: me ? me.id : "", ua: clean(req.headers.get("User-Agent"), 120)
    });
    await kvSet(env, "os:err", list.slice(0, CAP.err));
    return J({ ok: true });
  }
  if (route === "os/errors" && method === "GET") {
    if (!isOwner(me)) return E("این بخش مخصوص مالک سایت است.", 403);
    return J({ items: (await kvGet(env, "os:err", [])).slice(0, 100) });
  }

  /* ── SRS: جعبهٔ مرور فاصله‌دار ───────────────────────────────────────── */
  if (route === "srs" && method === "GET") {
    if (!me) return J({ cards: {}, guest: true });
    return J({ cards: (await kvGet(env, "os:srs:" + me.id, {})) || {}, guest: false });
  }
  if (route === "srs" && method === "POST") {
    if (!me) return E("برای ذخیرهٔ مرور باید وارد شوی.", 401);
    const src = (body && body.cards && typeof body.cards === "object") ? body.cards : {};
    const out = {};
    let n = 0;
    for (const k of Object.keys(src)) {
      if (n++ > 3000) break;
      const c = src[k] || {};
      out[clean(k, 80)] = {
        box: Math.min(Math.max(+c.box || 0, 0), 6),
        due: +c.due || 0, seen: +c.seen || 0, ok: +c.ok || 0, bad: +c.bad || 0, at: +c.at || 0
      };
    }
    await kvSet(env, "os:srs:" + me.id, out);
    return J({ ok: true, count: Object.keys(out).length });
  }

  /* ── کنسول مدیریت ────────────────────────────────────────────────────── */
  if (route === "console/stats" && method === "GET") {
    if (!isStaff(me)) return E("این بخش فقط برای مدیر است.", 403);
    return J({ ok: true, stats: await consoleStats(env), flags: cleanFlags(await kvGet(env, "os:flags", null)) });
  }

  if (route === "console/users" && method === "GET") {
    if (!isStaff(me)) return E("این بخش فقط برای مدیر است.", 403);
    const qq = clean(q.q, 60).toLowerCase();
    const roleF = clean(q.role, 20);
    let rows = [];
    try { rows = (await env.DB.prepare("SELECT json FROM users").all()).results || []; } catch (e) { rows = []; }
    let list = [];
    for (const r of rows) {
      let u = null; try { u = JSON.parse(r.json); } catch (e) { continue; }
      const p = pubUser(u);
      if (!p) continue;
      if (roleF && p.role !== roleF) continue;
      if (qq && !((p.name || "").toLowerCase().includes(qq) || (p.email || "").toLowerCase().includes(qq))) continue;
      list.push(p);
    }
    list.sort((a, b) => b.lastAt - a.lastAt);
    return J({ ok: true, total: list.length, users: list.slice(0, 300) });
  }

  if (route === "console/users" && method === "POST") {
    if (!isStaff(me)) return E("این بخش فقط برای مدیر است.", 403);
    const id = clean(body.id, 60);
    const action = clean(body.action, 20);
    if (!id) return E("شناسهٔ کاربر لازم است.");
    const row = await env.DB.prepare("SELECT json FROM users WHERE id = ?").bind(id).first();
    if (!row || !row.json) return E("کاربر پیدا نشد.", 404);
    const u = JSON.parse(row.json);
    if ((u.isOwner || u.role === "owner")) return E("حساب مالک سایت قابل تغییر نیست.", 403);
    if (action === "role") {
      if (!isOwner(me)) return E("تغییر نقش فقط با مالک سایت است.", 403);
      const r = String(body.role || "");
      const map = { student: "دانش‌آموز", teacher: "دبیر", deputy: "ناظم", mobasser: "مبصر", admin: "مدیر" };
      if (!map[r]) return E("نقش نامعتبر است.");
      u.role = r; u.roleFa = map[r];
    } else if (action === "ban") { u.banned = true; }
    else if (action === "unban") { u.banned = false; }
    else if (action === "verify") { u.verified = true; }
    else if (action === "kick") {
      await env.DB.prepare("DELETE FROM sessions WHERE uid = ?").bind(id).run();
    } else if (action === "suffix") {
      u.suffix = clean(body.suffix, 40);
    } else return E("عملیات ناشناخته است.");

    if (action !== "kick") {
      await env.DB.prepare("UPDATE users SET json = ? WHERE id = ?").bind(JSON.stringify(u), id).run();
      if (action === "ban") await env.DB.prepare("DELETE FROM sessions WHERE uid = ?").bind(id).run();
    }
    await audit(env, me, "user:" + action, u.email || id, action === "role" ? u.role : "");
    await pingLive(env, "admin");
    return J({ ok: true, user: pubUser(u) });
  }

  if (route === "console/audit" && method === "GET") {
    if (!isStaff(me)) return E("این بخش فقط برای مدیر است.", 403);
    return J({ items: (await kvGet(env, "os:audit", [])).slice(0, 150) });
  }

  if (route === "console/export" && method === "GET") {
    if (!isOwner(me)) return E("خروجی کامل فقط برای مالک سایت است.", 403);
    const stats = await consoleStats(env);
    const flags = cleanFlags(await kvGet(env, "os:flags", null));
    const notify = await kvGet(env, "os:notify", []);
    return J({
      ok: true, exportedAt: new Date().toISOString(), version: env.__VERSION || "7.0.0",
      stats, flags, notify, note: "این خروجی هیچ رمز یا نشستی ندارد و برای پشتیبان‌گیری امن است."
    });
  }

  /* ══════════ فایل‌ها: بارگذاری سریع با پیش‌نمایش ══════════
     فایل‌های کوچک (تا ۷۰۰ کیلوبایت) در همان دیتابیس ذخیره می‌شوند تا بدون
     سرویس جانبی و بدون هزینهٔ اضافه، بین گوشی و رایانه و کلاس هم‌زمان کار
     کنند. تصویرها پیش از ارسال در مرورگر فشرده می‌شوند، پس حجم کم می‌ماند. */
  if (route === "files/put" && method === "POST") {
    if (!me) return E("برای بارگذاری فایل باید وارد حساب شوی.", 401);
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, name TEXT, mime TEXT, size INTEGER, uid TEXT, at INTEGER, data TEXT)"
    ).run();
    const raw = String(body.data || "");
    if (!raw) return E("فایلی انتخاب نشده است.");
    const b64 = raw.indexOf(",") >= 0 ? raw.slice(raw.indexOf(",") + 1) : raw;
    if (b64.length > 1000000) return E("حجم فایل زیاد است؛ حداکثر ۷۰۰ کیلوبایت.", 413);
    const mime = clean(body.mime, 80) || "application/octet-stream";
    if (!/^(image\/|application\/pdf|text\/|audio\/|video\/)/.test(mime)) {
      return E("این نوع فایل پشتیبانی نمی‌شود.");
    }
    const id = nid("f");
    const name = clean(body.name, 120) || "file";
    const size = Math.round(b64.length * 0.75);
    await env.DB.prepare("INSERT INTO files (id,name,mime,size,uid,at,data) VALUES (?,?,?,?,?,?,?)")
      .bind(id, name, mime, size, me.id, nowMs(), b64).run();
    return J({ ok: true, id, name, mime, size, url: "/api/files/get?id=" + id });
  }

  if (route === "files/get" && method === "GET") {
    if (!me) return E("برای دیدن فایل وارد حساب شو.", 401);
    const id = String((q && q.id) || "");
    if (!/^f_[A-Za-z0-9_-]{4,40}$/.test(id)) return E("شناسهٔ فایل نامعتبر است.", 400);
    let row = null;
    try { row = await env.DB.prepare("SELECT name,mime,data FROM files WHERE id = ?").bind(id).first(); } catch (e) { row = null; }
    if (!row) return E("فایل پیدا نشد.", 404);
    const bin = atob(row.data);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const headers = {
      "Content-Type": row.mime || "application/octet-stream",
      "Cache-Control": "private, max-age=604800",
      "Content-Disposition": 'inline; filename="' + encodeURIComponent(row.name || "file") + '"',
      "X-Content-Type-Options": "nosniff"
    };
    return new Response(buf, { status: 200, headers });
  }

  /* ══════════ ادمین‌ها و تگ‌ها (فقط مالک) ══════════ */
  if (route === "console/admins" && method === "GET") {
    if (!isOwner(me)) return E("این بخش فقط برای مالک سایت است.", 403);
    let rows = [];
    try { rows = (await env.DB.prepare("SELECT json FROM users").all()).results || []; } catch (e) { rows = []; }
    const staff = [];
    for (const r of rows) {
      let u = null; try { u = JSON.parse(r.json); } catch (e) { continue; }
      if (!u || u.isOwner) continue;
      if (["admin", "teacher", "deputy", "mobasser"].indexOf(String(u.role)) < 0) continue;
      staff.push({
        id: u.id, name: u.name || "", email: u.email || "", role: u.role,
        roleFa: u.roleFa || "", tag: u.adminTag || "", verified: !!u.verified,
        banned: !!u.banned, lastAt: u.lastAt || 0
      });
    }
    staff.sort((a, b) => b.lastAt - a.lastAt);
    return J({ ok: true, total: staff.length, staff: staff.slice(0, 200) });
  }

  if (route === "console/admins" && method === "POST") {
    if (!isOwner(me)) return E("تعیین ادمین فقط با مالک سایت است.", 403);
    const id = clean(body.id, 60);
    if (!id) return E("شناسهٔ کاربر لازم است.");
    const row = await env.DB.prepare("SELECT json FROM users WHERE id = ?").bind(id).first();
    if (!row || !row.json) return E("کاربر پیدا نشد.", 404);
    const u = JSON.parse(row.json);
    if (u.isOwner || u.role === "owner") return E("حساب مالک سایت قابل تغییر نیست.", 403);
    const map = { student: "دانش‌آموز", teacher: "دبیر", deputy: "ناظم", mobasser: "مبصر", admin: "مدیر" };
    if (body.role != null) {
      const r = String(body.role);
      if (!map[r]) return E("نقش نامعتبر است.");
      u.role = r; u.roleFa = map[r];
    }
    if (body.tag !== undefined) {
      const t = clean(body.tag, 24);
      if (t) {
        u.adminTag = t;
        /* اگر مالک تگ بدهد ولی نقش را عوض نکند، نقش «مدیر» می‌شود تا
           دسترسی پنل ادمین واقعاً فعال شود. */
        if (!body.role && u.role !== "admin") { u.role = "admin"; u.roleFa = "مدیر"; }
      } else {
        delete u.adminTag;
      }
    }
    if (u.role === "student" && !u.adminTag) { /* فقط دانش‌آموز شد */ }
    await env.DB.prepare("UPDATE users SET json = ? WHERE id = ?").bind(JSON.stringify(u), id).run();
    await audit(env, me, "admin:set", u.email || id, (u.roleFa || "") + (u.adminTag ? "/" + u.adminTag : ""));
    await pingLive(env, "admin");
    return J({ ok: true, user: pubUser(u) });
  }

  /* ══════════ پنل ادمین (بدون دادهٔ حساس) ══════════ */
  if (route === "os/admin/panel" && method === "GET") {
    if (!isStaff(me)) return E("این پنل مخصوص ادمین‌های سایت است.", 403);
    let jozve = 0, users = 0, reports = 0;
    try { const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM jozve").first(); jozve = r ? +r.n || 0 : 0; } catch (e) { }
    try { const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first(); users = r ? +r.n || 0 : 0; } catch (e) { }
    try { const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'").first(); reports = r ? +r.n || 0 : 0; } catch (e) { }
    const reqs = await kvGet(env, "os:adminreq", []);
    const mineReqs = (Array.isArray(reqs) ? reqs : []).filter((x) => x && (isOwner(me) || x.by === me.id));
    return J({
      ok: true, at: nowMs(),
      me: { id: me.id, name: me.name, role: me.role, roleFa: me.roleFa || "", tag: me.adminTag || "", isOwner: isOwner(me) },
      counts: { jozve, users, reports, requests: mineReqs.length, open: mineReqs.filter((x) => x.status !== "done").length },
      requests: mineReqs.slice(0, 40)
    });
  }

  if (route === "os/admin/request" && method === "POST") {
    if (!isStaff(me)) return E("این بخش مخصوص ادمین‌های سایت است.", 403);
    const title = clean(body.title, 100);
    if (title.length < 3) return E("عنوان درخواست را بنویس.");
    const list = await kvGet(env, "os:adminreq", []);
    const arr = Array.isArray(list) ? list : [];
    arr.unshift({
      id: nid("rq"), t: nowMs(), by: me.id, byName: me.name || "",
      kind: clean(body.kind, 24) || "general", title,
      body: clean(body.body, 600), status: "open"
    });
    await kvSet(env, "os:adminreq", arr.slice(0, 80));
    await audit(env, me, "admin:request", title, "");
    await pingLive(env, "admin");
    return J({ ok: true });
  }

  if (route === "os/admin/request/done" && method === "POST") {
    if (!isStaff(me)) return E("دسترسی ندارید.", 403);
    const id = clean(body.id, 30);
    const list = await kvGet(env, "os:adminreq", []);
    const arr = Array.isArray(list) ? list : [];
    let n = 0;
    for (const x of arr) {
      if (x && x.id === id && (isOwner(me) || x.by === me.id)) { x.status = "done"; x.doneAt = nowMs(); n++; }
    }
    if (!n) return E("درخواست پیدا نشد.", 404);
    await kvSet(env, "os:adminreq", arr);
    return J({ ok: true });
  }

  return E("مسیر ناشناخته است.", 404);
}

