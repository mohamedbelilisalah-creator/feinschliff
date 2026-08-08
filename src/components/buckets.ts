import type { ListeningBucket } from "@/lib/taxonomy";

// Bucket → visual treatment. NOT_RECOGNIZED_BY_SOUND is the loudest by design:
// it is the product's core insight and virtually no competing app surfaces it.
export const BUCKET_STYLE: Record<
  ListeningBucket,
  { label: string; text: string; bg: string; underline: string; loud?: boolean }
> = {
  UNKNOWN_WORD: {
    label: "Unbekannt",
    text: "text-bucket-unknown",
    bg: "bg-bucket-unknownSoft",
    underline: "decoration-bucket-unknown",
  },
  NOT_RECOGNIZED_BY_SOUND: {
    label: "Klangbild nicht erkannt",
    text: "text-bucket-sound",
    bg: "bg-bucket-soundSoft",
    underline: "decoration-bucket-sound",
    loud: true,
  },
  REDUCED_FORM: {
    label: "Verschluckt",
    text: "text-bucket-reduced",
    bg: "bg-bucket-reducedSoft",
    underline: "decoration-bucket-reduced",
  },
  SPEED_OVERRUN: {
    label: "Tempo-Überlauf",
    text: "text-bucket-speed",
    bg: "bg-bucket-speedSoft",
    underline: "decoration-bucket-speed",
  },
};
