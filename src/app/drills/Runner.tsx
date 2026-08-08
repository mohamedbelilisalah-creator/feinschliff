"use client";

import { useEffect, useRef, useState } from "react";
import { ResultChip, type ResultState } from "@/components/ResultChip";
import { ERROR_TYPE_LABEL, type ErrorType } from "@/lib/taxonomy";

interface Item {
  errorRecordId: string;
  errorType: string;
  format: string;
  prompt: string;
  tokens?: string[];
  expected: string;
  targetMs: number;
  context?: string;
}

interface Outcome {
  state: ResultState;
  latencyMs: number;
  targetMs: number;
  expected: string;
  correct: boolean;
}

function median(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? Math.round((s[mid - 1] + s[mid]) / 2) : s[mid];
}

export function Runner({
  items,
  initialMedians,
}: {
  items: Item[];
  initialMedians: Record<string, number>;
}) {
  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState("");
  const [built, setBuilt] = useState<string[]>([]); // for REORDER
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  // session-local latencies per errorType, seeded with historical medians
  const sessionLatencies = useRef<Record<string, number[]>>({});
  const startRef = useRef<number>(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);

  const item = items[idx];
  const done = idx >= items.length;

  // Live timer.
  useEffect(() => {
    if (done || outcome) return;
    startRef.current = Date.now();
    setElapsed(0);
    const id = setInterval(() => setElapsed(Date.now() - startRef.current), 100);
    return () => clearInterval(id);
  }, [idx, outcome, done]);

  // Focus the input on each new card.
  useEffect(() => {
    if (!outcome && item?.format !== "REORDER_VERB_FINAL") inputRef.current?.focus();
  }, [idx, outcome, item]);

  if (done) {
    return <Summary items={items} sessionLatencies={sessionLatencies.current} />;
  }

  const isReorder = item.format === "REORDER_VERB_FINAL";
  const currentAnswer = isReorder ? built.join(" ") : answer;

  async function submit() {
    if (submitting || outcome) return;
    const latencyMs = Date.now() - startRef.current;
    setSubmitting(true);
    try {
      const res = await fetch("/api/drills/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          errorRecordId: item.errorRecordId,
          format: item.format,
          produced: currentAnswer,
          expected: item.expected,
          latencyMs,
          targetMs: item.targetMs,
        }),
      });
      const data = await res.json();
      const state: ResultState = !data.correct
        ? "WRONG"
        : data.overTarget
          ? "CORRECT_SLOW"
          : "CORRECT_FAST";
      if (data.correct) {
        (sessionLatencies.current[item.errorType] ??= []).push(latencyMs);
      }
      setOutcome({
        state,
        latencyMs,
        targetMs: item.targetMs,
        expected: item.expected,
        correct: data.correct,
      });
    } catch {
      setOutcome({
        state: "WRONG",
        latencyMs,
        targetMs: item.targetMs,
        expected: item.expected,
        correct: false,
      });
    } finally {
      setSubmitting(false);
    }
  }

  function next() {
    setOutcome(null);
    setAnswer("");
    setBuilt([]);
    setIdx((i) => i + 1);
  }

  const liveMedian =
    median(sessionLatencies.current[item.errorType] ?? []) ??
    initialMedians[item.errorType] ??
    null;

  const remainingTokens = isReorder
    ? item.tokens!.filter((t, i) => {
        // remove tokens already placed (by value, respecting duplicates)
        const placedCount = built.filter((b) => b === t).length;
        const beforeCount = item
          .tokens!.slice(0, i)
          .filter((x) => x === t).length;
        return beforeCount >= placedCount;
      })
    : [];

  return (
    <div className="space-y-4">
      {/* Progress + live timer + rolling median */}
      <div className="flex items-center justify-between text-xs text-ink-soft">
        <span className="tabular">
          {idx + 1} / {items.length}
        </span>
        <div className="flex items-center gap-4">
          {liveMedian != null ? (
            <span className="tabular">
              Median {ERROR_TYPE_LABEL[item.errorType as ErrorType] ?? item.errorType}:{" "}
              {(liveMedian / 1000).toFixed(1)}s
            </span>
          ) : null}
          <span
            className={`tabular rounded px-2 py-1 font-medium ${
              elapsed > item.targetMs
                ? "bg-warn-soft text-warn"
                : "bg-panel text-ink-soft"
            }`}
          >
            {(elapsed / 1000).toFixed(1)}s
            <span className="text-ink-faint"> / Ziel {(item.targetMs / 1000).toFixed(0)}s</span>
          </span>
        </div>
      </div>

      {/* Card */}
      <div className="border-line rounded border bg-panel p-5">
        <div className="mb-2 text-xs uppercase tracking-wide text-ink-faint">
          {ERROR_TYPE_LABEL[item.errorType as ErrorType] ?? item.errorType}
        </div>
        <p className="mb-3 text-sm" lang="de">
          {item.prompt}
        </p>
        {item.context ? (
          <p className="font-target mb-3 rounded bg-bench px-3 py-2 text-sm text-ink-soft" lang="de">
            {item.context}
          </p>
        ) : null}

        {!outcome ? (
          isReorder ? (
            <div className="space-y-3">
              <div className="border-line font-target min-h-[3rem] rounded border bg-bench p-3 text-[15px]" lang="de">
                {built.length === 0 ? (
                  <span className="text-ink-faint">Klicke die Wörter in Reihenfolge…</span>
                ) : (
                  built.map((t, i) => (
                    <button
                      key={i}
                      onClick={() => setBuilt((b) => b.filter((_, j) => j !== i))}
                      className="bg-signal-soft text-signal mr-1.5 mb-1.5 inline-block rounded px-2 py-1 text-sm"
                    >
                      {t} ✕
                    </button>
                  ))
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {remainingTokens.map((t, i) => (
                  <button
                    key={i}
                    onClick={() => setBuilt((b) => [...b, t])}
                    className="border-line font-target rounded border bg-panel px-2.5 py-1 text-sm hover:border-signal"
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <input
              ref={inputRef}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && answer.trim()) submit();
              }}
              lang="de"
              className="border-line font-target w-full rounded border bg-panel p-2.5 text-[15px] focus:border-signal"
              placeholder="Antwort…"
            />
          )
        ) : (
          <div className="space-y-2">
            <ResultChip
              state={outcome.state}
              latencyMs={outcome.latencyMs}
              targetMs={outcome.targetMs}
            />
            {!outcome.correct ? (
              <div className="font-target text-sm" lang="de">
                Richtig: <span className="text-pass">{outcome.expected}</span>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {!outcome ? (
        <button
          onClick={submit}
          disabled={submitting || currentAnswer.trim().length === 0}
          className="bg-signal rounded px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
        >
          Prüfen
        </button>
      ) : (
        <button
          onClick={next}
          autoFocus
          className="bg-ink rounded px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          {idx + 1 >= items.length ? "Fertig" : "Weiter"}
        </button>
      )}
    </div>
  );
}

function Summary({
  items,
  sessionLatencies,
}: {
  items: Item[];
  sessionLatencies: Record<string, number[]>;
}) {
  const total = Object.values(sessionLatencies).reduce(
    (n, a) => n + a.length,
    0
  );
  return (
    <div className="border-line rounded border bg-panel p-6 text-center">
      <div className="text-lg font-semibold">Runde abgeschlossen</div>
      <p className="mt-1 text-sm text-ink-soft">
        {total} von {items.length} schnell &amp; richtig.
      </p>
      <div className="mt-4 flex justify-center gap-2">
        <a
          href="/drills"
          className="bg-signal rounded px-4 py-2 text-sm font-medium text-white"
        >
          Neue Runde
        </a>
        <a
          href="/"
          className="border-line rounded border px-4 py-2 text-sm hover:border-signal"
        >
          Übersicht
        </a>
      </div>
    </div>
  );
}
