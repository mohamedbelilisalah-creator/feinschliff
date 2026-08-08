import { NextResponse } from "next/server";
import { z } from "zod";
import { markPathItemDone } from "@/lib/pathService";

const bodySchema = z.object({
  dayNumber: z.number().int().positive(),
  slot: z.number().int().nonnegative(),
});

export async function POST(req: Request) {
  let body;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Ungültig." }, { status: 400 });
  }
  try {
    const day = await markPathItemDone(body);
    return NextResponse.json({ ok: true, status: day?.status });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Fehler." },
      { status: 500 }
    );
  }
}
