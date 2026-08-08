// ~20 TTS seed scripts written in REDUCED colloquial orthography. The key
// strategic move (brief §5.2): the synthesized speech reproduces the swallowed
// forms that are this user profile's actual weak point. Transcript is perfect
// by construction, so transcriptTrust = VERBATIM.
//
// Each script carries:
//  - ttsScript: reduced spelling handed to ElevenLabs (what the voice says)
//  - transcript: the SAME reduced surface form, because the Listening Lab asks
//    the user to type what they HEARD verbatim. (The "full form" is trained in
//    the reduced-form drill, not the transcription task.)
//  - register + speedTag for the speed ladder and profiling.

export interface TtsSeedScript {
  key: string;
  title: string;
  register: "AMT" | "ARZTPRAXIS" | "KOLLEGEN" | "SMALLTALK" | "TELEFONAT" | "OTHER";
  speedTag: "SLOW" | "NATURAL" | "FAST";
  ttsScript: string;
}

export const TTS_SEED_SCRIPTS: TtsSeedScript[] = [
  {
    key: "amt-termin",
    title: "Amt: Termin verschieben",
    register: "AMT",
    speedTag: "NATURAL",
    ttsScript:
      "Ja gunn Tach, ich wollt fragn, ob ma den Termin nächste Woche noch verschiebn könn? Ich kann Dienstach nämlich net.",
  },
  {
    key: "amt-unterlagen",
    title: "Amt: Fehlende Unterlagen",
    register: "AMT",
    speedTag: "NATURAL",
    ttsScript:
      "Also, uns fehln noch zwei Unterlagn von Ihn'. Ohne die könn wa den Antrach leider net bearbeitn.",
  },
  {
    key: "amt-wartenummer",
    title: "Amt: Wartenummer",
    register: "AMT",
    speedTag: "FAST",
    ttsScript:
      "Ham Se schon 'ne Nummer gezogn? Nee? Dann müssn Se sich erstma hinten anstelln, geht heut leider net anders.",
  },
  {
    key: "arzt-anmeldung",
    title: "Arztpraxis: Anmeldung",
    register: "ARZTPRAXIS",
    speedTag: "NATURAL",
    ttsScript:
      "Ham Se Ihre Versichertenkarte dabei? Ja? Super, dann setzn Se sich schon ma ins Wartezimmer, wird gleich aufgerufn.",
  },
  {
    key: "arzt-rezept",
    title: "Arztpraxis: Rezept nachfragen",
    register: "ARZTPRAXIS",
    speedTag: "NATURAL",
    ttsScript:
      "Das Rezept könn Se morgn abholn, is dann fertich. Müssn aba nochma kurz anrufn, ob der Doktor's schon unterschriebn hat.",
  },
  {
    key: "arzt-symptome",
    title: "Arztpraxis: Beschwerden schildern",
    register: "ARZTPRAXIS",
    speedTag: "FAST",
    ttsScript:
      "Un seit wann hamse die Beschwerdn? Erst seit gestern? Na dann guckn wa ma, is wahrscheinlich nix Schlimmes.",
  },
  {
    key: "kollegen-mittag",
    title: "Kollegen: Mittagspause",
    register: "KOLLEGEN",
    speedTag: "NATURAL",
    ttsScript:
      "Gehn wa gleich Mittach essn? Ich hab schon voll Hunger. Hamwa noch Zeit oder is dein Meeting gleich?",
  },
  {
    key: "kollegen-drucker",
    title: "Kollegen: Der Drucker",
    register: "KOLLEGEN",
    speedTag: "NATURAL",
    ttsScript:
      "Der Drucker spinnt schon wieder. Kannste ma gucken? Ich krich das Ding einfach net zum Laufen, keine Ahnung.",
  },
  {
    key: "kollegen-feierabend",
    title: "Kollegen: Feierabend",
    register: "KOLLEGEN",
    speedTag: "FAST",
    ttsScript:
      "Machste jetz Feierabend? Ich bleib noch 'n bisschn, muss das noch fertich machn, sonst hab ich's morgn am Hals.",
  },
  {
    key: "kollegen-urlaub",
    title: "Kollegen: Urlaubsplanung",
    register: "KOLLEGEN",
    speedTag: "NATURAL",
    ttsScript:
      "Haste eigentlich schon Urlaub eingetragn? Der Chef will das bis Freitach ham, sonst wird's eng mit der Planung.",
  },
  {
    key: "smalltalk-wetter",
    title: "Small Talk: Wetter",
    register: "SMALLTALK",
    speedTag: "NATURAL",
    ttsScript:
      "Boah, is das 'n Wetter heut, ne? Gestern noch Sonne, un jetz schüttet's wie aus Eimern. Man weiß echt net, was man anziehn soll.",
  },
  {
    key: "smalltalk-wochenende",
    title: "Small Talk: Wochenende",
    register: "SMALLTALK",
    speedTag: "NATURAL",
    ttsScript:
      "Un, was haste am Wochenende gemacht? Ach, nix Besonderes, bisschn ausgeschlafn un sonst eigentlich nur rumgegammelt.",
  },
  {
    key: "smalltalk-nachbar",
    title: "Small Talk: Nachbar im Treppenhaus",
    register: "SMALLTALK",
    speedTag: "FAST",
    ttsScript:
      "Ach, könn Se ma das Paket annehmen, wenn Se da sind? Ich krich nämlich was un bin den ganzn Tach net da.",
  },
  {
    key: "telefon-rueckruf",
    title: "Telefonat: Rückruf",
    register: "TELEFONAT",
    speedTag: "NATURAL",
    ttsScript:
      "Ja hallo, hier is nochma die Schmidt. Ich wollt fragn, obse meine Mail schon gekricht ham? Weil ich hab noch nix gehört.",
  },
  {
    key: "telefon-verbinden",
    title: "Telefonat: Weiterverbinden",
    register: "TELEFONAT",
    speedTag: "NATURAL",
    ttsScript:
      "Ein Momentchn, ich verbind Se ma weiter. Bleibn Se dran, kann bisschn dauern, der Kollege is grad noch im Gespräch.",
  },
  {
    key: "telefon-falsch",
    title: "Telefonat: Falsch verbunden",
    register: "TELEFONAT",
    speedTag: "FAST",
    ttsScript:
      "Nee, da sinse falsch verbundn, tut mir leid. Da müssn Se die Zwei am Ende wähln, net die Drei, dann klappt's.",
  },
  {
    key: "smalltalk-bahn",
    title: "Small Talk: Verspätung",
    register: "SMALLTALK",
    speedTag: "FAST",
    ttsScript:
      "Wieder zehn Minutn Verspätung, typisch. Wenn ich mich da immer drauf verlassn müsst, wär ich nie pünktlich, echt ma.",
  },
  {
    key: "kollegen-hilfe",
    title: "Kollegen: Um Hilfe bitten",
    register: "KOLLEGEN",
    speedTag: "NATURAL",
    ttsScript:
      "Haste kurz 'ne Minute? Ich komm hier grad net weiter un dachte, vielleicht haste 'ne Idee, wie ich das lösn kann.",
  },
  {
    key: "amt-oeffnungszeiten",
    title: "Amt: Öffnungszeiten",
    register: "AMT",
    speedTag: "NATURAL",
    ttsScript:
      "Wir ham heut nur bis zwei auf. Wenn Se's net schaffn, müssn Se leider nochma wiederkommn, am bestn gleich morgn früh.",
  },
  {
    key: "arzt-ueberweisung",
    title: "Arztpraxis: Überweisung",
    register: "ARZTPRAXIS",
    speedTag: "NATURAL",
    ttsScript:
      "Für'n Facharzt brauchn Se noch 'ne Überweisung von uns. Die stell ich Ihn schnell aus, dauert nur 'ne Minute.",
  },
];
