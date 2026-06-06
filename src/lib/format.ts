import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import type { LessonType } from "./types";

export function formatUah(amount: number): string {
  return new Intl.NumberFormat("uk-UA", {
    style: "currency",
    currency: "UAH",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateHuman(iso: string): string {
  return format(parseISO(iso), "d MMMM yyyy", { locale: ru });
}

export function formatDateShort(iso: string): string {
  return format(parseISO(iso), "d MMM", { locale: ru });
}

export function formatWeekday(iso: string): string {
  return format(parseISO(iso), "EEEE", { locale: ru });
}

export function currentMonth(): string {
  return format(new Date(), "yyyy-MM");
}

export function previousMonth(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return format(d, "yyyy-MM");
}

export function nextMonth(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const d = new Date(y, m, 1);
  return format(d, "yyyy-MM");
}

export function formatMonth(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  return format(new Date(y, m - 1, 1), "LLLL yyyy", { locale: ru });
}

export const LESSON_TYPE_COLORS: Record<LessonType, { badge: string; dot: string }> = {
  group: {
    badge:
      "bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-100 border-blue-200 dark:border-blue-900",
    dot: "bg-blue-500",
  },
  individual: {
    badge:
      "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-100 border-emerald-200 dark:border-emerald-900",
    dot: "bg-emerald-500",
  },
  masterclass: {
    badge:
      "bg-violet-100 text-violet-900 dark:bg-violet-950/60 dark:text-violet-100 border-violet-200 dark:border-violet-900",
    dot: "bg-violet-500",
  },
  replacement: {
    badge:
      "bg-orange-100 text-orange-900 dark:bg-orange-950/60 dark:text-orange-100 border-orange-200 dark:border-orange-900",
    dot: "bg-orange-500",
  },
};
