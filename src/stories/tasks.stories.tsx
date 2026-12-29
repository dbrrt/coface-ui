import { useState } from "react";
import {
  AwayRecap, SequenceDiagram, SteeringInput, TaskCard, TaskColumn, type ColumnTask, type RecapItem, type SteeringNote,
} from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Tasks" };

const now = Date.now();
const ago = (minutes: number) => now - minutes * 60_000;

export const Cards = () => (
  <Stack width={480}>
    <TaskCard
      title="Move suppliers to the new ERP" status="running" priority="high" startedAt={ago(12)} defaultOpen
      subtasks={[
        { id: "1", title: "Export 1,204 suppliers", status: "done", agent: "Export agent" },
        { id: "2", title: "Clean up duplicates", status: "running", agent: "Data agent", activity: "Comparing VAT numbers", attempts: 2 },
        { id: "3", title: "Import and check totals", agent: "Import agent" },
      ]}
    />
    <TaskCard title="Translate the onboarding emails" status="done" durationMs={412_000} subtasks={[{ id: "1", title: "Translate", status: "done", agent: "Language agent" }]} />
  </Stack>
);
Cards.storyName = "Task Card";

const columnTasks: ColumnTask[] = [
  { id: "1", title: "Match December invoices", reference: "OPS-214", status: "running", latest: "compared 212 of 326 totals", agents: ["Close agent", "Order matcher"], durationMs: 960_000, unread: true },
  { id: "2", title: "Review supplier contracts", reference: "OPS-209", status: "waiting", latest: "needs access to the archive", agents: ["Contract agent"], durationMs: 220_000 },
];
export const Column = () => {
  const [tasks, setTasks] = useState(columnTasks);
  return (
    <Stack width={320}>
      <TaskColumn title="In progress" tasks={tasks} onSelect={() => {}} onAdd={(title) => setTasks([...tasks, { id: String(tasks.length + 1), title }])} />
      <TaskColumn title="In review" tasks={columnTasks} defaultOpen={false} />
    </Stack>
  );
};
Column.storyName = "Task Column";

export const Steering = () => {
  const [notes, setNotes] = useState<SteeringNote[]>([{ id: "a", text: "Skip invoices below €10" }]);
  return (
    <Stack width={520}>
      <SteeringInput
        agent="Close agent" queued={notes} onRemove={(note) => setNotes(notes.filter((other) => other !== note))}
        onSend={(text, when) => when === "next" && setNotes([...notes, { id: `${Date.now()}`, text }])}
      />
    </Stack>
  );
};
Steering.storyName = "Steering Input";

const recap: RecapItem[] = [
  { id: "pay", kind: "attention", at: ago(95), title: "Pay Norte Papel €4,180", agent: "Payments", detail: "New supplier", actionLabel: "Approve" },
  { id: "bank", kind: "failed", at: ago(240), title: "Bank statement was not fetched", agent: "Close agent", detail: "Sign-in expired", actionLabel: "Retry" },
  ...["Sorted 84 emails", "Matched 318 invoices", "Drafted 6 reminders", "Checked 14 contracts", "Updated exchange rates"].map((title, index): RecapItem => ({ id: `d${index}`, kind: "done", at: ago(520 - index * 88), title, agent: "Close agent" })),
];
export const Recap = () => {
  const [items, setItems] = useState(recap);
  return (
    <Stack width={560}>
      <AwayRecap
        since={ago(600)} until={now} items={items}
        onAction={async (item) => {
          await new Promise((resolve) => setTimeout(resolve, 800));
          setItems((list) => list.map((other) => (other.id === item.id ? { ...other, outcome: item.kind === "failed" ? "Retried" : "Approved" } : other)));
        }}
      />
    </Stack>
  );
};
Recap.storyName = "Away Recap";

export const Sequence = () => (
  <Stack width={820}>
    <SequenceDiagram
      title="Refund for order 88-2041"
      participants={[{ id: "ana", name: "Ana Ruiz", kind: "person" }, { id: "support", name: "Support agent" }, { id: "orders", name: "Order lookup", kind: "tool" }, { id: "pay", name: "Payments", kind: "tool" }]}
      messages={[
        { id: "1", from: "ana", to: "support", label: "My parcel is lost", atMs: 0 },
        { id: "2", from: "support", to: "orders", label: "Find order", atMs: 900, group: "In parallel", detail: "order: 88-2041" },
        { id: "3", from: "support", to: "pay", label: "Find payment", atMs: 950, group: "In parallel" },
        { id: "4", from: "orders", to: "support", label: "Lost in transit", kind: "reply", atMs: 1800 },
        { id: "5", from: "pay", to: "support", label: "Timed out", kind: "reply", status: "failed", atMs: 5900, detail: "No answer within 5 seconds" },
        { id: "6", from: "support", to: "support", label: "Choose refund", atMs: 6400 },
        { id: "7", from: "support", to: "ana", label: "Approve €240?", status: "waiting", atMs: 7100 },
      ]}
    />
  </Stack>
);
Sequence.storyName = "Sequence Diagram";
