import { useState } from "react";
import {
  AgentFleet,
  type FleetAgent,
  type FleetResolveAction,
} from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Agent Fleet" };

const baseStart = Date.now() - 142_000;

const initialFleet: FleetAgent[] = [
  {
    id: "underwriter",
    name: "Credit Underwriter",
    status: "running",
    task: "Assess €1.4M Nordic trade credit facility & covenant risk",
    model: "claude-sonnet-4",
    color: "#0b63c4",
    cost: 0.24,
    started: baseStart,
    tools: ["registry.lookup", "financials.parse", "risk.score"],
    children: [
      {
        id: "fin-parser",
        name: "Financials Parser",
        status: "done",
        task: "Extract FY23–FY25 audited statements & cash-flow ratios",
        model: "claude-haiku-4",
        cost: 0.09,
        started: baseStart + 4_000,
        ended: baseStart + 46_000,
        tools: ["pdf.ocr", "ratio.calc"],
        steps: [
          { id: "s1", title: "Parse consolidated balance sheet", status: "done", tool: "pdf.ocr", took: 1800 },
          { id: "s2", title: "Compute net-debt / EBITDA trajectory", status: "done", tool: "ratio.calc", took: 940 },
        ],
      },
      {
        id: "sanctions-check",
        name: "Sanctions & UBO Screener",
        status: "waiting",
        task: "Verify ultimate beneficial ownership across 3 holding entities",
        ask: "Approve external registry pull (€12 fee) for Åland Maritime Holding AB?",
        model: "gpt-4.1",
        cost: 0.14,
        started: baseStart + 18_000,
        tools: ["kyb.registry", "ofac.screen"],
        steps: [
          { id: "s3", title: "Screen primary borrower & directors", status: "done", tool: "ofac.screen", took: 1200 },
          { id: "s4", title: "Fetch parent holding extract", status: "running", tool: "kyb.registry" },
        ],
      },
      {
        id: "macro-model",
        name: "Sector Stress Runner",
        status: "running",
        task: "Simulate 180bps freight-rate shock against DSCR floor",
        model: "claude-sonnet-4",
        cost: 0.18,
        started: baseStart + 52_000,
        tools: ["monte.carlo"],
        steps: [
          { id: "s5", title: "Load Baltic Dry historical volatility", status: "done", took: 650 },
          { id: "s6", title: "Run 5,000 covenant breach trajectories", status: "running", tool: "monte.carlo" },
        ],
      },
    ],
  },
  {
    id: "claims",
    name: "Claims Triage Lead",
    status: "running",
    task: "Validate 4 late-payment notifications for Iberia portfolio",
    model: "gpt-4.1",
    color: "#7c3aed",
    cost: 0.19,
    started: baseStart + 25_000,
    tools: ["erp.invoices", "policy.terms"],
    children: [
      {
        id: "inv-match",
        name: "Invoice Reconciler",
        status: "failed",
        task: "Match customs bill-of-lading #ES-8841 against policy annex",
        error: "Customs portal returned HTTP 503 after 3 retries.",
        model: "claude-haiku-4",
        cost: 0.05,
        started: baseStart + 30_000,
        ended: baseStart + 74_000,
        tools: ["customs.fetch"],
      },
      {
        id: "coverage-eval",
        name: "Policy Coverage Checker",
        status: "queued",
        task: "Confirm 60-day grace window & deductible tier",
        model: "gpt-4.1-mini",
        cost: 0,
      },
    ],
  },
  {
    id: "renewal",
    name: "Policy Renewal Drafter",
    status: "done",
    task: "Prepare Q3 endorsement packet for DACH manufacturing accounts",
    model: "claude-sonnet-4",
    color: "#0d9488",
    cost: 0.31,
    started: baseStart - 120_000,
    ended: baseStart - 15_000,
    children: [
      {
        id: "pdf-writer",
        name: "Schedule Assembler",
        status: "done",
        task: "Generate bilingual endorsement PDFs",
        cost: 0.11,
        started: baseStart - 90_000,
        ended: baseStart - 15_000,
      },
    ],
  },
];

function patchSubAgent(
  list: FleetAgent[],
  targetId: string,
  action: FleetResolveAction,
): FleetAgent[] {
  const nextStatus =
    action === "approve" || action === "retry"
      ? "running"
      : action === "reject" || action === "dismiss"
        ? "stopped"
        : "running";

  const visit = (nodes: FleetAgent[]): FleetAgent[] =>
    nodes.map((n) => {
      if (n.id === targetId) {
        return {
          ...n,
          status: nextStatus,
          ask: undefined,
          error: undefined,
        };
      }
      return n.children ? { ...n, children: visit(n.children) } : n;
    });

  return visit(list);
}

export function InteractiveFleet() {
  const [fleet, setFleet] = useState<FleetAgent[]>(initialFleet);

  return (
    <Stack width={920}>
      <AgentFleet
        title="Portfolio Agent Fleet"
        agents={fleet}
        onResolve={(sub, action) =>
          setFleet((prev) => patchSubAgent(prev, sub.id, action))
        }
      />
    </Stack>
  );
}

export function NarrowStackedFleet() {
  return (
    <Stack width={440}>
      <AgentFleet
        title="Compact Fleet"
        agents={initialFleet}
        defaultOpen="claims"
      />
    </Stack>
  );
}
