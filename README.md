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

## Components

| Group | Components |
| --- | --- |
| Actions | Button, IconButton, ToggleGroup |
| Form controls | FormField, TextField, TextArea, Checkbox, Switch, Select, Combobox, DateRangeField, Dropzone, StepperForm |
| Overlays | Tooltip, Popover, HoverCard, Dialog, AlertDialog, DropdownMenu, CommandMenu, ToastProvider |
| Navigation | Breadcrumb, Pagination, SegmentedControl |
| Surfaces | Card, Separator, ScrollArea |
| Status | Badge, Avatar, AvatarGroup, Kbd, Spinner, Skeleton, EmptyState |
| Agents | StatusBadge, ToolCallCard, ApprovalCard, AgentPlan, ActivityLog, IncidentCard, AgentMonitor, AgentLanes, ChangeLedger, WorkQueue, TaskCard, TaskColumn, SteeringInput, AwayRecap, SequenceDiagram, AgentInbox, AgentFindings, AgentGroup, HandoffTrail, AgentHealth, RunHistory, AgentTree, AgentNetwork |
| Review | DecisionCard, PermissionRequest, AutonomyControl, HelpRequest, ContextUsage, MemoryPanel |
| Chat | ChatComposer, ModelPicker, SourcedAnswer |
| Data | StatCard, TrendChart, UsageMeter, DataTable |
| Traces | TraceWaterfall, FlameGraph, FlowEditor |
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
