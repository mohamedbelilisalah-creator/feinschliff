import { Page, Card, Empty } from "@/components/Page";
import { buildDrillSession, medianLatencyByErrorType } from "@/lib/drillService";
import { Runner } from "./Runner";

export const dynamic = "force-dynamic";

export default async function DrillsPage() {
  let items: Awaited<ReturnType<typeof buildDrillSession>> = [];
  let medians: Record<string, number> = {};
  let dbReady = true;
  try {
    [items, medians] = await Promise.all([
      buildDrillSession({ limit: 15 }),
      medianLatencyByErrorType(),
    ]);
  } catch {
    dbReady = false;
  }

  return (
    <Page
      title="Drills"
      lead="Schnellfeuer aus fälligen Fehlern. Tempo ist die Kennzahl — richtig-aber-langsam ist ein eigener Zustand."
    >
      {!dbReady ? (
        <Card className="p-5 text-sm text-ink-soft">
          Datenbank noch nicht bereit.{" "}
          <span className="font-target text-xs">npm run db:push</span>
        </Card>
      ) : items.length === 0 ? (
        <Empty>
          Nichts fällig. Drills werden aus fälligen Fehlern erzeugt — durchlaufe
          Hörlabor oder Schreiben, um den Log zu füllen, oder komm später wieder,
          wenn Wiederholungen fällig sind.
        </Empty>
      ) : (
        <Runner items={items} initialMedians={medians} />
      )}
    </Page>
  );
}
