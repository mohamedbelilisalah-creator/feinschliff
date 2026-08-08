import { describe, it, expect } from "vitest";
import {
  computeFreeMetrics,
  checkClosed,
  grammarFilingAllowed,
  assertGrammarFilingAllowed,
} from "../speaking";

describe("grammar-scoring prohibition (enforced in code)", () => {
  it("forbids grammar/lexis/listening errors from FREE attempts", () => {
    expect(grammarFilingAllowed("FREE", "ADJECTIVE_ENDING")).toBe(false);
    expect(grammarFilingAllowed("FREE", "CASE_SELECTION")).toBe(false);
    expect(grammarFilingAllowed("FREE", "FALSE_FRIEND")).toBe(false);
    expect(grammarFilingAllowed("FREE", "REDUCED_FORM")).toBe(false);
  });

  it("allows grammar errors from CLOSED drills", () => {
    expect(grammarFilingAllowed("CLOSED", "ADJECTIVE_ENDING")).toBe(true);
    expect(grammarFilingAllowed("CLOSED", "FIXED_VERB_PREPOSITION")).toBe(true);
  });

  it("allows LATENCY (production timing) from either kind", () => {
    expect(grammarFilingAllowed("FREE", "LATENCY")).toBe(true);
    expect(grammarFilingAllowed("CLOSED", "LATENCY")).toBe(true);
  });

  it("assert throws for a grammar error from FREE speech", () => {
    expect(() => assertGrammarFilingAllowed("FREE", "VERB_POSITION_V2")).toThrow(
      /auto-corrects grammar/
    );
  });

  it("assert passes for CLOSED grammar and FREE latency", () => {
    expect(() =>
      assertGrammarFilingAllowed("CLOSED", "VERB_POSITION_V2")
    ).not.toThrow();
    expect(() => assertGrammarFilingAllowed("FREE", "LATENCY")).not.toThrow();
  });
});

describe("computeFreeMetrics", () => {
  it("computes wpm, TTR, hesitations and task completion", () => {
    const m = computeFreeMetrics({
      transcript:
        "Also ich wohne seit drei Jahren hier und ich arbeite äh in einem Büro",
      durationMs: 30_000,
      requiredPoints: ["wohne", "arbeite", "Hobby"],
    });
    expect(m.wordCount).toBe(14);
    expect(m.wpm).toBeGreaterThan(0);
    expect(m.hesitationCount).toBeGreaterThanOrEqual(1); // "äh"
    expect(m.typeTokenRatio).toBeGreaterThan(0);
    expect(m.typeTokenRatio).toBeLessThanOrEqual(1);
    expect(m.coveredPoints).toContain("wohne");
    expect(m.coveredPoints).toContain("arbeite");
    expect(m.coveredPoints).not.toContain("Hobby");
    expect(m.taskCompletionRatio).toBeCloseTo(2 / 3, 2);
  });

  it("counts silent-pause gaps from interim timing", () => {
    const m = computeFreeMetrics({
      transcript: "eins zwei drei",
      durationMs: 5000,
      interimTimestamps: [0, 200, 1500, 1700], // one gap > 700ms
    });
    expect(m.pauseMsTotal).toBeGreaterThan(0);
    expect(m.hesitationCount).toBeGreaterThanOrEqual(1);
  });
});

describe("checkClosed", () => {
  it("matches target and accepted variants, normalized", () => {
    expect(checkClosed("Ich warte auf den Bus.", "Ich warte auf den Bus")).toBe(
      true
    );
    expect(
      checkClosed("ich freue mich aufs wochenende", "Ich freue mich auf das Wochenende", [
        "Ich freue mich aufs Wochenende",
      ])
    ).toBe(true);
    expect(checkClosed("Ich warte auf dem Bus", "Ich warte auf den Bus")).toBe(
      false
    );
  });
});
