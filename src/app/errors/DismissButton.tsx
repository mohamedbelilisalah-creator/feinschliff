"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// One-tap dismiss for a phantom error. DISMISSED records never re-serve and
// never count in stats.
export function DismissButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function dismiss() {
    setBusy(true);
    try {
      const res = await fetch(`/api/errors/${id}/dismiss`, { method: "POST" });
      if (res.ok) router.refresh();
      else setBusy(false);
    } catch {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={dismiss}
      disabled={busy}
      className="border-line shrink-0 rounded border px-2.5 py-1 text-xs text-ink-soft hover:border-fail hover:text-fail disabled:opacity-50"
    >
      {busy ? "…" : "Verwerfen"}
    </button>
  );
}
