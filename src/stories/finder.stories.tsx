import { useState } from "react";
import { AgentFinder, type FinderAction, type FinderAgent, type FinderFile } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Agent Finder" };

const sampleAgents: FinderAgent[] = [
  {
    id: "orchestrator",
    name: "Release Lead",
    status: "running",
    model: "claude-sonnet-4",
    task: "Coordinate migration checks, run staging smoke tests, and draft release notes.",
    tokens: 148_420,
    cost: 0.44,
    updated: "Just now",
    progress: 0.68,
    children: [
      {
        id: "schema-migrator",
        name: "Schema Migrator",
        status: "done",
        model: "claude-sonnet-4",
        task: "Verify zero-downtime Postgres migration on staging replica.",
        tokens: 52_100,
        cost: 0.16,
        updated: "2m ago",
        files: [
          {
            id: "f-migration-sql",
            name: "042_add_ledger_index.sql",
            tool: "postgres.dry_run",
            detail: "Dry-run index creation completed with no table lock.",
            size: 1_840,
            duration: 920,
            updated: "2m ago",
            request: {
              database: "staging_replica",
              statement: "CREATE INDEX CONCURRENTLY idx_ledger_org_ts ON ledger_entries (org_id, created_at DESC);",
              lock_timeout_ms: 2000,
            },
            response: {
              ok: true,
              estimated_rows: 1_420_880,
              lock_mode: "ShareUpdateExclusiveLock",
              elapsed_ms: 920,
            },
          },
          {
            id: "f-schema-diff",
            name: "schema-snapshot.diff",
            tool: "git.diff",
            detail: "Compared production and staging schema snapshots.",
            size: 4_310,
            duration: 310,
            updated: "2m ago",
            request: { base: "prod/2026-12-28", head: "staging/042" },
            response: "+ CREATE INDEX CONCURRENTLY idx_ledger_org_ts ON public.ledger_entries USING btree (org_id, created_at DESC);",
          },
        ],
      },
      {
        id: "smoke-tester",
        name: "Smoke Runner",
        status: "failed",
        model: "gpt-4.1-mini",
        task: "Execute checkout and OAuth sign-in checks against staging.",
        tokens: 34_890,
        cost: 0.05,
        updated: "1m ago",
        files: [
          {
            id: "f-staging-log",
            name: "staging-login.log",
            tool: "browser.verify",
            detail: "OAuth callback returned 502 Bad Gateway after 10s.",
            size: 12_640,
            duration: 10_240,
            updated: "1m ago",
            failed: true,
            request: {
              url: "https://staging.example.internal/auth/callback",
              method: "POST",
              timeout_ms: 10000,
            },
            response: {
              status: 502,
              error: "upstream_timeout",
              trace_id: "tr_8f31c902a1",
              body: "Upstream identity proxy did not respond within 10000ms.",
            },
          },
          {
            id: "f-checkout-json",
            name: "checkout-trace.json",
            tool: "browser.verify",
            detail: "Cart creation and tax calculation succeeded.",
            size: 8_912,
            duration: 1_840,
            updated: "2m ago",
            request: { flow: "guest_checkout", currency: "EUR", items: 2 },
            response: { passed: true, assertions: 14, total_cents: 12900 },
          },
        ],
      },
    ],
    files: [
      {
        id: "f-plan-md",
        name: "rollout-plan.md",
        tool: "fs.write",
        detail: "Generated staged rollout checklist with rollback triggers.",
        size: 3_420,
        duration: 420,
        updated: "4m ago",
        request: { path: "docs/rollout-plan.md", overwrite: true },
        response: "# Rollout Plan\n\n1. Apply concurrent index migration\n2. Verify OAuth callback on staging\n3. Canary 10% traffic for 15 minutes",
      },
    ],
  },
  {
    id: "writer",
    name: "Release Writer",
    status: "waiting",
    model: "claude-opus-4",
    task: "Waiting on staging smoke runner before finalizing customer changelog.",
    tokens: 61_200,
    cost: 0.72,
    updated: "3m ago",
    children: [
      {
        id: "changelog-sub",
        name: "Changelog Drafter",
        status: "done",
        model: "claude-sonnet-4",
        tokens: 21_400,
        cost: 0.09,
        updated: "5m ago",
      },
      {
        id: "docs-sub",
        name: "API Docs Sync",
        status: "waiting",
        model: "claude-sonnet-4",
        tokens: 18_350,
        cost: 0.07,
        updated: "3m ago",
      },
    ],
    files: [
      {
        id: "f-notes-md",
        name: "v2.14-notes.md",
        tool: "docs.draft",
        detail: "Drafted 6 customer-facing highlights from merged PRs.",
        size: 2_890,
        duration: 1_120,
        updated: "3m ago",
        request: { since_tag: "v2.13.0", audience: "external" },
        response: "## What's new in v2.14\n- Faster ledger exports for large accounts\n- Improved retry handling on webhook delivery",
      },
    ],
  },
  {
    id: "security",
    name: "Security Auditor",
    status: "running",
    model: "o3-mini",
    task: "Scanning new endpoints and dependency lockfile for regressions.",
    tokens: 2_418_920,
    cost: 1.94,
    updated: "Just now",
    files: [
      {
        id: "f-deps-json",
        name: "audit-report.json",
        tool: "security.scan",
        detail: "Checked 412 packages against advisory database.",
        size: 24_576,
        duration: 4_350,
        updated: "1m ago",
        request: { lockfile: "package-lock.json", severity_floor: "medium" },
        response: { advisories: 0, scanned_packages: 412, status: "clean" },
      },
    ],
  },
  {
    id: "cost-guard",
    name: "Budget Guard",
    status: "done",
    model: "claude-haiku-4",
    task: "Verified run stayed under $5.00 budget cap.",
    tokens: 12_450,
    cost: 0.02,
    updated: "5m ago",
  },
  {
    id: "notifier",
    name: "Slack Notifier",
    status: "idle",
    model: "claude-haiku-4",
    task: "Queued to post summary once release is approved.",
    tokens: 0,
    cost: 0,
    updated: "12m ago",
  },
];

