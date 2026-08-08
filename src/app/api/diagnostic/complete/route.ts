import { NextResponse } from "next/server";
import { z } from "zod";
import { completeDiagnostic } from "@/lib/diagnosticService";
import { ensurePath } from "@/lib/pathService";

const bodySchema = z.object({
  sessionId: z.string().min(1),
  kind: z.enum(["DAY1", "DAY14"]),
});

export async function POST(req: Request) {
  let body;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Ungültig." }, { status: 400 });
  }
  try {
    await completeDiagnostic(body.sessionId);
    // The Day-1 diagnostic populates the initial syllabus and kicks off the
    // 14-day path.
    if (body.kind === "DAY1") await ensurePath();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Fehler." },
      { status: 500 }
    );
  }
}
