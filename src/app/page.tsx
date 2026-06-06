import Link from "next/link";
import { runAutopost } from "@/lib/autopost";
import {
  getGroups,
  getLessons,
  getMonthlyTotals,
  getMonthSummary,
  getRates,
  getStudents,
} from "@/lib/queries";
import { LESSON_TYPE_LABELS, type LessonType } from "@/lib/types";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { QuickActions, EmptyStateButton, MoreActionsHint } from "@/components/quick-actions";
import { LessonRow } from "@/components/lesson-row";
import { MonthSwitcher } from "@/components/month-switcher";
import {
  currentMonth,
  formatMonth,
  formatUah,
  LESSON_TYPE_COLORS,
} from "@/lib/format";
import { ArrowRight, Wallet, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const MONTH_RE = /^\d{4}-\d{2}$/;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await runAutopost();

  const sp = await searchParams;
  const month = sp.month && MONTH_RE.test(sp.month) ? sp.month : currentMonth();
  const monthFrom = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const monthTo = `${month}-${String(lastDay).padStart(2, "0")}`;

  const [summary, groups, students, lessons, rates, monthlyTotals] = await Promise.all([
    getMonthSummary(month),
    getGroups(),
    getStudents(),
    getLessons({ from: monthFrom, to: monthTo, limit: 50 }),
    getRates(),
    getMonthlyTotals(),
  ]);

  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const studentsWithGroup = students.map((s) => ({
    ...s,
    group_name: groupMap.get(s.group_id)?.name ?? "",
  }));

  const noData = groups.length === 0 && monthlyTotals.length === 0;
  const isCurrent = month === currentMonth();
  const maxTotal = Math.max(1, ...monthlyTotals.map((m) => m.total));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground capitalize">{formatMonth(month)}</p>
          <h1 className="text-3xl font-bold tracking-tight">Дашборд</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthSwitcher month={month} basePath="/" />
          <Button
            variant="outline"
            render={<Link href={`/history?month=${month}`} />}
            nativeButton={false}
          >
            История <ArrowRight className="size-4" />
          </Button>
        </div>
      </header>

      <Card className="bg-gradient-to-br from-primary to-primary/70 text-primary-foreground border-0">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2 text-primary-foreground/80 text-sm">
            <Wallet className="size-4" />
            Заработано{isCurrent ? " за месяц" : ` — ${formatMonth(month).toLowerCase()}`}
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-4xl md:text-5xl font-bold tabular-nums">
            {formatUah(summary.total)}
          </div>
          <div className="text-sm text-primary-foreground/80 mt-1 flex items-center gap-1.5">
            <TrendingUp className="size-3.5" />
            {summary.count} занятий
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(Object.keys(LESSON_TYPE_LABELS) as LessonType[]).map((t) => {
          const colors = LESSON_TYPE_COLORS[t];
          return (
            <div
              key={t}
              className={cn("rounded-lg border p-3 flex flex-col gap-1", colors.badge)}
            >
              <div className="flex items-center gap-2 text-xs font-medium opacity-80">
                <span className={cn("size-2 rounded-full", colors.dot)} />
                {LESSON_TYPE_LABELS[t]}
              </div>
              <div className="text-lg font-bold tabular-nums">
                {formatUah(summary.byType[t])}
              </div>
            </div>
          );
        })}
      </div>

      {monthlyTotals.length > 1 && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">По месяцам</h2>
          <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
            {monthlyTotals
              .slice(0, 12)
              .reverse()
              .map((mt) => {
                const isThis = mt.month === month;
                const heightPct = Math.max(8, Math.round((mt.total / maxTotal) * 100));
                return (
                  <Link
                    key={mt.month}
                    href={`/?month=${mt.month}`}
                    className={cn(
                      "shrink-0 flex flex-col items-stretch rounded-lg border px-2 py-2 min-w-[90px] gap-1.5 hover:bg-accent transition-colors",
                      isThis && "border-primary bg-primary/5",
                    )}
                  >
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground capitalize">
                      {formatMonth(mt.month)}
                    </div>
                    <div className="font-semibold tabular-nums text-sm">
                      {formatUah(mt.total)}
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-auto">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          isThis ? "bg-primary" : "bg-primary/40",
                        )}
                        style={{ width: `${heightPct}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-muted-foreground tabular-nums">
                      {mt.count} зан.
                    </div>
                  </Link>
                );
              })}
          </div>
        </section>
      )}

      {noData ? (
        <Card>
          <CardContent className="py-10 flex flex-col items-center gap-4 text-center">
            <div className="text-muted-foreground max-w-md">
              Здесь будет учёт заработка. Начни с создания группы — потом добавишь учеников и
              расписание, дальше всё считается автоматически.
            </div>
            <EmptyStateButton />
          </CardContent>
        </Card>
      ) : (
        <>
          {isCurrent && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Быстрые действия</h2>
              </div>
              <QuickActions
                groups={groups}
                students={studentsWithGroup}
                rates={rates}
              />
              <MoreActionsHint />
            </section>
          )}

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {isCurrent ? "Последние занятия" : "Занятия за месяц"}
              </h2>
              <Button
                variant="ghost"
                size="sm"
                render={<Link href={`/history?month=${month}`} />}
                nativeButton={false}
              >
                Все <ArrowRight className="size-3.5" />
              </Button>
            </div>
            {lessons.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  В {formatMonth(month).toLowerCase()} ничего нет
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {lessons.slice(0, 12).map((l) => (
                  <LessonRow key={l.id} lesson={l} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
