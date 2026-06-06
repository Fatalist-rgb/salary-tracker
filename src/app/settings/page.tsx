import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RatesForm } from "@/components/rates-form";
import { RecalcForm } from "@/components/recalc-form";
import { getGroups, getRates } from "@/lib/queries";
import { Wallet, Database, Sparkles, RefreshCw } from "lucide-react";
import path from "node:path";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [rates, groups] = await Promise.all([
    getRates(),
    getGroups({ includeArchived: true }),
  ]);
  const dbPath = path.join(process.cwd(), "data.db");

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-muted-foreground">Параметры приложения</p>
        <h1 className="text-3xl font-bold tracking-tight">Настройки</h1>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="size-4" /> Ставки по умолчанию
          </CardTitle>
          <CardDescription>
            Применяются для индивидуальных уроков и мастер-классов
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RatesForm
            individual={rates.individual}
            masterclass={rates.masterclass}
            perStudentDefault={rates.per_student_default}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="size-4" /> Пересчёт автозанятий
          </CardTitle>
          <CardDescription>
            Если изменил ставку, кто-то вернулся/ушёл задним числом — пересчитай прошлые
            автозанятия по новой формуле.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RecalcForm groups={groups.map((g) => ({ id: g.id, name: g.name }))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="size-4" /> Как считаются групповые занятия
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Сумма за занятие группы = <strong>ставка за ученика × кол-во активных учеников на
            дату занятия</strong>. Например: 55 грн × 8 учеников = 440 грн.
          </p>
          <p>
            При каждом открытии приложения для каждой группы проверяется: сколько занятий должно
            было быть от даты начала учёта до сегодня по выбранному дню недели. Все недостающие
            добавляются автоматически с актуальной суммой.
          </p>
          <p>
            Если ученик ушёл — в карточке группы меню у ученика → «Поставить на паузу». Сумма
            будущих занятий уменьшится. Вернётся — нажми «Вернуть в группу». Уже добавленные
            прошлые занятия не пересчитываются автоматически — используй кнопку «Пересчитать»
            выше.
          </p>
          <p>
            Если занятие отменилось — в <strong>Истории</strong> у занятия меню «...» → «Отменить».
            Сумма вычтется, запись зачёркивается.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="size-4" /> Хранилище
          </CardTitle>
          <CardDescription>Локальный файл SQLite</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-muted-foreground">Все данные находятся в одном файле:</p>
          <code className="block px-3 py-2 bg-muted rounded text-xs break-all">{dbPath}</code>
          <p className="text-xs text-muted-foreground">
            Для резервной копии — просто скопируй этот файл. Чтобы перенести на другой компьютер,
            достаточно поставить туда тот же проект и положить файл рядом.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
