import { NextResponse } from "next/server";
import { z } from "zod";
import { recordDiagnosticResult } from "@/lib/diagnosticService";

const bodySchema = z.object({
  sessionId: z.string().min(1),
  section: z.string(),
  channel: z.enum(["READING", "LISTENING", "WRITING", "SPEAKING"]),
  errorType: z.string(),
  itemId: z.string(),
  correct: z.boolean(),
  latencyMs: z.number().int().nonnegative().nullable(),
  produced: z.string(),
  expected: z.string(),
  context: z.string().default(""),
});

export async function POST(req: Request) {
  let body;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Ungültig." }, { status: 400 });
  }
  try {
    await recordDiagnosticResult({
      sessionId: body.sessionId,
      result: {
        section: body.section,
        channel: body.channel,
        errorType: body.errorType,
        itemId: body.itemId,
        correct: body.correct,
        latencyMs: body.latencyMs,
      },
      produced: body.produced,
      expected: body.expected,
      context: body.context,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Fehler." },
      { status: 500 }
    );
  }
}
