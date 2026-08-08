import { prisma } from "./db";
import { LOCAL_USER_ID } from "./user";
import { fileError } from "./errorLog";
import {
  computeFreeMetrics,
  checkClosed,
  assertGrammarFilingAllowed,
  type FreeMetrics,
} from "./speaking";
import { coerceErrorType, type ErrorType } from "./taxonomy";

// FREE attempt: store metrics only. This function has NO path that writes to
// the error log — free speech recognition is not trustworthy for content, so
// it produces range/fluency signal and nothing else.
export async function saveFreeSpeaking(opts: {
  promptText: string;
  transcript: string;
  durationMs: number;
  interimTimestamps?: number[];
  requiredPoints?: string[];
  diagnosticSessionId?: string;
  userId?: string;
}): Promise<{ attemptId: string; metrics: FreeMetrics }> {
  const userId = opts.userId ?? LOCAL_USER_ID;
  const metrics = computeFreeMetrics({
    transcript: opts.transcript,
    durationMs: opts.durationMs,
    interimTimestamps: opts.interimTimestamps,
    requiredPoints: opts.requiredPoints,
  });

  const attempt = await prisma.speakingAttempt.create({
    data: {
      userId,
      kind: "FREE",
      promptText: opts.promptText,
      recognizedText: opts.transcript,
      wpm: metrics.wpm,
      hesitationCount: metrics.hesitationCount,
      pauseMsTotal: metrics.pauseMsTotal,
      typeTokenRatio: metrics.typeTokenRatio,
      taskCompletion: JSON.stringify({
        covered: metrics.coveredPoints,
        required: metrics.requiredPoints,
        ratio: metrics.taskCompletionRatio,
      }),
      diagnosticSessionId: opts.diagnosticSessionId ?? null,
    },
  });

  return { attemptId: attempt.id, metrics };
}

// CLOSED drill: exact-match against a known target. Here recognition output IS
// meaningful, latency (prompt-render → speech-start) is the headline metric,
// and grammar ErrorRecords are legitimate.
export async function saveClosedSpeaking(opts: {
  itemId: string;
  recognizedText: string;
  latencyMs: number; // prompt-render → speech-start
  targetMs?: number;
  diagnosticSessionId?: string;
  userId?: string;
}): Promise<{
  attemptId: string;
  correct: boolean;
  expected: string;
  filedErrorId: string | null;
}> {
  const userId = opts.userId ?? LOCAL_USER_ID;
  const item = await prisma.closedDrillItem.findUnique({
    where: { id: opts.itemId },
  });
  if (!item) throw new Error("Drill-Item nicht gefunden");

  let variants: string[] = [];
  try {
    const parsed = JSON.parse(item.variants);
    if (Array.isArray(parsed)) variants = parsed;
  } catch {
    // ignore malformed variants
  }

  const correct = checkClosed(opts.recognizedText, item.target, variants);
  const targetMs = opts.targetMs ?? 3000;

  const attempt = await prisma.speakingAttempt.create({
    data: {
      userId,
      kind: "CLOSED",
      promptText: item.prompt,
      targetText: item.target,
      recognizedText: opts.recognizedText,
      latencyMs: opts.latencyMs,
      correct,
      diagnosticSessionId: opts.diagnosticSessionId ?? null,
    },
  });

  // File to the error log — legitimate for CLOSED. A wrong answer files the
  // item's grammar errorType; a correct-but-slow answer files a LATENCY record
  // so speed weakness enters scheduling too.
  let filedErrorId: string | null = null;
  const itemErrorType: ErrorType = coerceErrorType(item.errorType);

  if (!correct) {
    // The guard permits grammar filing because kind === "CLOSED".
    assertGrammarFilingAllowed("CLOSED", itemErrorType);
    const rec = await fileError(
      {
        sourceModule: opts.diagnosticSessionId ? "DIAGNOSTIC" : "SPEAKING",
        sourceRefId: attempt.id,
        skill: "SPEAKING",
        errorType: itemErrorType,
        produced: opts.recognizedText,
        expected: item.target,
        context: item.prompt,
        explanation: "",
        latencyMs: opts.latencyMs,
      },
      userId
    );
    filedErrorId = rec.id;
  } else if (opts.latencyMs > targetMs) {
    const rec = await fileError(
      {
        sourceModule: opts.diagnosticSessionId ? "DIAGNOSTIC" : "SPEAKING",
        sourceRefId: attempt.id,
        skill: "SPEAKING",
        errorType: "LATENCY",
        produced: item.target,
        expected: item.target,
        context: item.prompt,
        explanation: `Korrekt, aber ${(opts.latencyMs / 1000).toFixed(1)}s bis zum Sprechbeginn — über dem Ziel.`,
        latencyMs: opts.latencyMs,
      },
      userId
    );
    filedErrorId = rec.id;
  }

  return { attemptId: attempt.id, correct, expected: item.target, filedErrorId };
}
