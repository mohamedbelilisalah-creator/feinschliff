import { describe, it, expect } from "vitest";
import { generateDrill, checkDrillAnswer } from "../drills";

describe("generateDrill", () => {
  it("reorders a verb-final clause into scrambled tokens with the same multiset", () => {
    const d = generateDrill({
      id: "r1",
      errorType: "VERB_POSITION_FINAL",
      produced: "weil ich bin krank",
      expected: "weil ich krank bin",
      context: "Ich bleibe zu Hause, weil ich krank bin.",
    });
    expect(d.format).toBe("REORDER_VERB_FINAL");
    expect(d.tokens).toBeDefined();
    expect([...d.tokens!].sort()).toEqual(["bin", "ich", "krank", "weil"].sort());
    expect(d.expected).toBe("weil ich krank bin");
  });

  it("expands a known reduced form to its full form", () => {
    const d = generateDrill({
      id: "r2",
      errorType: "REDUCED_FORM",
      produced: "",
      expected: "hamwa",
      context: "hamwa noch Zeit",
    });
    expect(d.format).toBe("EXPAND_REDUCED");
    expect(d.expected).toBe("haben wir");
  });

  it("falls back to type-correction for an unknown reduced form", () => {
    const d = generateDrill({
      id: "r3",
      errorType: "REDUCED_FORM",
      produced: "",
      expected: "Überweisung",
      context: "Ich brauche eine Überweisung",
    });
    expect(d.format).toBe("TYPE_CORRECTION");
    expect(d.expected).toBe("Überweisung");
  });

  it("uses type-correction with the wrong span for grammar errors", () => {
    const d = generateDrill({
      id: "r4",
      errorType: "ADJECTIVE_ENDING",
      produced: "einen klein Hund",
      expected: "einen kleinen Hund",
      context: "Ich habe einen kleinen Hund.",
    });
    expect(d.format).toBe("FILL_ENDING");
    expect(d.prompt).toContain("klein");
    expect(d.expected).toBe("einen kleinen Hund");
    expect(d.targetMs).toBeGreaterThan(0);
  });
});

describe("checkDrillAnswer", () => {
  it("accepts normalized-equal answers (case/punct/whitespace)", () => {
    expect(
      checkDrillAnswer("TYPE_CORRECTION", "einen Kleinen Hund.", "einen kleinen Hund")
    ).toBe(true);
  });
  it("is order-sensitive for reorder", () => {
    expect(
      checkDrillAnswer("REORDER_VERB_FINAL", "weil ich krank bin", "weil ich krank bin")
    ).toBe(true);
    expect(
      checkDrillAnswer("REORDER_VERB_FINAL", "weil ich bin krank", "weil ich krank bin")
    ).toBe(false);
  });
  it("keeps umlauts/ß significant", () => {
    expect(checkDrillAnswer("TYPE_CORRECTION", "schon", "schön")).toBe(false);
  });
});
