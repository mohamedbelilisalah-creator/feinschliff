import { NextResponse } from "next/server";
import { z } from "zod";
import { saveFreeSpeaking } from "@/lib/speakingService";

const bodySchema = z.object({
  promptText: z.string(),
  transcript: z.string(),
  durationMs: z.number().int().nonnegative(),
  interimTimestamps: z.array(z.number()).optional(),
  requiredPoints: z.array(z.string()).optional(),
  diagnosticSessionId: z.string().optional(),
});

export async function POST(req: Request) {
  let body;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Ungültig." }, { status: 400 });
  }
  try {
    const result = await saveFreeSpeaking(body);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Fehler." },
      { status: 500 }
    );
  }
}
