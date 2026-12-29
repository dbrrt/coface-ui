import { useState } from "react";
import {
  AgentIsland, ApprovalQueue, BillingSchedule, BranchHistory, ConfidenceGate, ConflictRadar, DecisionMatrix,
  EvalLoop, ExtractionReview, GuardrailFunnel, InferenceTrace, ModelRouter, ParallelAttempts, PlanActualTimeline,
  ResearchProgress, ReviewCenter, RootCauseTree, RunningNow, RunTransit, ScheduledRuns, SessionBrowser, WorkerPool,
} from "../index.js";
import { Row, Stack } from "./frame.js";

export default { title: "Governance & Operations" };

export const Governance = () => {
  const [threshold, setThreshold] = useState(0.84);
  const [phases, setPhases] = useState([
    { id: "p1", label: "Deposit", percent: 30, due: "On signing" },
    { id: "p2", label: "Delivery", percent: 50, due: "Milestone 2" },
    { id: "p3", label: "Final", percent: 20, due: "Net 30" },
  ]);
  const [conflicts, setConflicts] = useState([
    { resource: "src/ledger/reconcile.ts", agents: ["Finance bot", "Refactor bot"] },
    { resource: "docs/close.md", agents: ["Finance bot"] },
  ]);
  return (
    <Stack width={640}>
      <ApprovalQueue
        items={[
          { id: "a1", title: "Issue €240 refund", agent: "Support bot", risk: "medium", summary: "Duplicate charge confirmed on order #8821." },
          { id: "a2", title: "Export Q4 ledger", agent: "Finance bot", risk: "low", summary: "Read-only CSV export for audit." },
        ]}
      />
      <ReviewCenter
        items={[
          { id: "r1", title: "Wire transfer €14,200", agent: "Payables", risk: "high", detail: "New IBAN detected on Norte Papel." },
          { id: "r2", title: "Update VAT code", agent: "Tax bot", risk: "medium", detail: "Switch Swedish invoice to 25%." },
        ]}
        onDecide={() => {}}
      />
      <ExtractionReview
        sourceName="INV-2026-402.pdf"
        fields={[
          { id: "f1", label: "Invoice total", value: "€1,420.00", confidence: 0.96, evidence: "TOTAL DUE (EUR): 1,420.00" },
          { id: "f2", label: "Due date", value: "2027-01-15", confidence: 0.78, evidence: "Payment terms: Net 30 from 16 Dec 2026" },
        ]}
        onVerify={() => {}}
      />
      <ConfidenceGate threshold={threshold} onThresholdChange={setThreshold} scores={[0.95, 0.91, 0.86, 0.82, 0.74, 0.61]} />
      <ConflictRadar
        conflicts={conflicts}
        onResolve={(resource, winner) => setConflicts(conflicts.map((c) => (c.resource === resource ? { ...c, resolvedBy: winner } : c)))}
      />
      <BillingSchedule totalAmount={25_000} phases={phases} onChange={setPhases} />
    </Stack>
  );
};
Governance.storyName = "Human Governance";

