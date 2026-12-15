-- جدول‌ها هنگام اولین درخواست خودکار ساخته می‌شوند؛ این فایل فقط برای اجرای دستی است.
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS creds (uid TEXT PRIMARY KEY, hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (th TEXT PRIMARY KEY, uid TEXT NOT NULL, exp INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_uid ON sessions(uid);
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS jozve (id TEXT PRIMARY KEY, t INTEGER NOT NULL, uid TEXT, name TEXT, grade TEXT, subject TEXT, title TEXT, body TEXT, img TEXT, likes TEXT);
CREATE INDEX IF NOT EXISTS jozve_t ON jozve(t);
-- این ایندکس در SCHEMA داخل src/worker.js بود ولی اینجا جا افتاده بود؛
-- نتیجه: اجرای دستی این فایل، فهرست «جزوه‌های من» را کند می‌کرد.
CREATE INDEX IF NOT EXISTS jozve_uid ON jozve(uid);
CREATE TABLE IF NOT EXISTS jozve_img (id TEXT PRIMARY KEY, mime TEXT NOT NULL, b64 TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS abuse (id TEXT PRIMARY KEY, t INTEGER NOT NULL, uid TEXT, who TEXT, kind TEXT, target TEXT, reason TEXT, note TEXT, url TEXT, status TEXT);
CREATE INDEX IF NOT EXISTS abuse_t ON abuse(t);
CREATE INDEX IF NOT EXISTS abuse_status ON abuse(status);
