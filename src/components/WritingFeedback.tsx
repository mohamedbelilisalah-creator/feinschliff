"use client";

import { useState } from "react";
import type { WritingGrade } from "@/lib/schemas";
import { ERROR_TYPE_LABEL, type ErrorType } from "@/lib/taxonomy";

const BAND_LABEL: Record<string, string> = {
  BELOW_B1: "unter B1",
  B1_LOW: "B1 (niedrig)",
  B1_MID: "B1 (mittel)",
  B1_HIGH: "B1 (hoch)",
  ABOVE_B1: "über B1",
};

const BAND_COLOR: Record<string, string> = {
  BELOW_B1: "text-fail",
  B1_LOW: "text-warn",
  B1_MID: "text-ink",
  B1_HIGH: "text-pass",
  ABOVE_B1: "text-pass",
};

export function WritingFeedback({
  grade,
  original,
}: {
  grade: WritingGrade;
  original: string;
}) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className="space-y-5">
      {/* Band + sub-scores */}
      <div className="border-line rounded border bg-panel p-5">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-xs uppercase tracking-wide text-ink-faint">
              Niveau
            </div>
            <div className={`text-2xl font-semibold ${BAND_COLOR[grade.band]}`}>
              {BAND_LABEL[grade.band] ?? grade.band}
            </div>
          </div>
          <div className="tabular grid grid-cols-4 gap-3 text-center text-xs">
            {(
              [
                ["Aufgabe", grade.scores.taskFulfilment],
                ["Kohärenz", grade.scores.coherence],
                ["Wortschatz", grade.scores.vocabulary],
                ["Grammatik", grade.scores.grammar],
              ] as const
            ).map(([label, v]) => (
              <div key={label}>
                <div className="text-lg font-semibold">
                  {v != null ? v : "–"}
                </div>
                <div className="text-ink-faint">{label}</div>
              </div>
            ))}
          </div>
        </div>
        {grade.bandRationale ? (
          <p className="mt-3 text-sm text-ink-soft">{grade.bandRationale}</p>
        ) : null}
      </div>

      {/* Side by side */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="border-line rounded border bg-panel p-4">
          <div className="mb-2 text-xs uppercase tracking-wide text-ink-faint">
            Dein Text
          </div>
          <p className="font-target whitespace-pre-wrap text-sm leading-7" lang="de">
            {original}
          </p>
        </div>
        <div className="border-line rounded border bg-panel p-4">
          <div className="mb-2 text-xs uppercase tracking-wide text-ink-faint">
            Korrigiert
          </div>
          <p className="font-target whitespace-pre-wrap text-sm leading-7" lang="de">
            {grade.correctedText || original}
          </p>
        </div>
      </div>

      {/* Tappable corrections */}
      <div>
        <h3 className="mb-2 text-sm font-semibold">
          Korrekturen ({grade.corrections.length})
          {grade.corrections.length > 0 ? (
            <span className="ml-2 text-xs font-normal text-ink-faint">
              — automatisch im Fehlerlog erfasst
            </span>
          ) : null}
        </h3>
        {grade.corrections.length === 0 ? (
          <div className="border-pass rounded border bg-pass-soft px-4 py-3 text-sm text-pass">
            Keine Korrekturen — sauber geschrieben.
          </div>
        ) : (
          <ul className="space-y-2">
            {grade.corrections.map((c, i) => (
              <li key={i} className="border-line rounded border bg-panel">
                <button
                  onClick={() => setOpen(open === i ? null : i)}
                  className="hover:bg-signal-soft/40 flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left"
                >
                  <span className="font-target text-sm" lang="de">
                    <span className="text-fail line-through decoration-fail/50">
                      {c.produced || "∅"}
                    </span>
                    <span className="mx-2 text-ink-faint">→</span>
                    <span className="text-pass">{c.expected}</span>
                  </span>
                  <span className="bg-signal-soft text-signal shrink-0 rounded px-1.5 py-0.5 text-xs">
                    {ERROR_TYPE_LABEL[c.errorType as ErrorType] ?? c.errorType}
                  </span>
                </button>
                {open === i ? (
                  <div className="border-line border-t px-4 py-3 text-sm text-ink-soft">
                    {c.context ? (
                      <p className="font-target mb-1.5 text-xs" lang="de">
                        …{c.context}…
                      </p>
                    ) : null}
                    <p>{c.explanation}</p>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