function updateAgentTree(
  list: FinderAgent[],
  targetId: string,
  updater: (agent: FinderAgent) => FinderAgent | null,
): FinderAgent[] {
  const out: FinderAgent[] = [];
  for (const item of list) {
    if (item.id === targetId) {
      const next = updater(item);
      if (next) out.push(next);
      continue;
    }
    out.push({
      ...item,
      children: item.children ? updateAgentTree(item.children, targetId, updater) : undefined,
    });
  }
  return out;
}

function updateFileInTree(
  list: FinderAgent[],
  fileId: string,
  updater: (file: FinderFile) => FinderFile | null,
): FinderAgent[] {
  return list.map((agent) => ({
    ...agent,
    files: agent.files
      ? agent.files.map(updater).filter((f): f is FinderFile => f !== null)
      : undefined,
    children: agent.children ? updateFileInTree(agent.children, fileId, updater) : undefined,
  }));
}

export const Default = () => {
  const [agents, setAgents] = useState<FinderAgent[]>(sampleAgents);
  const [lastEvent, setLastEvent] = useState<string>("Select an agent or document, double-click to open, or press Space for Quick Look.");

  const handleAction = (action: FinderAction, agent: FinderAgent | null, file?: FinderFile) => {
    const label = file ? file.name : agent?.name ?? "root";
    setLastEvent(`${action} → ${label}`);

    if (file) {
      if (action === "retry") {
        setAgents((prev) =>
          updateFileInTree(prev, file.id, (f) => ({
            ...f,
            failed: false,
            updated: "Just now",
            detail: "Retry succeeded (200 OK).",
            response: { status: 200, ok: true, retried: true },
          })),
        );
      } else if (action === "remove") {
        setAgents((prev) => updateFileInTree(prev, file.id, () => null));
      }
      return;
    }

    if (!agent) return;
    if (action === "pause") {
      setAgents((prev) => updateAgentTree(prev, agent.id, (a) => ({ ...a, status: "waiting" })));
    } else if (action === "start" || action === "restart") {
      setAgents((prev) =>
        updateAgentTree(prev, agent.id, (a) => ({
          ...a,
          status: "running",
          progress: action === "restart" ? 0.12 : a.progress,
          updated: "Just now",
        })),
      );
    } else if (action === "duplicate") {
      const clone: FinderAgent = {
        ...agent,
        id: `${agent.id}-copy-${Date.now().toString(36)}`,
        name: `${agent.name} copy`,
        status: "idle",
      };
      setAgents((prev) => [...prev, clone]);
    } else if (action === "remove") {
      setAgents((prev) => updateAgentTree(prev, agent.id, () => null));
    }
  };

  return (
    <Stack width={980}>
      <AgentFinder
        title="Release v2.14 Run"
        subtitle="Started 14:22 · 4m 18s elapsed"
        agents={agents}
        onOpen={(a) => setLastEvent(`Opened folder: ${a.name}`)}
        onOpenFile={(f) => setLastEvent(`Opened file: ${f.name}`)}
        onAction={handleAction}
        onArrange={(positions, folder) =>
          setLastEvent(`Arranged ${Object.keys(positions).length} icons in ${folder?.name ?? "root"}`)
        }
      />
      <p className="cf-muted" role="status">{lastEvent}</p>
    </Stack>
  );
};
Default.storyName = "Default (Wide + Inspector)";

export const ListView = () => (
  <Stack width={920}>
    <AgentFinder
      title="Release v2.14 Run"
      subtitle="Treegrid list view · Use → and ← to expand folders"
      defaultView="list"
      agents={sampleAgents}
    />
  </Stack>
);
ListView.storyName = "List View";

export const CompactViewport = () => (
  <Stack width={440}>
    <AgentFinder
      title="Release v2.14 Run"
      subtitle="Compact container — preview opens via Get Info sheet"
      agents={sampleAgents}
    />
  </Stack>
);
CompactViewport.storyName = "Compact / Mobile Width";

export const Empty = () => (
  <Stack width={680}>
    <AgentFinder
      title="Fresh Run"
      subtitle="Waiting for agents to spawn"
      agents={[]}
    />
  </Stack>
);
Empty.storyName = "Empty Folder";
