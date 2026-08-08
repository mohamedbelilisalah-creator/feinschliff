import { NextResponse } from "next/server";
import { dismissError } from "@/lib/errorLog";

export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    await dismissError(params.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: "Konnte den Fehler nicht verwerfen." },
      { status: 500 }
    );
  }
}
