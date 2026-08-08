// Speaking module core, including the load-bearing safety constraint of the
// whole product (brief §5.4):
//
//   The Web Speech API auto-corrects. It transcribes what the speaker MEANT,
//   not what they SAID. Broken grammar comes back clean. Therefore NO grammar
//   ErrorRecord may originate from an open-ended (FREE) speaking attempt.
//
// This is enforced in code below (assertGrammarFilingAllowed), not left to
// convention — a FREE attempt that tries to file a grammar/lexis/listening
// error throws.

import { ERROR_CATEGORY, type ErrorType } from "./taxonomy";
import { normalizeSentence, tokenize } from "./normalize";

export type SpeakingKind = "FREE" | "CLOSED";

// Only production-latency records (LATENCY) are content-neutral enough to come
// from anywhere. Every other category encodes a claim about *what the learner
// said*, which recognition cannot be trusted for in free speech.
export function grammarFilingAllowed(
  kind: SpeakingKind,
  errorType: ErrorType
): boolean {
  if (errorType === "LATENCY") return true; // production timing, not content
  return kind === "CLOSED";
}

export function assertGrammarFilingAllowed(
  kind: SpeakingKind,
  errorType: ErrorType
): void {
  if (!grammarFilingAllowed(kind, errorType)) {
    throw new Error(
      `Refusing to file a ${ERROR_CATEGORY[errorType]} error (${errorType}) from a ${kind} speaking attempt: ` +
        `browser speech recognition auto-corrects grammar, so this would fabricate data. ` +
        `Grammar errors may only originate from CLOSED drills with a known target.`
    );
  }
}

// ─── Free-speech metrics ─────────────────────────────────────────────────────
// Scored ONLY on what recognition is actually reliable for.

const FILLERS = new Set(["äh", "ähm", "ah", "ähem", "hm", "hmm", "öh", "em"]);
const PAUSE_THRESHOLD_MS = 700;

export interface FreeMetrics {
  wordCount: number;
  wpm: number;
  hesitationCount: number;
  pauseMsTotal: number;
  typeTokenRatio: number;
  coveredPoints: string[];
  requiredPoints: string[];
  taskCompletionRatio: number;
}

export function computeFreeMetrics(opts: {
  transcript: string;
  durationMs: number;
  // Timestamps (ms) at which interim results arrived — gaps between them
  // indicate silent pauses. Optional; when absent, pause metrics are 0.
  interimTimestamps?: number[];
  // Required content points (keywords/phrases) the task asked the speaker to
  // cover; matched case-insensitively against the transcript.
  requiredPoints?: string[];
}): FreeMetrics {
  const tokens = tokenize(opts.transcript);
  const wordCount = tokens.length;
  const minutes = Math.max(opts.durationMs / 60000, 1 / 60);
  const wpm = wordCount / minutes;

  const normTokens = tokens.map((t) => t.toLocaleLowerCase("de-DE"));
  const fillerCount = normTokens.filter((t) =>
    FILLERS.has(t.replace(/[.,!?]/g, ""))
  ).length;

  // Silent-pause gaps from interim timing.
  let pauseMsTotal = 0;
  let gapHesitations = 0;
  const ts = opts.interimTimestamps ?? [];
  for (let i = 1; i < ts.length; i++) {
    const gap = ts[i] - ts[i - 1];
    if (gap > PAUSE_THRESHOLD_MS) {
      pauseMsTotal += gap;
      gapHesitations += 1;
    }
  }

  const uniq = new Set(normTokens.map((t) => t.replace(/[.,!?;:]/g, "")));
  const typeTokenRatio = wordCount === 0 ? 0 : uniq.size / wordCount;

  const required = opts.requiredPoints ?? [];
  const hay = opts.transcript.toLocaleLowerCase("de-DE");
  const covered = required.filter((p) =>
    hay.includes(p.toLocaleLowerCase("de-DE"))
  );
  const taskCompletionRatio =
    required.length === 0 ? 1 : covered.length / required.length;

  return {
    wordCount,
    wpm: Math.round(wpm * 10) / 10,
    hesitationCount: fillerCount + gapHesitations,
    pauseMsTotal,
    typeTokenRatio: Math.round(typeTokenRatio * 100) / 100,
    coveredPoints: covered,
    requiredPoints: required,
    taskCompletionRatio: Math.round(taskCompletionRatio * 100) / 100,
  };
}

// ─── Closed-drill checking ───────────────────────────────────────────────────
// One known target answer, plus a small set of accepted variants. Both sides
// normalized (case/punct/whitespace; umlauts/ß preserved) before comparison.

export function checkClosed(
  recognized: string,
  target: string,
  variants: string[] = []
): boolean {
  const norm = normalizeSentence(recognized);
  if (norm === normalizeSentence(target)) return true;
  return variants.some((v) => normalizeSentence(v) === norm);
}
