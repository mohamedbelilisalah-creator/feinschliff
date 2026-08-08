"use client";

import { useRef, useState } from "react";
import { DiffView, type SerializedDiff } from "@/components/DiffView";

interface ClipData {
  id: string;
  title: string;
  audioUrl: string | null;
  transcriptTrust: string;
  sourceType: string;
  register: string;
  speedTag: string;
}

const TRUST_LABEL: Record<string, string> = {
  VERBATIM: "wortgetreu",
  CLEANED: "bereinigt",
  AUTO_GENERATED: "automatische Untertitel",
};

const SPEED_STEPS = [0.75, 1.0, 1.25];
const REPLAY_LIMIT = 3;

export function Lab({ clip }: { clip: ClipData }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [rate, setRate] = useState(1.0);
  const [replaysUsed, setReplaysUsed] = useState(0);
  const [transcription, setTranscription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [result, setResult] = useState<{
    diff: SerializedDiff;
    trust: string;
    filedErrorIds: string[];
  } | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const replaysLeft = REPLAY_LIMIT - replaysUsed;
  const hasAudio = Boolean(clip.audioUrl);
  const isVerbatim = clip.transcriptTrust === "VERBATIM";

  function play() {
    const el = audioRef.current;
    if (!el) return;
    if (replaysUsed >= REPLAY_LIMIT) return;
    el.playbackRate = rate;
    el.currentTime = 0;
    el.play();
    setReplaysUsed((n) => n + 1);
  }

  function setSpeed(r: number) {
    setRate(r);
    if (audioRef.current) audioRef.current.playbackRate = r;
  }

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/listening/attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clipId: clip.id,
          transcription,
          playbackRate: rate,
          replaysUsed,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(
          data.error ||
            "Analyse fehlgeschlagen. Deine Eingabe wurde gespeichert — bitte erneut versuchen."
        );
      } else {
        setResult({
          diff: data.diff,
          trust: data.trust,
          filedErrorIds: data.filedErrorIds,
        });
      }
    } catch {
      setError("Netzwerkfehler. Bitte erneut versuchen.");
    } finally {
      setSubmitting(false);
    }
  }

  async function dismiss(errorId: string) {
    setBusyId(errorId);
    try {
      const res = await fetch(`/api/errors/${errorId}/dismiss`, {
        method: "POST",
      });
      if (res.ok) setDismissedIds((ids) => [...ids, errorId]);
    } finally {
      setBusyId(null);
    }
  }

  function GenerateAudioButton({ clipId }: { clipId: string }) {
    const [gen, setGen] = useState(false);
    const [genErr, setGenErr] = useState<string | null>(null);
    async function generate() {
      setGen(true);
      setGenErr(null);
      try {
        const res = await fetch("/api/tts/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clipId }),
        });
        const data = await res.json();
        if (data.ok) window.location.reload();
        else setGenErr(data.error || "Konnte Audio nicht erzeugen.");
      } catch {
        setGenErr("Netzwerkfehler.");
      } finally {
        setGen(false);
      }
    }
    return (
      <div className="mt-2">
        <button
          onClick={generate}
          disabled={gen}
          className="border-warn rounded border bg-panel px-2.5 py-1 text-xs text-warn hover:opacity-80 disabled:opacity-50"
        >
          {gen ? "Erzeuge Audio…" : "Audio via ElevenLabs erzeugen"}
        </button>
        {genErr ? <p className="mt-1 text-xs text-fail">{genErr}</p> : null}
      </div>
    );
  }

  // Map classified index → filed error id (parallel arrays by construction).
  const errorIdByIndex: Record<number, string> = {};
  if (result) {
    result.diff.classified.forEach((c, i) => {
      const id = result.filedErrorIds[i];
      if (id) errorIdByIndex[c.index] = id;
    });
  }

  return (
    <div className="space-y-5">
      {/* Player + controls */}
      <div className="border-line rounded border bg-panel p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="bg-signal-soft text-signal rounded px-1.5 py-0.5">
            {clip.register}
          </span>
          <span className="text-ink-faint">·</span>
          <span className="text-ink-faint">Tempo {clip.speedTag}</span>
          <span className="text-ink-faint">·</span>
          <span
            className={
              isVerbatim ? "text-pass" : "text-warn"
            }
          >
            Transkript: {TRUST_LABEL[clip.transcriptTrust] ?? clip.transcriptTrust}
          </span>
        </div>

        {hasAudio ? (
          <>
            <audio ref={audioRef} src={clip.audioUrl!} preload="auto" />
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={play}
                disabled={replaysLeft <= 0}
                className="bg-signal rounded px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
              >
                Abspielen
              </button>
              <span className="tabular text-xs text-ink-soft">
                {replaysLeft} von {REPLAY_LIMIT} Wiedergaben übrig
              </span>
              <div className="ml-auto flex items-center gap-1">
                <span className="mr-1 text-xs text-ink-faint">Tempo-Leiter</span>
                {SPEED_STEPS.map((r) => (
                  <button
                    key={r}
                    onClick={() => setSpeed(r)}
                    className={`tabular rounded px-2 py-1 text-xs ${
                      rate === r
                        ? "bg-ink text-white"
                        : "border-line border bg-panel text-ink-soft"
                    }`}
                  >
                    {r.toFixed(2)}×
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="border-warn rounded border bg-warn-soft px-3 py-2 text-sm text-warn">
            <p>
              Für diesen Clip ist noch keine Audiodatei hinterlegt. Du kannst
              trotzdem üben: transkribiere aus dem Gedächtnis oder von der
              Originalquelle.
            </p>
            {clip.sourceType === "TTS_GENERATED" ? (
              <GenerateAudioButton clipId={clip.id} />
            ) : null}
          </div>
        )}
      </div>

      {/* Transcription */}
      {!result ? (
        <div className="space-y-3">
          <label className="block text-sm font-medium">
            Tippe wortgetreu, was du gehört hast
          </label>
          <textarea
            value={transcription}
            onChange={(e) => setTranscription(e.target.value)}
            rows={4}
            lang="de"
            className="border-line font-target w-full rounded border bg-panel p-3 text-[15px] leading-7 focus:border-signal"
            placeholder="…"
          />
          {error ? (
            <div className="border-fail rounded border bg-fail-soft px-3 py-2 text-sm text-fail">
              {error}
            </div>
          ) : null}
          <button
            onClick={submit}
            disabled={submitting || transcription.trim().length === 0}
            className="bg-signal rounded px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
          >
            {submitting ? "Analysiere…" : "Auswerten"}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Trust header — says so plainly when the reference isn't verbatim */}
          {result.trust !== "VERBATIM" ? (
            <div className="border-warn rounded border bg-warn-soft px-4 py-3 text-sm text-warn">
              Diese Referenz ist <strong>{TRUST_LABEL[result.trust]}</strong>, nicht
              wortgetreu. Automatische oder bereinigte Transkripte lassen Füllwörter
              weg und raten bei Wörtern — jeder markierte Fehler kann ein Artefakt
              sein. Verwirf mit einem Tipp, was die Referenz falsch hatte.
            </div>
          ) : null}

          <div className="tabular text-sm text-ink-soft">
            Wortgenauigkeit {(result.diff.accuracy * 100).toFixed(0)}%
            {!result.diff.usedLLM && result.diff.classified.length > 0 ? (
              <span className="ml-2 text-xs text-ink-faint">
                · regelbasierte Klassifikation (kein LLM konfiguriert)
              </span>
            ) : null}
          </div>

          <DiffView
            diff={result.diff}
            dismiss={
              result.trust !== "VERBATIM"
                ? {
                    errorIdByIndex,
                    dismissedIds,
                    onDismiss: dismiss,
                    busyId,
                  }
                : undefined
            }
          />

          <div className="flex gap-2">
            <button
              onClick={() => {
                setResult(null);
                setTranscription("");
                setReplaysUsed(0);
                setDismissedIds([]);
              }}
              className="border-line rounded border px-4 py-2 text-sm hover:border-signal"
            >
              Nochmal
            </button>
            <a
              href="/listening"
              className="rounded px-4 py-2 text-sm text-ink-soft hover:text-ink"
            >
              Zur Clip-Liste
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
