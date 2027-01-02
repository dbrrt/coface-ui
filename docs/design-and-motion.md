# Design and motion

How Coface UI looks and moves, and the rules for new components. It describes our own CSS in
[`src/styles`](../src/styles). For the affectUI reference, see the [analysis](analysis/README.md) and
the Pro synthesis in [pro-design-color-motion.md](analysis/pro-design-color-motion.md).

## Principles

- **Quiet surfaces.** Neutral greys carry the layout. Colour means status, focus or running work.
- **Edges are shadows.** Surfaces use half-pixel shadows, not drawn borders.
- **Motion explains a change.** It shows what appeared, moved or is still running.
- **Nothing depends on motion or colour alone.** Status also has text or an icon.

## Design tokens

All tokens are in [`01-tokens.css`](../src/styles/01-tokens.css). Override them on `:root` or on a
container.

### Colour

Every colour uses `light-dark()`, so one declaration covers both schemes.

| Token | Use |
| --- | --- |
| `--cf-canvas`, `--cf-surface`, `--cf-raised` | Page, card, popup and dialog |
| `--cf-subtle` | Hover fill, tracks, skeletons |
| `--cf-line`, `--cf-line-hover`, `--cf-line-strong` | Dividers, from faint to strong |
| `--cf-ink`, `--cf-ink-muted` | Main and secondary text |
| `--cf-primary`, `--cf-on-primary` | Filled buttons and checked controls |
| `--cf-accent` | Links, focus and running work |
| `--cf-success`, `--cf-warning`, `--cf-danger` | Status |

Set `data-tone="neutral | accent | success | warning | danger"` and read `var(--cf-tone)` when a part
can take any status colour. For a tinted fill, mix the colour in:
`color-mix(in srgb, var(--cf-danger) 9%, var(--cf-surface))`.

### Type

| Token | Size | Use |
| --- | --- | --- |
| `--cf-text-sm` | 0.75rem | Metadata, hints, badges |
| `--cf-text` | 0.8125rem | Body and controls |
| `--cf-text-lg` | 0.9375rem | Dialog titles |

Weight is 400 for text and 500 for labels and titles. Use `font-variant-numeric: tabular-nums` for
numbers that change, so they do not shift the layout.

### Shape, size and depth

| Token | Default | Compact | Coarse pointer |
| --- | --- | --- | --- |
| `--cf-control` | 28px | 26px | 36px |
| `--cf-control-sm` | 24px | 24px | 32px |
| `--cf-field` | 32px | 28px | 40px |
| `--cf-pad` | 16px | 12px | unchanged |

- `--cf-radius` (10px) is for cards and `--cf-radius-sm` (6px) for controls. Popups add 2px and
  dialogs 4px. Parts inside a card subtract 2px.
- Depth goes `--cf-shadow`, `--cf-shadow-hover`, `--cf-shadow-popup`, `--cf-shadow-dialog`.
- Overlays start at `--cf-z` (1000). Layers inside a component use small local values.

### Responsive layout

Large components use named container queries, such as `@container cf-cw (max-width: 519px)`, so they
fit the space they are given. Breakpoints belong to each component; there is no shared scale.

## Motion tokens

| Token | Value | Use |
| --- | --- | --- |
| `--cf-speed` | 140ms | Hover, press, focus and popup changes |
| `--cf-ease` | `cubic-bezier(0.22, 1, 0.36, 1)` | Anything that moves, grows or enters |

`--cf-ease` starts fast and settles slowly. Colour and opacity changes can use the browser default.

Only these two are tokens. Longer durations are literals in each file, and changing `--cf-speed`
does not affect them. Pick from these ranges:

| Duration | Use | Example |
| --- | --- | --- |
| 120–160ms | Hover, press, small popups | `.cf-button`, `.cf-popup` |
| 180–240ms | Content that enters, small moves | `.cf-tool-panel`, `.cf-segmented-pill` |
| 260–360ms | Bars, switches, layout moves | `.cf-switch-thumb`, `.cf-bar`, `ContentSwap` |
| 800–900ms | One pulse along a connector | Agent board and crew |
| 1.2–2.2s, looping | Running or loading | Pulse, ring, twinkle, shimmer |
| 10s and up, looping | Decoration | `GradientText` (10s), `GradientBackdrop` (24s) |

