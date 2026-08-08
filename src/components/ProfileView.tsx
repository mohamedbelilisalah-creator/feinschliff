import type { ErrorTypeProfile } from "@/lib/profile";
import { writtenSpokenSplits } from "@/lib/profile";
import { ERROR_TYPE_LABEL, type ErrorType } from "@/lib/taxonomy";

function pct(n: number) {
  return `${Math.round(n * 100)}%`;
}
function sec(ms: number | null) {
  return ms == null ? "–" : `${(ms / 1000).toFixed(1)}s`;
}

// The results screen is a PROFILE, not a score. The written-vs-spoken split is
// surfaced prominently wherever both channels have data for the same type.
export function ProfileView({ profiles }: { profiles: ErrorTypeProfile[] }) {
  const splits = writtenSpokenSplits(profiles);

  return (
    <div className="space-y-6">
      {splits.length > 0 ? (
        <section>
          <h2 className="mb-1 text-sm font-semibold">
            Schriftlich vs. mündlich
          </h2>
          <p className="mb-3 text-xs text-ink-soft">
            Dieselbe Struktur, zwei Kanäle. Die Lücke ist dein eigentliches
            Trainingsziel — Wissen ist da, die Automatik im Sprechen fehlt.
          </p>
          <div className="space-y-2">
            {splits.map((s) => (
              <div
                key={s.errorType}
                className="border-line rounded border bg-panel p-4"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium">
                    {ERROR_TYPE_LABEL[s.errorType as ErrorType] ?? s.errorType}
                  </span>
                  {Math.abs(s.gap) >= 0.25 ? (
                    <span className="bg-warn-soft text-warn rounded px-1.5 py-0.5 text-xs">
                      große Lücke
                    </span>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <ChannelBar
                    label="schriftlich"
                    accuracy={s.writingAccuracy}
                    latency={s.writingLatencyMs}
                  />
                  <ChannelBar
                    label="mündlich"
                    accuracy={s.speakingAccuracy}
                    latency={s.speakingLatencyMs}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <h2 className="mb-2 text-sm font-semibold">Alle Fehlertypen</h2>
        <div className="border-line overflow-x-auto rounded border bg-panel">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-line border-b text-left text-xs text-ink-faint">
                <th className="px-3 py-2 font-medium">Fehlertyp</th>
                <th className="px-3 py-2 font-medium">Kanal</th>
                <th className="tabular px-3 py-2 text-right font-medium">
                  Genauigkeit
                </th>
                <th className="tabular px-3 py-2 text-right font-medium">
                  Median-Latenz
                </th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((p) =>
                p.channels.map((c, i) => (
                  <tr
                    key={`${p.errorType}-${c.channel}`}
                    className="border-line border-b last:border-0"
                  >
                    <td className="px-3 py-2">
                      {i === 0
                        ? ERROR_TYPE_LABEL[p.errorType as ErrorType] ??
                          p.errorType
                        : ""}
                    </td>
                    <td className="px-3 py-2 text-ink-soft">{c.channel}</td>
                    <td
                      className={`tabular px-3 py-2 text-right ${
                        c.accuracy < 0.5
                          ? "text-fail"
                          : c.accuracy < 0.8
                            ? "text-warn"
                            : "text-pass"
                      }`}
                    >
                      {pct(c.accuracy)}
                      <span className="ml-1 text-xs text-ink-faint">
                        ({c.correct}/{c.total})
                      </span>
                    </td>
                    <td className="tabular px-3 py-2 text-right text-ink-soft">
                      {sec(c.medianLatencyMs)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function ChannelBar({
  label,
  accuracy,
  latency,
}: {
  label: string;
  accuracy: number;
  latency: number | null;
}) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-xs">
        <span className="text-ink-soft">{label}</span>
        <span className="tabular">
          {pct(accuracy)} · {sec(latency)}
        </span>
      </div>
      <div className="bg-bench h-2 overflow-hidden rounded">
        <div
          className={`h-full ${
            accuracy < 0.5 ? "bg-fail" : accuracy < 0.8 ? "bg-warn" : "bg-pass"
          }`}
          style={{ width: `${Math.round(accuracy * 100)}%` }}
        />
      </div>
    </div>
  );
}
