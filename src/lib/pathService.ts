import { prisma } from "./db";
import { LOCAL_USER_ID } from "./user";
import { fullPlan, planForDay, rebalanceMessage } from "./path";
import { errorTypeFrequency } from "./errorLog";

// Create the 14 PathDay rows if none exist. Idempotent.
export async function ensurePath(userId: string = LOCAL_USER_ID) {
  const count = await prisma.pathDay.count({ where: { userId } });
  if (count > 0) return;
  const plan = fullPlan();
  for (const day of plan) {
    await prisma.pathDay.create({
      data: {
        userId,
        dayNumber: day.dayNumber,
        phase: day.phase,
        plannedJson: JSON.stringify(day.planned),
        completedJson: "[]",
        status: day.dayNumber === 1 ? "PENDING" : "PENDING",
      },
    });
  }
}

export async function getPath(userId: string = LOCAL_USER_ID) {
  return prisma.pathDay.findMany({
    where: { userId },
    orderBy: { dayNumber: "asc" },
  });
}

export async function markPathItemDone(opts: {
  dayNumber: number;
  slot: number;
  userId?: string;
}) {
  const userId = opts.userId ?? LOCAL_USER_ID;
  const day = await prisma.pathDay.findFirst({
    where: { userId, dayNumber: opts.dayNumber },
  });
  if (!day) return null;

  let completed: number[] = [];
  try {
    const p = JSON.parse(day.completedJson);
    if (Array.isArray(p)) completed = p;
  } catch {
    // ignore
  }
  if (!completed.includes(opts.slot)) completed.push(opts.slot);

  let planned: { slot: number }[] = [];
  try {
    planned = JSON.parse(day.plannedJson);
  } catch {
    // ignore
  }
  const allDone = planned.every((p) => completed.includes(p.slot));

  return prisma.pathDay.update({
    where: { id: day.id },
    data: {
      completedJson: JSON.stringify(completed),
      status: allDone ? "DONE" : "IN_PROGRESS",
      completedAt: allDone ? new Date() : day.completedAt,
    },
  });
}

// Graceful degradation: compute remaining days and the priority error types to
// fold in. Never surfaces a broken streak.
export async function getRebalance(userId: string = LOCAL_USER_ID) {
  const days = await prisma.pathDay.findMany({ where: { userId } });
  if (days.length === 0) return null;
  const completedDays = days.filter((d) => d.status === "DONE").length;
  const freq = await errorTypeFrequency(userId);
  return rebalanceMessage({
    totalDays: days.length,
    completedDays,
    priorityErrorTypes: freq.map((f) => f.errorType),
  });
}

export { planForDay };
