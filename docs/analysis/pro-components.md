# affectUI Pro components: function, interactions, design

All 158 Pro components in one alphabetical list. Each entry says what the component does, how it can
be used, and how it looks and moves.

- Source: the public docs file `https://www.affectui.com/llms-full.txt`, December 2026, described in
  our own words. (`Agent Vitals` and `Quick Chat` were added in the late-December update.)
- This is documented behaviour. No component was run in a browser and no Pro source was read, so
  exact colours, spacing and timing curves are mostly unknown.
- For the cross-cutting synthesis of design geometry, semantic & categorical colour palettes, and
  motion choreography across Pro components, see [pro-design-color-motion.md](pro-design-color-motion.md).
- Scope and licensing limits are in [README.md](README.md).

To avoid repeating it 158 times: unless an entry says otherwise, components fill the width of their
container, end long text in an ellipsis, pair every status colour with a word or icon, and apply
changes instantly when the user prefers reduced motion. "Controlled or not" means the parent can own
the state or leave it to the component. "Announced" means sent to screen readers through a live
region.

### [Agent Activity Log](https://www.affectui.com/components/agent-activity-log)

- **Function:** A chronological log of one agent run. Entries are reads, edits, tool calls, messages, tests, questions, completions or errors, each with an agent, a sentence and optionally a file or PR chip, a quote and a badge. Sub-agent work sits in its own thread that forks from the main run and rejoins where an entry merges it; an unmerged thread stays separate.
- **Interactions:** Approve and Not now answer a question through `onAnswer`; without that callback no buttons appear. Chips with a link open a new tab. Tab reaches the log, links and buttons; Up/Down scroll the focused log. It follows new entries unless the user has scrolled up.
- **Design:** A card with a dotted rail on the left; sub-agent lanes bend out of it and back. A running entry has a pulsing dark blue dot and a light sweep over its row, a failure a red dot and badge. New entries blur in while the rail draws down to them with a spark at its tip. Edges fade when it scrolls. When narrow, the task label recedes and times move under the text.

### [Agent Board](https://www.affectui.com/components/agent-board)

- **Function:** An overview of agents, the projects they work on and the outputs produced, in stacked rows. Optional rows add leads above and destinations below. Updates link an agent to a project and output, and drive the counts and activity bars. A project can be flagged as needing a person.
- **Interactions:** Review on a flagged project calls `onReview`. With `onOpen`, every card becomes a button for click, Enter or Space. Hover or focus reports through `onHighlight`; passing the id back as `highlight` isolates that card's connections. Updates are announced.
- **Design:** Rows of cards joined by lines, with flagged projects in red and a green dot on working agents. Each update travels as a fading spark from agent through project to output, where the text blurs in, the count rises and a bar is added. Highlighting fades the rest in 200 ms. Below 640 px the lines disappear, agents and outputs go two per row and projects stack.

### [Agent Branches](https://www.affectui.com/components/agent-branches)

- **Function:** Replays a run in which a lead forks sub-agents that work in parallel and join back. Tasks have start and end seconds, tool, tokens and failure state; each agent also has a context meter, 200k tokens by default.
- **Interactions:** Pause stops playback. Pointing at or focusing an agent's name lights its branch. Playback runs at 4x and loops by default, and `onTime` reports the clock so other content can follow. Forks rejoining and run completion are announced.
- **Design:** A git-graph of coloured lanes with rounded corners inside a time window, about three quarters of the run by default. "Now" is at the right edge and the past fades out left. Sparks mark forks and joins, and the active task grows with a shimmer. Context bars sit below. Lanes are reused to limit height. Below 560 px task labels go and bars stack. Reduced motion holds it still.

### [Agent Checkpoints](https://www.affectui.com/components/agent-checkpoints)

- **Function:** Lists saved points in a run, with title, attempt, files, cost and time, and lets the user return to one. Rewinding creates a new attempt branch and keeps the abandoned one. States are running, done, failed and stopped; `head` marks the current position.
- **Interactions:** Rewind on hover, or Enter/Space on a row, calls `onRewind`; the app then adds the new checkpoint and moves the head. The list is one tab stop with Up/Down, Home and End.
- **Design:** A vertical commit line in a card with a summary bar. The path to the head is blue, abandoned attempts are grey and faded. New dots pop with a glint as the line reaches them; a rewind curves out a new lane. Rows keep a fixed height because Rewind replaces the metadata. After 14 rows it scrolls with the current one in view.

### [Agent Consensus](https://www.affectui.com/components/agent-consensus)

- **Function:** Shows how several agents vote on a set of answers, across debate rounds. Consensus needs more than the `quorum` share, half by default. Dissenting agents show their reason.
- **Interactions:** Display only: nothing takes focus or clicks, so actions such as Accept belong beside it. Progress, agreement or lack of it is announced.
- **Design:** Agents on the left, answers on the right, joined by coloured lines. Votes draw a line with a spark and add a bar to the answer; a changed vote retracts the old line while the new one grows. At consensus the winner lifts on white with a badge, others recede and dissenting lines turn dashed. Undecided agents twinkle and a ring counts answers. Below 540 px lines are dropped and each agent's pick is written in its row.

### [Agent Crew](https://www.affectui.com/components/agent-crew)

- **Function:** A live tree of a lead and its sub-agents. Cards show status, current activity, model, tools, context use and the last handoff. Details add the task, elapsed time, cost and tokens. An optional switcher changes between projects.
- **Interactions:** Clicking a card opens details. With `onSteer`, these offer Message plus the actions that suit the state: Pause, Stop, Resume, Approve, Decline or Retry. Arrows walk the cards, Home/End jump, Enter/Space opens, and Esc closes the message field, then the details. The switcher is a keyboard-operable listbox. Handoffs and steering are announced.
- **Design:** White cards on a grey tray with connectors. Context bars turn orange at 80% and red at 95%. A handoff sends a light along the connectors, and the receiving card glows upward from the edge it entered. Working pixel marks twinkle. Narrow containers use an indented list. Details float above the page without shifting rows; over four tools collapse to three plus a count.

### [Agent Cursors](https://www.affectui.com/components/agent-cursors)

- **Function:** A document in which agents appear as live collaborators with pointers, selections, typing, comments and proposed edits. It supports headings, paragraphs, lists, code, images, tables with status cells, and document tabs. Agent costs are shown singly and in total.
- **Interactions:** Clicking a face follows or unfollows that agent. A suggestion opens a window with Accept and Reject; Accept all appears when there are several and a handler exists. Comments open on hover and can be resolved or answered, with Enter sending. Tab moves through faces and suggestions, Esc closes.
- **Design:** A page with coloured, named pointer flags at bottom right of each cursor. Removed text is struck through and additions underlined in the agent's colour. Pointers glide, follow each typed letter, and fade on leaving; comment pins expand into windows. Loading images shimmer in grey. A followed face gets a tint and other cursors fade. Below 520 px margins tighten and the suggestion count goes.

### [Agent Finder](https://www.affectui.com/components/agent-finder)

- **Function:** Presents a run as a macOS-style file window: agents are folders, tool calls are documents. Items carry status, progress, model, tokens, cost, size and, for documents, the request and response. It has icon and list views, search, a preview, Quick Look and Get Info.
- **Interactions:** Double-click or Enter opens; Space gives Quick Look; right-click, Shift+F10 or long press opens a menu with actions such as pause, restart, duplicate, retry, copy and remove. Icons drag freely, or move with Alt+arrow, reported by `onArrange`. Arrows select, Cmd+Up or Backspace goes up, Cmd+[ and Cmd+] move through history, and Left/Right fold list folders.
- **Design:** Finder-like toolbar, folders and coloured tags: blue running, orange waiting, red failed, green done. Running folders have a progress bar, shimmering if the amount is unknown. Icons pop in on opening and stay where dropped. The preview pane needs 800 px; below that Get Info is a sheet. Phones show three icons per row, and list columns drop model first, then tokens.

### [Agent Findings](https://www.affectui.com/components/agent-findings)

- **Function:** Tracks a group of agents running checks and collects what they find. Agent rows show the current step and checks completed; findings show severity, location and time, newest first.
- **Interactions:** Clicking an agent filters the feed to its findings, and clicking again clears it. Clicking a finding calls `onOpen`. All are reachable with Tab and use Enter/Space. New findings are announced.
- **Design:** One quiet card with single-line agent rows above a short feed. The feed grows as items slide in, up to four rows by default. Severity has both colour and hidden text. Below 480 px counts and locations are dropped to keep rows on one line.

### [Agent Flame Graph](https://www.affectui.com/components/agent-flame-graph)

- **Function:** A profiler view of nested agents, model calls and tool calls. Block width represents time, tokens or cost, with children rolled up into agents. It supports search, zoom, live blocks and failures.
- **Interactions:** Clicking a block zooms to it; the breadcrumb goes back. A radio switch changes the metric, and search matches names, models, tools and details. Arrows move between siblings, parent and first child, Home returns to the zoomed block, Enter/Space zooms, Esc/Backspace zooms out. Hover or focus shows a card; failed blocks offer Retry, also on R. A touch tap zooms and pins the card.
- **Design:** Top-down stack: grey agents with pixel marks, indigo model calls, teal tools, red failures. It builds row by row, then blocks glide on zoom or metric change. Running blocks have a moving sheen and pulsing edge. The graph is ten rows high and scrolls beyond that. Labels vanish under 40 px; narrow headers stack and the breadcrumb shortens.

### [Agent Fleet](https://www.affectui.com/components/agent-fleet)

- **Function:** Compares several main agents and expands one at a time into its sub-agent tree. Cards show task, model, tools, step progress, elapsed time and cost, with branch and fleet totals. States include queued, running, waiting, done, failed and stopped.
- **Interactions:** Clicking a main agent opens or folds its tree. Clicking a sub-agent opens its task window; `onResolve` adds Approve/Reject or Retry/Dismiss when it waits or failed. Up/Down and Home/End move between main agents, Tab enters the tree, Esc closes the window. Total changes are announced.
- **Design:** A column of fixed-height cards with progress rings; the open tree appears to the right, centred on its agent, while other agents fade by half. Trees retract card by card before the next draws in. Rising costs shimmer. In narrow containers the tree opens below its card and pushes others down.

### [Agent Graph](https://www.affectui.com/components/agent-graph)

- **Function:** A network of agents, tools and the user, showing calls and replies as they happen. Links thicken with recent traffic; the header reports cost and agents that wait or failed.
- **Interactions:** Clicking a node opens a card with its details; hover or focus emphasises its neighbours. Tab moves through nodes and the header's alert chips, Enter/Space toggles the card, Esc closes it. `onSelect` reports the choice. Waiting and failed agents are announced, and a hidden text list mirrors the graph.
- **Design:** The lead sits at the centre, agents on an inner orbit, tools and user outside. Calls travel as solid dots, replies as hollow ones, errors in red; the receiving node ripples. Working nodes breathe and waiting ones pulse amber. Nodes spring into new positions. Below 520 px it becomes taller, uses short labels and docks the card at the bottom. Reduced motion only lights links.

### [Agent Group](https://www.affectui.com/components/agent-group)

- **Function:** A compact summary of a lead and its subagents that expands to show each one's task, state (queued, working, done) and the latest message between members.
- **Interactions:** Clicking the pill opens it; the close button, a click on the card or Esc folds it. State can be controlled or not. Focus goes to the close button and back to the pill. A long member list scrolls by pointer or arrows.
- **Design:** An overlapping row of up to four logos by default, plus a count. It morphs into a 340 px white card while each logo flies to its row on a line from the lead; the rest blurs in. Queued rows are faint with dashed rings, working ones have a turning arc and shimmering task, done ones a check. More than eight subagents scroll. It mirrors in RTL.

### [Agent Handoff](https://www.affectui.com/components/agent-handoff)

- **Function:** Follows tasks along a relay of agents and shows what context each handoff carried or lost: files, sources, facts, decisions and notes. It also shows each agent's current and next task.
- **Interactions:** Handoff cards open to list everything passed. A lost item explains why, and `onRestore` adds a way to add it back. Cards can be dragged forward to a later agent, never back; double-tap or Enter/Space picks a card up without dragging, then an agent is chosen. This calls `onAssign`.
- **Design:** Alternating agent and handoff columns joined by rounded lines, newest handoff on top, lost items struck through. A streak of light runs through each transfer as the card drops in. While dragging, valid agents lift with a blue ring and passed ones recede. Below 760 px status is icon-only; below 620 px it stacks in one column.

### [Agent Health Card](https://www.affectui.com/components/agent-health-card)

- **Function:** Summarises how reliably agents run over time: success rate, response time and notes on incidents. State is derived from the last three time slots, unstable from 3% failures and failing from 10%, unless supplied. The title is generated from these states by default.
- **Interactions:** The two-line header opens and folds the card. Pointing at or sliding along a bar shows that moment for every agent. By keyboard each strip is a slider: Left/Right change time, Up/Down change agent, Home/End jump, Esc releases. Title changes are announced; new bars are not.
- **Design:** A 360 px card with one combined strip of up to 40 bars by default, 120 at most. Opening splits it into one strip per agent, each gliding to its row and sharpening as it lands. New bars enter on the right. Beyond eight agents the list scrolls. Time runs left to right even in RTL.

### [Agent Inbox](https://www.affectui.com/components/agent-inbox)

- **Function:** Collects background agent tasks that are running, waiting, done or failed, as a board or list. Each task opens to its latest steps, with elapsed time, tools and sources.
- **Interactions:** A Board/List switch changes layout. Cards open in place on click or Enter/Space and close with Esc. Waiting tasks offer Approve and Reject, failed ones Retry, others Open when `onOpen` exists. Without handlers for the decisions, the component changes the status itself. An optional header button can start a new task.
- **Design:** Three status columns on the board or a single list. Running tasks have a small spinner and ticking clock. A changed task updates in place first, then glides to its new column. Open cards show a tiny step timeline. Below about 620 px only the list is available, down to 300 px; touch targets grow.

### [Agent Incident Card](https://www.affectui.com/components/agent-incident-card)

- **Function:** Explains a failing agent: the metric over time against its normal level, changes before the incident, likely cause, affected runs and a remedy. States are ongoing, recovering and resolved.
- **Interactions:** The header opens and folds the card. Pointing at or touching the chart reads value and time. The main action, "Roll back" by default, stays busy until its promise settles, blocks double presses and offers another try on failure. View runs appears if handled. Status changes are announced.
- **Design:** A two-line, 360 px card with a small error line that glides down and grows into the full chart. A dashed line marks normal, vertical marks show changes and fixes, and the live end dot pulses until resolved. Button text blurs between states at fixed width. Up to three failed runs show. Labels avoid each other; long spans use dates and preserve spikes.

