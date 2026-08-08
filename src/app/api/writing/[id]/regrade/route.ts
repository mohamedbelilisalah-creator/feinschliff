import { NextResponse } from "next/server";
import { gradeAndFile } from "@/lib/writingService";

// Manual retry when the first grading attempt failed. The submission text is
// already saved, so this only re-runs the model + filing.
export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const result = await gradeAndFile(params.id);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Fehler." },
      { status: 500 }
    );
  }
}
