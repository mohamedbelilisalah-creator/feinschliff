import type { ErrorTypeDelta } from "@/lib/profile";
import { ERROR_TYPE_LABEL, type ErrorType } from "@/lib/taxonomy";

function pct(n: number) {
  return `${Math.round(n * 100)}%`;
}
function sec(ms: number | null) {
  return ms == null ? "–" : `${(ms / 1000).toFixed(1)}s`;
}

// The payoff screen: Day 1 vs Day 14. Earned, not congratulatory — the numbers
// carry the reward. Accuracy delta and median-latency delta per error type.
export function DeltaView({ deltas }: { deltas: ErrorTypeDelta[] }) {
  const improved = deltas.filter((d) => d.accuracyDelta > 0).length;
  const faster = deltas.filter(
    (d) => d.latencyDeltaMs != null && d.latencyDeltaMs < 0
  ).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="border-line rounded border bg-panel px-4 py-3">
          <div className="tabular text-2xl font-semibold text-pass">
            {improved}
          </div>
          <div className="text-xs text-ink-soft">Fehlertypen genauer</div>
        </div>
        <div className="border-line rounded border bg-panel px-4 py-3">
          <div className="tabular text-2xl font-semibold text-pass">
            {faster}
          </div>
          <div className="text-xs text-ink-soft">Fehlertypen schneller</div>
        </div>
      </div>

      <div className="border-line overflow-x-auto rounded border bg-panel">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-line border-b text-left text-xs text-ink-faint">
              <th className="px-3 py-2 font-medium">Fehlertyp</th>
              <th className="tabular px-3 py-2 text-right font-medium">
                Genauigkeit T1→T14
              </th>
              <th className="tabular px-3 py-2 text-right font-medium">Δ</th>
              <th className="tabular px-3 py-2 text-right font-medium">
                Latenz T1→T14
              </th>
              <th className="tabular px-3 py-2 text-right font-medium">Δ</th>
            </tr>
          </thead>
          <tbody>
            {deltas.map((d) => (
              <tr key={d.errorType} className="border-line border-b last:border-0">
                <td className="px-3 py-2">
                  {ERROR_TYPE_LABEL[d.errorType as ErrorType] ?? d.errorType}
                </td>
                <td className="tabular px-3 py-2 text-right text-ink-soft">
                  {pct(d.day1Accuracy)} → {pct(d.day14Accuracy)}
                </td>
                <td
                  className={`tabular px-3 py-2 text-right font-medium ${
                    d.accuracyDelta > 0
                      ? "text-pass"
                      : d.accuracyDelta < 0
                        ? "text-fail"
                        : "text-ink-faint"
                  }`}
                >
                  {d.accuracyDelta > 0 ? "+" : ""}
                  {pct(d.accuracyDelta)}
                </td>
                <td className="tabular px-3 py-2 text-right text-ink-soft">
                  {sec(d.day1MedianLatencyMs)} → {sec(d.day14MedianLatencyMs)}
                </td>
                <td
                  className={`tabular px-3 py-2 text-right font-medium ${
                    d.latencyDeltaMs == null
                      ? "text-ink-faint"
                      : d.latencyDeltaMs < 0
                        ? "text-pass"
                        : "text-warn"
                  }`}
                >
                  {d.latencyDeltaMs == null
                    ? "–"
                    : `${d.latencyDeltaMs < 0 ? "" : "+"}${sec(d.latencyDeltaMs)}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
