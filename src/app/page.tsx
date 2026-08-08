import Link from "next/link";
import { Page, Card } from "@/components/Page";
import { errorStats, errorTypeFrequency } from "@/lib/errorLog";
import { ERROR_TYPE_LABEL, ERROR_CATEGORY, type ErrorType } from "@/lib/taxonomy";
import { prisma } from "@/lib/db";
import { LOCAL_USER_ID } from "@/lib/user";

export const dynamic = "force-dynamic";

async function currentPathDay() {
  const days = await prisma.pathDay.findMany({
    where: { userId: LOCAL_USER_ID },
    orderBy: { dayNumber: "asc" },
  });
  if (days.length === 0) return null;
  const next = days.find((d) => d.status !== "DONE" && d.status !== "SKIPPED");
  return { total: days.length, current: next ?? days[days.length - 1] };
}

export default async function Home() {
  let stats = { active: 0, retired: 0, dismissed: 0, due: 0 };
  let freq: { errorType: string; count: number }[] = [];
  let path: Awaited<ReturnType<typeof currentPathDay>> = null;
  let dbReady = true;
  try {
    [stats, freq, path] = await Promise.all([
      errorStats(),
      errorTypeFrequency(),
      currentPathDay(),
    ]);
  } catch {
    dbReady = false;
  }

  if (!dbReady) {
    return (
      <Page title="Übersicht" lead="Erste Einrichtung erforderlich.">
        <Card className="p-5 text-sm text-ink-soft">
          <p className="mb-2 font-medium text-ink">Datenbank noch nicht bereit.</p>
          <p className="font-target text-xs">
            npm run db:push &amp;&amp; npm run db:seed
          </p>
        </Card>
      </Page>
    );
  }

  return (
    <Page title="Übersicht" lead="Der Fehlerlog ist der Lehrplan.">
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Aktive Fehler" value={stats.active} href="/errors" />
        <Stat label="Heute fällig" value={stats.due} href="/drills" accent="warn" />
        <Stat label="Erledigt" value={stats.retired} accent="pass" />
        <Stat label="Verworfen" value={stats.dismissed} />
      </div>

      {path ? (
        <Card className="mb-6 p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs uppercase tracking-wide text-ink-faint">
                14-Tage-Pfad
              </div>
              <div className="mt-1 text-sm">
                Tag {path.current.dayNumber} von {path.total} ·{" "}
                <span className="text-ink-soft">{path.current.status}</span>
              </div>
            </div>
            <Link
              href="/path"
              className="bg-signal rounded px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
            >
              Weiter
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="mb-6 p-5">
          <div className="text-sm text-ink-soft">
            Noch kein Pfad gestartet. Beginne mit der{" "}
            <Link href="/diagnostic" className="text-signal underline">
              Tag-1-Diagnose
            </Link>{" "}
            — sie füllt den ersten Lehrplan.
          </div>
        </Card>
      )}

      <h2 className="mb-2 text-sm font-semibold">Häufigste offene Fehlertypen</h2>
      {freq.length === 0 ? (
        <Card className="p-5 text-sm text-ink-soft">
          Noch keine Fehler erfasst. Der Log füllt sich, sobald du ein Modul
          durchläufst — nichts wird vorab kuratiert.
        </Card>
      ) : (
        <Card>
          <ul className="divide-line divide-y">
            {freq.slice(0, 10).map((f) => (
              <li
                key={f.errorType}
                className="flex items-center justify-between px-4 py-2.5 text-sm"
              >
                <span>
                  <span className="text-ink">
                    {ERROR_TYPE_LABEL[f.errorType as ErrorType] ?? f.errorType}
                  </span>
                  <span className="ml-2 text-xs text-ink-faint">
                    {ERROR_CATEGORY[f.errorType as ErrorType] ?? ""}
                  </span>
                </span>
                <span className="tabular text-ink-soft">{f.count}×</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Page>
  );
}

function Stat({
  label,
  value,
  href,
  accent,
}: {
  label: string;
  value: number;
  href?: string;
  accent?: "warn" | "pass";
}) {
  const color =
    accent === "warn" ? "text-warn" : accent === "pass" ? "text-pass" : "text-ink";
  const inner = (
    <div className="border-line rounded border bg-panel px-4 py-3">
      <div className={`tabular text-2xl font-semibold ${color}`}>{value}</div>
      <div className="mt-0.5 text-xs text-ink-soft">{label}</div>
    </div>
  );
  return href ? (
    <Link href={href} className="block hover:opacity-90">
      {inner}
    </Link>
  ) : (
    inner
  );
}
