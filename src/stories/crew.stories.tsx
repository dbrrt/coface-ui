import { useState } from "react";
import {
  AgentCrew,
  Button,
  type CrewAgent,
  type CrewHandoff,
  type CrewProject,
  type CrewSteerAction,
} from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Agent Crew" };

const startedBase = Date.now() - 184_000;

const initialRoot: CrewAgent = {
  id: "lead",
  name: "Release Coordinator",
  status: "active",
  activity: "Coordinating staging DB migration & OAuth checks",
  task: "Coordinate staging DB migration, OAuth verification, and customer changelog.",
  model: "claude-sonnet-4",
  color: "#0b63c4",
  context: 0.46,
  tokens: 92_000,
  contextLimit: 200_000,
  cost: 0.34,
  started: startedBase,
  tools: ["plan.decompose", "slack.notify", "github.pr"],
  children: [
    {
      id: "migrator",
      name: "Schema Migrator",
      status: "active",
      activity: "Running concurrent index build check on replica_02",
      task: "Verify zero-downtime concurrent index creation on staging replica.",
      model: "claude-sonnet-4",
      color: "#17713f",
      context: 0.83,
      tokens: 166_000,
      contextLimit: 200_000,
      cost: 0.28,
      started: startedBase + 22_000,
      tools: ["pg.explain", "pg.dry_run", "schema.diff", "locks.audit", "metrics.read"],
      last: { from: "Release Coordinator", text: "Verify lock_timeout <= 2s" },
    },
    {
      id: "verifier",
      name: "Auth Verifier",
      status: "waiting",
      activity: "Awaiting approval to rotate staging OAuth secret",
      task: "Rotate staging OAuth client secret and verify callback latency.",
      model: "gpt-4.1",
      color: "#9a5000",
      context: 0.62,
      tokens: 79_400,
      contextLimit: 128_000,
      cost: 0.19,
      started: startedBase + 45_000,
      tools: ["browser.run", "vault.rotate"],
      last: { from: "Release Coordinator", text: "Check callback latency" },
    },
    {
      id: "smoke",
      name: "Canary Monitor",
      status: "failed",
      activity: "EU-West canary endpoint returned HTTP 502",
      task: "Probe EU-West and US-East canary health endpoints.",
      model: "claude-haiku-4",
      color: "#bf300a",
      context: 0.96,
      tokens: 192_400,
      contextLimit: 200_000,
      cost: 0.08,
      started: startedBase + 60_000,
      ended: startedBase + 150_000,
      tools: ["prom.query", "http.probe"],
    },
  ],
};

const sampleProjects: CrewProject[] = [
  { id: "p-release", name: "v2.14 Ledger Release", working: 2, needsYou: 1 },
  { id: "p-audit", name: "Q4 VAT Audit Crew", working: 3 },
  { id: "p-docs", name: "SDK Docs Refresh", working: 1 },
];

function updateAgentInTree(
  node: CrewAgent,
  targetId: string,
  updater: (agent: CrewAgent) => CrewAgent,
): CrewAgent {
  if (node.id === targetId) return updater(node);
  if (!node.children) return node;
  return {
    ...node,
    children: node.children.map((child) => updateAgentInTree(child, targetId, updater)),
  };
}

export const InteractiveCrew = () => {
  const [root, setRoot] = useState<CrewAgent>(initialRoot);
  const [handoffs, setHandoffs] = useState<CrewHandoff[]>([]);
  const [project, setProject] = useState("p-release");
  const [steerLog, setSteerLog] = useState("Click any agent card to inspect & steer");

  const triggerHandoff = (from: string, to: string, label: string) => {
    const id = `ho-${Date.now()}`;
    setHandoffs((prev) => [...prev, { id, from, to, label }]);
    const senderName =
      from === root.id ? root.name : root.children?.find((c) => c.id === from)?.name ?? from;
    setRoot((prev) =>
      updateAgentInTree(prev, to, (a) => ({
        ...a,
        last: { from: senderName, text: label },
      })),
    );
  };

  const handleSteer = (agent: CrewAgent, action: CrewSteerAction, message?: string) => {
    if (action === "message") {
      setSteerLog(`Sent to ${agent.name}: "${message ?? ""}"`);
      setRoot((prev) =>
        updateAgentInTree(prev, agent.id, (a) => ({
          ...a,
          activity: `Steering: ${message ?? ""}`,
        })),
      );
      return;
    }

    setSteerLog(`Action "${action}" on ${agent.name}`);
    setRoot((prev) =>
      updateAgentInTree(prev, agent.id, (a) => {
        switch (action) {
          case "pause":
            return { ...a, status: "paused" };
          case "resume":
          case "approve":
          case "retry":
            return { ...a, status: "active", ended: undefined };
          case "stop":
          case "decline":
            return { ...a, status: "idle", ended: Date.now() };
        }
      }),
    );
  };

  return (
    <Stack width={900}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button
            size="sm"
            variant="primary"
            onClick={() => triggerHandoff("lead", "migrator", "Proceed with index validation")}
          >
            Pulse Lead → Migrator
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => triggerHandoff("migrator", "lead", "Lock audit clean (0 blocking queries)")}
          >
            Pulse Migrator → Lead
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setRoot(initialRoot);
              setHandoffs([]);
            }}
          >
            Reset
          </Button>
        </div>
        <span className="cf-muted">{steerLog}</span>
      </div>

      <AgentCrew
        root={root}
        handoffs={handoffs}
        projects={sampleProjects}
        project={project}
        onProjectChange={(id) => {
          setProject(id);
          setSteerLog(`Switched project to ${id}`);
        }}
        onSteer={handleSteer}
      />
    </Stack>
  );
};
InteractiveCrew.storyName = "Live Crew Tree with Handoff Pulses & Steering";
