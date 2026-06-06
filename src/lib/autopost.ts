import { db } from "./db";
import { getActiveStudentsCount, getGroups } from "./queries";
import { addDays, format, parseISO, startOfDay } from "date-fns";

export function todayISO(): string {
  return format(startOfDay(new Date()), "yyyy-MM-dd");
}

export function formatDate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

export async function runAutopost(): Promise<{ created: number; checkedGroups: number }> {
  const groups = await getGroups();
  const client = await db();
  const today = startOfDay(new Date());
  let createdTotal = 0;

  for (const group of groups) {
    const start = startOfDay(parseISO(group.start_date));
    if (start > today) continue;

    let cursor = new Date(start);
    while (cursor.getDay() !== group.weekday) {
      cursor = addDays(cursor, 1);
    }

    const dates: string[] = [];
    while (cursor <= today) {
      dates.push(formatDate(cursor));
      cursor = addDays(cursor, 7);
    }

    if (dates.length === 0) continue;

    const placeholders = dates.map(() => "?").join(",");
    const existing = await client.execute({
      sql: `SELECT lesson_date FROM lessons
            WHERE group_id = ? AND type = 'group'
            AND lesson_date IN (${placeholders})`,
      args: [group.id, ...dates],
    });
    const existingDates = new Set(existing.rows.map((r) => String(r.lesson_date)));
    const toInsert = dates.filter((d) => !existingDates.has(d));

    for (const date of toInsert) {
      const activeCount = await getActiveStudentsCount(group.id, date);
      const amount = activeCount * group.rate_per_student;
      await client.execute({
        sql: `INSERT INTO lessons (id, type, group_id, amount, lesson_date, students_count, auto_generated)
              VALUES (?, 'group', ?, ?, ?, ?, 1)`,
        args: [crypto.randomUUID(), group.id, amount, date, activeCount],
      });
      createdTotal++;
    }
  }

  return { created: createdTotal, checkedGroups: groups.length };
}

/**
 * Пересоздать все автозанятия (auto_generated=1) для одной группы за период.
 * Удаляет существующие → создаёт заново по актуальной формуле rate_per_student × active_count.
 * Возвращает кол-во удалённых и созданных.
 */
export async function recalculateAutoLessons(opts: {
  groupId?: string;
  from?: string;
  to?: string;
}): Promise<{ deleted: number; created: number }> {
  const client = await db();
  const groups = opts.groupId
    ? (await getGroups({ includeArchived: true })).filter((g) => g.id === opts.groupId)
    : await getGroups({ includeArchived: true });

  let deletedTotal = 0;
  let createdTotal = 0;
  const today = startOfDay(new Date());

  for (const group of groups) {
    const from = opts.from ?? group.start_date;
    const to = opts.to ?? formatDate(today);

    const delResult = await client.execute({
      sql: `DELETE FROM lessons
            WHERE group_id = ? AND type = 'group' AND auto_generated = 1
            AND lesson_date >= ? AND lesson_date <= ?`,
      args: [group.id, from, to],
    });
    deletedTotal += Number(delResult.rowsAffected ?? 0);
  }

  const res = await runAutopost();
  createdTotal = res.created;

  return { deleted: deletedTotal, created: createdTotal };
}
