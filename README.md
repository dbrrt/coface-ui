# Coface UI

Open React components for agent products and dashboards. MIT licensed.

**[Browse the components](https://dbrrt.github.io/coface-ui/)**

## Install

Requires React 19. The package is not on npm yet, so install it from GitHub:

```sh
npm install github:dbrrt/coface-ui
```

```tsx
import "coface-ui/styles.css";
import { ApprovalCard, TooltipProvider } from "coface-ui";

export function App() {
  return (
    <TooltipProvider>
      <div className="cf-root">
        <ApprovalCard
          title="Refund €240 to Ana Ruiz"
          agent="Support agent"
          risk="medium"
          onDecide={(decision) => console.log(decision)}
        />
      </div>
    </TooltipProvider>
  );
}
```

`cf-root` sets the page background, text colour and font. Leave it out to keep your own.
The design is drawn for [Inter](https://rsms.me/inter/); load it in your app, or the system font is used.

## Theming

Override any variable from [`01-tokens.css`](src/styles/01-tokens.css), globally or on a container:

```css
:root {
  --cf-primary: light-dark(#5b3fd1, #b9a8ff);
  --cf-accent: light-dark(#5b3fd1, #b9a8ff);
  --cf-radius: 4px;
}
```

- Dark mode: put `class="dark"` or `data-theme="dark"` on any ancestor.
- Dense dashboards: put `data-density="compact"` on `<html>`.

Popups render at the end of `<body>`, so set these on `<html>` if they should apply there too.

[Design and motion](docs/design-and-motion.md) covers the tokens, motion patterns and reduced motion.

## Components

| Group | Components |
| --- | --- |
| Actions | Button, IconButton, ToggleGroup, ReactionBar |
| Form controls | FormField, TextField, TextArea, NumberInput, OtpInput, Rating, TagInput, Checkbox, Switch, Select, Combobox, DatePicker, DateRangeField, TimePicker, ColorPicker, FilterMenu, Dropzone, StepperForm, IntegrationSettings |
| Overlays | Tooltip, TooltipProvider, Popover, HoverCard, Dialog, DialogClose, AlertDialog, DropdownMenu, ContextMenu, CommandMenu, ProfileMenu, IntegrationPicker, ToastProvider |
| Navigation | Breadcrumb, Pagination, SegmentedControl, TreeView |
| Surfaces | Card, Separator, ScrollArea, ResizableSplit |
| Status & feedback | Badge, Avatar, AvatarGroup, Kbd, Spinner, Skeleton, SkeletonGroup, EmptyState, NotificationStack, ProgressTracker, SetupGuide, TipsPanel, ChangeSummary, SmartRecommendation, ProjectCard |
| Agents & governance | StatusBadge, ToolCallCard, ApprovalCard, ApprovalQueue, DecisionInbox, ReviewCenter, ExtractionReview, ConfidenceGate, ConflictRadar, BillingSchedule, AgentPlan, ActivityLog, IncidentCard, AgentMonitor, AgentIsland, RunningNow, RunTransit, SessionBrowser, ResearchProgress, AgentLanes, ChangeLedger, WorkQueue, TaskCard, TaskColumn, SteeringInput, RunControls, AwayRecap, SequenceDiagram, AgentInbox, AgentFindings, AgentGroup, MultiAgentRun, HandoffTrail, HandoffSwimlanes, AgentHealth, RunHistory, AgentTree, AgentNetwork, AgentTrail, CollaborationStream, AgentBoard, AgentCrew, AgentCursors, AgentFinder, AgentFleet, AgentRecap, AgentTaskQueue, AgentWorkbench, AgentMailroom, AgentIssueStack, AgentSwimlaneCard, AgentTiming, BlockedOnYou, HandoffRelay, ContextRelay, AgentOrgChart, AgentGraph, ToolAccessMap, AgentOverlapMap, ThreatModel, TaintFlow |
| Scheduling, routing & evals | WorkerPool, FanOutGrid, ScheduledRuns, ParallelAttempts, PlanActualTimeline, InferenceTrace, BranchHistory, RewindBranches, EvalLoop, RootCauseTree, ModelRouter, GuardrailFunnel, DecisionMatrix, DelegateBoard, RunWindow, RateLimitPlanner, AgentRoadmap, MergeQueue, CommitTrail, AgentRouter, ModelCascade, FallbackChain, CacheFlow, DecisionTree, DecisionLoop, DecisionPipeline, JudgeBracket, AgentConsensus, BeliefTrail, RerankList |
| Review | DecisionCard, PermissionRequest, AutonomyControl, HelpRequest, ContextUsage, MemoryPanel, MemoryGraph, ContextMap, FeedbackMemory, SourceMap |
| Chat & authoring | ChatComposer, ModelPicker, SourcedAnswer, CitedAnswer, CodeBlock, ThinkingIndicator, ThinkingState, ReasoningSummary, MessageActions, ResponseStream, CommentThread, CommentsPanel, InlineDiff, PromptLibrary, PromptHistory, QuickChat, EmailComposer, EmailDraft, WritingAssistant, VoiceSession |
| Data & observability | StatCard, AgentScore, AgentVitals, TrendChart, UsageMeter, DataTable, KpiChart, BreakdownChart, CompactBreakdown, ModelUsage, MeteringChart, TokenForecast, ExperimentCard, EventCalendar, ModelFit, ContextCompaction, RepoMap, AgentTimeSplit, LatencyRange, TokenBudget, ToolActivity, ModelPull, CostWaterfall, AgentObservabilityStack, DiffTimeline, TokenFlow |
| Traces | TraceWaterfall, FlameGraph, FlowEditor, AgentFlameGraph, ToolCallsNetwork, ToolCallLens, CriticalPath, WorkflowRunTimeline, AgentStateMachine, AgentLoop, AgentMetroMap, PetriNet, CaseModel |
| Effects | ContentSwap, GradientBackdrop, GradientText |

The [analysis](docs/analysis/README.md) lists what is planned next.

## Develop

```sh
npm install
npm run dev        # gallery with live reload
npm test
npm run typecheck
```

Every push to `main` is tested, then published to GitHub Pages.

## Credits

The visual style is based on [affectUI](https://github.com/flohoeller/affectui), MIT. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
