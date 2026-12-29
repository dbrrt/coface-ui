import { useState } from "react";
import { AgentFlameGraph, type FlameNode } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Agent Flame Graph" };

const initialRun: FlameNode = {
  id: "orch",
  name: "Release Orchestrator",
  kind: "agent",
  start: 0,
  end: 18_600,
  status: "done",
  tokens: 3_200,
  cost: 0.02,
  detail: "Coordinate migration verification, smoke tests, and changelog draft.",
  children: [
    {
      id: "plan-llm",
      name: "Plan rollout steps",
      kind: "llm",
      start: 180,
      end: 2_350,
      status: "done",
      model: "claude-sonnet-4",
      tokens: 14_820,
      cost: 0.08,
      detail: "Decomposed release into 3 parallel verification tracks.",
    },
    {
      id: "schema-agent",
      name: "Schema Migrator",
      kind: "agent",
      start: 2_500,
      end: 9_800,
      status: "done",
      tokens: 1_900,
      cost: 0.01,
      children: [
        {
          id: "schema-llm",
          name: "Inspect DDL diff",
          kind: "llm",
          start: 2_650,
          end: 5_100,
          status: "done",
          model: "claude-sonnet-4",
          tokens: 26_400,
          cost: 0.14,
          detail: "Checked lock safety on ledger_entries table.",
        },
        {
          id: "schema-tool",
          name: "postgres.dry_run",
          kind: "tool",
          start: 5_200,
          end: 7_900,
          status: "done",
          tool: "postgres.dry_run",
          detail: "CREATE INDEX CONCURRENTLY validated on staging replica.",
        },
        {
          id: "schema-summary",
          name: "Verify lock report",
          kind: "llm",
          start: 8_020,
          end: 9_680,
          status: "done",
          model: "claude-haiku-4",
          tokens: 8_400,
          cost: 0.02,
        },
      ],
    },
    {
      id: "qa-agent",
      name: "Smoke Runner",
      kind: "agent",
      start: 2_500,
      end: 13_400,
      status: "failed",
      tokens: 2_100,
      cost: 0.01,
      error: "OAuth callback failed on staging after 10s timeout.",
      children: [
        {
          id: "qa-cart",
          name: "browser.checkout",
          kind: "tool",
          start: 2_700,
          end: 5_900,
          status: "done",
          tool: "browser.verify",
          detail: "14/14 checkout assertions passed.",
        },
        {
          id: "qa-auth",
          name: "browser.oauth_callback",
          kind: "tool",
          start: 6_100,
          end: 12_900,
          status: "failed",
          tool: "browser.verify",
          detail: "POST /auth/callback",
          error: "502 Bad Gateway: upstream identity proxy timed out after 6.8s.",
        },
      ],
    },
    {
      id: "writer-agent",
      name: "Release Writer",
      kind: "agent",
      start: 10_100,
      end: 18_350,
      status: "done",
      tokens: 1_500,
      cost: 0.01,
      children: [
        {
          id: "writer-git",
          name: "git.merged_prs",
          kind: "tool",
          start: 10_300,
          end: 11_450,
          status: "done",
          tool: "git.log",
          detail: "Fetched 19 merged PRs since v2.13.0.",
        },
        {
          id: "writer-draft",
          name: "Draft changelog",
          kind: "llm",
          start: 11_600,
          end: 16_900,
          status: "done",
          model: "claude-opus-4",
          tokens: 68_500,
          cost: 0.62,
          detail: "Synthesized customer-facing release highlights.",
        },
        {
          id: "writer-save",
          name: "fs.write notes",
          kind: "tool",
          start: 17_050,
          end: 18_150,
          status: "done",
          tool: "fs.write",
          detail: "Saved docs/releases/v2.14.md",
        },
      ],
    },
  ],
};

function patchNode(node: FlameNode, targetId: string, updater: (n: FlameNode) => FlameNode): FlameNode {
  if (node.id === targetId) return updater(node);
  if (!node.children) return node;
  return {
    ...node,
    children: node.children.map((child) => patchNode(child, targetId, updater)),
  };
}

export const Default = () => {
  const [run, setRun] = useState<FlameNode>(initialRun);
  const [note, setNote] = useState("Click or press Enter on any block to zoom. Focus a failed block and press R or click Retry.");

  const handleRetry = (block: FlameNode) => {
    setNote(`Retried “${block.name}” — succeeded on replay.`);
    setRun((prev) =>
      patchNode(prev, block.id, (n) => ({
        ...n,
        status: "done",
        error: undefined,
        detail: `${n.detail ?? n.name} (retry succeeded)`,
      })),
    );
  };

  return (
    <Stack width={880}>
      <AgentFlameGraph
        title="Release v2.14 Call Stack"
        rootLabel="Run"
        root={run}
        onRetry={handleRetry}
      />
      <p className="cf-muted" role="status">{note}</p>
    </Stack>
  );
};
Default.storyName = "Default (Time / Tokens / Cost)";

const liveStart = Date.now() - 12_400;
const liveRun: FlameNode = {
  id: "live-root",
  name: "Incident Triage",
  kind: "agent",
  start: 0,
  status: "running",
  tokens: 2_800,
  cost: 0.02,
  children: [
    {
      id: "live-logs",
      name: "Log Collector",
      kind: "agent",
      start: 200,
      end: 6_200,
      status: "done",
      children: [
        { id: "live-q1", name: "loki.query", kind: "tool", start: 400, end: 3_100, status: "done", tool: "loki.query" },
        { id: "live-a1", name: "Cluster errors", kind: "llm", start: 3_250, end: 6_050, status: "done", model: "claude-sonnet-4", tokens: 19_200, cost: 0.11 },
      ],
    },
    {
      id: "live-fix",
      name: "Patch Author",
      kind: "agent",
      start: 6_350,
      status: "running",
      children: [
        { id: "live-read", name: "fs.read_file", kind: "tool", start: 6_500, end: 7_400, status: "done", tool: "fs.read" },
        { id: "live-gen", name: "Generate fix", kind: "llm", start: 7_550, status: "running", model: "claude-opus-4", tokens: 31_400, cost: 0.34, detail: "Streaming patch diff…" },
      ],
    },
  ],
};

export const LiveRunning = () => (
  <Stack width={880}>
    <AgentFlameGraph
      title="Live Triage Run"
      root={liveRun}
      startedAt={liveStart}
    />
  </Stack>
);
LiveRunning.storyName = "Live Running";

export const CostAndCompact = () => (
  <Stack width={440}>
    <AgentFlameGraph
      title="Narrow / Cost Breakdown"
      root={initialRun}
      defaultMetric="cost"
      defaultZoomId="writer-draft"
      formatCost={(amt) => `€${amt.toFixed(2)}`}
    />
  </Stack>
);
CostAndCompact.storyName = "Compact Width & Euro Cost";
