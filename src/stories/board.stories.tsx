import { useState } from "react";
import {
  AgentBoard,
  Button,
  type BoardAgent,
  type BoardDestination,
  type BoardLead,
  type BoardOpenTarget,
  type BoardOutput,
  type BoardProject,
  type BoardUpdate,
} from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Agent Board" };

const sampleLeads: BoardLead[] = [
  { id: "lead-mira", name: "Mira Vance", tone: "blue", agents: ["ag-intake", "ag-underwriter"] },
  { id: "lead-theo", name: "Theo Lind", tone: "teal", agents: ["ag-schema", "ag-brief"] },
];

const sampleAgents: BoardAgent[] = [
  { id: "ag-intake", name: "Intake Triage", status: "working", tone: "blue" },
  { id: "ag-underwriter", name: "Credit Analyst", status: "working", tone: "purple" },
  { id: "ag-schema", name: "Schema Guard", status: "waiting", tone: "teal" },
  { id: "ag-brief", name: "Briefing Writer", status: "idle", tone: "orange" },
];

const initialProjects: BoardProject[] = [
  {
    id: "proj-nordic",
    name: "Nordic Supplier Review",
    source: "risk/nordic-q4",
    needs: { agent: "Credit Analyst", text: "Approve €180k SEK exposure cap" },
  },
  {
    id: "proj-ledger",
    name: "Ledger Index Rollout",
    source: "coface/ledger-db",
  },
];

const sampleOutputs: BoardOutput[] = [
  { id: "out-memo", name: "Risk Memo #412" },
  { id: "out-cap", name: "Limit Amendment" },
  { id: "out-pr", name: "PR #1084 DDL" },
];

const sampleDestinations: BoardDestination[] = [
  { id: "dest-committee", name: "Credit Committee", from: ["out-memo", "out-cap"] },
  { id: "dest-staging", name: "Staging Cluster", from: ["out-pr"] },
];

const initialUpdates: BoardUpdate[] = [
  { id: "u1", agent: "ag-intake", project: "proj-nordic", text: "Parsed Q4 balance sheets", ref: "14 docs" },
  { id: "u2", agent: "ag-underwriter", project: "proj-nordic", output: "out-memo", text: "Drafted exposure sensitivity table", ref: "#412" },
  { id: "u3", agent: "ag-schema", project: "proj-ledger", output: "out-pr", text: "Verified zero table lock on replica", ref: "#1084" },
];

const incomingPool: Omit<BoardUpdate, "id">[] = [
  { agent: "ag-underwriter", project: "proj-nordic", output: "out-cap", text: "Attached SEK hedge clause to policy", ref: "v2.1" },
  { agent: "ag-brief", project: "proj-ledger", output: "out-pr", text: "Added rollback runbook to PR description", ref: "#1084" },
  { agent: "ag-intake", project: "proj-nordic", output: "out-memo", text: "Cross-checked customs registry filings", ref: "#412" },
];

export const LiveOrganizationFlow = () => {
  const [projects, setProjects] = useState<BoardProject[]>(initialProjects);
  const [updates, setUpdates] = useState<BoardUpdate[]>(initialUpdates);
  const [step, setStep] = useState(0);
  const [lastOpened, setLastOpened] = useState<string>("Click any card or simulate an update");

  const pushUpdate = () => {
    const template = incomingPool[step % incomingPool.length]!;
    setStep((s) => s + 1);
    setUpdates((prev) => [
      ...prev,
      {
        ...template,
        id: `live-${Date.now()}-${step}`,
      },
    ]);
  };

  const handleOpen = (target: BoardOpenTarget) => {
    setLastOpened(`Opened ${target.kind}: ${target.item.name}`);
  };

  return (
    <Stack width={920}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <Button size="sm" variant="primary" onClick={pushUpdate}>
            Simulate live update
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setProjects(initialProjects);
              setUpdates(initialUpdates);
            }}
          >
            Reset
          </Button>
        </div>
        <span className="cf-muted">{lastOpened}</span>
      </div>

      <AgentBoard
        title="Risk & Platform Operations"
        leads={sampleLeads}
        agents={sampleAgents}
        projects={projects}
        outputs={sampleOutputs}
        destinations={sampleDestinations}
        updates={updates}
        onOpen={handleOpen}
        onReview={(project) => {
          setProjects((prev) =>
            prev.map((p) => (p.id === project.id ? { ...p, needs: undefined } : p)),
          );
          setLastOpened(`Reviewed & approved: ${project.name}`);
        }}
      />
    </Stack>
  );
};
LiveOrganizationFlow.storyName = "5-Row Flow with Live Sparks & Review";

export const CompactThreeRows = () => (
  <Stack width={760}>
    <AgentBoard
      title="Active Workstreams"
      agents={sampleAgents.slice(0, 3)}
      projects={initialProjects}
      outputs={sampleOutputs}
      updates={initialUpdates}
    />
  </Stack>
);
CompactThreeRows.storyName = "Compact (Without Leads & Destinations)";
