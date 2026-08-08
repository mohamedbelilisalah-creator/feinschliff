"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// BYO clip (primary source): paste a URL or a local audio path, plus a
// transcript, and set the trust honestly. The trust choice is the whole point
// of the tiering — a bad reference generates phantom errors, so the user
// declares how much to trust it.
export function AddClip() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [transcript, setTranscript] = useState("");
  const [trust, setTrust] = useState("VERBATIM");
  const [register, setRegister] = useState("OTHER");
  const [speedTag, setSpeedTag] = useState("NATURAL");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/listening/clip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          audioUrl: audioUrl || null,
          transcript,
          transcriptTrust: trust,
          register,
          speedTag,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Konnte den Clip nicht speichern.");
      } else {
        setOpen(false);
        setTitle("");
        setAudioUrl("");
        setTranscript("");
        router.refresh();
      }
    } catch {
      setError("Netzwerkfehler.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className="mb-4">
        <button
          onClick={() => setOpen(true)}
          className="border-line rounded border bg-panel px-3 py-2 text-sm text-ink-soft hover:border-signal hover:text-ink"
        >
          + Eigenen Clip hinzufügen (URL/Datei + Transkript)
        </button>
      </div>
    );
  }

  return (
    <div className="border-line mb-4 rounded border bg-panel p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-ink-soft">Titel</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="border-line w-full rounded border px-2 py-1.5"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-ink-soft">
            Audio-URL oder Pfad (optional)
          </span>
          <input
            value={audioUrl}
            onChange={(e) => setAudioUrl(e.target.value)}
            placeholder="https://… oder /audio/…"
            className="border-line font-target w-full rounded border px-2 py-1.5 text-xs"
          />
        </label>
      </div>

      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-ink-soft">
          Transkript (wortgetreu tippen für beste Auswertung)
        </span>
        <textarea
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          rows={3}
          lang="de"
          className="border-line font-target w-full rounded border px-2 py-1.5 text-sm"
        />
      </label>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="text-sm">
          <span className="mb-1 block text-ink-soft">Vertrauen</span>
          <select
            value={trust}
            onChange={(e) => setTrust(e.target.value)}
            className="border-line w-full rounded border px-2 py-1.5"
          >
            <option value="VERBATIM">wortgetreu (selbst getippt / .srt)</option>
            <option value="CLEANED">bereinigt (veröffentlicht)</option>
            <option value="AUTO_GENERATED">automatische Untertitel</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-ink-soft">Register</span>
          <select
            value={register}
            onChange={(e) => setRegister(e.target.value)}
            className="border-line w-full rounded border px-2 py-1.5"
          >
            {["AMT", "ARZTPRAXIS", "KOLLEGEN", "SMALLTALK", "TELEFONAT", "OTHER"].map(
              (r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              )
            )}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-ink-soft">Tempo</span>
          <select
            value={speedTag}
            onChange={(e) => setSpeedTag(e.target.value)}
            className="border-line w-full rounded border px-2 py-1.5"
          >
            {["SLOW", "NATURAL", "FAST"].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

      {trust !== "VERBATIM" ? (
        <p className="mt-2 text-xs text-warn">
          Nicht-wortgetreue Transkripte erzeugen Phantomfehler. Diese sind
          nachher einzeln verwerfbar.
        </p>
      ) : null}

      {error ? <p className="mt-2 text-sm text-fail">{error}</p> : null}

      <div className="mt-3 flex gap-2">
        <button
          onClick={submit}
          disabled={busy || !title || !transcript}
          className="bg-signal rounded px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
        >
          {busy ? "Speichere…" : "Speichern"}
        </button>
        <button
          onClick={() => setOpen(false)}
          className="rounded px-3 py-1.5 text-sm text-ink-soft"
        >
          Abbrechen
        </button>
      </div>
    </div>
  );
}
