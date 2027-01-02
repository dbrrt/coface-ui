import { useState } from "react";
import {
  AgentIssueStack, AgentMailroom, AgentRoadmap, AgentSwimlaneCard, AgentTiming, AgentTrail, BlockedOnYou, CollaborationStream, CommitTrail,
  ContextRelay, DelegateBoard, HandoffRelay, MergeQueue, RateLimitPlanner, RunWindow, WorkflowRunTimeline,
  type AgentIssue, type BlockedSpan, type DelegateTask, type QueueBranch, type RateLimitSlot, type StreamMessage,
} from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Coordination" };

const now = Date.now();
const ago = (minutes: number) => now - minutes * 60_000;

export const Trail = () => (
  <Stack width={560}>
    <AgentTrail
      defaultOpenIds={["match"]}
      steps={[
        { id: "read", title: "Read 326 invoices", status: "done", durationMs: 48_000, tokens: 12_400 },
        {
          id: "match", title: "Match orders", status: "running", startedAt: ago(2), agent: "Order matcher",
          children: [
            { id: "totals", title: "Compare totals", status: "done", durationMs: 31_000 },
            { id: "rates", title: "Convert currencies", status: "running", startedAt: ago(1), detail: "14 invoices in Swedish krona" },
          ],
        },
        { id: "post", title: "Post to the ledger", status: "queued" },
      ]}
    />
  </Stack>
);
Trail.storyName = "Agent Trail";

export const Collaboration = () => {
  const [messages, setMessages] = useState<StreamMessage[]>([
    { id: "1", fromId: "ana", toId: "close", text: "Please close December.", at: ago(24) },
    { id: "2", fromId: "close", toId: "bank", kind: "handoff", text: "Fetch the bank statement.", at: ago(22), tags: ["December"] },
    { id: "3", fromId: "ana", kind: "decision", text: "We post the two open invoices in January.", at: ago(6) },
  ]);
  return (
    <Stack width={620}>
      <CollaborationStream
        participants={[{ id: "ana", name: "Ana Ruiz", kind: "person", role: "Finance" }, { id: "close", name: "Close agent", kind: "agent" }, { id: "bank", name: "Bank agent", kind: "agent" }]}
        messages={messages}
        onSend={(text, toId) => setMessages([...messages, { id: String(messages.length + 1), fromId: "ana", toId, text, at: Date.now() }])}
      />
    </Stack>
  );
};
Collaboration.storyName = "Collaboration Stream";

export const Relay = () => (
  <Stack width={760}>
    <HandoffRelay
      title="Answer a complaint" task="Order 5512 arrived broken" speed={4}
      agents={[{ id: "read", name: "Mail agent", role: "Reads" }, { id: "check", name: "Order agent", role: "Checks" }, { id: "write", name: "Writer", role: "Answers" }]}
      events={[
        { at: 0, agent: "read", text: "Read the email", cost: 0.002 },
        { at: 4_000, agent: "read", text: "Passed on the order number", to: "check" },
        { at: 9_000, agent: "check", text: "Found the order", cost: 0.004 },
        { at: 12_000, agent: "check", text: "Confirmed the refund", to: "write" },
        { at: 20_000, agent: "write", text: "Sent the answer", end: "approved", note: "Approved by Tom Berg", cost: 0.011 },
      ]}
    />
  </Stack>
);
Relay.storyName = "Handoff Relay";

export const Contexts = () => (
  <Stack width={860}>
    <ContextRelay
      title="Supplier research" slots={3}
      instances={[
        { id: "a", name: "Researcher 1", status: "handing-off", used: 184_000, limit: 200_000, activity: "Writing a summary" },
        { id: "b", name: "Researcher 2", status: "working", used: 22_000, limit: 200_000, activity: "Reading reviews" },
      ]}
      tasks={[
        { id: "1", title: "Collect prices", source: "12 websites", kind: "web", tokens: 96_000, owner: "a", status: "Done" },
        { id: "2", title: "Read reviews", kind: "reviews", tokens: 14_000, tags: ["Moved"], owner: "b", status: "Running" },
      ]}
      handoffs={[{ from: "a", to: "b", summary: "Prices are complete. Two suppliers have no reviews yet.", tokens: 3_200 }]}
    />
  </Stack>
);
Contexts.storyName = "Context Relay";

