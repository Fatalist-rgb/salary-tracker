import { db } from "./db";
import type {
  Group,
  LessonType,
  LessonWithRelations,
  Student,
  StudentMembership,
  StudentWithStatus,
  Weekday,
} from "./types";
import type { Row } from "@libsql/client";

function rowToGroup(r: Row): Group {
  return {
    id: String(r.id),
    name: String(r.name),
    rate: Number(r.rate),
    rate_per_student: Number(r.rate_per_student),
    weekday: Number(r.weekday) as Weekday,
    start_date: String(r.start_date),
    archived: Number(r.archived) === 1,
    created_at: String(r.created_at),
  };
}

function rowToStudent(r: Row): Student {
  return {
    id: String(r.id),
    group_id: String(r.group_id),
    name: String(r.name),
    archived: Number(r.archived) === 1,
    created_at: String(r.created_at),
  };
}

function rowToMembership(r: Row): StudentMembership {
  return {
    id: String(r.id),
    student_id: String(r.student_id),
    started_at: String(r.started_at),
    ended_at: r.ended_at == null ? null : String(r.ended_at),
    reason: r.reason == null ? null : String(r.reason),
    created_at: String(r.created_at),
  };
}

function rowToLesson(r: Row): LessonWithRelations {
  return {
    id: String(r.id),
    type: String(r.type) as LessonType,
    group_id: r.group_id ? String(r.group_id) : null,
    student_id: r.student_id ? String(r.student_id) : null,
    amount: Number(r.amount),
    lesson_date: String(r.lesson_date),
    students_count: r.students_count == null ? null : Number(r.students_count),
    note: r.note == null ? null : String(r.note),
    cancelled: Number(r.cancelled) === 1,
    auto_generated: Number(r.auto_generated) === 1,
    created_at: String(r.created_at),
    group_name: r.group_name == null ? null : String(r.group_name),
    student_name: r.student_name == null ? null : String(r.student_name),
  };
}

export async function getGroups(opts?: { includeArchived?: boolean }): Promise<Group[]> {
  const client = await db();
  const where = opts?.includeArchived ? "" : "WHERE archived = 0";
  const result = await client.execute(
    `SELECT * FROM groups ${where} ORDER BY weekday, name`,
  );
  return result.rows.map(rowToGroup);
}

export async function getGroup(id: string): Promise<Group | null> {
  const client = await db();
  const result = await client.execute({
    sql: "SELECT * FROM groups WHERE id = ?",
    args: [id],
  });
  return result.rows[0] ? rowToGroup(result.rows[0]) : null;
}

