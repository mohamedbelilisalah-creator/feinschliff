import { notFound } from "next/navigation";
import { Page } from "@/components/Page";
import { prisma } from "@/lib/db";
import { Composer } from "./Composer";

export const dynamic = "force-dynamic";

export default async function WritingTaskPage({
  params,
}: {
  params: { taskId: string };
}) {
  const task = await prisma.writingTask.findUnique({
    where: { id: params.taskId },
  });
  if (!task) notFound();

  return (
    <Page title={task.title} lead="Schreiben unter Zeit — abgeben, dann Feedback." wide>
      <Composer
        task={{
          id: task.id,
          title: task.title,
          prompt: task.prompt,
          taskType: task.taskType,
          register: task.register,
          timeLimitSec: task.timeLimitSec,
          sourceText: task.sourceText,
        }}
      />
    </Page>
  );
}
