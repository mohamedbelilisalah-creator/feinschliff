// Listening Lab core: align → classify mismatches into the four buckets →
// produce a reviewable diff. The classification is the product's central
// insight (brief §5.2), so it is done carefully: word-level alignment first,
// then ONE batched LLM call per attempt (never one per word), with a
// deterministic fallback so the Lab still works with no key.

import { alignTranscription, mismatches, type Alignment, type AlignOp } from "./align";
import { structuredCall, llmConfigured } from "./llm";
import { bucketClassificationSchema } from "./schemas";
import { normalizeWord } from "./normalize";
import { BUCKET_REMEDY, type ListeningBucket } from "./taxonomy";

export interface ClassifiedMismatch {
  // index into the mismatch list
  index: number;
  kind: "SUB" | "DEL";
  ref: string; // reference word the user should have caught
  hyp: string | null; // what they wrote instead (null = missed entirely)
  bucket: ListeningBucket;
  remedy: string;
  explanation: string;
}

export interface ListeningAnalysis {
  alignment: Alignment;
  classified: ClassifiedMismatch[];
  accuracy: number;
  usedLLM: boolean;
}

// Known reduced/swallowed colloquial forms → their full form. Used both to
// seed the fallback classifier and to give the model concrete anchors. Keys
// are normalized surface forms that appear in fast speech.
const REDUCED_FORMS: Record<string, string> = {
  hamwa: "haben wir",
  hamma: "haben wir",
  hamse: "haben sie",
  haste: "hast du",
  kannste: "kannst du",
  machste: "machst du",
  biste: "bist du",
  willste: "willst du",
  gehnwa: "gehen wir",
  könnwa: "können wir",
  müssnwa: "müssen wir",
  gehn: "gehen",
  könn: "können",
  müssn: "müssen",
  ham: "haben",
  net: "nicht",
  nen: "einen",
  ne: "eine",
  is: "ist",
  nix: "nichts",
  gunn: "guten",
  tach: "tag",
  bisschn: "bisschen",
  wa: "wir",
  ma: "mal",
  se: "sie",
};

function looksReduced(ref: string): boolean {
  const n = normalizeWord(ref);
  return Object.prototype.hasOwnProperty.call(REDUCED_FORMS, n);
}

// Deterministic fallback classifier — no LLM. Conservative and explainable:
//  - DEL of a known reduced form → REDUCED_FORM
//  - SUB where produced sounds close but is a real word → NOT_RECOGNIZED_BY_SOUND
//  - DEL of an ordinary word → NOT_RECOGNIZED_BY_SOUND (heard nothing there)
//  - anything else → UNKNOWN_WORD
// SPEED_OVERRUN can't be inferred word-locally without tempo signal, so the
// fallback never assigns it (the LLM path does, using the clip's speedTag).
function fallbackBucket(op: AlignOp): ListeningBucket {
  const ref = op.ref ?? "";
  if (looksReduced(ref)) return "REDUCED_FORM";
  if (op.kind === "SUB") return "NOT_RECOGNIZED_BY_SOUND";
  // DEL
  return "NOT_RECOGNIZED_BY_SOUND";
}

function fallbackExplanation(bucket: ListeningBucket, ref: string): string {
  const n = normalizeWord(ref);
  switch (bucket) {
    case "REDUCED_FORM":
      return `„${ref}“ ist eine verschluckte Form von „${REDUCED_FORMS[n] ?? ref}“ — im schnellen Sprechen kaum hörbar.`;
    case "NOT_RECOGNIZED_BY_SOUND":
      return `Du kennst „${ref}“ vermutlich schriftlich, hast es aber im Klangbild nicht erkannt.`;
    case "SPEED_OVERRUN":
      return `„${ref}“ ging im Tempo unter.`;
    case "UNKNOWN_WORD":
      return `„${ref}“ war vermutlich neu.`;
  }
}

