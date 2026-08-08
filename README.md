# Feinschliff

*Der letzte Schliff, die Feinabstimmung.* A training platform for people who
**already speak German** and need to convert shaky B1 into solid, automatic,
exam-passable B1.

It is **not** a course. It is a diagnostic engine plus an error-driven drill
machine wrapped in a 14-day structured path.

## The thesis

Every German app teaches **knowledge**. The target user already has it. What
they lack is **latency** — the gap between knowing the adjective ending and
producing it in under 300 ms under conversational pressure. So:

- **Speed is a first-class metric.** A correct-but-slow answer is a partial
  failure and is recorded as its own state — never a softened pass.
- **The user's own errors are the syllabus.** Nothing is taught that the user
  hasn't demonstrably gotten wrong. The error log is the spine of the app: every
  module writes to it, the 14-day path drains it.

## Stack

- **Next.js** (App Router) + TypeScript strict, **Tailwind**
- **Prisma** — SQLite by default for local dev, Postgres via an env switch
- **LLM** for writing assessment + listening error classification —
  provider-agnostic over the OpenAI-compatible protocol; defaults to **Google
  Gemini** (free tier), swappable to Groq / OpenRouter / Ollama with three env
  vars
- **ElevenLabs** (multilingual) for TTS clip generation — optional
- **Web Speech API** (Chrome) for speech-in
- **Recharts** available for charts

Every external call goes through a server-side route handler — no keys in the
client bundle. API failures degrade gracefully: the user's work is saved
first, graded second, with retry.

## Setup

```bash
npm install
cp .env.example .env.local        # fill in keys (all optional for a first run)
npm run db:push                   # create the SQLite schema
npm run db:seed                   # 20 reduced-orthography clips, tasks, drills
npm run dev                       # http://localhost:3000
```

The app runs with **no keys at all**: the Listening Lab falls back to a
deterministic bucket classifier, drills and the diagnostic are fully offline
(exact-match), and TTS clips remain reviewable as transcripts. Add keys to
unlock LLM grading/classification and synthesized audio.

### LLM provider

Default is Google Gemini's free tier. Get a free key at
<https://aistudio.google.com/apikey> and set `LLM_API_KEY`. To use another
provider, change three vars (see `.env.example`): Groq, OpenRouter, or a fully
local Ollama (no key).

### TTS (optional)

Set `ELEVENLABS_API_KEY` + `ELEVENLABS_VOICE_ID`, then:

```bash
npm run tts:seed     # synthesize audio for the 20 seed clips into public/audio
```

Or generate a single clip on demand from its page in the Listening Lab. Scripts
are written in reduced colloquial orthography (*hamwa, gehn wa, is' doch klar*)
so the voice reproduces the swallowed forms that are the user's real weak point.

### Postgres instead of SQLite

```bash
npm run db:use-postgres           # flips the Prisma provider
# set DATABASE_URL to your Postgres URL in .env.local
npm run db:push && npm run db:seed
```

Deployable to Vercel unmodified (use a hosted Postgres there).

## Modules

- **Diagnose** — four timed sections against a fixed rubric (Day 1 & Day 14).
  The output is a **profile, not a score**: per-error-type accuracy and median
  latency, with the **written-vs-spoken split** surfaced wherever both channels
  have data. Day 1 populates the initial syllabus.
- **Hörlabor (Listening Lab)** — the core module. Transcribe verbatim; a proper
  word-level alignment diff classifies every miss into four buckets
  (`UNKNOWN_WORD`, `NOT_RECOGNIZED_BY_SOUND` — the big one, surfaced loudest —
  `REDUCED_FORM`, `SPEED_OVERRUN`). Trust tiering with a one-tap dismiss for
  phantom errors from non-verbatim transcripts. Speed ladder 0.75/1.0/1.25×.
- **Schreiben (Writing)** — timed B1 tasks, save-first-grade-second, structured
  grade against real B1 descriptors, every correction auto-filed. Register-
  switch drills (du ⇄ Sie).
- **Sprechen (Speaking)** — free speech scored **only** on fluency (WPM,
  hesitations, pauses, type-token ratio, task completion); grammar scoring from
  free speech is **prohibited in code**. Closed drills (known target) are where
  speaking earns grammar data and latency-to-speech-start is the headline.
- **Drills** — rapid-fire from SRS-due errors; latency is the headline; three
  result states (correct-fast / correct-slow / wrong).
- **14-Tage-Pfad** — the scheduler. Degrades gracefully (no broken streaks);
  ends on the Day 1 vs Day 14 delta screen.

## The SRS / retirement rule

An error retires after **3 consecutive correct reviews at or under the target
latency**. Correct-but-slow resets the streak but does **not** grow the
interval — the mechanism that makes speed matter. Implemented as pure functions
in `src/lib/srs.ts` and proven by unit tests before any UI.

## Tests

```bash
npm test        # vitest — SRS rule, alignment, listening classifier, drills,
                # speaking prohibition, profile/split/delta, path structure
```

## Design

See `DESIGN.md`. Direction: a tuner / lab bench / diff viewer — dense, quiet,
data-forward. The aligned diff strip is the signature surface; latency has its
own three-state visual language; German target-language text is set in a mono
face where umlauts and ß are unambiguous and diffs align token-for-token.

## Notes / what I'd change (phase-boundary report)

- The diagnostic's writing and speaking channels use **exact-match translate
  items** rather than free graded production. This is deliberate: it makes the
  written-vs-spoken split clean and per-error-type, and keeps the diagnostic
  fully functional with no API key. Free graded writing still exists as its own
  module; folding a graded free-writing sample into the diagnostic profile
  would enrich it but muddies the per-type comparison.
- Drill formats are generated deterministically from error records (reliable,
  offline). An LLM enrichment path could produce richer single-target stems
  (fill-the-ending, supply-the-preposition) but was left out to keep drills
  dependency-free and fast.
- Single local user (`local-user`), hardcoded ID. Every table already carries
  `userId`, so multi-user is an auth layer, not a schema change.
