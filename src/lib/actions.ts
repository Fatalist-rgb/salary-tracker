"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { recalculateAutoLessons, todayISO } from "./autopost";
import type { Weekday } from "./types";
import { getRates } from "./queries";

function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/groups");
  revalidatePath("/history");
  revalidatePath("/settings");
}

// === GROUPS ===

export async function createGroup(input: {
  name: string;
  rate_per_student: number;
  weekday: Weekday;
  start_date?: string;
}) {
  const client = await db();
  const id = crypto.randomUUID();
  // legacy поле rate сохраняем равным rate_per_student × 1 — это просто дефолт
  await client.execute({
    sql: `INSERT INTO groups (id, name, rate, rate_per_student, weekday, start_date)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.name.trim(),
      input.rate_per_student,
      input.rate_per_student,
      input.weekday,
      input.start_date ?? todayISO(),
    ],
  });
  revalidateAll();
  return { id };
}

export async function updateGroup(
  id: string,
  input: {
    name: string;
    rate_per_student: number;
    weekday: Weekday;
    start_date: string;
  },
) {
  const client = await db();
  await client.execute({
    sql: `UPDATE groups
          SET name = ?, rate_per_student = ?, weekday = ?, start_date = ?
          WHERE id = ?`,
    args: [
      input.name.trim(),
      input.rate_per_student,
      input.weekday,
      input.start_date,
      id,
    ],
  });
  revalidateAll();
}

export async function archiveGroup(id: string) {
  const client = await db();
  await client.execute({
    sql: `UPDATE groups SET archived = 1 WHERE id = ?`,
    args: [id],
  });
  revalidateAll();
}

export async function unarchiveGroup(id: string) {
  const client = await db();
  await client.execute({
    sql: `UPDATE groups SET archived = 0 WHERE id = ?`,
    args: [id],
  });
  revalidateAll();
}

export async function deleteGroup(id: string) {
  const client = await db();
  await client.execute({ sql: `DELETE FROM groups WHERE id = ?`, args: [id] });
  revalidateAll();
}

// === STUDENTS ===

export async function createStudent(input: {
  groupId: string;
  name: string;
  startedAt?: string;
}) {
  const client = await db();
  const id = crypto.randomUUID();
  const startedAt = input.startedAt ?? todayISO();
  await client.batch(
    [
      {
        sql: `INSERT INTO students (id, group_id, name) VALUES (?, ?, ?)`,
        args: [id, input.groupId, input.name.trim()],
      },
      {
        sql: `INSERT INTO student_memberships (id, student_id, started_at, ended_at)
              VALUES (?, ?, ?, NULL)`,
        args: [crypto.randomUUID(), id, startedAt],
      },
    ],
    "write",
  );
  revalidateAll();
  return { id };
}

// === MEMBERSHIPS ===

/**
 * Поставить ученика на паузу: закрыть его текущий активный период.
 */
export async function pauseStudent(input: { studentId: string; endedAt?: string; reason?: string }) {
  const client = await db();
  const endedAt = input.endedAt ?? todayISO();
  await client.execute({
    sql: `UPDATE student_memberships
          SET ended_at = ?, reason = COALESCE(?, reason)
          WHERE student_id = ? AND ended_at IS NULL`,
    args: [endedAt, input.reason ?? null, input.studentId],
  });
  revalidateAll();
}

/**
 * Вернуть ученика: открыть новый активный период.
 */
export async function resumeStudent(input: { studentId: string; startedAt?: string }) {
  const client = await db();
  // если уже есть открытый — ничего не делаем
  const existing = await client.execute({
    sql: `SELECT id FROM student_memberships WHERE student_id = ? AND ended_at IS NULL LIMIT 1`,
    args: [input.studentId],
  });
  if (existing.rows.length > 0) {
    revalidateAll();
    return;
  }
  const startedAt = input.startedAt ?? todayISO();
  await client.execute({
    sql: `INSERT INTO student_memberships (id, student_id, started_at, ended_at) VALUES (?, ?, ?, NULL)`,
    args: [crypto.randomUUID(), input.studentId, startedAt],
  });
  revalidateAll();
}

export async function updateMembership(
  id: string,
  input: { started_at?: string; ended_at?: string | null; reason?: string | null },
) {
  const client = await db();
  const sets: string[] = [];
  const args: unknown[] = [];
  if (input.started_at) {
    sets.push("started_at = ?");
    args.push(input.started_at);
  }
  if (input.ended_at !== undefined) {
    sets.push("ended_at = ?");
    args.push(input.ended_at);
  }
  if (input.reason !== undefined) {
    sets.push("reason = ?");
    args.push(input.reason);
  }
  if (sets.length === 0) return;
  args.push(id);
  await client.execute({
    sql: `UPDATE student_memberships SET ${sets.join(", ")} WHERE id = ?`,
    args: args as never,
  });
  revalidateAll();
}

export async function deleteMembership(id: string) {
  const client = await db();
  await client.execute({
    sql: `DELETE FROM student_memberships WHERE id = ?`,
    args: [id],
  });
  revalidateAll();
}

export async function updateStudent(id: string, input: { name: string; groupId?: string }) {
  const client = await db();
  if (input.groupId) {
    await client.execute({
      sql: `UPDATE students SET name = ?, group_id = ? WHERE id = ?`,
      args: [input.name.trim(), input.groupId, id],
    });
  } else {
    await client.execute({
      sql: `UPDATE students SET name = ? WHERE id = ?`,
      args: [input.name.trim(), id],
    });
  }
  revalidateAll();
}

export async function archiveStudent(id: string) {
  const client = await db();
  await client.batch(
    [
      {
        sql: `UPDATE students SET archived = 1 WHERE id = ?`,
        args: [id],
      },
      // закрыть все открытые периоды на сегодня
      {
        sql: `UPDATE student_memberships
              SET ended_at = ?
              WHERE student_id = ? AND ended_at IS NULL`,
        args: [todayISO(), id],
      },
    ],
    "write",
  );
  revalidateAll();
}

export async function deleteStudent(id: string) {
  const client = await db();
  await client.execute({ sql: `DELETE FROM students WHERE id = ?`, args: [id] });
  revalidateAll();
}

// === LESSONS ===

export async function createIndividualLesson(input: {
  studentId: string;
  date?: string;
  amount?: number;
  note?: string;
}) {
  const client = await db();
  const rates = await getRates();
  const amount = input.amount ?? rates.individual;

  const student = await client.execute({
    sql: `SELECT group_id FROM students WHERE id = ?`,
    args: [input.studentId],
  });
  const groupId = student.rows[0] ? String(student.rows[0].group_id) : null;

  const id = crypto.randomUUID();
  await client.execute({
    sql: `INSERT INTO lessons (id, type, group_id, student_id, amount, lesson_date, note)
          VALUES (?, 'individual', ?, ?, ?, ?, ?)`,
    args: [id, groupId, input.studentId, amount, input.date ?? todayISO(), input.note ?? null],
  });
  revalidateAll();
  return { id };
}

export async function createMasterclassLesson(input: {
  groupId?: string | null;
  studentId?: string | null;
  date?: string;
  amount?: number;
  studentsCount?: number;
  note?: string;
}) {
  const client = await db();
  const rates = await getRates();
  const amount = input.amount ?? rates.masterclass;
  const id = crypto.randomUUID();
  await client.execute({
    sql: `INSERT INTO lessons (id, type, group_id, student_id, amount, lesson_date, students_count, note)
          VALUES (?, 'masterclass', ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.groupId ?? null,
      input.studentId ?? null,
      amount,
      input.date ?? todayISO(),
      input.studentsCount ?? null,
      input.note ?? null,
    ],
  });
  revalidateAll();
  return { id };
}