export const Mailroom = () => (
  <Stack width={860}>
    <AgentMailroom
      dispatcher={{ id: "desk", name: "Desk agent", role: "Sorts the mail" }}
      mail={[
        { id: "1", from: "Nordwind GmbH", subject: "Invoice 8841", at: "09:12", state: "routed", to: "finance", why: "It has an invoice attached" },
        { id: "2", from: "Lea Koch", subject: "Parcel arrived broken", at: "09:14", state: "routing", to: "care", body: "The box was open when it arrived." },
        { id: "3", from: "Unknown sender", subject: "Question about a contract", at: "09:15", state: "new" },
      ]}
      teams={[
        { id: "finance", name: "Finance", count: 12, agents: [{ id: "close", name: "Close agent" }] },
        { id: "care", name: "Customer care", count: 31, agents: [{ id: "support", name: "Support agent" }, { id: "refund", name: "Refund agent" }] },
      ]}
    />
  </Stack>
);
Mailroom.storyName = "Agent Mailroom";

export const Delegate = () => {
  const [tasks, setTasks] = useState<DelegateTask[]>([
    { id: "1", title: "Check late suppliers", estimateMs: 1_200_000, priority: "high" },
    { id: "2", title: "Answer open emails", estimateMs: 2_400_000, assigneeId: "support" },
    { id: "3", title: "Update the price list", estimateMs: 900_000, priority: "low" },
  ]);
  return (
    <Stack width={860}>
      <DelegateBoard
        agents={[{ id: "support", name: "Support agent", capacityMs: 3_600_000 }, { id: "ops", name: "Operations agent", capacityMs: 1_800_000 }]}
        tasks={tasks}
        onAssign={(id, assigneeId) => setTasks(tasks.map((task) => (task.id === id ? { ...task, assigneeId } : task)))}
      />
    </Stack>
  );
};
Delegate.storyName = "Delegate Board";

export const Issues = () => {
  const [issues, setIssues] = useState<AgentIssue[]>([
    { id: "1", key: "OPS-214", title: "Bank statement is missing", summary: "The bank did not answer for 30 seconds.", severity: "high", status: "waiting", agent: "Bank agent", unread: true },
    { id: "2", key: "OPS-215", title: "Two invoices have the same number", severity: "medium", status: "running", agent: "Close agent" },
    { id: "3", key: "OPS-209", title: "Old price in the shop", severity: "low", status: "done" },
  ]);
  return (
    <Stack width={620}>
      <AgentIssueStack issues={issues} onSelect={() => {}} onDismiss={(id) => setIssues(issues.filter((issue) => issue.id !== id))} />
    </Stack>
  );
};
Issues.storyName = "Agent Issue Stack";

export const Swimlanes = () => (
  <Stack width={760}>
    <AgentSwimlaneCard
      title="Prepare the board report" priority="high" defaultOpen time={11} span={18}
      menu={[{ id: "pause", label: "Pause" }, { id: "stop", label: "Stop", danger: true }]}
      agents={[{ id: "data", name: "Data agent" }, { id: "text", name: "Writer" }]}
      steps={[
        { id: "pull", agent: "data", label: "Get sales", start: 0, end: 5 },
        { id: "chart", agent: "data", label: "Draw charts", start: 5, end: 9, from: "pull" },
        { id: "write", agent: "text", label: "Write summary", start: 9, from: "chart" },
      ]}
    />
  </Stack>
);
Swimlanes.storyName = "Agent Swimlane Card";

export const Timing = () => (
  <Stack width={760}>
    <AgentTiming
      now={34} duration={40}
      participants={[{ id: "lead", name: "Report agent" }, { id: "news", name: "News agent" }, { id: "ana", name: "Ana Ruiz", kind: "person" }]}
      segments={[
        { id: "1", who: "lead", state: "thinking", start: 0, end: 8, label: "Plan" },
        { id: "2", who: "news", state: "tool", start: 9, end: 22, label: "Search" },
        { id: "3", who: "lead", state: "waiting", start: 24, label: "Waiting for Ana" },
      ]}
      handoffs={[{ from: "lead", to: "news", at: 9, label: "Find news" }, { from: "news", to: "lead", at: 22 }]}
    />
  </Stack>
);
Timing.storyName = "Agent Timing";

export const Blocked = () => {
  const [spans, setSpans] = useState<BlockedSpan[]>([
    { id: "1", agent: "pay", kind: "work", start: ago(180), end: ago(70), label: "Matched invoices" },
    { id: "2", agent: "pay", kind: "wait", start: ago(70), label: "Pay three suppliers", detail: "€8,320 in total" },
    { id: "3", agent: "support", kind: "wait", start: ago(150), end: ago(120), label: "Refund of €240" },
    { id: "4", agent: "support", kind: "work", start: ago(120), label: "Answering emails" },
  ]);
  return (
    <Stack width={760}>
      <BlockedOnYou
        agents={[{ id: "pay", name: "Payments agent" }, { id: "support", name: "Support agent" }]} spans={spans}
        onResolve={(done) => setSpans(spans.map((span) => (span.id === done.id ? { ...span, end: Date.now() } : span)))}
      />
    </Stack>
  );
};
Blocked.storyName = "Blocked On You";

