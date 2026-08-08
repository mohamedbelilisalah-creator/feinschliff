import Link from "next/link";
import { Page, Card } from "@/components/Page";
import { ProfileView } from "@/components/ProfileView";
import { prisma } from "@/lib/db";
import { LOCAL_USER_ID } from "@/lib/user";
import { getProfileFor } from "@/lib/diagnosticService";
import { READING_CLOZE, TRANSLATE } from "@/lib/diagnosticItems";
import { DiagnosticRunner } from "./DiagnosticRunner";

export const dynamic = "force-dynamic";

export default async function DiagnosticPage() {
  let day1Done: { id: string } | null = null;
  let day14Done = false;
  let dbReady = true;
  try {
    const d1 = await prisma.diagnosticSession.findFirst({
      where: { userId: LOCAL_USER_ID, kind: "DAY1", completedAt: { not: null } },
      orderBy: { startedAt: "asc" },
    });
    day1Done = d1 ? { id: d1.id } : null;
    const d14 = await prisma.diagnosticSession.findFirst({
      where: { userId: LOCAL_USER_ID, kind: "DAY14", completedAt: { not: null } },
    });
    day14Done = Boolean(d14);
  } catch {
    dbReady = false;
  }

  if (!dbReady) {
    return (
      <Page title="Diagnose">
        <Card className="p-5 text-sm text-ink-soft">
          Datenbank noch nicht bereit.{" "}
          <span className="font-target text-xs">npm run db:push</span>
        </Card>
      </Page>
    );
  }

  // No Day-1 yet → run it.
  if (!day1Done) {
    return (
      <Page
        title="Diagnose — Tag 1"
        lead="Das Ergebnis ist ein Profil, kein Punktwert. Es füllt deinen ersten Lehrplan."
        wide
      >
        <DiagnosticRunner kind="DAY1" cloze={READING_CLOZE} translate={TRANSLATE} />
      </Page>
    );
  }

  const profiles = await getProfileFor(day1Done.id);

  return (
    <Page
      title="Diagnose"
      lead={day14Done ? "Beide Diagnosen liegen vor." : "Tag-1-Profil. Tag 14 läuft gegen dieselbe Rubrik."}
      wide
    >
      {day14Done ? (
        <Card className="mb-6 p-5">
          <p className="text-sm text-ink-soft">
            Der Tag-1-vs-Tag-14-Vergleich steht auf dem{" "}
            <Link href="/path" className="text-signal underline">
              14-Tage-Pfad
            </Link>
            .
          </p>
        </Card>
      ) : (
        <div className="mb-8">
          <h2 className="mb-3 text-sm font-semibold">Tag-1-Profil</h2>
          <ProfileView profiles={profiles} />
        </div>
      )}

      {!day14Done ? (
        <div>
          <h2 className="mb-3 text-sm font-semibold">Re-Diagnose (Tag 14)</h2>
          <DiagnosticRunner
            kind="DAY14"
            cloze={READING_CLOZE}
            translate={TRANSLATE}
          />
        </div>
      ) : null}
    </Page>
  );
}
