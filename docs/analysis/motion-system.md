# Reference analysis: affectUI motion system

How affectUI moves, and how that motion is built. Per-component detail is in two companion files:

- [motion-free-components.md](motion-free-components.md): the 51 free components, plus the free
  motion effects, blocks and illustrations, with exact values from source.
- [motion-pro-components.md](motion-pro-components.md): the 158 Pro components, plus the other Pro
  items, from the public docs.

Coface UI's own rules are in [design-and-motion.md](../design-and-motion.md). This file describes the
reference, not what we ship.

## Sources and limits

Analysed 2026-12-31.

| Tier | Source | What that means |
| --- | --- | --- |
| Free | MIT source at [`flohoeller/affectui`](https://github.com/flohoeller/affectui), commit `c4ca5e1` | Values and techniques are read from code |
| Pro | Motion notes in `https://www.affectui.com/llms-full.txt` | Behaviour is documented; the technique is our inference |

- No Pro source was read. See the [licensing boundary](README.md#licensing-boundary).
- Nothing was run in a browser, so look, smoothness and frame rate are unverified.
- Values are for the default variant. Differences in the "clean" variant are listed
  [below](#default-and-clean-variants).

## Principles

These are visible across the source and docs:

1. **Motion explains a change.** Something entered, moved, resized, finished or is still running.
2. **Nothing jumps.** Boxes glide to a new height or width, and text slots keep their size.
3. **First render is still.** Size transitions are enabled only after the first measurement. Entry
   animations are separate and deliberate.
4. **Changes can be interrupted.** CSS transitions and springs continue from the current position.
   Several Pro cards also document that a second click reverses a fold midway.
5. **Loops mean work.** Twinkle, shimmer, sheen and pulse mark running or waiting things. They stop
   when the work stops.
6. **One moving thing per area.** The project's own instructions ask for one animated item per area,
   never two side by side.
7. **Reduced motion is part of the component.** The end state appears at once.

## Tokens

### Easing

Most free items define a private easing variable that reads a shared one first, for example:

```css
.ui-btn { --ui-btn-ease: var(--aui-ease, cubic-bezier(0.22, 1, 0.36, 1)); }
```

Setting `--aui-ease` on a parent therefore retimes all of them. Items with a hard-coded curve do not
follow it.

| Curve | Use |
| --- | --- |
| `0.22, 1, 0.36, 1` | The standard curve: entries, glides, folds, morphs |
| `0.25, 1, 0.5, 1` | Button width and label swap |
| `0.34, 1.56, 0.64, 1` | Overshoot: chosen date, logo cluster |
| `0.32, 0.72, 0.24, 1` | Message actions |
| `0.85, 0, 0.15, 1` and `0.65, 0, 0.35, 1` | Reaction bar: count, then icon |
| `0.7, 0, 0.25, 1` and `0.65, 0, 0.25, 1` | Staged scenes: agent team, team invite, layer stack |
| `0.2, 0.7, 0.2, 1` | Text reveal |
| `0.4, 0, 1, 1` | Leaving, as in the DACH map |
| `ease` | Colour, shadow and opacity |
| `linear` | Endless rotation, shimmer and drift |

### Duration

affectUI has no shared duration tokens. The values cluster as follows:

| Range | Use | Examples |
| --- | --- | --- |
| 90–160ms | Hover, press, colour | Tree row 90ms, menu item 120ms, button 160ms |
| 160–220ms | Popups and highlights | Tooltip 160ms, highlight 180ms, select 200ms, menu 220ms |
| 240–320ms | Ticks, messages, folds | Error message 260ms, tick 280ms, filter group 320ms |
| 340–480ms | Height, width and layout moves | Comment height 380ms, button width 480ms, stack 460ms |
| 520–1100ms | One-off emphasis | Progress tick ring 560ms, setup bar 900ms, progress fill 1100ms |
| 0.7–2.4s | Loops | Spinner 750ms, twinkle 1.2s, skeleton 1.6s, live dot 1.8s |

Leaving is usually faster than entering. The dialog enters in 260ms and leaves in 150ms.

### Distance, scale and blur

| Property | Usual value |
| --- | --- |
| Entry offset | 3–4px for popups, text and rows; 8px for dialogs and larger cards |
| Slide between pages | 14px |
| Popup start scale | 0.96 for menus, 0.97 for hover cards, 0.98 for lists attached to a field |
| Press scale | 0.97 for a button, 0.95 for an icon button, 0.9 for a checkbox |
| Pop | From 0.6–0.9, through 1.06–1.28, to 1 |
| Entry blur | 2px for small text, 3px for labels and rows |

## Architecture

- **One file per item.** Styles sit in a `<style href="…" precedence="default">` tag. React 19 moves it
  to the head once, however many instances render.
- **No animation library.** Items use CSS, the Web Animations API and `requestAnimationFrame`.
- **State lives in attributes.** React sets `data-open`, `data-done` or `data-leaving`, and CSS
  decides how the change looks.
- **Indexes live in variables.** `--i`, `--n` or `--d` on an element drive its delay.
- **Logic is repeated.** The smooth-height hook, for example, is copied between files. In a package
  like ours, it belongs in one module.

### Which tool does what

| Need | Tool | Free examples |
| --- | --- | --- |
| Two-state change | CSS transition on a data attribute | Switch, checkbox, tree view |
| Entry or loop | CSS keyframes | Menus, skeleton, spinner |
| Replay on new content | New React `key`, so keyframes restart | Button label, form error |
| Animate from a measured size | `element.animate()` | Button width, integration beam tiles |
| Continuous position or physics | One `requestAnimationFrame` loop writing styles directly | Marquee, model wheel, cover flow |
| Follow content size | `ResizeObserver` | Comment thread, notification stack |
| Start in view, or pause off screen | `IntersectionObserver` | Number ticker, logo marquee |
| Animate a mask or gradient | `@property` with a typed value | Scroll area, segmented control, grid background |

The free source has no View Transitions, `@starting-style`, `offset-path` or `visibilitychange`. Some
Pro docs do mention pausing in a hidden tab.

## Patterns

The per-component files refer to these names. The code sketches are ours and show the technique in a
minimal form; they are not copies of affectUI source.

### Enter

Fade in from a small offset, scale or blur. A popup starts from the side it is attached to:
`data-side` picks the keyframes, and `transform-origin` points at the trigger. If the popup flips, it
enters from the new side.

*Free: dropdown menu, popover, hover card, tooltip, select, dialog.*

### Stagger

The same entry with a delay per index. Free delays run from 22ms per OTP digit to 160ms per agent.
Long lists cap the index: Tips Panel uses at most 12 steps of 50ms.

```css
.row { animation: enter 480ms var(--ease) both; animation-delay: calc(var(--i) * 50ms); }
```

*Free: change summary, comment thread, progress tracker, text reveal.*

### Fold

Two techniques are used:

- **Grid rows**, when content opens and closes. `grid-template-rows` goes from `0fr` to `1fr`, with
  `overflow: hidden` on the child. No measuring is needed.
- **Measured height**, when content changes while open. An inner box is observed, and its height is
  copied to an outer box that has the transition.

```tsx
useLayoutEffect(() => {
  const sync = () => { outer.style.height = `${inner.offsetHeight}px`; };
  sync();
  const observer = new ResizeObserver(sync);
  observer.observe(inner);
  // Enable the transition one frame later, so the first render stays still
  const frame = requestAnimationFrame(() => outer.setAttribute("data-smooth", ""));
  return () => { observer.disconnect(); cancelAnimationFrame(frame); };
}, []);
```

A closed fold must also leave the tab order. Tree View delays `visibility: hidden` until the 220ms
fold ends.

*Free, grid rows: tool call card, tree view, filter menu, decision inbox. Measured: comment thread,
email draft, filter menu chips.*

### Glide

An element moves from its old place to its new one. Free items use four forms:

- **Highlight:** one absolute element takes the active row's top and height, with a 180ms transition.
- **Pill with a leading edge:** the segmented control sets `left` and `right`. The edge facing the
  target takes 270ms and the other 400ms, so the pill stretches and then settles.
- **FLIP:** measure before and after, then animate from the difference to zero.
- **Width:** measure the old and new width, then call `element.animate()`.

```ts
const dx = before.left - after.left;
const dy = before.top - after.top;
element.animate(
  [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
  { duration: 460, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
);
```

*Free: menus, segmented control, notification stack, button, integration beam.*

### Shared morph

One surface changes size while the parts present in both states travel to their new places. Parts that
exist only in the open state blur in. Folding plays it backwards from the current position.

The nearest free example is the OTP success state: the boxes slide together while one frame becomes
the "Verified" pill. For Pro cards, a likely build is FLIP on each shared part plus one height
animation, all driven by one progress value so that it can reverse.

### Swap

The old content leaves with a fade and blur while the new content enters. Thinking Loader keeps the
leaving label in state and shows both at once, one rolling out in 320ms and one in over 460ms. Icon
swaps stack two icons and cross-fade scale, opacity and blur.

*Free: thinking loader, message actions, code block, text field.*

### Roll

Numbers move like a counter. There are two depths:

- **Changed digits only:** give each digit a key and let the new one enter from below.
- **Digit columns:** each column holds 0–9 and moves by its position. Number Ticker works out the
  direction from the old and new value and drives every column from one 900ms loop.

Use tabular numerals, and give screen readers the plain number once.

*Free: number ticker, reaction bar, progress tracker, number input.*

### Count

A value is interpolated each frame and formatted as text. Pro docs often say numbers and bars share
one tween, so totals stay in step with widths.

### Draw

A path draws itself. `pathLength={1}` normalises the length, so the CSS is the same for every shape.

```css
.tick { stroke-dasharray: 1; stroke-dashoffset: 1; }
[data-done] .tick { stroke-dashoffset: 0; transition: stroke-dashoffset 260ms 40ms var(--ease); }
```

Ticks start 40–160ms after their box fills, so the two read as cause and effect. For a connector that
retracts, run the offset the other way.

*Free: checkbox, menu ticks, thinking loader, team invite.*

### Travelling light

A short light runs along a connector: bright at the head, clear at the tail. Integration Beam does it
with one dash per path:

1. Measure the path with `getTotalLength()`.
2. Set `stroke-dasharray` to one segment, and move it with `stroke-dashoffset`.
3. Each frame, read the head and tail with `getPointAtLength()`, and put the ends of a
   `userSpaceOnUse` gradient there.

Two other builds appear in the free source. Lead Sourcing animates the ends of an SVG gradient with
`<animate>`. Model Orbit rebuilds a nine-point path between tail and head each frame.

The arrival usually triggers the next step: a ring, a fill or a new card.

### Arrival fill

The card a light reaches fills softly from the edge the light came in by, then clears. Affect calls
one version Gradient Floor. It is documented for Pro only. A likely build is a masked or clipped
gradient layer whose origin is the connector's port.

### Shimmer

A light band passes over text or placeholders.

- **On text:** a gradient background clipped to the text, with `background-position` animated.
- **In sync:** Shimmer Loader fixes its gradient to the viewport, so all blocks share one sweep.

*Free: comment thread, thinking loader, tool call group, skeleton, shimmer loader.*

### Sheen

A light band passes over a bar, row or card while it is running. It often comes with a soft glow at
the bar's leading edge. The free examples are the Progress Tracker shine and the Skeleton sweep: a
pseudo-element or gradient that moves across a clipped box.

### Twinkle

An agent's 3 × 3 pixel mark fades in a diagonal wave. Avatar runs one 1.2s opacity animation on every
square, with these delays:

```text
  0  120  240
120  240  360
240  360  480   (ms)
```

It means "this agent is working" everywhere in the library, and rests otherwise.

### Pulse

One soft ring or breath for something live or waiting. Badge scales a ring from 1 to 2.6 and fades it,
in 1.8s. Waiting states breathe in amber.

### Pop

A short overshoot confirms a small result, such as a tick, star or reaction. It plays on the change,
not on every render.

### Grow

A bar or area grows from its origin with `transform: scale`, `width` or `flex-grow`. Live bars follow
the clock instead of a fixed duration.

### Rescale

When data outgrows an axis, the scale glides to its next round value, and every bar, tick and line
follows. All positions should come from the same interpolated scale. It is documented for Pro only.

### Focus dim

Hovering or focusing one item fades the others back; nothing changes size. The free testimonial wall
dims the rest and lifts the hovered card by 3px.

### Direct drag

Dragged items follow the pointer with no easing. On release, a glide, fling or spring takes over.
Pointer capture keeps the drag alive outside the element. Every drag needs a keyboard equivalent.

### Velocity loop

Continuous motion is one loop that owns a velocity and eases it towards a target. It is independent
of the frame rate:

```ts
velocity += (target - velocity) * (1 - Math.exp(-dt / tau));
position = wrap(position + velocity * dt, length);
```

The marquee uses a `tau` of 0.32s to stop, 0.7s to resume and 0.55s after a fling. `dt` is capped at
0.05s, so a paused tab does not cause a jump.

### Spring

Each frame adds a force towards the target and removes some speed. Model Wheel sets damping to
`2 * sqrt(stiffness) * ratio`, where a ratio below 1 gives a small overshoot.

### Shader field

Pro gradient backgrounds are described as warped noise on a closed loop, so the end meets the start.
That suggests canvas or WebGL, but the docs we read do not say which.

## Lifecycle rules

- **Leaving items stay mounted.** Mark them `data-leaving`, wait for the exit, then remove them. The
  dialog waits 200ms and Notification Stack 320ms.
- **Clean up.** Disconnect observers and cancel frames and timers when the component unmounts.
- **Loops read the latest props through a ref,** so a prop change does not restart the motion.
- **Some loops stop off screen.** Marquee, testimonial wall, number ticker, both clouds, model wheel,
  integration beam and logo cluster watch their visibility, with thresholds from 0 to 0.35. Others
  never check it: Model Orbit's light, and the endless CSS animations in Agent Team, Team Invite and
  the DACH map, for example.
- **Springs stop themselves.** Cover Flow ends its frame loop once position and speed have settled.
- **Confirmation states reset.** A copied tick returns after 1.4s in Code Block and Tool Call Card,
  and after 1.6s in Text Field and Message Actions.

## Reduced motion

| Mechanism | How | Used for |
| --- | --- | --- |
| CSS media query | `animation: none`, or durations of 1ms | Keyframes and transitions |
| `matchMedia` in JS | Skip `animate()` and loops, set the end state | Measured and physical motion |
| `matchMedia` in React | Do not render the animated element | SVG `<animate>`, which ignores CSS queries |

- Durations of 1ms, unlike `animation: none`, still fire end events.
- A spinner keeps turning slowly, because it is the only sign of work: 2.4s in Spinner and 1.6s in
  Dialog.
- Delays need resetting too. Otherwise staggered content appears late, one item at a time.
- `empty-state`, `kbd` and `separator` have no rule, because they do not move.

## Default and clean variants

Every free component, and both free blocks, has a second `-clean` file. We compared the CSS
transitions, animations, timing variables and numeric JS durations of each pair by script. In 22 of
the 53 pairs they match. The main differences in the rest:

| Item | Default | Clean |
| --- | --- | --- |
| Button, Icon Button, Dialog buttons, Code Block, Text Field, Number Input, Profile Menu, Message Actions: colour or shadow | 160ms | 140ms |
| Decision Inbox, Notification Stack, Smart Recommendation, Tips Panel: button press | 160ms `ease` | 160ms, item curve; colours 140ms |
| Date Picker: open, slide, value | 220ms, 300ms, 260ms | 200ms, 260ms, 240ms |
| Dialog: panel entry | 260ms | 240ms |
| Filter Menu: box, tick | 180ms, 260ms | 160ms, 240ms |
| Logo Marquee: link | 260ms | 240ms |
| Message Actions: curve | `0.32, 0.72, 0.24, 1` | `0.22, 1, 0.36, 1` |
| OTP Input: success pill | Width, height and radius, 460ms after 220ms | Width, plus background 300ms after 300ms |
| Progress Tracker, Reaction Bar: row or chip background | 160ms | 90ms |
| Segmented Control: indicator | 380ms | 200ms |
| Segmented Control, Toggle Group, Tree View: curve | `0.22, 1, 0.36, 1` | `0.25, 0.9, 0.3, 1` |
| Spinner: one turn | 750ms | 800ms |
| Thinking Loader: sweep | 1.8s | 1.6s |
| Time Picker: highlight | 180ms | 160ms |
| Toggle Group: press, fill growing in | 200ms, 320ms | 160ms, 200ms |
| Tool Call Card: done tick | Draws after 80ms | Dot pops in 460ms with overshoot, tick draws after 160ms |
| Tooltip: entry | 160ms, from 3px away | 140ms, from 2px away |

The script does not compare keyframe contents, inline styles or durations computed at run time. Pro
docs describe "classic" and "clean" styles that share one behaviour.

## Where the docs and source disagree

- **Text Reveal:** the docs say it starts when 30% is visible. The source uses a threshold of 0, with
  a comment that a paragraph taller than the screen would never reach 30%.

## What this means for Coface UI

These are suggestions, not decisions:

1. Keep one shared module each for smooth height, FLIP, rolling numbers and the frame loop.
2. Build one connector component with Draw, Travelling light and retract. Many Pro views need all
   three.
3. Build one agent mark with Twinkle, and use it as the only "working" sign for agents.
4. Drive bars, axes and totals from one interpolated value, so they cannot drift apart.
5. Stop loops off screen and in hidden tabs. The free source does the first only in places, and never
   checks for a hidden tab.