### [Agent Island](https://www.affectui.com/components/agent-island)

- **Function:** A small live indicator of the agent's current step, with kinds such as think, search, read, edit, run and write. It expands to recent steps with short facts, elapsed time and controls. States are idle, working, paused and done.
- **Interactions:** Clicking the pill opens the panel; its header, Esc or an outside click closes it and returns focus. Pause/Resume and Stop appear only when handled. Each step and completion is announced.
- **Design:** A pill up to 360 px that springs to the width of each step while words blur over. It grows into a 340 px panel, with the progress ring held in its corner. The ring fills, or spins without a known progress, then becomes a green check. Current step glyphs are coloured, past ones grey checks. The panel has three fixed rows and overlays content.

### [Agent Issue Stack](https://www.affectui.com/components/agent-issue-stack)

- **Function:** Cycles through issues that agents found or are fixing. Each card gives the title, kind, pull request or branch, priority, affected users or diff size, and the agent responsible. It comes as a stack or a cycling strip.
- **Interactions:** Advances by itself every 3.2 seconds by default, never faster than 1.2. Hover, focus, a hidden tab or reduced motion pauses it. Arrows, Home and End change issue from one tab stop; swiping the stack's front card goes forward or back. `onChange` reports the visible issue, which is announced only while paused.
- **Design:** Fixed-height cards up to 360 px. In stack mode the cards behind peek out smaller and fainter, and the front one slides down and rejoins at the back. In cycle mode a closed strip grows into the card while the old one folds. Priority uses signal bars, all red-orange when urgent. Under 320 px strips show only icon and title.

### [Agent Lanes](https://www.affectui.com/components/agent-lanes)

- **Function:** A live timeline with one row per agent and blocks for its tasks. Unfinished blocks extend to the present, handoffs link agents, and tasks can wait for approval. The default window is 30 minutes. Free and waiting agents are labelled.
- **Interactions:** Opening a block with click or Enter shows its result, plus an Open link if handled. Waiting blocks open Approve and Reject instead, with Approve focused; the component updates itself if no handlers are given. Tab goes through blocks and Esc closes. Changes in the waiting count are announced.
- **Design:** Rows with avatars on the left, up to 760 px wide. Blocks and curved handoff lines slide together towards the left edge and fade out. Running blocks shimmer, active handoffs flow, waiting flags pulse. Below 520 px agent names shrink to avatars.

### [Agent Ledger](https://www.affectui.com/components/agent-ledger)

- **Function:** An audit list of changes an agent made in external systems, newest first, with before and after values. It knows dependencies between changes and which are irreversible, such as a sent email.
- **Interactions:** Hover or focus on Undo previews which dependent changes go with it and which cannot. Undo and Redo call back with the full affected set and can be controlled or not. Both work with Tab and Enter/Space.
- **Design:** Rows with system icons; old values are struck through. The preview marks dependent rows blue and irreversible ones amber. Undo draws a line through each affected row in sequence and greys its icon. Time and actions share one slot, so rows never change height. Under 480 px values get their own line and buttons become icons; touch screens always show the buttons.

### [Agent Loop](https://www.affectui.com/components/agent-loop)

- **Function:** Shows a staged agent workflow such as plan, build, test and review, with how often work was sent back and why. Steps carry agent, model, tools, summary, tokens and time. Screenshots or logs can be attached to a step.
- **Interactions:** Steps, return counts and artifacts each open a card on click or Enter/Space; Esc closes it. Tab goes steps, counts, artifacts; arrows and Home/End move between steps. Pointing at a step or count isolates related items. `onSelect` reports what opened, and run state is announced.
- **Design:** A row of 124 to 260 px cards with counted arcs beneath for returns and artifact tiles below. The running card has a light blue wash, twinkling mark and progress bar; failed ones a red edge. Sparks run back along arcs and counts roll up. The row tightens, then scales, and below 560 px it stacks with arcs on the right.

### [Agent Mailroom](https://www.affectui.com/components/agent-mailroom)

- **Function:** Visualises a dispatcher agent sorting incoming mail, chats and tickets to team agents, or to the user when unsure. Requests are new, being read, being routed or delivered. The inbox shows three by default and counts the rest.
- **Interactions:** Any request opens a modal with its message, sender, state, destination and agent. Tab moves through inbox, dispatcher, user card and team columns; Enter/Space opens, and Esc or a click on the dimmed area closes. The dispatcher's activity is announced. It offers no reply or reroute callback.
- **Design:** Inbox and dispatcher above a board of team columns, connected by lines. A light travels to the chosen column, then the card drops in and others slide down. The dispatcher's mark twinkles while reading. Cards have fixed heights. Below 640 px everything stacks without lines. The modal dims the nearest positioned parent.

### [Agent Metro Map](https://www.affectui.com/components/agent-metro-map)

- **Function:** Draws a multi-agent run as a transit map: lines are agents, stations are steps, interchanges are shared work, and a train marks each position. Stations can wait or fail; lines can be running, done or idle.
- **Interactions:** Stations and legend lines are buttons that open a card. A waiting station offers Approve and Reject and takes focus on Approve. Esc closes and restores focus. Hover isolates a line or station. `onSelect` reports openings.
- **Design:** Straight lines with 45-degree bends, parallel where they share a route. Completed stretches are solid and future ones translucent. Trains carry the agent's mark and glide with a light ahead. Waiting stations are amber and breathe, failed ones red. Names seek a free position around the station. The map scales to fit rather than scroll; reduced motion makes trains jump.

### [Agent Monitor](https://www.affectui.com/components/agent-monitor)

- **Function:** A complete control card for one agent: current step, clock excluding pauses, cost, finished steps, approval command and outcome. States are idle, running, waiting, paused, finished, failed and cancelled.
- **Interactions:** Controls depend on state and handlers: Allow/Decline, Pause/Resume/Cancel, Retry and Log. With the card focused, Enter allows and Esc declines while waiting. Steps and time bars open an information card; hovering one highlights the other. The card folds to a bar and back. The step list scrolls with Up/Down.
- **Design:** A 372 px white card on a grey tray. New steps roll into a central well, finished ones drop into a three-row list, and a strip shows time per step. Status pills are blue, amber, green or red. The running bar has a sheen and turns green at the end. Folded, tool logos stack with the active one emphasised. State changes cross-fade while widths ease.

### [Agent Observability Stack](https://www.affectui.com/components/agent-observability-stack)

- **Function:** Rotates through compact monitoring signals, each opening to a small chart: lanes, trends, crews, blocks, limits, health, columns or custom content. Each signal can have a headline value and up to three facts.
- **Interactions:** Advances every 4.8 seconds by default; hover, focus, a hidden tab or reduced motion stops it. Arrow keys and Home/End select a signal from one tab stop. Hovering or tapping a chart shows details, which are pointer-only. `onChange` reports the open signal.
- **Design:** A stack of strips up to 360 px wide with one open card and constant overall height. The next strip expands as the current one folds, keeping icon, title and value in place. Its icon gains colour and the chart draws in under a second. Pointing dims other chart parts. Charts run left to right in RTL.

### [Agent Org Chart](https://www.affectui.com/components/agent-org-chart)

- **Function:** Places people and AI agents in one hierarchy with ownership and reporting lines. Agents show model, tools, task and status. Open requests escalate from an agent to the nearest person above it, or a named one.
- **Interactions:** Cards open details; those with a request offer Approve and Reply when handled, with focus on Approve. The app removes a resolved request. Arrows follow the hierarchy, Home/End jump, Enter/Space opens, Esc closes. Hover or focus reveals the chain to the top. New escalations are announced.
- **Design:** A top-down tree that becomes an indented list if it does not fit. Cards grow in and lines run from a hollow dot to an arrowhead. An escalation turns its route amber with a travelling light; arrival rings the person's card and adds an amber request strip. Working agents twinkle.

### [Agent Overlap Map](https://www.affectui.com/components/agent-overlap-map)

- **Function:** Shows where work by different people's agents conflicts. Each conflict joins two or more agents and has a severity. People without conflicts are reported as in sync; one person can appear with several agents.
- **Interactions:** Agents and conflict badges open detail cards by click or Enter/Space, closed by Esc or clicking away. Hover and focus highlight related curves. Selected person, selected conflict and highlight can each be controlled.
- **Design:** Agent chips at the sides with conflict badges in the middle, joined by curves sorted to reduce crossings. Red means a decision is needed, amber is a warning, and a grey dashed curve is minor. Curves draw in first, then badges. Urgent items breathe. Below 560 px agents align left and badges right. No conflicts gives a short all-clear message.

### [Agent Plan](https://www.affectui.com/components/agent-plan)

- **Function:** Lets the user edit an agent's plan before running it, then tracks execution. Steps have title, detail, tool, duration and error. The component moves through draft, running and done; editing is limited to draft.
- **Interactions:** Users can rename, drag, add and remove steps, then press Run plan. By keyboard, Up/Down move focus, Alt+Up/Down reorder, Enter renames or saves, Esc cancels and Delete removes. Cancel, retry from a failed step and running again are available through handlers. Changes and progress are announced.
- **Design:** A card up to 460 px with an action tray beneath. Dragged rows follow the pointer while others slide away. Number rings change to spinners and then self-drawing checks, and a progress line fills by segment. On start, Add step folds away and the tray becomes a run status. Below 400 px the hint disappears.

### [Agent Queue](https://www.affectui.com/components/agent-queue)

- **Function:** Shows jobs moving from a queue into worker slots and on to Done or Failed. It covers priority, retries, estimated progress, rate limits, concurrency and queue depth over the last two minutes by default.
- **Interactions:** Jobs open pinned cards, with Move to front and Cancel when handled. Optional controls pause the queue and change worker count from 1 to 8 by default. One tab stop enters the jobs; arrows and Home/End move, Enter/Space pins, Esc closes. Limits, failures, retries and overload are announced.
- **Design:** Flows from queue to workers to outcomes, with a depth chart. Model calls are violet, tools teal, agents slate, human reviews blue. Jobs glide into slots and grow as progress bars; success flashes green, failure shakes red. Rate limits freeze bars in amber with a countdown. A dashed line marks overload. Below 600 px it stacks.

### [Agent Recap](https://www.affectui.com/components/agent-recap)

- **Function:** Summarises what happened while the user was away, as a timeline and three lanes: needs you, failed and done. Each lane shows three cards by default and counts them all.
- **Interactions:** Cards offer a main action such as Approve or Retry, and Review; afterwards Undo and Redo. A returned promise keeps the row busy and restores it on failure. Pointing at the chart snaps to events and highlights their cards, and the reverse. Focus moves to Undo after an action, and the result is announced.
- **Design:** A small area chart with a peak per event above equal-height lanes. On opening the line draws for 1.8 seconds by default, dots pop, cards appear and counts rise with it. Tags and buttons share one line so acting shifts nothing. Below 640 px the lanes stack.

### [Agent Roadmap](https://www.affectui.com/components/agent-roadmap)

- **Function:** A calendar plan of agent work, with progress, target and projected dates, milestones, dependencies and health. Health is inferred if not given. A card can show weekly pace and where the work is likely to land.
- **Interactions:** Clicking a lane opens its card and fades the others. A handled action appears for work that needs the user. Up/Down move lanes with the open card following, Home/End jump, Enter/Space toggles, Esc closes. The calendar scrolls sideways and focus brings a lane's start into view.
- **Design:** Bars on a day or week grid with a blue line for today; spans over eight weeks use weeks. Bars show progress as a fill, delay as a pink dashed tail and dependencies as curves. Active work has a moving light and glowing edge. Bars grow first, then labels, then curves. Edge fades show more content.

### [Agent Router](https://www.affectui.com/components/agent-router)

- **Function:** Shows a router assigning requests to agents, with confidence, scores for each option and a reason. Uncertain requests can go to a person. Requests are new, routing, routed, escalated or done, from channels such as email, chat or tickets.
- **Interactions:** Opening a request explains its routing; with `onReroute`, it lists agents as buttons for sending it elsewhere. Selecting an agent isolates its requests. One tab stop enters the map, arrows and Home/End walk it, Enter/Space opens, Esc clears. Results are announced.
- **Design:** Lanes layout puts the request above the router and agents with queues below; columns layout runs left to right. Light travels through the router to the chosen card, which glows in its colour, with orange for people. A bar shows confidence. Narrow containers use a single indented column.

### [Agent Sequence](https://www.affectui.com/components/agent-sequence)

- **Function:** A sequence diagram of messages between people, agents and tools. It distinguishes calls, replies, self-calls, failures and messages waiting for a person, and can frame parallel, retried or looped messages. Times are optional.
- **Interactions:** Participants and messages open detail cards. Tab passes participants and then one stop for all messages; Up/Down and Home/End move, Enter/Space toggles, Esc closes. `onSelect` reports a message. New ones are announced.
- **Design:** Columns with dashed lifelines, white participant pills and coloured message tags. Calls are solid, replies dashed, failures red with a cross, waiting ones amber. New lines draw towards the receiver and end in a ripple; activity bars grow downwards. Existing rows never move. Below roughly 100 px per column it scrolls sideways with a soft edge.

### [Agent State Machine](https://www.affectui.com/components/agent-state-machine)

- **Function:** A state diagram of one agent, with visits and time per state and a count on each transition. States can be normal, waiting, error or final; retries appear as loops.
- **Interactions:** States and transition counts open cards. The current waiting state offers Approve and Reject when handled. Enter/Space opens, Esc closes and returns focus; approval takes focus first. Pointing at a state isolates its transitions. State changes are announced.
- **Design:** Cards run left to right; backward transitions arch over or under. The current state glows, waiting is amber, errors red, reached final states green with a bullseye. A light travels along each new transition as its count rolls. Gaps tighten first, then the entire diagram scales; it never scrolls sideways. Long chains should be placed in several rows.

### [Agent Steering](https://www.affectui.com/components/agent-steering)

- **Function:** Lets a user guide a running agent by queueing notes for its next step or interrupting it now. It shows the plan, a run clock, queued notes and which step received each note.
- **Interactions:** Enter queues, Cmd/Ctrl+Enter applies immediately, Shift+Enter adds a line and Esc clears. Queued notes can be removed or sent now. Pause and Resume appear when handled. The field text can be controlled. Queueing, interruptions and picked-up notes are announced; the field closes when the run ends.
- **Design:** A card up to 460 px with a plan, note queue and input. When a step takes a note, it glides from queue to step in 620 ms and glows briefly. The active step spins and shimmers; finished checks pop in. Height follows the content smoothly. Padding tightens below 380 px and touch buttons grow.

