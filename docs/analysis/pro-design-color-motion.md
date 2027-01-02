# Pro components: design, colour and motion synthesis

Cross-cutting reference covering visual structure, colour semantics and motion choreography across
all 158 Pro components documented in [pro-components.md](pro-components.md) and
[motion-pro-components.md](motion-pro-components.md), together with their clean-room mapping into
Coface UI (`--cf-*` tokens in [`src/styles/01-tokens.css`](../../src/styles/01-tokens.css)).

- **Sources:** Public documentation (`https://www.affectui.com/llms-full.txt`, December 2026) and
  our own Coface UI architecture ([`docs/design-and-motion.md`](../design-and-motion.md)).
- **Clean-room boundary:** No proprietary Pro source code was read or inspected. See
  [README.md](README.md#licensing-boundary).

---

## 1. Design architecture

### Quiet trays, crisp cards and shadow edges

Pro components separate **chrome** from **content** through two quiet neutral layers instead of heavy
drawn borders:

| Layer | Role in Pro views | Coface UI token / class |
| --- | --- | --- |
| Tray / well | Recessed outer shell holding headers, legends, footers or action trays (`AgentMonitor`, `DiffTimeline`, `WorkflowRunTimeline`, `ContextMap`) | `var(--cf-subtle)` or `var(--cf-canvas)` |
| Primary card | Crisp white (dark neutral in dark mode) surface where live runs, steps, nodes or charts sit | `var(--cf-surface)` with `box-shadow: var(--cf-shadow)` (`.cf-card`, `.cf-run-card`) |
| Floating detail / island | Popover, node inspector, hover card or expanded island panel | `var(--cf-raised)` with `box-shadow: var(--cf-shadow-popup)` |

- **Half-pixel shadow borders:** Cards and tiles rely on `0 0 0 0.5px` shadow rings (`--cf-edge`,
  `--cf-shadow`) rather than `1px solid` outlines, keeping dense treemaps (`RepoMap`, `ContextMap`),
  timelines and stacked cards crisp at 1x and Retina DPIs.
- **Radius nesting:** Outer cards use `10px`–`14px` (`--cf-radius`), inner panels/wells subtract
  `2px`–`4px` (`--cf-radius-sm`: `6px`), and compact live triggers (`AgentIsland`, `RunningNow`,
  `AgentGroup` folded) use full pills (`999px`).

### Layout stability (zero layout shift under live data)

Live agent views update continually while streaming tokens, steps and timers. Every Pro layout
reserves geometry upfront:

1. **Tabular figures & ghost width reservation:** Live clocks, token totals, p50/p95 readouts and
   percentages use `font-variant-numeric: tabular-nums`. Counting numbers (`AgentVitals`,
   `CompactBreakdown`, `AgentTimeSplit`, `TokenBudget`) reserve the width of their formatted target
   string so adjacent labels never jitter.
2. **Fixed row heights with internal scroll:** Step lists (`AgentIsland` 3 rows, `AgentMonitor`
   3–4 rows, `ContextCompaction` 7 rows, `DiffTimeline` 7 rows, `RunningNow` 5.5 rows) clamp labels
   to a single line with `text-overflow: ellipsis` and scroll internally with soft edge fades rather
   than stretching the card.
3. **Hero metric + micro-visualisation frame:** The observability chart family (`AgentTimeSplit`,
   `LatencyRange`, `TokenBudget`, `ToolActivity`, `RunTransit`, `RunWindow`, `AgentVitals`) shares
   one disciplined card grammar:
   - Compact top bar: 16 px tinted glyph + title on the left, optional `Open` / `Table` ghost action
     on the right.
   - Large tabular hero readout (`1.35rem`–`1.6rem`, weight `600`) with a muted unit or secondary
     comparison badge (`over limit`, `above target`, delta vs. previous run).
   - Fixed-height graphic area (`72px`–`152px`) directly beneath, with left-edge age fade for
     rolling time windows.
   - Single-line or two-column footer legend / keyboard inspection readout.

### Agent identity: symmetric pixel marks & logo stacks

- **Deterministic pixel marks:** Every agent carries a deterministic symmetric pixel grid seeded from
  its `id` or `name` (`PixelMark` in [`src/lib/mark.tsx`](../../src/lib/mark.tsx)). When an agent
  works alone it defaults to accent blue; in multi-agent views each agent takes a distinct identity
  hue from the categorical palette.
- **Overlapping stacks:** Collapsed groups (`AgentGroup`, `ScheduledRuns`, `ContextCompaction` app
  tiles, `AgentOrgChart` tool tiles) render 3–5 overlapping `20px`–`24px` circular or rounded-square
  tiles (`margin-left: -6px`, `0 0 0 2px var(--cf-surface)` cutout ring) followed by a `+N` counter.

### Container-driven responsiveness

Pro components adapt to the width of the slot they occupy rather than `window.innerWidth`:

- **Named CSS container queries** (`container-type: inline-size`) collapse multi-column layouts at
  component-specific thresholds:
  - `< 600px`–`640px`: Sankey/board columns tighten (`TokenFlow`, `AgentBoard`, `ScheduledRuns`).
  - `< 520px`–`560px`: Side-by-side trees, research panes and trace labels stack vertically
    (`DeepResearchProgress`, `TraceWaterfall`, `ContextRelay`, `ToolAccessMap`).
  - `< 400px`–`420px`: Chart cards drop secondary pills/subtitles, browser viewports shift from
    `2:1` to `16:10` (`ComputerUse`), and legends compact (`AgentTimeSplit`, `LatencyRange`,
    `TokenBudget`, `ToolActivity`).
- **Coarse pointers (`@media (pointer: coarse)`):** Control targets step up from `28px` to `36px`
  (and `24px` small controls to `32px`), and hover-only actions (`Run next`, `Remove`, `Rewind`)
  remain permanently visible.

---

## 2. Colour system & palettes

### Core principle: neutral canvas, purposeful colour

Roughly 85% of every Pro surface is neutral (`--cf-canvas`, `--cf-surface`, `--cf-subtle`,
`--cf-ink`, `--cf-ink-muted`). Colour is reserved for four distinct jobs and **never stands alone**
without a text label, badge, pattern (dashed/hatched) or icon.

### A. Semantic run-state tones

Used identically across badges, status dots, lane blocks, trail nodes and live monitors:

| Run state | Visual cue | Light / dark CSS value (`01-tokens.css`) | Non-colour companion |
| --- | --- | --- | --- |
| **Running / Active** | Accent blue + shimmer / sheen / twinkle | `--cf-accent`: `light-dark(#0b63c4, #70b8ff)` | Spinner, live dot ring, `"Running"` / active verb |
| **Waiting / Needs you** | Amber / orange + dashed ring or slow pulse | `--cf-warning`: `light-dark(#9a5000, #ffb35c)` | Pause/clock glyph, dashed outline, `"Needs you"` |
| **Done / Healthy** | Emerald green + drawn check | `--cf-success`: `light-dark(#17713f, #5fc88a)` | Check icon (`✓`), `"Done"` / `"Ready"` |
| **Failed / Risk / Taint** | Red / coral + cross or alert triangle | `--cf-danger`: `light-dark(#bf300a, #ff8a7a)` | Cross/exclamation glyph, `"Failed"` / error note |
| **Queued / Paused / Idle** | Muted grey, dashed or faded (`0.55` opacity) | `--cf-ink-muted`: `light-dark(#636366, #a2a2a7)` | Hollow/dashed ring, `"Queued"` / `"Paused"` |

### B. Threshold & SLA overflow accent (Pink / Magenta)

A signature visual convention across affectUI Pro observability cards (`LatencyRange`,
`TokenBudget`, `TokenForecast`, `WorkflowRunTimeline`, `RunTransit` failure, `ConfidenceGate` human
review) is using **pink / rose** (`light-dark(#db2777, #f472b6)`) for **budget/SLA thresholds and
the excess portion above a target**, distinct from hard system crashes (`--cf-danger` red):

- **`LatencyRange`:** Dashed pink target line; the portion of each hourly p50–p95 bar above `target`
  renders in pink-to-orange while in-SLA bars stay quiet neutral and the latest (`now`) bar stands
  out in accent blue.
- **`TokenBudget`:** Dashed pink per-run token limit line; each run bar uses its model's colour up
  to `limit` and switches to pink for the overflow cap above `limit`.
- **`WorkflowRunTimeline` & `TokenForecast`:** Live running phase heads and post-event forecast
  inflections highlight in pink so they never collide with model or tool category hues.

### C. Categorical palette (agents, tools, slices, trace spans, context kinds)

When a component distinguishes multiple agents, models, tools, span types or context slices simultaneously, it assigns stable `light-dark()` categorical hues in a predictable order:

| Slot | Hue | Light / Dark value | Typical Pro assignments |
| --- | --- | --- | --- |
| 1 | **Blue** | `light-dark(#0b63c4, #70b8ff)` | Solo/lead agent, Working slice (`AgentTimeSplit`), Docs/System, latest bar (`LatencyRange`) |
| 2 | **Purple / Violet** | `light-dark(#7c3aed, #b794f4)` | LLM spans (`TraceWaterfall`), Tools slice (`AgentTimeSplit`), Critic (`SelfReviewLoop`), Refactor |
| 3 | **Pink / Rose** | `light-dark(#db2777, #f472b6)` | SLA/budget excess, Human review (`ConfidenceGate`), 3rd time slice / tool row, Release tag |
| 4 | **Cyan / Teal** | `light-dark(#0d9488, #4fd1c5)` | Tool spans (`TraceWaterfall`, `ToolCallsNetwork`), route icon (`RunTransit`), 2nd model (`TokenBudget`) |
| 5 | **Amber / Orange** | `light-dark(#d97706, #fbbf24)` | Waiting/approval slice, Tool Activity bolt icon, conflict blink (`RepoMap`), Fix/Test tag |
| 6 | **Green / Emerald** | `light-dark(#17713f, #5fc88a)` | 1st model (`TokenBudget`), delivered outcome (`TokenFlow`), Feature tag, completed ring |
| 7 | **Indigo** | `light-dark(#4f46e5, #818cf8)` | Network LLM waterfall (`ToolCallsNetwork`), Merge tag (`CommitTrail`), secondary agent |
| 8 | **Neutral Slate** | `light-dark(#71717a, #a1a1aa)` | Agent container span (`TraceWaterfall`), Idle slice, Chore tag, free/unused capacity |

**Step-kind tinting (`AgentIsland`, `AgentMonitor`, `ComputerUse`):**
- `think`: violet (`light-dark(#7c3aed, #b794f4)`)
- `search` / `web`: cyan (`light-dark(#0284c7, #38bdf8)`)
- `read`: blue (`var(--cf-accent)`)
- `edit` / `write`: amber (`light-dark(#d97706, #fbbf24)`)
- `run` / `tool`: emerald/teal (`light-dark(#0d9488, #4fd1c5)`)

**Context window slice kinds (`ContextCompaction`, `ContextMap`, `ContextWindow`):**
- `system`: slate/blue · `tools`: violet · `user`: cyan · `assistant`: blue · `tool`: teal ·
  `file`: amber · `summary`: emerald green (highlighting reclaimed space).

### D. Dark mode, high contrast and forced colours

- Every colour uses CSS `light-dark(lightVal, darkVal)` driven by `color-scheme: light` / `dark`
  (`.dark` or `[data-theme="dark"]` on any ancestor).
- Tinted fills mix the semantic or categorical hue into `--cf-surface` via
  `color-mix(in srgb, var(--hue) 12%, var(--cf-surface))`, keeping contrast legible in both themes.
- `@media (prefers-contrast: more)` strengthens `--cf-line` and replaces half-pixel shadows with a
  solid `1px` border.
- `@media (forced-colors: active)` ensures custom bars, dots, range spans, connectors and focus rings
  use `CanvasText`, `Highlight` and explicit borders so Windows High Contrast never strips data.

---

## 3. Motion choreography

### Core rules

1. **Motion follows state transitions, never decoration.** Loops exist solely to signify active
   computation or waiting; finished, paused and stopped views sit completely still.
2. **One standard deceleration curve:** `--cf-ease: cubic-bezier(0.22, 1, 0.36, 1)`—fast launch,
   long gentle settle—for every spatial move, bar growth, fold and rescale.
3. **Interruptible & reversible:** CSS transitions on `width`, `height`, `transform`,
   `grid-template-rows` and `opacity` reverse cleanly mid-flight when toggled again.
4. **First paint is calm:** Initial render avoids gratuitous layout thrashing; changes ease from
   previous values (`useRolling` in [`src/lib/hooks.ts`](../../src/lib/hooks.ts)).

### The 12 Pro motion primitives and how Coface UI implements them

| Primitive | Pro behaviour | Coface UI implementation |
| --- | --- | --- |
| **1. Twinkle** | Working agent's symmetric pixel mark shimmers in a diagonal wave (`1.2s` loop) and stops immediately when paused/done | `<PixelMark seed={id} working={isRunning} />` (`cf-twinkle` with `--cf-delay: (x + y) * 120ms`) |
| **2. Shimmer & Sheen** | Active step text or live bar carries a soft sweeping highlight (`1.6s`–`2s` linear loop); waiting bars breathe in amber (`cf-pulse`) | `.cf-shimmer-text` / `.cf-bar-sheen` CSS gradient sweep; `animation: cf-pulse 1.6s ease-in-out infinite` |
| **3. Roll / Count** | Hero metrics, token counts, latencies and shares interpolate smoothly over `~420ms` cubic ease-out without shifting width | `useRolling(targetsMap)` + tabular-nums ghost width reservation |
| **4. Shared Morph / Island Expand** | Compact status pill (`AgentIsland`, `AgentGroup`, `QuickChat`) widens to each step label and expands into a detail card | Smooth width/height/grid-row transitions (`grid-template-rows: 0fr -> 1fr`, `240ms`–`320ms var(--cf-ease)`) + `cf-appear` content reveal |
| **5. Focus Dim** | Hovering or keyboard-focusing one slice, run bar, tool row, agent chip or trace path keeps it at `opacity: 1` while fading unrelated siblings to `~0.32` in `160ms`–`200ms` | Parent `[data-inspecting]` attribute + `:not([data-highlighted]) { opacity: 0.32; transition: opacity 160ms ease; }` |
| **6. Glide & Rescale** | Cursors (`ComputerUse`), transit heads (`RunTransit`), treemap tiles (`RepoMap`) and chart bars glide (`260ms`–`380ms var(--cf-ease)`) when coordinates or axis maxima change | CSS `transform` / `left` / `top` / `height` / `bottom` transitions using `--cf-ease` |
| **7. Travelling Light** | A bright pulse or dash streak travels along SVG connectors during handoffs, tool calls or source-to-section research citations (`800ms`–`1.4s`) | Animated SVG `stroke-dashoffset` over a base track path (`cf-connector-flow`) |
| **8. Arrival Fill** | Receiving node or edited file tile (`RepoMap`, `AgentRouter`, `ThreatModel`) washes with the incoming agent's tint from the edge of arrival | `linear-gradient` / `transform: scaleY()` bottom-up or port-side tint transition |
| **9. Draw** | Checkmarks, threshold lines, sparklines and completed branches draw along their stroke (`240ms`–`420ms`) | SVG `pathLength="1"` with `stroke-dasharray: 1` and `stroke-dashoffset` transition |
| **10. Pop** | Newly lit activity dots (`ToolActivity`), completed badges and checkpoints scale from `0.6` to `1` (`180ms`–`240ms`) | `animation: cf-pop 220ms var(--cf-ease)` |
| **11. Swap** | Step labels in wells (`AgentIsland`, `AgentMonitor`, `RunningNow`) and transit ETA pills blur/slide out slightly while the replacement rises in | Keyed span with `cf-step-swap` (`opacity` + `translateY(4px)` over `200ms var(--cf-ease)`) or `ContentSwap` |
| **12. Stagger** | Ticks (`AgentTimeSplit`), dot matrices (`ToolActivity`), fleet cards and subagent rows enter in a wave (`12ms`–`45ms` per index) | Inline `--cf-i` index variable driving `animation-delay: calc(var(--cf-i, 0) * 18ms)` |

### Reduced motion contract (`prefers-reduced-motion: reduce`)

1. **Global CSS kill-switch:** [`src/styles/99-motion.css`](../../src/styles/99-motion.css) (always
   concatenated last) sets `animation-duration: 0.01ms !important`, `animation-iteration-count: 1 !important`
   and `transition-duration: 0.01ms !important` across all `[class^="cf-"]` elements.
2. **JavaScript loops & timers:**
   - `useRolling` checks `window.matchMedia("(prefers-reduced-motion: reduce)")` and jumps straight
     to target numbers.
   - Auto-advancing carousels (`AgentObservabilityStack`, `AgentIssueStack`, `RerankList`) disable
     `autoPlay` under reduced motion.
   - Live wall-clock timers (`useNow` elapsed seconds) **continue updating** because elapsed time is
     information, not decorative motion.