export async function analyzeTranscription(opts: {
  reference: string;
  hypothesis: string;
  speedTag?: string;
  otherLanguages?: string[];
}): Promise<ListeningAnalysis> {
  const alignment = alignTranscription(opts.reference, opts.hypothesis);
  const miss = mismatches(alignment);

  if (miss.length === 0) {
    return { alignment, classified: [], accuracy: alignment.accuracy, usedLLM: false };
  }

  // Try the LLM (one batched call). If unavailable or it fails, fall back.
  let assignments: { index: number; bucket: ListeningBucket; explanation: string }[] | null =
    null;

  if (llmConfigured()) {
    assignments = await classifyWithLLM({
      reference: opts.reference,
      hypothesis: opts.hypothesis,
      speedTag: opts.speedTag ?? "NATURAL",
      otherLanguages: opts.otherLanguages ?? [],
      miss,
    });
  }

  const classified: ClassifiedMismatch[] = miss.map((op, i) => {
    const fromLLM = assignments?.find((a) => a.index === i);
    const bucket = fromLLM?.bucket ?? fallbackBucket(op);
    const explanation =
      fromLLM?.explanation && fromLLM.explanation.trim().length > 0
        ? fromLLM.explanation
        : fallbackExplanation(bucket, op.ref ?? "");
    return {
      index: i,
      kind: op.kind as "SUB" | "DEL",
      ref: op.ref ?? "",
      hyp: op.hyp,
      bucket,
      remedy: BUCKET_REMEDY[bucket],
      explanation,
    };
  });

  return {
    alignment,
    classified,
    accuracy: alignment.accuracy,
    usedLLM: Boolean(assignments),
  };
}

async function classifyWithLLM(opts: {
  reference: string;
  hypothesis: string;
  speedTag: string;
  otherLanguages: string[];
  miss: AlignOp[];
}): Promise<
  { index: number; bucket: ListeningBucket; explanation: string }[] | null
> {
  const items = opts.miss.map((op, i) => ({
    index: i,
    kind: op.kind,
    reference_word: op.ref,
    user_wrote: op.hyp,
  }));

  const langLine =
    opts.otherLanguages.length > 0
      ? `The learner also speaks: ${opts.otherLanguages.join(", ")}. Where useful, anchor an explanation in a cognate from one of those languages.`
      : "";

  const system = `You classify German listening-comprehension errors for an adult B1 learner who already reads German well. For each mismatch between the reference transcript and what the learner typed, assign exactly ONE bucket:

- UNKNOWN_WORD: the learner has never seen this word (route: vocabulary).
- NOT_RECOGNIZED_BY_SOUND: the learner knows the word in writing but did not catch it in speech. THIS IS THE MOST COMMON CASE for this learner — prefer it whenever the word is ordinary B1 vocabulary.
- REDUCED_FORM: missed because German swallowed it in fast/colloquial speech (e.g. "haben wir" -> "hamwa", "einen" -> "'nen", "ist" -> "is", "nicht" -> "net").
- SPEED_OVERRUN: a word the learner would know in isolation but lost only because of conversational tempo. Only use this when the clip speed is FAST and the miss is not better explained by a reduced form.

The clip speed is: ${opts.speedTag}.
${langLine}

Return ONLY JSON of the form:
{"assignments":[{"index":<int>,"bucket":"<BUCKET>","explanation":"<one short German sentence>"}]}
Use only the four bucket values above. Every index in the input must appear exactly once.`;

  const user = `Reference transcript:
${opts.reference}

Learner typed:
${opts.hypothesis}

Mismatches to classify:
${JSON.stringify(items, null, 2)}`;

  const result = await structuredCall({
    system,
    user,
    schema: bucketClassificationSchema,
    maxTokens: 1500,
  });
  if (!result.ok || !result.data) return null;
  return (result.data.assignments ?? []).map((a) => ({
    index: a.index,
    bucket: a.bucket,
    explanation: a.explanation ?? "",
  }));
}