### [Agent Swimlane Card](https://www.affectui.com/components/agent-swimlane-card)

- **Function:** A compact task card that opens to live lanes showing which agent did what and when work changed hands. It includes runtime, progress and priority. The first lane belongs to the orchestrator.
- **Interactions:** Clicking the folded card opens it; its title or Esc folds it. An optional overflow menu supports arrows, Enter and Esc. Agent marks reveal names on hover or focus. Open state can be controlled; time can come from the app or run by itself.
- **Design:** Two lines, up to 380 px wide. On opening, the clock and agent marks fly to their places while the rest blurs in. Planned bars start grey and fill in agent colours behind a "now" line; handoff lines turn blue. Lanes then slide beneath the fixed line. Narrow cards show less time instead of smaller bars. Reduced motion advances in small steps.

### [Agent Task Card](https://www.affectui.com/components/agent-task-card)

- **Function:** A task summary that opens to live subtasks, assigned agents, activity, priority, runtime and retries. Progress is calculated from the subtasks, including partial progress on the active one.
- **Interactions:** Clicking the card opens it; the title or Esc folds it, controlled or not. The optional overflow menu is keyboard-operable. Subtasks are read-only. Hovering a retry icon gives the failure reason. Rapidly changing activity text is hidden from screen readers.
- **Design:** A two-line card up to 380 px whose first line stays fixed while metadata and logos fly to labelled rows. Subtasks sit on a line that branches after a retry. The progress bar shifts from red through yellow to green. The active row has a spinner, shimmer and rotating activity text. Completed dots pop, and a new retry turns its icon once and redraws the later path.

### [Agent Task Log](https://www.affectui.com/components/agent-task-log)

- **Function:** A board column of agent tasks. Each card shows code, priority, agents, time worked, unread messages and the latest log line. The column folds to a header with the task count.
- **Interactions:** The header folds the column. Depending on handlers, users can add a task inline, open a card's chat or use an overflow menu. Enter adds a typed task; arrows and Home/End move in the menu; Esc closes the menu or field and restores focus. Folded cards leave the tab order.
- **Design:** One column of cards with a ring that is blue during work. Folding blurs the cards while each agent mark flies to the header; clicking midway reverses it. New log lines come into focus in place with a light sweep. Cards scroll past 480 px while New Task stays below. Narrow Chat buttons become icons. It supports RTL.

### [Agent Task Queue](https://www.affectui.com/components/agent-task-queue)

- **Function:** Shows one agent's current job and those waiting behind it, with expected time and tool calls, progress, elapsed time and the number finished today. It is a stack that opens into a list.
- **Interactions:** Show all, or clicking the stack, opens the list. With `onJobsChange`, a job can be run next or removed; otherwise the list is read-only. Pointing at the open list calls `onHoldChange` so the app can pause changes. Row controls appear on hover, focus or touch.
- **Design:** Fixed-height cards up to 360 px that fan downwards from the stack. A progress ring turns into a green disc and drawn check. The completed card lifts and fades while the next comes forward. Counts roll digit by digit, the working label shimmers and the agent mark twinkles.

### [Agent Time Split](https://www.affectui.com/components/agent-time-split)

- **Function:** Divides an agent's elapsed time between working, tools, waiting and idle, with total, duration and percentage for each part. Shares are rounded so they still fill the strip.
- **Interactions:** Pointing at or tabbing to a part isolates its ticks and text. An optional top-right button, "Open" by default, appears when `onAction` exists. The strip is decorative for screen readers.
- **Design:** A chart card with a total over a strip of 60 thin ticks by default, from 12 to 160. Default colours are blue, purple, pink, amber, then grey, with a purple stopwatch icon. Ticks rise in a left-to-right wave, and the last working tick shimmers while live. Below 420 px the legend is removed and labels move to the parts.

### [Agent Timing](https://www.affectui.com/components/agent-timing)

- **Function:** A timing diagram of people and agents. Each has a signal line that rises during thinking or tool use and marks waiting; handoffs connect rows. It handles finished runs and live ones with a moving present.
- **Interactions:** The diagram is one tab stop. Left/Right move through a row's steps, Up/Down to the nearest step in another row, and Home/End to the ends. The selected step shows a card, hidden with Esc. Steps and handoffs also exist as a readable list.
- **Design:** Thinking is a low step, tools a high step, waiting a dashed amber one. New steps glide from the baseline; running ones reach the present and end in a pulsing dot. Handoff lines draw as time passes them and end in a white dot. The axis adapts its ticks to width. When narrow, names become pixel marks.

### [Agent Trail](https://www.affectui.com/components/agent-trail)

- **Function:** A sequential list of an agent's steps, with durations, live status, tools, approval gates and nested activity. Steps are done, running, pending, waiting, failed or declined.
- **Interactions:** Steps with nested activity open and close; by default the running one is open. "Needs you" opens Approve and Decline when handled, with Approve focused, and Esc returns. More than six sub-steps fold around the current one and can be revealed. Finishing, failure and waiting are announced.
- **Design:** A quiet vertical trail. Done uses a tinted check, running a spinning ring, waiting an orange pause disc, failure a red mark and declined grey struck text. Future gates have dashed orange rings. A light runs into the active sub-step and its dot rings. Rows have fixed heights, larger on touch. RTL mirrors the trail.

### [Agent Tree](https://www.affectui.com/components/agent-tree)

- **Function:** A live hierarchy of an orchestrator and sub-agents showing who started whom. Cards have task, model, tools, status, time and cost; a parent shows its entire branch cost.
- **Interactions:** Branches fold and open, controlled or not. Waiting and failed labels open a window for Approve/Reject or Retry/Dismiss via `onResolve`; Esc closes it. Cards are clickable only with `onSelect`. Tab goes through folding controls and cards, and total changes are announced.
- **Design:** Equal-width cards joined by drawn connectors, muted for queued and stopped agents. New connectors extend before cards rise; removed branches fade from the bottom as lines retract. Other cards glide to new places. Growing costs shimmer. From 560 px the first level is horizontal; below that all levels are indented.

### [Agent Vitals](https://www.affectui.com/components/agent-vitals)

- **Function:** Summarises an agent's key operating metrics—or a single overall score—against limits or goals, rendered as horizontal bars, semicircular gauges, concentric rings or a four-level score scale/dial. Optional `href` or `onOpen` makes the entire card an interactive entry point.
- **Interactions:** Pointing at a vital isolates its row and drawing while fading sibling metrics. When `href` or `onOpen` is supplied, the title link or button stretches across the card with a single keyboard stop and a trailing chevron that nudges right on hover or focus.
- **Design:** Compact metric cards with tabular rolling numbers that reserve the width of their final values so nothing shifts while counting up. Vitals use a four-colour categorical palette (blue, amber, green, pink); score levels step from red through amber and blue to green. Rings nest up to three metrics from outside in, and gauges use half-circle arcs with an indicator knob on dials.

### [Agent Workbench](https://www.affectui.com/components/agent-workbench)

- **Function:** Pictures one request at work: the requester and message, the agent with its latest three steps, supplied files and available tools. Tools show scope and last action. Up to four tools and files appear before a summary count.
- **Interactions:** The agent, tools and files open information cards on click or Enter/Space. One is open at a time; a second click, outside click or Esc closes it. New steps are announced. There are no edit or approval controls.
- **Design:** Person, agent and files form a row with tools below, joined by rounded lines with hollow endpoints. A light runs along the connection in use. The current file lights up, the active tool shimmers and the agent mark twinkles. Steps enter from above in a fixed three-row area. Below 720 px everything stacks without connectors.

### [AI Answer](https://www.affectui.com/components/ai-answer)

- **Function:** Presents a streamed answer with source cards, inline citations, formatting, feedback and follow-up questions. It accepts paragraphs, lists, bold text and numbered citations, and can reveal text at 38 words per second by default.
- **Interactions:** Citation chips preview their source on hover, focus or tap; Esc closes. Hovering a chip highlights its source card and the reverse. Users can copy, regenerate, stop, choose a follow-up or vote. A negative vote offers reasons. Copied text includes a source list. Screen readers get the answer once complete.
- **Design:** Unframed up to 640 px by default, or a white card on a grey tray. Sources pop in, words emerge from a light blur, and a pulsing dot marks the writing point. Height grows smoothly. Up to three sources fit, two below 480 px, with a count for the rest.

### [Approval Card](https://www.affectui.com/components/approval-card)

- **Function:** Asks for permission before an agent acts. It can show risk, context, key-value details, a custom preview, a remembered-choice checkbox and an expiry countdown. States are pending, approved and denied, controlled or not.
- **Interactions:** Approve, Deny and optional Edit are buttons; Cmd/Ctrl+Enter approves and Esc denies while focus is inside. A promise from approval locks the card and shows progress, and rejection keeps it pending. The timer pauses on hover or focus, then denies with reason "timeout". The decision is announced and focus is kept.
- **Design:** A white card with buttons on a grey tray, or inside the card. Risk is grey, amber or red. The last ten seconds turn amber. After a decision the content blurs away and the height shrinks to a row with a self-drawn check or cross. Below 400 px buttons fill a row and shortcuts vanish.

### [Approval Gates](https://www.affectui.com/components/approval-gates)

- **Function:** Works through several approval requests from a run: tool calls, file changes, agent prompts or messages. Each shows its input or diff, previous context and what it is holding up. Decided requests move to a list.
- **Interactions:** Users approve, reject or edit. Left/Right move between open requests; while editing, Cmd/Ctrl+Enter approves the changes and Esc cancels. Decided rows open for details. `onDecide` receives the outcome and edited value. Focus moves to the next Approve, and remaining requests are announced.
- **Design:** A toast-like stack above separate held and decided blocks, 560 px wide by default. Approved cards fall towards the list; rejected ones shake first. New requests enter behind. The stack keeps its tallest height so lower sections stay put. Narrow layouts wrap the numbers and shorten decided rows.

### [Autonomy Dial](https://www.affectui.com/components/autonomy-dial)

- **Function:** Sets what an agent may do without permission: always ask, ask if risky, or full autonomy. Actions are classed as safe, risky or destructive, and sorted into those that run and those that ask. Individual actions can be locked to always ask.
- **Interactions:** Choose a level by click or arrows; it is a radio group. Tab reaches the action locks and Space toggles them. Level and locks can each be controlled or not. The new level and group counts are announced.
- **Design:** A card up to 400 px with a sliding white pill behind the chosen level and two action groups below. Changed actions glide between groups one after another, counts roll and height adjusts. Locks are always visible on touch. Below 340 px detail text is removed.

### [Away Summary](https://www.affectui.com/components/away-summary)

- **Function:** A chat card that summarises activity during an absence. Items need the user, failed or finished, with urgent ones first. It shows five by default and the length of absence or departure time.
- **Interactions:** Each row can offer Decide, Retry, Open or a custom action; promises keep the button busy. Show more reveals rows. Got it dismisses the card, folding it into a chat divider that reopens it. Esc also folds and focus returns to a sensible place. Changed items are announced.
- **Design:** Equal-height rows with status marks. The mark for items needing action breathes; it is the only steady motion. Changed marks pop in place, checks draw and counts roll. The card slides between full height and divider. When narrow, counts move below the title. Touch buttons are 36 px and RTL works.

### [Belief Trail](https://www.affectui.com/components/belief-trail)

- **Function:** Shows how each source changes an agent's confidence between two answers, from a starting value of 50 by default to a final verdict. Sources can include a site, logo, resulting belief and reason.
- **Interactions:** Mostly read-only. Sources with links can be opened and reached with Tab, and hover reveals domain and note. Research progress and verdict are announced. Every change is also written as a signed amount.
- **Design:** Fixed rows beside a line that moves between No and Yes. New sections draw with a spark, then a dot and a dashed rung. The active source has a dashed lead, pulsing dot and light sweep; future rows are reserved. The line ends at a verdict badge. Below 480 px the scale shrinks and secondary text goes.

### [Billing Schedule](https://www.affectui.com/components/billing-schedule)

- **Function:** Builds one billing phase with a name, start date, duration, products, repeats, billing timing, discount and minimum. Totals and end date update live. Products come from a supplied catalogue.
- **Interactions:** Users edit the phase name and fields, pick dates from a calendar and add products from a listbox. Enter confirms or selects. Calendar arrows move by day or week, Page Up/Down by month and Shift with them by year; Esc closes. `onChange` returns the phase after each edit. Totals are announced.
- **Design:** A form with an editable table and summary, up to 560 px wide. New lines slide in, menus scale open and height glides. The calculated end date fades when changed. Narrow screens stack the fields and hide the Repeats column.

### [Blocked on You](https://www.affectui.com/components/blocked-on-you)

- **Function:** Shows how long agents worked and how long they waited for the user on a shared timeline. Each wait holds its question, and an open one keeps growing until answered.
- **Interactions:** Waits are buttons; work bars are not. Click or Enter/Space opens a card with asked, waited and answered times. If `onResolve` exists, an open wait offers Approve and gives it focus. Esc closes and restores focus. The waiting count is announced.
- **Design:** One fixed-height lane per agent. Work uses agent colours and shimmers while live; waits are pink and hatched. While one is open the hatching moves, the edge glows and the elapsed time climbs. After approval the next bar grows from its end. Below 560 px names become marks, titles go and the card uses the full width.

### [Breakdown Chart](https://www.affectui.com/components/breakdown-chart)

- **Function:** Explores flat records in a stacked bar chart. Users choose the measure, the dimension along the bars and the one dividing them. A linked table repeats the values. Without a field, a measure counts records.
- **Interactions:** Three pickers change measure, slice and segment. Hovering or focusing a bar shows its breakdown and highlights its table row. Legend entries are pressed-state buttons. Tab moves between controls, Up/Down inside a picker, and Esc closes.
- **Design:** Pickers above bars, a legend and a table. Bars grow and restack smoothly after changes, while hover dims the others. Dimensions can supply their own colours and icons. No component-specific narrow layout is documented.

### [Cache Flow](https://www.affectui.com/components/cache-flow)

- **Function:** Explains how request traffic passes from sources through a semantic cache to an answer, or on to models and errors. It shows hit rate, change from the prior period, traffic and failures.
- **Interactions:** Choose 24 hours, 7 days or 30 days with a radio switch, or supply other periods. Source chips isolate one source and update the totals. Hovering a path shows what it carries. Arrow keys work in the switch. A text summary describes the diagram.
- **Design:** Wide bands made of small blocks, sized by traffic. Brighter packets drift along them, and failing shares turn red. Values roll after a change. The drawing has a fixed height and always runs left to right. Narrow tags keep only icons; below 420 px metrics stack. Animation stops off screen or in hidden tabs.

