# Reference analysis: motion in free affectUI items

How the motion and state logic of each free item is built. Pattern names link to
[motion-system.md](motion-system.md#patterns).

- **Source:** MIT code at [`flohoeller/affectui`](https://github.com/flohoeller/affectui), commit
  `c4ca5e1`, default variant. Notice in [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md).
- **Easing:** movement uses the standard curve `cubic-bezier(0.22, 1, 0.36, 1)`, and colour uses
  `ease`, unless noted.
- **Reduced motion:** the end state appears at once, unless noted.
- **Not tested:** nothing was run in a browser.

## Actions

| Component | Logic | Motion |
| --- | --- | --- |
| `button` | A layout effect compares the content and width with the last render. Labels and icons are remounted by key. | Press scales to 0.97 in 160ms. Width glides in 480ms through `animate()`. Label enters in 480ms from 25% below with 3px blur; icon in 520ms from scale 0.7. Both use `0.25, 1, 0.5, 1`. Loading: spinner 900ms per turn, and a band sweeps the label every 1040ms (650ms × 1.6). |
| `icon-button` | Hover, pressed and disabled are plain CSS states. | Colour, shadow and scale in 160ms. Press scales to 0.95. |
| `toggle-group` | Each item's fill is its own `::before`, so several can be on. | Fill grows from the middle in 320ms and fades in 160ms. Text 200ms. Press scales to 0.96. |
| `reaction-bar` | Changed digits get a new key. The count's width is measured, and its transition starts one frame after the first render. | Icon goes 1 → 0.75 → 1.12 → 1 in 320ms with `0.65, 0, 0.35, 1`. Width and digits take 400ms with `0.85, 0, 0.15, 1`; digits enter from 70% below. |

## Form controls

| Component | Logic | Motion |
| --- | --- | --- |
| `checkbox` | A native input drives the box through sibling selectors. | Tick draws in 260ms after 40ms; the mixed-state dash in 200ms. Press scales to 0.9. Error enters in 260ms from -3px with 2px blur. |
| `switch` | The thumb stretches while pressed, towards where it will go. | Track 200ms; thumb position 260ms, width 160ms. |
| `form-field` | The error replaces the hint in the same slot, so nothing below moves. | Message enters in 260ms from -3px with 2px blur. |
| `text-field` | Reveal, copy and error each set an attribute. The copied state resets after 1600ms. | Error nudges the box -3px then 2px in 320ms. Reveal clears a 4px blur in 260ms (3px when hiding). Icon swap 280ms from scale 0.6; copy tick 320ms after 60ms. |
| `text-area` | Typing resizes the field with no transition, so it never trails the caret. The expand button sets a gliding flag, removed after 320ms. | Expand glides height in 300ms. Nudge 320ms, icon swap 280ms, message 260ms. |
| `number-input` | Each step calls `animate()` with the direction of change. Holding a button waits 400ms, then repeats from every 120ms down to every 40ms. | Value rolls in 220ms from ±5px with 1.5px blur. Step icon 120ms, message 260ms. |
| `otp-input` | One real input sits behind the boxes. Status drives everything: verifying, error or success. An error shakes, waits 700ms, then clears. | Digit pops in 280ms from scale 0.7 with 3px blur. Focus ring glides in 260ms; caret blinks every 1.1s. Verifying: a 1.3s sweep, 70ms apart per box. Error: 420ms shake, then digits leave 22ms apart. Success: boxes slide together in 340ms, the pill forms in 460ms after 220ms, and the tick draws in 380ms after 560ms. |
| `select` | One highlight follows the active row. `data-up` picks the entry direction. | List enters in 200ms from 4px and scale 0.98. Highlight 180ms, chevron 240ms, tick 280ms after 40ms, message 260ms. |
| `date-picker` | The month grid is remounted with a direction, so it slides from the side you went to. | Panel 220ms, months 300ms from ±14px, title 240ms, value 260ms, chevron 240ms. The chosen day goes 0.82 → 1.06 → 1 in 380ms with an overshoot curve. |
| `time-picker` | As Select, with the list centred on the chosen time. | List 200ms, highlight 180ms, chevron 240ms, tick 280ms after 40ms, message 260ms. |
| `color-picker` | Pointer capture drives the colour area. The popup is re-placed by an observer. | Popup 220ms from 4px and scale 0.96. Swatch hover 140ms. |
| `tag-input` | A duplicate flashes the existing chip and adds nothing. | Chip enters in 220ms from scale 0.85 with 2px blur. Flash 700ms, message 260ms. |
| `filter-menu` | Groups fold with grid rows. The chip box uses measured height. | Groups and chip box 320ms. Chevron and tick 260ms. Chip enters in 260ms from scale 0.9. Box fill 180ms. |
| `rating` | The chosen star or thumb gets `data-pop`. | Star goes 0.6 → 1.22 → 1 in 420ms. Thumb goes 0.8 → 1.18 → 1 in 460ms and tips 12°. Hover 160ms. |

## Overlays and menus

| Component | Logic | Motion |
| --- | --- | --- |
| `dialog` | Uses the native `<dialog>`. Closing sets `data-leaving` and unmounts after 200ms. If it may not close, a backdrop press nudges the card. | Backdrop 180ms. Card enters in 260ms from 8px and scale 0.97, and leaves in 150ms to 0.98 with `ease-in`. Phone sheet slides in 320ms. Nudge: scale 1.012 and back in 240ms. Its spinner slows from 700ms to 1.6s under reduced motion. |
| `popover` | An observer re-places it. `data-side` picks one of four entries, also after a flip. | 220ms from 4px and scale 0.96. |
| `hover-card` | Opens after a delay of 600ms and closes after 300ms, by default. | 200ms from 4px and scale 0.97. |
| `tooltip` | Waits 500ms. If another tooltip was open in the last 300ms, it shows at once with no fade. A grace period of 120ms lets the pointer cross into it. | 160ms from 3px. Leaves at once. |
| `dropdown-menu` | One highlight element takes the row's top and height from state. Submenus open beside their item. | Menu 220ms from 4px and scale 0.96; submenu 160ms from 0.98. Highlight 180ms, its tint 120ms. Tick 280ms after 40ms. |
| `context-menu` | As Dropdown Menu, placed at the pointer. On touch, a press of 500ms opens it; moving more than 10px cancels. | Same values as Dropdown Menu. |

## Navigation

| Component | Logic | Motion |
| --- | --- | --- |
| `breadcrumb` | An observer decides how many crumbs fit. The current page is keyed, so it replays on each level. | Current page 260ms from -4px. Overflow menu 220ms from scale 0.96. |
| `pagination` | An observer adapts the page numbers to the width. | Hover colour only, 120ms. The page numbers never move. |
| `segmented-control` | A layout effect measures the active option. The pill is placed with `left` and `right`, and each has its own duration by direction. Observers re-measure one frame later. A gliding flag lasts 440ms. Drag selects as you go. | Leading edge 270ms, trailing edge 400ms. Option width 320ms. Text weight cross-fades in 200ms. Edge fades 200ms. A new count enters in 260ms from 3px with 2px blur. |
| `profile-menu` | The setup bar waits until the card is 30% in view. | Bar grows in 900ms after 150ms. Hover 160ms, arrow 200ms. |

## Status and feedback

| Component | Logic | Motion |
| --- | --- | --- |
| `spinner` | Pure CSS. | One linear turn every 750ms. Under reduced motion it keeps turning, every 2400ms. |
| `skeleton` | The wait lives in CSS, so a fast load never flashes grey. | Sweep every 1.6s. Fades in over 300ms after 150ms. |
| `progress-tracker` | Checking a step runs a fixed order: ring, tick, strike-through, bar and count. Unchecking is faster. | Ring goes 0.9 → 1.06 → 1 in 560ms. Tick 420ms after 160ms. Strike 620ms after 220ms, undone in 380ms. Bar 1100ms with a 1400ms shine. Digits 560ms. Rows enter in 640ms from 8px with 3px blur. |
| `notification-stack` | Every card's height is measured, and the front card sets the stack's height. A dismissed card is marked leaving, then removed after 320ms. | Stack and cards 460ms. Leaving: moves in 320ms, fades in 240ms. |
| `decision-inbox` | An answer first shows its result, then the row folds and the next open decision unfolds. | Row 460ms, body 420ms, confirmation 360ms. Empty state 420ms after 300ms. |
| `empty-state` | Static. | None. |

## Data and content

| Component | Logic | Motion |
| --- | --- | --- |
| `avatar` | The picture loads above the initials and fades in when ready. Working runs [Twinkle](motion-system.md#twinkle). | Picture 180ms. Squares 240ms, and 1.2s per wave with delays of 0 to 480ms. |
| `badge` | `live` adds a ring to the dot. | Ring grows 1 → 2.6 and fades every 1.8s. |
| `card` | Only interactive cards react. | Shadow 160ms. |
| `change-summary` | Rows are staggered by index. | Rows enter in 520ms from 4px. |
| `code-block` | An observer checks whether the code overflows. The copied state resets after 1400ms. | Icon swap 320ms, with opacity and blur in 200ms. |
| `kbd` | Static. | None. |
| `separator` | Static. | None. |
| `tree-view` | Folds use grid rows. `visibility` changes after the fold closes, so hidden rows leave the tab order. | Fold 220ms, chevron 200ms, row hover 90ms. |
| `resizable` | A drag sets sizes directly. Keys and double-click add `data-snap`, removed after 240ms. | Snap 220ms. Handle line 150ms, after resting 120ms. |
| `scroll-area` | Scrolling sets `data-scrolling`, removed after 800ms. Edge fades are typed properties, so the mask can animate. | Bar shows in 120ms and hides in 280ms. Thumb widens in 150ms. Edges 160ms. |
| `smart-recommendation` | Picking an alternative remounts the reason. | Reason 360ms from 2px. Body 340ms, chevron 280ms, menu 180ms, bars 260ms, done state 300ms. |
| `tips-panel` | A taken tip switches to its done state in place. | Tips enter in 480ms from 4px, starting at 80ms and 50ms apart, for up to 12 steps. Colours 260ms. Done state 360ms from scale 0.94. |

## Chat and agents

| Component | Logic | Motion |
| --- | --- | --- |
| `thinking-loader` | A timer or the `phase` prop picks the label. The old label stays in state while it leaves. The box takes the new label's width. Finished from the start, it does not glide. | Eight rays fade in turn, 800ms per round. Label out 320ms, in 460ms, both with 3px blur. Width 460ms. Shine 1.8s. Done tick 360ms after 120ms. |
| `message-actions` | Copy, vote, regenerate and read aloud are separate states. The copied state resets after 1600ms. | Curve `0.32, 0.72, 0.24, 1`. Layer swap 300ms; tick 340ms after 60ms. Vote goes to 1.28 and tips -8° in 420ms. Regenerate spins once in 640ms, or every 900ms while busy. Feedback and versions unfold in 420ms. Message height 360ms. Four audio bars run at 900, 760, 1000 and 820ms. |
| `comment-thread` | The box follows its content with measured height. Details use grid rows. | Height 380ms. Parts of a reply enter in 420ms, 80ms apart. Details 320ms, items 60ms apart. Thinking text shines every 1.6s. |
| `email-draft` | Sending goes from draft to sending to receipt inside one measured box. | Height 360ms. Card and receipt 320ms from 4px and scale 0.99. Menu 200ms, text 280ms, badge 260ms. Spinner 700ms. |
| `tool-call-card` | The body uses grid rows. Long output is capped at 640px and opens to its measured height. A 100ms timer drives the clock. | Body 380ms, chevron and status 360ms, output 420ms. Tick 360ms after 80ms. Spinner 800ms. In a group, icons pop in 420ms from scale 0.6 and the title shines every 1.8s. |

## Motion effects

| Effect | Logic | Motion |
| --- | --- | --- |
| `grid-background` | The lines move exactly one cell per loop, so the repeat is invisible. A typed property animates the round mask. | Drift is linear, set by `speed`. Reveal 1.6s, once, at 20% in view. |
| `number-ticker` | Each digit has a stored position. The change in value sets the direction, and one loop moves all columns. Starts at 30% in view. | 900ms with `1 - (1 - t)^4`. New columns enter in 450ms from -35%. |
| `shimmer-loader` | Block gradients are fixed to the viewport, so all blocks share one sweep. | Blocks 2.2s, text 2s, linear. |
| `text-reveal` | Text is split into pieces with an index. It starts as soon as any part is in view. | 700ms per piece, 40ms apart, with `0.2, 0.7, 0.2, 1`. |

## Blocks

| Block | Logic | Motion |
| --- | --- | --- |
| `logo-marquee` | One [velocity loop](motion-system.md#velocity-loop) for all rows. Each row repeats a measured set and wraps at its width. Hover and focus stop it, and dragging scrubs it. | Time constants: 0.32s to stop, 0.7s to resume, 0.55s after a fling. Link hover 260ms. |
| `testimonial-wall` | The same loop, with one velocity per column. Columns alternate direction. | Same time constants. Card hover 320ms: lifts 3px and dims the rest. |

## Illustrations

| Illustration | Logic | Motion |
| --- | --- | --- |
| `agent-team` | Timers step `data-phase` through typing, sending, spreading, holding and resetting. | 22ms per letter. Send press 380ms to 0.86. Lines draw in 700ms. Agents pop in 520ms, 160ms apart. Holds 2600ms. Curve `0.7, 0, 0.25, 1`. |
| `cover-flow` | A spring moves the row. Drag is 1:1, a flick adds speed, and the ends resist. Trackpad scrolling snaps after 110ms. | Caption 420ms from ±14px with 3px blur. Position ticks 320ms. |
| `empty-calendar` | Pure CSS. | Lines shimmer every 2.4s and the glow breathes every 5s. Hover 0.35s. |
| `enrichment-orbit` | Nodes turn with the ring and counter-turn, so they stay upright. | Comets every 7s, nodes every 22s. Paused under reduced motion. |
| `frost-cloud` | As Glow Cloud, with a frosted body. | Same behaviour as Glow Cloud. |
| `ghosted-chat` | Plays once at 35% in view, then reacts to hover. | Bubbles enter in 620ms at 500, 1300 and 2300ms. Shine every 4.5s. |
| `glow-cloud` | One loop holds springs for gaze and squash, plus random glances and blinks. The pointer overrides the gaze, and a click squashes and winks. Stops off screen. | Floats 5 units. Eyes move further than the body, and the shine moves the other way, which reads as turning. Blink 0.16s, wink 0.34s. |
| `integration-beam` | A frame loop runs each cycle: pulses go in, the hub glows, pulses go out. See [Travelling light](motion-system.md#travelling-light). On a layout change, tiles glide while the curves are interpolated with them. | Pulse 1500ms, 280ms apart, with a 1500ms rest. Layout morph 460ms. Status width 320ms. |
| `integration-grid` | Pure CSS hover. | 0.35s. |
| `layer-stack` | An interval advances the active layer. It pauses on hover or focus, and stops after a manual choice. | Layers 560ms, highlight 460ms, glow 420ms, all steps every 2600ms. Curve `0.65, 0, 0.25, 1`. |
| `lead-sourcing` | SVG `<animate>` moves a gradient along the line. It is not rendered under reduced motion. | One 3.6s cycle, including the rest. |
| `logo-cluster` | Starts at 35% in view, and pauses off screen. Faces counter-turn. | Logos bounce out in 520ms, from 0.18s and 0.045s apart. The ring starts after 0.8s. |
| `model-orbit` | A pool of sparks picks random beams. Dragging turns the ring, and speed falls by a factor of 0.91 per 16ms. | Spark 900–1600ms, then a rest of 300–2500ms. Name tip 140ms. |
| `model-wheel` | One [spring](motion-system.md#spring) pulls the drum to the nearest row. Dragging sets the position, and a flick keeps its speed. | Rows are 20° apart, with four visible each side. They fade by the cosine of their angle to the power 1.6. |
| `region-dach` | Old and new maps overlap during a switch. The menu opens with `clip-path`. | Border band every 14s. Map in 520ms from 0.94, out 320ms to 1.04. Menu fill 190ms. |
| `side-folder` | Pure CSS hover. | Pocket 0.6s, documents 0.55s, with `0.2, 0.85, 0.25, 1`. |
| `tab-overload` | Hover moves the highlight between windows. | Shimmer every 2.4s, highlight 0.3s. |
| `team-invite` | Several keyframe tracks share one loop length, so the parts stay in step. | A 4.4s loop with `0.7, 0, 0.25, 1`. |
