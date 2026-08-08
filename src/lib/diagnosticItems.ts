// The FIXED diagnostic rubric. Day 1 and Day 14 run against exactly this, so
// progress is measurable. The core design move: the TRANSLATE items are run
// through BOTH the writing channel (type the German) and the speaking channel
// (say it), which yields the written-vs-spoken split per error type — the
// single most useful thing the profile produces.

export interface ClozeItem {
  id: string;
  before: string; // text before the gap
  after: string; // text after the gap
  answer: string;
  errorType: string;
  hint: string; // English/structural hint
}

export interface TranslateItem {
  id: string;
  en: string;
  target: string;
  variants: string[];
  errorType: string;
}

// Reading section: gap-fill, auto-checked. Tagged READING channel.
export const READING_CLOZE: ClozeItem[] = [
  {
    id: "rd-adj-1",
    before: "Ich habe einen",
    after: "Hund. (klein)",
    answer: "kleinen",
    errorType: "ADJECTIVE_ENDING",
    hint: "adjective ending, accusative masculine",
  },
  {
    id: "rd-case-1",
    before: "Ich gehe mit",
    after: "Freund ins Kino. (mein)",
    answer: "meinem",
    errorType: "CASE_SELECTION",
    hint: "after 'mit' → dative",
  },
  {
    id: "rd-prep-1",
    before: "Ich warte",
    after: "den Bus. (preposition)",
    answer: "auf",
    errorType: "FIXED_VERB_PREPOSITION",
    hint: "warten + fixed preposition",
  },
  {
    id: "rd-verbfinal-1",
    before: "Ich bleibe zu Hause, weil ich krank",
    after: ". (sein)",
    answer: "bin",
    errorType: "VERB_POSITION_FINAL",
    hint: "verb-final in weil-clause",
  },
  {
    id: "rd-konj-1",
    before: "",
    after: "Sie mir bitte helfen? (polite: können)",
    answer: "Könnten",
    errorType: "KONJUNKTIV_II",
    hint: "polite Konjunktiv II",
  },
  {
    id: "rd-neg-1",
    before: "Ich habe heute",
    after: "Zeit. (negation of 'Zeit')",
    answer: "keine",
    errorType: "NEGATION",
    hint: "kein vs nicht before a noun",
  },
];

// Translate section: run in BOTH writing and speaking channels. errorTypes
// deliberately overlap READING_CLOZE so the profile can compare channels.
export const TRANSLATE: TranslateItem[] = [
  {
    id: "tr-prep-1",
    en: "I'm waiting for the bus.",
    target: "Ich warte auf den Bus.",
    variants: ["Ich warte auf den Bus"],
    errorType: "FIXED_VERB_PREPOSITION",
  },
  {
    id: "tr-adj-1",
    en: "I have a small dog.",
    target: "Ich habe einen kleinen Hund.",
    variants: ["Ich habe einen kleinen Hund"],
    errorType: "ADJECTIVE_ENDING",
  },
  {
    id: "tr-verbfinal-1",
    en: "I'm staying home because I'm sick.",
    target: "Ich bleibe zu Hause, weil ich krank bin.",
    variants: ["Ich bleibe zu Hause weil ich krank bin"],
    errorType: "VERB_POSITION_FINAL",
  },
  {
    id: "tr-case-1",
    en: "I'm going to the cinema with my friend.",
    target: "Ich gehe mit meinem Freund ins Kino.",
    variants: ["Ich gehe ins Kino mit meinem Freund"],
    errorType: "CASE_SELECTION",
  },
  {
    id: "tr-konj-1",
    en: "Could you help me? (polite)",
    target: "Könnten Sie mir helfen?",
    variants: ["Könnten Sie mir bitte helfen?"],
    errorType: "KONJUNKTIV_II",
  },
  {
    id: "tr-sep-1",
    en: "I get up at seven.",
    target: "Ich stehe um sieben Uhr auf.",
    variants: ["Um sieben Uhr stehe ich auf"],
    errorType: "SEPARABLE_PREFIX",
  },
];

// Listening section uses these seeded clip titles (fetched at runtime). Fixed
// so both diagnostics use the same clips.
export const DIAGNOSTIC_LISTENING_TITLES = [
  "Amt: Termin verschieben",
  "Arztpraxis: Anmeldung",
];

// Writing section uses this seeded task title.
export const DIAGNOSTIC_WRITING_TITLE = "E-Mail: Termin absagen (formell)";

// Section time budgets (seconds), advisory — the diagnostic is ~90 min total.
export const SECTION_BUDGET_SEC = {
  READING: 15 * 60,
  LISTENING: 25 * 60,
  WRITING: 25 * 60,
  SPEAKING: 25 * 60,
};