### [Calendar](https://www.affectui.com/components/calendar)

- **Function:** Shows meetings by day, week, month or year, with people and join links. The day view includes a details panel. Working hours, week length, date and view are configurable; hours are 8 to 18 by default.
- **Interactions:** Switch views, step through dates, return to today, open days or months, and use join links. Meetings are selectable in day view; `onEventClick` makes titles clickable elsewhere too. Tab and Enter/Space operate it. Dragging or creating meetings is not documented.
- **Design:** A desktop-calendar grid with softly tinted cards in six colours, avatars and a pink current-time line. Views slide in from the direction of travel and meetings fade in. Overlapping cards fan out and come forward on hover. The week scrolls with sticky headings. Phones show dots in the month and two months per row in the year.

### [Case Model](https://www.affectui.com/components/case-model)

- **Function:** Plays out a case shared by agents, people and tools, using CMMN ideas. Stages contain required or optional tasks, entry conditions, milestones and a file of incoming documents. Several cases can appear as tabs.
- **Interactions:** Tasks and milestones open cards listing what they wait for. A person's task can be approved, and an optional one planned. By default approvals complete by themselves and the case loops. Pause and Restart control playback. Tab moves through items, arrows and Home/End through case tabs, Esc closes. Events are announced.
- **Design:** Folder tabs over dashed grey stages, with tasks as grey trays and white lower rows. Finished connections turn blue, carry a light and fill the next diamond marker; the next task fills softly. Milestones gain checks. The diagram zooms to fit, then scrolls sideways below 62%. Crowded documents become icons.

### [Chat Composer](https://www.affectui.com/components/chat-composer)

- **Function:** A prompt field with model choice, voice input, attachments, folder context, connected apps and an approval-mode request. The supplied dictation and approval delay are demonstrations; real speech and attachment picking must be connected by the app.
- **Interactions:** Enter sends and Shift+Enter adds a line. Menus support arrows, Home/End, Enter/Space and Esc, which also discards a recording. Apps can be connected or disconnected. Clicking the white card focuses the field. Callbacks cover sending, model, attachment, approval, folder and app changes.
- **Design:** A white card up to 680 px whose sizes scale with its width. Menus grow from the nearest corner and a hover fill glides between rows. Recording shows grey provisional words that darken, plus a dotted audio trace. Requesting approval waves a hand, then changes to an unrestricted-access pill. Folder names shorten before app controls.

### [Cited Answer](https://www.affectui.com/components/cited-answer)

- **Function:** Connects parts of an answer to their sources and quoted evidence. It shows source count, pages read, dates and matching words inside a quote.
- **Interactions:** Hovering or focusing a citation highlights its passage and source; pointing at a source highlights every supported passage. Clicking either opens a preview with Copy quote and Open source. Arrows and Home/End move between source chips, and Esc closes. Callbacks can replace link navigation. An optional tray action supports follow-ups.
- **Design:** A card up to 460 px with source chips and a tray. Highlighting uses a light tint and fades other text. The preview unfolds below the answer and crossfades when switching sources; tray text crossfades too. Chips wrap in narrow layouts. Below 360 px spacing tightens, and below 280 px copying becomes icon-only.

### [Collaboration Stream](https://www.affectui.com/components/collaboration-stream)

- **Function:** A chat log of agents communicating with each other and the user. Messages can be questions, replies, handoffs, shares, requests to the user or notices of new agents. They can include quotes, files and details.
- **Interactions:** Filter by agent, select a message for details, jump to quoted text or preview an attachment. With `onSend`, users can reply and mention agents with @; Enter sends and Shift+Enter adds a line. Tabs, messages and mentions are arrow-operable, and Esc backs out. Live messages follow unless the user scrolled up.
- **Design:** Quiet bubbles up to 560 px with pixel marks, recipients and white file chips. Writing agents twinkle and their text shimmers. Selection fades the others and drops a detail card below. Clicking a quote briefly highlights its origin. Tabs scroll with edge fades. The stream is limited to 520 px high by default.

### [Combobox](https://www.affectui.com/components/combobox)

- **Function:** A searchable single or multiple selector with groups, avatars and optional creation of new entries. Multiple selection is the default. It works with controlled or internal values.
- **Interactions:** Typing filters and highlights matches. Up/Down opens and moves, Enter toggles or creates, and Esc closes, then clears. Backspace in an empty field first highlights the last chip, then removes it. Tab closes and moves on. Changes and count are announced.
- **Design:** A field with removable chips and a list of the same width. A grey highlight and list height glide while filtering. Chips pop in, briefly flash on removal and fold away; checks spring in. A maximum can collapse extra chips to a count. Chips wrap, touch rows are 44 px and input text is 16 px.

### [Command Menu](https://www.affectui.com/components/command-menu)

- **Function:** Searches and runs grouped commands, with tool suggestions, everyday actions and destinations. If nothing suitable matches, the typed text can go to an assistant. Commands may have logos, icons, hints, keywords and shortcuts.
- **Interactions:** Cmd/Ctrl+K focuses it. Up/Down move, Enter runs, Tab and Shift+Tab jump sections, and Cmd/Ctrl+1 to 5 run suggestions. Esc clears the search, then calls `onClose`. `onRun` receives the command. The last command run is announced.
- **Design:** A search field, labelled list and lower tray, up to 600 px wide. A grey selection glides between rows. Running a command gives its row a small press and shows a check and name in the tray. Phones omit shortcut keys and hints.

### [Comments Panel](https://www.affectui.com/components/comments-panel)

- **Function:** A comment feed with filters, sorting, resolution and a composer. Text beginning with `/edit` becomes an edit that can be run.
- **Interactions:** Filter through tabs, sort through a radio menu, resolve or reopen comments, and send with Enter. Running an edit calls `onRunEdit` and shows progress until its promise settles. `onAdd` receives new comments; a close button appears only with `onClose`. New comments are announced.
- **Design:** A panel with filters at the top, author avatars and times in the feed, and a composer. New comments fade in, running edits use a spinner and the sort menu drops down. No component-specific narrow layout is documented.

### [Commit Trail](https://www.affectui.com/components/commit-trail)

- **Function:** A compact commit history with message, change kind and age. Details add authors, body, files, line counts and hash. Merge commits can contain their branch commits, and one commit can still be pending.
- **Interactions:** Clicking opens a commit or folds a merge's branch. Up/Down and Home/End move, Enter/Space toggles, Esc closes. Details include Copy hash. The branch menu is keyboard-operable. Resting on a file or branch name shows more about it. A newly completed commit is announced.
- **Design:** A blue vertical trail with one fixed row per commit and coloured type tags. Merge branches bend out as smaller dots. Pending work has a rotating arc and a light repeatedly travelling towards it; completion draws a check and fills the line. Rows are 32 px, or 40 px on touch. RTL mirrors the trail.

### [Compact Breakdown](https://www.affectui.com/components/compact-breakdown)

- **Function:** Splits a total into ranked parts, with share and value, for one or more periods. It can show change from the prior period and a footer that names the largest part by default.
- **Interactions:** Choose a period by click, arrows, Home or End, controlled or not. The parent supplies new data after `onPeriodChange`. Hovering or focusing a row makes the main number show that part and dims the rest. Rows are all reachable with Tab.
- **Design:** A card up to 360 px with a large number, segmented bar, ranked list and grey tray. All values roll in sync when the period changes; segments resize and rows trade places. The period pill slides and the green or red change badge pops in. Below 250 px percentages go but values remain.

### [Computer Use](https://www.affectui.com/components/computer-use)

- **Function:** Shows an agent operating a browser, including page, address, pointer and current step. Actions include open, click, type, select, scroll, wait and check. The run can finish, fail or pass to the user.
- **Interactions:** Take over gives the user control and Hand back returns it, when handled. Page content is supplied as an image or markup. The status is announced and a hidden list names each step. The visible pointer is decorative.
- **Design:** A browser frame with a named coloured cursor and one current-step line. The cursor glides between targets and presses on clicks; it fades to half during user control and out at the end. The step shimmers. The page is 2:1, or 16:10 below 420 px, where extra step detail disappears.

### [Confidence Gate](https://www.affectui.com/components/confidence-gate)

- **Function:** Shows model decisions by confidence and lets the user choose which act automatically and which need review. It uses the latest 80 decisions by default and can mark known mistakes. The starting threshold is 0.85.
- **Interactions:** Drag the threshold, or use arrow keys in steps of 0.01 and Home/End. It is a real range control, controlled or not. Moving it recalculates both groups. The parent can keep the value through `onThresholdChange`. Each new decision and destination is announced.
- **Design:** An input card leads to a score chart made of squares, then automatic and human routes. Blue means automatic, pink review, and red a known error. New decisions send a light through the path and drop a square into its column. Moving the line recolours squares and rolls numbers. Below 760 px it stacks; below 420 px outcomes stack too.

### [Conflict Radar](https://www.affectui.com/components/conflict-radar)

- **Function:** Finds files that agents changed in incompatible ways. A matrix lists files by row and agents by column, with changed lines and work still in progress. Each conflict describes each agent's approach.
- **Interactions:** Select a conflict and keep one agent's version from a radio group. Merge becomes available only after every conflict is settled and agents finish. Choices may be controlled or not. Pointing at bars or agents shows details. The next conflict is announced.
- **Design:** Horizontal edit bars grow from the left and shimmer while being written. A glowing line joins colliding edits until resolved. Agent headers show marks and counts. Below 440 px names and folders are dropped, columns shrink and each approach moves under its agent.

### [Context Compaction](https://www.affectui.com/components/context-compaction)

- **Function:** Shows a context window filling with entries and replacing older ones with a summary. Entries cover system text, tools, messages, tool results and files. Automatic compaction is marked at 80% by default; the app performs the actual change.
- **Interactions:** Rows are one tab stop with arrows and Home/End. Summary and app rows show cards on hover, focus or click; Enter/Space pins and Esc closes. Compact now appears when handled. The completed reduction is announced.
- **Design:** A segmented bar above seven visible rows by default, with a dashed threshold. New rows enter at the bottom as slices grow. Selected entries shimmer, slide into the summary and shrink together in the bar. Usage turns amber past the threshold. Narrow layouts drop the colour legend and earlier totals.

### [Context Map](https://www.affectui.com/components/context-map)

- **Function:** A treemap of what occupies an agent's context, including unused space. Blocks are system, tools, memory, files, chat, results or summaries. It can switch agents and compare before and after compaction.
- **Interactions:** Hover shows a tile's details and nested items; click pins them, while Esc or another click releases. A switch compares both sides of compaction, controlled or not. An agent menu appears when several agents are supplied. `onSelect` reports a tile, or null for free space.
- **Design:** Tinted rectangles sized by tokens, with dashed free space. Blocks keep their order and glide or resize. In comparison, kept tiles stay, removed ones grow back or shrink, and summary text rolls. A shine moves over the used total. Labels disappear from small tiles; below 480 px the map is shorter.

### [Context Relay](https://www.affectui.com/components/context-relay)

- **Function:** Shows an agent instance running out of context and handing remaining tasks to a fresh one with a summary. Instances work, hand off, retire, idle or finish. Task ownership determines the lane.
- **Interactions:** Display only, with nothing to focus or press. The app updates token use, task ownership and handoffs. Transfers are announced, and queues are readable as lists.
- **Design:** Side-by-side instance cards with task queues below; empty lanes can be reserved. Context bars turn orange at 80% by default and red at 95%. A blue line and light mark a handoff, a note lands, then tasks lift, arc across and settle one by one. Retired cards fade. Below 520 px lanes stack with a vertical link.

### [Context Window](https://www.affectui.com/components/context-window)

- **Function:** Breaks model context into parts and individual items, showing tokens used and left. Files can be removed and conversation content compacted. Warnings begin at 80% by default; 95% counts as full.
- **Interactions:** Hover highlights a part and changes the main number to it. Parts with items open; items can be removed and compactable parts reduced. Promises keep compaction busy. Without callbacks, the component can apply removals and compaction itself. An optional tray action can start a new chat. Results are announced.
- **Design:** A card up to 360 px with 216 small cells by default, 36 per row. Changes sweep through cells from left to right. Compacting cells shimmer, then clear; the button becomes a green check and fades. Items fold in place. Below 310 px there are fewer cells per row and compaction is icon-only.

### [Cost Waterfall](https://www.affectui.com/components/cost-waterfall)

- **Function:** Shows where an agent run spent money or tokens across nested agents, model calls and tools. It calculates branch totals and picks out the most expensive step. Negative costs act as credits.
- **Interactions:** Switch cost and tokens, jump to the dearest step, fold agents and open prompts, responses, inputs, outputs or errors. Rows form one tab stop with Up/Down, Home/End and Left/Right for folding. Enter/Space opens details and Esc closes. Mode, folding and open row can be controlled.
- **Design:** Names at left, cumulative bars in the middle and figures at right. Each bar begins where the previous ended. Live steps shimmer and have a glowing edge; failures are red. Bars glide when the axis or measure changes. Token columns go below 720 px, and rows stack below 520 px.

### [Critical Path](https://www.affectui.com/components/critical-path)

- **Function:** Finds the chain of work that determines when an agent run ends and lets users test changes. Spans have lanes, durations, dependencies and slack. The result compares the edited finish time with the original.
- **Interactions:** Drag a span's end to change duration or move it to another lane. Shift+Left/Right changes it by 500 ms by default, and Alt+Up/Down moves lanes. Arrows navigate, Enter/Space opens details, R resets. A Reset button is also available. `onChange` returns the calculated path and times.
- **Design:** Agent lanes with indigo model, teal tool and grey agent bars; failures are red. Critical spans use full tint. Dependants slide in sequence after an edit, arrows follow, and the highlight moves along a newly critical route. It always fits its width. Below 520 px lane names become marks, and touch handles grow.

### [Data Table](https://www.affectui.com/components/data-table)

- **Function:** An editable spreadsheet-like table with typed columns, tags, links, formatted numbers, sorting, row selection and undo history. Editing can be disabled while selection and copying remain.
- **Interactions:** Users select cells and ranges, sort headers, check rows, edit, paste and add rows. Arrow keys move, Shift extends, Cmd/Ctrl+arrows jump, Tab changes cell, and Enter/F2 edits. Typing replaces content, Esc cancels and Delete clears. Copy, cut, paste, undo, redo and select all use standard shortcuts, including exchange with Excel or Google Sheets.
- **Design:** A card with an icon and heading above a grid. Tag tones are blue, violet, pink, green, amber or grey. The tag picker drops down, sort arrows turn and checkboxes pop. Narrow screens scroll the table sideways inside the card, keeping column widths.

