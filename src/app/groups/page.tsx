import { getGroups, getRates, getStudentsWithStatus } from "@/lib/queries";
import { GroupCard } from "@/components/group-card";
import { CreateGroupDialog } from "@/components/create-group-dialog";

export const dynamic = "force-dynamic";

export default async function GroupsPage() {
  const [groups, students, rates] = await Promise.all([
    getGroups({ includeArchived: true }),
    getStudentsWithStatus(),
    getRates(),
  ]);

  const active = groups.filter((g) => !g.archived);
  const archived = groups.filter((g) => g.archived);
  const studentsByGroup = new Map<string, typeof students>();
  for (const s of students) {
    if (!studentsByGroup.has(s.group_id)) studentsByGroup.set(s.group_id, []);
    studentsByGroup.get(s.group_id)!.push(s);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Постоянное расписание</p>
          <h1 className="text-3xl font-bold tracking-tight">Группы</h1>
        </div>
        <CreateGroupDialog defaultRatePerStudent={rates.per_student_default} />
      </header>

      {active.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center text-muted-foreground">
          Групп пока нет. Создай первую, чтобы начать.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {active.map((g) => (
            <GroupCard
              key={g.id}
              group={g}
              students={studentsByGroup.get(g.id) ?? []}
              individualRate={rates.individual}
            />
          ))}
        </div>
      )}

      {archived.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Архив</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {archived.map((g) => (
              <GroupCard
                key={g.id}
                group={g}
                students={studentsByGroup.get(g.id) ?? []}
                individualRate={rates.individual}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
