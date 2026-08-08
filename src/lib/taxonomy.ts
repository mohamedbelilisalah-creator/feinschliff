// The error taxonomy. Flat enum with a category lookup. Classification from
// the LLM must map to this list or fall back to OTHER — the model is never
// allowed to invent values at runtime (enforced by zod in schemas.ts).

export const ERROR_TYPES = [
  // Grammar
  "ADJECTIVE_ENDING",
  "CASE_SELECTION",
  "VERB_POSITION_V2",
  "VERB_POSITION_FINAL",
  "VERB_CONJUGATION",
  "TENSE_ASPECT",
  "KONJUNKTIV_II",
  "PASSIVE",
  "ARTICLE_GENDER",
  "PLURAL_FORM",
  "PRONOUN",
  "FIXED_VERB_PREPOSITION",
  "CONNECTOR",
  "RELATIVE_CLAUSE",
  "NEGATION",
  "WORD_ORDER_TEKAMOLO",
  "SEPARABLE_PREFIX",
  // Lexis
  "UNKNOWN_WORD",
  "FALSE_FRIEND",
  "WRONG_REGISTER",
  "COLLOCATION",
  "SPELLING",
  // Listening-specific — the differentiator
  "NOT_RECOGNIZED_BY_SOUND",
  "REDUCED_FORM",
  "SPEED_OVERRUN",
  // Production
  "LATENCY",
  "OTHER",
] as const;

export type ErrorType = (typeof ERROR_TYPES)[number];

export type ErrorCategory =
  | "GRAMMAR"
  | "LEXIS"
  | "LISTENING"
  | "PRODUCTION"
  | "OTHER";

export const ERROR_CATEGORY: Record<ErrorType, ErrorCategory> = {
  ADJECTIVE_ENDING: "GRAMMAR",
  CASE_SELECTION: "GRAMMAR",
  VERB_POSITION_V2: "GRAMMAR",
  VERB_POSITION_FINAL: "GRAMMAR",
  VERB_CONJUGATION: "GRAMMAR",
  TENSE_ASPECT: "GRAMMAR",
  KONJUNKTIV_II: "GRAMMAR",
  PASSIVE: "GRAMMAR",
  ARTICLE_GENDER: "GRAMMAR",
  PLURAL_FORM: "GRAMMAR",
  PRONOUN: "GRAMMAR",
  FIXED_VERB_PREPOSITION: "GRAMMAR",
  CONNECTOR: "GRAMMAR",
  RELATIVE_CLAUSE: "GRAMMAR",
  NEGATION: "GRAMMAR",
  WORD_ORDER_TEKAMOLO: "GRAMMAR",
  SEPARABLE_PREFIX: "GRAMMAR",
  UNKNOWN_WORD: "LEXIS",
  FALSE_FRIEND: "LEXIS",
  WRONG_REGISTER: "LEXIS",
  COLLOCATION: "LEXIS",
  SPELLING: "LEXIS",
  NOT_RECOGNIZED_BY_SOUND: "LISTENING",
  REDUCED_FORM: "LISTENING",
  SPEED_OVERRUN: "LISTENING",
  LATENCY: "PRODUCTION",
  OTHER: "OTHER",
};

export const ERROR_TYPE_LABEL: Record<ErrorType, string> = {
  ADJECTIVE_ENDING: "Adjektivendung",
  CASE_SELECTION: "Kasus",
  VERB_POSITION_V2: "Verb: Position 2",
  VERB_POSITION_FINAL: "Verb: Endstellung",
  VERB_CONJUGATION: "Konjugation",
  TENSE_ASPECT: "Tempus",
  KONJUNKTIV_II: "Konjunktiv II",
  PASSIVE: "Passiv",
  ARTICLE_GENDER: "Artikel/Genus",
  PLURAL_FORM: "Plural",
  PRONOUN: "Pronomen",
  FIXED_VERB_PREPOSITION: "Verb + Präposition",
  CONNECTOR: "Konnektor",
  RELATIVE_CLAUSE: "Relativsatz",
  NEGATION: "Negation",
  WORD_ORDER_TEKAMOLO: "TeKaMoLo",
  SEPARABLE_PREFIX: "Trennbares Präfix",
  UNKNOWN_WORD: "Unbekanntes Wort",
  FALSE_FRIEND: "Falscher Freund",
  WRONG_REGISTER: "Falsches Register",
  COLLOCATION: "Kollokation",
  SPELLING: "Rechtschreibung",
  NOT_RECOGNIZED_BY_SOUND: "Klangbild nicht erkannt",
  REDUCED_FORM: "Verschluckte Form",
  SPEED_OVERRUN: "Tempo-Überlauf",
  LATENCY: "Zu langsam",
  OTHER: "Sonstiges",
};

