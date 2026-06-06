"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { createGroup } from "@/lib/actions";
import { WEEKDAY_LABELS, type Weekday } from "@/lib/types";
import { todayISOForInput } from "@/lib/client-utils";

export function CreateGroupDialog({ defaultRatePerStudent }: { defaultRatePerStudent: number }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [rate, setRate] = useState(String(defaultRatePerStudent));
  const [weekday, setWeekday] = useState<string>("1");
  const [startDate, setStartDate] = useState(todayISOForInput());
  const [isPending, startTransition] = useTransition();

  function reset() {
    setName("");
    setRate(String(defaultRatePerStudent));
    setWeekday("1");
    setStartDate(todayISOForInput());
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) reset();
      }}
    >
      <DialogTrigger render={<Button />}>
        <Plus className="size-4" /> Новая группа
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Новая группа</DialogTitle>
          <DialogDescription>
            Ставка указывается за одного ученика. Сумма за занятие = ставка × кол-во активных
            учеников на дату занятия.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Название группы</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например, Группа A2"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Ставка за ученика, грн</Label>
              <Input
                type="number"
                inputMode="numeric"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="напр. 55"
              />
            </div>
            <div className="space-y-1.5">
              <Label>День занятия</Label>
              <Select value={weekday} onValueChange={(v) => v != null && setWeekday(v)}>
                <SelectTrigger>
                  <SelectValue>
                    {(v) => (v != null ? WEEKDAY_LABELS[Number(v) as Weekday] : "")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {([1, 2, 3, 4, 5, 6, 0] as Weekday[]).map((w) => (
                    <SelectItem key={w} value={String(w)}>
                      {WEEKDAY_LABELS[w]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Начать учёт с</Label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              С этой даты будут автоматически добавляться занятия по выбранному дню недели.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Отмена
          </Button>
          <Button
            disabled={!name.trim() || !rate || isPending}
            onClick={() =>
              startTransition(async () => {
                await createGroup({
                  name,
                  rate_per_student: Number(rate),
                  weekday: Number(weekday) as Weekday,
                  start_date: startDate,
                });
                toast.success("Группа создана");
                setOpen(false);
                reset();
              })
            }
          >
            Создать
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
