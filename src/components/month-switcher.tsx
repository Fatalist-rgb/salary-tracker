import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, CalendarCheck } from "lucide-react";
import { currentMonth, formatMonth, nextMonth, previousMonth } from "@/lib/format";

interface Props {
  /** YYYY-MM */
  month: string;
  /** базовый путь, к которому прибавляется ?month=... */
  basePath: string;
}

export function MonthSwitcher({ month, basePath }: Props) {
  const isCurrent = month === currentMonth();
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="icon"
        render={<Link href={`${basePath}?month=${previousMonth(month)}`} />}
        nativeButton={false}
      >
        <ChevronLeft className="size-4" />
      </Button>
      <div className="px-3 py-1 text-sm font-medium capitalize tabular-nums min-w-[140px] text-center">
        {formatMonth(month)}
      </div>
      <Button
        variant="outline"
        size="icon"
        render={<Link href={`${basePath}?month=${nextMonth(month)}`} />}
        nativeButton={false}
      >
        <ChevronRight className="size-4" />
      </Button>
      {!isCurrent && (
        <Button
          variant="ghost"
          size="sm"
          render={<Link href={basePath} />}
          nativeButton={false}
        >
          <CalendarCheck className="size-4" />
          К текущему
        </Button>
      )}
    </div>
  );
}
