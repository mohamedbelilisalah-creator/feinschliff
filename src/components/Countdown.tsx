"use client";

import { useEffect, useRef, useState } from "react";

// Visible countdown. Calls onExpire once when it hits zero. Turns warn/fail as
// time runs low. Reduced-motion is respected via CSS (.timer-live guarded).
export function Countdown({
  seconds,
  running,
  onExpire,
}: {
  seconds: number;
  running: boolean;
  onExpire: () => void;
}) {
  const [remaining, setRemaining] = useState(seconds);
  const firedRef = useRef(false);

  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const startRemaining = remaining;
    const id = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      const next = Math.max(0, startRemaining - elapsed);
      setRemaining(next);
      if (next <= 0 && !firedRef.current) {
        firedRef.current = true;
        clearInterval(id);
        onExpire();
      }
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const mm = Math.floor(remaining / 60);
  const ss = remaining % 60;
  const low = remaining <= 60;
  const critical = remaining <= 15;

  return (
    <span
      className={`tabular rounded px-2 py-1 text-sm font-medium ${
        critical
          ? "bg-fail-soft text-fail"
          : low
            ? "bg-warn-soft text-warn"
            : "bg-panel text-ink-soft"
      } ${critical && running ? "timer-live" : ""}`}
    >
      {mm}:{ss.toString().padStart(2, "0")}
    </span>
  );
}
