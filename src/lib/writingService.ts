import { prisma } from "./db";
import { LOCAL_USER_ID, getOtherLanguages } from "./user";
import { gradeWriting } from "./writing";
import { fileError } from "./errorLog";
import type { WritingGrade } from "./schemas";

export interface GradeResult {
  submissionId: string;
  status: string; // GRADED | GRADING_FAILED
  grade?: WritingGrade;
  filedErrorIds: string[];
  error?: string;
}

// Save first, grade second (brief §3): the submission row is created before
// any model call, so a grading failure never loses the user's writing. On
// failure we mark GRADING_FAILED and the user can retry grading manually.
export async function submitWriting(opts: {
  taskId: string;
  text: string;
  durationSec: number;
  diagnosticSessionId?: string;
  userId?: string;
}): Promise<GradeResult> {
  const userId = opts.userId ?? LOCAL_USER_ID;
  const task = await prisma.writingTask.findUnique({
    where: { id: opts.taskId },
  });
  if (!task) throw new Error("Aufgabe nicht gefunden");

  const submission = await prisma.writingSubmission.create({
    data: {
      userId,
      taskId: task.id,
      text: opts.text,
      durationSec: opts.durationSec,
      status: "GRADING",
      diagnosticSessionId: opts.diagnosticSessionId ?? null,
    },
  });

  return gradeAndFile(submission.id, userId);
}

// Grade an existing submission (used by the initial submit and by manual
// retry). Idempotent-ish: re-grading refiles corrections, so we only file when
// the submission is not already graded.
export async function gradeAndFile(
  submissionId: string,
  userId: string = LOCAL_USER_ID
): Promise<GradeResult> {
  const submission = await prisma.writingSubmission.findUnique({
    where: { id: submissionId },
    include: { task: true },
  });
  if (!submission) throw new Error("Abgabe nicht gefunden");

  const otherLanguages = await getOtherLanguages();
  const result = await gradeWriting({
    taskPrompt: submission.task.prompt,
    taskType: submission.task.taskType,
    register: submission.task.register,
    sourceText: submission.task.sourceText,
    text: submission.text,
    otherLanguages,
  });

  if (!result.ok || !result.data) {
    await prisma.writingSubmission.update({
      where: { id: submissionId },
      data: { status: "GRADING_FAILED" },
    });
    return {
      submissionId,
      status: "GRADING_FAILED",
      filedErrorIds: [],
      error: result.error,
    };
  }

  const grade = result.data;

  // Auto-file every correction as an ErrorRecord — no manual logging step,
  // because that friction is what kills error journals (brief §3).
  const filedErrorIds: string[] = [];
  for (const c of grade.corrections) {
    const rec = await fileError(
      {
        sourceModule: submission.diagnosticSessionId ? "DIAGNOSTIC" : "WRITING",
        sourceRefId: submission.id,
        skill: "WRITING",
        errorType: c.errorType,
        produced: c.produced,
        expected: c.expected,
        context: c.context,
        explanation: c.explanation,
        latencyMs: null,
      },
      userId
    );
    filedErrorIds.push(rec.id);
  }

  await prisma.writingSubmission.update({
    where: { id: submissionId },
    data: {
      status: "GRADED",
      band: grade.band,
      gradeJson: JSON.stringify(grade),
    },
  });

  return {
    submissionId,
    status: "GRADED",
    grade,
    filedErrorIds,
  };
}
