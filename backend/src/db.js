const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");

const DB_PATH = process.env.DB_PATH || "./data/app.db";
const resolvedPath = path.isAbsolute(DB_PATH)
  ? DB_PATH
  : path.join(__dirname, "..", DB_PATH);

fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

const db = new Database(resolvedPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    mobile TEXT,
    face_enrolled INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (email) REFERENCES users(email) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_password_resets_email
    ON password_resets(email);
`);

// `CREATE TABLE IF NOT EXISTS` above only creates the table on a brand-new
// database - it does nothing to a users table that already exists from
// before face login was added. This adds the missing column in that case.
const existingColumns = db.prepare("PRAGMA table_info(users)").all();
const hasFaceEnrolledColumn = existingColumns.some((col) => col.name === "face_enrolled");
if (!hasFaceEnrolledColumn) {
  db.exec("ALTER TABLE users ADD COLUMN face_enrolled INTEGER NOT NULL DEFAULT 0");
}

if (!existingColumns.some((col) => col.name === "mobile")) {
  db.exec("ALTER TABLE users ADD COLUMN mobile TEXT");
}

module.exports = db;
