import { describe, it, expect } from "vitest";
import { alignTranscription, mismatches } from "../align";
import { normalizeSentence } from "../normalize";

describe("alignTranscription", () => {
  it("matches identical text ignoring case and punctuation", () => {
    const a = alignTranscription(
      "Haben wir morgen einen Termin?",
      "haben wir morgen einen termin"
    );
    expect(a.ops.every((o) => o.kind === "MATCH")).toBe(true);
    expect(a.accuracy).toBe(1);
  });

  it("preserves umlauts as significant", () => {
    const a = alignTranscription("schön", "schon");
    // schon/schön are similar → SUB, not two indels
    expect(a.ops).toHaveLength(1);
    expect(a.ops[0].kind).toBe("SUB");
  });

  it("detects a deletion (missed word)", () => {
    const a = alignTranscription("Ich habe einen Hund", "Ich habe Hund");
    const dels = a.ops.filter((o) => o.kind === "DEL");
    expect(dels).toHaveLength(1);
    expect(dels[0].ref).toBe("einen");
  });

  it("detects an insertion (extra word)", () => {
    const a = alignTranscription("Ich gehe nach Hause", "Ich gehe jetzt nach Hause");
    const ins = a.ops.filter((o) => o.kind === "INS");
    expect(ins).toHaveLength(1);
    expect(ins[0].hyp).toBe("jetzt");
  });

  it("detects a substitution for a misheard word", () => {
    const a = alignTranscription(
      "Er wartet auf den Bus",
      "Er wartet auf dem Bus"
    );
    const subs = a.ops.filter((o) => o.kind === "SUB");
    expect(subs).toHaveLength(1);
    expect(subs[0].ref).toBe("den");
    expect(subs[0].hyp).toBe("dem");
  });

  it("detects adjacent transpositions as SWAP, not two errors", () => {
    const a = alignTranscription("morgen früh", "früh morgen");
    expect(a.ops).toHaveLength(1);
    expect(a.ops[0].kind).toBe("SWAP");
  });

  it("does not fall apart on long mixed input", () => {
    const ref =
      "Guten Tag, ich hätte gern einen Termin bei Frau Doktor Müller, am besten noch diese Woche.";
    const hyp = "Guten Tag ich hätte gern Termin bei Frau Doktor Miller am besten diese Woche";
    const a = alignTranscription(ref, hyp);
    // "einen" and "noch" missed, "Müller" misheard as "Miller"
    const dels = a.ops.filter((o) => o.kind === "DEL").map((o) => o.ref);
    expect(dels).toContain("einen");
    expect(dels).toContain("noch");
    const subs = a.ops.filter((o) => o.kind === "SUB");
    expect(subs.some((s) => s.ref?.includes("Müller"))).toBe(true);
    expect(a.accuracy).toBeGreaterThan(0.7);
  });

  it("mismatches() returns only SUB and DEL for classification", () => {
    const a = alignTranscription(
      "Ich habe einen Hund und eine Katze",
      "Ich habe Hund und extra eine Maus"
    );
    for (const m of mismatches(a)) {
      expect(["SUB", "DEL"]).toContain(m.kind);
    }
  });

  it("handles empty hypothesis (user typed nothing)", () => {
    const a = alignTranscription("Das ist ein Test", "");
    expect(a.ops.every((o) => o.kind === "DEL")).toBe(true);
    expect(a.accuracy).toBe(0);
  });
});

describe("normalizeSentence (closed speaking drills)", () => {
  it("neutralizes case, punctuation and whitespace only", () => {
    expect(normalizeSentence("Ich warte auf den Bus.")).toBe(
      normalizeSentence("  ich warte   auf den Bus ")
    );
    // ß and umlauts survive
    expect(normalizeSentence("Ich heiße Jörg")).toBe("ich heiße jörg");
    expect(normalizeSentence("Ich heisse Jorg")).not.toBe(
      normalizeSentence("Ich heiße Jörg")
    );
  });
});
