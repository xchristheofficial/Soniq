// SQLite connection (WAL) + schema bootstrap.
// Prefers better-sqlite3; falls back to Node's built-in node:sqlite
// (Node >= 22.5) when the native binding isn't available, e.g. restricted
// sandboxes. Both drivers expose a synchronous prepare/run/get/all API,
// so routes only use the helpers exported here.
const fs = require('fs');
const path = require('path');
const config = require('../config/env');

config.ensureDataDir();

let db;
let driver;
try {
  const Database = require('better-sqlite3');
  db = new Database(config.dbPath);
  driver = 'better-sqlite3';
} catch (err) {
  const { DatabaseSync } = require('node:sqlite');
  db = new DatabaseSync(config.dbPath);
  driver = 'node:sqlite (fallback)';
}

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
  PRAGMA synchronous = NORMAL;
`);

const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

console.log(`[db] SQLite ready via ${driver} at ${config.dbPath}`);

// --- helpers (normalise the two drivers' return shapes) ---
function one(sql, params = []) {
  const row = db.prepare(sql).get(...params);
  return row == null ? null : row;
}
function all(sql, params = []) {
  return db.prepare(sql).all(...params);
}
function run(sql, params = []) {
  const r = db.prepare(sql).run(...params);
  return { changes: Number(r.changes), lastInsertRowid: r.lastInsertRowid };
}
function transaction(fn) {
  // Both drivers are synchronous; better-sqlite3 has db.transaction(),
  // node:sqlite does not — emulate with BEGIN/COMMIT.
  if (typeof db.transaction === 'function') return db.transaction(fn)();
  try {
    db.exec('BEGIN');
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = { db, driver, one, all, run, transaction };
