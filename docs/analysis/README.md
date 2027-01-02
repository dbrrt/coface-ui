# Reference analysis: affectUI components

Analysed 2026-12-28. Per-component detail is in [catalog.md](catalog.md).

## Scope and method

- Covers all 207 entries in the site's initial Components section (51 free, 156 Pro), plus the two
  late-December Pro additions `agent-vitals` and `quick-chat` (158 Pro components total in
  [pro-components.md](pro-components.md), [motion-pro-components.md](motion-pro-components.md) and
  [pro-design-color-motion.md](pro-design-color-motion.md)). The site also lists 134 screens, blocks,
  illustrations and motion effects, which only the motion files below cover.
- Motion and cross-cutting design/colour synthesis:
  - [pro-design-color-motion.md](pro-design-color-motion.md): Pro visual architecture, semantic &
    categorical colour palettes (including pink SLA/budget overflow conventions) and motion
    choreography mapped to Coface UI `--cf-*` tokens.
  - [motion-system.md](motion-system.md), [motion-free-components.md](motion-free-components.md) and
    [motion-pro-components.md](motion-pro-components.md): analysed 2026-12-31. `catalog.md` and
    `parity-guidelines.md` retain the original 207-row snapshot table.
- Source: the public docs file `https://www.affectui.com/llms-full.txt` (usage, props, keyboard,
  accessibility, motion and responsive notes), cross-checked against the sitemap.
- Tier and prop counts come from those docs. Purpose text, families, sizes, needs and waves are
  our own judgement.
- Not done: no component source was read, except the free MIT source used in the motion files. No
  component was inspected visually or tested in a browser. Visual design and real behaviour are
  therefore unverified.

## Licensing boundary

The site's [license page](https://www.affectui.com/license) rules out Pro items in a component
library, sold or free, open source or not. Its free items are described as MIT.

- Do not copy or port Pro source, or feed it to a coding agent working on this project.
- Write our own specs, API names, copy and demo data from general UI patterns.
- If free MIT source is ever reused, keep its notice and record it.
- Do not scrape the site or registry: the terms forbid it. Use the published docs file.

This is a reading of the public page, not legal advice.

## What the reference does

| Trait | Evidence | Implication |
| --- | --- | --- |
| React 19, almost no dependencies | 200 of 207 list only React 19; 6 more have optional icons; 1 needs a sibling component | Positioning, charts, graph layout and dates are all hand-written |
| One `.tsx` file per item, styles inside | Site docs | Easy to install, but shared logic gets duplicated |
| Distributed through a shadcn registry | Install command on every item | A registry build is part of the product |
| Motion is a core feature | 204 have a motion section; 130 name `prefers-reduced-motion` there or elsewhere | Needs one shared motion layer |
| Keyboard use is specified | 161 have a keyboard section | Needs shared roving focus and overlay behaviour |
| Dark mode by class or `data-theme` | 198 name `data-theme` | Tokens must come first |
| Large APIs | Median 11 documented props, maximum 23 (`approval-card`) | Prop naming needs rules from the start |

## Families

| Family | Count | | Family | Count |
| --- | --- | --- | --- | --- |
| Graphs and trees | 24 | | Queues and scheduling | 9 |
| Run status and activity | 22 | | Context, memory and code | 7 |
| Form controls | 21 | | Observability metrics | 7 |
| Chat and authoring | 19 | | Actions | 4 |
| Flow and routing | 18 | | Navigation | 4 |
| Time axis | 16 | | Surfaces and layout | 4 |
| Human review and control | 15 | | | |
| Data and charts | 14 | | | |
| Status and feedback | 13 | | | |
| Overlays and menus | 10 | | | |

## Shared foundations

The codes match the catalog's Needs column. Counts are components that need each one. Tokens and
theming are needed by everything and have no code.

