import { useState } from "react";
import { AgentFindings, AgentGroup, AgentHealth, AgentInbox, HandoffTrail, type Handoff, type HealthSlot, type InboxTask } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Teams" };

const now = Date.now();
const ago = (minutes: number) => now - minutes * 60_000;
const pause = () => new Promise((resolve) => setTimeout(resolve, 800));

const inboxTasks: InboxTask[] = [
  { id: "1", title: "Pay three late suppliers", agent: "Payments agent", status: "waiting", updatedAt: ago(4), summary: "€8,320 in total. All three invoices match their orders.", steps: [{ id: "a", label: "Matched invoices to orders" }, { id: "b", label: "Asked for approval", status: "waiting" }] },
  { id: "2", title: "Fetch the bank statement", agent: "Close agent", status: "failed", updatedAt: ago(32), summary: "The bank asked for a new sign-in.", steps: [{ id: "a", label: "Opened the bank connection" }, { id: "b", label: "Sign-in expired", status: "failed" }] },
  { id: "3", title: "Sort customer emails", agent: "Support agent", status: "running", updatedAt: ago(1), steps: [{ id: "a", label: "Read 84 emails" }, { id: "b", label: "Drafting replies", status: "running" }] },
  { id: "4", title: "Check expiring contracts", agent: "Contract agent", status: "done", updatedAt: ago(190), summary: "Two contracts end in March." },
];
export const Inbox = () => {
  const [tasks, setTasks] = useState(inboxTasks);
  const update = async (task: InboxTask, status: InboxTask["status"]) => {
    await pause();
    setTasks((list) => list.map((other) => (other.id === task.id ? { ...other, status, updatedAt: Date.now() } : other)));
  };
  return (
    <Stack width={560}>
      <AgentInbox tasks={tasks} onDecide={(task, decision) => update(task, decision === "approved" ? "running" : "cancelled")} onRetry={(task) => update(task, "running")} onOpen={() => {}} />
    </Stack>
  );
};
Inbox.storyName = "Agent Inbox";

export const Findings = () => (
  <Stack width={560}>
    <AgentFindings
      title="Year-end check"
      checkers={[
        { id: "vat", name: "VAT checker", done: 48, total: 48 },
        { id: "dup", name: "Duplicate checker", done: 131, total: 326, activity: "Comparing November invoices" },
        { id: "terms", name: "Terms checker", done: 9, total: 40, activity: "Reading supplier contracts" },
      ]}
      findings={[
        { id: "1", checkerId: "vat", title: "VAT number is not valid", severity: "warning", location: "Norte Papel" },
        { id: "2", checkerId: "dup", title: "Invoice was paid twice", severity: "critical", location: "INV-2207" },
        { id: "3", checkerId: "terms", title: "Payment term changed to 45 days", severity: "note", location: "Lindqvist AB" },
      ]}
      onSelect={() => {}}
    />
  </Stack>
);
Findings.storyName = "Agent Findings";

export const Group = () => (
  <Stack width={440}>
    <AgentGroup
      title="Spring catalogue" defaultOpen maxLogos={3}
      lead={{ id: "lead", name: "Catalogue agent", task: "Plans and checks the work" }}
      members={[
        { id: "photo", name: "Photo agent", task: "Pick one photo per product", status: "done" },
        { id: "text", name: "Text agent", task: "Write 60 descriptions", status: "running" },
        { id: "price", name: "Price agent", task: "Check prices with the shop", status: "queued" },
      ]}
      message={{ from: "photo", to: "lead", text: "All photos are chosen. Four products have none." }}
    />
    <AgentGroup title="Supplier review" lead={{ id: "l", name: "Review agent" }} members={[{ id: "a", name: "Contract agent", status: "done" }]} />
  </Stack>
);
Group.storyName = "Agent Group";

const firstHandoffs: Handoff[] = [
  { id: "1", from: "Research agent", to: "Analysis agent", task: "Compare suppliers", items: [{ id: "a", label: "12 supplier profiles" }, { id: "b", label: "Price list 2025" }, { id: "c", label: "Call notes", lost: true, reason: "Too long for the context" }] },
  { id: "2", from: "Analysis agent", to: "Writing agent", task: "Write the summary", items: [{ id: "a", label: "Ranking of 12 suppliers" }, { id: "b", label: "Cost table" }] },
];
export const Handoffs = () => {
  const [handoffs, setHandoffs] = useState(firstHandoffs);
  return (
    <Stack width={520}>
      <HandoffTrail
        handoffs={handoffs}
        onResend={async (item, handoff) => {
          await pause();
          setHandoffs((list) => list.map((other) => (other.id === handoff.id ? { ...other, items: other.items.map((entry) => (entry.id === item.id ? { ...entry, lost: false } : entry)) } : other)));
        }}
      />
    </Stack>
  );
};
Handoffs.storyName = "Handoff Trail";

const slots = (seed: number, bad: Record<number, [number, string]> = {}): HealthSlot[] =>
  Array.from({ length: 36 }, (_, index) => ({
    at: ago((36 - index) * 30), runs: 8 + ((index * seed) % 7), failed: bad[index]?.[0] ?? 0, responseMs: 1400 + ((index * seed * 97) % 900), note: bad[index]?.[1],
  }));
const healthAgents = [
  { id: "mail", name: "Mail agent", slots: slots(3, { 21: [6, "Mail server timed out"], 22: [8, "Mail server timed out"], 23: [3, "Mail server was slow"] }) },
  { id: "order", name: "Order agent", slots: slots(5, { 22: [1, "Lost connection"] }) },
  { id: "close", name: "Close agent", slots: slots(4) },
];
export const Health = () => (
  <Stack width={480}>
    <AgentHealth agents={healthAgents} />
    <AgentHealth title="Health by agent" agents={healthAgents} defaultOpen />
  </Stack>
);
Health.storyName = "Agent Health";
