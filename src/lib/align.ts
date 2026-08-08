// Word-level alignment between a reference transcript and the user's
// transcription. Proper dynamic-programming alignment (Damerau–Levenshtein
// over word tokens): handles substitutions, insertions, deletions and
// adjacent transpositions — not a naive string compare.

import { comparisonTokens } from "./normalize";

export type AlignOpKind =
  | "MATCH" // words agree (normalized)
  | "SUB" // user wrote a different word
  | "DEL" // reference word the user missed entirely
  | "INS" // extra word the user typed
  | "SWAP"; // two adjacent words in the wrong order

export interface AlignOp {
  kind: AlignOpKind;
  // Raw reference word(s); null for INS
  ref: string | null;
  // Raw hypothesis word(s); null for DEL
  hyp: string | null;
  // Index into the reference token list (start of op), -1 for INS
  refIndex: number;
}

export interface Alignment {
  ops: AlignOp[];
  matches: number;
  refLength: number;
  accuracy: number; // matches / refLength (0 when reference is empty)
}

// Similarity between two normalized words, used to prefer SUB over DEL+INS for
// near-misses (e.g. "gehe"/"geht").
function similar(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 3) return false;
  // cheap char-level Levenshtein with early exit
  const m = a.length;
  const n = b.length;
  const d: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = d[j];
      d[j] = Math.min(
        d[j] + 1,
        d[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      prev = tmp;
    }
  }
  const dist = d[n];
  return dist <= Math.max(1, Math.floor(Math.max(m, n) / 3));
}

export function alignTranscription(reference: string, hypothesis: string): Alignment {
  const ref = comparisonTokens(reference);
  const hyp = comparisonTokens(hypothesis);
  const m = ref.length;
  const n = hyp.length;

  const COST_MATCH = 0;
  const COST_SUB_NEAR = 1; // similar words — likely same word misheard/misspelled
  const COST_SUB_FAR = 1.6; // dissimilar — prefer DEL+INS unless it aligns better
  const COST_INDEL = 1;
  const COST_SWAP = 1;

  // dp[i][j] = min cost aligning ref[0..i) with hyp[0..j)
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );
  // back[i][j]: which op produced dp[i][j]
  const back: ("M" | "S" | "D" | "I" | "T" | null)[][] = Array.from(
    { length: m + 1 },
    () => new Array(n + 1).fill(null)
  );

  for (let i = 1; i <= m; i++) {
    dp[i][0] = i * COST_INDEL;
    back[i][0] = "D";
  }
  for (let j = 1; j <= n; j++) {
    dp[0][j] = j * COST_INDEL;
    back[0][j] = "I";
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const a = ref[i - 1].norm;
      const b = hyp[j - 1].norm;
      let best: number;
      let op: "M" | "S" | "D" | "I" | "T";
      if (a === b) {
        best = dp[i - 1][j - 1] + COST_MATCH;
        op = "M";
      } else {
        best = dp[i - 1][j - 1] + (similar(a, b) ? COST_SUB_NEAR : COST_SUB_FAR);
        op = "S";
      }
      const del = dp[i - 1][j] + COST_INDEL;
      if (del < best) {
        best = del;
        op = "D";
      }
      const ins = dp[i][j - 1] + COST_INDEL;
      if (ins < best) {
        best = ins;
        op = "I";
      }
      // adjacent transposition
      if (
        i > 1 &&
        j > 1 &&
        ref[i - 1].norm === hyp[j - 2].norm &&
        ref[i - 2].norm === hyp[j - 1].norm &&
        ref[i - 1].norm !== ref[i - 2].norm
      ) {
        const swap = dp[i - 2][j - 2] + COST_SWAP;
        if (swap < best) {
          best = swap;
          op = "T";
        }
      }
      dp[i][j] = best;
      back[i][j] = op;
    }
  }

  // Backtrace
  const ops: AlignOp[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    const op = back[i][j];
    if (op === "M" || op === "S") {
      ops.push({
        kind: op === "M" ? "MATCH" : "SUB",
        ref: ref[i - 1].raw,
        hyp: hyp[j - 1].raw,
        refIndex: i - 1,
      });
      i--;
      j--;
    } else if (op === "D") {
      ops.push({ kind: "DEL", ref: ref[i - 1].raw, hyp: null, refIndex: i - 1 });
      i--;
    } else if (op === "I") {
      ops.push({ kind: "INS", ref: null, hyp: hyp[j - 1].raw, refIndex: -1 });
      j--;
    } else if (op === "T") {
      ops.push({
        kind: "SWAP",
        ref: `${ref[i - 2].raw} ${ref[i - 1].raw}`,
        hyp: `${hyp[j - 2].raw} ${hyp[j - 1].raw}`,
        refIndex: i - 2,
      });
      i -= 2;
      j -= 2;
    } else {
      break; // origin
    }
  }
  ops.reverse();

  const matches = ops.filter((o) => o.kind === "MATCH").length;
  return {
    ops,
    matches,
    refLength: m,
    accuracy: m === 0 ? 0 : matches / m,
  };
}

// The mismatches worth classifying (everything except MATCH; SWAP counts as a
// word-order slip and is reported but not sent for bucket classification).
export function mismatches(a: Alignment): AlignOp[] {
  return a.ops.filter((o) => o.kind === "SUB" || o.kind === "DEL");
}
