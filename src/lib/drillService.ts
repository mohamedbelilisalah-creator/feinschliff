import { prisma } from "./db";
import { LOCAL_USER_ID } from "./user";
import { dueErrors, reviewError } from "./errorLog";
import { generateDrill, checkDrillAnswer, type DrillItem } from "./drills";
import type { DrillFormat } from "./taxonomy";

// Build a drill session from SRS-due records. Capped so a run stays under five
// minutes.
export async function buildDrillSession(opts: {
  userId?: string;
  limit?: number;
}): Promise<DrillItem[]> {
  const userId = opts.userId ?? LOCAL_USER_ID;
  const records = await dueErrors({ userId, take: opts.limit ?? 15 });
  return records.map((r) =>
    generateDrill({
      id: r.id,
      errorType: r.errorType,
      produced: r.produced,
      expected: r.expected,
      context: r.context,
    })
  );
}

export interface DrillAnswerResult {
  correct: boolean;
  overTarget: boolean;
  latencyMs: number;
  targetMs: number;
  expected: string;
  retired: boolean;
}

// Score one drill answer: check correctness, advance SRS via the pure engine
// (which handles the correct-but-slow streak reset), and log the attempt. The
// three result states are (correct && !over), (correct && over), (!correct).
export async function answerDrill(opts: {
  errorRecordId: string;
  format: DrillFormat;
  produced: string;
  expected: string;
  latencyMs: number;
  targetMs: number;
  userId?: string;
}): Promise<DrillAnswerResult> {
  const userId = opts.userId ?? LOCAL_USER_ID;
  const correct = checkDrillAnswer(opts.format, opts.produced, opts.expected);
  const overTarget = correct && opts.latencyMs > opts.targetMs;

  await prisma.drillAttempt.create({
    data: {
      userId,
      errorRecordId: opts.errorRecordId,
      format: opts.format,
      prompt: "", // prompt is reconstructable from the record; keep the row lean
      expected: opts.expected,
      produced: opts.produced,
      correct,
      overTarget,
      latencyMs: opts.latencyMs,
      targetMs: opts.targetMs,
    },
  });

  // Advance SRS. classifyOutcome inside reviewError turns (correct, latency,
  // target) into CORRECT_FAST / CORRECT_SLOW / WRONG.
  const updated = await reviewError(
    opts.errorRecordId,
    correct,
    opts.latencyMs,
    opts.targetMs,
    userId
  );

  return {
    correct,
    overTarget,
    latencyMs: opts.latencyMs,
    targetMs: opts.targetMs,
    expected: opts.expected,
    retired: updated?.status === "RETIRED",
  };
}

// Rolling median latency per error type (from correct attempts), shown live
// during a run so the user sees automaticity improving.
export async function medianLatencyByErrorType(
  userId: string = LOCAL_USER_ID
): Promise<Record<string, number>> {
  const attempts = await prisma.drillAttempt.findMany({
    where: { userId, correct: true },
    select: { latencyMs: true, errorRecord: { select: { errorType: true } } },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const byType: Record<string, number[]> = {};
  for (const a of attempts) {
    const t = a.errorRecord.errorType;
    (byType[t] ??= []).push(a.latencyMs);
  }
  const out: Record<string, number> = {};
  for (const [t, arr] of Object.entries(byType)) {
    arr.sort((x, y) => x - y);
    const mid = Math.floor(arr.length / 2);
    out[t] =
      arr.length % 2 === 0 ? Math.round((arr[mid - 1] + arr[mid]) / 2) : arr[mid];
  }
  return out;
}
