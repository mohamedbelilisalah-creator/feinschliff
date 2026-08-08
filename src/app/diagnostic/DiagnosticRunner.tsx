"use client";

import { useEffect, useRef, useState } from "react";
import { normalizeSentence } from "@/lib/normalize";
import type { ClozeItem, TranslateItem } from "@/lib/diagnosticItems";

// Minimal Web Speech typings (shared shape with SpeakingClient).
interface RecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult:
    | ((e: {
        resultIndex: number;
        results: { length: number; [i: number]: { 0: { transcript: string }; isFinal: boolean } };
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e: unknown) => void) | null;
}
function recCtor(): (new () => RecLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    webkitSpeechRecognition?: new () => RecLike;
    SpeechRecognition?: new () => RecLike;
  };
  return w.webkitSpeechRecognition ?? w.SpeechRecognition ?? null;
}

type Section = "INTRO" | "READING" | "WRITING" | "SPEAKING" | "DONE";
const ORDER: Section[] = ["INTRO", "READING", "WRITING", "SPEAKING", "DONE"];

const SECTION_LABEL: Record<Section, string> = {
  INTRO: "Start",
  READING: "Lesen",
  WRITING: "Schreiben",
  SPEAKING: "Sprechen",
  DONE: "Profil",
};

export function DiagnosticRunner({
  kind,
  cloze,
  translate,
}: {
  kind: "DAY1" | "DAY14";
  cloze: ClozeItem[];
  translate: TranslateItem[];
}) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [flagged, setFlagged] = useState(false);
  const [section, setSection] = useState<Section>("INTRO");
  const [starting, setStarting] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  useEffect(() => setSpeechSupported(recCtor() !== null), []);

  async function start() {
    setStarting(true);
    try {
      const res = await fetch("/api/diagnostic/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind }),
      });
      const data = await res.json();
      if (data.ok) {
        setSessionId(data.sessionId);
        setFlagged(data.flaggedResumed);
        setSection("READING");
      }
    } finally {
      setStarting(false);
    }
  }

  async function record(r: {
    section: string;
    channel: "READING" | "WRITING" | "SPEAKING";
    errorType: string;
    itemId: string;
    correct: boolean;
    latencyMs: number | null;
    produced: string;
    expected: string;
    context: string;
  }) {
    if (!sessionId) return;
    await fetch("/api/diagnostic/record", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, ...r }),
    });
  }

  function nextSection() {
    const i = ORDER.indexOf(section);
    setSection(ORDER[Math.min(i + 1, ORDER.length - 1)]);
  }

  async function finish() {
    if (sessionId) {
      await fetch("/api/diagnostic/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, kind }),
      });
    }
    setSection("DONE");
  }

  return (
    <div className="space-y-5">
      {/* Section progress */}
      {section !== "INTRO" ? (
        <div className="flex items-center gap-1 text-xs">
          {ORDER.slice(1).map((s) => (
            <span
              key={s}
              className={`rounded px-2 py-1 ${
                s === section
                  ? "bg-signal text-white"
                  : ORDER.indexOf(s) < ORDER.indexOf(section)
                    ? "bg-pass-soft text-pass"
                    : "border-line border bg-panel text-ink-faint"
              }`}
            >
              {SECTION_LABEL[s]}
            </span>
          ))}
        </div>
      ) : null}

      {flagged ? (
        <div className="border-warn rounded border bg-warn-soft px-4 py-2 text-xs text-warn">
          Diese Diagnose wurde unterbrochen und fortgesetzt. Aufgeteilte
          Sitzungen verfälschen die Basislinie — das Ergebnis ist entsprechend
          markiert.
        </div>
      ) : null}

      {section === "INTRO" ? (
        <div className="border-line rounded border bg-panel p-5">
          <p className="mb-3 text-sm text-ink-soft">
            Vier Abschnitte (Lesen, Hören, Schreiben, Sprechen), etwa 90 Minuten
            in einer Sitzung. Aufteilen verfälscht die Basislinie — plane die
            Zeit ein. Dieselben Aufgaben laufen an Tag 14 erneut, damit der
            Fortschritt messbar ist.
          </p>
          <p className="mb-3 text-xs text-ink-faint">
            Hinweis: Der Hör-Abschnitt läuft separat im Hörlabor (verlinkt am
            Ende). Lesen/Schreiben/Sprechen hier erzeugen das Profil mit dem
            Schriftlich-vs-mündlich-Vergleich.
          </p>
          <button
            onClick={start}
            disabled={starting}
            className="bg-signal rounded px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            {starting ? "Starte…" : `Diagnose starten (${kind})`}
          </button>
        </div>
      ) : null}

      {section === "READING" ? (
        <ClozeSection
          items={cloze}
          onItem={(item, produced, correct) =>
            record({
              section: "READING",
              channel: "READING",
              errorType: item.errorType,
              itemId: item.id,
              correct,
              latencyMs: null,
              produced,
              expected: item.answer,
              context: `${item.before} ___ ${item.after}`,
            })
          }
          onDone={nextSection}
        />
      ) : null}

      {section === "WRITING" ? (
        <TranslateSection
          key="writing"
          channel="WRITING"
          items={translate}
          onItem={(item, produced, correct, latencyMs) =>
            record({
              section: "WRITING",
              channel: "WRITING",
              errorType: item.errorType,
              itemId: item.id,
              correct,
              latencyMs,
              produced,
              expected: item.target,
              context: item.en,
            })
          }
          onDone={nextSection}
        />
      ) : null}

      {section === "SPEAKING" ? (
        speechSupported ? (
          <SpeakTranslateSection
            items={translate}
            onItem={(item, produced, correct, latencyMs) =>
              record({
                section: "SPEAKING",
                channel: "SPEAKING",
                errorType: item.errorType,
                itemId: item.id,
                correct,
                latencyMs,
                produced,
                expected: item.target,
                context: item.en,
              })
            }
            onDone={finish}
          />
        ) : (
          <div className="space-y-3">
            <div className="border-warn rounded border bg-warn-soft px-4 py-3 text-sm text-warn">
              Der Sprech-Abschnitt braucht Chrome (Web Speech API). Ohne ihn
              fehlt die mündliche Seite des Vergleichs. Du kannst die Diagnose
              trotzdem abschließen (als Teil-Basislinie markiert).
            </div>
            <button
              onClick={finish}
              className="bg-signal rounded px-4 py-2 text-sm font-medium text-white"
            >
              Ohne Sprechen abschließen
            </button>
          </div>
        )
      ) : null}

      {section === "DONE" ? (
        <div className="border-line rounded border bg-panel p-6 text-center">
          <div className="text-lg font-semibold">Diagnose abgeschlossen</div>
          <p className="mt-1 text-sm text-ink-soft">
            Dein Profil und der Lehrplan sind erstellt.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <a
              href="/listening"
              className="border-line rounded border px-4 py-2 text-sm hover:border-signal"
            >
              Hör-Abschnitt im Hörlabor
            </a>
            <a
              href="/path"
              className="bg-signal rounded px-4 py-2 text-sm font-medium text-white"
            >
              Zum 14-Tage-Pfad
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ── Reading cloze ────────────────────────────────────────────────────────────
function ClozeSection({
  items,
  onItem,
  onDone,
}: {
  items: ClozeItem[];
  onItem: (item: ClozeItem, produced: string, correct: boolean) => void;
  onDone: () => void;
}) {
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState("");
  const [checked, setChecked] = useState<boolean | null>(null);
  const item = items[i];

  function check() {
    const correct = normalizeSentence(answer) === normalizeSentence(item.answer);
    setChecked(correct);
    onItem(item, answer, correct);
  }
  function next() {
    if (i + 1 >= items.length) return onDone();
    setI(i + 1);
    setAnswer("");
    setChecked(null);
  }

  return (
    <div className="border-line rounded border bg-panel p-5">
      <div className="mb-1 text-xs uppercase tracking-wide text-ink-faint">
        Lesen — Lücke füllen ({i + 1}/{items.length})
      </div>
      <p className="font-target mb-1 text-[15px] leading-8" lang="de">
        {item.before} <span className="text-signal">[ ___ ]</span> {item.after}
      </p>
      <p className="mb-3 text-xs text-ink-faint">{item.hint}</p>
      {checked === null ? (
        <div className="flex gap-2">
          <input
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && answer.trim() && check()}
            lang="de"
            autoFocus
            className="border-line font-target flex-1 rounded border px-2.5 py-1.5 text-sm focus:border-signal"
          />
          <button
            onClick={check}
            disabled={!answer.trim()}
            className="bg-signal rounded px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
          >
            Prüfen
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="font-target text-sm" lang="de">
            {checked ? (
              <span className="text-pass">✓ {item.answer}</span>
            ) : (
              <>
                <span className="text-fail line-through">{answer || "∅"}</span>
                <span className="mx-2 text-ink-faint">→</span>
                <span className="text-pass">{item.answer}</span>
              </>
            )}
          </div>
          <button
            onClick={next}
            className="bg-ink rounded px-3 py-1.5 text-sm font-medium text-white"
          >
            {i + 1 >= items.length ? "Weiter zum Schreiben" : "Nächste"}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Writing translate (type the German) ──────────────────────────────────────
function TranslateSection({
  items,
  onItem,
  onDone,
  channel,
}: {
  items: TranslateItem[];
  onItem: (
    item: TranslateItem,
    produced: string,
    correct: boolean,
    latencyMs: number
  ) => void;
  onDone: () => void;
  channel: "WRITING";
}) {
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState("");
  const [checked, setChecked] = useState<boolean | null>(null);
  const startRef = useRef<number>(Date.now());
  const item = items[i];

  useEffect(() => {
    startRef.current = Date.now();
  }, [i]);

  function accepted(produced: string): boolean {
    const n = normalizeSentence(produced);
    if (n === normalizeSentence(item.target)) return true;
    return item.variants.some((v) => normalizeSentence(v) === n);
  }
  function check() {
    const correct = accepted(answer);
    setChecked(correct);
    onItem(item, answer, correct, Date.now() - startRef.current);
  }
  function next() {
    if (i + 1 >= items.length) return onDone();
    setI(i + 1);
    setAnswer("");
    setChecked(null);
  }

  return (
    <div className="border-line rounded border bg-panel p-5">
      <div className="mb-2 text-xs uppercase tracking-wide text-ink-faint">
        Schreiben — auf Deutsch tippen ({i + 1}/{items.length})
      </div>
      <p className="mb-3 text-sm" lang="en">
        {item.en}
      </p>
      {checked === null ? (
        <div className="flex gap-2">
          <input
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && answer.trim() && check()}
            lang="de"
            autoFocus
            className="border-line font-target flex-1 rounded border px-2.5 py-1.5 text-sm focus:border-signal"
          />
          <button
            onClick={check}
            disabled={!answer.trim()}
            className="bg-signal rounded px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
          >
            Prüfen
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="font-target text-sm" lang="de">
            {checked ? (
              <span className="text-pass">✓ {item.target}</span>
            ) : (
              <>
                <span className="text-fail line-through">{answer || "∅"}</span>
                <span className="mx-2 text-ink-faint">→</span>
                <span className="text-pass">{item.target}</span>
              </>
            )}
          </div>
          <button
            onClick={next}
            className="bg-ink rounded px-3 py-1.5 text-sm font-medium text-white"
          >
            {i + 1 >= items.length ? "Weiter zum Sprechen" : "Nächste"}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Speaking translate (say the German) — latency measured, grammar legit ─────
function SpeakTranslateSection({
  items,
  onItem,
  onDone,
}: {
  items: TranslateItem[];
  onItem: (
    item: TranslateItem,
    produced: string,
    correct: boolean,
    latencyMs: number
  ) => void;
  onDone: () => void;
}) {
  const [i, setI] = useState(0);
  const [recognized, setRecognized] = useState("");
  const [listening, setListening] = useState(false);
  const [checked, setChecked] = useState<boolean | null>(null);
  const recRef = useRef<RecLike | null>(null);
  const shownRef = useRef<number>(Date.now());
  const speechStartRef = useRef<number | null>(null);
  const finalRef = useRef<string>("");
  const item = items[i];

  useEffect(() => {
    shownRef.current = Date.now();
    speechStartRef.current = null;
  }, [i]);

  function accepted(produced: string): boolean {
    const n = normalizeSentence(produced);
    if (n === normalizeSentence(item.target)) return true;
    return item.variants.some((v) => normalizeSentence(v) === n);
  }

  function begin() {
    const Ctor = recCtor();
    if (!Ctor) return;
    setRecognized("");
    finalRef.current = "";
    speechStartRef.current = null;
    const rec = new Ctor();
    rec.lang = "de-DE";
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      if (speechStartRef.current === null) speechStartRef.current = Date.now();
      let interim = "";
      for (let k = e.resultIndex; k < e.results.length; k++) {
        const r = e.results[k];
        if (r.isFinal) finalRef.current += r[0].transcript + " ";
        else interim += r[0].transcript;
      }
      setRecognized((finalRef.current + interim).trim());
    };
    rec.onend = () => {
      setListening(false);
      const produced = (finalRef.current || "").trim();
      if (!produced) return;
      const correct = accepted(produced);
      const latency =
        (speechStartRef.current ?? Date.now()) - shownRef.current;
      setChecked(correct);
      onItem(item, produced, correct, latency);
    };
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  }

  function next() {
    if (i + 1 >= items.length) return onDone();
    setI(i + 1);
    setRecognized("");
    setChecked(null);
  }

  return (
    <div className="border-line rounded border bg-panel p-5">
      <div className="mb-2 text-xs uppercase tracking-wide text-ink-faint">
        Sprechen — auf Deutsch sagen ({i + 1}/{items.length})
      </div>
      <p className="mb-3 text-sm" lang="en">
        {item.en}
      </p>
      {recognized ? (
        <p className="font-target mb-2 text-sm text-ink-soft" lang="de">
          {recognized}
        </p>
      ) : null}
      {checked !== null ? (
        <div className="font-target mb-2 text-sm" lang="de">
          {checked ? (
            <span className="text-pass">✓ {item.target}</span>
          ) : (
            <>
              <span className="text-fail">{recognized}</span>
              <span className="mx-2 text-ink-faint">→</span>
              <span className="text-pass">{item.target}</span>
            </>
          )}
        </div>
      ) : null}
      <div className="flex gap-2">
        {checked === null ? (
          <button
            onClick={begin}
            disabled={listening}
            className="bg-signal rounded px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
          >
            {listening ? "🎙 Hört zu…" : "🎙 Sagen"}
          </button>
        ) : (
          <button
            onClick={next}
            className="bg-ink rounded px-3 py-1.5 text-sm font-medium text-white"
          >
            {i + 1 >= items.length ? "Abschließen" : "Nächste"}
          </button>
        )}
      </div>
    </div>
  );
}
