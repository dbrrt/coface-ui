import { useState } from "react";
import {
  ColorPicker, ContextMenu, DatePicker, FilterMenu, IntegrationPicker, IntegrationSettings, NumberInput, OtpInput,
  ProfileMenu, Rating, ReactionBar, ResizableSplit, TagInput, TimePicker, TreeView,
} from "../index.js";
import { Row, Stack } from "./frame.js";

export default { title: "Controls Extended" };

export const Reactions = () => {
  const [items, setItems] = useState([
    { emoji: "👍", label: "Helpful", count: 12, reacted: true },
    { emoji: "🎉", label: "Celebrate", count: 4 },
    { emoji: "👀", label: "Watching", count: 2 },
  ]);
  const toggle = (emoji: string) =>
    setItems((prev) => prev.map((r) => (r.emoji === emoji ? { ...r, reacted: !r.reacted, count: r.count + (r.reacted ? -1 : 1) } : r)));
  return <ReactionBar reactions={items} onToggle={toggle} />;
};
Reactions.storyName = "Reaction Bar";

export const NumbersAndCodes = () => (
  <Stack width={360}>
    <NumberInput label="Retry limit" defaultValue={3} min={1} max={10} hint="Between 1 and 10 attempts" />
    <OtpInput label="Two-factor code" length={6} hint="Enter the 6-digit code" />
    <Row>
      <Rating label="Quality rating" defaultValue={4} />
      <Rating label="Average score" value={4.5} readOnly />
      <Rating label="Helpful?" kind="thumb" defaultValue={1} />
    </Row>
    <TagInput label="Allowed domains" defaultValue={["acme.eu", "norte.es"]} suggestions={["hafen.de", "lindqvist.se"]} />
  </Stack>
);
NumbersAndCodes.storyName = "Numbers, OTP, Rating & Tags";

export const Pickers = () => {
  const [filters, setFilters] = useState<Record<string, string[]>>({ status: ["running"] });
  return (
    <Stack width={420}>
      <Row>
        <DatePicker label="Due date" defaultValue="2026-12-18" />
        <TimePicker label="Run at" defaultValue="09:30" />
        <ColorPicker label="Label colour" defaultValue="#0b63c4" />
      </Row>
      <FilterMenu
        value={filters}
        onChange={setFilters}
        groups={[
          { id: "status", label: "Status", options: [{ value: "running", label: "Running", count: 3 }, { value: "failed", label: "Failed", count: 1 }] },
          { id: "team", label: "Team", options: [{ value: "finance", label: "Finance" }, { value: "support", label: "Support" }] },
        ]}
      />
    </Stack>
  );
};
Pickers.storyName = "Date, Time, Color & Filter";

export const SplitAndContext = () => {
  const [last, setLast] = useState("Right-click the box below");
  return (
    <Stack width={560}>
      <ContextMenu
        items={[
          { label: "Inspect run", onSelect: () => setLast("Inspect run") },
          { label: "Copy trace ID", shortcut: "⌘C", onSelect: () => setLast("Copied ID") },
          { type: "separator" },
          { label: "Cancel run", destructive: true, onSelect: () => setLast("Cancelled") },
        ]}
      >
        <div className="cf-card cf-card-body" tabIndex={0} role="region" aria-label="Context menu target">
          <span className="cf-muted">{last}</span>
        </div>
      </ContextMenu>
      <ResizableSplit
        aria-label="Prompt and preview"
        first={<div><strong>Prompt</strong><p className="cf-muted">Draft the monthly invoice summary.</p></div>}
        second={<div><strong>Preview</strong><p className="cf-muted">14 invoices matched across 3 suppliers.</p></div>}
      />
    </Stack>
  );
};
SplitAndContext.storyName = "Context Menu & Resizable";

export const WorkspaceNavigation = () => {
  const [connected, setConnected] = useState(["slack"]);
  return (
    <Stack width={540}>
      <Row>
        <ProfileMenu
          name="Mira Lind"
          email="mira@acme.eu"
          setupProgress={{ completed: 3, total: 4, label: "Workspace setup" }}
          items={[
            { label: "Preferences", onSelect: () => {} },
            { label: "API keys", onSelect: () => {} },
            { type: "separator" },
            { label: "Sign out", destructive: true, onSelect: () => {} },
          ]}
        />
      </Row>
      <TreeView
        aria-label="Workspace files"
        defaultExpandedIds={["agents", "policies"]}
        items={[
          {
            id: "agents",
            label: "agents",
            children: [
              { id: "close", label: "close-agent.yaml", detail: "12 KB" },
              { id: "intake", label: "intake-agent.yaml", detail: "8 KB" },
            ],
          },
          {
            id: "policies",
            label: "policies",
            children: [{ id: "travel", label: "travel-policy.pdf", detail: "240 KB" }],
          },
        ]}
      />
      <IntegrationPicker
        integrations={[
          { id: "slack", name: "Slack", category: "Chat", description: "Post approvals and alerts to channels.", connected: connected.includes("slack"), account: "#finance-ops" },
          { id: "jira", name: "Jira", category: "Issues", description: "Sync escalated tickets and handoffs.", connected: connected.includes("jira") },
        ]}
        onToggle={(item) => setConnected((prev) => (prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]))}
      />
      <IntegrationSettings
        service="Slack notifications"
        description="Channel #finance-ops"
        fields={[
          { id: "channel", label: "Default channel", kind: "text", value: "#finance-ops" },
          { id: "threads", label: "Reply in threads", kind: "switch", value: true, hint: "Keep updates grouped under the original request." },
        ]}
        onSave={async () => {}}
      />
    </Stack>
  );
};
WorkspaceNavigation.storyName = "Profile, Tree & Integrations";
