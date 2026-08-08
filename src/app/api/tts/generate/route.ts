import { NextResponse } from "next/server";
import { z } from "zod";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { synthesizeGerman, ttsConfigured } from "@/lib/tts";

const bodySchema = z.object({ clipId: z.string().min(1) });

// On-demand generation for a single clip (e.g. a TTS_GENERATED clip whose audio
// hasn't been synthesized yet). Writes to public/audio and updates audioUrl.
export async function POST(req: Request) {
  if (!ttsConfigured()) {
    return NextResponse.json(
      { ok: false, error: "TTS nicht konfiguriert (ElevenLabs-Schlüssel fehlt)." },
      { status: 400 }
    );
  }
  let body;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Ungültig." }, { status: 400 });
  }
  try {
    const clip = await prisma.listeningClip.findUnique({
      where: { id: body.clipId },
    });
    if (!clip) {
      return NextResponse.json({ ok: false, error: "Clip nicht gefunden." }, { status: 404 });
    }
    const script = clip.ttsScript || clip.transcript;
    const result = await synthesizeGerman(script);
    if (!result.ok || !result.audio) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 502 });
    }
    const dir = path.join(process.cwd(), "public", "audio");
    await mkdir(dir, { recursive: true });
    const filename = `${clip.id}.mp3`;
    await writeFile(path.join(dir, filename), result.audio);
    const audioUrl = `/audio/${filename}`;
    await prisma.listeningClip.update({
      where: { id: clip.id },
      data: { audioUrl },
    });
    return NextResponse.json({ ok: true, audioUrl });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Fehler." },
      { status: 500 }
    );
  }
}