### [Date Range Picker](https://www.affectui.com/components/date-range-picker)

- **Function:** Chooses a date range from presets or two month calendars, with optional comparison to the previous period or year. Defaults are the last 30 days, comparison on and weeks starting Monday. Dates after today are blocked unless changed.
- **Interactions:** Pick a preset, or click a start and end date, then Apply. Pointer movement previews the range. Arrows move by day or week, Page Up/Down by month, Home/End within a week, Enter selects and Esc abandons changes. The final callback includes the comparison.
- **Design:** A trigger opens a panel up to 652 px with presets beside calendars. The unfinished range has a lighter band; comparison dates use a grey band with outlined ends. The panel scales in and months slide directionally. Below 600 px presets become scrolling chips, one month remains and the footer stacks.

### [Decision Card](https://www.affectui.com/components/decision-card)

- **Function:** Places an agent's open question above a chat composer. It handles three to five options with previews and recommendations, tile choices, factual approvals and free-text answers. Several questions form a queue.
- **Interactions:** Click an option, use number keys, or move by arrows and press Enter/Space. Text can be sent in the last row. Approval questions offer Approve and Decline. Later or Esc folds the card, and Show reopens it. Paging moves between questions. Answers go to `onDecide`; the app returns focus to the composer after the last.
- **Design:** A grey layer with a white question card, matching the composer width. Rows have number keys and a recommendation label. The next question fades in, while the last folds away. A reveal signal can pulse the card grey once. Below 420 px tiles become rows; touch rows are 44 px.

### [Decision Loop](https://www.affectui.com/components/decision-loop)

- **Function:** Demonstrates how an event becomes a model choice, passes confidence and code rules, then triggers an action or human review. The first failed rule sends it to review. The minimum confidence is adjustable from 0.5 to 0.95.
- **Interactions:** Raise or lower the threshold, pause automatic play, and step through events while paused. Model and action cards open more information with click or Enter; Esc or outside click closes. `onRoute` reports the destination. Each outcome is announced.
- **Design:** Input, model, rules and outcomes sit in a row joined by lines. A light moves through them, and active cards receive a soft blue fill from the incoming side. Confidence bars grow, rules tick or cross one by one, and the chosen action's count bumps. Below 760 px cards stack without connectors.

### [Decision Pipeline](https://www.affectui.com/components/decision-pipeline)

- **Function:** Replays requests through small, typed model steps such as extract, check, infer and route. Each result feeds the next, and the run ends in an action or person. It totals calls, time and cost.
- **Interactions:** Pause automatic playback, then step Previous or Next. Clicking or pressing Enter on a step or final action shows its input and output; Esc or outside click closes it. An open tray holds the run. Completed results are announced.
- **Design:** Three cards per row linked by lines. The active card fills softly in blue, its result blurs in, and a light carries a visible value along the line to the next. Details grow out of the selected card as a tray, upward in the first row and downward in the second. Below 720 px cards stack and trays push later content down.

### [Decision Table](https://www.affectui.com/components/decision-table)

- **Function:** Checks a request against rules in a DMN-style table and shows the matching outputs. Conditions sit in input columns and results in output columns. It supports first, unique, priority, any and collect matching, with first as default.
- **Interactions:** Rules open a card comparing every condition with the request. Up/Down and Home/End move, Enter/Space opens, Esc closes. Earlier requests can be picked by face when `onPick` exists. `onDecide` returns the matches. The active and matching rules are announced.
- **Design:** The request is above a bordered table with a divider before outputs. Each row takes 420 ms by default, with cells ticking or crossing in turn and current values highlighted. Failed rows fade; a light sweeps over matches and output badges pop in. Below 800 px notes go to the card, and narrow tables scroll sideways.

### [Decision Tree](https://www.affectui.com/components/decision-tree)

- **Function:** Lets a person choose between two to four options an agent proposes. Branches list consequences, can flag risks and mark the agent's preference. Users can also write another instruction. Open decisions are handled one by one.
- **Interactions:** Click a branch or press its number. "Other" opens a field; Enter sends and Shift+Enter adds a line. Left/Right, or K/J, changes decision, F reveals a flagged note and Esc closes. `onChoose` receives an option or instruction and can return an agent reply. Results are announced.
- **Design:** Question, branches and effects grow from left to right. Pointing lights one route and fades others. After a pick, other branches disappear and the chosen line continues to its outcome before the next question grows in. The text field expands to three lines. Below 640 px the tree runs top to bottom.

### [Deep Research Progress](https://www.affectui.com/components/deep-research-progress)

- **Function:** Tracks research from sources to report sections. Sources are queued, reading, read or skipped; sections are queued, writing or done. It counts sources, citations and words, with elapsed time.
- **Interactions:** Stop, Dig deeper and Open report appear when handled and relevant. The source list is one tab stop with Up/Down and Home/End; Enter/Space keeps a source card open and Esc closes. Reading, writing and report completion are announced.
- **Design:** Sources on the left feed a report on the right. A rounded line with a moving light joins the source to its section, and a source logo drops into the citations when read. Active items shimmer; writing has a ring and finishes with a check. The source list matches the report height and scrolls. Narrow layouts stack and remove the line.

### [Delegate Board](https://www.affectui.com/components/delegate-board)

- **Function:** Assigns waiting tasks to agents while previewing when each would next be free. It can include model, tools, work rates and costs. Auto sends roughly one task per second to the least busy agent.
- **Interactions:** Drag tasks between the pile and agents. By keyboard, Enter picks up, Up/Down chooses, Enter drops and Esc cancels; number keys assign directly. The Auto switch may be controlled. `onAssign` reports the target or null; without it the board manages moves itself. Assignments are announced.
- **Design:** An unassigned pile beside agent queues, up to 720 px wide. A dragged card lifts and tilts, and the target lights up with its new free time. Dropped cards shrink into queue chips. After three, queues show a count with a tooltip. Below 560 px the pile moves above the agents.

### [Diff Timeline](https://www.affectui.com/components/diff-timeline)

- **Function:** Shows how an agent's code changes grew over time and which files changed. Each edit has added and removed lines and may include its diff. It supports finished and live runs.
- **Interactions:** Hovering the chart shows an edit; hovering a file marks when it changed. The chart takes focus, Left/Right step through edits, Home/End jump, Esc closes. The active edit and file are announced. It is a viewer, without edit or approval actions.
- **Design:** A grey tray holds a two-line added/removed chart and a white file list with proportional diff bars. The list shows seven files by default, then scrolls. New files blur in and bars grow; a wash follows the active file. Live line ends pulse. Below 440 px totals move down and folder names go.

### [Dropzone](https://www.affectui.com/components/dropzone)

- **Function:** Accepts files, checks type and size, uploads them and reports progress, remaining time and errors. The default limit is 25 MB. Without `onUpload`, uploading is only simulated.
- **Interactions:** Drag files in, or click or press Enter/Space on the area to open the picker. Each row can be removed and failed uploads retried. The upload handler supplies progress and may reject. `onChange` reports the list. Completion and errors are announced.
- **Design:** A dashed drop area up to 520 px with three document illustrations. Dragging fans them out, turns the outline solid blue and updates the file count. File rows grow in with type badges and progress bars. Success pops a check, failure briefly shakes and turns red, and removed rows fold away.

### [Experiment Card](https://www.affectui.com/components/experiment-card)

- **Function:** Summarises an A/B test and lets the user choose a winning variant. It supports several metrics, visitors, confidence and metrics where lower is better. The status, note and next action can be supplied.
- **Interactions:** Hover expands it by default; click, tap or Enter/Space also toggles. Metric and variant selectors use radio groups, with arrows between metrics. Space chooses a winner or clears it. Esc closes. Metric, winner and open state can each be controlled.
- **Design:** A two-line card up to 340 px with a small chart. Comparison rows unfold beneath the fixed header. Changing metric rolls numbers and resizes both bars and columns; pointing links the row with its chart column. The chosen variant's badge becomes a tick and the action appears. Below 300 px the note is dropped.

### [Extraction Review](https://www.affectui.com/components/extraction-review)

- **Function:** Checks fields that an agent extracted from documents or looked up elsewhere. Reviewers can record a mistaken source or value, correction and reason as a case the agent may use later.
- **Interactions:** Switch documents and select fields to see their origin. Mark as wrong opens a form with a correction and reasons; saving calls `onSaveCase`. Esc cancels and returns focus. Saved cases remain in a scrollable list. By default selection follows fields as they are filled.
- **Design:** A source document and field map sit beside a card connected in the field's colour. The card changes height while staying centred; loading placeholders use the final size. The correction form replaces its content in place and a saved case drops into the list. Below 1060 px the card moves below, without its line.

### [Fallback Chain](https://www.affectui.com/components/fallback-chain)

- **Function:** Shows one request trying models in fallback order until one succeeds. Attempts are waiting, trying, failed, answered or skipped. Details can cover provider, error, time and response.
- **Interactions:** Hover or focus on the request, models or response opens information. Tab moves between them. Retry appears if every model failed and `onRetry` exists. Attempt number, failures and answer are announced.
- **Design:** A flow diagram branches from the request to each model and joins the successful one to the response. Failed branches turn red and break; a light runs along the active route. Below 680 px provider names go into details. Below 520 px it becomes a vertical tree.

### [Fan-out Grid](https://www.affectui.com/components/fan-out-grid)

- **Function:** Tracks a large job split across workers, with one cell per task. It shows success, failure, retries, costs and estimated time left. States are queued, running, retrying, done and failed.
- **Interactions:** Pointing at a cell shows details, and click or Enter/Space keeps them open. Arrows, Home and End move within one tab stop; Esc closes. Count buttons filter by state. Retry failed appears when handled. Progress is announced every ten percent.
- **Design:** A dense grid whose cells are grey, blue, amber, green or red. Running cells have a passing sheen, retries breathe and completed ones pop once. Details grow from the selected cell. Counts and actions sit on a lower tray. The grid wraps to any width, with smaller cells below 520 px.

### [Feedback Memory](https://www.affectui.com/components/feedback-memory)

- **Function:** Shows which corrections became lasting rules for an agent. Each rule records its topic, supporting feedback and later use. New rules wait to be kept or forgotten; feedback without a rule is still being learned from.
- **Interactions:** Keep and Forget appear on new rules and work through Tab and Enter/Space. Without callbacks the component applies them itself. Learning state, kept count and pending reviews are announced. Eight recent corrections show by default, with older ones counted.
- **Design:** Feedback cards on the left connect by coloured lines to rules on the right. New links draw with sparks, the rule glows once and a strength bar is added. Learning feedback shimmers with soft rings. Forgotten rules fade while lines retract. Below 560 px rules go above feedback and lines disappear.

### [Flow Builder](https://www.affectui.com/components/flow-builder)

- **Function:** Builds and tests a vertical automation using triggers, actions, agents, waits and If/else branches. The flow and selection can be controlled or not. Test statuses come from the app.
- **Interactions:** Plus buttons open a step menu at that point. Arrows and Home/End move between steps, Alt+Up/Down reorders, Backspace removes and Cmd/Ctrl+Z undoes. Enter/Space selects or adds. Run test needs a handler and at least two steps; Stop appears while running. Drag pans the canvas. `onSelect` can open an external inspector.
- **Design:** Fixed-size step cards on a 420 px high canvas by default, without its own background. Branches sit side by side. Lines draw on entry; a running step fills with blue light, receives a pulse and counts time. Skipped paths fade and strike through. Edge fades mark overflow, RTL mirrors, and steps narrow below 480 px.

### [Guardrail Funnel](https://www.affectui.com/components/guardrail-funnel)

- **Function:** Shows how many requests pass safety stages, are blocked or changed, and why. Stages can include input, personal data, tools and output. Sensitive originals are never placed on the page when redacted.
- **Interactions:** Select a stage to see up to three examples or a composition breakdown. Pointing previews one, while click or Enter/Space keeps it; Esc returns to the selected stage. Up/Down and Home/End move through stages. Time ranges can be switched. Examples may offer Allow once or Override through `onAction`.
- **Design:** A centred funnel of coloured bands beside a fixed-height details panel. Blocked traffic is removed at the edges and changed traffic forms a middle band. Bands grow from the centre and slowly pass a sheen downwards. Counts ease when a range changes. Narrow layouts slim the funnel and omit secondary text.

### [Handoff Relay](https://www.affectui.com/components/handoff-relay)

- **Function:** Plays back a task passing between agents, with a run log, tools, time and cost. The run can end approved or failed. It can use its own clock or follow the app's time.
- **Interactions:** Pause, resume, restart or replay when it owns the clock. Agent tiles open cards and can jump to the handoff to that agent. Agents form one tab stop with Left/Right and Home/End; Esc closes the card. Handoff and finish callbacks fire during playback, and the holder is announced.
- **Design:** Agent tiles in a row joined by lines, above a five-line log and footer. A handoff fills a light blue line with a moving spark; the new holder bounces, twinkles and shimmers. New log lines rise in and a result badge lands. Many tiles scroll sideways at 72 px minimum. Heights stay fixed.

### [Handoff Request](https://www.affectui.com/components/handoff-request)

- **Function:** Invites a person to take over a conversation after agents could not finish it. It shows customer, topic, channel, ticket, waiting time and the agents involved. It can then be handed back.
- **Interactions:** Take over and Hand back can return promises, which show joining or leaving. State may be controlled or not. Failures and changes are announced. Hovering agent logos reveals names; screen readers already receive them as text. The spoken waiting time updates each minute.
- **Design:** A compact 360 px card with a blue topic tag and overlapping agent logos. On takeover the black button becomes a white one without changing width, the user's mark joins the front and agents fade. A new customer blurs in place. Tight layouts first drop ticket, then channel name. RTL is supported.

### [Handoff Swimlanes](https://www.affectui.com/components/handoff-swimlanes)

- **Function:** Maps work and handoffs across people, agents and tools. Boxes are tasks, diamonds approvals and circles run boundaries. Tasks can be queued, active, waiting, done, failed or skipped, with dependencies.
- **Interactions:** Lanes and tasks open cards. Waiting approval gates offer Approve and Reject when handled, with focus on Approve. Tab goes through lanes, then boxes; Enter/Space opens and Esc closes. `onSelect` reports cards. Run state is announced.
- **Design:** Horizontal lanes with arrows and tinted task boxes. Active work shimmers, a light follows each current handoff and approvals breathe in amber. Lines draw on first view. Gaps shrink, then boxes, then the whole diagram scales. Setting a height can enable sideways scrolling instead. Below 520 px lanes show marks only.

### [Inference Trace](https://www.affectui.com/components/inference-trace)

