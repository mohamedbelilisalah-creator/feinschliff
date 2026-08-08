// Drill generation + answer checking. Drills are generated from SRS-due
// ErrorRecords; the format is chosen by error type. Generation is deterministic
// (no model dependency) so a drill run always works and stays fast — latency is
// the headline metric and the run must fit in dead time (<5 min).

import {
  formatForErrorType,
  TARGET_LATENCY_MS,
  type DrillFormat,
  type ErrorType,
} from "./taxonomy";
import { normalizeSentence, tokenize } from "./normalize";

export interface DrillItem {
  errorRecordId: string;
  errorType: ErrorType;
  format: DrillFormat;
  prompt: string; // instruction / stem shown to the user
  // For REORDER_VERB_FINAL: the scrambled tokens to reassemble.
  tokens?: string[];
  expected: string; // the correct answer (sentence or word)
  targetMs: number;
  // Extra context shown under the prompt, if any.
  context?: string;
}

// The reduced→full map (kept in sync with listening.ts conceptually). Used by
// the EXPAND_REDUCED format.
const REDUCED_TO_FULL: Record<string, string> = {
  hamwa: "haben wir",
  hamma: "haben wir",
  hamse: "haben sie",
  haste: "hast du",
  kannste: "kannst du",
  machste: "machst du",
  biste: "bist du",
  willste: "willst du",
  gehnwa: "gehen wir",
  net: "nicht",
  nen: "einen",
  is: "ist",
  nix: "nichts",
  ham: "haben",
  gehn: "gehen",
  könn: "können",
  müssn: "müssen",
};

function deterministicShuffle<T>(arr: T[], seed: string): T[] {
  // Stable pseudo-shuffle so a given record always scrambles the same way
  // (no hydration mismatch, reproducible). Fisher–Yates with a seeded PRNG.
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rand = () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface DrillSourceRecord {
  id: string;
  errorType: string;
  produced: string;
  expected: string;
  context: string;
}

export function generateDrill(rec: DrillSourceRecord): DrillItem {
  const errorType = rec.errorType as ErrorType;
  const format = formatForErrorType(errorType);
  const targetMs = TARGET_LATENCY_MS[format];

  // REORDER: scramble the corrected clause. Prefer a full corrected sentence;
  // fall back to context if expected is a single token.
  if (format === "REORDER_VERB_FINAL") {
    const sentence =
      tokenize(rec.expected).length >= 3 ? rec.expected : rec.context;
    const toks = tokenize(sentence);
    if (toks.length >= 3) {
      return {
        errorRecordId: rec.id,
        errorType,
        format,
        prompt: "Bring die Wörter in die richtige Reihenfolge (Verb-Endstellung):",
        tokens: deterministicShuffle(toks, rec.id),
        expected: sentence,
        targetMs,
      };
    }
    // too short to reorder — fall through to type-correction
  }

  // EXPAND_REDUCED: show the swallowed form, type the full form.
  if (format === "EXPAND_REDUCED") {
    const key = normalizeSentence(rec.expected);
    const full = REDUCED_TO_FULL[key];
    if (full) {
      return {
        errorRecordId: rec.id,
        errorType,
        format,
        prompt: `Verschluckte Form gehört — tippe die volle Form von „${rec.expected}“:`,
        expected: full,
        targetMs,
      };
    }
    // not a known reduced form — treat as sound-recognition retype
    return {
      errorRecordId: rec.id,
      errorType,
      format: "TYPE_CORRECTION",
      prompt: `Tippe das Wort, das du im Klangbild verpasst hast:`,
      expected: rec.expected,
      targetMs: TARGET_LATENCY_MS.TYPE_CORRECTION,
      context: rec.context,
    };
  }

  // Everything else → TYPE_CORRECTION: the wrong span (or a gap) in context,
  // retype the correct form fast. Honest, universal, latency-scored.
  const stem =
    rec.produced && rec.produced.trim().length > 0
      ? `Korrigiere: „${rec.produced}“`
      : "Ergänze das fehlende / korrekte Wort:";
  return {
    errorRecordId: rec.id,
    errorType,
    format,
    prompt: stem,
    expected: rec.expected,
    targetMs,
    context: rec.context || undefined,
  };
}

// Check an answer. REORDER compares the token sequence; everything else uses
// normalized sentence equality (case/punct/whitespace neutral, umlauts/ß kept).
export function checkDrillAnswer(
  format: DrillFormat,
  produced: string,
  expected: string
): boolean {
  return normalizeSentence(produced) === normalizeSentence(expected);
}
