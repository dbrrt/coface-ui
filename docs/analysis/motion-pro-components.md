# Reference analysis: motion in Pro affectUI items

What moves in each Pro item, and what sets it off. Pattern names link to
[motion-system.md](motion-system.md#patterns). What each component is for, and how it is used, is in
[pro-components.md](pro-components.md) (all 158 Pro items, including `agent-vitals` and `quick-chat`),
and the visual design & colour palette synthesis is in
[pro-design-color-motion.md](pro-design-color-motion.md).
State logic is only described here where it triggers motion. "Loop" means a plain endless drift and
has no section of its own.

- **Source:** the public docs file `https://www.affectui.com/llms-full.txt`, December 2026, in our own
  words. No Pro source was read; see the [licensing boundary](README.md#licensing-boundary).
- **Documented:** the "Motion" columns. **Our reading:** the "Patterns" columns, and everything under
  [How they are probably built](#how-they-are-probably-built).
- **Reduced motion:** the end state appears at once and loops stop. Exceptions are marked *Reduced*.
- **Not tested:** nothing was run in a browser. Easing curves and most durations are not published.

## Rules the Pro items share

- **Motion follows data.** A light runs because a hand-off happened. A bar grows because work is
  running. Few things move for decoration.
- **Live work has a fixed vocabulary.** A running name shimmers, a running bar has a sheen and a
  glowing front edge, and an agent's pixel mark twinkles. Waiting breathes, often in amber.
- **What is already there stays still.** Only the new piece of a line, list or chart is drawn.
- **Layout does not jump.** Room is reserved, numbers have fixed slots, buttons keep their width, and
  a card's height glides.
- **Folds can be reversed.** A click in the middle of a morph turns it around from where it is.
- **Positions come from the clock.** Several items say they compute positions from the time, so a
  slow frame rate or a late render does not change the result.
- **Loops rest.** Agent Graph and Cache Flow stop when off screen or when the tab is hidden. Agent
  Queue stops when nothing moves or it is off screen.
- **Hover dims the rest.** The hovered item keeps its size; everything unrelated fades back.

### Published numbers

| Item | Value |
| --- | --- |
| `quick-chat` | Panel opens to full height once, in 560ms |
| `agent-steering` | Note glides from the queue into its step in 620ms |
| `multi-agent-run` | Lead opens in 280ms; subagents follow 45ms apart; above 60 subagents, existing ones do not animate |
| `agent-board` | Other cards fade back in 200ms |
| `agent-workbench` | Info card enters in 180ms and leaves faster |
| `response-stream` | New words sharpen in about 180ms |
| `review-center` | Decided row closes in about 300ms |
| `agent-graph` | Link width eases over 0.7s and fades back after 6 quiet seconds |
| `voice-session` | One bar every 90ms, each growing for about 250ms |
| `tool-calls-network` | A live run shows its last 36 seconds or so |
| `approval-card` | Countdown turns amber in the last 10 seconds |
| `delegate-board` | In Auto, one hand-off about every second |

## How they are probably built

This section is inference. It is based on the free source and on what the docs describe.

| Behaviour | Likely build |
| --- | --- |
| Card or row glides to a new place | [Glide](motion-system.md#glide): FLIP, measured before paint. The docs name FLIP for `agent-plan` and `agent-inbox` |
| Pill grows into a card, logos fly to their rows | [Shared morph](motion-system.md#shared-morph): one progress value drives the shape, the height and each shared part |
| Connector draws, then retracts | [Draw](motion-system.md#draw): dash offset forwards, then backwards |
| Spark or light on a connector | [Travelling light](motion-system.md#travelling-light): a moving gradient along the path, as in the free Integration Beam |
| Card fills from the edge the light came in by | [Arrival fill](motion-system.md#arrival-fill): a masked gradient that starts at the port |
| Nodes, links and pulses move together | One `requestAnimationFrame` loop that writes attributes directly. The docs say so for `agent-graph` |
| Timeline slides with "now" | Every x position is a function of the current time and the visible range |
| Several numbers and bars stay in step | One tween shared by all of them, as documented for `compact-breakdown` and `usage-meter` |
| Row opens and closes | [Fold](motion-system.md#fold): grid rows from `0fr` to `1fr`, or a measured height |
| Agent mark twinkles | [Twinkle](motion-system.md#twinkle): one opacity keyframe, delayed by row plus column |

## Form controls

| Component | Motion | Patterns |
| --- | --- | --- |
| `combobox` | Chips pop in, and flash before folding away. The field and the list glide to new heights. A grey highlight glides to the active row. Checks spring in; the count rolls | Pop, fold, glide, roll |
| `date-range-picker` | Panel scales and fades in. Months slide in from the direction of travel. After the first click, a lighter band previews the range up to the pointer. The comparison period is a grey band with outlined ends | Enter, glide |
| `dropzone` | Dragging files over it fans out three small documents and makes the outline solid blue. Rows grow in one by one; a check pops when a file is done. A failed row shakes and its bar turns red | Stagger, grow, pop, fold |
| `stepper-form` | Old step slides out one way while the new one slides in from the other. Card height and button width glide. A finished number becomes a drawn check. An invalid field shakes once and its message folds in. The plan ring glides between cards | Glide, draw, fold, pop |
| `integration-settings` | Switching off folds the settings; the save bar slides open when something changes | Fold |
| `prompt-library` | Highlight slides to the chosen template while the content cross-fades. The part being typed lights up in both the field and the preview. The token estimate rolls. Use pulses once when the last variable is filled | Glide, swap, roll, pulse |
| `billing-schedule` | New lines slide in and the table height glides. Menus scale in. The end date fades when it changes | Fold, enter, swap |

## Overlays and menus

| Component | Motion | Patterns |
| --- | --- | --- |
| `command-menu` | Grey highlight glides between rows. The row that runs is pressed briefly, then a check and its name appear in the tray | Glide, pop |
| `integration-picker` | Highlight glides across both groups. The service tile swaps with blur and lift; the arrows turn once on connecting. While connected, a ring keeps spreading, but not off screen | Glide, swap, pulse |
| `toaster` | New toasts lift in; those behind move back and shrink. Hover or focus fans the stack into a list with measured heights. In promise toasts the arc closes into a ring while the check or cross draws. A swipe throws the toast out; a short swipe springs back. *Reduced:* the spinner keeps turning | Glide, draw, direct drag |

## Status and feedback

| Component | Motion | Patterns |
| --- | --- | --- |
| `setup-guide` | Groups unfold. A finished group is struck through, folds away and opens the next one | Fold, draw |
| `project-card` | The head stays put while the list unfolds below. Hovering a subtask thickens its ring segment; ticking it draws the check and darkens the segment. Hovering a person dims everyone else's work. The number in the ring pops on change | Fold, draw, focus dim, pop |

## Data and charts

| Component | Motion | Patterns |
| --- | --- | --- |
| `stat-card` | Number rolls from zero on first view, then to each new value. Loading placeholders have a slow sheen | Roll, sheen |
| `trend-chart` | Lines draw from the left and bars grow from the zero line. New data eases each point from its old place, even between ranges of different length. Guide, dots and tooltip glide | Draw, grow, glide |
| `kpi-chart` | Lines draw from the left. Guide, dots and tooltip glide between points | Draw, glide |
| `breakdown-chart` | Bars grow and restack when measure, slice or segment changes. Hover dims other bars and marks the table row | Grow, focus dim |
| `compact-breakdown` | One tween moves the total, the rows and the bar together. Rows slide to a new rank; missing parts fold away. Hovering a part rolls the big number to it, and leaving rolls it back. The period pill slides | Roll, glide, fold, focus dim |
| `usage-meter` | Bar fills and numbers count in one frame loop. Changing period glides the pill, the parts and the card height; a missing category shrinks to nothing. Near the limit, an amber dot pops in and the button nudges and turns solid | Grow, count, glide, pop |
| `metering-chart` | Bars rise from the left in a wave. Heights and axis ease on change. The breakdown tag glides along with the pointer. The live bar has a slow sheen | Stagger, rescale, sheen |
| `model-usage` | Bars rise one by one. Changing the measure resizes segments, which keep order and shade. Hover dims the others and opens a card | Stagger, grow, focus dim |
| `token-forecast` | Plays in order: line and striped area, then the pink part dot by dot, then the forecast fan. Event logos drop onto their lines. The dot at "now" pulses. Changing the period replays it | Draw, stagger, pulse |
| `experiment-card` | The head stays put and the comparison unfolds. Changing the metric rolls all numbers in one tween while bars and columns glide. Hovering a variant widens its column. Picking a winner turns its badge into a check | Fold, roll, glide, focus dim |
| `data-table` | Tag picker drops in, sort arrows turn, checkboxes pop | Enter, pop |
| `calendar` | Meetings fade in one by one. The next period slides in from the side it comes from | Stagger, glide |
| `model-fit` | Head, models and summary fade up in turn. Changing the quantization resizes every bar, fills or empties the meters and counts the numbers | Stagger, grow, count |
| `model-pull` | Layers fade up in turn. A downloading layer has a growing bar with a sheen; a light passes over it while its digest is checked. Finished layers, Ready and Run pop in. *Reduced:* spinners turn slowly | Stagger, sheen, pop |

## Chat and authoring

| Component | Motion | Patterns |
| --- | --- | --- |
| `thinking-state` | Header shimmers with a live timer, then becomes "Worked for …". Steps fade up and the line grows down to each. Sources pop in; the active step pulses. A blue check ends it | Shimmer, stagger, draw, pop |
| `reasoning-summary` | The running segment grows each frame with a sheen; new segments open from the left. The card height glides. Hover dims the rest | Grow, sheen, twinkle, focus dim |
| `chat-composer` | On an approval request a hand waves, then morphs into the access pill. Menus open from the corner by their button, towards the side with more room. Recorded words are grey until confirmed, beside a scrolling dotted trace | Shared morph, enter, glide |
| `model-picker` | Menu scales from the trigger's corner and closes the same way. Pointing at a model fills its bars by segment and dims other rows. Effort unfolds and its thumb slides. Time and price roll; the trigger label cross-fades | Enter, fold, roll, focus dim |
| `ai-answer` | Source cards pop in while the label counts them. Words sharpen from blur, citation chips pop, and a dot pulses where text grows. Hovering a chip lights its source, and the reverse. The height glides | Pop, enter, pulse, focus dim |
| `cited-answer` | A hovered marker tints its sentence and lights its chip. A hovered chip tints all its sentences and dims the rest. The preview unfolds, and changing source cross-fades in place | Focus dim, fold, swap |
| `response-stream` | New words sharpen from a light blur. The caret is a thin glowing bar that breathes. Dismiss fades the answer. *Reduced:* words still stream, without blur, and the caret is still | Enter, pulse, twinkle |
| `run-controls` | A steering note drops into the answer where it lands. Queued messages rise. Send, Stop, Queue and Steer swap in place | Enter, swap, pulse |
| `comments-panel` | New comments fade in, edits show a spinner, the sort menu drops in | Enter |
| `inline-diff` | Accept shrinks the struck words to nothing and the green tint fades; reject does the opposite. The popover glides between changes. The page scrolls only if the next change is out of view. The toolbar becomes "All changes reviewed" with a drawn check | Fold, glide, swap, draw |
| `writing-assistant` | A glow drifts in the lower half. While listening, the mic turns dark with three bars and a spreading ring, and words appear live in the field. The finished sentence then moves into the chat and the reply streams | Pulse, enter, glide |
| `mail-compose` | Agent types subject and text behind a caret, with longer pauses after a pill and at a line end. Pills fade in without a bounce. Writing again fades the old text first. *Reduced:* the whole draft at once | Enter, twinkle, shimmer |
| `prompt-history` | New prompt rises, its dot pops and its line draws. An edit bends a new lane out beside the changed prompt; the old version turns grey. Hover slides in a pencil | Draw, pop, shimmer, focus dim |
| `voice-session` | A bar grows in every 90ms while lanes glide left. A blue shimmer runs along the agent's lane while it thinks. Words darken as they are spoken. *Reduced:* lanes step; bars appear at full height | Grow, glide, shimmer, twinkle |
| `quick-chat` | Panel opens to full height once, then content appears in room that already exists. The message flies from the field into its bubble; the mark flies to its answer. Files drop into a folder that opens slightly on hover | Shared morph, twinkle |

## Human review and control

| Component | Motion | Patterns |
| --- | --- | --- |
| `approval-card` | On a decision, card and footer blur out, the height glides to one row and a check or cross draws. The countdown ticks once a second, without animation. *Reduced:* a slow spinner stays | Swap, fold, draw |
| `approval-gates` | Requests lie like stacked toasts. A decided one drops out and the next rises; a rejected one shakes first. The stack keeps the height of its tallest card | Glide, enter |
| `permission-request` | Preview rows rise in turn. The Allow label swaps when the scope changes. A decision folds the card to one line; a thin bar drains until a timed grant ends | Stagger, swap, fold, pop |
| `decision-card` | The next decision fades in. After the last, the height folds to zero. When revealed from elsewhere, it pulses grey once | Enter, fold, pulse |
| `agent-inbox` | A changed task shows its new state in place first, then glides to its new column. Cards open in place to a small timeline. Clocks tick each second | Glide, fold |
| `review-center` | A decided row shows a check or cross where its time was, then fades and closes. The next item follows a beat later. The pressed button flashes its tint. New rows open at their sorted place. J and K slide the item | Fold, enter, grow |
| `agent-plan` | Dragging reorders live; keyboard moves and changes from props glide too. Removed steps collapse. A number ring becomes a ray spinner, then a drawn check. The progress line fills by segment. The tray swaps actions for run status. *Reduced:* the spinner stands still | Direct drag, glide, fold, draw, swap |
| `agent-steering` | A note glides from the queue into its step and lights up on landing. Card height follows its content. Checks pop | Glide, shimmer, pop |
| `autonomy-dial` | Actions glide to their new group, a beat apart, when the level or a lock changes. The height follows, counts roll and the pill glides | Glide, stagger, roll |
| `agent-ledger` | A new change opens its row, then fades in. Pointing at Undo marks everything built on it: blue will be undone too, amber cannot. Undo strikes the rows a beat apart. Row height never changes | Fold, focus dim, draw, stagger |
| `handoff-request` | The button shows "Joining", then turns from black to a white "Hand back" at the same width. Your mark slides to the front of the stack, logos fade back and the clock switches. Handing back runs in reverse. Only the inner circle of a logo lifts, so hover does not flicker | Swap, glide, twinkle |
| `extraction-review` | Fields fill one by one and the selection follows. A line draws from the field to its card, whose height glides. Placeholders have the final size. A saved case drops into the list | Stagger, draw, glide |
| `confidence-gate` | A light runs from input to model, a square slides into its column, then the light runs on to the outcome. Input pieces swap in turn. Moving the threshold recolours squares and rolls the numbers. The mark always finishes its wave | Travelling light, swap, roll, twinkle |
| `conflict-radar` | A bar grows in when an agent touches a file, with a sheen while it writes. A conflict draws a line between bars, with a glow running along it until settled | Grow, sheen, travelling light |

## Run status and activity

| Component | Motion | Patterns |
| --- | --- | --- |
| `agent-monitor` | A new step rolls up into the well; a finished one drops onto the list and pushes the rest down. Folded, tool logos collect in a stack and lift on hover. Hovering a bar or row lights its partner and scrolls it into view. State changes swap while the width eases. A waiting bar breathes in amber | Roll, swap, glide, sheen, focus dim |
| `agent-island` | The pill's width springs to each step while words blur out and in. The same shape grows into the panel and the ring stays in its corner. The ring fills, then becomes a green check | Spring, swap, shared morph, twinkle |
| `running-now` | A pie ring fills with the steps, from orange through amber and teal to blue. A new step slides the old line up and out | Grow, swap |
| `agent-trail` | A light runs from the running step into its sub-step, whose dot rings once. Checks draw and the line fills. Sub-steps fold with their branch line | Travelling light, draw, fold, shimmer |
| `agent-activity-log` | A new entry blurs in. Only the new piece of line draws, with a spark at its tip, and the dot lands as the line arrives. A sub-agent's lane bends out and back in. The current row gets a pulse and a light sweep | Draw, travelling light, pulse, twinkle |
| `agent-findings` | The docs have no motion section and say nothing about motion elsewhere | Unknown |
| `away-summary` | Only the mark of what needs you breathes. A change swaps the row in place: mark pops, tick draws, count rolls. Folding slides the height | Pulse, swap, draw, roll, fold |
| `agent-recap` | On opening, the line draws from left to right; each dot pops as it is passed, its card fades in and counts run along. The pointer line snaps to nearby events and links dot and card | Draw, pop, count, focus dim |
| `agent-task-card` | Shared parts fly to their places while the first line stays fixed; the rest blurs in. Reversible at any point. The bar goes from red through yellow to green. A retry turns the icon, draws a branch and moves later dots to the new lane | Shared morph, draw, pop, sheen |
| `agent-task-log` | Folding blurs the cards out and flies each mark into the head; unfolding sends them back. Reversible. A new log line sharpens in place with a light over it. Paused tasks hold still | Shared morph, swap, shimmer |
| `agent-group` | A pill grows into the card while logos fly from the stack to their rows. Contents blur in. Folding runs backwards, with contents kept inside the shrinking shape | Shared morph, shimmer, pop |
| `agent-board` | An update runs as a spark into the project, behind its card and on to the output. There the text blurs in, the count ticks and a bar joins the activity strip. A highlight dims other cards and lines | Travelling light, draw, focus dim |
| `agent-issue-stack` | Stack: the front card slides down, fades and joins the back; a swipe does the same. Cycle: a strip grows into the card while the open card folds into a strip. *Reduced:* it also stops advancing by itself | Glide, fold, direct drag, twinkle |
| `agent-finder` | Icons pop in turn. A dragged icon stays exactly where it is dropped and others glide aside. Quick Look and menus scale in; Get Info slides up | Stagger, direct drag, glide, enter |
| `agent-cursors` | Pointers glide, pop in and fade out in place. A comment pin grows into its window and folds back. The caret holds still while typing. A resized image keeps its corner under the pointer. An arc runs around the face of an agent that is present | Glide, shared morph, shimmer |
| `computer-use` | Cursor glides to its target and presses on each click. The step line slides in anew. The cursor fades out at the end, and to half on Take over. *Reduced:* the cursor jumps | Glide, shimmer, twinkle |
| `agent-workbench` | A light runs along the line in use, from the person or out to the files or tool. New steps come in from above. The called tool shimmers and the file being read lights up | Travelling light, enter, shimmer |
| `run-transit` | Fill glides to each value, with a sweeping light and a glowing head. The mark twinkles at the head and rests when paused, done or failed. The pill text swaps | Grow, sheen, twinkle, swap |
| `collaboration-stream` | Messages rise softly and "Writing…" shimmers. Picking a message or agent dims the rest. Clicking a quote scrolls to the original and lights it briefly | Enter, shimmer, focus dim |
| `multi-agent-run` | A new lead slides open, its line draws, then its subagents follow. The list keeps to the newest until you scroll up, and resumes at the end. *Reduced:* it jumps to the end | Fold, draw, stagger, shimmer |
| `deep-research-progress` | A right-angled line with a light joins the source being read to the section being written. When read, the source's logo drops into that section's citations. Totals roll | Travelling light, shimmer, roll |

## Queues and scheduling

| Component | Motion | Patterns |
| --- | --- | --- |
| `agent-queue` | Jobs join at the back; a priority job lands there first, then glides past. The front job becomes a growing bar in a worker. Done turns green and flies out; failed shakes, then leaves or returns with a retry badge. A rate limit stops the bars in amber with a countdown | Glide, grow, sheen, rescale |
| `agent-task-queue` | Show all fans the stack into a list that only grows downwards. The ring becomes a green disc with a drawn check. A finished card lifts away. Counts roll by digit | Glide, draw, roll, shimmer |
| `delegate-board` | The dragged card lifts, tilts and follows the pointer; the agent under it lights up with its new time. On drop it shrinks into the queue | Direct drag, glide |
| `scheduled-runs` | Each card flies from the stack into its session and shrinks to a chip. Session bars fill. During a drag, sessions without room turn striped grey and the target lights up | Glide, direct drag, grow |
| `run-window` | The window glides to each new place while "now" moves on the ruler. A light sweeps the part already passed | Glide, sheen, twinkle |
| `rate-limit-planner` | Load lines, peak dot, overflow hatching and tooltip ease together after a change. Buttons glide bars; a drag follows directly. Rows fold in and out | Glide, direct drag, fold, sheen |
| `fan-out-grid` | Cells appear in a wave. Running cells have a sheen, each slightly out of step; retrying ones breathe amber; finished ones pop once. Details scale from the cell | Stagger, sheen, pulse, pop, enter |
| `parallel-attempts` | Rows enter in turn. Running bars grow with a sheen, then turn green or red. The line under the name becomes the outcome without a height change. The chosen attempt gets a green wash and the others step back | Stagger, grow, sheen, focus dim |
| `merge-queue` | The merging branch draws from commit to commit with a spark, then turns green, and so does main up to that point. A conflict fades the last piece to red. Earlier merges are not replayed | Draw, travelling light, pulse |

## Time axis

| Component | Motion | Patterns |
| --- | --- | --- |
| `trace-waterfall` | New spans slide in as rows and grow from their start. A running span has a sheen and glowing edge. When the run outgrows the axis, the range glides to the next round value. Folded children become marks on the parent bar. Rows leave bottom first. Details scale out of the bar and back | Grow, sheen, rescale, fold, enter |
| `cost-waterfall` | Bars grow from where the step before ended. The axis glides to a new round value. Switching cost and tokens glides every bar | Grow, rescale, fold, shimmer |
| `tool-calls-network` | New calls slide in at the bottom and the list follows unless you scrolled up. The live view slides with "now". Sorting glides rows. Details slide in from the right | Grow, sheen, rescale, glide |
| `tool-call-lens` | Calls arrive from left to right. Dragging the window rolls p95, tags and numbers. On release the agent writes one line in room kept for it. *Reduced:* the line appears whole | Stagger, direct drag, roll, twinkle |
| `agent-flame-graph` | Builds row by row from the top. Zoom, metric and axis changes glide every block. Running blocks have a sheen and breathing edge | Stagger, glide, rescale, sheen |
| `agent-lanes` | The window slides with the clock; blocks and hand-off curves use the same time, so they stay joined. Live curves flow and waiting flags pulse. *Reduced:* it stands still and only updates | Glide, shimmer, travelling light, pulse |
| `handoff-swimlanes` | Boxes settle and lines draw column by column. A light runs each current hand-off, in the receiver's colour, or amber towards an approval | Stagger, draw, travelling light, pulse |
| `agent-swimlane-card` | Unfolds as a shared morph. The plan is grey from the start and fills up to "now". "Now" comes to rest and the lanes slide under it. Labels stay in view. A restart fades in instead of racing back. *Reduced:* lanes move in small steps | Shared morph, grow, draw, glide |
| `critical-path` | Bars grow in turn. After an edit, dependent spans slide a beat apart; in a drag, farther ones lag slightly. The highlight hops along a new critical path. Arrows follow every frame | Stagger, direct drag, glide |
| `plan-vs-actual` | A running bar turns amber past its plan. Waiting steps glide to new expected places. The finish line moves, its gap tints and the axis widens. Hover draws dependency links | Grow, sheen, glide, rescale, draw |
| `agent-timing` | A step rises to its level and returns to the baseline. A running step ends in a pulsing dot. A dashed hand-off draws as "now" passes it. *Reduced:* steps still follow "now" | Grow, draw, pulse |
| `agent-roadmap` | Bars grow from their start, then names and milestones follow, then curves draw. Current work has a light and a glowing edge. Clicking a lane dims the others | Stagger, grow, draw, focus dim |
| `blocked-on-you` | An open wait grows into "now" with marching hatching and a glowing edge. Approving closes it in place and the next bar grows out of it | Grow, sheen, count, twinkle |
| `workflow-run-timeline` | Running phases grow with "now" in pink, with a pinging head. A phase waiting for a person is dashed and pings faster. Hover shades a run's span over the chart. *Reduced:* not described in its motion section | Grow, pulse, sheen, focus dim |
| `inference-trace` | Rows fade up and bars grow from the axis start. A running bar has a sheen and a blinking edge. The Done check pops once. *Reduced:* the spinner turns slowly | Stagger, grow, sheen, pop |
| `agent-sequence` | A message draws across with a light at its tip and lands with a ripple. Lines fade from sender to receiver, so direction is readable when still. The receiver's bar grows down its lifeline | Draw, travelling light, pulse, grow |

## Graphs and trees

| Component | Motion | Patterns |
| --- | --- | --- |
| `agent-tree` | Connector draws from the parent's dot, then the card rises. Cards glide on any change and connectors follow each frame. Leaving agents fade bottom first while connectors pull back | Draw, stagger, glide, shimmer |
| `agent-crew` | A hand-off light runs hop by hop in the parent's colour. The card it reaches fills in its own agent's colour from the edge of arrival. Context bars fill | Travelling light, arrival fill, twinkle, draw |
| `agent-fleet` | The opened agent stays; others fade to half. The old tree retracts before the new one draws. The tree centres on its agent. A tasks window drops from a card | Draw, stagger, focus dim, glide |
| `agent-graph` | Lead, agents, then tools pop in, and links draw. A call is a solid dot, and its answer a hollow one, amber for you and red for an error; the node ripples. Links thicken with use. Nodes glide on a spring when the set changes. *Reduced:* a link lights up for each call | Pop, draw, travelling light, spring, pulse |
| `agent-org-chart` | Cards grow in and lines draw. An escalation light runs up to the person, leaves the line amber and repeats while open; on arrival one amber ring goes out. *Reduced:* an amber line and the request | Draw, travelling light, pulse, roll |
| `agent-branches` | The window slides with the clock and the run repeats. At a fork a spark enters each lane; at the join they step back together. The running task grows into "now" | Glide, draw, travelling light, shimmer |
| `agent-checkpoints` | A checkpoint rises, its dot pops and glints once, and its line draws. A rewind bends out a new lane; the old attempt turns grey | Draw, pop, shimmer |
| `rewind-branches` | On failure the playhead turns amber and sweeps back to the checkpoint. What came after becomes grey and dashed. The retry steps down with a spark in its own colour. Holds, fades, repeats | Draw, travelling light, shimmer, twinkle |
| `commit-trail` | A commit's check draws and the line fills blue. While committing, a light repeats up the last stretch and the marker rings on arrival. A merge folds open into its branch line | Draw, travelling light, pulse, fold |
| `agent-state-machine` | States settle, lines draw, counts appear. A transition sends one light along its line and rolls its count. The current state shimmers; a waiting one breathes | Draw, travelling light, shimmer, pulse, roll |
| `agent-loop` | Steps settle and arcs draw. Sparks run now and then along arcs already taken. Going back sends a spark back at once and rolls the count. Hover brings a step's loops forward | Draw, travelling light, sheen, focus dim |
| `self-review-loop` | A spark circles the current half of a spiral; a finished half draws in and its dot lands. The score counts up. On a pass, a green line runs to the middle. Later rounds shimmer like loading rows | Draw, travelling light, count, shimmer |
| `flow-builder` | Steps rise while their lines draw, then dots and plus buttons pop. A starting step gets blue light rising from the line's end. Status tags pop. A skipped path fades and is struck through | Stagger, draw, travelling light, arrival fill, pop |
| `agent-metro-map` | Lines fade in, then stations. A train glides to the next station, filling the line behind it, with a light ahead. Waiting stations breathe. *Reduced:* trains jump | Glide, travelling light, twinkle, focus dim |
| `petri-net` | A light repeats on an active step's arcs and a light sweeps its card. When done, it runs on and a token pops into each next place. A person's step uses a slower amber sweep and a pulsing photo. *Reduced:* tokens move without lights | Travelling light, pop, pulse, shimmer |
| `case-model` | A finished task turns its dotted connectors blue with a light; the diamond fills and the next task starts with an arrival fill. Documents drift into the file. The chosen tab grows into the folder while the open one steps back | Travelling light, arrival fill, pop, swap |
| `decision-tree` | Question, branches and consequences grow in order. A pick dims the rest and its path draws on to the outcome; then the tree fades and the next grows. "Other…" grows to three lines without moving its connector | Draw, stagger, focus dim |
| `root-cause-tree` | The hypothesis being checked shimmers. A rejected one fades back with a dashed line, but stays. The confirmed path draws in blue from the cause up. The evidence card glides in height | Shimmer, draw, stagger, glide |
| `judge-bracket` | The current match shimmers. The winner slides to the next round; the loser fades but stays. At the end the winner's path draws in blue and a cup appears | Shimmer, glide, draw |
| `memory-graph` | A light runs out to a tool, and back through the agent to what it learns. The card reached fills from that edge. Recalled items tint blue. Add glides into the panel | Travelling light, arrival fill, shimmer, glide |
| `tool-access-map` | A tool being called has a blue shimmer running down its line. Switching agent keeps tools and grey lines in place and redraws only the blue. The calls view slides over and the map grows to fit | Draw, shimmer, swap, glide |
| `agent-overlap-map` | Curves draw to the badges, which settle in turn. Hover brings curves to full colour with no size change. Undecided items breathe | Draw, stagger, focus dim, pulse |
| `threat-model` | A light runs one connector at a time in trace order; connector and ports firm up. A fill passes once through the card reached, in one side and out the other. Risky flows are red or amber. *Reduced:* risk squares still show | Travelling light, arrival fill, twinkle |
| `taint-flow` | A message draws across and ripples on landing, in red if tainted. Where an agent reads the taint, its bar turns red downwards and its mark turns red square by square. A blocked call stops at a shield, which bumps in | Draw, travelling light, pulse, pop |

## Flow and routing

| Component | Motion | Patterns |
| --- | --- | --- |
| `agent-handoff` | A light runs into the top of a column, the card drops in and the light runs on to the next agent. While dragging, valid agents lift and ring in blue. Cards keep their size | Travelling light, enter, direct drag |
| `handoff-relay` | At a hand-off the line fills light blue with a spark. Later, sparks run now and then on used lines, out of step, and rest while paused. The baton holder bounces and waiting agents step back. An agent's card opens where there is room | Travelling light, pop, shimmer, twinkle |
| `context-relay` | The context bar fills and turns orange past the mark. At the hand-off the grey line draws blue. The note drops onto the new queue and open tasks arc across in turn | Grow, draw, travelling light, stagger |
| `agent-router` | A light runs into the router and on to the chosen agent, whose card fills from that edge. The confidence bar fills while deciding. In lanes, the request drops into the queue | Travelling light, arrival fill, grow, shimmer |
| `agent-mailroom` | A light runs from the dispatcher to a column, the card drops in and those under it glide down. The window rises while the frame behind dims | Travelling light, enter, glide |
| `model-router` | Streaks run on each line as often as its share, fading at both ends. Changing strategy eases band widths and rolls cost and shares. Hover brings one model forward | Travelling light, glide, roll, focus dim |
| `model-cascade` | At each tier the light splits, runs round both sides of the box and meets below while a tint fills it. The request's square lands in the tier where it stopped. Input pieces swap in turn | Travelling light, arrival fill, swap, roll |
| `fallback-chain` | No motion section. Another note says that a running light and drawing branches stop under reduced motion | Travelling light, draw |
| `cache-flow` | Packets of brighter blocks glide along bands of quiet ones, more where more goes through. The failing share turns red at a model. Totals roll. *Reduced:* still blocks | Travelling light, roll, focus dim |
| `token-flow` | One soft wave crosses all bands at once, faster while streaming. Bands and card numbers grow together. Switching unit eases widths | Sheen, glide, roll, focus dim |
| `guardrail-funnel` | Bands grow from the middle in turn and ease to new widths. A slow sheen goes down the funnel, band by band | Stagger, grow, sheen |
| `decision-loop` | A light runs each connector as the event moves on, and a blue fill passes through the card at work, swapping its content as it crosses. Model bars grow, rules tick in turn, the action count bumps | Travelling light, arrival fill, swap, stagger |
| `decision-pipeline` | The working card fills from its line's side, then its answer, time and cost blur in. The value handed on pops up on the line and stays. A tray grows from a clicked card, and the run waits while it is open. *Reduced:* each run is shown finished | Arrival fill, travelling light, pop, fold |
| `decision-table` | Rules are checked in turn, cell by cell, while the checked value lights up in the request. A rule stops at its first failure and fades back. The match gets a sweep and its outputs pop in | Stagger, draw, sheen, pop |
| `agent-consensus` | A line draws from agent to answer and its vote lands as it arrives. A changed mind pulls the old line back while a new one draws. On consensus the winner lifts to white and dissenting lines become dashed | Draw, travelling light, glide, focus dim |
| `belief-trail` | Each finished source draws the next piece of trail, with a spark; its dot lands and a rung grows across the scale. The source being read has a dashed lead and a light band. The trail ends in a verdict badge | Draw, travelling light, shimmer, pulse |
| `source-map` | Words take the field's colour, a line draws to the field and its value blurs in, one field at a time. Pointing dims the rest and holds the next document until you let go | Stagger, draw, swap, focus dim |
| `rerank-list` | Chunks enter by similarity in grey. The one being read has a sheen, and its bar resizes in blue to its relevance. Then all glide to their new rank at once, with an arrow for the distance moved. *Reduced:* result at once; arrows step through questions | Sheen, grow, glide, draw |

## Context, memory and code

| Component | Motion | Patterns |
| --- | --- | --- |
| `context-window` | Changes sweep the field cell by cell, so a removed file empties from the left and later cells move up. Compacting shimmers in a wave, clears cells and rolls numbers; the button becomes "Compacted", then fades until the part has grown again | Stagger, shimmer, roll, swap |
| `context-compaction` | Entries being compacted shimmer in list and bar, then slide up into the summary while their slices squeeze together. Computed from the clock. *Reduced:* the summary replaces them | Shimmer, glide, fold |
| `context-map` | Tiles keep their order and glide to new places and sizes. Before and After glide between two maps. Changed text rolls. A shine repeats over the used count. *Reduced:* tiles jump | Glide, roll, shimmer |
| `memory-panel` | Filtering folds away rows that do not match; nothing slides across the list. Forget folds with blur, and Undo unfolds at the old place and scrolls to it. Counts roll. New memory unfolds into the editor | Fold, roll, swap |
| `feedback-memory` | A line draws with a spark in its rule's colour, the dot pops, the card glows and a strength bar is added. A forgotten rule fades in place while its lines pull back | Draw, travelling light, pop, glide |
| `repo-map` | An agent's mark hops between files and twinkles while writing. A file fills from the bottom in the agent's colour. A conflict blinks orange. *Reduced:* marks jump; nothing blinks | Glide, grow, sheen, twinkle |
| `diff-timeline` | A file's row rises out of blur on first touch, its bar grows and each edit widens into it. A wash glides to the file being edited. Line ends breathe a ring while live | Enter, grow, glide, pulse |

## Observability metrics

| Component | Motion | Patterns |
| --- | --- | --- |
| `agent-health-card` | One strip splits and each agent's strip glides to its row, blurred while fast and sharp on landing. Folding is slightly faster and reversible. A new bar pushes the others on by one | Shared morph, grow, glide |
| `agent-incident-card` | The small line glides down and grows into the chart, blurred while fast. The end dot pulses until the incident is resolved. The button text blurs over at a fixed width | Shared morph, pulse, swap |
| `agent-observability-stack` | A strip opens into the card while the open one folds; tile, title and figure stay put. The tile gains colour and the chart draws in under a second. *Reduced:* it never advances by itself | Fold, draw, focus dim, glide |
| `agent-time-split` | Ticks grow from the left as a wave. The last working tick shimmers while work goes on. Hover dims other ticks | Stagger, shimmer, focus dim |
| `latency-range` | Bars grow from the middle. A new hour enters on the right and the rest glide. A new scale glides bars and target line | Grow, glide, rescale, focus dim |
| `token-budget` | As `latency-range`, but bars grow from the base, and the limit line and its number glide | Grow, glide, rescale, focus dim |
| `tool-activity` | Dots appear in a diagonal wave; a dot pops the first time it lights up. A pick dims other days and tools | Stagger, pop, focus dim |
| `agent-vitals` | Lines draw and numbers count up; later values continue from the old ones. Hover dims the others in text and drawing | Draw, count, focus dim |

## Motion effects

| Item | Motion | Patterns |
| --- | --- | --- |
| `apricot-gradient`, `iris-gradient`, `lagoon-gradient` | Noise warped twice into folded bands that turn round a drifting centre. All movement runs on closed orbits, so the loop has no seam. A regulator keeps the amount and left-right split of colour steady. Runs only on screen; reduced motion and speed 0 give a still frame | Shader field |
| `gradient-floor` | Two blurred layers, one colour and one white with `plus-lighter`, rise and fall against each other and drift sideways. Runs only on screen | Arrival fill, loop |
| `gradient-text` | Blobs drift over a two-colour base. The colour wipes in once, when 60% of the text is first visible | Loop, draw |
| `blur-crossfade` | Old content blurs, fades and grows slightly while the new sharpens from 98% and the box glides to its size. Only the latest leaving copy is kept, so quick changes stay clean | Swap, glide |
| `tilt-card` | Pointer moves are batched per frame into CSS variables. The card springs back with slight overshoot. Touch does not tilt. *Reduced:* only the shadow changes | Direct drag, spring |

## Blocks

| Item | Motion |
| --- | --- |
| `agent-gallery` | The picked panel widens while the open one narrows, in one width change; its screen slides in afterwards. Side panels gain colour on hover |
| `agent-ops-sidebar` | The current hour's bar grows and pulses until the hour ends. Hovering a bar dims the others and lifts in a card. The sidebar folds to a rail |
| `agent-overview` | Adds no motion of its own; each card plays as it does alone |
| `app-directory` | Cards fade in, connecting shows a spinner, the filter menu drops in |
| `automation-sidebar` | A dot pings where something runs. Folding fades the words and slips the second logo behind the first |
| `client-context` | KPI cards rise in turn and sparklines draw. New context slides in at the top. The tab thumb springs |
| `invoice-credit` | The chosen sheet slides forward and the other tucks behind, showing its top edge |
| `kpi-board` | Cards rise and lines draw. Changing the range rolls numbers and glides lines; a card's own filter moves only that card |
| `live-session` | Picking an agent dims other messages and steps on both sides. Steps tick off; context cells fill |
| `metrics-dashboard` | KPI values roll from zero. The chosen card is opaque and the others dim. The line glides to new values |
| `mission-control`, `mission-timeline` | An answer given anywhere updates curve, middle, inbox and counts at once. Pointing at a dot on the curve dims everything unrelated. Filtering keeps the row height |
| `platform-sidebar` | A live dot sends out a ring. The view switch's fill slides. The GPU ring fills. *Reduced:* the spinner slows |
| `pricing-plans` | The switch thumb slides and prices roll by digit; details fold |
| `research-sidebar` | Folds to a 56px rail with icons fixed in place. Notebook pages slide open with their tree lines |
| `revenue-chat` | Words arrive one by one, then cards and chart rise. Dragging over a chart lays a blue band and opens a small field |
| `run-inspector` | New calls tick in as bars. Cards change size smoothly, and connectors follow every frame |
| `support-sidebar` | Groups slide open. The SLA bar grows to its shares. Folds to a rail |
| `task-board` | A blue line shows where a dragged card lands. The panel slides in from the right |
| `workflow-monitor` | The cursor glides and presses. Below, a pink line grows with "now", with a dot per click and a dash per entry; it turns orange when you take over |

## Illustrations

| Item | Motion |
| --- | --- |
| `agent-mode` | On hover the cursor glides to the pill and presses it. The pill dips and turns blue, and the placeholder swaps for the task. Leaving reverses it |
| `glass-folder` | On hover the frosted pocket tips forward and each document turns on its own |
| `glow-keyboard` | Types with an uneven rhythm, uses Shift and corrects a typo. Each press sinks the key and sends a wave through the gradient below. Runs only on screen. *Reduced:* the demo does not type, but you can |
| `inspect-agent-card`, `inspect-composer` | A selection walks the rows. Its cursor, frame, handles, tag and measurements arrive in turn in about 0.5s, stay, then leave together in under 0.2s |
| `integration-flow` | Pills step along an arc, 0.9s per slot. The centre one lights up, a beam crosses in 1.1s and the hub lights on arrival. Background blobs loop every 16s |
| `model-menu` | A pink band with a check glides to the next model in about 0.5s, then waits |
| `outreach-branches` | Pulses flow down three lines, 1s apart, in a 3s loop |
| `progress-pill` | The step name rises from blur and shimmers. A shimmer crosses the whole bar, filled or not. A blurred glow drifts below |
| `project-flow` | Cards build up and lines draw. A hand drags subtasks in and drops them with a small bounce |
| `screen-reveal` | The view starts close and blurred, drifts, then pulls back. Icons, title and cards each have their own entry. Only the content of the frame moves |
| `team-grid` | None; the docs call it a still picture |
| `voice-capture` | Bars stay in place and change height with loudness; pauses stay dots. The red dot breathes |
| `voice-orb` | Idle turns and breathes; listening pushes dots outward; thinking collapses the sphere into a spinning ring; speaking sends waves from pole to pole. States blend in about a third of a second. Pauses off screen and in a hidden tab |
| `world-map` | A pastel band follows the coastline in a 14s loop. Changing continent fades one back and settles the next from slightly smaller |

## Screens

39 of the 69 screens have a motion section. Many of them document one main moment, plus the motion of
the components they contain.

| Item | Motion |
| --- | --- |
| `accounts-database` | Soft hover only |
| `agent-activity` | Undo strikes the sentence from the left, words fade and "Undone" pops in where the button was |
| `agent-analytics` | Hovering a row or legend item dims other lines. Bars grow to a new period's share |
| `agent-coordination` | A hand-off glides the card to its next column; a finished task shrinks into the done row. A new goal deals its tasks out of the lead's mark |
| `agent-executions` | Running bars have a sheen and breathing edge; "now" moves on. Pausing holds everything still |
| `agent-guardrails` | Each catch drops into its rule's lane and slides on with the minute. Clicking it opens the rule and lights it in the list |
| `agent-handoffs` | The sample run plays by itself and stops at the approval. The newest hand-off grows in at the top |
| `agent-hq` | An update runs as a spark through its project to the output, then slides in on top. Numbers roll |
| `agent-inbox-board` | A task shows its new state first, then glides to its column |
| `agent-investigation` | The run repeats as branches; the steps follow, and later steps wait pale |
| `agent-memory` | A recall sends a sheen through the row, warms its glyph and raises the count. A forgotten memory folds to the side |
| `agent-orchestration` | A gradient flows to each running agent. Opening an agent glides the view without zooming. Pause freezes clock, flows and sheens |
| `agent-permissions` | Choosing a level glides the bar's parts, and each app's small bar follows |
| `agent-releases` | The rollout bar steps from share to share. Numbers settle as runs grow |
| `agent-run-detail` | Bars grow in and a blue "now" line slides |
| `agent-schedules` | When "now" reaches a run, the line climbs at a glowing head with a status chip, then settles |
| `agent-skills` | Install becomes a filling ring, then a check; the skill lands in your list out of a blur with a blue glow |
| `agent-step-inspector` | Running again replays the steps' bars one by one. Output waits as grey lines, then lands and glows once |
| `agent-tasks` | A new task's row grows from nothing |
| `agent-thread` | Parallel tools finish one by one, then fold into a single summary row. Messages rise 8px. *Reduced:* spinners slow down |
| `agent-tool-calls` | A light runs to the tool being called and its duration counts. New calls rise in at the top |
| `agent-usage` | Only the changed digits roll, up or down with the value. Today's point rises and shows the cost added |
| `agent-workload` | Squares arrive in a diagonal wave; the current half hour fills and breathes |
| `agents` | A new agent lands out of a blur with one blue wave over its card |
| `agents-roadmap` | Filtering glides lanes to new rows |
| `ai-chat-agents` | A light keeps running to each working agent, in its colour. A block drops in under its card, the line becomes dashed and the view glides to it if needed |
| `ai-chat-connection` | Checks run in turn: spinner, shimmer, then a badge. A fixed field glows once |
| `ai-chat-revenue` | As the `revenue-chat` block |
| `ai-chat-spend` | Moving a lever rolls totals and glides the forecast line |
| `ai-chat-workflow` | Steps drop in and lines draw after them. A changed step glows once |
| `brand-regions` | A country and its row light each other. The map breathes while loading |
| `decisions` | The button becomes a check, the row folds and lands under Decided, and the next glides in. Buttons keep their width |
| `inbox` | Sending becomes a drawn check, then the row folds. Selection in the sheet does not animate |
| `kanban` | Columns and cards rise in turn. A dragged card fades in place and a blue line marks the drop |
| `mail-inbox` | "Drafting" shimmers, then becomes "Draft ready". A written reply blurs in |
| `prompt-explorer` | Three light layers drift on separate loops. Searches open joined to the field as one card |
| `pull-requests` | A stacked request's lane draws up with a spark. Checks fill a pie, then become a check |
| `schedule` | The calendar slides to the chosen week; cards lift under the pointer |
| `workflow-builder` | The dot grid follows the zoom but dots keep their size. A dragged connection is a dashed curve and valid inputs ring. In a run, a gradient follows each edge and a trace circles the running card. *Reduced:* a steady ring marks the running node |

The other 30 have no motion section:

`agent-chat`, `agent-chat-progress`, `agent-chat-rail`, `agent-run`, `analytics`, `app-shell`,
`app-shell-flat`, `app-shell-floating`, `app-shell-island`, `assistant-home`, `assistant-overview`,
`crm`, `evals`, `files`, `folder`, `integrations`, `onboarding`, `onboarding-brand`,
`onboarding-ready`, `onboarding-tone`, `onboarding-website`, `settings-general`, `settings-members`,
`settings-models`, `settings-notifications`, `settings-preferences`, `settings-privacy`,
`settings-profile`, `settings-security`, `settings-subscription`.
