"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { recalculateLessonsAction } from "@/lib/actions";
import { todayISOForInput } from "@/lib/client-utils";
import { format, startOfMonth } from "date-fns";

export function RecalcForm({ groups }: { groups: Array<{ id: string; name: string }> }) {
  const [groupId, setGroupId] = useState<string>("all");
  const [from, setFrom] = useState(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [to, setTo] = useState(todayISOForInput());
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label>Группа</Label>
          <Select value={groupId} onValueChange={(v) => v != null && setGroupId(v)}>
            <SelectTrigger>
              <SelectValue>
                {(v) => {
                  if (!v || v === "all") return "Все группы";
                  return groups.find((g) => g.id === v)?.name ?? "—";
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все группы</SelectItem>
              {groups.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  {g.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>С даты</Label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>По дату</Label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      <Button
        variant="outline"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            const res = await recalculateLessonsAction({
              groupId: groupId === "all" ? undefined : groupId,
              from,
              to,
            });
            toast.success(
              `Пересчитано: удалено ${res.deleted}, создано ${res.created}`,
            );
          })
        }
      >
        <RefreshCw className="size-4" /> Пересчитать автозанятия
      </Button>
      <p className="text-xs text-muted-foreground">
        Удалит все автоматически созданные групповые занятия за период и пересоздаст по
        актуальной формуле «ставка × активные ученики на дату». Отменённые занятия и ручные
        вставки не трогаются.
      </p>
    </div>
  );
}
