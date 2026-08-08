// The error log write/read service. The spine of the application: every
// module files through fileError(); the path and drills drain it through the
// due/frequency queries here.

import { prisma } from "./db";
import { LOCAL_USER_ID } from "./user";
import { initialSrsState, applyReview, classifyOutcome } from "./srs";
import { errorRecordInputSchema, type ErrorRecordInput } from "./schemas";
import { formatForErrorType, TARGET_LATENCY_MS, type ErrorType } from "./taxonomy";

export async function fileError(
  input: ErrorRecordInput,
  userId: string = LOCAL_USER_ID
) {
  const data = errorRecordInputSchema.parse(input);
  const srs = initialSrsState();
  return prisma.errorRecord.create({
    data: {
      userId,
      sourceModule: data.sourceModule,
      sourceRefId: data.sourceRefId,
      skill: data.skill,
      errorType: data.errorType,
      produced: data.produced,
      expected: data.expected,
      context: data.context,
      explanation: data.explanation,
      latencyMs: data.latencyMs ?? null,
      status: srs.status,
      srsInterval: srs.srsInterval,
      srsDueAt: srs.srsDueAt,
      srsEaseFactor: srs.srsEaseFactor,
      timesReviewed: srs.timesReviewed,
      timesCorrectSince: srs.timesCorrectSince,
    },
  });
}

// Batch file — used by modules that produce several errors per attempt
// (writing corrections, listening buckets).
export async function fileErrors(
  inputs: ErrorRecordInput[],
  userId: string = LOCAL_USER_ID
) {
  const created = [];
  for (const input of inputs) {
    created.push(await fileError(input, userId));
  }
  return created;
}

export function listErrors(
  opts: {
    userId?: string;
    status?: string;
    errorType?: string;
    sourceModule?: string;
    take?: number;
  } = {}
) {
  const { userId = LOCAL_USER_ID, status, errorType, sourceModule, take } = opts;
  return prisma.errorRecord.findMany({
    where: {
      userId,
      ...(status ? { status } : {}),
      ...(errorType ? { errorType } : {}),
      ...(sourceModule ? { sourceModule } : {}),
    },
    orderBy: { createdAt: "desc" },
    ...(take ? { take } : {}),
  });
}

// SRS-due active records, oldest-due first — the drill/recall queue.
export function dueErrors(
  opts: { userId?: string; now?: Date; take?: number } = {}
) {
  const { userId = LOCAL_USER_ID, now = new Date(), take = 40 } = opts;
  return prisma.errorRecord.findMany({
    where: { userId, status: "ACTIVE", srsDueAt: { lte: now } },
    orderBy: { srsDueAt: "asc" },
    take,
  });
}

// Frequency of unretired error types — drives the path rebalancer's priority
// (highest-frequency unretired error types first).
export async function errorTypeFrequency(userId: string = LOCAL_USER_ID) {
  const rows = await prisma.errorRecord.groupBy({
    by: ["errorType"],
    where: { userId, status: "ACTIVE" },
    _count: { _all: true },
    orderBy: { _count: { errorType: "desc" } },
  });
  return rows.map((r) => ({ errorType: r.errorType, count: r._count._all }));
}

export async function dismissError(id: string, userId: string = LOCAL_USER_ID) {
  return prisma.errorRecord.updateMany({
    where: { id, userId },
    data: { status: "DISMISSED" },
  });
}

// Apply a review outcome (from a drill or recall) to a record, advancing its
// SRS state via the pure engine. Returns the updated record.
export async function reviewError(
  id: string,
  correct: boolean,
  latencyMs: number,
  targetMs: number,
  userId: string = LOCAL_USER_ID
) {
  const rec = await prisma.errorRecord.findFirst({ where: { id, userId } });
  if (!rec) return null;
  const outcome = classifyOutcome(correct, latencyMs, targetMs);
  const next = applyReview(
    {
      status: rec.status,
      srsInterval: rec.srsInterval,
      srsDueAt: rec.srsDueAt,
      srsEaseFactor: rec.srsEaseFactor,
      timesReviewed: rec.timesReviewed,
      timesCorrectSince: rec.timesCorrectSince,
    },
    outcome
  );
  return prisma.errorRecord.update({
    where: { id },
    data: {
      status: next.status,
      srsInterval: next.srsInterval,
      srsDueAt: next.srsDueAt,
      srsEaseFactor: next.srsEaseFactor,
      timesReviewed: next.timesReviewed,
      timesCorrectSince: next.timesCorrectSince,
    },
  });
}

export function targetLatencyFor(errorType: ErrorType): number {
  return TARGET_LATENCY_MS[formatForErrorType(errorType)];
}

// Dashboard counts.
export async function errorStats(userId: string = LOCAL_USER_ID) {
  const [active, retired, dismissed, due] = await Promise.all([
    prisma.errorRecord.count({ where: { userId, status: "ACTIVE" } }),
    prisma.errorRecord.count({ where: { userId, status: "RETIRED" } }),
    prisma.errorRecord.count({ where: { userId, status: "DISMISSED" } }),
    prisma.errorRecord.count({
      where: { userId, status: "ACTIVE", srsDueAt: { lte: new Date() } },
    }),
  ]);
  return { active, retired, dismissed, due };
}
