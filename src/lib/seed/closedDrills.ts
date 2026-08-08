// Closed speaking drill items: one known target answer each (brief §5.4).
// These are the ONLY place speaking earns grammar data, because the target is
// exact-matchable. Variants list accepted equivalents.

export interface ClosedDrillSeed {
  key: string;
  prompt: string;
  target: string;
  variants: string[];
  errorType: string;
}

export const CLOSED_DRILL_SEEDS: ClosedDrillSeed[] = [
  {
    key: "warten-auf-bus",
    prompt: "Sag auf Deutsch: I'm waiting for the bus.",
    target: "Ich warte auf den Bus.",
    variants: ["Ich warte auf den Bus"],
    errorType: "FIXED_VERB_PREPOSITION",
  },
  {
    key: "freuen-auf",
    prompt: "Sag auf Deutsch: I'm looking forward to the weekend.",
    target: "Ich freue mich auf das Wochenende.",
    variants: ["Ich freue mich auf das Wochenende", "Ich freue mich aufs Wochenende"],
    errorType: "FIXED_VERB_PREPOSITION",
  },
  {
    key: "denken-an",
    prompt: "Sag auf Deutsch: I often think about my family.",
    target: "Ich denke oft an meine Familie.",
    variants: ["Ich denke oft an meine Familie"],
    errorType: "FIXED_VERB_PREPOSITION",
  },
  {
    key: "weil-verb-final",
    prompt:
      "Sag auf Deutsch: I'm staying home because I'm sick. (Beginne mit „Ich bleibe zu Hause, weil …“)",
    target: "Ich bleibe zu Hause, weil ich krank bin.",
    variants: ["Ich bleibe zu Hause weil ich krank bin"],
    errorType: "VERB_POSITION_FINAL",
  },
  {
    key: "dativ-mit",
    prompt: "Sag auf Deutsch: I'm going to the cinema with my friend.",
    target: "Ich gehe mit meinem Freund ins Kino.",
    variants: [
      "Ich gehe mit meinem Freund ins Kino",
      "Ich gehe ins Kino mit meinem Freund",
    ],
    errorType: "CASE_SELECTION",
  },
  {
    key: "akkusativ-haben",
    prompt: "Sag auf Deutsch: I have a small dog.",
    target: "Ich habe einen kleinen Hund.",
    variants: ["Ich habe einen kleinen Hund"],
    errorType: "ADJECTIVE_ENDING",
  },
  {
    key: "perfekt-machen",
    prompt: "Sag auf Deutsch: Yesterday I did my homework.",
    target: "Gestern habe ich meine Hausaufgaben gemacht.",
    variants: [
      "Gestern habe ich meine Hausaufgaben gemacht",
      "Ich habe gestern meine Hausaufgaben gemacht",
    ],
    errorType: "TENSE_ASPECT",
  },
  {
    key: "konjunktiv-hoeflich",
    prompt: "Sag höflich auf Deutsch: Could you help me? (mit „könnten“)",
    target: "Könnten Sie mir helfen?",
    variants: ["Könnten Sie mir helfen", "Könnten Sie mir bitte helfen?"],
    errorType: "KONJUNKTIV_II",
  },
  {
    key: "trennbar-aufstehen",
    prompt: "Sag auf Deutsch: I get up at seven o'clock.",
    target: "Ich stehe um sieben Uhr auf.",
    variants: ["Ich stehe um sieben Uhr auf", "Um sieben Uhr stehe ich auf"],
    errorType: "SEPARABLE_PREFIX",
  },
  {
    key: "negation-kein",
    prompt: "Sag auf Deutsch: I have no time today.",
    target: "Ich habe heute keine Zeit.",
    variants: ["Ich habe heute keine Zeit", "Heute habe ich keine Zeit"],
    errorType: "NEGATION",
  },
];
