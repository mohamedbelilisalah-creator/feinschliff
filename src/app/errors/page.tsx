import { Page, Card, Empty } from "@/components/Page";
import { listErrors } from "@/lib/errorLog";
import {
  ERROR_TYPE_LABEL,
  ERROR_CATEGORY,
  type ErrorType,
} from "@/lib/taxonomy";
import { DismissButton } from "./DismissButton";

export const dynamic = "force-dynamic";

const STATUS_TABS = ["ACTIVE", "RETIRED", "DISMISSED"] as const;

export default async function ErrorsPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  const status = STATUS_TABS.includes(searchParams.status as never)
    ? searchParams.status!
    : "ACTIVE";

  let records: Awaited<ReturnType<typeof listErrors>> = [];
  let dbReady = true;
  try {
    records = await listErrors({ status, take: 200 });
  } catch {
    dbReady = false;
  }

  return (
    <Page
      title="Fehlerlog"
      lead="Das Rückgrat der App. Jedes Modul schreibt hierher; der Pfad liest hieraus."
      wide
    >
      {!dbReady ? (
        <Card className="p-5 text-sm text-ink-soft">
          Datenbank noch nicht bereit.{" "}
          <span className="font-target text-xs">npm run db:push</span>
        </Card>
      ) : (
        <>
          <div className="mb-4 flex gap-1">
            {STATUS_TABS.map((s) => (
              <a
                key={s}
                href={`/errors?status=${s}`}
                className={`rounded px-3 py-1.5 text-sm ${
                  s === status
                    ? "bg-signal text-white"
                    : "border-line border bg-panel text-ink-soft hover:text-ink"
                }`}
              >
                {s === "ACTIVE"
                  ? "Aktiv"
                  : s === "RETIRED"
                    ? "Erledigt"
                    : "Verworfen"}
              </a>
            ))}
          </div>

          {records.length === 0 ? (
            <Empty>
              Keine Einträge in dieser Kategorie. Durchlaufe ein Modul, um den Log
              zu füllen.
            </Empty>
          ) : (
            <div className="space-y-2">
              {records.map((r) => (
                <Card key={r.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
                        <span className="bg-signal-soft text-signal rounded px-1.5 py-0.5 font-medium">
                          {ERROR_TYPE_LABEL[r.errorType as ErrorType] ??
                            r.errorType}
                        </span>
                        <span className="text-ink-faint">
                          {ERROR_CATEGORY[r.errorType as ErrorType]}
                        </span>
                        <span className="text-ink-faint">·</span>
                        <span className="text-ink-faint">{r.sourceModule}</span>
                        <span className="text-ink-faint">·</span>
                        <span className="text-ink-faint">{r.skill}</span>
                        {r.latencyMs != null ? (
                          <span className="tabular text-ink-faint">
                            · {(r.latencyMs / 1000).toFixed(1)}s
                          </span>
                        ) : null}
                      </div>

                      <div className="font-target text-sm">
                        <span className="text-fail line-through decoration-fail/50">
                          {r.produced || "∅"}
                        </span>
                        <span className="mx-2 text-ink-faint">→</span>
                        <span className="text-pass">{r.expected}</span>
                      </div>

                      {r.context ? (
                        <div className="font-target mt-1.5 text-xs text-ink-soft">
                          {r.context}
                        </div>
                      ) : null}
                      {r.explanation ? (
                        <div className="mt-1.5 text-xs text-ink-soft">
                          {r.explanation}
                        </div>
                      ) : null}

                      <div className="tabular mt-2 text-xs text-ink-faint">
                        Intervall {r.srsInterval}T · Streak {r.timesCorrectSince}/3
                        · geprüft {r.timesReviewed}× · fällig{" "}
                        {new Date(r.srsDueAt).toLocaleDateString("de-DE")}
                      </div>
                    </div>

                    {r.status === "ACTIVE" ? (
                      <DismissButton id={r.id} />
                    ) : (
                      <span className="text-xs text-ink-faint">{r.status}</span>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </Page>
  );
}
