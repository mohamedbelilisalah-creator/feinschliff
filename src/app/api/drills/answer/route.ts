import { NextResponse } from "next/server";
import { z } from "zod";
import { answerDrill } from "@/lib/drillService";
import { DRILL_FORMATS } from "@/lib/taxonomy";

const bodySchema = z.object({
  errorRecordId: z.string().min(1),
  format: z.enum(DRILL_FORMATS),
  produced: z.string(),
  expected: z.string(),
  latencyMs: z.number().int().nonnegative(),
  targetMs: z.number().int().positive(),
});

export async function POST(req: Request) {
  let body;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Ungültig." }, { status: 400 });
  }
  try {
    const result = await answerDrill(body);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Fehler." },
      { status: 500 }
    );
  }
}