export const Workflows = () => (
  <Stack width={860}>
    <WorkflowRunTimeline
      title="Invoice runs" from={ago(60)} to={ago(-10)} onOpen={() => {}}
      runs={[
        {
          id: "1", label: "Run 118", subject: "Nordwind GmbH", status: "waiting",
          phases: [
            { id: "a", kind: "trigger", start: ago(50), end: ago(48) }, { id: "b", kind: "agent", label: "Match order", start: ago(48), end: ago(30) },
            { id: "c", kind: "approval", start: ago(30), waiting: true },
          ],
        },
        { id: "2", label: "Run 117", subject: "Lumen SARL", status: "failed", phases: [{ id: "a", kind: "lookup", start: ago(55), end: ago(44) }, { id: "b", kind: "action", start: ago(44), end: ago(40), failed: true }] },
      ]}
    />
  </Stack>
);
Workflows.storyName = "Workflow Run Timeline";

export const Hours = () => (
  <Stack width={560}>
    <RunWindow title="Agents may run" defaultValue={{ startHour: 20, endHour: 24 }} minHours={2} />
  </Stack>
);
Hours.storyName = "Run Window";

export const RateLimits = () => {
  const [slots, setSlots] = useState<RateLimitSlot[]>([
    { id: "9", label: "09:00", runs: [{ id: "a", title: "Mail sorting", load: 60 }, { id: "b", title: "Price check", load: 55 }] },
    { id: "10", label: "10:00", runs: [{ id: "c", title: "Report", load: 40 }] },
    { id: "11", label: "11:00", runs: [] },
  ]);
  return (
    <Stack width={760}>
      <RateLimitPlanner
        limit={100} unit="requests/min" slots={slots}
        onReschedule={(runId, toSlotId) => {
          const run = slots.flatMap((slot) => slot.runs).find((item) => item.id === runId);
          if (!run) return;
          setSlots(slots.map((slot) => {
            const rest = slot.runs.filter((item) => item.id !== runId);
            return { ...slot, runs: slot.id === toSlotId ? [...rest, run] : rest };
          }));
        }}
      />
    </Stack>
  );
};
RateLimits.storyName = "Rate Limit Planner";

export const Roadmap = () => (
  <Stack width={760}>
    <AgentRoadmap
      totalDays={28} currentDay={12}
      milestones={[
        { id: "1", title: "Import suppliers", agent: "Data agent", plannedStartDay: 0, plannedEndDay: 7, status: "done" },
        { id: "2", title: "Match past invoices", agent: "Close agent", plannedStartDay: 7, plannedEndDay: 16, forecastEndDay: 20, status: "running" },
        { id: "3", title: "Train the team", plannedStartDay: 18, plannedEndDay: 26, status: "queued" },
      ]}
    />
  </Stack>
);
Roadmap.storyName = "Agent Roadmap";

export const Merges = () => {
  const [branches, setBranches] = useState<QueueBranch[]>([
    { id: "1", name: "fix-export", commits: 3, status: "merging", progress: 0.6, added: 24, removed: 9 },
    { id: "2", name: "new-price-list", commits: 5, status: "conflict", conflicts: 2, added: 110, removed: 42 },
    { id: "3", name: "update-texts", commits: 1, status: "queued" },
  ]);
  return (
    <Stack width={620}>
      <MergeQueue
        branches={branches}
        onResolve={(done) => setBranches(branches.map((branch) => (branch.id === done.id ? { ...branch, status: "queued", conflicts: 0 } : branch)))}
      />
    </Stack>
  );
};
Merges.storyName = "Merge Queue";

export const Commits = () => (
  <Stack width={620}>
    <CommitTrail
      branch="main"
      commits={[
        { id: "a41f9c2", message: "Fix the date format in exports", kind: "fix", author: { name: "Code agent", agent: true }, coAuthor: { name: "Ana Ruiz" }, time: ago(12), files: ["src/export.ts"], added: 24, removed: 9, body: "Dates now follow the language of the account." },
        {
          id: "77be013", message: "Merge new price list", author: { name: "Tom Berg" }, time: ago(90), tag: "v1.4",
          commits: [{ id: "1c9d0aa", message: "Add prices for 2026", kind: "feat", author: { name: "Sales agent", agent: true }, time: ago(110) }],
        },
      ]}
    />
  </Stack>
);
Commits.storyName = "Commit Trail";
