// Profile computation from a diagnostic session's recorded item results.
// The output is a PROFILE, not a score: per-error-type accuracy and median
// latency, split by channel, surfacing the written-vs-spoken gap wherever both
// channels have data for the same error type.

export type Channel = "READING" | "LISTENING" | "WRITING" | "SPEAKING";

export interface DiagResult {
  section: string;
  channel: Channel;
  errorType: string;
  itemId: string;
  correct: boolean;
  latencyMs: number | null;
}

export interface ChannelStat {
  channel: Channel;
  total: number;
  correct: number;
  accuracy: number; // 0..1
  medianLatencyMs: number | null;
}

export interface ErrorTypeProfile {
  errorType: string;
  channels: ChannelStat[];
  // Present only when BOTH writing and speaking have data for this error type.
  writtenVsSpoken?: {
    writingAccuracy: number;
    speakingAccuracy: number;
    writingLatencyMs: number | null;
    speakingLatencyMs: number | null;
    gap: number; // writingAccuracy - speakingAccuracy
  };
}

function median(nums: number[]): number | null {
  const xs = nums.filter((n) => Number.isFinite(n));
  if (xs.length === 0) return null;
  xs.sort((a, b) => a - b);
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 === 0
    ? Math.round((xs[mid - 1] + xs[mid]) / 2)
    : xs[mid];
}

export function computeProfile(results: DiagResult[]): ErrorTypeProfile[] {
  const byType = new Map<string, DiagResult[]>();
  for (const r of results) {
    const arr = byType.get(r.errorType);
    if (arr) arr.push(r);
    else byType.set(r.errorType, [r]);
  }

  const profiles: ErrorTypeProfile[] = [];
  for (const [errorType, rs] of byType) {
    const channels: ChannelStat[] = [];
    const byChannel = new Map<Channel, DiagResult[]>();
    for (const r of rs) {
      const arr = byChannel.get(r.channel);
      if (arr) arr.push(r);
      else byChannel.set(r.channel, [r]);
    }
    for (const [channel, crs] of byChannel) {
      const total = crs.length;
      const correct = crs.filter((r) => r.correct).length;
      channels.push({
        channel,
        total,
        correct,
        accuracy: total === 0 ? 0 : correct / total,
        medianLatencyMs: median(
          crs.map((r) => r.latencyMs).filter((n): n is number => n != null)
        ),
      });
    }

    const w = channels.find((c) => c.channel === "WRITING");
    const s = channels.find((c) => c.channel === "SPEAKING");
    const profile: ErrorTypeProfile = { errorType, channels };
    if (w && s) {
      profile.writtenVsSpoken = {
        writingAccuracy: w.accuracy,
        speakingAccuracy: s.accuracy,
        writingLatencyMs: w.medianLatencyMs,
        speakingLatencyMs: s.medianLatencyMs,
        gap: w.accuracy - s.accuracy,
      };
    }
    profiles.push(profile);
  }

  // Weakest first: lowest overall accuracy across channels.
  profiles.sort((a, b) => overall(a) - overall(b));
  return profiles;
}

function overall(p: ErrorTypeProfile): number {
  const total = p.channels.reduce((n, c) => n + c.total, 0);
  const correct = p.channels.reduce((n, c) => n + c.correct, 0);
  return total === 0 ? 1 : correct / total;
}

// The written-vs-spoken splits, sorted by biggest gap — the headline of the
// profile screen.
export function writtenSpokenSplits(profiles: ErrorTypeProfile[]) {
  return profiles
    .filter((p) => p.writtenVsSpoken)
    .map((p) => ({ errorType: p.errorType, ...p.writtenVsSpoken! }))
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
}

// ─── Day 1 vs Day 14 delta ───────────────────────────────────────────────────

export interface ErrorTypeDelta {
  errorType: string;
  day1Accuracy: number;
  day14Accuracy: number;
  accuracyDelta: number;
  day1MedianLatencyMs: number | null;
  day14MedianLatencyMs: number | null;
  latencyDeltaMs: number | null;
}

function flatAccuracy(p: ErrorTypeProfile): number {
  return overall(p);
}
function flatLatency(p: ErrorTypeProfile): number | null {
  const all = p.channels
    .map((c) => c.medianLatencyMs)
    .filter((n): n is number => n != null);
  return all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length) : null;
}

export function computeDelta(
  day1: DiagResult[],
  day14: DiagResult[]
): ErrorTypeDelta[] {
  const p1 = new Map(computeProfile(day1).map((p) => [p.errorType, p]));
  const p14 = new Map(computeProfile(day14).map((p) => [p.errorType, p]));
  const types = new Set([...p1.keys(), ...p14.keys()]);

  const deltas: ErrorTypeDelta[] = [];
  for (const t of types) {
    const a = p1.get(t);
    const b = p14.get(t);
    const day1Accuracy = a ? flatAccuracy(a) : 0;
    const day14Accuracy = b ? flatAccuracy(b) : 0;
    const day1Lat = a ? flatLatency(a) : null;
    const day14Lat = b ? flatLatency(b) : null;
    deltas.push({
      errorType: t,
      day1Accuracy,
      day14Accuracy,
      accuracyDelta: day14Accuracy - day1Accuracy,
      day1MedianLatencyMs: day1Lat,
      day14MedianLatencyMs: day14Lat,
      latencyDeltaMs:
        day1Lat != null && day14Lat != null ? day14Lat - day1Lat : null,
    });
  }
  // Biggest improvement first.
  deltas.sort((a, b) => b.accuracyDelta - a.accuracyDelta);
  return deltas;
}
