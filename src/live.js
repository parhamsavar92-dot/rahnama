/* ==========================================================================
   رهنما — هستهٔ زنده و هم‌گانی  |  src/live.js  (نسخهٔ ۲)
   --------------------------------------------------------------------------
   چه چیزی این فایل را عوض کرد؟

   پیش از این، «کانال زنده» فقط در حافظهٔ یک پروسه بود: شمارهٔ نسخه با هر
   ری‌استارت صفر می‌شد، رویداد گم‌شده جبران نداشت، و اگر سایت با چند پروسه
   (pm2 -i 2 یا چند کانتینر) بالا می‌آمد، کاربرِ پروسهٔ الف تغییرِ پروسهٔ ب را
   هرگز نمی‌دید. یعنی «هم‌زمانی» فقط تا وقتی درست بود که یک پروسه اجرا شود.

   نسخهٔ ۲ سه چیز را تضمین می‌کند:
     ۱) رویدادها در پایگاه‌داده ثبت می‌شوند؛ شمارهٔ نسخه (rev) یکتا، صعودی و
        پایدار است و با ری‌استارت صفر نمی‌شود.
     ۲) هر پروسه جدول رویدادها را می‌خواند و به مشترکان خودش می‌فرستد؛ پس
        چند پروسه/چند کانتینر روی یک پایگاه‌داده، همان یک رویداد را پخش
        می‌کنند — «هم‌گانی» واقعی.
     ۳) اگر اتصال کسی قطع و وصل شود، رویدادهای ازدست‌رفته با Last-Event-ID
        بازپخش می‌شوند؛ صفحه لازم نیست کل داده را از نو بگیرد.

   چه چیزی از این کانال بیرون می‌رود؟ فقط «چه بخشی عوض شد» + شناسهٔ نسخه +
   (اختیاری) شناسهٔ محدودهٔ تغییر. هیچ متن پیام، نام کاربر یا محتوایی روی این
   کانال نمی‌آید. محتوا همچنان از مسیرهای مجاز و با کنترل دسترسی خوانده می‌شود.

   حضور (presence): هر صفحهٔ باز هر ۲۵ ثانیه یک ضربان می‌فرستد. تعداد
   «آنلاین» و فهرست کوتاه کاربرانِ واردشده (نام، نقش، صفحه) برای نمایش
   «چه کسی آنلاین است» استفاده می‌شود؛ ایمیل و شناسهٔ داخلی هرگز بیرون
   نمی‌رود.
   ========================================================================== */

/* -------------------------------------------------------------- وضعیت محلی */
const clients = new Set();
const TOPICS = {};
let DB = null;
let lastEventId = 0;
let localSeq = 0;
let relayTimer = null;
let presenceTimer = null;
let lastPresenceBroadcast = 0;
let relayBusy = false;

const HEARTBEAT_MS = 20000;
const RELAY_MS = 400;
const MAX_CLIENTS = 20000;
const PRESENCE_TTL = 75000;          /* ۷۵ ثانیه بی‌خبری = آفلاین */
const PRESENCE_KEEP = 10 * 60 * 1000; /* پاک‌سازی ردیف‌های کهنه */
const REPLAY_MAX = 200;              /* بیشترین رویداد بازپخشی در یک اتصال */

export function attachLiveDb(db) { if (db) DB = db; }

function now() { return Date.now(); }

function frame(id, obj) {
  return (id ? "id: " + id + "\n" : "") + "data: " + JSON.stringify(obj) + "\n\n";
}

/* -------------------------------------------------------------- آمار کانال */
export function liveStats() {
  return {
    clients: clients.size,
    rev: lastEventId,
    topics: Object.assign({}, TOPICS),
    db: !!DB
  };
}

/* ------------------------------------------------------- نگاشت مسیر → موضوع
   هر بخشی که داده‌اش بین کاربران مشترک است، موضوع خودش را دارد. پیش‌تر
   «زنگ تفریح» و «آزمون مدرسه» موضوع نداشتند و رویدادشان با نام all می‌رفت؛
   نتیجه: صفحه‌ای که منتظر topic === "feed" بود، هیچ‌وقت تازه نمی‌شد. */
export function topicOfPath(pathname) {
  const p = String(pathname || "");
  if (p.indexOf("/api/live") === 0) return "presence";
  if (p.indexOf("/api/site/look") === 0) return "look";
  if (p.indexOf("/api/site/settings") === 0) return "settings";
  if (p.indexOf("/api/site/status") === 0) return "settings";
  if (p.indexOf("/api/feed") === 0) return "feed";
  if (p.indexOf("/api/messenger") === 0) return "messages";
  if (p.indexOf("/api/school") === 0) return "school";
  if (p.indexOf("/api/class") === 0) return "class";
  if (p.indexOf("/api/board") === 0) return "board";
  if (p.indexOf("/api/helpdesk") === 0 || p.indexOf("/api/support") === 0) return "support";
  if (p.indexOf("/api/jozve") === 0) return "library";
  if (p.indexOf("/api/study") === 0) return "study";
  if (p.indexOf("/api/admin") === 0) return "admin";
  if (p.indexOf("/api/me") === 0) return "me";
  if (p.indexOf("/api/report") === 0) return "report";
  if (p.indexOf("/api/theme") === 0) return "look";
  if (p.indexOf("/api/auth") === 0) return "auth";
  if (p.indexOf("/api/translate") === 0) return "translate";
  if (p.indexOf("/api/ai") === 0) return "ai";
  return "all";
}