export async function createReplacementLesson(input: {
  groupId?: string | null;
  studentsCount: number;
  amount: number;
  date?: string;
  note?: string;
}) {
  const client = await db();
  const id = crypto.randomUUID();
  await client.execute({
    sql: `INSERT INTO lessons (id, type, group_id, amount, lesson_date, students_count, note)
          VALUES (?, 'replacement', ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.groupId ?? null,
      input.amount,
      input.date ?? todayISO(),
      input.studentsCount,
      input.note ?? null,
    ],
  });
  revalidateAll();
  return { id };
}

export async function createGroupLessonManual(input: {
  groupId: string;
  date?: string;
  amount?: number;
  note?: string;
}) {
  const client = await db();
  const group = await client.execute({
    sql: `SELECT rate FROM groups WHERE id = ?`,
    args: [input.groupId],
  });
  if (!group.rows[0]) throw new Error("Группа не найдена");
  const amount = input.amount ?? Number(group.rows[0].rate);
  const id = crypto.randomUUID();
  await client.execute({
    sql: `INSERT INTO lessons (id, type, group_id, amount, lesson_date, note)
          VALUES (?, 'group', ?, ?, ?, ?)`,
    args: [id, input.groupId, amount, input.date ?? todayISO(), input.note ?? null],
  });
  revalidateAll();
  return { id };
}

export async function cancelLesson(id: string) {
  const client = await db();
  await client.execute({
    sql: `UPDATE lessons SET cancelled = 1 WHERE id = ?`,
    args: [id],
  });
  revalidateAll();
}

export async function uncancelLesson(id: string) {
  const client = await db();
  await client.execute({
    sql: `UPDATE lessons SET cancelled = 0 WHERE id = ?`,
    args: [id],
  });
  revalidateAll();
}

export async function deleteLesson(id: string) {
  const client = await db();
  await client.execute({ sql: `DELETE FROM lessons WHERE id = ?`, args: [id] });
  revalidateAll();
}

export async function updateLesson(
  id: string,
  input: { amount?: number; lesson_date?: string; note?: string | null },
) {
  const client = await db();
  const sets: string[] = [];
  const args: unknown[] = [];
  if (input.amount != null) {
    sets.push("amount = ?");
    args.push(input.amount);
  }
  if (input.lesson_date) {
    sets.push("lesson_date = ?");
    args.push(input.lesson_date);
  }
  if (input.note !== undefined) {
    sets.push("note = ?");
    args.push(input.note);
  }
  if (sets.length === 0) return;
  args.push(id);
  await client.execute({
    sql: `UPDATE lessons SET ${sets.join(", ")} WHERE id = ?`,
    args: args as never,
  });
  revalidateAll();
}

// === SETTINGS ===

export async function updateSetting(key: string, value: string) {
  const client = await db();
  await client.execute({
    sql: `INSERT INTO settings (key, value) VALUES (?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    args: [key, value],
  });
  revalidateAll();
}

export async function updateRates(input: {
  individual?: number;
  masterclass?: number;
  per_student_default?: number;
}) {
  if (input.individual != null) await updateSetting("rate_individual", String(input.individual));
  if (input.masterclass != null) await updateSetting("rate_masterclass", String(input.masterclass));
  if (input.per_student_default != null)
    await updateSetting("rate_per_student_default", String(input.per_student_default));
  revalidateAll();
}

export async function recalculateLessonsAction(opts: {
  groupId?: string;
  from?: string;
  to?: string;
}) {
  const res = await recalculateAutoLessons(opts);
  revalidateAll();
  return res;
}
