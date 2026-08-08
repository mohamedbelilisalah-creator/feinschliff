// ElevenLabs TTS. Server-side only — the key never reaches the client bundle.
// The strategic move (brief §5.2): scripts are written in reduced colloquial
// orthography, so the multilingual model reproduces the swallowed forms that
// are the user's actual weak point. Transcript is perfect by construction.

const ELEVENLABS_BASE = "https://api.elevenlabs.io/v1";
const MODEL = "eleven_multilingual_v2";

export function ttsConfigured(): boolean {
  return Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID);
}

export interface TtsResult {
  ok: boolean;
  audio?: Buffer;
  error?: string;
}

export async function synthesizeGerman(text: string): Promise<TtsResult> {
  const key = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_VOICE_ID;
  if (!key || !voiceId) {
    return { ok: false, error: "ELEVENLABS_API_KEY / ELEVENLABS_VOICE_ID nicht gesetzt." };
  }
  try {
    const res = await fetch(
      `${ELEVENLABS_BASE}/text-to-speech/${voiceId}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": key,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          model_id: MODEL,
          // Slightly lower stability keeps the reduced/colloquial forms from
          // being "cleaned up" into careful citation speech.
          voice_settings: { stability: 0.35, similarity_boost: 0.75 },
        }),
        signal: AbortSignal.timeout(60_000),
      }
    );
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { ok: false, error: `ElevenLabs HTTP ${res.status}: ${body.slice(0, 200)}` };
    }
    const arrayBuf = await res.arrayBuffer();
    return { ok: true, audio: Buffer.from(arrayBuf) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "TTS-Fehler" };
  }
}
