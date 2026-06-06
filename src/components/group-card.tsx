"use client";

import { useState, useTransition } from "react";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  GraduationCap,
  CalendarPlus,
  Archive,
  ArchiveRestore,
  X,
  Pause,
  Play,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatUah } from "@/lib/format";
import { WEEKDAY_LABELS } from "@/lib/types";
import type { Group, StudentWithStatus, Weekday } from "@/lib/types";
import {
  archiveGroup,
  archiveStudent,
  createGroupLessonManual,
  createIndividualLesson,
  createStudent,
  deleteGroup,
  deleteStudent,
  pauseStudent,
  resumeStudent,
  unarchiveGroup,
  updateGroup,
  updateStudent,
} from "@/lib/actions";
import { todayISOForInput } from "@/lib/client-utils";

interface Props {
  group: Group;
  students: StudentWithStatus[];
  individualRate: number;
}

const WEEKDAY_PLURAL: Record<number, string> = {
  0: "воскресеньям",
  1: "понедельникам",
  2: "вторникам",
  3: "средам",
  4: "четвергам",
  5: "пятницам",
  6: "субботам",
};

function weekdayPlural(w: number): string {
  return WEEKDAY_PLURAL[w] ?? "";
}

export function GroupCard({ group, students, individualRate }: Props) {
  const [isPending, startTransition] = useTransition();
  const [editOpen, setEditOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  return (
    <Card className={cn(group.archived && "opacity-60")}>
      <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-lg font-semibold truncate">{group.name}</h3>
            {group.archived && (
              <Badge variant="outline" className="text-xs">
                в архиве
              </Badge>
            )}
          </div>
          <div className="text-sm text-muted-foreground flex items-center gap-2 flex-wrap">
            <span>по {weekdayPlural(group.weekday)}</span>
            <span>·</span>
            <span className="tabular-nums">
              {formatUah(group.rate_per_student)} × {students.filter((s) => s.active_now).length}{" "}
              <span className="text-foreground/80 font-medium">
                = {formatUah(
                  group.rate_per_student * students.filter((s) => s.active_now).length,
                )}{" "}
                / занятие
              </span>
            </span>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon" className="size-8 shrink-0" />}
          >
            <MoreVertical className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setEditOpen(true)}>
              <Pencil className="size-4 mr-2" /> Редактировать
            </DropdownMenuItem>
            <ManualGroupLessonItem
              groupId={group.id}
              rate={group.rate_per_student * students.filter((s) => s.active_now).length}
            />
            <DropdownMenuSeparator />
            {group.archived ? (
              <DropdownMenuItem
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await unarchiveGroup(group.id);
                    toast.success("Группа возвращена");
                  })
                }
              >
                <ArchiveRestore className="size-4 mr-2" /> Вернуть из архива
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await archiveGroup(group.id);
                    toast.success("Группа в архиве");
                  })
                }
              >
                <Archive className="size-4 mr-2" /> В архив
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              variant="destructive"
              onClick={(e) => {
                e.preventDefault();
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  setConfirmText(group.name);
                  return;
                }
              }}
            >
              <Trash2 className="size-4 mr-2" /> Удалить полностью
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {students.length === 0 ? (
          <p className="text-sm text-muted-foreground">Учеников пока нет</p>
        ) : (
          <ul className="space-y-1.5">
            {students.map((s) => (
              <StudentItem
                key={s.id}
                student={s}
                individualRate={individualRate}
                groupName={group.name}
              />
            ))}
          </ul>
        )}
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => setAddStudentOpen(true)}
        >
          <UserPlus className="size-4" /> Добавить ученика
        </Button>
      </CardContent>

      <EditGroupDialog
        group={group}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
      <AddStudentDialog
        groupId={group.id}
        groupName={group.name}
        open={addStudentOpen}
        onOpenChange={setAddStudentOpen}
      />

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Удалить группу «{group.name}»?</DialogTitle>
            <DialogDescription>
              Будут удалены все ученики и занятия этой группы. Это нельзя отменить. Чтобы
              подтвердить — введи название группы.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={group.name}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Отмена
            </Button>
            <Button
              variant="destructive"
              disabled={confirmText !== group.name || isPending}
              onClick={() =>
                startTransition(async () => {
                  await deleteGroup(group.id);
                  toast.success("Группа удалена");
                  setConfirmDelete(false);
                })
              }
            >
              Удалить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function StudentItem({
  student,
  individualRate,
  groupName,
}: {
  student: StudentWithStatus;
  individualRate: number;
  groupName: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [date, setDate] = useState(todayISOForInput());
  const [amount, setAmount] = useState(String(individualRate));
  const [individualOpen, setIndividualOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [pauseDate, setPauseDate] = useState(todayISOForInput());
  const [resumeOpen, setResumeOpen] = useState(false);
  const [resumeDate, setResumeDate] = useState(todayISOForInput());

  return (
    <li
      className={cn(
        "flex items-center gap-2 rounded-md border px-3 py-1.5",
        student.active_now ? "bg-card/50" : "bg-muted/40 border-dashed",
      )}
    >
      <GraduationCap
        className={cn(
          "size-4 shrink-0",
          student.active_now ? "text-muted-foreground" : "text-muted-foreground/50",
        )}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "text-sm truncate",
              !student.active_now && "text-muted-foreground line-through",
            )}
          >
            {student.name}
          </span>
          {!student.active_now && student.paused_since && (
            <Badge variant="outline" className="text-[10px] py-0 h-4 shrink-0">
              паузу с {student.paused_since.slice(8, 10)}.{student.paused_since.slice(5, 7)}
            </Badge>
          )}
        </div>
      </div>
      <Button
        size="sm"
        variant="secondary"
        className="h-7 text-xs"
        onClick={() => {
          setDate(todayISOForInput());
          setAmount(String(individualRate));
          setIndividualOpen(true);
        }}
      >
        <Plus className="size-3" />
        {formatUah(individualRate)}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon" className="size-7 shrink-0" />}
        >
          <MoreVertical className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <Pencil className="size-4 mr-2" /> Переименовать
          </DropdownMenuItem>
          {student.active_now ? (
            <DropdownMenuItem
              onClick={(e) => {
                e.preventDefault();
                setPauseDate(todayISOForInput());
                setPauseOpen(true);
              }}
            >
              <Pause className="size-4 mr-2" /> Поставить на паузу
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              onClick={(e) => {
                e.preventDefault();
                setResumeDate(todayISOForInput());
                setResumeOpen(true);
              }}
            >
              <Play className="size-4 mr-2" /> Вернуть в группу
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                await archiveStudent(student.id);
                toast.success("Ученик в архиве");
              })
            }
          >
            <Archive className="size-4 mr-2" /> В архив
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={(e) => {
              e.preventDefault();
              setConfirmDelete(true);
            }}
          >
            <Trash2 className="size-4 mr-2" /> Удалить
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={pauseOpen} onOpenChange={setPauseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Поставить на паузу: {student.name}</DialogTitle>
            <DialogDescription>
              С этой даты ученик не будет учитываться в групповых занятиях. Уже добавленные
              занятия не меняются — пересчёт можно запустить отдельно в Настройках.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Дата ухода</Label>
            <Input type="date" value={pauseDate} onChange={(e) => setPauseDate(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPauseOpen(false)}>
              Отмена
            </Button>
            <Button
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await pauseStudent({ studentId: student.id, endedAt: pauseDate });
                  toast.success(`${student.name} на паузе`);
                  setPauseOpen(false);
                })
              }
            >
              Поставить на паузу
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={resumeOpen} onOpenChange={setResumeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Вернуть в группу: {student.name}</DialogTitle>
            <DialogDescription>
              С этой даты ученик снова учитывается в групповых занятиях.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Дата возврата</Label>
            <Input
              type="date"
              value={resumeDate}
              onChange={(e) => setResumeDate(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setResumeOpen(false)}>
              Отмена
            </Button>
            <Button
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await resumeStudent({ studentId: student.id, startedAt: resumeDate });
                  toast.success(`${student.name} снова в группе`);
                  setResumeOpen(false);
                })
              }
            >
              Вернуть
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={individualOpen} onOpenChange={setIndividualOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Индивидуальный урок</DialogTitle>
            <DialogDescription>
              {student.name} · {groupName}
            </DialogDescription>
          </DialogHeader>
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
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIndividualOpen(false)}>
              Отмена
            </Button>
            <Button
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await createIndividualLesson({
                    studentId: student.id,
                    date,
                    amount: Number(amount),
                  });
                  toast.success(`+${formatUah(Number(amount))} · ${student.name}`);
                  setIndividualOpen(false);
                })
              }
            >
              Добавить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RenameStudentDialog
        student={student}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Удалить ученика?</DialogTitle>
            <DialogDescription>
              {student.name} будет удалён, его индивидуальные занятия останутся в истории, но без
              ссылки на имя. Действие нельзя отменить. Если хочешь сохранить историю — лучше
              отправь в архив.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Отмена
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await deleteStudent(student.id);
                  toast.success("Удалён");
                  setConfirmDelete(false);
                })
              }
            >
              Удалить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  );
}