export const LiveOperations = () => (
  <Stack width={640}>
    <Row>
      <AgentIsland agent="Reconcile bot" status="running" step="Matching 42 bank lines" elapsedMs={18_400} cost="€0.04" detail="Reading statement lines for December." onStop={() => {}} />
      <RunningNow tasks={[{ id: "t1", title: "Close December", agent: "Finance", elapsedMs: 42_000 }, { id: "t2", title: "Draft replies", agent: "Support", elapsedMs: 9_100 }]} />
    </Row>
    <RunTransit
      summary="ETA 2m"
      stages={[
        { id: "s1", label: "Fetch invoices", status: "done", detail: "142 documents loaded" },
        { id: "s2", label: "Cross-check bank feed", status: "running", eta: "1m left" },
        { id: "s3", label: "Post journal draft", status: "queued" },
      ]}
    />
    <SessionBrowser
      agent="Portal runner"
      url="https://supplier.norte.es/invoices/402"
      status="running"
      onToggleTakeover={() => {}}
      actions={[
        { id: "b1", label: "Click", target: "button#download-pdf", time: "10:14:02" },
        { id: "b2", label: "Read", target: "table.line-items", time: "10:14:05" },
      ]}
    />
    <ResearchProgress
      query="EU cross-border e-invoicing mandate 2027"
      sources={[
        { id: "s1", title: "ViDA directive summary", domain: "ec.europa.eu", status: "cited" },
        { id: "s2", title: "Peppol BIS 3.0 guide", domain: "peppol.org", status: "reading" },
      ]}
      sections={[
        { id: "1", title: "Timeline & scope", done: true },
        { id: "2", title: "Schema changes", done: false },
      ]}
    />
    <WorkerPool
      queuedCount={6}
      workers={[
        { id: "w1", label: "Worker 1", status: "running", task: "Parse PDF #401" },
        { id: "w2", label: "Worker 2", status: "running", task: "Verify VAT ID" },
        { id: "w3", label: "Worker 3", status: "done" },
      ]}
    />
    <ScheduledRuns
      maxConcurrent={4}
      permittedWindow="01:00 – 06:00 UTC"
      slots={[
        { id: "s1", day: "Mon", window: "02:00", job: "ERP sync", load: 3, status: "scheduled" },
        { id: "s2", day: "Tue", window: "03:00", job: "Full re-index", load: 5, status: "throttled" },
      ]}
      onReschedule={() => {}}
    />
    <ParallelAttempts
      attempts={[
        { id: "p1", label: "Strategy A (regex + rules)", status: "done", score: 0.89, durationMs: 1200 },
        { id: "p2", label: "Strategy B (LLM + schema)", status: "done", score: 0.96, durationMs: 2400, winner: true },
      ]}
    />
  </Stack>
);
LiveOperations.storyName = "Live Runs & Scheduling";

export const RoutingAndEvals = () => (
  <Stack width={640}>
    <PlanActualTimeline
      phases={[
        { id: "1", label: "Ingest", plannedMs: 3000, actualMs: 2600 },
        { id: "2", label: "Human approval", plannedMs: 5000, actualMs: 18_000, blockedBy: "approval" },
        { id: "3", label: "Commit", plannedMs: 2000, actualMs: 1900 },
      ]}
    />
    <InferenceTrace
      model="Llama-3.3-8B local"
      phases={[
        { name: "Prefill", durationMs: 180, tokens: 2400 },
        { name: "Decode", durationMs: 620, tokens: 120 },
      ]}
    />
    <BranchHistory
      checkpoints={[
        { id: "c1", label: "Initial plan", branch: "main", time: "10:02", merged: true },
        { id: "c2", label: "Retry with strict schema", branch: "fix/schema", time: "10:08", current: true },
      ]}
      onRewind={() => {}}
    />
    <EvalLoop
      rounds={[
        { round: 1, summary: "Missing tax ID check", score: 0.72, passed: false },
        { round: 2, summary: "Added VAT validation + citation", score: 0.92, passed: true },
      ]}
    />
    <RootCauseTree
      incident="Invoice sync timed out"
      hypotheses={[
        { id: "h1", hypothesis: "Expired OAuth token", status: "ruled-out", evidence: "Token refreshed 10m prior" },
        { id: "h2", hypothesis: "Upstream ERP rate limit", status: "confirmed", evidence: "429 Retry-After: 60s" },
      ]}
    />
    <ModelRouter
      cacheHitRate={0.34}
      routes={[
        { id: "m1", model: "Fast-mini", policy: "Classification & routing", sharePct: 68, fallbackOrder: 1, healthy: true },
        { id: "m2", model: "Reasoning-pro", policy: "Escalated ambiguity", sharePct: 32, fallbackOrder: 2, healthy: true },
      ]}
    />
    <GuardrailFunnel
      stages={[
        { id: "g1", label: "Prompt injection check", passed: 1420, blocked: 12 },
        { id: "g2", label: "PII redaction", passed: 1408, blocked: 4 },
        { id: "g3", label: "Schema output guard", passed: 1404, blocked: 0 },
      ]}
    />
    <DecisionMatrix
      rules={[
        { id: "d1", condition: "Amount > €10,000", outcome: "Require CFO approval", matched: true, confidence: 1 },
        { id: "d2", condition: "Known supplier & PO match", outcome: "Auto-approve", matched: false, confidence: 0.92 },
      ]}
    />
  </Stack>
);
RoutingAndEvals.storyName = "Routing, Evals & Traces";
