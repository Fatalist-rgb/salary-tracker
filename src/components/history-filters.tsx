"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { previousMonth, nextMonth, formatMonth } from "@/lib/format";
import { LESSON_TYPE_LABELS, type LessonType } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  currentMonth: string;
  currentType: LessonType | "all";
  groups: Array<{ id: string; name: string }>;
  currentGroupId: string | "all";
}

export function HistoryFilters({
  currentMonth,
  currentType,
  groups,
  currentGroupId,
}: Props) {
  const pathname = usePathname();
  const params = useSearchParams();

  function hrefWith(updates: Record<string, string | null>): string {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null) sp.delete(k);
      else sp.set(k, v);
    }
    const qs = sp.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }

  const types: Array<LessonType | "all"> = [
    "all",
    "group",
    "individual",
    "masterclass",
    "replacement",
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          render={<Link href={hrefWith({ month: previousMonth(currentMonth) })} />}
          nativeButton={false}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <div className="flex-1 text-center">
          <div className="text-sm text-muted-foreground">Период</div>
          <div className="font-medium capitalize">{formatMonth(currentMonth)}</div>
        </div>
        <Button
          variant="outline"
          size="icon"
          render={<Link href={hrefWith({ month: nextMonth(currentMonth) })} />}
          nativeButton={false}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {types.map((t) => (
          <Link
            key={t}
            href={hrefWith({ type: t === "all" ? null : t })}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              currentType === t
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground hover:text-foreground hover:bg-accent",
            )}
          >
            {t === "all" ? "Все" : LESSON_TYPE_LABELS[t]}
          </Link>
        ))}
      </div>

      {groups.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Link
            href={hrefWith({ group: null })}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              currentGroupId === "all"
                ? "bg-secondary text-secondary-foreground border-secondary"
                : "bg-background text-muted-foreground hover:text-foreground hover:bg-accent",
            )}
          >
            Все группы
          </Link>
          {groups.map((g) => (
            <Link
              key={g.id}
              href={hrefWith({ group: g.id })}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                currentGroupId === g.id
                  ? "bg-secondary text-secondary-foreground border-secondary"
                  : "bg-background text-muted-foreground hover:text-foreground hover:bg-accent",
              )}
            >
              {g.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
