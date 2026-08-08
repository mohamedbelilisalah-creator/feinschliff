// SRS scheduler for ErrorRecords.
//
// The mechanism that makes speed matter (brief §4):
//   - An error RETIRES after 3 consecutive correct reviews at or under the
//     target latency.
//   - Correct-but-slow resets the streak but does NOT increase the interval.
//   - Wrong resets the streak, shrinks the interval, and lowers ease.
//
// Pure functions over a plain state shape so the rule is unit-testable
// without a database.

export type ReviewOutcome = "CORRECT_FAST" | "CORRECT_SLOW" | "WRONG";

export interface SrsState {
  status: string; // ACTIVE | RETIRED | DISMISSED
  srsInterval: number; // days
  srsDueAt: Date;
  srsEaseFactor: number;
  timesReviewed: number;
  timesCorrectSince: number;
}

export const RETIRE_STREAK = 3;
export const MIN_EASE = 1.3;
export const MAX_EASE = 2.8;

const DAY_MS = 24 * 60 * 60 * 1000;

export function classifyOutcome(
  correct: boolean,
  latencyMs: number,
  targetMs: number
): ReviewOutcome {
  if (!correct) return "WRONG";
  return latencyMs <= targetMs ? "CORRECT_FAST" : "CORRECT_SLOW";
}

function nextInterval(current: number, ease: number): number {
  if (current <= 0) return 1;
  if (current === 1) return 3;
  return Math.round(current * ease);
}

export function applyReview(
  state: SrsState,
  outcome: ReviewOutcome,
  now: Date = new Date()
): SrsState {
  // Dismissed records never re-serve and never change (phantom-error escape
  // hatch); retired records stay retired.
  if (state.status !== "ACTIVE") return state;

  const s: SrsState = { ...state, timesReviewed: state.timesReviewed + 1 };

  switch (outcome) {
    case "WRONG": {
      s.timesCorrectSince = 0;
      s.srsInterval = 0;
      s.srsEaseFactor = Math.max(MIN_EASE, s.srsEaseFactor - 0.2);
      // Due again immediately — a miss re-enters the current session's queue.
      s.srsDueAt = now;
      return s;
    }
    case "CORRECT_SLOW": {
      // Knowledge is there, automaticity is not. Streak resets; the interval
      // is deliberately NOT increased — the item re-serves at the same
      // spacing until it is fast.
      s.timesCorrectSince = 0;
      s.srsDueAt = new Date(now.getTime() + Math.max(1, s.srsInterval) * DAY_MS);
      return s;
    }
    case "CORRECT_FAST": {
      s.timesCorrectSince = state.timesCorrectSince + 1;
      if (s.timesCorrectSince >= RETIRE_STREAK) {
        s.status = "RETIRED";
        return s;
      }
      s.srsInterval = nextInterval(state.srsInterval, state.srsEaseFactor);
      s.srsEaseFactor = Math.min(MAX_EASE, s.srsEaseFactor + 0.05);
      s.srsDueAt = new Date(now.getTime() + s.srsInterval * DAY_MS);
      return s;
    }
  }
}

export function initialSrsState(now: Date = new Date()): SrsState {
  return {
    status: "ACTIVE",
    srsInterval: 0,
    srsDueAt: now, // new errors are due immediately
    srsEaseFactor: 2.5,
    timesReviewed: 0,
    timesCorrectSince: 0,
  };
}

export function isDue(state: SrsState, now: Date = new Date()): boolean {
  return state.status === "ACTIVE" && state.srsDueAt.getTime() <= now.getTime();
}