Two cases fall outside the ranges: the spinner turns every 0.8s, and the `AgentRecap` replay takes
1800ms by default.

## Motion patterns

### Shared keyframes

Use these before you write new ones.

| Keyframe | Effect | Use |
| --- | --- | --- |
| `cf-appear` | Fades in | Panels, rows, late content |
| `cf-pop` | Fades in from 60% scale | Check marks, small badges |
| `cf-pulse` | Dims to 35% and back | Running rows, skeletons, carets |
| `cf-ring` | Ring grows and fades | Live status dots |
| `cf-spin` | Full turn | Spinner |

### Recipes

| Pattern | How it is done |
| --- | --- |
| Press | `:active` scales down: 0.97 for buttons, 0.985 for cards, 0.9 for checkboxes |
| Popup | Fades and scales from 0.96, 4px up, from the anchor's `--transform-origin` |
| Dialog | Fades and scales from 0.97, 6px down; on narrow screens it slides up 24px as a sheet |
| Toast | Fades in 200ms and moves 12px in 300ms |
| Staggered list | Delay per item from a CSS variable, 32ms apart in the fleet and flame graph |
| Progress | `width` or `stroke-dashoffset` transition with `--cf-ease` |
| Connector pulse | `stroke-dashoffset` runs from 100 past 0, then fades |
| Text or bar shimmer | A gradient moves across, or opacity dips to about 0.55 |
| Content swap | `ContentSwap`: old content blurs out, new content blurs in, the box animates its height |

Popups, dialogs and toasts animate from Base UI's `data-starting-style` and `data-ending-style`, so
they also animate out. Keyframe entrances such as `cf-appear` have no exit animation.

Tooltips skip the fade when `data-instant` is set. Turn transitions off while the user drags, as
`.cf-toast[data-swiping]` does.

## Reduced motion

[`99-motion.css`](../src/styles/99-motion.css) handles `prefers-reduced-motion: reduce` for all CSS. It
cuts durations to 0.01ms, removes animation delays and plays each animation once. It must stay the
last file, because the build joins the styles in filename order.

CSS cannot stop motion that JavaScript drives. Check the setting yourself for:

- **Web Animations:** `ContentSwap` skips its height animation.
- **Autoplay:** components that cycle through items on a timer stay on the current one.
- **Staged reveals and replays:** show the final state at once.

```ts
if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
```

A clock that shows elapsed time is information, not motion. Keep it running.

### Known gaps

- **Pseudo-elements keep animating.** The rule matches elements and `*`, and neither selects
  `::before` or `::after`. Five looping animations are affected: `.cf-dot[data-live]`,
  `.cf-incident-point[data-live]`, both layers of `.cf-fg-block[data-running]`, and
  `.cf-cw-bar[data-status="running"]`.
- **One playback ignores the setting.** The timed case playback in
  [`flow.tsx`](../src/components/flow.tsx) runs until it is paused.
- **The setting is read, not watched.** Components that call `matchMedia` do not react if it changes
  while they are on screen.

## Contrast and forced colours

- `prefers-contrast: more` strengthens lines and gives cards a solid 1px edge.
- With forced colours, `GradientText` becomes plain text and `GradientBackdrop` hides its colours.
- Focus is a 2px `--cf-accent` outline with a 2px offset. Do not remove it.

## Checklist for a new component

1. Use tokens for colour, type, radius, shadow and control height.
2. Check light, dark and `data-density="compact"`.
3. Use `--cf-speed` for interaction and `--cf-ease` for movement.
4. Reuse a shared keyframe. If you need a new one, prefix it: `cf-<component>-<name>`.
5. Prefer `transform` and `opacity`. Animate `width` or `height` only on small parts.
6. Loop only while something is running or loading, and stop when it ends.
7. Say the status in text as well.
8. Give autoplay a pause control, and check reduced motion in JavaScript.
9. Put loops on real elements, not pseudo-elements, until the gap above is fixed.
10. Try it with reduced motion turned on in the system settings.
