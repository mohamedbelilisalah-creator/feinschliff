# Feinschliff — Design Plan

## Pass 1 — proposal

**Metaphor.** A tuner / lab bench / diff viewer. The user is an adult doing
focused repair work under time pressure. Dense, quiet, data-forward.

**Palette** (named, 6 values):

| Name | Hex | Role |
|---|---|---|
| `bench` | `#EDF0F2` | App background — cool light gray, lab-bench neutral |
| `panel` | `#FFFFFF` | Cards / surfaces |
| `ink` | `#171B21` | Text |
| `signal` | `#2C5BD9` | Interactive elements, focus, links — calibrated instrument blue |
| `pass` | `#177E54` | Correct-fast |
| `warn` | `#B25E00` | Correct-slow (its own state, not a softened pass) |
| `fail` | `#B3323A` | Wrong |

Listening buckets get their own hue family so the diff view reads at a glance:
`UNKNOWN_WORD` violet `#6D4BC4`, `NOT_RECOGNIZED_BY_SOUND` **the loudest —
saturated blue `#1D6FE0` on a tinted field** (bucket 2 is the product's core
insight and must be unmissable), `REDUCED_FORM` teal `#0E7E86`,
`SPEED_OVERRUN` orange `#C05621`.

**Type.**
- UI chrome: system grotesque stack (`system-ui, -apple-system, "Segoe UI",
  Roboto`) — quiet, invisible, no personality competition with the data.
- Target-language German + all diff surfaces + data: monospace stack
  (`"JetBrains Mono", "Cascadia Code", ui-monospace, "DejaVu Sans Mono",
  Menlo, monospace`). Monospace is not an aesthetic choice here — the diff
  view aligns token-for-token, and umlauts/ß are unambiguous at reading size.
  The deliberate sans-UI / mono-target contrast marks "this is the material
  you are working on" everywhere in the app.
- Numbers everywhere use `font-variant-numeric: tabular-nums`.

**Layout.** Left rail navigation (fixed, narrow, label + count), content in a
single measured column (~72ch max for text surfaces, wider for tables/diffs).
No hero sections, no marketing air. Every screen leads with data.

**Signature element.** The **aligned diff strip**: reference row over
hypothesis row, token-aligned in mono, each mismatch carrying a colored
bucket underline + tag. Latency chips use the three-state color language
with shape reinforcement (✓ pass / ✓· warn with dotted ring / ✕ fail) so
state is not color-only.

## Pass 2 — critique & revision

- *Critique:* Light-gray + blue risks generic “admin dashboard.”
  *Revision:* the mono target-language type everywhere German appears, plus
  bucket-colored underlines (not background fills) keeps it instrument-like;
  chrome stays nearly achromatic — `signal` blue is reserved for
  interactivity only, never decoration.
- *Critique:* Correct-slow amber could read as “almost right = fine.”
  *Revision:* correct-slow chips get a dotted outline + explicit `+1.2s over`
  label; they never use the pass green anywhere, including charts.
- *Critique:* Cream/serif/terracotta, near-black/acid-green, and broadsheet
  hairline looks are the current AI defaults — all avoided by construction
  (cool gray bench, no serif anywhere, borders are 1px solid tinted gray with
  4px radius; not zero, not pill).
- *Accessibility floor:* all state colors ≥ 4.5:1 on their fields; visible
  keyboard focus (2px `signal` outline, offset 2px); `prefers-reduced-motion`
  disables the timer pulse and transitions; empty states name the next
  action; errors say what happened and how to retry.
