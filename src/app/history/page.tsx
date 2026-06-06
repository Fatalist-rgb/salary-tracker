import { getGroups, getLessons } from "@/lib/queries";
import { LessonRow } from "@/components/lesson-row";
import { HistoryFilters } from "@/components/history-filters";
import { Card, CardContent } from "@/components/ui/card";
import { currentMonth, formatUah } from "@/lib/format";
import { format, parseISO, startOfMonth, endOfMonth } from "date-fns";
import { ru } from "date-fns/locale";
import type { LessonType, LessonWithRelations } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_TYPES: Array<LessonType | "all"> = [
  "all",
  "group",
  "individual",
  "masterclass",
  "replacement",
];

interface SearchParams {
  month?: string;
  type?: string;
  group?: string;
  cancelled?: string;
}

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const month = sp.month ?? currentMonth();
  const type = (VALID_TYPES.includes(sp.type as LessonType | "all") ? sp.type : "all") as
    | LessonType
    | "all";
  const groupId = sp.group ?? "all";
  const includeCancelled = sp.cancelled === "1";

  const [year, monthNum] = month.split("-").map(Number);
  const monthStart = startOfMonth(new Date(year, monthNum - 1, 1));
  const monthEnd = endOfMonth(monthStart);

  const groups = await getGroups({ includeArchived: true });

  const lessons = await getLessons({
    from: format(monthStart, "yyyy-MM-dd"),
    to: format(monthEnd, "yyyy-MM-dd"),
    type: type === "all" ? undefined : type,
    groupId: groupId === "all" ? undefined : groupId,
    includeCancelled,
  });

  const total = lessons.reduce((acc, l) => acc + (l.cancelled ? 0 : l.amount), 0);

  // Group by date
  const byDate = new Map<string, LessonWithRelations[]>();
  for (const l of lessons) {
    if (!byDate.has(l.lesson_date)) byDate.set(l.lesson_date, []);
    byDate.get(l.lesson_date)!.push(l);
  }
  const sortedDates = Array.from(byDate.keys()).sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-muted-foreground">Все занятия</p>
        <h1 className="text-3xl font-bold tracking-tight">История</h1>
      </header>

      <HistoryFilters
        currentMonth={month}
        currentType={type}
        groups={groups}
        currentGroupId={groupId}
      />

      <Card>
        <CardContent className="py-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground">Итого за период</div>
            <div className="text-2xl font-bold tabular-nums">{formatUah(total)}</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground">Занятий</div>
            <div className="text-2xl font-bold tabular-nums">{lessons.length}</div>
          </div>
        </CardContent>
      </Card>

      {sortedDates.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
          В этом периоде ничего нет
        </div>
      ) : (
        <div className="space-y-5">
          {sortedDates.map((date) => {
            const items = byDate.get(date)!;
            const dayTotal = items.reduce(
              (acc, l) => acc + (l.cancelled ? 0 : l.amount),
              0,
            );
            return (
              <section key={date}>
                <div className="flex items-end justify-between mb-2 px-1">
                  <h3 className="text-sm font-medium text-muted-foreground">
                    {format(parseISO(date), "d MMMM, EEEE", { locale: ru })}
                  </h3>
                  <span className="text-sm font-medium tabular-nums">
                    {formatUah(dayTotal)}
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map((l) => (
                    <LessonRow key={l.id} lesson={l} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