function RenameStudentDialog({
  student,
  open,
  onOpenChange,
}: {
  student: StudentWithStatus;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [name, setName] = useState(student.name);
  const [isPending, startTransition] = useTransition();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Переименовать ученика</DialogTitle>
        </DialogHeader>
        <Input value={name} onChange={(e) => setName(e.target.value)} />
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button
            disabled={!name.trim() || isPending}
            onClick={() =>
              startTransition(async () => {
                await updateStudent(student.id, { name });
                toast.success("Сохранено");
                onOpenChange(false);
              })
            }
          >
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditGroupDialog({
  group,
  open,
  onOpenChange,
}: {
  group: Group;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [name, setName] = useState(group.name);
  const [rate, setRate] = useState(String(group.rate_per_student));
  const [weekday, setWeekday] = useState<string>(String(group.weekday));
  const [startDate, setStartDate] = useState(group.start_date);
  const [isPending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Редактировать группу</DialogTitle>
          <DialogDescription>
            Сумма за занятие = ставка × кол-во активных учеников. Изменения не пересчитают уже
            добавленные занятия — только новые. Для пересчёта прошлых — открой Настройки.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Название</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Ставка за ученика, грн</Label>
              <Input
                type="number"
                inputMode="numeric"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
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
            <Label>Дата начала автоучёта</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              С этой даты будут автоматически создаваться групповые занятия по выбранному дню
              недели.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button
            disabled={!name.trim() || !rate || isPending}
            onClick={() =>
              startTransition(async () => {
                await updateGroup(group.id, {
                  name,
                  rate_per_student: Number(rate),
                  weekday: Number(weekday) as Weekday,
                  start_date: startDate,
                });
                toast.success("Сохранено");
                onOpenChange(false);
              })
            }
          >
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddStudentDialog({
  groupId,
  groupName,
  open,
  onOpenChange,
}: {
  groupId: string;
  groupName: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [isPending, startTransition] = useTransition();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Новый ученик в {groupName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>Имя</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например, Аня"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter" && name.trim() && !isPending) {
                startTransition(async () => {
                  await createStudent({ groupId, name });
                  toast.success("Добавлен");
                  setName("");
                });
              }
            }}
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Закрыть
          </Button>
          <Button
            disabled={!name.trim() || isPending}
            onClick={() =>
              startTransition(async () => {
                await createStudent({ groupId, name });
                toast.success("Добавлен");
                setName("");
              })
            }
          >
            <Plus className="size-4" /> Добавить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ManualGroupLessonItem({ groupId, rate }: { groupId: string; rate: number }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayISOForInput());
  const [amount, setAmount] = useState(String(rate));
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  return (
    <>
      <DropdownMenuItem onClick={(e) => { e.preventDefault(); setOpen(true); }}>
        <CalendarPlus className="size-4 mr-2" /> Добавить занятие вручную
      </DropdownMenuItem>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Групповое занятие вручную</DialogTitle>
            <DialogDescription>
              Используй, если нужно добавить занятие не по расписанию.
            </DialogDescription>
          </DialogHeader>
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
            <Label>Заметка</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              <X className="size-4" /> Отмена
            </Button>
            <Button
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await createGroupLessonManual({
                    groupId,
                    date,
                    amount: Number(amount),
                    note: note || undefined,
                  });
                  toast.success("Добавлено");
                  setOpen(false);
                  setNote("");
                })
              }
            >
              Добавить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
