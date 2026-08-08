import { prisma } from "./db";

// v1 is single-user: no auth UI, hardcoded local user. Every table already
// carries userId, so going multi-user is an auth layer, not schema surgery.
export const LOCAL_USER_ID = "local-user";

export async function ensureLocalUser() {
  return prisma.user.upsert({
    where: { id: LOCAL_USER_ID },
    update: {},
    create: {
      id: LOCAL_USER_ID,
      name: "Local User",
      otherLanguages: JSON.stringify([]),
    },
  });
}

export async function getOtherLanguages(): Promise<string[]> {
  const u = await prisma.user.findUnique({ where: { id: LOCAL_USER_ID } });
  if (!u) return [];
  try {
    const parsed = JSON.parse(u.otherLanguages);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
