import { describe, it, expect } from "vitest";
import {
  applyReview,
  classifyOutcome,
  initialSrsState,
  isDue,
  RETIRE_STREAK,
  MIN_EASE,
} from "../srs";

const NOW = new Date("2026-08-08T08:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

describe("classifyOutcome", () => {
  it("classifies correct within target as CORRECT_FAST", () => {
    expect(classifyOutcome(true, 2000, 3000)).toBe("CORRECT_FAST");
    expect(classifyOutcome(true, 3000, 3000)).toBe("CORRECT_FAST"); // at target counts
  });
  it("classifies correct over target as CORRECT_SLOW", () => {
    expect(classifyOutcome(true, 3001, 3000)).toBe("CORRECT_SLOW");
  });
  it("classifies wrong regardless of latency", () => {
    expect(classifyOutcome(false, 100, 3000)).toBe("WRONG");
  });
});

describe("retirement rule", () => {
  it("retires after exactly 3 consecutive fast-correct reviews", () => {
    let s = initialSrsState(NOW);
    for (let k = 0; k < RETIRE_STREAK - 1; k++) {
      s = applyReview(s, "CORRECT_FAST", NOW);
      expect(s.status).toBe("ACTIVE");
    }
    s = applyReview(s, "CORRECT_FAST", NOW);
    expect(s.status).toBe("RETIRED");
    expect(s.timesCorrectSince).toBe(RETIRE_STREAK);
  });

  it("correct-but-slow resets the streak but keeps the interval", () => {
    let s = initialSrsState(NOW);
    s = applyReview(s, "CORRECT_FAST", NOW); // interval 0 -> 1
    s = applyReview(s, "CORRECT_FAST", NOW); // interval 1 -> 3
    expect(s.timesCorrectSince).toBe(2);
    const intervalBefore = s.srsInterval;

    s = applyReview(s, "CORRECT_SLOW", NOW);
    expect(s.timesCorrectSince).toBe(0); // streak reset
    expect(s.srsInterval).toBe(intervalBefore); // interval NOT increased
    expect(s.status).toBe("ACTIVE");

    // Two more fast answers are not enough to retire after a slow reset...
    s = applyReview(s, "CORRECT_FAST", NOW);
    s = applyReview(s, "CORRECT_FAST", NOW);
    expect(s.status).toBe("ACTIVE");
    // ...the third is.
    s = applyReview(s, "CORRECT_FAST", NOW);
    expect(s.status).toBe("RETIRED");
  });

  it("wrong resets streak, shrinks interval and ease, re-serves immediately", () => {
    let s = initialSrsState(NOW);
    s = applyReview(s, "CORRECT_FAST", NOW);
    s = applyReview(s, "CORRECT_FAST", NOW);
    const easeBefore = s.srsEaseFactor;

    s = applyReview(s, "WRONG", NOW);
    expect(s.timesCorrectSince).toBe(0);
    expect(s.srsInterval).toBe(0);
    expect(s.srsEaseFactor).toBeLessThan(easeBefore);
    expect(s.srsDueAt.getTime()).toBe(NOW.getTime()); // due right now
    expect(isDue(s, NOW)).toBe(true);
  });

  it("ease never drops below the floor", () => {
    let s = initialSrsState(NOW);
    for (let k = 0; k < 20; k++) s = applyReview(s, "WRONG", NOW);
    expect(s.srsEaseFactor).toBeGreaterThanOrEqual(MIN_EASE);
  });
});

describe("interval growth", () => {
  it("grows 0 -> 1 -> 3 -> ~ease-multiplied", () => {
    let s = initialSrsState(NOW);
    s = applyReview(s, "CORRECT_FAST", NOW);
    expect(s.srsInterval).toBe(1);
    expect(s.srsDueAt.getTime()).toBe(NOW.getTime() + 1 * DAY);

    s = applyReview(s, "CORRECT_FAST", NOW);
    expect(s.srsInterval).toBe(3);
    expect(s.srsDueAt.getTime()).toBe(NOW.getTime() + 3 * DAY);
  });
});

describe("terminal states", () => {
  it("dismissed records never change and never re-serve", () => {
    const dismissed = { ...initialSrsState(NOW), status: "DISMISSED" };
    const after = applyReview(dismissed, "CORRECT_FAST", NOW);
    expect(after).toEqual(dismissed);
    expect(isDue(dismissed, new Date(NOW.getTime() + 100 * DAY))).toBe(false);
  });

  it("retired records stay retired and are not due", () => {
    const retired = { ...initialSrsState(NOW), status: "RETIRED" };
    const after = applyReview(retired, "WRONG", NOW);
    expect(after.status).toBe("RETIRED");
    expect(isDue(retired, new Date(NOW.getTime() + 100 * DAY))).toBe(false);
  });

  it("new errors are due immediately", () => {
    expect(isDue(initialSrsState(NOW), NOW)).toBe(true);
  });
});
