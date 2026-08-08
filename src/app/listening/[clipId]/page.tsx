import { notFound } from "next/navigation";
import { Page } from "@/components/Page";
import { prisma } from "@/lib/db";
import { Lab } from "./Lab";

export const dynamic = "force-dynamic";

export default async function ClipPage({
  params,
}: {
  params: { clipId: string };
}) {
  const clip = await prisma.listeningClip.findUnique({
    where: { id: params.clipId },
  });
  if (!clip) notFound();

  return (
    <Page title={clip.title} lead="Hörlabor — tippe wortgetreu, was du hörst." wide>
      <Lab
        clip={{
          id: clip.id,
          title: clip.title,
          audioUrl: clip.audioUrl,
          transcriptTrust: clip.transcriptTrust,
          sourceType: clip.sourceType,
          register: clip.register,
          speedTag: clip.speedTag,
        }}
      />
    </Page>
  );
}
