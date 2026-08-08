import { prisma } from "./db";
import { LOCAL_USER_ID } from "./user";
import { fileError } from "./errorLog";
import { computeProfile, computeDelta, type DiagResult } from "./profile";
import { coerceErrorType } from "./taxonomy";

interface SectionState {
  results: DiagResult[];
  sectionsDone: string[];
}

function parseState(json: string): SectionState {
  try {
    const p = JSON.parse(json);
    return {
      results: Array.isArray(p.results) ? p.results : [],
      sectionsDone: Array.isArray(p.sectionsDone) ? p.sectionsDone : [],
    };
  } catch {
    return { results: [], sectionsDone: [] };
  }
}

// Start (or return) the active diagnostic of a given kind. Resumable-but-
// flagged: if an incomplete session already exists we resume it and flag it,
// because splitting the sitting invalidates the baseline.
export async function startOrResumeDiagnostic(
  kind: "DAY1" | "DAY14",
  userId: string = LOCAL_USER_ID
) {
  const existing = await prisma.diagnosticSession.findFirst({
    where: { userId, kind, completedAt: null },
    orderBy: { startedAt: "desc" },
  });
  if (existing) {
    // Resuming a session started earlier — flag the baseline as split.
    if (!existing.flaggedResumed) {
      await prisma.diagnosticSession.update({
        where: { id: existing.id },
        data: { flaggedResumed: true },
      });
    }
    return { ...existing, flaggedResumed: true, resumed: true };
  }
  const created = await prisma.diagnosticSession.create({
    data: { userId, kind, sectionState: JSON.stringify({ results: [], sectionsDone: [] }) },
  });
  return { ...created, resumed: false };
}

// Record one item result into the session and, on a miss, file an ErrorRecord
// (sourceModule = DIAGNOSTIC). The Day-1 diagnostic's errors ARE the initial
// syllabus.
export async function recordDiagnosticResult(opts: {
  sessionId: string;
  result: DiagResult;
  produced: string;
  expected: string;
  context: string;
  explanation?: string;
  userId?: string;
}) {
  const userId = opts.userId ?? LOCAL_USER_ID;
  const session = await prisma.diagnosticSession.findUnique({
    where: { id: opts.sessionId },
  });
  if (!session) throw new Error("Diagnose-Sitzung nicht gefunden");

  const state = parseState(session.sectionState);
  state.results.push(opts.result);

  await prisma.diagnosticSession.update({
    where: { id: opts.sessionId },
    data: { sectionState: JSON.stringify(state) },
  });

  if (!opts.result.correct) {
    const skill =
      opts.result.channel === "READING"
        ? "READING"
        : opts.result.channel === "LISTENING"
          ? "LISTENING"
          : opts.result.channel === "SPEAKING"
            ? "SPEAKING"
            : "WRITING";
    await fileError(
      {
        sourceModule: "DIAGNOSTIC",
        sourceRefId: opts.sessionId,
        skill: skill as never,
        errorType: coerceErrorType(opts.result.errorType),
        produced: opts.produced,
        expected: opts.expected,
        context: opts.context,
        explanation: opts.explanation ?? "",
        latencyMs: opts.result.latencyMs,
      },
      userId
    );
  }
}

export async function markSectionDone(sessionId: string, section: string) {
  const session = await prisma.diagnosticSession.findUnique({
    where: { id: sessionId },
  });
  if (!session) return;
  const state = parseState(session.sectionState);
  if (!state.sectionsDone.includes(section)) state.sectionsDone.push(section);
  await prisma.diagnosticSession.update({
    where: { id: sessionId },
    data: { sectionState: JSON.stringify(state) },
  });
}

export async function completeDiagnostic(sessionId: string) {
  return prisma.diagnosticSession.update({
    where: { id: sessionId },
    data: { completedAt: new Date() },
  });
}

export async function getDiagnosticResults(sessionId: string): Promise<DiagResult[]> {
  const session = await prisma.diagnosticSession.findUnique({
    where: { id: sessionId },
  });
  if (!session) return [];
  return parseState(session.sectionState).results;
}

export async function getProfileFor(sessionId: string) {
  const results = await getDiagnosticResults(sessionId);
  return computeProfile(results);
}

// The payoff: Day 1 vs Day 14 delta, when both diagnostics are complete.
export async function getDayComparison(userId: string = LOCAL_USER_ID) {
  const [day1, day14] = await Promise.all([
    prisma.diagnosticSession.findFirst({
      where: { userId, kind: "DAY1" },
      orderBy: { startedAt: "asc" },
    }),
    prisma.diagnosticSession.findFirst({
      where: { userId, kind: "DAY14" },
      orderBy: { startedAt: "desc" },
    }),
  ]);
  if (!day1) return null;
  const r1 = parseState(day1.sectionState).results;
  const r14 = day14 ? parseState(day14.sectionState).results : [];
  return {
    hasDay14: Boolean(day14?.completedAt),
    deltas: day14 ? computeDelta(r1, r14) : [],
    day1Profile: computeProfile(r1),
  };
}
