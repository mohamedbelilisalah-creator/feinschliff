import { z } from "zod";
import {
  ERROR_TYPES,
  SOURCE_MODULES,
  SKILLS,
  LISTENING_BUCKETS,
} from "./taxonomy";

// Every write to the error log is validated here. The taxonomy is a closed
// set: a value outside it is a schema failure, not a silent pass-through.

export const errorTypeSchema = z.enum(ERROR_TYPES);
export const sourceModuleSchema = z.enum(SOURCE_MODULES);
export const skillSchema = z.enum(SKILLS);

// Input shape for filing a new ErrorRecord from any module.
export const errorRecordInputSchema = z.object({
  sourceModule: sourceModuleSchema,
  sourceRefId: z.string().min(1),
  skill: skillSchema,
  errorType: errorTypeSchema,
  produced: z.string(),
  expected: z.string(),
  context: z.string().default(""),
  explanation: z.string().default(""),
  latencyMs: z.number().int().nonnegative().nullable().optional(),
});
export type ErrorRecordInput = z.infer<typeof errorRecordInputSchema>;

// ─── Writing grade (structured JSON from Anthropic) ──────────────────────────
// The model is instructed to use only these enum values and to return OTHER
// rather than inventing a label. Validated before persisting; on failure we
// retry once then store ungraded.

export const b1BandSchema = z.enum([
  "BELOW_B1",
  "B1_LOW",
  "B1_MID",
  "B1_HIGH",
  "ABOVE_B1",
]);

export const writingCorrectionSchema = z.object({
  errorType: errorTypeSchema,
  skill: skillSchema.default("WRITING"),
  produced: z.string(),
  expected: z.string(),
  context: z.string().default(""),
  explanation: z.string().default(""),
});

export const writingGradeSchema = z.object({
  band: b1BandSchema,
  bandRationale: z.string().default(""),
  // Real-descriptor sub-scores, 0..5
  scores: z
    .object({
      taskFulfilment: z.number().min(0).max(5),
      coherence: z.number().min(0).max(5),
      vocabulary: z.number().min(0).max(5),
      grammar: z.number().min(0).max(5),
    })
    .partial()
    .default({}),
  correctedText: z.string().default(""),
  corrections: z.array(writingCorrectionSchema).default([]),
});
export type WritingGrade = z.infer<typeof writingGradeSchema>;

// ─── Listening bucket classification (structured JSON from Anthropic) ─────────

export const listeningBucketSchema = z.enum(LISTENING_BUCKETS);

export const bucketAssignmentSchema = z.object({
  // Index into the mismatch array we sent the model
  index: z.number().int().nonnegative(),
  bucket: listeningBucketSchema,
  explanation: z.string().default(""),
});

export const bucketClassificationSchema = z.object({
  assignments: z.array(bucketAssignmentSchema).default([]),
});
export type BucketClassification = z.infer<typeof bucketClassificationSchema>;
