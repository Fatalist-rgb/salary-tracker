"use client";

import { useTransition, useState } from "react";
import { MoreVertical, Trash2, X, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  formatDateHuman,
  formatUah,
  LESSON_TYPE_COLORS,
} from "@/lib/format";
import { LESSON_TYPE_LABELS } from "@/lib/types";
import type { LessonWithRelations } from "@/lib/types";
import { cancelLesson, deleteLesson, uncancelLesson } from "@/lib/actions";
import { toast } from "sonner";

export function LessonRow({ lesson }: { lesson: LessonWithRelations }) {
  const [isPending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const colors = LESSON_TYPE_COLORS[lesson.type];

  const title = (() => {
    switch (lesson.type) {
      case "group":
        return lesson.group_name ?? "Группа удалена";
      case "individual":
        return `${lesson.student_name ?? "Ученик"}${lesson.group_name ? ` · ${lesson.group_name}` : ""}`;
      case "masterclass":
        return `Мастер-класс${lesson.group_name ? ` · ${lesson.group_name}` : ""}`;
      case "replacement":
        return `Отработка${lesson.group_name ? ` · ${lesson.group_name}` : ""}`;
    }
  })();

  const subtitle = (() => {
    const parts: string[] = [];
    if (
      (lesson.type === "group" || lesson.type === "replacement" || lesson.type === "masterclass") &&
      lesson.students_count != null
    ) {
      parts.push(`${lesson.students_count} уч.`);
    }
    if (lesson.note) parts.push(lesson.note);
    return parts.join(" · ");
  })();

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border bg-card p-3 transition-opacity",
        lesson.cancelled && "opacity-50",
      )}
    >
      <span className={cn("size-2.5 shrink-0 rounded-full", colors.dot)} />
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("font-medium truncate", lesson.cancelled && "line-through")}>
            {title}
          </span>
          <Badge variant="outline" className={cn("text-xs", colors.badge)}>
            {LESSON_TYPE_LABELS[lesson.type]}
          </Badge>
          {lesson.auto_generated && (
            <Badge variant="outline" className="text-xs">
              авто
            </Badge>
          )}
          {lesson.cancelled && (
            <Badge variant="outline" className="text-xs text-destructive border-destructive/40">
              отменено
            </Badge>
          )}
        </div>
        <div className="text-xs text-muted-foreground mt-0.5">
          {formatDateHuman(lesson.lesson_date)}
          {subtitle && ` · ${subtitle}`}
        </div>
      </div>
      <div className="text-right shrink-0">
        <div className={cn("font-semibold tabular-nums", lesson.cancelled && "line-through")}>
          {formatUah(lesson.amount)}
        </div>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon" className="size-8 shrink-0" />}
        >
          <MoreVertical className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {lesson.cancelled ? (
            <DropdownMenuItem
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await uncancelLesson(lesson.id);
                  toast.success("Занятие восстановлено");
                })
              }
            >
              <RotateCcw className="size-4 mr-2" />
              Восстановить
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await cancelLesson(lesson.id);
                  toast.success("Занятие отменено");
                })
              }
            >
              <X className="size-4 mr-2" />
              Отменить
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            disabled={isPending}
            variant="destructive"
            onClick={(e) => {
              e.preventDefault();
              if (!confirmDelete) {
                setConfirmDelete(true);
                setTimeout(() => setConfirmDelete(false), 3000);
                return;
              }
              startTransition(async () => {
                await deleteLesson(lesson.id);
                toast.success("Удалено");
              });
            }}
          >
            <Trash2 className="size-4 mr-2" />
            {confirmDelete ? "Точно удалить?" : "Удалить"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
