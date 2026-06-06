"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { updateRates } from "@/lib/actions";

export function RatesForm({
  individual,
  masterclass,
  perStudentDefault,
}: {
  individual: number;
  masterclass: number;
  perStudentDefault: number;
}) {
  const [ind, setInd] = useState(String(individual));
  const [mc, setMc] = useState(String(masterclass));
  const [ps, setPs] = useState(String(perStudentDefault));
  const [isPending, startTransition] = useTransition();

  const dirty =
    Number(ind) !== individual ||
    Number(mc) !== masterclass ||
    Number(ps) !== perStudentDefault;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label>За ученика (группа), грн</Label>
          <Input
            type="number"
            inputMode="numeric"
            value={ps}
            onChange={(e) => setPs(e.target.value)}
          />
          <p className="text-[11px] text-muted-foreground">
            Подставляется при создании новой группы
          </p>
        </div>
        <div className="space-y-1.5">
          <Label>Индивидуальный, грн</Label>
          <Input
            type="number"
            inputMode="numeric"
            value={ind}
            onChange={(e) => setInd(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Мастер-класс, грн</Label>
          <Input
            type="number"
            inputMode="numeric"
            value={mc}
            onChange={(e) => setMc(e.target.value)}
          />
        </div>
      </div>
      <Button
        disabled={!dirty || isPending}
        onClick={() =>
          startTransition(async () => {
            await updateRates({
              individual: Number(ind),
              masterclass: Number(mc),
              per_student_default: Number(ps),
            });
            toast.success("Ставки сохранены");
          })
        }
      >
        Сохранить
      </Button>
      <p className="text-xs text-muted-foreground">
        Эти ставки подставляются по умолчанию в формы. Уже добавленные занятия не пересчитываются.
      </p>
    </div>
  );
}
