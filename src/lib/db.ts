import { createClient, type Client } from "@libsql/client";
import path from "node:path";

let _client: Client | null = null;
let _initPromise: Promise<void> | null = null;

function buildClient(): Client {
  const tursoUrl = process.env.TURSO_DATABASE_URL;
  const tursoToken = process.env.TURSO_AUTH_TOKEN;
  if (tursoUrl) {
    return createClient({ url: tursoUrl, authToken: tursoToken });
  }
  const localPath = path.join(process.cwd(), "data.db");
  return createClient({ url: `file:${localPath}` });
}

export async function db(): Promise<Client> {
  if (!_client) {
    _client = buildClient();
  }
  if (!_initPromise) {
    _initPromise = initSchema(_client);
  }
  await _initPromise;
  return _client;
}

async function initSchema(client: Client) {
  await client.batch(
    [
      `CREATE TABLE IF NOT EXISTS groups (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        rate REAL NOT NULL,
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
      `INSERT OR IGNORE INTO settings (key, value) VALUES ('rate_individual', '120')`,
      `INSERT OR IGNORE INTO settings (key, value) VALUES ('rate_masterclass', '130')`,
      `INSERT OR IGNORE INTO settings (key, value) VALUES ('rate_per_student_default', '55')`,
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
    ],
    "write",
  );

  // Миграция: добавить groups.rate_per_student если ещё нет
  const cols = await client.execute("PRAGMA table_info(groups)");
  const hasRPS = cols.rows.some((r) => String(r.name) === "rate_per_student");
  if (!hasRPS) {
    await client.execute(
      "ALTER TABLE groups ADD COLUMN rate_per_student REAL NOT NULL DEFAULT 55",
    );
  }

  // Бэкфилл: для всех students без memberships — создать первый период
  const studentsWithoutMembership = await client.execute(`
    SELECT s.id, s.created_at FROM students s
    LEFT JOIN student_memberships m ON m.student_id = s.id
    WHERE m.id IS NULL
  `);
  if (studentsWithoutMembership.rows.length > 0) {
    const args: unknown[] = [];
    const placeholders: string[] = [];
    for (const row of studentsWithoutMembership.rows) {
      placeholders.push("(?, ?, ?, NULL, NULL)");
      // started_at = дата создания ученика (YYYY-MM-DD)
      const createdAt = String(row.created_at);
      const startedAt = createdAt.slice(0, 10);
      args.push(crypto.randomUUID(), String(row.id), startedAt);
    }
    await client.execute({
      sql: `INSERT INTO student_memberships (id, student_id, started_at, ended_at, reason) VALUES ${placeholders.join(",")}`,
      args: args as never,
    });
  }
}
