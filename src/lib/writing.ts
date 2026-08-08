import { structuredCall } from "./llm";
import { writingGradeSchema, type WritingGrade } from "./schemas";
import { ERROR_TYPES } from "./taxonomy";

// Grade a B1 writing submission. Returns a structured grade validated against
// the schema, or ok:false so the caller can store ungraded and let the user
// retry — the submission itself is already saved before this runs.
export async function gradeWriting(opts: {
  taskPrompt: string;
  taskType: string;
  register: string;
  sourceText?: string | null;
  text: string;
  otherLanguages: string[];
}) {
  const langLine =
    opts.otherLanguages.length > 0
      ? `The learner also speaks: ${opts.otherLanguages.join(
          ", "
        )}. Where it genuinely helps, anchor an explanation in a cognate or contrast from one of those languages (e.g. a fixed preposition that differs).`
      : "";

  const registerSwitchLine =
    opts.taskType === "REGISTER_SWITCH" && opts.sourceText
      ? `This is a REGISTER-SWITCH task. The original text was:\n"""${opts.sourceText}"""\nThe learner rewrote it in the ${opts.register} register. Judge whether the register conversion (Anrede, pronouns, politeness, sign-off) is correct and consistent, in addition to grammar/lexis.`
      : "";

  const system = `You are a certified German B1 examiner (Goethe/telc/ÖSD rubric). You assess a short piece of writing from an adult learner and return a strict JSON grade.

Assign an overall band against real B1 descriptors:
- BELOW_B1, B1_LOW, B1_MID, B1_HIGH, ABOVE_B1

Give 0..5 sub-scores for: taskFulfilment, coherence, vocabulary, grammar.

Then produce a discrete list of concrete corrections. For EACH correction:
- "produced": the exact wrong span the learner wrote
- "expected": the corrected form
- "context": the surrounding clause
- "explanation": ONE or TWO short plain-language German sentences
- "errorType": EXACTLY ONE value from this closed list — never invent a label; use OTHER if nothing fits:
${ERROR_TYPES.join(", ")}

Also return "correctedText": the learner's text with all corrections applied, otherwise unchanged.

${langLine}
${registerSwitchLine}

Return ONLY JSON of this shape:
{"band":"B1_MID","bandRationale":"...","scores":{"taskFulfilment":3,"coherence":3,"vocabulary":3,"grammar":3},"correctedText":"...","corrections":[{"produced":"...","expected":"...","context":"...","explanation":"...","errorType":"ADJECTIVE_ENDING"}]}
Do not include corrections for things that are already correct. If the text is error-free, return an empty corrections array.`;

  const user = `Task (${opts.taskType}, ${opts.register}):
${opts.taskPrompt}

Learner's writing:
"""${opts.text}"""`;

  return structuredCall<WritingGrade>({
    system,
    user,
    schema: writingGradeSchema,
    maxTokens: 3000,
  });
}
