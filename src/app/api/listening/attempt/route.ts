import { NextResponse } from "next/server";
import { z } from "zod";
import { processListeningAttempt } from "@/lib/listeningService";

const bodySchema = z.object({
  clipId: z.string().min(1),
  transcription: z.string(),
  playbackRate: z.number().default(1),
  replaysUsed: z.number().int().nonnegative().default(0),
  diagnosticSessionId: z.string().optional(),
});

export async function POST(req: Request) {
  let parsed;
  try {
    parsed = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json(
      { ok: false, error: "Ungültige Anfrage." },
      { status: 400 }
    );
  }
  try {
    const result = await processListeningAttempt(parsed);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error:
          e instanceof Error ? e.message : "Analyse fehlgeschlagen.",
      },
      { status: 500 }
    );
  }
}
