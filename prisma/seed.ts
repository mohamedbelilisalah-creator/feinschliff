import { PrismaClient } from "@prisma/client";
import { TTS_SEED_SCRIPTS } from "../src/lib/seed/ttsScripts";
import { WRITING_TASK_SEEDS } from "../src/lib/seed/writingTasks";
import { CLOSED_DRILL_SEEDS } from "../src/lib/seed/closedDrills";

const prisma = new PrismaClient();
const LOCAL_USER_ID = "local-user";

async function main() {
  // Single local user with a couple of other languages, so LLM explanations
  // can anchor in cognate transfer.
  await prisma.user.upsert({
    where: { id: LOCAL_USER_ID },
    update: {},
    create: {
      id: LOCAL_USER_ID,
      name: "Local User",
      otherLanguages: JSON.stringify(["English", "French"]),
    },
  });

  // TTS seed clips. audioUrl points at /audio/<key>.mp3 — populated by the
  // generation route in Phase 7; until then the clip exists as text (the
  // transcript IS reviewable without audio). Transcript = the reduced surface
  // form, trust VERBATIM by construction.
  for (const s of TTS_SEED_SCRIPTS) {
    const existing = await prisma.listeningClip.findFirst({
      where: { userId: null, title: s.title },
    });
    if (existing) continue;
    await prisma.listeningClip.create({
      data: {
        userId: null,
        title: s.title,
        sourceType: "TTS_GENERATED",
        transcriptTrust: "VERBATIM",
        audioUrl: `/audio/${s.key}.mp3`,
        transcript: s.ttsScript,
        ttsScript: s.ttsScript,
        durationSec: null,
        speedTag: s.speedTag,
        register: s.register,
      },
    });
  }

  // One BYO example per trust tier so the dismiss-control UI is demonstrable
  // out of the box.
  const byoExamples = [
    {
      title: "BYO-Beispiel: Podcast-Ausschnitt (Auto-Untertitel)",
      sourceType: "BYO_URL",
      transcriptTrust: "AUTO_GENERATED",
      transcript:
        "also ich glaube dass wir das nächste woche machen können wenn alle zeit haben",
      register: "OTHER",
    },
    {
      title: "BYO-Beispiel: Nachrichten (bereinigtes Transkript)",
      sourceType: "BYO_URL",
      transcriptTrust: "CLEANED",
      transcript:
        "Die Regierung hat heute ein neues Gesetz vorgestellt, das ab Januar gelten soll.",
      register: "OTHER",
    },
  ] as const;
  for (const b of byoExamples) {
    const existing = await prisma.listeningClip.findFirst({
      where: { userId: null, title: b.title },
    });
    if (existing) continue;
    await prisma.listeningClip.create({
      data: {
        userId: null,
        title: b.title,
        sourceType: b.sourceType,
        transcriptTrust: b.transcriptTrust,
        audioUrl: null,
        transcript: b.transcript,
        register: b.register,
        speedTag: "NATURAL",
      },
    });
  }

  // Writing tasks
  for (const t of WRITING_TASK_SEEDS) {
    const existing = await prisma.writingTask.findFirst({
      where: { userId: null, title: t.title },
    });
    if (existing) continue;
    await prisma.writingTask.create({
      data: {
        userId: null,
        title: t.title,
        prompt: t.prompt,
        taskType: t.taskType,
        register: t.register,
        timeLimitSec: t.timeLimitSec,
        sourceText: t.sourceText ?? null,
      },
    });
  }

  // Closed speaking drill items
  for (const c of CLOSED_DRILL_SEEDS) {
    const existing = await prisma.closedDrillItem.findFirst({
      where: { userId: null, prompt: c.prompt },
    });
    if (existing) continue;
    await prisma.closedDrillItem.create({
      data: {
        userId: null,
        prompt: c.prompt,
        target: c.target,
        variants: JSON.stringify(c.variants),
        errorType: c.errorType,
      },
    });
  }

  const counts = {
    clips: await prisma.listeningClip.count(),
    writingTasks: await prisma.writingTask.count(),
    closedDrills: await prisma.closedDrillItem.count(),
  };
  console.log("Seed complete:", counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
