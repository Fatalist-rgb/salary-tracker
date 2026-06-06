"use client";

import { useState, useTransition } from "react";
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
import { Plus, GraduationCap, Sparkles, Replace, UserPlus } from "lucide-react";
import { toast } from "sonner";
import {
  createIndividualLesson,
  createMasterclassLesson,
  createReplacementLesson,
} from "@/lib/actions";
import { todayISOForInput } from "@/lib/client-utils";
import type { Group, Student } from "@/lib/types";

interface Props {
  groups: Group[];
  students: Array<Student & { group_name: string }>;
  rates: { individual: number; masterclass: number };
}

export function QuickActions({ groups, students, rates }: Props) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
      <IndividualLessonDialog students={students} defaultAmount={rates.individual} />
      <MasterclassDialog groups={groups} defaultAmount={rates.masterclass} />
      <ReplacementDialog groups={groups} />
    </div>
  );
}

function IndividualLessonDialog({
  students,
  defaultAmount,
}: {
  students: Array<Student & { group_name: string }>;
  defaultAmount: number;
}) {
  const [open, setOpen] = useState(false);
  const [studentId, setStudentId] = useState<string>("");
  const [date, setDate] = useState(todayISOForInput());
  const [amount, setAmount] = useState(String(defaultAmount));
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" className="h-auto py-3 flex-col gap-1.5" />}
      >
        <UserPlus className="size-5 text-emerald-600 dark:text-emerald-400" />
        <span className="text-xs font-medium">Индивидуальный</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Индивидуальный урок</DialogTitle>
          <DialogDescription>Ставка по умолчанию: {defaultAmount} грн</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Ученик</Label>
            <Select value={studentId} onValueChange={(v) => v != null && setStudentId(v)}>
              <SelectTrigger>
                <SelectValue placeholder="Выберите ученика...">
                  {(v) => {
                    if (!v) return "Выберите ученика...";
                    const s = students.find((x) => x.id === v);
                    return s ? `${s.name} · ${s.group_name}` : "—";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {students.length === 0 && (
                  <div className="px-2 py-3 text-sm text-muted-foreground">
                    Сначала добавь учеников в разделе «Группы»
                  </div>
                )}
                {students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} <span className="text-muted-foreground">· {s.group_name}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Дата</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Сумма, грн</Label>
              <Input
                type="number"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Заметка (необязательно)</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Отмена
          </Button>
          <Button
            disabled={!studentId || isPending}
            onClick={() =>
              startTransition(async () => {
                await createIndividualLesson({
                  studentId,
                  date,
                  amount: Number(amount),
                  note: note || undefined,
                });
                toast.success("Индивидуальный урок добавлен");
                setOpen(false);
                setNote("");
                setStudentId("");
                setDate(todayISOForInput());
                setAmount(String(defaultAmount));
              })
            }
          >
            Добавить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MasterclassDialog({
  groups,
  defaultAmount,
}: {
  groups: Group[];
  defaultAmount: number;
}) {
  const [open, setOpen] = useState(false);
  const [groupId, setGroupId] = useState<string>("none");
  const [date, setDate] = useState(todayISOForInput());
  const [amount, setAmount] = useState(String(defaultAmount));
  const [studentsCount, setStudentsCount] = useState("");
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" className="h-auto py-3 flex-col gap-1.5" />}
      >
        <Sparkles className="size-5 text-violet-600 dark:text-violet-400" />
        <span className="text-xs font-medium">Мастер-класс</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Мастер-класс</DialogTitle>
          <DialogDescription>Ставка по умолчанию: {defaultAmount} грн</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Группа (необязательно)</Label>
            <Select value={groupId} onValueChange={(v) => v != null && setGroupId(v)}>
              <SelectTrigger>
                <SelectValue>
                  {(v) => {
                    if (!v || v === "none") return "Без группы";
                    return groups.find((g) => g.id === v)?.name ?? "—";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Без группы</SelectItem>
                {groups.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Дата</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Сумма, грн</Label>
              <Input
                type="number"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Учеников</Label>
              <Input
                type="number"
                inputMode="numeric"
                placeholder="—"
                value={studentsCount}
                onChange={(e) => setStudentsCount(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Заметка</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Отмена
          </Button>
          <Button
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                await createMasterclassLesson({
                  groupId: groupId === "none" ? null : groupId,
                  date,
                  amount: Number(amount),
                  studentsCount: studentsCount ? Number(studentsCount) : undefined,
                  note: note || undefined,
                });
                toast.success("Мастер-класс добавлен");
                setOpen(false);
                setNote("");
                setStudentsCount("");
                setGroupId("none");
                setDate(todayISOForInput());
                setAmount(String(defaultAmount));
              })
            }
          >
            Добавить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReplacementDialog({ groups }: { groups: Group[] }) {
  const [open, setOpen] = useState(false);
  const [groupId, setGroupId] = useState<string>("none");
  const [date, setDate] = useState(todayISOForInput());
  const [amount, setAmount] = useState("");
  const [studentsCount, setStudentsCount] = useState("");
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" className="h-auto py-3 flex-col gap-1.5" />}
      >
        <Replace className="size-5 text-orange-600 dark:text-orange-400" />
        <span className="text-xs font-medium">Отработка</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Отработка / замена</DialogTitle>
          <DialogDescription>
            Сумму указываешь сам — она может отличаться от ставки группы.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Группа (необязательно)</Label>
            <Select value={groupId} onValueChange={(v) => v != null && setGroupId(v)}>
              <SelectTrigger>
                <SelectValue>
                  {(v) => {
                    if (!v || v === "none") return "Без группы";
                    return groups.find((g) => g.id === v)?.name ?? "—";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Без группы</SelectItem>
                {groups.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Дата</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Учеников *</Label>
              <Input
                type="number"
                inputMode="numeric"
                value={studentsCount}
                onChange={(e) => setStudentsCount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Сумма, грн *</Label>
              <Input
                type="number"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Заметка</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Отмена
          </Button>
          <Button
            disabled={!amount || !studentsCount || isPending}
            onClick={() =>
              startTransition(async () => {
                await createReplacementLesson({
                  groupId: groupId === "none" ? null : groupId,
                  studentsCount: Number(studentsCount),
                  amount: Number(amount),
                  date,
                  note: note || undefined,
                });
                toast.success("Отработка добавлена");
                setOpen(false);
                setNote("");
                setStudentsCount("");
                setAmount("");
                setGroupId("none");
                setDate(todayISOForInput());
              })
            }
          >
            Добавить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EmptyStateButton() {
  return (
    <Button render={<a href="/groups" />} nativeButton={false} size="lg">
      <Plus className="size-4" />
      Добавить первую группу
    </Button>
  );
}

export function MoreActionsHint() {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <GraduationCap className="size-4" />
      Групповые занятия добавляются автоматически по расписанию
    </div>
  );
}