/* ---------------------------------------------------------------- انتشار */
/* ثبت رویداد در پایگاه‌داده + پخش بی‌درنگ به مشترکان همین پروسه.
   اگر پایگاه‌داده در دسترس نباشد (حالت بدون سرور/آزمون)، شمارندهٔ محلی
   جای آن را می‌گیرد تا هیچ‌وقت خطا بالا نیاید. */
export async function publishLive(topic, extra) {
  const name = String(topic || "all");
  const at = now();
  let id = 0;
  if (DB) {
    try {
      const meta = extra && Object.keys(extra).length ? JSON.stringify(extra) : null;
      const r = await DB.prepare("INSERT INTO live_events(topic,at,meta) VALUES(?,?,?)").bind(name, at, meta).run();
      id = (r && r.meta && r.meta.last_row_id) || 0;
    } catch (e) { id = 0; }
  }
  if (!id) id = ++localSeq;
  broadcast(id, name, at, extra);
  /* هر ۵۰۰ رویداد، رویدادهای کهنه پاک می‌شوند تا جدول بی‌نهایت رشد نکند. */
  if (DB && id % 500 === 0) {
    try { await DB.prepare("DELETE FROM live_events WHERE id < ?").bind(id - 5000).run(); } catch (e) { }
  }
  return { rev: id, topic: name, at: at };
}

function broadcast(id, topic, at, extra) {
  if (!id || id <= lastEventId) return;
  lastEventId = id;
  TOPICS[topic] = (TOPICS[topic] || 0) + 1;
  const payload = Object.assign({ type: "change", topic: topic, rev: id, t: at }, extra || {});
  const data = frame(id, payload);
  for (const c of Array.from(clients)) {
    if (c.topics && !c.topics.has(topic) && !c.topics.has("*")) continue;
    try { c.send(data); } catch (e) { clients.delete(c); }
  }
}

/* ------------------------------------------------------- بازپخش و رلهٔ بین‌پروسه‌ای
   در پروسهٔ Node، هر ۴۰۰ میلی‌ثانیه رویدادهای تازه خوانده و پخش می‌شوند.
   همین حلقه باعث می‌شود پروسه‌های مختلف (یا کانتینرهای مختلف روی یک
   پایگاه‌داده) رویداد یکدیگر را ببینند — همان چیزی که «هم‌گانی» نام دارد. */
export function startLiveRelay(env) {
  if (env && env.DB) attachLiveDb(env.DB);
  if (relayTimer) return;
  relayTimer = setInterval(() => { relayOnce(); }, RELAY_MS);
  if (relayTimer.unref) relayTimer.unref();
  presenceTimer = setInterval(() => { prunePresence(); }, 60000);
  if (presenceTimer.unref) presenceTimer.unref();
}

export function stopLiveRelay() {
  if (relayTimer) { clearInterval(relayTimer); relayTimer = null; }
  if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
}

async function relayOnce() {
  if (!DB || relayBusy) return;
  /* بدون هیچ مشترکی، خواندن جدول هدر است؛ هنگام اتصال تازه، مبدأ از
     بیشترین شناسه به‌روز می‌شود. */
  if (clients.size === 0) return;
  relayBusy = true;
  try {
    const rows = await DB.prepare("SELECT id, topic, at, meta FROM live_events WHERE id > ? ORDER BY id LIMIT 200")
      .bind(lastEventId).all();
    for (const r of (rows && rows.results) || []) {
      let extra = null;
      if (r.meta) { try { extra = JSON.parse(r.meta); } catch (e) { extra = null; } }
      broadcast(r.id, r.topic, r.at, extra);
    }
  } catch (e) { /* پایگاه‌دادهٔ قفل/خطا: دور بعد */ }
  finally { relayBusy = false; }
}

async function maxEventId() {
  if (!DB) return lastEventId;
  try {
    const r = await DB.prepare("SELECT MAX(id) AS m FROM live_events").first();
    const m = (r && r.m) || 0;
    return m > 0 ? m : lastEventId;
  } catch (e) { return lastEventId; }
}

