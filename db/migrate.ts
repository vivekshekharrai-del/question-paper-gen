import Database from "better-sqlite3";
import path from "path";

const dbPath = path.join(process.cwd(), "questions.db");
const sqlite = new Database(dbPath);

sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS papers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    grade INTEGER NOT NULL,
    subject TEXT NOT NULL,
    complexity TEXT NOT NULL,
    test_type TEXT NOT NULL,
    question_count INTEGER NOT NULL,
    pdf_path TEXT
  );

  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    paper_id INTEGER REFERENCES papers(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    options TEXT NOT NULL,
    correct_answer TEXT NOT NULL,
    explanation TEXT,
    grade INTEGER NOT NULL,
    subject TEXT NOT NULL,
    complexity TEXT NOT NULL,
    test_type TEXT NOT NULL,
    rating TEXT,
    feedback_note TEXT,
    question_hash TEXT,
    source TEXT NOT NULL DEFAULT 'generated',
    is_reference INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    title TEXT NOT NULL,
    author TEXT,
    total_chapters INTEGER NOT NULL,
    current_chapter INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS book_chapters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER REFERENCES books(id) ON DELETE CASCADE,
    chapter_number INTEGER NOT NULL,
    title TEXT,
    text TEXT NOT NULL,
    word_count INTEGER NOT NULL,
    printed_at TEXT
  );
`);

// Add new columns to existing tables (safe — ignored if already exist)
const addCol = (table: string, col: string, def: string) => {
  try { sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`); } catch {}
};
addCol("questions", "question_hash", "TEXT");
addCol("questions", "source", "TEXT NOT NULL DEFAULT 'generated'");
addCol("questions", "is_reference", "INTEGER NOT NULL DEFAULT 0");
addCol("questions", "visual", "TEXT");
addCol("papers", "reading_level", "INTEGER");
addCol("papers", "passage_title", "TEXT");
addCol("papers", "passage_text", "TEXT");

// Seed default settings if not present
const insertSetting = sqlite.prepare(
  "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)"
);
insertSetting.run("defaultGrade", "3");
insertSetting.run("defaultSubject", "math");
insertSetting.run("defaultComplexity", "medium");
insertSetting.run("defaultTestType", "cognat");
insertSetting.run("defaultCount", "10");
insertSetting.run("defaultPrinter", process.env.DEFAULT_PRINTER ?? "");

console.log("Database migrated at", dbPath);
sqlite.close();