- **Function:** Breaks a local model request into loading, tokenisation, prefill, cache, decode and streaming. It shows time to first token, tokens generated and tokens per second. The app supplies current time and step ends.
- **Interactions:** Display only. A status badge announces generating and done, while screen readers can read each step and metric. No hover, selection or keyboard commands are documented.
- **Design:** A horizontal waterfall with one row per phase and a dashed line at the first token. Rows fade in and bars grow; the active bar has a sheen and blinking edge. A check pops in at completion. Below 520 px details go. Below 420 px bars move under names and details return.

### [Inline Diff](https://www.affectui.com/components/inline-diff)

- **Function:** Lets users accept or reject proposed wording inside the original text. It can compare two texts word by word or use supplied changes. Pending edits retain original wording in the current output.
- **Interactions:** Each change can be selected, accepted or rejected, with Undo and actions for all changes. Tab moves through edits; Y/Enter accepts and N/Backspace rejects, then moves on. Toolbar arrows navigate and Esc clears selection. `onChange` reports current text, and `onDone` fires after the final decision. Decisions are announced.
- **Design:** Removed words are red and struck through, additions green. A popover glides between changes. Accepting collapses deleted text as added text settles; rejecting does the reverse. When complete, the toolbar crossfades to a drawn check. Text wraps naturally, and below 400 px arrow buttons disappear.

### [Integration Picker](https://www.affectui.com/components/integration-picker)

- **Function:** Searches services, shows their details and turns connections on or off. Services are grouped as connected or available. A mode can focus on exploring them or connecting them with one button.
- **Interactions:** Search, use Up/Down and press Enter to toggle the selected service. Cmd/Ctrl+/ focuses search; Esc clears, then closes; Left goes back from an empty field. Callbacks cover toggling, exploring, back and close. Connection details are announced.
- **Design:** A list beside a detail view where product and service icons sit on two tiles. The list highlight glides, and new service icons blur into place. Connecting turns the arrows once and sends spreading rings from the tiles. Below 560 px the list is above the details, while illustration and capabilities disappear.

### [Integration Settings](https://www.affectui.com/components/integration-settings)

- **Function:** Configures a connected service, including enabled state, API key, site address and time zone. It checks the address and tracks unsaved edits. The key generator produces a demonstration value unless `onGenerateKey` is supplied.
- **Interactions:** A switch enables or pauses the service. Users can create or copy a key, edit the address, choose a time zone and save. Space toggles the switch; Esc closes the zone picker. `onSave` gets all values. New keys are announced with a reminder to copy them.
- **Design:** A settings card with service logo, name and small count in its header. Disabling folds the settings and changes the description to a paused message. Editing slides a save bar into view. Invalid addresses connect to a hint. No component-specific narrow layout is documented.

### [Judge Bracket](https://www.affectui.com/components/judge-bracket)

- **Function:** Compares 2, 4, 8 or 16 generated answers in a knockout tournament judged by a model. Each match has two outputs, scores and a reason. The winner can be used by the app.
- **Interactions:** Select a match to see both answers. Left/Right move between related rounds, Up/Down within a round, Enter/Space opens and Esc returns to the active match. Use winner appears in the final only with `onPick`. Current matches and leaders are announced.
- **Design:** Fixed bracket slots joined by lines. The judged pair shimmers, its winner slides forward and the loser fades with a dashed line. The final route turns blue round by round and a cup appears. Answers below resize smoothly. Narrow layouts list rounds and stack answers.

### [KPI Chart](https://www.affectui.com/components/kpi-chart)

- **Function:** Shows a headline metric, change from the prior period and one or more time series. It supports a selected default point, footer and separate tooltip labels. Missing or all-zero data shows an empty message, except on percentage axes.
- **Interactions:** Hover, tap or drag to inspect a point. The chart is one tab stop; Left/Right move and Esc closes the tooltip. Current values are announced.
- **Design:** A card up to 460 px with the value and coloured change above a line chart. Positive changes are green and negative red. The first, middle and last axis labels show. Lines draw from left to right, and guide, dots and tooltip glide between points while line widths stay crisp.

### [Latency Range](https://www.affectui.com/components/latency-range)

- **Function:** Shows the hourly spread between median and p95 response time against a target. The newest hour is emphasised, and run counts can be included. A supplied action adds a top-right button.
- **Interactions:** The chart is one tab stop. Left/Right move by hour, Home/End jump and Esc clears the reading. Selecting an hour shows p50, p95 and runs. Text also identifies values over target.
- **Design:** Vertical range bars like a blood-pressure chart. The newest is large and blue; portions over the pink target line shift from pink to orange. Bars grow from the centre, and new hours enter on the right as others move left. Old bars fade at the edge. Below 400 px the two columns tighten.

### [Mail Compose](https://www.affectui.com/components/mail-compose)

- **Function:** Watches an agent draft an email, then lets the user edit and send it. It supports variables, link chips, recipients, contacts, models and attachments. The writing speed is 26 ms per letter by default.
- **Interactions:** Add or remove recipients, inspect an address, change model, attach files, request another draft, discard or send. Contact search supports arrows and typed addresses separated by commas; Enter adds and Esc closes. Editing and sending wait until writing ends. Callbacks return the message, recipients, model and files.
- **Design:** An email card with one-line recipients, tinted variable pills and logo link chips. Text appears behind a caret with short pauses, while the agent mark twinkles. Fixed line heights prevent movement. Extra recipients collapse to faces and a count. The contact window floats over its parent. Discard is hidden below 420 px.

### [Memory Graph](https://www.affectui.com/components/memory-graph)

- **Function:** Maps what an agent remembers and which tools it can reach. Each memory carries its source, kind and links to related or replaced memories; each tool carries access, scope and usage. Six positions per side are available, with the remainder behind a "+N more" entry.
- **Interactions:** Open a memory or tool for details, where optional switches turn it off and Forget removes a memory. Activating the agent opens Add, with a file drop area and a tool catalogue. Tab has three stops (memories, agent, tools); Up/Down and Home/End move along a side, Left/Right cross over, Enter/Space opens and Esc returns focus. New memories, tool use and connections are announced.
- **Design:** The agent's pixel mark sits in the middle, memories on the left and tools on the right. Light travels along a connector to a tool in use, or inwards when something is learned. Active cards turn blue and outdated ones become quieter. Cards never shift when another arrives. Below 640 px both groups stack under the agent.

### [Memory Panel](https://www.affectui.com/components/memory-panel)

- **Function:** Lets people review and manage what an assistant remembers about them. Memories are grouped by category, with source and date, under a master switch. Controlled or not.
- **Interactions:** Search, filter by category, add, edit, pause or forget. Forgetting offers Undo for 5 seconds and restores the original position. Left/Right move between categories, Enter saves, Shift+Enter adds a line and Esc cancels. Every change has its own callback, and tray messages are announced.
- **Design:** A panel up to 380 px with a scrolling list 360 px high by default. Filtered rows fold away in place and forgotten ones close with a blur. Paused text turns grey with a tag; switching memory off dims the list and reveals a note. Chips scroll sideways, and row actions stay visible on touch screens.

### [Merge Queue](https://www.affectui.com/components/merge-queue)

- **Function:** Shows branches being merged one at a time into a target, `main` by default. Each can be queued, merging, in conflict or merged, with commit count, changed lines, progress and resulting commit.
- **Interactions:** A conflicted branch gets a Resolve button when `onResolve` is supplied; otherwise it only has a Conflict tag. More than eight branches make the list scrollable with Up/Down. The summary line is announced as it changes.
- **Design:** A 420 px card with a live branch graph over a matching list. The merging branch is drawn commit by commit with a spark at its tip, then turns green along with the target line. Conflicts fade to red. The graph shows up to four branches and five commits each, and the card height stays constant. RTL is supported, though the graph still runs left to right.

### [Metering Chart](https://www.affectui.com/components/metering-chart)

- **Function:** Displays daily usage with rolling totals and an optional live bar for today. A day can have a breakdown by source, given as whole percentages totalling 100; parts beyond four are combined as Other by default.
- **Interactions:** Point at a day to read its value and breakdown. The chart is one tab stop: Left/Right move by day, Home/End jump and Esc closes the tag. The selected day is announced.
- **Design:** Thin 11 px bars drift from light blue through lilac to mauve in a 168 px plot. The live bar uses an indigo accent and a slow sheen, matched by a pink Real-time badge with a spinner. Bars rise in a wave and the tag glides between days. Narrow cards show thinner bars and move the period below the title.

### [Model Cascade](https://www.affectui.com/components/model-cascade)

- **Function:** Shows requests passing from a fast model to a larger model and finally to a person, stopping where one is confident enough. Each tier shows its share, time and cost, and a sum compares spending with sending everything to one baseline tier. The latest 120 requests are counted by default.
- **Interactions:** No direct controls are documented; it updates as new items arrive. Each settled request is announced with its answer and the tier that gave it.
- **Design:** The newest request sits on the left and coloured tiers stack on the right. Light follows the connectors, runs around each tier reached and leaves a tint; the request then becomes a small square in its final row. Squares shrink equally as rows fill. Below 640 px the request moves on top, and below 520 px time and cost go under tier names.

### [Model Fit](https://www.affectui.com/components/model-fit)

- **Function:** Compares the memory needs of local open-weight models with what a machine has free. The result can be checked at Q4, Q5, Q8 or F16 quantisation, or at supplied levels.
- **Interactions:** Pick a quantisation to recalculate every model. The switch is a radio group with one tab stop; Left/Right step through it, mirrored in RTL, and Home/End jump. `onQuantChange` reports the choice. Controlled or not.
- **Design:** The machine and switch sit above model tiles with memory bars and meters, followed by a summary. Bars resize and numbers count to their new values. There are two columns from about 420 px. Below 340 px the switch takes a full-width row beneath the machine.

### [Model Picker](https://www.affectui.com/components/model-picker)

- **Function:** Chooses a chat model and its related options: extended thinking, effort and web search. Models can show speed, quality and cost ratings, first-token time and price. A router without ratings reads "Varies". Every setting can be controlled or not.
- **Interactions:** Point at a model to preview its ratings; click or press Enter/Space to pick it and close. Up/Down and Home/End move through models, Tab reaches the options and Left/Right change effort. Esc closes and restores focus. Effort appears only while thinking is on.
- **Design:** A 320 px menu opens above or below the trigger with a small fade and scale. Rating bars fill in segments while other rows recede. Effort unfolds with a sliding white thumb, and a bulb appears in the trigger while thinking is enabled. Controls grow on touch screens and key hints disappear.

### [Model Pull](https://www.affectui.com/components/model-pull)

- **Function:** Follows a local model download through pulling, verifying, loading and ready, or failed. Each layer has its own size, progress, kind and digest. Speed and remaining time appear while pulling.
- **Interactions:** Run appears once ready and Retry after failure, each only with its callback. Both are ordinary buttons using Enter/Space. Phase changes are announced, but not every percentage.
- **Design:** A layer list with separate progress bars, a status badge and named steps along the bottom. Downloading bars have a sheen; checking passes a light over them. Finished marks and Run pop in gently. Digests show from 600 px, bars move under names below 460 px, and only the current step is named below 380 px.

### [Model Router](https://www.affectui.com/components/model-router)

- **Function:** Configures how a gateway divides traffic between models by strategy, such as Cost, Balanced or Quality. It shows shares, p95 latency, price and blended cost against the live policy, plus a fallback rule. Shares are scaled to 100%.
- **Interactions:** Choose a strategy with the arrow keys, switch the fallback on or off and pick its models. Revert discards edits; Deploy publishes them, waits for a returned promise and raises the version by one. Pointing at a flow or row highlights that model everywhere. Live, unsaved and deploying states are announced.
- **Design:** Bands of moving light run from the gateway to the models, their width matching traffic share, above a real table. Widths and figures ease to new values. Below 440 px the switch sits beneath the cost, and the table is cut to share and price. Below 380 px fallback pickers show logos only.

### [Model Usage](https://www.affectui.com/components/model-usage)

- **Function:** Compares usage across AI companies by tokens, cost or requests, split by model. It can show change from the previous period and the kinds of task the usage supported.
- **Interactions:** Switch measure, or point at a company for its model card and task breakdown. Tab reaches the measure switch and chart; Left/Right walk the bars, Home/End jump and Esc closes the card.
- **Design:** One stacked bar per company in its own colour, with the most-used model darkest at the bottom. Bars rise in turn, and changing measure preserves order and shades. The active bar fades the others and opens a card beside it. Below 420 px logos replace names, tasks use one column and the card spans the chart.

### [Multi-Agent Run](https://www.affectui.com/components/multi-agent-run)

- **Function:** Tracks several lead agents and their subagents working on one goal. Subagents are queued, working or done, and a lead's result replaces its subtitle when all have finished. The run has a clock and optional statistics.
- **Interactions:** Expand or fold each lead; optional Stop and Run again buttons follow the run state. The list follows new work until the user scrolls or moves focus into it, and an arrow button returns to the newest agents. Arrow keys, Page Up/Down and Home/End scroll. Only completion is announced.
- **Design:** A 380 px card whose list stays 336 px high by default. Leads slide open, then a line draws down to subagents entering 45 ms apart. Working tasks shimmer and status rings turn. Runs opened with more than 60 subagents skip entry motion for existing rows. Statistics tighten, lose icons and wrap on narrow cards. RTL is supported.

### [Parallel Attempts](https://www.affectui.com/components/parallel-attempts)

- **Function:** Compares several attempts at the same task, usually by different models, as they run. Each has an approach, progress, current step, time, cost and a score out of 100. The highest-scoring finished attempt is chosen unless the user picks another.
- **Interactions:** Finished rows have a "Use this one" button, reached with Tab and pressed with Enter/Space. The rows form a radio group and `onPick` reports a change. Controlled or not.
- **Design:** One fixed-height row per attempt with model logo, bar and score. Running bars are blue with a sheen and glowing tip, then turn green or red. The best has a tag; the chosen row gets a green wash while others recede. Below 560 px the bar moves under the name and the approach is omitted.

### [Permission Request](https://www.affectui.com/components/permission-request)

- **Function:** Lets an agent ask for one specific permission, giving its target, reason and a preview of the effects. Access can be granted once, for a set time (60 minutes by default) or always. Destructive requests cannot be granted permanently. Controlled or not.
- **Interactions:** Choose a duration with Left/Right, allow with Enter or deny with Esc while focus is in the card. After a decision, Revoke, Change or Ask again returns it to waiting. Longer previews show three rows and a "more" control. The outcome is announced.
- **Design:** A card up to 400 px with the agent's mark, a risk tag and a preview list; Allow turns red for destructive actions. Once decided it folds into a single line, and a thin bar drains while a timed grant lasts. Below 340 px buttons share the width and key hints go. Touch controls are taller.

