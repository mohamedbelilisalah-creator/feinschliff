import { Page, Card } from "@/components/Page";
import { prisma } from "@/lib/db";
import { LOCAL_USER_ID } from "@/lib/user";
import { SpeakingClient } from "./SpeakingClient";

export const dynamic = "force-dynamic";

// A few B1 free-speech prompts. requiredPoints are loose content anchors used
// only for the (crude, keyword-based) task-completion metric — never grammar.
const FREE_PROMPTS = [
  {
    text: "Stell dich vor: Wo wohnst du, was arbeitest du, und was machst du in deiner Freizeit? Sprich etwa eine Minute.",
    requiredPoints: ["wohne", "arbeite", "Freizeit"],
  },
  {
    text: "Erzähl von deinem letzten Wochenende: Was hast du gemacht, mit wem, und wie war es?",
    requiredPoints: ["Wochenende", "gemacht"],
  },
  {
    text: "Beschreib deinen Weg zur Arbeit oder zum Deutschkurs. Welche Verkehrsmittel nutzt du, wie lange dauert es?",
    requiredPoints: ["dauert", "Bus", "Bahn"],
  },
  {
    text: "Was ist dir bei einer Wohnung wichtig? Nenne mindestens drei Dinge und begründe kurz.",
    requiredPoints: ["wichtig", "weil"],
  },
];

export default async function SpeakingPage() {
  let closedItems: { id: string; prompt: string; errorType: string }[] = [];
  let dbReady = true;
  try {
    const items = await prisma.closedDrillItem.findMany({
      where: { OR: [{ userId: null }, { userId: LOCAL_USER_ID }] },
      orderBy: { createdAt: "asc" },
    });
    closedItems = items.map((i) => ({
      id: i.id,
      prompt: i.prompt,
      errorType: i.errorType,
    }));
  } catch {
    dbReady = false;
  }

  return (
    <Page
      title="Sprechen"
      lead="Freies Sprechen: nur Flüssigkeit. Geschlossene Drills: Latenz + Grammatik. (Chrome erforderlich.)"
      wide
    >
      {!dbReady ? (
        <Card className="p-5 text-sm text-ink-soft">
          Datenbank noch nicht bereit.{" "}
          <span className="font-target text-xs">npm run db:push</span>
        </Card>
      ) : (
        <SpeakingClient closedItems={closedItems} freePrompts={FREE_PROMPTS} />
      )}
    </Page>
  );
}
