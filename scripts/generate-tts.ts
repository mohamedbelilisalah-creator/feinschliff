// Batch-generate audio for the seed TTS scripts into public/audio/.
// Graceful when no ElevenLabs key is set: prints guidance and exits 0, so the
// app still works (seed clips remain reviewable as transcripts without audio).
//
// Run:  npm run tts:seed
//
// Audio filenames use the script key (public/audio/<key>.mp3), matching the
// audioUrl the seed assigns to each TTS clip.

import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { TTS_SEED_SCRIPTS } from "../src/lib/seed/ttsScripts";
import { synthesizeGerman, ttsConfigured } from "../src/lib/tts";

const prisma = new PrismaClient();

async function main() {
  if (!ttsConfigured()) {
    console.log(
      "ElevenLabs nicht konfiguriert (ELEVENLABS_API_KEY / ELEVENLABS_VOICE_ID).\n" +
        "Überspringe Audio-Generierung. Die Seed-Clips bleiben als Transkripte nutzbar.\n" +
        "Setze die Schlüssel in .env und starte erneut, um Audio zu erzeugen."
    );
    return;
  }

  const dir = path.join(process.cwd(), "public", "audio");
  await mkdir(dir, { recursive: true });

  let ok = 0;
  let failed = 0;
  for (const s of TTS_SEED_SCRIPTS) {
    process.stdout.write(`  ${s.key} … `);
    const result = await synthesizeGerman(s.ttsScript);
    if (!result.ok || !result.audio) {
      console.log(`FEHLER: ${result.error}`);
      failed++;
      continue;
    }
    const filename = `${s.key}.mp3`;
    await writeFile(path.join(dir, filename), result.audio);
    // Point the seed clip at the generated file (seed already uses /audio/<key>.mp3).
    await prisma.listeningClip.updateMany({
      where: { userId: null, title: s.title },
      data: { audioUrl: `/audio/${filename}` },
    });
    console.log("ok");
    ok++;
  }
  console.log(`\nFertig: ${ok} erzeugt, ${failed} fehlgeschlagen.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
