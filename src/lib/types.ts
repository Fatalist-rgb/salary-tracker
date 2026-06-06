export type LessonType = "group" | "individual" | "masterclass" | "replacement";

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  0: "Воскресенье",
  1: "Понедельник",
  2: "Вторник",
  3: "Среда",
  4: "Четверг",
  5: "Пятница",
  6: "Суббота",
};

export const WEEKDAY_SHORT: Record<Weekday, string> = {
  0: "Вс",
  1: "Пн",
  2: "Вт",
  3: "Ср",
  4: "Чт",
  5: "Пт",
  6: "Сб",
};

export const LESSON_TYPE_LABELS: Record<LessonType, string> = {
  group: "Групповое",
  individual: "Индивидуальное",
  masterclass: "Мастер-класс",
  replacement: "Отработка",
};

export interface Group {
  id: string;
  name: string;
  /** @deprecated legacy: фиксированная ставка за группу. Используй rate_per_student. */
  rate: number;
  rate_per_student: number;
  weekday: Weekday;
  start_date: string;
  archived: boolean;
  created_at: string;
}

export interface Student {
  id: string;
  group_id: string;
  name: string;
  archived: boolean;
  created_at: string;
}

export interface StudentMembership {
  id: string;
  student_id: string;
  /** ISO date YYYY-MM-DD */
  started_at: string;
  /** ISO date YYYY-MM-DD или null = до сих пор активен */
  ended_at: string | null;
  reason: string | null;
  created_at: string;
}

export interface StudentWithStatus extends Student {
  /** Активен ли сейчас (есть открытый период) */
  active_now: boolean;
  /** Дата начала текущего активного периода (если active_now=true) */
  active_since: string | null;
  /** Дата окончания последнего периода (если active_now=false) */
  paused_since: string | null;
}

export interface Lesson {
  id: string;
  type: LessonType;
  group_id: string | null;
  student_id: string | null;
  amount: number;
  lesson_date: string;
  students_count: number | null;
  note: string | null;
  cancelled: boolean;
  auto_generated: boolean;
  created_at: string;
}

export interface LessonWithRelations extends Lesson {
  group_name?: string | null;
  student_name?: string | null;
}
