import { NextResponse } from "next/server";
import { z } from "zod";
import { startOrResumeDiagnostic } from "@/lib/diagnosticService";
import { ensureLocalUser } from "@/lib/user";

const bodySchema = z.object({ kind: z.enum(["DAY1", "DAY14"]) });

export async function POST(req: Request) {
  let body;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Ungültig." }, { status: 400 });
  }
  try {
    await ensureLocalUser();
    const session = await startOrResumeDiagnostic(body.kind);
    return NextResponse.json({
      ok: true,
      sessionId: session.id,
      resumed: "resumed" in session ? session.resumed : false,
      flaggedResumed: session.flaggedResumed,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Fehler." },
      { status: 500 }
    );
  }
}
