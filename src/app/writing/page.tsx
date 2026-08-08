import Link from "next/link";
import { Page, Card, Empty } from "@/components/Page";
import { prisma } from "@/lib/db";
import { LOCAL_USER_ID } from "@/lib/user";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = {
  EMAIL: "E-Mail",
  COMPLAINT: "Beschwerde",
  REQUEST: "Anfrage",
  OPINION: "Meinung",
  REGISTER_SWITCH: "Register-Wechsel",
};

export default async function WritingPage() {
  let tasks: Awaited<ReturnType<typeof prisma.writingTask.findMany>> = [];
  let dbReady = true;
  try {
    tasks = await prisma.writingTask.findMany({
      where: { OR: [{ userId: null }, { userId: LOCAL_USER_ID }] },
      orderBy: [{ taskType: "asc" }, { title: "asc" }],
    });
  } catch {
    dbReady = false;
  }

  const drills = tasks.filter((t) => t.taskType === "REGISTER_SWITCH");
  const main = tasks.filter((t) => t.taskType !== "REGISTER_SWITCH");

  return (
    <Page
      title="Schreiben"
      lead="Zeitlich begrenzte B1-Aufgaben. Jede Korrektur landet automatisch im Fehlerlog."
      wide
    >
      {!dbReady ? (
        <Card className="p-5 text-sm text-ink-soft">
          Datenbank noch nicht bereit.{" "}
          <span className="font-target text-xs">npm run db:push</span>
        </Card>
      ) : tasks.length === 0 ? (
        <Empty>Noch keine Aufgaben. Seed einspielen: npm run db:seed</Empty>
      ) : (
        <div className="space-y-6">
          <TaskList tasks={main} typeLabel={TYPE_LABEL} />
          {drills.length > 0 ? (
            <div>
              <h2 className="mb-2 text-sm font-semibold">
                Register-Drills
                <span className="ml-2 text-xs font-normal text-ink-faint">
                  — gleicher Inhalt, du ⇄ Sie
                </span>
              </h2>
              <TaskList tasks={drills} typeLabel={TYPE_LABEL} />
            </div>
          ) : null}
        </div>
      )}
    </Page>
  );
}

function TaskList({
  tasks,
  typeLabel,
}: {
  tasks: Awaited<ReturnType<typeof prisma.writingTask.findMany>>;
  typeLabel: Record<string, string>;
}) {
  return (
    <Card>
      <ul className="divide-line divide-y">
        {tasks.map((t) => (
          <li key={t.id}>
            <Link
              href={`/writing/${t.id}`}
              className="hover:bg-signal-soft/40 flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <div className="truncate text-sm text-ink">{t.title}</div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-faint">
                  <span>{typeLabel[t.taskType] ?? t.taskType}</span>
                  <span>·</span>
                  <span>{t.register === "FORMAL" ? "formell" : "informell"}</span>
                  <span>·</span>
                  <span className="tabular">
                    {Math.round(t.timeLimitSec / 60)} Min
                  </span>
                </div>
              </div>
              <span className="text-signal shrink-0 text-sm">Schreiben →</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
