import { describe, it, expect } from "vitest";
import {
  computeProfile,
  writtenSpokenSplits,
  computeDelta,
  type DiagResult,
} from "../profile";
import { phaseForDay, planForDay, fullPlan, rebalanceMessage } from "../path";

function r(
  channel: DiagResult["channel"],
  errorType: string,
  correct: boolean,
  latencyMs: number | null = null
): DiagResult {
  return { section: channel, channel, errorType, itemId: `${channel}-${errorType}-${Math.random()}`, correct, latencyMs };
}

describe("computeProfile — written vs spoken split", () => {
  it("surfaces the split only where both channels have data", () => {
    const results: DiagResult[] = [
      // verb-final: strong in writing, weak in speaking (the classic gap)
      r("WRITING", "VERB_POSITION_FINAL", true, 4000),
      r("WRITING", "VERB_POSITION_FINAL", true, 5000),
      r("SPEAKING", "VERB_POSITION_FINAL", false, 4100),
      r("SPEAKING", "VERB_POSITION_FINAL", true, 6000),
      // adjective ending: only writing → no split
      r("WRITING", "ADJECTIVE_ENDING", false, 3000),
    ];
    const profiles = computeProfile(results);
    const vf = profiles.find((p) => p.errorType === "VERB_POSITION_FINAL")!;
    expect(vf.writtenVsSpoken).toBeDefined();
    expect(vf.writtenVsSpoken!.writingAccuracy).toBe(1);
    expect(vf.writtenVsSpoken!.speakingAccuracy).toBe(0.5);
    expect(vf.writtenVsSpoken!.gap).toBeCloseTo(0.5, 5);

    const adj = profiles.find((p) => p.errorType === "ADJECTIVE_ENDING")!;
    expect(adj.writtenVsSpoken).toBeUndefined();

    const splits = writtenSpokenSplits(profiles);
    expect(splits[0].errorType).toBe("VERB_POSITION_FINAL");
  });

  it("orders profiles weakest-first", () => {
    const results = [
      r("WRITING", "A", true),
      r("WRITING", "B", false),
    ];
    const profiles = computeProfile(results);
    expect(profiles[0].errorType).toBe("B"); // 0% accuracy first
  });
});

describe("computeDelta — Day 1 vs Day 14", () => {
  it("reports accuracy and latency improvement per error type", () => {
    const day1 = [
      r("SPEAKING", "FIXED_VERB_PREPOSITION", false, 5000),
      r("SPEAKING", "FIXED_VERB_PREPOSITION", false, 5200),
    ];
    const day14 = [
      r("SPEAKING", "FIXED_VERB_PREPOSITION", true, 2500),
      r("SPEAKING", "FIXED_VERB_PREPOSITION", true, 2700),
    ];
    const deltas = computeDelta(day1, day14);
    const d = deltas.find((x) => x.errorType === "FIXED_VERB_PREPOSITION")!;
    expect(d.day1Accuracy).toBe(0);
    expect(d.day14Accuracy).toBe(1);
    expect(d.accuracyDelta).toBe(1);
    expect(d.latencyDeltaMs).toBeLessThan(0); // faster on day 14
  });
});

describe("14-day path structure", () => {
  it("assigns the right phase per day", () => {
    expect(phaseForDay(1)).toBe("DIAGNOSTIC");
    expect(phaseForDay(2)).toBe("REPAIR_INPUT");
    expect(phaseForDay(7)).toBe("REPAIR_INPUT");
    expect(phaseForDay(8)).toBe("PRODUCTION_PRESSURE");
    expect(phaseForDay(13)).toBe("PRODUCTION_PRESSURE");
    expect(phaseForDay(14)).toBe("REDIAGNOSTIC");
  });

  it("day 1 and day 14 are diagnostic-only", () => {
    expect(planForDay(1).planned).toHaveLength(1);
    expect(planForDay(1).planned[0].module).toBe("diagnostic");
    expect(planForDay(14).planned[0].module).toBe("diagnostic");
  });

  it("repair/input days follow the 4-item daily shape", () => {
    const p = planForDay(3).planned;
    expect(p.map((x) => x.module)).toEqual([
      "recall",
      "listening",
      "writing",
      "review",
    ]);
  });

  it("full plan has 14 days", () => {
    expect(fullPlan()).toHaveLength(14);
  });
});

describe("graceful rebalancing", () => {
  it("never guilt-trips; surfaces days left + priorities", () => {
    const s = rebalanceMessage({
      totalDays: 14,
      completedDays: 8,
      priorityErrorTypes: ["ADJECTIVE_ENDING", "CASE_SELECTION", "NEGATION", "PLURAL_FORM"],
    });
    expect(s.daysLeft).toBe(6);
    expect(s.message).toContain("6");
    expect(s.priorityErrorTypes).toHaveLength(3); // top 3 only
    expect(s.message).not.toMatch(/streak|verpasst|missed/i);
  });
});