### [Petri Net](https://www.affectui.com/components/petri-net)

- **Function:** Models agents that work in parallel and wait for one another. Tokens sit in places; a step fires only when every input holds one, then passes a token to each output. A step assigned to a person waits for approval. Runs can be scripted, and loop by default.
- **Interactions:** Pause or reset a scripted run. Open any step with Enter/Space to see its inputs and outputs, and Fire or Approve it when ready; Esc closes. Working, waiting and fired steps are announced.
- **Design:** White circular places hold dark pixel tokens between step cards with coloured agent tiles. Light runs along the grey arcs and across an active card; a step waiting for a person gets a slower amber light. Diagrams shrink to fit, then scroll sideways once below 62% scale.

### [Plan vs Actual](https://www.affectui.com/components/plan-vs-actual)

- **Function:** Compares an agent's planned schedule with actual progress. Planned starts follow step dependencies, and delays or early finishes update later steps and the expected end.
- **Interactions:** Point at or Tab to a step to reveal what it waits for and what depends on it. There are no editing controls. Lateness and earliness are stated in words.
- **Design:** A timeline where solid bars grow over dashed outlines of the plan. Running bars have a sheen and bright leading edge, and any overrun turns amber. Waiting bars, the finish line and axis glide as estimates change. Rows keep their height. Below 560 px names narrow and secondary details and alternate axis labels disappear.

### [Project Card](https://www.affectui.com/components/project-card)

- **Function:** Condenses a project into its title, progress, status, due date and people, then opens to show subtasks. Statuses default to To do, In progress, In review and Done. Tasks and open state can be controlled or not.
- **Interactions:** Opens on hover by default, or by click; taps and Enter/Space always toggle. Tick subtasks, change status, or select a person to keep only their work prominent. Esc closes the status options, then the card. The tray message is announced.
- **Design:** A card up to 320 px with a progress ring split into one segment per subtask. The list unfolds beneath a stationary header. Hovering a subtask thickens its segment and shows its assignee; ticking darkens the segment. Below 290 px the date shortens and avatars move closer. Touch rows are taller.

### [Prompt History](https://www.affectui.com/components/prompt-history)

- **Function:** Shows a chat's prompts as a version graph. Editing an earlier prompt creates a new branch while the previous version remains available. Turns can be writing, done, failed or stopped, with changed files and cost.
- **Interactions:** Edit a prompt in place or open an abandoned version, when the matching callbacks exist. Up/Down and Home/End move, Enter/Space edits or opens, Enter sends an edit and Esc cancels. Send stays disabled until the text changes.
- **Design:** Fixed-height rows sit on a git-like rail, with the current path in blue and older versions faded. New dots pop in and lines draw downwards; an edit bends out a lane. Active answers shimmer. More than fourteen prompts scroll inside the card. Narrow cards drop chat and file names, individual costs and the version count.

### [Prompt Library](https://www.affectui.com/components/prompt-library)

- **Function:** Stores prompt templates with named variables, descriptions and defaults. Filling the variables builds a live preview and token estimate. The chosen template can be controlled or not.
- **Interactions:** Search, choose a template and type directly into its sentence. Down enters the list, Up/Down and Home/End browse, and Esc clears search. Enter in a field moves to the next gap, or uses the finished prompt. Copy and Use are provided; Use waits for every variable and the tray states how many are missing.
- **Design:** A list beside the template, up to 640 px wide, with a sliding selection highlight and crossfaded content. Editing lights up both the field and its preview. Use pulses once when ready and Copy briefly becomes a check. Below 540 px the list moves on top; below 360 px Copy is icon-only.

### [Quick Chat](https://www.affectui.com/components/quick-chat)

- **Function:** A compact launcher bar that opens into a single-turn-focused agent chat with live working steps, elapsed clock, inline mention chips, swappable parameter menus inside the sent prompt, output file folders and a post-answer action button.
- **Interactions:** Enter sends from the field, Shift+Enter adds a newline, and clicking a swappable word in the prompt opens a radio menu that re-runs the turn with the chosen option. Model selection, starting a new chat, opening the result folder and folding back to a summary bar are all keyboard-operable.
- **Design:** Starts as a pill-like input bar and expands once to full panel height (560 ms) so incoming steps, answers and file folders appear in reserved space without layout jumps. The sent message glides into its bubble while the agent's pixel mark twinkles beside the shimmering active step. Generated files collect in a subtle folder card whose flap lifts slightly on hover.

### [Rate Limit Planner](https://www.affectui.com/components/rate-limit-planner)

- **Function:** Schedules agent runs over 24 hours while keeping their combined tokens per minute below an API limit. The warning threshold is 80%. Loads rise over 30 minutes and halve every 45 by default, and measured use can be compared with the plan. Controlled or not.
- **Interactions:** Drag bars, use Spread out to reduce the peak, accept a suggested move, or add, edit and remove runs. Left/Right move a bar 15 minutes, Shift or Page Up/Down one hour, and Home/End to its limits. Enter opens settings and Delete removes. Started runs cannot move. The effect of each change is announced.
- **Design:** A load curve above one draggable row per run, with measured data solid, plans dashed and excess load hatched red. Curves ease into shape and automatic moves glide, while dragging follows the pointer directly. Below 560 px names sit above their bars. Selected touch rows reveal actions.

### [Reasoning Summary](https://www.affectui.com/components/reasoning-summary)

- **Function:** Explains how an agent spent time on one answer, by kind of step, model and source. Models can include role, effort, tokens, cost and the reason they were chosen. Running steps count on their own, and an estimate can show likely time left.
- **Interactions:** Open model details, Sources or Steps with Enter/Space and close with Esc. Tab has four stops; arrows and Home/End move within kinds and models. Pointing or focusing highlights related items. The final duration and step count are announced.
- **Design:** A small card led by a segmented time bar, a two-column key and model rows with four-bar effort meters. The active segment grows with a sheen and the agent mark twinkles. Unrelated items fade when one is inspected. Below 340 px model roles are hidden, while times always remain.

### [Repo Map](https://www.affectui.com/components/repo-map)

- **Function:** Shows a codebase and the agents working in it. File area represents line count, folders form groups two levels deep by default, and each file can show who edited it and how much. Two agents editing the same file count as a conflict.
- **Interactions:** Select an agent to keep its files prominent. The map is one tab stop: arrows walk the files, Home/End jump, and a file's card appears on focus. Esc hides it or clears the agent. Agent moves are announced.
- **Design:** A treemap with coloured pixel marks hopping between tiles. Editing fills a tile from the bottom with the agent's colour and a sheen; reading gives a dashed edge and conflicts blink orange. Tiles are laid out again to fit any width, and narrow versions use a taller map with wrapped agents.

### [Rerank List](https://www.affectui.com/components/rerank-list)

- **Function:** Shows how a reranker changes search results before they reach a prompt. Chunks start in similarity order and finish by relevance, with the top three kept by default. Several queries can play in sequence.
- **Interactions:** Pause or play; when paused or without autoplay, arrow buttons step through queries. The list is one tab stop with Up/Down and Home/End. Pointing or focusing holds playback. The kept chunks are announced.
- **Design:** Same-height rows with ranks, score bars and a cut-off line. A sheen passes over each chunk as its grey bar becomes blue, then all rows glide to their new ranks. Kept rows gain a light grey ground and others fade. More than ten scroll inside. Narrow lists hide bars and movement arrows, but keep scores.

### [Response Stream](https://www.affectui.com/components/response-stream)

- **Function:** Displays an agent's answer while streaming, stopped, failed or done. Stopping and retrying preserve the text so far. It can also show steering notes, queued messages and the point where a note changed the answer. Fenced text becomes code blocks.
- **Interactions:** Stop with the button or Esc, except while typing in a field. Continue, Retry, Dismiss, Copy and Regenerate appear in the relevant states; steering chips can be removed. New text is announced in whole sentences.
- **Design:** Text grows downwards above a fixed one-line footer. New words sharpen from a light blur in about 180 ms beside a breathing caret, while the agent mark twinkles. More than three chips fold behind a count. Below 360 px the indent goes and the footer may wrap; code scrolls sideways.

### [Review Center](https://www.affectui.com/components/review-center)

- **Function:** Provides a workspace for reviewing proposed agent actions, sorted by risk and then age by default. Items can contain text, fields, code changes, plans, sources and notes on uncertain passages. Confidence below 70% counts as unsure, and waiting time is measured against 30 minutes by default.
- **Interactions:** A approves, E edits, R rejects, S skips, J/K or Up/Down change item, F opens the next note and Z undoes. Rejection offers four quick reasons on 1–4; Cmd/Ctrl+Enter approves an edit and Esc cancels. All actions also have buttons. The queue filters to all, high risk or unsure. Decisions are announced.
- **Design:** A fixed-height split view with the queue left and current item right. Decided rows show a check or cross, then close in about 300 ms as the next item rises. Waiting times shift to amber and red. Below 640 px a three-row queue moves on top; below 420 px details wrap and button icons go.

### [Rewind Branches](https://www.affectui.com/components/rewind-branches)

- **Function:** Replays an agent run that returns to a checkpoint after failure and tries again on a new branch. Each attempt shows its tasks, result and context use, including what a rewind discarded. The context limit defaults to 200,000 tokens.
- **Interactions:** Pause or play the replay, which autoplays at five times real speed. Tab reaches each attempt's name; focus or pointing highlights that attempt and its ancestors. Rewinds and the outcome are announced.
- **Design:** A git-like graph with one lane per attempt and context bars. When a task fails, an amber playhead runs back to the checkpoint; the abandoned future becomes grey and dashed while a new coloured lane steps down. Below 560 px agent marks replace names and task blocks lose labels. The run always reads left to right.

### [Root Cause Tree](https://www.affectui.com/components/root-cause-tree)

- **Function:** Shows an agent investigating a failure through a tree of hypotheses. Causes can be open, under check, ruled out or confirmed, with verdicts, files and evidence. Groups state whether any one or all causes are required.
- **Interactions:** Select a cause to read its evidence and again to return to the agent's current work. Arrows move through the tree, Home/End jump, Enter/Space shows evidence and Esc returns. Fix it and Retry from here appear on root causes when `onAction` is supplied.
- **Design:** Fixed-height cards branch below the failure. The active one shimmers; rejected causes flatten and use dashed lines. Confirmation draws a blue path upwards to the failure. Evidence sits below and changes height smoothly. When cards no longer fit, the tree becomes an indented list.

### [Run Controls](https://www.affectui.com/components/run-controls)

- **Function:** Combines an agent run with a composer for sending, stopping, resuming, retrying, steering and queuing messages. Chat mode only answers; Act mode can make changes under Ask first, edits or full-access permission. Mode and permission can be controlled or not.
- **Interactions:** Enter sends when idle and steers while running; Option+Enter queues and Shift+Enter adds a line. Esc closes the permission menu first, then stops the run. Left/Right switch mode and Up/Down move through permissions. Queued messages can be removed. Status changes are announced, but not streamed words.
- **Design:** A grey tray holds a white fixed-height run panel, up to four visible queued messages and the composer. Buttons swap in place and steering notes drop into the answer where they arrived. Full access is red and context use turns orange from 80%. Below 420 px permission is icon-only and context just a ring. RTL mirrors the layout.

### [Run Transit](https://www.affectui.com/components/run-transit)

- **Function:** Presents a job moving from one place to another like a journey, with origin, destination, progress and time left. Once finished, the remaining time is replaced by the time taken. It can be running, paused, done or failed.
- **Interactions:** Display only, apart from an optional top-right action labelled Open by default. The progress bar is read with its percentage, agent, route and remaining time.
- **Design:** Two large place names above a bar with the agent's pixel mark riding at its head. The running bar has moving light and a glowing tip; paused rests, done fills and failed turns pink. The status pill swaps text in place. Text and spacing tighten below 360 px.

### [Run Window](https://www.affectui.com/components/run-window)

- **Function:** Shows when an agent is allowed to run, against a time ruler and the current time. It states the duration and time until start. With `onChange` the period can be edited, snapping to 5 minutes by default.
- **Interactions:** Drag the block to move it or its grips to resize. Left/Right move the focused block or end by one step, or 30 minutes with Shift. An optional Open button can be shown.
- **Design:** An agent-marked block on a ruler, with a thin line for now. The elapsed part is stronger and gains a moving light while the agent runs. The block glides to new positions. Nearby ruler labels hide to avoid collisions; below 420 px those labels and the agent's name are removed.

### [Running Now](https://www.affectui.com/components/running-now)

- **Function:** Summarises background agent tasks in a header or sidebar pill, opening into a list with steps and progress. Tasks can be running, paused, waiting for the user or done. Open state is controlled or not.
- **Interactions:** Open the pill, pause or resume tasks, open one that needs attention, or optionally open all. Up/Down and Home/End move, Tab reaches row buttons and Esc closes with focus restored. Tasks that finish or need the user are announced.
- **Design:** A 348 px popover with fixed 52 px rows that never change order. Progress rings fill like a pie, moving through orange, amber and teal to blue when complete. Changed steps and counts slide in place. The list scrolls after five and a half rows. Touch rows are 56 px high; RTL is supported.

### [Scheduled Runs](https://www.affectui.com/components/scheduled-runs)

- **Function:** Packs agent tasks into sessions across several days without exceeding each session's usage limit. Small tasks fill gaps and large ones are split, with pieces of at least 15% by default. Auto places the stack; Manual lets people do it.
- **Interactions:** Drag tasks from the stack or between sessions, open cards for details and filter by agent. Space picks up or drops, arrows choose a session, Enter toggles details and Esc cancels. Each target and result is announced, including why a session cannot accept a task.
- **Design:** A waiting stack beside a week grid. Cards fly into sessions and shrink into chips while usage bars fill; split pieces follow. Unavailable targets turn grey and striped, and a red line separates past sessions from the current one. Each session has a fixed height for two cards. Below 640 px the stack moves on top and the week scrolls sideways.

### [Self-Review Loop](https://www.affectui.com/components/self-review-loop)

- **Function:** Shows one agent writing and another critiquing repeatedly until the work reaches a target score. The pass mark is 85 and the maximum is five rounds by default. Each round has a draft summary, critique and score.
- **Interactions:** Nothing is focusable. Pointing at a round shows what the writer did; approval or other actions must be placed outside. Round, phase and passing are announced.
- **Design:** Each round is a turn in an inward spiral, coloured blue for writing and purple for review by default. A spark circles the active half and the central score counts up. Passing draws a green line into the centre. Fixed rows and score rings sit alongside, moving below the spiral under 500 px.