| Code | Foundation | Used by | Contents |
| --- | --- | --- | --- |
| A | Agent run model | 69 | Types for agent, step, status, cost and approval; identity marks |
| G | Graph and connectors | 48 | Node layout, SVG edges, measured anchors, edge pulses |
| M | Motion | 42 | Presence, layout transitions, rolling numbers, reduced motion |
| O | Overlay | 34 | Anchoring, collision, dismissal, focus trap and return |
| R | Roving collection | 33 | Arrow keys, type-ahead, selection |
| C | Charts | 32 | Scales, axes, tooltip, accessible data fallback |
| F | Field | 26 | Label, hint, error, ids and ARIA |
| K | Clock and formatting | 26 | Shared ticking clock; durations, cost and tokens by locale |
| D | Drag | 18 | Pointer capture with a keyboard equivalent |
| L | Lanes | 18 | Time scale, lane packing, now line, zoom |
| P | Playback | 11 | Deterministic replay for demos and tests |
| S | Streaming | 10 | Incremental text, stop and resume, scroll anchoring |

M marks components where motion carries the behaviour; most others also have minor transitions.

## Main findings

1. **It is really about a dozen engines.** Many agent views draw the same run data differently.
   One run model (A), one lane engine (L) and one graph engine (G) underlie most of them.
2. **There is heavy overlap.** These groups should start as one component with variants, and split
   only when a real use case needs it:
   - Git-style history: `agent-branches`, `agent-checkpoints`, `rewind-branches`,
     `prompt-history`, `commit-trail`, `merge-queue`
   - Time lanes: `trace-waterfall`, `agent-lanes`, `handoff-swimlanes`, `critical-path`,
     `plan-vs-actual`, `blocked-on-you`
   - Expanding task cards: `agent-task-card`, `agent-swimlane-card`, `agent-monitor`,
     `agent-island`, `project-card`
   - Approvals: `approval-card`, `approval-gates`, `permission-request`, `decision-card`,
     `decision-inbox`, `review-center`
   - Spawn trees: `agent-tree`, `agent-crew`, `agent-fleet`, `agent-org-chart`
   - Routing: `agent-router`, `model-router`, `fallback-chain`, `cache-flow`, `agent-mailroom`
3. **Single-file delivery conflicts with shared engines.** Our source can stay modular if a build
   step either inlines shared code or publishes it as registry dependencies. We avoid it by shipping
   a package.
4. **Accessibility is hardest in the graphs, lanes and drag interactions.** Each needs an
   equivalent list or table, and a keyboard path for every drag.
5. **Seven components are projects of their own:** `data-table`, `calendar`, `trace-waterfall`,
   `flow-builder`, `agent-finder`, `agent-cursors` and `voice-session`.

## Suggested waves

Sizes are relative: S is mostly markup and state, M has notable interaction, L needs an engine or
complex keyboard work, XL is a small application.

| Wave | Goal | Count | S / M / L / XL |
| --- | --- | --- | --- |
| 0 | Tokens, motion, overlay, collection and field foundations; registry build; docs and test setup | – | – |
| 1 | Core primitives | 26 | 18 / 7 / 1 / 0 |
| 2 | Extended controls, overlays and first charts | 26 | 8 / 10 / 8 / 0 |
| 3 | Chat, authoring and data | 26 | 3 / 13 / 9 / 1 |
| 4 | Agent essentials: status, approvals, inbox, plans | 25 | 2 / 18 / 5 / 0 |
| 5 | Lane and graph engines with their key views | 18 | 0 / 6 / 10 / 2 |
| 6 | Specialised views, built on demand | 86 | 2 / 41 / 39 / 4 |

Waves 1 to 5 hold 121 components. Wave 6 is a backlog, not a commitment. A useful first release is
wave 0, wave 1 and a thin slice of wave 4: `tool-call-card`, `approval-card` and `agent-plan`.

## Decisions

| Topic | Decision |
| --- | --- |
| Delivery | One installable package; a shadcn-style registry can follow |
| Shared code | Ordinary modules inside the package |
| Behaviour primitives | Base UI |
| Styling | Plain CSS with variables, no Tailwind requirement |
| Scope | The merged set above, not one-to-one parity |
| License and identity | MIT; visual style based on the "clean" variants in the public MIT [affectUI repo](https://github.com/flohoeller/affectui) (commit d822aaa), notice in `THIRD_PARTY_NOTICES.md` |
