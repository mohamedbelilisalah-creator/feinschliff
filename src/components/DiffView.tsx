// The signature surface: aligned reference-vs-hypothesis, token-for-token in
// mono, each mismatch carrying a bucket-colored underline + tag. The design
// boldness lives here; everything around it stays disciplined.

import type { AlignOp } from "@/lib/align";
import type { ClassifiedMismatch } from "@/lib/listening";
import { BUCKET_STYLE } from "./buckets";
import type { ListeningBucket } from "@/lib/taxonomy";

export interface SerializedDiff {
  ops: AlignOp[];
  classified: ClassifiedMismatch[];
  accuracy: number;
  usedLLM: boolean;
}

export interface DismissSupport {
  // classified-index → filed ErrorRecord id
  errorIdByIndex: Record<number, string>;
  dismissedIds: string[];
  onDismiss: (errorId: string) => void;
  busyId: string | null;
}

export function DiffView({
  diff,
  dismiss,
}: {
  diff: SerializedDiff;
  dismiss?: DismissSupport;
}) {
  // Map reference index → its bucket (for SUB/DEL ops).
  const bucketByRefIndex = new Map<number, ListeningBucket>();
  let missIdx = 0;
  for (const op of diff.ops) {
    if (op.kind === "SUB" || op.kind === "DEL") {
      const c = diff.classified[missIdx];
      if (c) bucketByRefIndex.set(op.refIndex, c.bucket);
      missIdx++;
    }
  }

  return (
    <div className="space-y-4">
      {/* Aligned strip: reference row (what was said) over hypothesis row. */}
      <div className="border-line overflow-x-auto rounded border bg-panel p-4">
        <div className="mb-2 text-xs uppercase tracking-wide text-ink-faint">
          Referenz (was gesagt wurde)
        </div>
        <p className="font-target text-[15px] leading-8" lang="de">
          {diff.ops.map((op, i) => (
            <RefToken key={i} op={op} bucket={
              op.kind === "SUB" || op.kind === "DEL"
                ? bucketByRefIndex.get(op.refIndex)
                : undefined
            } />
          ))}
        </p>

        <div className="mb-2 mt-4 text-xs uppercase tracking-wide text-ink-faint">
          Deine Transkription
        </div>
        <p className="font-target text-[15px] leading-8" lang="de">
          {diff.ops.map((op, i) => (
            <HypToken key={i} op={op} />
          ))}
        </p>
      </div>

      {/* Legend + per-bucket findings */}
      {diff.classified.length > 0 ? (
        <BucketSummary classified={diff.classified} dismiss={dismiss} />
      ) : (
        <div className="border-pass rounded border bg-pass-soft px-4 py-3 text-sm text-pass">
          Perfekt transkribiert — kein Fehler zum Klassifizieren.
        </div>
      )}
    </div>
  );
}

function RefToken({
  op,
  bucket,
}: {
  op: AlignOp;
  bucket?: ListeningBucket;
}) {
  if (op.kind === "MATCH") {
    return <span className="text-ink">{op.ref} </span>;
  }
  if (op.kind === "INS") {
    // extra hypothesis word — nothing in the reference row here
    return <span className="text-ink-faint">· </span>;
  }
  if (op.kind === "SWAP") {
    return (
      <span className="underline decoration-wavy decoration-warn underline-offset-4">
        {op.ref}{" "}
      </span>
    );
  }
  // SUB or DEL — carry the bucket underline
  const style = bucket ? BUCKET_STYLE[bucket] : null;
  return (
    <span
      className={`underline decoration-2 underline-offset-4 ${
        style ? `${style.text} ${style.underline}` : "text-fail decoration-fail"
      } ${bucket === "NOT_RECOGNIZED_BY_SOUND" ? "font-semibold" : ""}`}
    >
      {op.ref}{" "}
    </span>
  );
}

function HypToken({ op }: { op: AlignOp }) {
  if (op.kind === "MATCH") return <span className="text-ink">{op.hyp} </span>;
  if (op.kind === "DEL")
    return <span className="text-ink-faint">— </span>; // user missed it entirely
  if (op.kind === "INS")
    return (
      <span className="text-fail line-through decoration-fail/50">
        {op.hyp}{" "}
      </span>
    );
  if (op.kind === "SWAP")
    return (
      <span className="text-warn underline decoration-wavy decoration-warn underline-offset-4">
        {op.hyp}{" "}
      </span>
    );
  // SUB
  return (
    <span className="text-fail line-through decoration-fail/60">
      {op.hyp}{" "}
    </span>
  );
}

function BucketSummary({
  classified,
  dismiss,
}: {
  classified: ClassifiedMismatch[];
  dismiss?: DismissSupport;
}) {
  // Group by bucket; NOT_RECOGNIZED_BY_SOUND surfaced first and loud.
  const order: ListeningBucket[] = [
    "NOT_RECOGNIZED_BY_SOUND",
    "REDUCED_FORM",
    "SPEED_OVERRUN",
    "UNKNOWN_WORD",
  ];
  const groups = order
    .map((b) => ({ bucket: b, items: classified.filter((c) => c.bucket === b) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="space-y-3">
      {groups.map((g) => {
        const style = BUCKET_STYLE[g.bucket];
        return (
          <div
            key={g.bucket}
            className={`rounded border ${style.bg} ${
              style.loud ? "border-bucket-sound" : "border-line"
            } p-4`}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className={`text-sm font-semibold ${style.text}`}>
                {style.label}
                {style.loud ? " · dein größter Hebel" : ""}
              </span>
              <span className="tabular text-xs text-ink-soft">
                {g.items.length}× · {g.items[0].remedy}
              </span>
            </div>
            <ul className="space-y-1.5">
              {g.items.map((c, i) => {
                const errorId = dismiss?.errorIdByIndex[c.index];
                const isDismissed =
                  errorId != null && dismiss!.dismissedIds.includes(errorId);
                return (
                  <li
                    key={i}
                    className={`flex items-start justify-between gap-3 text-sm ${
                      isDismissed ? "opacity-40" : ""
                    }`}
                  >
                    <div>
                      <span className="font-target" lang="de">
                        <span className="text-ink">{c.ref}</span>
                        {c.hyp ? (
                          <>
                            <span className="mx-1.5 text-ink-faint">≠</span>
                            <span className="text-fail">{c.hyp}</span>
                          </>
                        ) : (
                          <span className="ml-1.5 text-ink-faint">
                            (nicht gehört)
                          </span>
                        )}
                      </span>
                      <span className="ml-2 text-ink-soft">
                        — {c.explanation}
                      </span>
                    </div>
                    {dismiss && errorId ? (
                      isDismissed ? (
                        <span className="shrink-0 text-xs text-ink-faint">
                          verworfen
                        </span>
                      ) : (
                        <button
                          onClick={() => dismiss.onDismiss(errorId)}
                          disabled={dismiss.busyId === errorId}
                          className="border-line shrink-0 rounded border px-2 py-0.5 text-xs text-ink-soft hover:border-fail hover:text-fail disabled:opacity-50"
                        >
                          Referenz war falsch
                        </button>
                      )
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
