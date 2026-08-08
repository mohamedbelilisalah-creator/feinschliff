// The three result states as a single visual language. Correct-slow is its
// own thing — not a softened pass. Shape reinforces color (never color-only):
// a solid ring for pass, a dotted ring + "über Ziel" for slow, a cross for
// wrong.

export type ResultState = "CORRECT_FAST" | "CORRECT_SLOW" | "WRONG";

export function resultState(
  correct: boolean,
  latencyMs: number,
  targetMs: number
): ResultState {
  if (!correct) return "WRONG";
  return latencyMs <= targetMs ? "CORRECT_FAST" : "CORRECT_SLOW";
}

function fmtSec(ms: number): string {
  return (ms / 1000).toFixed(1) + "s";
}

export function ResultChip({
  state,
  latencyMs,
  targetMs,
}: {
  state: ResultState;
  latencyMs?: number;
  targetMs?: number;
}) {
  if (state === "CORRECT_FAST") {
    return (
      <span className="tabular inline-flex items-center gap-1.5 rounded border border-pass bg-pass-soft px-2 py-0.5 text-xs font-medium text-pass">
        <span aria-hidden>✓</span>
        richtig
        {latencyMs != null ? <span>· {fmtSec(latencyMs)}</span> : null}
      </span>
    );
  }
  if (state === "CORRECT_SLOW") {
    const over =
      latencyMs != null && targetMs != null ? latencyMs - targetMs : null;
    return (
      <span className="tabular inline-flex items-center gap-1.5 rounded border border-dashed border-warn bg-warn-soft px-2 py-0.5 text-xs font-medium text-warn">
        <span aria-hidden>✓·</span>
        richtig, zu langsam
        {over != null ? <span>· +{fmtSec(over)} über Ziel</span> : null}
      </span>
    );
  }
  return (
    <span className="tabular inline-flex items-center gap-1.5 rounded border border-fail bg-fail-soft px-2 py-0.5 text-xs font-medium text-fail">
      <span aria-hidden>✕</span>
      falsch
      {latencyMs != null ? <span>· {fmtSec(latencyMs)}</span> : null}
    </span>
  );
}