### [Setup Guide](https://www.affectui.com/components/setup-guide)

- **Function:** Guides onboarding through groups of tasks with overall progress. Tasks can be locked until available, and optional header actions edit or close the panel.
- **Interactions:** Expand a group and tick or untick its tasks with click or Enter/Space. `onChange` returns all completed task IDs. Finishing a group closes it and opens the next.
- **Design:** A panel with a progress bar and collapsible groups. Completed groups are struck through and fold smoothly. Reduced motion removes the transitions. Narrow and touch layouts are not documented.

### [Source Map](https://www.affectui.com/components/source-map)

- **Function:** Links typed values extracted by a model to their exact words in the source document. Values can instead come from an external system, while missing evidence reads "Not in input". A person's correction can be shown beside a rejected value.
- **Interactions:** Point at or focus a field to reveal its source; clicking picks it when `onSelect` exists. Documents autoplay, with Pause and then Previous/Next. Inspection holds the current document. The number of fields found is announced after reading.
- **Design:** Document and field cards joined by coloured lines, with each quote tinted to match its field. Values blur in one by one and unrelated items fade on inspection. Long text scrolls. Below 640 px the cards stack and the lines disappear, leaving colour to connect them.

### [Stat Card](https://www.affectui.com/components/stat-card)

- **Function:** Presents one metric with a label, percentage change, optional chart and footer. Lower values can be marked as better. The card can be a link, button or one choice in a set, and has a loading state.
- **Interactions:** Enter opens a linked or button card. Its separate corner action and any embedded chart remain reachable. Assistive technology hears the final value and direction rather than intermediate numbers.
- **Design:** The chart sits below the number or beside it. Positive outcomes are green and negative ones red, including when a fall is good. Numbers roll from zero on first view. Loading placeholders use a slow sheen without changing the card's size. Unselected cards can fade; values wrap, while labels end in an ellipsis.

### [Stepper Form](https://www.affectui.com/components/stepper-form)

- **Function:** Builds a multi-step setup flow with shared values, validation, review, asynchronous submission and a success screen. Supplied parts include text fields, chip entry, choice cards and a summary. The current step can be controlled or not.
- **Interactions:** Enter continues; completed steps and review Edit links jump back. In chip fields Enter or comma adds, pasted lists are accepted and Backspace removes the last chip. Arrows select choice cards. Failed validation focuses the first invalid field and is announced.
- **Design:** A card up to 520 px whose steps slide in the direction of travel while its height adjusts. Finished numbers become ticks, and an invalid field shakes once. Below 420 px the step list becomes "Step 2 of 4" text and choices stack. Touch fields use 16 px text, with buttons at least 40 px high.

### [Taint Flow](https://www.affectui.com/components/taint-flow)

- **Function:** Traces untrusted content through people, agents, tools and sources in a run. Each message can be clean, tainted or blocked by a guardrail, making the route of a prompt injection visible.
- **Interactions:** Tab through messages in order and press Enter/Space to open or close details. Esc closes and restores focus. The origin of the taint is announced.
- **Design:** A sequence diagram with a column per participant and fixed-height message rows. Messages draw across with a point of light. Affected bars, lifelines and agent marks turn red progressively; a blocked call stops at a shield. Columns stay at least 128 px wide, so large diagrams scroll sideways. It has no surrounding card.

### [Thinking State](https://www.affectui.com/components/thinking-state)

- **Function:** Shows an assistant's search and thinking steps with a live timer, sources and a completed state. Steps are revealed every 1.3 seconds by default, and `onDone` runs at the end. Looping is optional.
- **Interactions:** Click the header or use Enter/Space to collapse the steps. Sources can be links with tooltips on hover or focus, and "+N more" reveals the rest. New steps are announced.
- **Design:** A vertical timeline under a shimmering header. Steps fade upwards, sources pop in and the active node pulses. On completion the header states the time worked and a blue tick draws in. Narrow and touch layouts are not documented.

### [Threat Model](https://www.affectui.com/components/threat-model)

- **Function:** Maps where an agent sends data between people, services, agents and stores, across trust boundaries. Flows record sensitivity, encryption, redaction, risk and a suggested fix. The request route is traced repeatedly by default.
- **Interactions:** Open a card for its facts and flows, or a flow marker for its route, risk and Mark fixed action. Enter/Space opens and Esc closes with focus restored. Tracing holds while details are open, and each traced flow is announced.
- **Design:** White node cards on quiet grey boundary areas, joined by lines with small icon squares. Light travels one flow at a time and tints the receiving card; high risks turn red and medium ones amber. The diagram shrinks to fit, then scrolls sideways below 62% scale. It has no outer frame.

### [Toaster](https://www.affectui.com/components/toaster)

- **Function:** Displays app notifications triggered from anywhere, including success, error, information, loading and promise-based messages. Toasts last 4 seconds and three show at once by default; later ones wait. Existing messages can be updated or dismissed by ID.
- **Interactions:** Hover, focus or tap to expand the stack. F8 focuses the newest, Tab moves through toasts and Esc closes one. Swipe also dismisses, and optional actions close after use. Timers pause during interaction and while the page is hidden. Errors are announced first.
- **Design:** A 356 px stack in any of six edge positions, with older cards peeking from behind. It fans into a list, and a thin line shows time remaining. Promise spinners become a tick or cross while the card resizes. Under 600 px it spans the screen with 12 px gutters. The spinner continues with reduced motion.

### [Token Budget](https://www.affectui.com/components/token-budget)

- **Function:** Compares token use per agent run with a limit. It highlights the average, identifies the model for each run and states how many exceeded the limit.
- **Interactions:** The runs are one tab stop. Left/Right read them, Home/End jump to oldest or latest and Esc clears. Pointing at one also isolates it. An optional Open button is available.
- **Design:** Model-coloured bars beneath a large average, with a pink limit line and pink excess portions. New bars enter on the right and older ones fade at the left edge. Heights and the limit glide when the scale changes. Below 420 px the limit pill is hidden, while the line remains.

### [Token Flow](https://www.affectui.com/components/token-flow)

- **Function:** Traces tokens or cost from input sources through models to delivered, retried or wasted outcomes. Duplicate connections are combined, and a finished run can be compared with the previous one. The unit is controlled or not.
- **Interactions:** Switch between tokens and dollars, point at a card to isolate its path, or open it for price and flow details. Up/Down move within columns, Left/Right between them and Home/End jump. Enter/Space toggles details and Esc clears.
- **Design:** A three-column Sankey diagram of cards, 400 px high by default. A soft wave runs across all bands, faster while streaming, and band widths and figures ease to new values. More than seven cards in a column use single-line rows. Below 600 px cards become compact so all columns still fit.

### [Token Forecast](https://www.affectui.com/components/token-forecast)

- **Function:** Combines weekly token use with a forecast and its likely and possible ranges. Events, such as a model joining, can mark changes and show growth since. The displayed period can be controlled or not.
- **Interactions:** Change period, inspect weeks and focus event logos for details. On the chart Left/Right move by week, Home/End jump and Esc hides the tooltip. The focused week's value and ranges are announced.
- **Design:** A line over a striped area turns pink after an event and continues into a widening forecast fan. The past draws first, then the forecast; event logos drop onto their lines and the current point pulses. The plot height stays fixed. Below 440 px the switch moves under the title and number cards wrap.

### [Tool Access Map](https://www.affectui.com/components/tool-access-map)

- **Function:** Shows which tools each agent can reach, has used, is calling or cannot access. Every call keeps its input, output or error, time and duration, and can be replayed alone. The selected agent is controlled or not.
- **Interactions:** Switch agent tabs with Left/Right. Open a tool, move through its calls with Up/Down and optionally edit the input before replaying; Cmd+Enter runs it. Esc returns to the map and restores focus. Count changes are announced.
- **Design:** The agent is central, with fixed-size tool cards either side. Accessible tools have blue lines and others grey dashed ones; an active call shimmers from agent to tool. Calls slide over the map in a white view. Below 540 px tools form a grid under the agent and the lines disappear.

### [Tool Activity](https://www.affectui.com/components/tool-activity)

- **Function:** Shows how often each tool was used by day, with today's count and an overall total. The last day supplied is treated as today, and the counted unit can be renamed.
- **Interactions:** The dot field is one tab stop. Arrows move between days and tools, Home/End jump to the first or last day and Esc clears. The focused dot gives its tool, day and count. An optional Open button is available.
- **Design:** One row of dots per tool in its own colour, stronger on busier days. Dots enter in a diagonal wave and newly active ones pop once. Inspecting one fades everything outside its row or column. The oldest days fade at the left edge and every other day is labelled. Below 400 px the columns tighten and the dots shrink.

### [Tool Call Lens](https://www.affectui.com/components/tool-call-lens)

- **Function:** Plots an agent's tool calls by time and latency, then analyses a chosen window for p95, results and call count. Calls without an outcome count as slow from 500 ms by default. Supplied notes or a function let the agent explain the selection. Periods default to 24h, 7d and 30d.
- **Interactions:** Drag to mark a window, then drag it or its edges. Enter marks one by keyboard; arrows adjust an edge, Shift moves further, Home/End reach the limits and Esc clears. Result tags are toggles and the period is a radio group. The finished explanation is announced.
- **Design:** Calls are thin bars entering from left to right. Figures roll while the window moves; on release the agent mark twinkles and writes its explanation into reserved space. Narrow cards use thinner bars and fewer labels. Below 420 px the subtitle is removed and the three figures stack.

### [Tool Calls Network](https://www.affectui.com/components/tool-calls-network)

- **Function:** Lists an agent run's LLM and tool calls like a browser's Network panel. Each has timing phases, status, tokens or size, and request, response and retry details. It keeps its own clock during a live run, and the open call can be controlled or not.
- **Interactions:** Filter, search, sort and select a time range in the overview. Up/Down, Page Up/Down and Home/End move through rows; Enter/Space opens details and Esc closes them. Arrows move between detail tabs or adjust the range, with Shift to resize. JSON blocks have Copy.
- **Design:** A fixed-height waterfall of 12 rows by default, with indigo LLM bars, teal tool bars and red failures. Running bars have a sheen, and live view follows about the last 36 seconds. Details slide in from the right. The agent column goes below 700 px; below 520 px size goes and details use the full width.

### [Trace Waterfall](https://www.affectui.com/components/trace-waterfall)

- **Function:** Breaks an agent run into nested agents, model calls and tool calls, showing duration, tokens and cost. Parent agents total their children, and the slowest finished call is tagged by default. Folding and open details can each be controlled or not.
- **Interactions:** Up/Down and Home/End move through rows, Right opens or enters a branch and Left folds or returns to its parent. Enter/Space toggles details with input, output or error; Esc closes and restores focus. Run state changes are announced.
- **Design:** A tree beside a timeline: agents slate, LLM calls violet, tools teal and failures red. Live bars grow with a sheen and the axis expands in round steps from at least 10 seconds. Folded children become small marks on their parent. Below 560 px each bar moves under its row's text; below 360 px secondary details go.

### [Trend Chart](https://www.affectui.com/components/trend-chart)

- **Function:** Provides one reusable chart as a line, area, bar or sparkline, optionally comparing the previous period. Missing values leave gaps. Its highlighted point can be controlled so several charts move together. Empty or all-zero data shows a message.
- **Interactions:** Hover, tap or drag to inspect. The chart is one tab stop; Left/Right step, Home/End jump and Esc closes the tooltip. Current values are announced.
- **Design:** The plot is 152 px high, or 40 px as a sparkline. Prior periods are dashed lines or faint bars. Lines draw from the left, bars grow from zero, and new data eases from its old position. Bars always start at zero; other types can zoom in. Below 320 px the middle date hides, and below 240 px tooltip values move under names.

### [Usage Meter](https://www.affectui.com/components/usage-meter)

- **Function:** Shows plan credits by category, daily use, reset date and other limits such as seats or storage. Limits can be unlimited. Warnings begin at 80% by default. The selected period can be controlled or not.
- **Interactions:** Pick a period or inspect categories and days with Left/Right; Esc hides the reading. Tapping a bar part or legend row also reads it. The action button is Upgrade normally and Add credits near or at the limit, passing the current state. Warnings are announced.
- **Design:** A card up to 460 px with a stacked credits bar, sparkline and thin limit meters. Values and widths change together. Close to the limit an amber dot appears and the button becomes solid with a nudge. At 400 px and below the switch gets its own row and limits stack.

### [Voice Session](https://www.affectui.com/components/voice-session)

- **Function:** Monitors a live voice call between a person and an agent, with transcript, call time and voice-to-voice latency. The latency budget is 800 ms by default, and the P50 covers all agent turns. Status can be connecting, listening, thinking, speaking or ended.
- **Interactions:** Pause or resume, Barge in to take over, and inspect pauses or latency parts. A settings menu supports arrows, Home/End and Enter/Space; Esc closes and restores focus. Completed turns and status changes are announced.
- **Design:** Two audio lanes move left as a new bar grows every 90 ms. Thinking sends a blue shimmer along the agent's lane and counts the pause; over-budget pauses turn red. Spoken words change from faint to solid. The card keeps its height. Below 380 px names sit above their lines and the subtitle is hidden.

### [Workflow Run Timeline](https://www.affectui.com/components/workflow-run-timeline)

- **Function:** Shows automation runs over time, divided into phases such as trigger, lookup, agent, approval and action. Scheduled runs, planned finish times and approvals waiting for people are included. Ranges under a day use a live view in seconds or minutes.
- **Interactions:** Hover or focus a run to see every phase and its duration. Clicking or Enter/Space calls `onOpen`. Buttons to move the range earlier or later appear only with `onShift`.
- **Design:** One segmented track per run with a line marking now. Running phases grow in pink with a pinging head; human approval is dashed and pings faster. Inspecting a run dims the rest and shades the time it covers. The chart stays at least 620 px wide and scrolls sideways, or vertically beyond 560 px by default.

### [Writing Assistant](https://www.affectui.com/components/writing-assistant)

- **Function:** Provides a small writing chat with a welcome message, prompt suggestions, streaming replies and voice dictation. `respond` supplies real answers; otherwise a sample writer is used. Dictation uses browser speech recognition where available and a simulated take elsewhere.
- **Interactions:** Select a suggestion to send it, type a message, start a new chat or toggle the microphone. Enter sends and Shift+Enter adds a line. Finished speech is sent as the user's message. New messages are announced.
- **Design:** A chat card up to 380 px with a soft gradient glow drifting in its lower half. The field grows to four lines before scrolling. Listening turns the microphone dark with three moving bars and a breathing ring, and words appear live. Replies stream word by word. No component-specific narrow layout is documented.
