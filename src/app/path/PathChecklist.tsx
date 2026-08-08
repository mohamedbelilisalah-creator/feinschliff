"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface PlannedItem {
  slot: number;
  module: string;
  minutes: number;
  label: string;
}
interface DayRow {
  dayNumber: number;
  phase: string;
  planned: PlannedItem[];
  completed: number[];
  status: string;
}

const MODULE_HREF: Record<string, string> = {
  recall: "/drills",
  listening: "/listening",
  writing: "/writing",
  speaking: "/speaking",
  drills: "/drills",
  review: "/errors",
  diagnostic: "/diagnostic",
};

const PHASE_LABEL: Record<string, string> = {
  DIAGNOSTIC: "Diagnose",
  REPAIR_INPUT: "Reparatur + Input",
  PRODUCTION_PRESSURE: "Produktion + Druck",
  REDIAGNOSTIC: "Re-Diagnose",
};

export function PathChecklist({ days }: { days: DayRow[] }) {
  const router = useRouter();
  const firstOpen =
    days.find((d) => d.status !== "DONE" && d.status !== "SKIPPED")?.dayNumber ??
    days[0]?.dayNumber ??
    1;
  const [open, setOpen] = useState<number>(firstOpen);
  const [busy, setBusy] = useState<string | null>(null);

  async function toggleItem(dayNumber: number, slot: number) {
    const key = `${dayNumber}-${slot}`;
    setBusy(key);
    try {
      await fetch("/api/path/item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayNumber, slot }),
      });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      {days.map((d) => {
        const isOpen = open === d.dayNumber;
        const done = d.completed.length;
        const total = d.planned.length;
        return (
          <div key={d.dayNumber} className="border-line rounded border bg-panel">
            <button
              onClick={() => setOpen(isOpen ? -1 : d.dayNumber)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`tabular flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                    d.status === "DONE"
                      ? "bg-pass-soft text-pass"
                      : d.status === "IN_PROGRESS"
                        ? "bg-signal-soft text-signal"
                        : "bg-bench text-ink-soft"
                  }`}
                >
                  {d.dayNumber}
                </span>
                <div>
                  <div className="text-sm font-medium">
                    Tag {d.dayNumber}
                    <span className="ml-2 text-xs font-normal text-ink-faint">
                      {PHASE_LABEL[d.phase] ?? d.phase}
                    </span>
                  </div>
                </div>
              </div>
              <span className="tabular text-xs text-ink-soft">
                {done}/{total}
              </span>
            </button>
            {isOpen ? (
              <ul className="border-line divide-line divide-y border-t">
                {d.planned.map((p) => {
                  const isDone = d.completed.includes(p.slot);
                  const href = MODULE_HREF[p.module] ?? "/";
                  return (
                    <li
                      key={p.slot}
                      className="flex items-center gap-3 px-4 py-2.5"
                    >
                      <button
                        onClick={() => toggleItem(d.dayNumber, p.slot)}
                        disabled={busy === `${d.dayNumber}-${p.slot}`}
                        aria-label={isDone ? "erledigt" : "als erledigt markieren"}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs ${
                          isDone
                            ? "border-pass bg-pass text-white"
                            : "border-line hover:border-signal"
                        }`}
                      >
                        {isDone ? "✓" : ""}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm ${isDone ? "text-ink-faint line-through" : "text-ink"}`}
                        >
                          {p.label}
                        </div>
                      </div>
                      <span className="tabular text-xs text-ink-faint">
                        {p.minutes} Min
                      </span>
                      <Link
                        href={href}
                        className="text-signal shrink-0 text-xs hover:underline"
                      >
                        starten →
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
