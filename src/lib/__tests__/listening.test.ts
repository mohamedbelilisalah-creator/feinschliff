import { describe, it, expect, beforeEach } from "vitest";
import { analyzeTranscription } from "../listening";

// With no LLM key configured, analyzeTranscription must fall back to the
// deterministic classifier and still produce buckets — the Lab works offline.
beforeEach(() => {
  delete process.env.LLM_API_KEY;
  delete process.env.LLM_BASE_URL;
});

describe("analyzeTranscription (deterministic fallback)", () => {
  it("returns no classified items on a perfect transcription", async () => {
    const a = await analyzeTranscription({
      reference: "Haben wir morgen einen Termin?",
      hypothesis: "Haben wir morgen einen Termin",
    });
    expect(a.classified).toHaveLength(0);
    expect(a.usedLLM).toBe(false);
    expect(a.accuracy).toBe(1);
  });

  it("routes a swallowed form to REDUCED_FORM", async () => {
    // reference has "hamwa" (haben wir); user missed it
    const a = await analyzeTranscription({
      reference: "hamwa noch Zeit",
      hypothesis: "noch Zeit",
      speedTag: "FAST",
    });
    const reduced = a.classified.find((c) => c.ref === "hamwa");
    expect(reduced?.bucket).toBe("REDUCED_FORM");
  });

  it("routes an ordinary misheard word to NOT_RECOGNIZED_BY_SOUND", async () => {
    const a = await analyzeTranscription({
      reference: "Ich brauche eine Überweisung",
      hypothesis: "Ich brauche eine Anweisung",
    });
    const sub = a.classified.find((c) => c.ref === "Überweisung");
    expect(sub?.bucket).toBe("NOT_RECOGNIZED_BY_SOUND");
  });

  it("every classified item carries a remedy and a German explanation", async () => {
    const a = await analyzeTranscription({
      reference: "Können Sie mir bitte helfen",
      hypothesis: "Sie mir helfen",
    });
    expect(a.classified.length).toBeGreaterThan(0);
    for (const c of a.classified) {
      expect(c.remedy.length).toBeGreaterThan(0);
      expect(c.explanation.length).toBeGreaterThan(0);
    }
  });
});
