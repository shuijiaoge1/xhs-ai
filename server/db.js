import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'xhs.db');

let SQL;
const DB_CACHE = new Map();

function saveToDisk(db) {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function loadOrCreate() {
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    return new SQL.Database(buffer);
  }
  return new SQL.Database();
}

function stmtWrapper(db, sql) {
  return {
    get(...params) {
      const stmt = db.prepare(sql);
      let result;
      stmt.bind(params);
      if (stmt.step()) {
        result = stmt.getAsObject();
      }
      stmt.free();
      return result;
    },
    all(...params) {
      const stmt = db.prepare(sql);
      const results = [];
      stmt.bind(params);
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      stmt.free();
      return results;
    },
    run(...params) {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      stmt.step();
      stmt.free();
      saveToDisk(db);
      return { changes: db.getRowsModified() };
    },
  };
}

async function initDb() {
  SQL = await initSqlJs();
  const db = loadOrCreate();

  db.run('PRAGMA foreign_keys = ON');

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT DEFAULT '',
      plan TEXT DEFAULT 'free',
      credits INTEGER DEFAULT 0,
      credit_reset_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS contents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT DEFAULT '',
      content TEXT DEFAULT '',
      input TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      plan TEXT NOT NULL,
      status TEXT DEFAULT 'active',
      started_at TEXT DEFAULT (datetime('now')),
      expires_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS hot_topics (
      id TEXT PRIMARY KEY,
      keyword TEXT NOT NULL,
      source TEXT DEFAULT '',
      heat INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      plan TEXT NOT NULL,
      trade_no TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      paid_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS drafts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT DEFAULT '',
      content TEXT DEFAULT '',
      type TEXT DEFAULT 'note',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS personas (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      tone TEXT DEFAULT '亲切自然',
      keywords TEXT DEFAULT '',
      is_active INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS schedule (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT DEFAULT '',
      content TEXT DEFAULT '',
      platform TEXT DEFAULT '小红书',
      scheduled_date TEXT NOT NULL,
      scheduled_time TEXT DEFAULT '09:00',
      status TEXT DEFAULT 'scheduled',
      notified INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Migrate: add columns if they don't exist (for existing DBs)
  try { db.run('ALTER TABLE schedule ADD COLUMN scheduled_time TEXT DEFAULT \'09:00\''); } catch (_) {}
  try { db.run('ALTER TABLE schedule ADD COLUMN notified INTEGER DEFAULT 0'); } catch (_) {}
  try { db.run('ALTER TABLE schedule ADD COLUMN updated_at TEXT DEFAULT (datetime(\'now\'))'); } catch (_) {}

  db.run(`
    CREATE TABLE IF NOT EXISTS guest_ips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS reg_ips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip TEXT NOT NULL UNIQUE,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS user_templates (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      content TEXT DEFAULT '',
      category TEXT DEFAULT '自定义',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS favorites (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT DEFAULT '',
      content TEXT DEFAULT '',
      type TEXT DEFAULT 'note',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Migrate: add security columns for password recovery
  try { db.run('ALTER TABLE users ADD COLUMN security_question TEXT DEFAULT \'\''); } catch (_) {}
  try { db.run('ALTER TABLE users ADD COLUMN security_answer TEXT DEFAULT \'\''); } catch (_) {}
  try { db.run('ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 0'); } catch (_) {}
  try { db.run('ALTER TABLE users ADD COLUMN verification_token TEXT DEFAULT \'\''); } catch (_) {}
  try { db.run('ALTER TABLE personas ADD COLUMN style_profile TEXT DEFAULT \'\''); } catch (_) {}

  // Migrate: bcrypt-hash existing plaintext security answers
  try {
    const bcrypt = await import('bcryptjs');
    const existing = db.exec("SELECT id, security_answer FROM users WHERE security_answer != '' AND security_answer NOT LIKE '$2%'");
    if (existing.length) {
      const rows = existing[0].values;
      for (const [id, answer] of rows) {
        const hash = bcrypt.default.hashSync(answer, 10);
        db.run('UPDATE users SET security_answer = ? WHERE id = ?', [hash, id]);
      }
      console.log(`Migrated ${rows.length} plaintext security answers to bcrypt`);
    }
  } catch (_) { /* bcryptjs not available yet, skip */ }

  // Clean up old guest accounts (>30 days) and their IP records
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
    const oldGuests = db.exec(`SELECT id FROM users WHERE email LIKE 'guest_%@temp.local' AND created_at < ?`, [thirtyDaysAgo]);
    if (oldGuests.length && oldGuests[0].values.length) {
      const ids = oldGuests[0].values.map(r => r[0]);
      for (const id of ids) {
        db.run('DELETE FROM favorites WHERE user_id = ?', [id]);
        db.run('DELETE FROM drafts WHERE user_id = ?', [id]);
        db.run('DELETE FROM contents WHERE user_id = ?', [id]);
        db.run('DELETE FROM subscriptions WHERE user_id = ?', [id]);
        db.run('DELETE FROM schedule WHERE user_id = ?', [id]);
        db.run('DELETE FROM personas WHERE user_id = ?', [id]);
        db.run('DELETE FROM user_templates WHERE user_id = ?', [id]);
        db.run('DELETE FROM orders WHERE user_id = ?', [id]);
        db.run('DELETE FROM users WHERE id = ?', [id]);
      }
      console.log(`Cleaned up ${ids.length} expired guest accounts`);
    }
    // Clean orphaned guest_ips (older than 30 days)
    db.run("DELETE FROM guest_ips WHERE created_at < ?", [thirtyDaysAgo]);
    // Clean orphaned reg_ips > 1 year
    const yearAgo = new Date(Date.now() - 365 * 24 * 3600 * 1000).toISOString();
    db.run("DELETE FROM reg_ips WHERE created_at < ?", [yearAgo]);
  } catch (_) { /* cleanup is best-effort */ }

  saveToDisk(db);

  DB_CACHE.set('default', db);
  return db;
}

let dbReady = null;

function getDb() {
  if (!dbReady) {
    dbReady = initDb();
  }
  return dbReady;
}

const dbProxy = {
  prepare(sql) {
    const db = DB_CACHE.get('default');
    return stmtWrapper(db, sql);
  },
  exec(sql) {
    const db = DB_CACHE.get('default');
    db.run(sql);
    saveToDisk(db);
  },
  async ready() {
    return getDb();
  }
};

export { getDb, saveToDisk };
export default dbProxy;