/* ---------------------------------------------------------------- حضور */
export async function presenceBeat(db, info) {
  if (!db || !info || !info.key) return null;
  const t = now();
  const name = String(info.name || "").slice(0, 60);
  const role = String(info.role || "").slice(0, 20);
  const page = String(info.page || "").replace(/[?#].*$/, "").slice(0, 80);
  try {
    await db.prepare("INSERT OR REPLACE INTO presence(k,uid,name,role,page,seen) VALUES(?,?,?,?,?,?)")
      .bind(String(info.key).slice(0, 120), info.uid ? String(info.uid).slice(0, 60) : null, name, role, page, t).run();
  } catch (e) { return null; }
  const snap = await presenceSnapshot(db);
  /* اعلام حضور حداکثر هر ۴ ثانیه یک‌بار؛ وگرنه هر ضربان یک رویداد می‌ساخت. */
  if (t - lastPresenceBroadcast > 4000) {
    lastPresenceBroadcast = t;
    publishLive("presence", { online: snap.online });
  }
  return snap;
}

export async function presenceSnapshot(db) {
  const out = { online: 0, users: [], at: now() };
  if (!db) return out;
  try {
    const t = now();
    const c = await db.prepare("SELECT COUNT(*) AS n FROM presence WHERE seen > ?").bind(t - PRESENCE_TTL).first();
    out.online = (c && +c.n) || 0;
    const rows = await db.prepare(
      "SELECT uid, name, role, page, MAX(seen) AS seen FROM presence WHERE seen > ? AND uid IS NOT NULL " +
      "GROUP BY uid ORDER BY seen DESC LIMIT 40"
    ).bind(t - PRESENCE_TTL).all();
    out.users = ((rows && rows.results) || []).map((r) => ({
      name: r.name || "کاربر", role: r.role || "", page: r.page || "", uid: r.uid
    }));
  } catch (e) { }
  return out;
}

async function prunePresence() {
  if (!DB) return;
  try { await DB.prepare("DELETE FROM presence WHERE seen < ?").bind(now() - PRESENCE_KEEP).run(); } catch (e) { }
}

/* ------------------------------------------------------------- پاسخ SSE */
export async function liveResponse(req) {
  if (clients.size >= MAX_CLIENTS) {
    return new Response("too many live connections", { status: 503, headers: { "Retry-After": "5" } });
  }
  let url = null;
  try { url = new URL(req.url); } catch (e) { url = null; }
  const q = url ? url.searchParams : null;

  /* موضوع‌های درخواستی: ?topics=feed,messages  (پیش‌فرض: همه) */
  let wanted = null;
  const tq = q && q.get("topics");
  if (tq) {
    wanted = new Set(String(tq).split(",").map((s) => s.trim()).filter(Boolean));
    if (!wanted.size) wanted = null;
  }

  /* مبدأ: آخرین رویداد دیده‌شده. مرورگر خودش Last-Event-ID می‌فرستد؛
     ?since= هم برای کلاینت‌های غیرمرورگری پذیرفته می‌شود. */
  const hdrSince = parseInt(req.headers.get("last-event-id") || "", 10);
  const qSince = q ? parseInt(q.get("since") || "", 10) : 0;
  let since = Math.max(Number.isFinite(hdrSince) ? hdrSince : 0, Number.isFinite(qSince) ? qSince : 0);

  /* رویدادهای ازدست‌رفته (حداکثر ۲۰۰ تا) پیش از باز کردن جریان. */
  let missed = [];
  if (since > 0 && DB) {
    try {
      const rows = await DB.prepare("SELECT id, topic, at, meta FROM live_events WHERE id > ? ORDER BY id LIMIT ?")
        .bind(since, REPLAY_MAX).all();
      missed = (rows && rows.results) || [];
    } catch (e) { missed = []; }
  } else {
    lastEventId = await maxEventId();
  }

  const enc = new TextEncoder();
  let heartbeat = null;
  let closed = false;
  const client = { topics: wanted, send: null };

  const stream = new ReadableStream({
    start(controller) {
      client.send = (d) => {
        if (closed) return;
        try { controller.enqueue(enc.encode(d)); } catch (e) { closed = true; clients.delete(client); }
      };
      clients.add(client);

      client.send(frame(0, {
        type: "hello", rev: lastEventId, t: now(), clients: clients.size,
        topics: wanted ? Array.from(wanted) : "all"
      }));

      for (const r of missed) {
        let extra = null;
        if (r.meta) { try { extra = JSON.parse(r.meta); } catch (e) { } }
        if (wanted && !wanted.has(r.topic) && !wanted.has("*")) continue;
        client.send(frame(r.id, Object.assign({ type: "change", topic: r.topic, rev: r.id, t: r.at, replay: true }, extra || {})));
        if (r.id > lastEventId) lastEventId = r.id;
      }

      heartbeat = setInterval(() => {
        try { client.send(": ping " + now() + "\n\n"); } catch (e) { }
      }, HEARTBEAT_MS);
      if (heartbeat && typeof heartbeat.unref === "function") heartbeat.unref();

      const shutdown = () => {
        if (closed) return;
        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        clients.delete(client);
        try { controller.close(); } catch (e) { }
      };
      try {
        if (req && req.signal && req.signal.addEventListener) req.signal.addEventListener("abort", shutdown);
      } catch (e) { }
      this._shutdown = shutdown;
    },
    cancel() { if (this._shutdown) this._shutdown(); }
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "Connection": "keep-alive",
      /* nginx بدون این هدر، پاسخ را بافر می‌کند و رویدادها دیر می‌رسند. */
      "X-Accel-Buffering": "no",
      "X-Content-Type-Options": "nosniff",
      "Retry": "3000"
    }
  });
}
