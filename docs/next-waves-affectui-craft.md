# Next Waves Plan — affectUI Craft, CSS Completeness & Motion (Waves 101–125)

## Root-Cause Audit
1. **Missing `cf-*` CSS Selectors Across Component Suites**:
   - Several component suites (`MemoryGraph`, `ContextMap`, `FeedbackMemory`, `ModelPull`, `TokenFlow`, `ToolCallLens`, `CriticalPath`, `DiffTimeline`, `ToolCallsNetwork`, `AgentObservabilityStack`, `Activity` trails/collab, `OrgChart`/`Tree`, `WorkspaceNav` integration pickers, etc.) emit semantic `cf-*` classes that lacked CSS definitions, falling back to native browser lists, unpositioned SVGs, and bordered `<button>` chrome.
2. **Clunky Form / Stepper / Tag Primitives**:
   - `.cf-tag` and `.cf-tag button` needed pill styling and border/background resets; `.cf-stepper-choice` needed zero-border hairline shadow rings (`var(--cf-edge)`), structured title/badge/description spacing, and selected tinting; `StepperSuccess` needed balanced card framing.
3. **Tooltip Reliability & Directional Styling**:
   - Base UI `TooltipTrigger` cancels/blocks hover reopening after `pointerdown`/click when `closeOnClick` is active and requires robust hover/focus handling, `.cf-tooltip-kbd` styling, and directional `data-side` transitions.

---

## Phase 1 — Critical Triage & 100% CSS Selector Coverage (Waves 101–107)
- **Wave 101**: Tooltip & Overlay reliability (`Tooltip` hover/click/focus lifecycle, `closeOnClick`, `interactive`, `.cf-tooltip-kbd`, directional `data-side` motion).
- **Wave 102**: Memory Suite stylesheet (`MemoryGraph`, `ContextMap`, `FeedbackMemory`, `ModelPull`).
- **Wave 103**: Insight & Observability stylesheet (`TokenFlow` Sankey, `ToolCallLens` KPI + histogram, `CriticalPath` Gantt lanes).
- **Wave 104**: Diff, Network & Stack observability (`DiffTimeline`, `ToolCallsNetwork`, `AgentObservabilityStack`).
- **Wave 105**: Activity, Org Tree & Workspace pickers (`.cf-trail-*`, `.cf-collab-*`, `.cf-org-*`, `.cf-int-picker-*`, `.cf-int-tiles`, `.cf-menu-desc`).
- **Wave 106**: Long-tail missing `cf-*` selectors across all remaining component modules (0 undefined `cf-*` classes).
- **Wave 107**: Automated CSS selector coverage & raw-element leak Vitest gate (`src/css-coverage.test.ts`).

## Phase 2 — Hairline Surface Discipline & Control Ergonomics (Waves 108–112)
- **Wave 108**: Stepper, Choice Cards, Success Card & Tag Pills (`18-controls-extra.css`, `49-parity-waves.css`, `forms.tsx`).
- **Wave 109**: Zero-border hairline sweep (`--cf-edge`, `--cf-shadow`, `--cf-shadow-hover` instead of harsh native/2px borders).
- **Wave 110**: Metadata & numeric rhythm (`tabular-nums`, explicit flex/grid gaps so adjacent spans never collide).
- **Wave 111**: Input, composer & toolbar density polish.
- **Wave 112**: Dark mode contrast & `light-dark()` elevation tuning.

## Phase 3 — Monochrome-First Data Visualization & SVG Craft (Waves 113–117)
- **Wave 113**: Monochrome bars + semantic overflow accents.
- **Wave 114**: SVG gridlines, axis ticks & hover readouts.
- **Wave 115**: Graph, Sankey & swimlane geometry.
- **Wave 116**: Trace waterfall & flamegraph density.
- **Wave 117**: Empty, loading & streaming states across data views.

## Phase 4 — affectUI Signature Motion Choreography (Waves 118–122)
- **Wave 118**: Sliding active indicator pills (`SegmentedControl`, `Tabs`, mode toggles).
- **Wave 119**: Directional overlay & menu choreography (`transform-origin`, `data-side` offset + scale).
- **Wave 120**: Stepper & disclosure transitions.
- **Wave 121**: Live agent pulse, staggered lists & chart bar transitions.
- **Wave 122**: Reduced-motion guarantee (`99-motion.css`).

## Phase 5 — Storybook Visual Audit & Build Verification (Waves 123–125)
- **Wave 123**: Story layout & realistic fixtures (`Overlays -> Tooltip`, `Parity Waves`, `Memory & Insight`).
- **Wave 124**: Full Vitest, typecheck, CSS coverage & axe verification.
- **Wave 125**: Package (`dist/`) and static Storybook gallery (`build/`) rebuild.
