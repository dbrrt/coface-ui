import { useState } from "react";
import {
  AgentRouter,
  Button,
  type RouterAgent,
  type RouterRequest,
} from "../index.js";
import { Row, Stack } from "./frame.js";

export default { title: "Agent Router" };

const routerNode: RouterAgent = {
  id: "intake-router",
  name: "Intake Triage Router",
  model: "claude-haiku-4",
};

const targetAgents: RouterAgent[] = [
  {
    id: "billing",
    name: "Billing & Invoices",
    model: "claude-sonnet-4",
    activity: "Reconciling credit notes & VAT refunds",
  },
  {
    id: "underwriting",
    name: "Limit Underwriter",
    model: "gpt-4.1",
    activity: "Evaluating buyer credit limit uplifts",
  },
  {
    id: "tech",
    name: "API Support",
    model: "claude-sonnet-4",
    activity: "Webhook signature & OAuth troubleshooting",
  },
  {
    id: "human-desk",
    name: "Senior Risk Desk",
    human: true,
    activity: "Disputed claims & cross-border exceptions",
  },
];

const initialRequests: RouterRequest[] = [
  {
    id: "req-1",
    title: "Urgent €450k buyer limit uplift for Nordisk Stål",
    from: "lars.holm@nordiskstal.se",
    channel: "email",
    status: "routing",
    confidence: 0.91,
    scores: {
      underwriting: 0.91,
      billing: 0.08,
      tech: 0.02,
      "human-desk": 0.19,
    },
    reason: "Request cites audited Q1 turnover and asks for a temporary credit limit increase.",
    tags: [{ label: "VIP", color: "#7c3aed" }, "Nordics"],
  },
  {
    id: "req-2",
    title: "Refund for duplicate invoice #INV-4821",
    from: "maria@northwind.io",
    channel: "ticket",
    status: "routed",
    to: "billing",
    confidence: 0.96,
    scores: {
      billing: 0.96,
      underwriting: 0.04,
      tech: 0.03,
      "human-desk": 0.05,
    },
    reason: "Clear duplicate SEPA debit reference matching billing ledger #INV-4821.",
    tags: ["SEPA", "Refund"],
  },
  {
    id: "req-3",
    title: "Contested insolvency filing & force majeure clause",
    from: "legal@iberian-freight.es",
    channel: "email",
    status: "escalated",
    to: "human-desk",
    confidence: 0.42,
    scores: {
      "human-desk": 0.84,
      underwriting: 0.42,
      billing: 0.12,
      tech: 0.01,
    },
    reason: "Low automated certainty (42%) on contested insolvency jurisdiction; escalated to Senior Risk Desk.",
    tags: [{ label: "Legal", color: "#d97706" }, "Escalated"],
  },
  {
    id: "req-4",
    title: "Webhook HMAC verification failing after key rotation",
    from: "devops@krono-erp.de",
    channel: "slack",
    status: "routed",
    to: "tech",
    confidence: 0.93,
    scores: {
      tech: 0.93,
      billing: 0.02,
      underwriting: 0.01,
      "human-desk": 0.08,
    },
    reason: "Contains X-Signature header mismatch logs from v2 webhook endpoint.",
    tags: ["Webhooks"],
  },
];

export function LanesDispatch() {
  const [requests, setRequests] = useState<RouterRequest[]>(initialRequests);

  const finishRoutingTop = () => {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === "req-1" && r.status === "routing"
          ? { ...r, status: "routed", to: "underwriting" }
          : r,
      ),
    );
  };

  return (
    <Stack width={940}>
      <Row>
        <Button size="sm" variant="secondary" onClick={finishRoutingTop}>
          Complete active dispatch
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setRequests(initialRequests)}
        >
          Reset
        </Button>
      </Row>

      <AgentRouter
        title="Inbound Request Router"
        layout="lanes"
        router={routerNode}
        agents={targetAgents}
        requests={requests}
        onReroute={(req, agentId) => {
          const target = targetAgents.find((a) => a.id === agentId);
          setRequests((prev) =>
            prev.map((r) =>
              r.id === req.id
                ? {
                    ...r,
                    to: agentId,
                    status: target?.human ? "escalated" : "routed",
                  }
                : r,
            ),
          );
        }}
      />
    </Stack>
  );
}

export function ColumnsLayout() {
  const [requests, setRequests] = useState<RouterRequest[]>(initialRequests);

  return (
    <Stack width={940}>
      <AgentRouter
        title="Request Router (Columns)"
        layout="columns"
        router={routerNode}
        agents={targetAgents}
        requests={requests}
        max={3}
        onReroute={(req, agentId) => {
          const target = targetAgents.find((a) => a.id === agentId);
          setRequests((prev) =>
            prev.map((r) =>
              r.id === req.id
                ? {
                    ...r,
                    to: agentId,
                    status: target?.human ? "escalated" : "routed",
                  }
                : r,
            ),
          );
        }}
      />
    </Stack>
  );
}
