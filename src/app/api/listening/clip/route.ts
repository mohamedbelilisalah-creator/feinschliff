import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { LOCAL_USER_ID, ensureLocalUser } from "@/lib/user";

const bodySchema = z.object({
  title: z.string().min(1),
  audioUrl: z.string().nullable().optional(),
  transcript: z.string().min(1),
  transcriptTrust: z.enum(["VERBATIM", "CLEANED", "AUTO_GENERATED"]),
  register: z
    .enum(["AMT", "ARZTPRAXIS", "KOLLEGEN", "SMALLTALK", "TELEFONAT", "OTHER"])
    .default("OTHER"),
  speedTag: z.enum(["SLOW", "NATURAL", "FAST"]).default("NATURAL"),
  // BYO_URL when a URL is given, BYO_UPLOAD for a local path.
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
    await ensureLocalUser();
    const sourceType =
      body.audioUrl && /^https?:\/\//i.test(body.audioUrl)
        ? "BYO_URL"
        : "BYO_UPLOAD";
    const clip = await prisma.listeningClip.create({
      data: {
        userId: LOCAL_USER_ID,
        title: body.title,
        sourceType,
        transcriptTrust: body.transcriptTrust,
        audioUrl: body.audioUrl || null,
        transcript: body.transcript,
        register: body.register,
        speedTag: body.speedTag,
      },
    });
    return NextResponse.json({ ok: true, id: clip.id });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: "Konnte den Clip nicht speichern." },
      { status: 500 }
    );
  }
}
