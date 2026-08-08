import Link from "next/link";
import { Page, Card } from "@/components/Page";
import { DeltaView } from "@/components/DeltaView";
import { prisma } from "@/lib/db";
import { LOCAL_USER_ID } from "@/lib/user";
import { getPath, getRebalance } from "@/lib/pathService";
import { getDayComparison } from "@/lib/diagnosticService";
import { ERROR_TYPE_LABEL, type ErrorType } from "@/lib/taxonomy";
import { PathChecklist } from "./PathChecklist";

export const dynamic = "force-dynamic";

export default async function PathPage() {
  let dbReady = true;
  let hasDay1 = false;
  let days: Awaited<ReturnType<typeof getPath>> = [];
  let rebalance: Awaited<ReturnType<typeof getRebalance>> = null;
  let comparison: Awaited<ReturnType<typeof getDayComparison>> = null;

  try {
    const d1 = await prisma.diagnosticSession.findFirst({
      where: { userId: LOCAL_USER_ID, kind: "DAY1", completedAt: { not: null } },
    });
    hasDay1 = Boolean(d1);
    days = await getPath();
    rebalance = await getRebalance();
    comparison = await getDayComparison();
  } catch {
    dbReady = false;
  }

  if (!dbReady) {
    return (
      <Page title="14-Tage-Pfad">
        <Card className="p-5 text-sm text-ink-soft">
          Datenbank noch nicht bereit.{" "}
          <span className="font-target text-xs">npm run db:push</span>
        </Card>
      </Page>
    );
  }

  if (!hasDay1 || days.length === 0) {
    return (
      <Page
        title="14-Tage-Pfad"
        lead="Der Pfad beginnt mit der Tag-1-Diagnose — sie erzeugt den Plan."
      >
        <Card className="p-5">
          <p className="mb-3 text-sm text-ink-soft">
            Noch kein Pfad. Starte mit der vollständigen Diagnose; danach steht
            hier dein Tagesplan.
          </p>
          <Link
            href="/diagnostic"
            className="bg-signal inline-block rounded px-4 py-2 text-sm font-medium text-white"
          >
            Zur Diagnose
          </Link>
        </Card>
      </Page>
    );
  }

  const rows = days.map((d) => {
    let planned: { slot: number; module: string; minutes: number; label: string }[] = [];
    let completed: number[] = [];
    try {
      planned = JSON.parse(d.plannedJson);
    } catch {
      /* ignore */
    }
    try {
      const c = JSON.parse(d.completedJson);
      if (Array.isArray(c)) completed = c;
    } catch {
      /* ignore */
    }
    return {
      dayNumber: d.dayNumber,
      phase: d.phase,
      planned,
      completed,
      status: d.status,
    };
  });

  return (
    <Page title="14-Tage-Pfad" lead="60–90 Min/Tag. Verpasste Tage werden still umgeplant." wide>
      {/* Graceful-degradation banner: days left + priorities, never a streak */}
      {rebalance ? (
        <Card className="mb-5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium">{rebalance.message}</div>
              {rebalance.priorityErrorTypes.length > 0 ? (
                <div className="mt-1 text-xs text-ink-soft">
                  Priorität:{" "}
                  {rebalance.priorityErrorTypes
                    .map(
                      (t) => ERROR_TYPE_LABEL[t as ErrorType] ?? t
                    )
                    .join(" · ")}
                </div>
              ) : null}
            </div>
          </div>
        </Card>
      ) : null}

      {/* The payoff: Day 1 vs Day 14 delta, once Day 14 is complete */}
      {comparison?.hasDay14 && comparison.deltas.length > 0 ? (
        <section className="mb-8">
          <h2 className="mb-1 text-sm font-semibold">Tag 1 → Tag 14</h2>
          <p className="mb-3 text-xs text-ink-soft">
            Der Lohn der Arbeit: gemessen, nicht gefeiert.
          </p>
          <DeltaView deltas={comparison.deltas} />
        </section>
      ) : null}

      <PathChecklist days={rows} />
    </Page>
  );
}