// Listening buckets (subset of the taxonomy used by the Listening Lab
// classifier) and the remedy each routes to.
export const LISTENING_BUCKETS = [
  "UNKNOWN_WORD",
  "NOT_RECOGNIZED_BY_SOUND",
  "REDUCED_FORM",
  "SPEED_OVERRUN",
] as const;
export type ListeningBucket = (typeof LISTENING_BUCKETS)[number];

export const BUCKET_REMEDY: Record<ListeningBucket, string> = {
  UNKNOWN_WORD: "Vokabeldrill",
  NOT_RECOGNIZED_BY_SOUND: "Klangbild-Drill",
  REDUCED_FORM: "Reduktions-Drill",
  SPEED_OVERRUN: "Tempo-Leiter",
};

export const SOURCE_MODULES = [
  "DIAGNOSTIC",
  "LISTENING",
  "WRITING",
  "SPEAKING",
  "DRILL",
] as const;
export type SourceModule = (typeof SOURCE_MODULES)[number];

export const SKILLS = ["LISTENING", "WRITING", "SPEAKING", "READING"] as const;
export type Skill = (typeof SKILLS)[number];

export const ERROR_STATUSES = ["ACTIVE", "RETIRED", "DISMISSED"] as const;
export type ErrorStatus = (typeof ERROR_STATUSES)[number];

export function isErrorType(v: string): v is ErrorType {
  return (ERROR_TYPES as readonly string[]).includes(v);
}

// Coerce an arbitrary model-produced label onto the taxonomy. Never invents.
export function coerceErrorType(v: string | undefined | null): ErrorType {
  if (v && isErrorType(v)) return v;
  return "OTHER";
}

// ─── Drill formats ───────────────────────────────────────────────────────────

export const DRILL_FORMATS = [
  "FILL_ENDING", // adjective endings
  "SUPPLY_PREPOSITION", // fixed verb + preposition (+ case)
  "REORDER_VERB_FINAL", // scrambled subordinate clause
  "POLITE_REWRITE", // Konjunktiv II
  "GENDER_PLURAL", // article + plural
  "EXPAND_REDUCED", // hear/see swallowed form, type full form
  "JOIN_CONNECTOR", // join clauses with a connector
  "NEGATION_CHOICE", // nicht vs kein
  "TYPE_CORRECTION", // generic: retype the corrected form
] as const;
export type DrillFormat = (typeof DRILL_FORMATS)[number];

export function formatForErrorType(t: ErrorType): DrillFormat {
  switch (t) {
    case "ADJECTIVE_ENDING":
      return "FILL_ENDING";
    case "FIXED_VERB_PREPOSITION":
      return "SUPPLY_PREPOSITION";
    case "VERB_POSITION_FINAL":
    case "RELATIVE_CLAUSE":
    case "VERB_POSITION_V2":
    case "WORD_ORDER_TEKAMOLO":
      return "REORDER_VERB_FINAL";
    case "KONJUNKTIV_II":
      return "POLITE_REWRITE";
    case "ARTICLE_GENDER":
    case "PLURAL_FORM":
      return "GENDER_PLURAL";
    case "REDUCED_FORM":
    case "NOT_RECOGNIZED_BY_SOUND":
      return "EXPAND_REDUCED";
    case "CONNECTOR":
      return "JOIN_CONNECTOR";
    case "NEGATION":
      return "NEGATION_CHOICE";
    default:
      return "TYPE_CORRECTION";
  }
}

// Target latency (ms) per drill format. Default 3s per the brief; overridable
// via this table.
export const TARGET_LATENCY_MS: Record<DrillFormat, number> = {
  FILL_ENDING: 3000,
  SUPPLY_PREPOSITION: 3000,
  REORDER_VERB_FINAL: 8000, // reordering takes mechanically longer
  POLITE_REWRITE: 10000,
  GENDER_PLURAL: 3000,
  EXPAND_REDUCED: 5000,
  JOIN_CONNECTOR: 10000,
  NEGATION_CHOICE: 3000,
  TYPE_CORRECTION: 6000,
};
