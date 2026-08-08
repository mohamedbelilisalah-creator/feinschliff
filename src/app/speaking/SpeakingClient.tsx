"use client";

import { useEffect, useRef, useState } from "react";
import { ResultChip } from "@/components/ResultChip";

// Minimal Web Speech API typings (not in the standard TS lib).
interface SpeechRecognitionResultLike {
  0: { transcript: string };
  isFinal: boolean;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: { length: number; [i: number]: SpeechRecognitionResultLike };
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    SpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.webkitSpeechRecognition ?? w.SpeechRecognition ?? null;
}

interface ClosedItem {
  id: string;
  prompt: string;
  errorType: string;
}
interface FreePrompt {
  text: string;
  requiredPoints: string[];
}

const CLOSED_TARGET_MS = 3000;

export function SpeakingClient({
  closedItems,
  freePrompts,
}: {
  closedItems: ClosedItem[];
  freePrompts: FreePrompt[];
}) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [mode, setMode] = useState<"FREE" | "CLOSED">("FREE");

  useEffect(() => {
    setSupported(getRecognitionCtor() !== null);
  }, []);

  if (supported === null) {
    return <div className="text-sm text-ink-soft">Prüfe Browser…</div>;
  }

  if (!supported) {
    return (
      <div className="border-warn rounded border bg-warn-soft px-4 py-4 text-sm text-warn">
        <p className="font-medium">Spracherkennung nicht verfügbar.</p>
        <p className="mt-1">
          Das Sprechmodul nutzt die Web Speech API und funktioniert nur in
          Chrome (Desktop). Öffne diese Seite in Chrome, um zu üben. Die anderen
          Module funktionieren überall.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-1">
        {(["FREE", "CLOSED"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded px-3 py-1.5 text-sm ${
              mode === m
                ? "bg-signal text-white"
                : "border-line border bg-panel text-ink-soft hover:text-ink"
            }`}
          >
            {m === "FREE" ? "Freies Sprechen" : "Geschlossene Drills"}
          </button>
        ))}
      </div>

      {mode === "FREE" ? (
        <FreeMode prompts={freePrompts} />
      ) : (
        <ClosedMode items={closedItems} />
      )}
    </div>
  );
}

// ─── Free speech: fluency metrics only, NO grammar scoring ───────────────────
function FreeMode({ prompts }: { prompts: FreePrompt[] }) {
  const [promptIdx, setPromptIdx] = useState(0);
  const prompt = prompts[promptIdx];
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<{
    wpm: number;
    hesitationCount: number;
    pauseMsTotal: number;
    typeTokenRatio: number;
    taskCompletionRatio: number;
    coveredPoints: string[];
    requiredPoints: string[];
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startRef = useRef<number>(0);
  const interimTs = useRef<number[]>([]);
  const finalRef = useRef<string>("");

  async function start() {
    setErr(null);
    setMetrics(null);
    setTranscript("");
    finalRef.current = "";
    interimTs.current = [];
    setAudioUrl(null);

    const Ctor = getRecognitionCtor();
    if (!Ctor) return;

    // Local-only audio capture for self playback. Never uploaded anywhere.
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      mediaRef.current = mr;
    } catch {
      // mic denied — recognition can still run without local playback
    }

    const rec = new Ctor();
    rec.lang = "de-DE";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      interimTs.current.push(Date.now() - startRef.current);
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalRef.current += r[0].transcript + " ";
        else interim += r[0].transcript;
      }
      setTranscript((finalRef.current + interim).trim());
    };
    rec.onerror = () => {};
    rec.onend = () => {};
    recRef.current = rec;
    startRef.current = Date.now();
    rec.start();
    setRecording(true);
  }

  async function stop() {
    setRecording(false);
    const durationMs = Date.now() - startRef.current;
    recRef.current?.stop();
    mediaRef.current?.stop();
    const finalTranscript = (finalRef.current || transcript).trim();
    setTranscript(finalTranscript);

    setBusy(true);
    try {
      const res = await fetch("/api/speaking/free", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promptText: prompt.text,
          transcript: finalTranscript,
          durationMs,
          interimTimestamps: interimTs.current,
          requiredPoints: prompt.requiredPoints,
        }),
      });
      const data = await res.json();
      if (data.ok) setMetrics(data.metrics);
      else setErr(data.error || "Konnte Metriken nicht speichern.");
    } catch {
      setErr("Netzwerkfehler.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="border-line rounded border bg-panel p-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs uppercase tracking-wide text-ink-faint">
            Sprechimpuls
          </span>
          <button
            onClick={() => {
              setPromptIdx((i) => (i + 1) % prompts.length);
              setMetrics(null);
              setTranscript("");
              setAudioUrl(null);
            }}
            className="text-xs text-signal hover:underline"
          >
            anderer Impuls
          </button>
        </div>
        <p className="text-sm leading-6" lang="de">
          {prompt.text}
        </p>
        <p className="mt-2 text-xs text-ink-faint">
          Freies Sprechen wird nur auf Flüssigkeit gemessen (Tempo, Pausen,
          Wortschatzbreite, Themenabdeckung) — <strong>nie auf Grammatik</strong>,
          weil die Erkennung Grammatik automatisch korrigiert.
        </p>
      </div>

      <div className="flex items-center gap-3">
        {!recording ? (
          <button
            onClick={start}
            className="bg-signal rounded px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Aufnahme starten
          </button>
        ) : (
          <button
            onClick={stop}
            className="bg-fail rounded px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            ■ Stoppen &amp; auswerten
          </button>
        )}
        {recording ? (
          <span className="tabular text-xs text-fail">● Aufnahme läuft…</span>
        ) : null}
        {busy ? <span className="text-xs text-ink-soft">Werte aus…</span> : null}
      </div>

      {transcript ? (
        <div className="border-line rounded border bg-panel p-4">
          <div className="mb-1 text-xs uppercase tracking-wide text-ink-faint">
            Erkennung (kann glätten — nicht wortgetreu)
          </div>
          <p className="font-target text-sm leading-7" lang="de">
            {transcript}
          </p>
        </div>
      ) : null}

      {audioUrl ? (
        <div className="text-sm">
          <div className="mb-1 text-xs text-ink-faint">
            Deine Aufnahme (nur lokal — wird nirgends hochgeladen)
          </div>
          <audio controls src={audioUrl} className="w-full" />
        </div>
      ) : null}

      {err ? <p className="text-sm text-fail">{err}</p> : null}

      {metrics ? (
        <div className="border-line rounded border bg-panel p-5">
          <h3 className="mb-3 text-sm font-semibold">Flüssigkeit</h3>
          <div className="tabular grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <Metric label="Wörter/Min" value={metrics.wpm.toString()} />
            <Metric label="Zögern" value={metrics.hesitationCount.toString()} />
            <Metric
              label="Pausen"
              value={`${(metrics.pauseMsTotal / 1000).toFixed(1)}s`}
            />
            <Metric
              label="Wortvielfalt"
              value={metrics.typeTokenRatio.toFixed(2)}
            />
          </div>
          <div className="mt-3 text-sm text-ink-soft">
            Themenabdeckung: {metrics.coveredPoints.length}/
            {metrics.requiredPoints.length} Punkte
            {metrics.requiredPoints.length > 0 ? (
              <span className="ml-1 text-xs text-ink-faint">
                ({metrics.requiredPoints
                  .map(
                    (p) =>
                      `${metrics.coveredPoints.includes(p) ? "✓" : "✕"} ${p}`
                  )
                  .join(", ")})
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-lg font-semibold">{value}</div>
      <div className="text-xs text-ink-faint">{label}</div>
    </div>
  );
}

// ─── Closed drills: latency headline, grammar scoring legitimate ─────────────
function ClosedMode({ items }: { items: ClosedItem[] }) {
  const [idx, setIdx] = useState(0);
  const item = items[idx];
  const [listening, setListening] = useState(false);
  const [recognized, setRecognized] = useState("");
  const [result, setResult] = useState<{
    correct: boolean;
    expected: string;
    latencyMs: number;
  } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const promptShownRef = useRef<number>(0);
  const speechStartRef = useRef<number | null>(null);
  const finalRef = useRef<string>("");

  if (!item) {
    return <div className="text-sm text-ink-soft">Keine Drill-Items geladen.</div>;
  }

  function begin() {
    setErr(null);
    setResult(null);
    setRecognized("");
    finalRef.current = "";
    speechStartRef.current = null;
    promptShownRef.current = Date.now();

    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "de-DE";
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      // Latency = prompt shown → first recognized token (speech start).
      if (speechStartRef.current === null) {
        speechStartRef.current = Date.now();
      }
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalRef.current += r[0].transcript + " ";
        else interim += r[0].transcript;
      }
      setRecognized((finalRef.current + interim).trim());
    };
    rec.onend = () => {
      setListening(false);
      finish();
    };
    rec.onerror = () => {
      setListening(false);
    };
    recRef.current = rec;
    rec.start();
    setListening(true);
  }

  async function finish() {
    const recognizedText = (finalRef.current || recognized).trim();
    if (!recognizedText) {
      setErr("Nichts erkannt — bitte erneut versuchen.");
      return;
    }
    const latencyMs =
      speechStartRef.current != null
        ? speechStartRef.current - promptShownRef.current
        : Date.now() - promptShownRef.current;
    try {
      const res = await fetch("/api/speaking/closed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: item.id,
          recognizedText,
          latencyMs,
          targetMs: CLOSED_TARGET_MS,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setResult({
          correct: data.correct,
          expected: data.expected,
          latencyMs,
        });
      } else {
        setErr(data.error || "Fehler.");
      }
    } catch {
      setErr("Netzwerkfehler.");
    }
  }

  function stopManually() {
    recRef.current?.stop();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-ink-soft">
        <span className="tabular">
          {idx + 1} / {items.length}
        </span>
        <span className="text-ink-faint">
          Kennzahl: Latenz bis Sprechbeginn (Ziel{" "}
          {(CLOSED_TARGET_MS / 1000).toFixed(0)}s)
        </span>
      </div>

      <div className="border-line rounded border bg-panel p-5">
        <p className="text-sm" lang="de">
          {item.prompt}
        </p>

        {result ? (
          <div className="mt-3 space-y-2">
            <ResultChip
              state={
                !result.correct
                  ? "WRONG"
                  : result.latencyMs <= CLOSED_TARGET_MS
                    ? "CORRECT_FAST"
                    : "CORRECT_SLOW"
              }
              latencyMs={result.latencyMs}
              targetMs={CLOSED_TARGET_MS}
            />
            <div className="font-target text-sm" lang="de">
              {result.correct ? (
                <span className="text-pass">✓ {result.expected}</span>
              ) : (
                <>
                  <span className="text-ink-soft">Erkannt: </span>
                  <span className="text-fail">{recognized}</span>
                  <span className="mx-2 text-ink-faint">→</span>
                  <span className="text-pass">{result.expected}</span>
                </>
              )}
            </div>
          </div>
        ) : recognized ? (
          <div className="font-target mt-3 text-sm text-ink-soft" lang="de">
            {recognized}
          </div>
        ) : null}
      </div>

      {err ? <p className="text-sm text-fail">{err}</p> : null}

      <div className="flex gap-2">
        {!listening && !result ? (
          <button
            onClick={begin}
            className="bg-signal rounded px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            🎙 Sprechen (dann Antwort sagen)
          </button>
        ) : null}
        {listening ? (
          <button
            onClick={stopManually}
            className="bg-fail rounded px-4 py-2 text-sm font-medium text-white"
          >
            ■ Fertig
          </button>
        ) : null}
        {result ? (
          <button
            onClick={() => {
              setResult(null);
              setRecognized("");
              setIdx((i) => (i + 1) % items.length);
            }}
            className="bg-ink rounded px-4 py-2 text-sm font-medium text-white"
          >
            Weiter
          </button>
        ) : null}
      </div>
    </div>
  );
}
