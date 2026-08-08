"use client";

import { useState } from "react";
import { Countdown } from "@/components/Countdown";
import { WritingFeedback } from "@/components/WritingFeedback";
import type { WritingGrade } from "@/lib/schemas";

interface TaskData {
  id: string;
  title: string;
  prompt: string;
  taskType: string;
  register: string;
  timeLimitSec: number;
  sourceText: string | null;
}

type Phase = "READY" | "WRITING" | "GRADING" | "DONE" | "FAILED";

export function Composer({ task }: { task: TaskData }) {
  const [phase, setPhase] = useState<Phase>("READY");
  const [text, setText] = useState("");
  const [locked, setLocked] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [grade, setGrade] = useState<WritingGrade | null>(null);
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function start() {
    setStartedAt(Date.now());
    setPhase("WRITING");
  }

  async function submit() {
    if (phase !== "WRITING") return;
    setLocked(true);
    setPhase("GRADING");
    setError(null);
    const durationSec = startedAt
      ? Math.round((Date.now() - startedAt) / 1000)
      : task.timeLimitSec;
    try {
      const res = await fetch("/api/writing/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: task.id, text, durationSec }),
      });
      const data = await res.json();
      setSubmissionId(data.submissionId ?? null);
      if (data.status === "GRADED" && data.grade) {
        setGrade(data.grade);
        setPhase("DONE");
      } else {
        setError(
          data.error ||
            "Bewertung fehlgeschlagen. Dein Text ist gespeichert — du kannst erneut bewerten lassen."
        );
        setPhase("FAILED");
      }
    } catch {
      setError("Netzwerkfehler. Dein Text ist gespeichert.");
      setPhase("FAILED");
    }
  }

  async function regrade() {
    if (!submissionId) return;
    setPhase("GRADING");
    setError(null);
    try {
      const res = await fetch(`/api/writing/${submissionId}/regrade`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.status === "GRADED" && data.grade) {
        setGrade(data.grade);
        setPhase("DONE");
      } else {
        setError(data.error || "Bewertung erneut fehlgeschlagen.");
        setPhase("FAILED");
      }
    } catch {
      setError("Netzwerkfehler.");
      setPhase("FAILED");
    }
  }

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-5">
      {/* Prompt */}
      <div className="border-line rounded border bg-panel p-5">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="bg-signal-soft text-signal rounded px-1.5 py-0.5">
            {task.taskType}
          </span>
          <span className="text-ink-faint">·</span>
          <span className="text-ink-faint">
            {task.register === "FORMAL" ? "formell" : "informell"}
          </span>
        </div>
        <p className="text-sm leading-6" lang="de">
          {task.prompt}
        </p>
        {task.sourceText ? (
          <div className="border-line font-target mt-3 rounded border bg-bench p-3 text-sm leading-6" lang="de">
            {task.sourceText}
          </div>
        ) : null}
      </div>

      {phase === "READY" ? (
        <div className="border-line rounded border bg-panel p-5">
          <p className="mb-3 text-sm text-ink-soft">
            Zeitlimit: {Math.round(task.timeLimitSec / 60)} Minuten. Der Timer
            läuft ab dem Start; bei Ablauf wird automatisch abgegeben.
          </p>
          <button
            onClick={start}
            className="bg-signal rounded px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Starten
          </button>
        </div>
      ) : null}

      {phase === "WRITING" ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="tabular text-xs text-ink-soft">
              {wordCount} Wörter
            </span>
            <Countdown
              seconds={task.timeLimitSec}
              running={phase === "WRITING"}
              onExpire={submit}
            />
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={locked}
            rows={12}
            lang="de"
            autoFocus
            className="border-line font-target w-full rounded border bg-panel p-3 text-[15px] leading-7 focus:border-signal disabled:opacity-60"
            placeholder="Schreib hier…"
          />
          <button
            onClick={submit}
            disabled={text.trim().length === 0}
            className="bg-signal rounded px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
          >
            Abgeben &amp; bewerten
          </button>
        </div>
      ) : null}

      {phase === "GRADING" ? (
        <div className="border-line rounded border bg-panel px-5 py-8 text-center text-sm text-ink-soft">
          Bewerte deinen Text…
        </div>
      ) : null}

      {phase === "FAILED" ? (
        <div className="space-y-3">
          <div className="border-fail rounded border bg-fail-soft px-4 py-3 text-sm text-fail">
            {error}
          </div>
          <div className="border-line rounded border bg-panel p-4">
            <div className="mb-2 text-xs uppercase tracking-wide text-ink-faint">
              Dein gespeicherter Text
            </div>
            <p className="font-target whitespace-pre-wrap text-sm leading-7" lang="de">
              {text}
            </p>
          </div>
          <button
            onClick={regrade}
            className="bg-signal rounded px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Bewertung erneut versuchen
          </button>
        </div>
      ) : null}

      {phase === "DONE" && grade ? (
        <>
          <WritingFeedback grade={grade} original={text} />
          <a
            href="/writing"
            className="border-line inline-block rounded border px-4 py-2 text-sm hover:border-signal"
          >
            Zur Aufgabenliste
          </a>
        </>
      ) : null}
    </div>
  );
}
