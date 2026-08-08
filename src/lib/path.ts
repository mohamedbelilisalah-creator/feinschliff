// The 14-day path: the scheduling layer. Budget 60–90 min/day, weekday-
// realistic. Reads the error log to weight sessions and degrades gracefully
// when days are missed (no broken streaks, no guilt — silently rebalance).

export type Phase =
  | "DIAGNOSTIC"
  | "REPAIR_INPUT"
  | "PRODUCTION_PRESSURE"
  | "REDIAGNOSTIC";

export interface PlannedItem {
  slot: number;
  module: string; // recall | listening | writing | speaking | drills | diagnostic | review
  minutes: number;
  label: string;
}

export interface DayPlan {
  dayNumber: number;
  phase: Phase;
  planned: PlannedItem[];
}

export function phaseForDay(day: number): Phase {
  if (day === 1) return "DIAGNOSTIC";
  if (day >= 2 && day <= 7) return "REPAIR_INPUT";
  if (day >= 8 && day <= 13) return "PRODUCTION_PRESSURE";
  return "REDIAGNOSTIC";
}

// Default allocation (brief §5.6), auto-adjusted by profile weighting later.
// Days 2–7 lean input; 8–13 shift toward output with tighter timers.
function repairInputDay(weekend: boolean): PlannedItem[] {
  const scale = weekend ? 1.4 : 1;
  return [
    { slot: 1, module: "recall", minutes: 10, label: "Fehler-Recall: fällige Items von gestern" },
    { slot: 2, module: "listening", minutes: Math.round(25 * scale), label: "Hörlabor" },
    { slot: 3, module: "writing", minutes: Math.round(25 * scale), label: "Produktion: Schreiben" },
    { slot: 4, module: "review", minutes: 10, label: "Korrektur-Review: heutige neue Fehler" },
  ];
}

function productionPressureDay(weekend: boolean, alt: "writing" | "speaking"): PlannedItem[] {
  const scale = weekend ? 1.4 : 1;
  return [
    { slot: 1, module: "recall", minutes: 10, label: "Fehler-Recall: fällige Items" },
    { slot: 2, module: "listening", minutes: Math.round(20 * scale), label: "Hörlabor: längere Clips, höheres Tempo" },
    { slot: 3, module: alt, minutes: Math.round(30 * scale), label: alt === "writing" ? "Produktion: Schreiben (enger Timer)" : "Produktion: Sprechen (Drills)" },
    { slot: 4, module: "drills", minutes: 10, label: "Drills: Automatisierung" },
  ];
}

// A calendar day-of-week check would need real dates; the path is relative, so
// we treat every 6th and 7th day of the plan as "weekend" (longer) — a simple,
// deterministic proxy that keeps weekday sessions realistic.
function isWeekendSlot(day: number): boolean {
  return day % 7 === 0 || day % 7 === 6;
}

export function planForDay(day: number): DayPlan {
  const phase = phaseForDay(day);
  const weekend = isWeekendSlot(day);
  if (phase === "DIAGNOSTIC") {
    return {
      dayNumber: day,
      phase,
      planned: [
        { slot: 1, module: "diagnostic", minutes: 90, label: "Vollständige Diagnose (Tag 1)" },
      ],
    };
  }
  if (phase === "REDIAGNOSTIC") {
    return {
      dayNumber: day,
      phase,
      planned: [
        { slot: 1, module: "diagnostic", minutes: 90, label: "Re-Diagnose (Tag 14) + Vergleich" },
      ],
    };
  }
  if (phase === "REPAIR_INPUT") {
    return { dayNumber: day, phase, planned: repairInputDay(weekend) };
  }
  // PRODUCTION_PRESSURE — alternate writing/speaking by day parity
  const alt = day % 2 === 0 ? "writing" : "speaking";
  return { dayNumber: day, phase, planned: productionPressureDay(weekend, alt) };
}

export function fullPlan(): DayPlan[] {
  return Array.from({ length: 14 }, (_, i) => planForDay(i + 1));
}

// ─── Graceful rebalancing ────────────────────────────────────────────────────
// On return after missed days, don't show a broken streak. Compute how many
// active days remain and fold skipped work into future sessions by priority:
// highest-frequency unretired error types first.

export interface RebalanceSummary {
  daysLeft: number;
  message: string;
  priorityErrorTypes: string[];
}

export function rebalanceMessage(opts: {
  totalDays: number;
  completedDays: number;
  priorityErrorTypes: string[];
}): RebalanceSummary {
  const daysLeft = Math.max(0, opts.totalDays - opts.completedDays);
  const top = opts.priorityErrorTypes.slice(0, 3);
  const message =
    daysLeft <= 0
      ? "Der Pfad ist durch. Zeit für die Re-Diagnose."
      : `Du hast noch ${daysLeft} ${daysLeft === 1 ? "Tag" : "Tage"}. Das Wichtigste zuerst.`;
  return { daysLeft, message, priorityErrorTypes: top };
}