export async function getStudents(opts?: {
  groupId?: string;
  includeArchived?: boolean;
}): Promise<Student[]> {
  const client = await db();
  const conditions: string[] = [];
  const args: unknown[] = [];
  if (!opts?.includeArchived) conditions.push("archived = 0");
  if (opts?.groupId) {
    conditions.push("group_id = ?");
    args.push(opts.groupId);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const result = await client.execute({
    sql: `SELECT * FROM students ${where} ORDER BY name`,
    args: args as never,
  });
  return result.rows.map(rowToStudent);
}

export async function getLessons(opts?: {
  from?: string;
  to?: string;
  type?: LessonType;
  groupId?: string;
  studentId?: string;
  includeCancelled?: boolean;
  limit?: number;
}): Promise<LessonWithRelations[]> {
  const client = await db();
  const conditions: string[] = [];
  const args: unknown[] = [];
  if (!opts?.includeCancelled) conditions.push("l.cancelled = 0");
  if (opts?.from) {
    conditions.push("l.lesson_date >= ?");
    args.push(opts.from);
  }
  if (opts?.to) {
    conditions.push("l.lesson_date <= ?");
    args.push(opts.to);
  }
  if (opts?.type) {
    conditions.push("l.type = ?");
    args.push(opts.type);
  }
  if (opts?.groupId) {
    conditions.push("l.group_id = ?");
    args.push(opts.groupId);
  }
  if (opts?.studentId) {
    conditions.push("l.student_id = ?");
    args.push(opts.studentId);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = opts?.limit ? `LIMIT ${Number(opts.limit)}` : "";

  const result = await client.execute({
    sql: `SELECT l.*, g.name AS group_name, s.name AS student_name
          FROM lessons l
          LEFT JOIN groups g ON g.id = l.group_id
          LEFT JOIN students s ON s.id = l.student_id
          ${where}
          ORDER BY l.lesson_date DESC, l.created_at DESC
          ${limit}`,
    args: args as never,
  });
  return result.rows.map(rowToLesson);
}

export async function getMonthSummary(yearMonth: string): Promise<{
  total: number;
  byType: Record<LessonType, number>;
  count: number;
}> {
  const from = `${yearMonth}-01`;
  const [year, month] = yearMonth.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  const to = `${yearMonth}-${String(lastDay).padStart(2, "0")}`;

  const lessons = await getLessons({ from, to });
  const byType: Record<LessonType, number> = {
    group: 0,
    individual: 0,
    masterclass: 0,
    replacement: 0,
  };
  let total = 0;
  for (const l of lessons) {
    byType[l.type] += l.amount;
    total += l.amount;
  }
  return { total, byType, count: lessons.length };
}

/**
 * Суммы по месяцам — все месяцы, где есть хотя бы одно неотменённое занятие.
 * Возвращает упорядоченный по убыванию даты массив (новые первыми).
 */
export async function getMonthlyTotals(): Promise<
  Array<{ month: string; total: number; count: number }>
> {
  const client = await db();
  const result = await client.execute(`
    SELECT substr(lesson_date, 1, 7) AS m,
           SUM(amount) AS total,
           COUNT(*) AS cnt
    FROM lessons
    WHERE cancelled = 0
    GROUP BY m
    ORDER BY m DESC
  `);
  return result.rows.map((r) => ({
    month: String(r.m),
    total: Number(r.total),
    count: Number(r.cnt),
  }));
}

export async function getSetting(key: string): Promise<string | null> {
  const client = await db();
  const result = await client.execute({
    sql: "SELECT value FROM settings WHERE key = ?",
    args: [key],
  });
  return result.rows[0] ? String(result.rows[0].value) : null;
}

export async function getSettings(): Promise<Record<string, string>> {
  const client = await db();
  const result = await client.execute("SELECT key, value FROM settings");
  const out: Record<string, string> = {};
  for (const row of result.rows) {
    out[String(row.key)] = String(row.value);
  }
  return out;
}

export async function getRates(): Promise<{
  individual: number;
  masterclass: number;
  per_student_default: number;
}> {
  const settings = await getSettings();
  return {
    individual: Number(settings.rate_individual ?? 120),
    masterclass: Number(settings.rate_masterclass ?? 130),
    per_student_default: Number(settings.rate_per_student_default ?? 55),
  };
}

// === MEMBERSHIPS ===

export async function getStudentMemberships(studentId: string): Promise<StudentMembership[]> {
  const client = await db();
  const result = await client.execute({
    sql: "SELECT * FROM student_memberships WHERE student_id = ? ORDER BY started_at",
    args: [studentId],
  });
  return result.rows.map(rowToMembership);
}

/**
 * Сколько учеников группы были активны на конкретную дату.
 * Активен = существует membership с started_at <= date AND (ended_at IS NULL OR ended_at >= date).
 */
export async function getActiveStudentsCount(
  groupId: string,
  date: string,
): Promise<number> {
  const client = await db();
  const result = await client.execute({
    sql: `SELECT COUNT(DISTINCT s.id) AS cnt
          FROM students s
          INNER JOIN student_memberships m ON m.student_id = s.id
          WHERE s.group_id = ?
            AND s.archived = 0
            AND m.started_at <= ?
            AND (m.ended_at IS NULL OR m.ended_at >= ?)`,
    args: [groupId, date, date],
  });
  return Number(result.rows[0]?.cnt ?? 0);
}

export async function getStudentsWithStatus(opts?: {
  groupId?: string;
}): Promise<StudentWithStatus[]> {
  const client = await db();
  const where = opts?.groupId ? "WHERE s.group_id = ? AND s.archived = 0" : "WHERE s.archived = 0";
  const args = opts?.groupId ? [opts.groupId] : [];
  const result = await client.execute({
    sql: `
      SELECT s.*,
        (SELECT m.started_at FROM student_memberships m
         WHERE m.student_id = s.id AND m.ended_at IS NULL
         ORDER BY m.started_at DESC LIMIT 1) AS active_since,
        (SELECT m.ended_at FROM student_memberships m
         WHERE m.student_id = s.id AND m.ended_at IS NOT NULL
         ORDER BY m.ended_at DESC LIMIT 1) AS last_ended
      FROM students s
      ${where}
      ORDER BY s.name
    `,
    args: args as never,
  });
  return result.rows.map((r) => {
    const activeSince = r.active_since == null ? null : String(r.active_since);
    return {
      id: String(r.id),
      group_id: String(r.group_id),
      name: String(r.name),
      archived: Number(r.archived) === 1,
      created_at: String(r.created_at),
      active_now: activeSince != null,
      active_since: activeSince,
      paused_since: activeSince == null && r.last_ended != null ? String(r.last_ended) : null,
    };
  });
}
