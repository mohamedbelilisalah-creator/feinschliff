// German text normalization for comparison. Umlauts and ß are preserved —
// they are meaningful. Only case, punctuation and whitespace are neutralized.

const PUNCT_RE = /[.,;:!?"'„“”‚‘’«»()\[\]{}\-–—…/\\]+/g;

export function normalizeWord(w: string): string {
  return w.toLocaleLowerCase("de-DE").replace(PUNCT_RE, "");
}

export function tokenize(text: string): string[] {
  return text
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0);
}

// Tokens with their normalized comparison forms; empty-after-normalization
// tokens (pure punctuation) are dropped.
export function comparisonTokens(text: string): { raw: string; norm: string }[] {
  return tokenize(text)
    .map((raw) => ({ raw, norm: normalizeWord(raw) }))
    .filter((t) => t.norm.length > 0);
}

// Sentence-level normalization for closed speaking drills: case, punctuation
// and whitespace neutralized on both sides before exact comparison.
export function normalizeSentence(s: string): string {
  return comparisonTokens(s)
    .map((t) => t.norm)
    .join(" ");
}
