import Link from "next/link";
import { Page, Card, Empty } from "@/components/Page";
import { prisma } from "@/lib/db";
import { LOCAL_USER_ID } from "@/lib/user";
import { AddClip } from "./AddClip";

export const dynamic = "force-dynamic";

const TRUST_LABEL: Record<string, string> = {
  VERBATIM: "wortgetreu",
  CLEANED: "bereinigt",
  AUTO_GENERATED: "Auto-Untertitel",
};

export default async function ListeningPage() {
  let clips: Awaited<ReturnType<typeof prisma.listeningClip.findMany>> = [];
  let dbReady = true;
  try {
    clips = await prisma.listeningClip.findMany({
      where: { OR: [{ userId: null }, { userId: LOCAL_USER_ID }] },
      orderBy: [{ register: "asc" }, { title: "asc" }],
    });
  } catch {
    dbReady = false;
  }

  return (
    <Page
      title="Hörlabor"
      lead="Das wichtigste Modul. Wähle einen Clip, tippe wortgetreu mit, jeder Miss wird in einen Bucket einsortiert."
      wide
    >
      {!dbReady ? (
        <Card className="p-5 text-sm text-ink-soft">
          Datenbank noch nicht bereit.{" "}
          <span className="font-target text-xs">npm run db:push</span>
        </Card>
      ) : (
        <>
          <AddClip />

          {clips.length === 0 ? (
            <Empty>Noch keine Clips. Füge oben eine URL/Datei mit Transkript hinzu.</Empty>
          ) : (
            <Card>
              <ul className="divide-line divide-y">
                {clips.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/listening/${c.id}`}
                      className="hover:bg-signal-soft/40 flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm text-ink">{c.title}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-faint">
                          <span>{c.register}</span>
                          <span>·</span>
                          <span>Tempo {c.speedTag}</span>
                          <span>·</span>
                          <span
                            className={
                              c.transcriptTrust === "VERBATIM"
                                ? "text-pass"
                                : "text-warn"
                            }
                          >
                            {TRUST_LABEL[c.transcriptTrust] ?? c.transcriptTrust}
                          </span>
                          {!c.audioUrl ? (
                            <>
                              <span>·</span>
                              <span>kein Audio</span>
                            </>
                          ) : null}
                        </div>
                      </div>
                      <span className="text-signal shrink-0 text-sm">Üben →</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </Page>
  );
}
