import { z } from "zod";

// Provider-agnostic LLM layer. Every model call in the app (listening-bucket
// classification + writing grading) funnels through structuredCall(), so the
// provider is swappable from one place.
//
// Default: Google Gemini via its OpenAI-compatible endpoint (free tier). Any
// provider that speaks the OpenAI /chat/completions protocol works by changing
// three env vars — Groq, OpenRouter, Ollama (local), Together, DeepSeek, etc.:
//
//   LLM_BASE_URL   e.g. https://generativelanguage.googleapis.com/v1beta/openai
//                  Groq:       https://api.groq.com/openai/v1
//                  OpenRouter: https://openrouter.ai/api/v1
//                  Ollama:     http://localhost:11434/v1   (no key needed)
//   LLM_API_KEY    free key from the provider (empty for local Ollama)
//   LLM_MODEL      e.g. gemini-2.0-flash | llama-3.3-70b-versatile | llama3.1
//
// The key is server-side only — every caller is a route handler.

const DEFAULT_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai";
const DEFAULT_MODEL = "gemini-2.0-flash";

export function llmModel(): string {
  return process.env.LLM_MODEL || DEFAULT_MODEL;
}

function baseUrl(): string {
  return (process.env.LLM_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

// Configured if we have a key, OR the base URL is a local Ollama (which needs
// no key).
export function llmConfigured(): boolean {
  if (process.env.LLM_API_KEY) return true;
  const url = process.env.LLM_BASE_URL || DEFAULT_BASE_URL;
  return /localhost|127\.0\.0\.1|ollama/i.test(url);
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // model wrapped it in prose or a ```json fence — pull the first object out
  }
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found in model output");
  }
  return JSON.parse(trimmed.slice(start, end + 1));
}

async function chatCompletion(args: {
  system: string;
  user: string;
  maxTokens: number;
}): Promise<string> {
  const res = await fetch(`${baseUrl()}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.LLM_API_KEY
        ? { Authorization: `Bearer ${process.env.LLM_API_KEY}` }
        : {}),
    },
    body: JSON.stringify({
      model: llmModel(),
      max_tokens: args.maxTokens,
      temperature: 0,
      // JSON mode where supported; harmless where ignored (we still parse
      // defensively). Gemini's OpenAI-compat layer and Groq both honor this.
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: args.system },
        { role: "user", content: args.user },
      ],
    }),
    // Node fetch: give the model room but don't hang a route forever.
    signal: AbortSignal.timeout(60_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`LLM HTTP ${res.status}: ${body.slice(0, 300)}`);
  }
  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("LLM returned no content");
  return content;
}

export interface StructuredResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

// Ask for JSON, validate against a zod schema, retry once on any failure, then
// give up cleanly. Callers persist the user's work FIRST and treat ok:false as
// "store ungraded / allow manual retry" — a failed model call must never lose
// data or corrupt the error log.
export async function structuredCall<T>(args: {
  system: string;
  user: string;
  // Input type is `any` so schemas with .default()/.optional() fields (whose
  // parsed output differs from their input) are accepted.
  schema: z.ZodType<T, z.ZodTypeDef, any>;
  maxTokens?: number;
}): Promise<StructuredResult<T>> {
  if (!llmConfigured()) {
    return { ok: false, error: "LLM nicht konfiguriert (LLM_API_KEY fehlt)." };
  }

  const attempt = async (): Promise<StructuredResult<T>> => {
    const text = await chatCompletion({
      system: args.system,
      user: args.user,
      maxTokens: args.maxTokens ?? 2048,
    });
    const raw = extractJsonObject(text);
    const parsed = args.schema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.message };
    return { ok: true, data: parsed.data };
  };

  try {
    const first = await attempt();
    if (first.ok) return first;
  } catch {
    // fall through to one retry
  }
  try {
    return await attempt();
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Unbekannter Fehler",
    };
  }
}
