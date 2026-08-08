import { prisma } from "./db";
import { LOCAL_USER_ID, getOtherLanguages } from "./user";
import { analyzeTranscription } from "./listening";
import { fileError } from "./errorLog";
import type { SerializedDiff } from "@/components/DiffView";

export interface AttemptResult {
  attemptId: string;
  diff: SerializedDiff;
  trust: string;
  filedErrorIds: string[];
}

// Process a listening attempt end to end. The user's transcription is saved as
// an attempt FIRST; analysis and error-filing follow. Every classified
// mismatch becomes an ErrorRecord — but see the trust note below.
export async function processListeningAttempt(opts: {
  clipId: string;
  transcription: string;
  playbackRate: number;
  replaysUsed: number;
  diagnosticSessionId?: string;
  userId?: string;
}): Promise<AttemptResult> {
  const userId = opts.userId ?? LOCAL_USER_ID;
  const clip = await prisma.listeningClip.findUnique({
    where: { id: opts.clipId },
  });
  if (!clip) throw new Error("Clip nicht gefunden");

  // 1. Save the attempt first — work is never lost even if analysis fails.
  const attempt = await prisma.listeningAttempt.create({
    data: {
      userId,
      clipId: clip.id,
      transcription: opts.transcription,
      playbackRate: opts.playbackRate,
      replaysUsed: opts.replaysUsed,
      diagnosticSessionId: opts.diagnosticSessionId ?? null,
    },
  });

  // 2. Analyze.
  const otherLanguages = await getOtherLanguages();
  const analysis = await analyzeTranscription({
    reference: clip.transcript,
    hypothesis: opts.transcription,
    speedTag: clip.speedTag,
    otherLanguages,
  });

  const diff: SerializedDiff = {
    ops: analysis.alignment.ops,
    classified: analysis.classified,
    accuracy: analysis.accuracy,
    usedLLM: analysis.usedLLM,
  };

  // 3. Persist the diff + accuracy on the attempt.
  await prisma.listeningAttempt.update({
    where: { id: attempt.id },
    data: {
      diffJson: JSON.stringify(diff),
      wordAccuracy: analysis.accuracy,
    },
  });

  // 4. File an ErrorRecord per classified mismatch. Trust tiering (brief §5.2):
  //    errors are still filed regardless of trust, but when the reference is
  //    not VERBATIM the UI exposes a one-tap dismiss so the user can reject
  //    phantom errors from an unreliable transcript. Filing-then-dismissing is
  //    correct: it keeps the data path uniform and lets the user curate.
  const filedErrorIds: string[] = [];
  for (const c of analysis.classified) {
    const rec = await fileError(
      {
        sourceModule: opts.diagnosticSessionId ? "DIAGNOSTIC" : "LISTENING",
        sourceRefId: attempt.id,
        skill: "LISTENING",
        errorType: c.bucket, // buckets are taxonomy values
        produced: c.hyp ?? "",
        expected: c.ref,
        context: clip.transcript,
        explanation: c.explanation,
        latencyMs: null, // listening isn't latency-scored
      },
      userId
    );
    filedErrorIds.push(rec.id);
  }

  return {
    attemptId: attempt.id,
    diff,
    trust: clip.transcriptTrust,
    filedErrorIds,
  };
}
