/**
 * Копирует данные из локального data.db в облачный Turso.
 *
 * Запуск:
 *   1. Создай .env.local с TURSO_DATABASE_URL и TURSO_AUTH_TOKEN
 *   2. node --env-file=.env.local scripts/migrate-to-turso.mjs
 */
import { createClient } from "@libsql/client";
import path from "node:path";
import fs from "node:fs";

const TURSO_URL = process.env.TURSO_DATABASE_URL;
const TURSO_TOKEN = process.env.TURSO_AUTH_TOKEN;

if (!TURSO_URL || !TURSO_TOKEN) {
  console.error("[err] TURSO_DATABASE_URL и TURSO_AUTH_TOKEN должны быть заданы.");
  console.error("Использование: node --env-file=.env.local scripts/migrate-to-turso.mjs");
  process.exit(1);
}

const localPath = path.join(process.cwd(), "data.db");
if (!fs.existsSync(localPath)) {
  console.error(`[err] Локальная БД не найдена: ${localPath}`);
  process.exit(1);
}

const local = createClient({ url: `file:${localPath}` });
const cloud = createClient({ url: TURSO_URL, authToken: TURSO_TOKEN });

const TABLES = [
  { name: "groups", cols: ["id", "name", "rate", "rate_per_student", "weekday", "start_date", "archived", "created_at"] },
  { name: "students", cols: ["id", "group_id", "name", "archived", "created_at"] },
  { name: "student_memberships", cols: ["id", "student_id", "started_at", "ended_at", "reason", "created_at"] },
  { name: "lessons", cols: ["id", "type", "group_id", "student_id", "amount", "lesson_date", "students_count", "note", "cancelled", "auto_generated", "created_at"] },
  { name: "settings", cols: ["key", "value"] },
];

async function ensureSchema() {
  // Используем те же CREATE TABLE statements что и в db.ts
  await cloud.batch(
    [
      `CREATE TABLE IF NOT EXISTS groups (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        rate REAL NOT NULL,
        rate_per_student REAL NOT NULL DEFAULT 55,
        weekday INTEGER NOT NULL,
        start_date TEXT NOT NULL,
        archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY,
        group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE TABLE IF NOT EXISTS student_memberships (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        started_at TEXT NOT NULL,
        ended_at TEXT,
        reason TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE INDEX IF NOT EXISTS idx_memberships_student ON student_memberships(student_id)`,
      `CREATE INDEX IF NOT EXISTS idx_memberships_dates ON student_memberships(started_at, ended_at)`,
      `CREATE TABLE IF NOT EXISTS lessons (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL CHECK (type IN ('group','individual','masterclass','replacement')),
        group_id TEXT REFERENCES groups(id) ON DELETE SET NULL,
        student_id TEXT REFERENCES students(id) ON DELETE SET NULL,
        amount REAL NOT NULL,
        lesson_date TEXT NOT NULL,
        students_count INTEGER,
        note TEXT,
        cancelled INTEGER NOT NULL DEFAULT 0,
        auto_generated INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE INDEX IF NOT EXISTS idx_lessons_date ON lessons(lesson_date)`,
      `CREATE INDEX IF NOT EXISTS idx_lessons_group ON lessons(group_id)`,
      `CREATE INDEX IF NOT EXISTS idx_lessons_type ON lessons(type)`,
      `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`,
    ],
    "write",
  );
}

async function copyTable(name, cols) {
  const result = await local.execute(`SELECT ${cols.join(",")} FROM ${name}`);
  if (result.rows.length === 0) {
    console.log(`  ${name}: пусто`);
    return 0;
  }
  // Стираем старое в облаке чтобы не было дублей
  await cloud.execute(`DELETE FROM ${name}`);
  const placeholders = cols.map(() => "?").join(",");
  const sql = `INSERT INTO ${name} (${cols.join(",")}) VALUES (${placeholders})`;
  // batch по 100
  const BATCH = 100;
  for (let i = 0; i < result.rows.length; i += BATCH) {
    const chunk = result.rows.slice(i, i + BATCH);
    await cloud.batch(
      chunk.map((row) => ({
        sql,
        args: cols.map((c) => row[c]),
      })),
      "write",
    );
  }
  console.log(`  ${name}: ${result.rows.length}`);
  return result.rows.length;
}

console.log("→ Подключаюсь к Turso...");
await ensureSchema();
console.log("→ Схема готова. Копирую данные:");
let total = 0;
for (const t of TABLES) {
  total += await copyTable(t.name, t.cols);
}
console.log(`✓ Готово. Перенесено строк: ${total}`);
process.exit(0);
