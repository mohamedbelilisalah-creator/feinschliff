import { NextResponse } from "next/server";
import { z } from "zod";
import { saveClosedSpeaking } from "@/lib/speakingService";

const bodySchema = z.object({
  itemId: z.string().min(1),
  recognizedText: z.string(),
  latencyMs: z.number().int().nonnegative(),
  targetMs: z.number().int().positive().optional(),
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
    const result = await saveClosedSpeaking(body);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Fehler." },
      { status: 500 }
    );
  }
}
