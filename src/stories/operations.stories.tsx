import { useState } from "react";
import {
  AgentLanes, AgentMonitor, ChangeLedger, WorkQueue, type LaneTask, type LedgerChange, type MonitorStep, type QueueJob,
} from "../index.js";
import { Row, Stack } from "./frame.js";

export default { title: "Operations" };

const start = Date.now();
const ago = (minutes: number) => start - minutes * 60_000;

const steps: MonitorStep[] = [
  { id: "1", label: "Opened the December folder", detail: "326 files", durationMs: 14_000 },
  { id: "2", label: "Read the matching rules", durationMs: 9_000 },
  { id: "3", label: "Asked the currency service", detail: "timed out", durationMs: 31_000, failed: true },
  { id: "4", label: "Comparing totals with orders", detail: "212 of 326", durationMs: 42_000 },
];
export const Monitor = () => {
  const [paused, setPaused] = useState(false);
  return (
    <Stack width={420}>
      <Row>
        <AgentMonitor compact agent="Close agent" steps={steps} progress={0.65} startedAt={ago(3)} cost="€0.42" onStop={() => {}} />
        <AgentMonitor compact agent="Report agent" status="done" steps={steps.slice(0, 2)} summary="Report sent" durationMs={84_000} />
      </Row>
      <AgentMonitor collapsible agent="Close agent" steps={steps} progress={0.65} startedAt={ago(3)} durationMs={paused ? 190_000 : undefined} cost="€0.42" paused={paused} onPausedChange={setPaused} onStop={() => {}} />
      <AgentMonitor
        agent="Payments agent"
        status="waiting"
        steps={[
          { id: "p1", label: "Verified IBAN & invoice match", durationMs: 8_000 },
          { id: "p2", label: "Awaiting wire transfer sign-off", durationMs: 12_000 },
        ]}
        durationMs={20_000}
        cost="€0.09"
        approval={{
          command: "POST /v1/wires/execute (amount: €4,180.00)",
          reason: "First wire transfer to newly onboarded supplier Norte Papel.",
          onAllow: () => {},
          onDecline: () => {},
        }}
      />
    </Stack>
  );
};
Monitor.storyName = "Agent Monitor";

const changes: LedgerChange[] = [
  { id: "supplier", action: "Created supplier", target: "Norte Papel", system: "ERP", at: ago(22) },
  { id: "terms", action: "Changed payment terms of", target: "Norte Papel", system: "ERP", at: ago(19), before: "30 days", after: "45 days", dependsOn: ["supplier"] },
  { id: "mail", action: "Emailed the new terms to", target: "Norte Papel", system: "Mail", at: ago(17), reversible: false, dependsOn: ["terms"] },
  { id: "tag", action: "Tagged invoice", target: "20418", system: "Billing", at: ago(8), before: "Open", after: "Needs review" },
];
export const Ledger = () => {
  const [list, setList] = useState(changes);
  return (
    <Stack width={560}>
      <ChangeLedger
        changes={list}
        onUndo={async (undone) => {
          await new Promise((resolve) => setTimeout(resolve, 700));
          setList((current) => current.map((change) => (undone.some((other) => other.id === change.id) ? { ...change, undone: true } : change)));
        }}
      />
    </Stack>
  );
};
Ledger.storyName = "Change Ledger";

const tasks: LaneTask[] = [
  { id: "a", agentId: "intake", title: "Sort incoming invoices", status: "done", startedAt: ago(28), endedAt: ago(17), handedTo: "match" },
  { id: "b", agentId: "match", title: "Match to orders", status: "running", startedAt: ago(16), detail: "212 of 326 checked" },
  { id: "c", agentId: "match", title: "Look up exchange rates", status: "failed", startedAt: ago(12), endedAt: ago(7), detail: "The rate service did not answer." },
  { id: "d", agentId: "pay", title: "Pay Norte Papel", status: "waiting", startedAt: ago(6), detail: "€4,180 to a supplier added today" },
];
export const Lanes = () => {
  const [list, setList] = useState(tasks);
  return (
    <Stack width={820}>
      <AgentLanes
        agents={[{ id: "intake", name: "Intake", detail: "Sorts mail" }, { id: "match", name: "Matcher" }, { id: "pay", name: "Payments" }, { id: "report", name: "Reports", detail: "Idle" }]}
        tasks={list}
        onDecide={(task, decision) => setList(list.map((other) => (other.id === task.id ? { ...other, status: decision === "approved" ? "running" : "cancelled", endedAt: decision === "approved" ? undefined : Date.now() } : other)))}
      />
    </Stack>
  );
};
Lanes.storyName = "Agent Lanes";

const names = ["Read contract 114", "Summarise call with Ana", "Check VAT number", "Draft reminder", "Translate offer", "Match invoice 20431", "Classify ticket 881", "Read contract 115"];
const jobs: QueueJob[] = [
  ...Array.from({ length: 14 }, (_, index): QueueJob => ({ id: `old-${index}`, name: `Match invoice ${20400 + index}`, status: "done", queuedAt: ago(9.5 - index * 0.4), startedAt: ago(8.8 - index * 0.45), endedAt: ago(8 - index * 0.45) })),
  { id: "bad", name: "Fetch bank statement", status: "failed", queuedAt: ago(6), startedAt: ago(5), endedAt: ago(4), error: "Sign-in expired" },
  { id: "r1", name: "Read contract 113", status: "running", worker: "w1", queuedAt: ago(3), startedAt: ago(1), progress: 0.7 },
  { id: "r2", name: "Sort inbox", status: "running", worker: "w2", queuedAt: ago(2.8), startedAt: ago(0.5) },
  ...names.map((name, index): QueueJob => ({ id: `q-${index}`, name, kind: index % 3 === 0 ? "Tool call" : "Model call", status: "queued", queuedAt: ago(2.6 - index * 0.3), attempt: index === 2 ? 2 : 1 })),
];
export const Queue = () => {
  const [list, setList] = useState(jobs);
  const [paused, setPaused] = useState(false);
  const [count, setCount] = useState(3);
  return (
    <Stack width={680}>
      <WorkQueue
        jobs={list} workers={Array.from({ length: count }, (_, index) => ({ id: `w${index + 1}`, name: `Worker ${index + 1}` }))} warnAbove={6}
        paused={paused} onPausedChange={setPaused} onWorkerCountChange={setCount}
        onMoveToFront={(job) => setList([job, ...list.filter((other) => other !== job)])}
        onCancel={(job) => setList(list.filter((other) => other !== job))}
      />
    </Stack>
  );
};
Queue.storyName = "Work Queue";
