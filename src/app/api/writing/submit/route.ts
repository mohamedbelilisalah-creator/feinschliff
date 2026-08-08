import { NextResponse } from "next/server";
import { z } from "zod";
import { submitWriting } from "@/lib/writingService";

const bodySchema = z.object({
  taskId: z.string().min(1),
  text: z.string().min(1),
  durationSec: z.number().int().nonnegative(),
  diagnosticSessionId: z.string().optional(),
});

export async function POST(req: Request) {
  let body;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json(
      { ok: false, error: "Ungültige Eingabe." },
      { status: 400 }
    );
  }
  try {
    const result = await submitWriting(body);
    // Note: even a GRADING_FAILED status is a 200 — the submission was saved.
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Fehler." },
      { status: 500 }
    );
  }
}
