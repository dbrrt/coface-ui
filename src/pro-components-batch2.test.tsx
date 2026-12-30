import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import {
  AgentFleet,
  AgentRouter,
  AgentWorkbench,
  type FleetAgent,
  type RouterAgent,
  type RouterRequest,
  type WorkbenchFile,
  type WorkbenchStep,
  type WorkbenchTool,
} from "./index.js";

/* -------------------------------------------------------------------------- */
/*  AgentFleet                                                                */
/* -------------------------------------------------------------------------- */

const sampleFleet: FleetAgent[] = [
  {
    id: "main-1",
    name: "Credit Lead",
    status: "running",
    task: "Underwrite Nordic steel facility",
    model: "claude-sonnet-4",
    cost: 0.25,
    started: 1_000_000,
    tools: ["registry.lookup", "risk.score"],
    children: [
      {
        id: "sub-1",
        name: "Financial Parser",
        status: "done",
        task: "Parse FY25 balance sheet",
        cost: 0.1,
        steps: [
          { id: "st-1", title: "Extract PDF tables", status: "done", took: 1200 },
        ],
      },
      {
        id: "sub-2",
        name: "Sanctions Screener",
        status: "waiting",
        ask: "Approve €12 registry pull?",
        cost: 0.15,
        steps: [
          { id: "st-2", title: "Check primary entity", status: "done", took: "0.8s" },
        ],
      },
    ],
  },
  {
    id: "main-2",
    name: "Claims Lead",
    status: "failed",
    task: "Validate Iberia invoice batch",
    cost: 0.08,
    children: [
      {
        id: "sub-3",
        name: "Customs Fetcher",
        status: "failed",
        error: "Portal HTTP 503",
        cost: 0.04,
      },
    ],
  },
  {
    id: "main-3",
    name: "Solo Drafter",
    status: "queued",
    task: "Prepare renewal schedule",
    cost: 0,
  },
];

describe("AgentFleet", () => {
  it("rolls up branch & fleet totals, switches open sub-agent trees, and handles empty branches", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const onSelect = vi.fn();

    render(
      <AgentFleet
        title="Risk Fleet"
        agents={sampleFleet}
        now={1_045_000}
        onOpenChange={onOpenChange}
        onSelect={onSelect}
      />,
    );

    // Total agents: 3 main + 3 sub = 6 agents; total cost: 0.25+0.10+0.15 + 0.08+0.04 = $0.62
    expect(screen.getByText("6 agents")).toBeInTheDocument();
    expect(screen.getByText("$0.62")).toBeInTheDocument();

    // First main agent is expanded by default, showing rolled-up branch cost $0.50
    const leadBtn = screen.getByRole("button", { name: /Credit Lead, Running/i });
    expect(leadBtn).toHaveAttribute("aria-expanded", "true");
    expect(leadBtn).toHaveTextContent("$0.50");

    const tree = screen.getByRole("tree", { name: "Sub-agents of Credit Lead" });
    expect(within(tree).getByRole("treeitem", { name: /Financial Parser/i })).toBeInTheDocument();
    expect(within(tree).getByRole("treeitem", { name: /Sanctions Screener/i })).toBeInTheDocument();

    // Switch to Solo Drafter (no sub-agents)
    const soloBtn = screen.getByRole("button", { name: /Solo Drafter, Queued/i });
    await user.click(soloBtn);
    expect(onSelect).toHaveBeenCalledWith(sampleFleet[2]);
    expect(onOpenChange).toHaveBeenCalledWith("main-3");
    expect(screen.getByText("Solo Drafter has no sub-agents yet.")).toBeInTheDocument();
  });

  it("opens sub-agent task & resolution dialog, supports Approve/Retry via onResolve, and restores focus on Escape", async () => {
    const user = userEvent.setup();
    const onResolve = vi.fn();

    render(
      <AgentFleet
        agents={sampleFleet}
        onResolve={onResolve}
      />,
    );

    const waitingSub = screen.getByRole("treeitem", { name: /Sanctions Screener, Needs you/i });
    await user.click(waitingSub);

    const dialog = screen.getByRole("dialog", { name: "Tasks of Sanctions Screener" });
    expect(within(dialog).getByText("Approve €12 registry pull?")).toBeInTheDocument();
    expect(within(dialog).getByText("Check primary entity")).toBeInTheDocument();

    // Escape closes dialog and restores focus to the treeitem
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(waitingSub).toHaveFocus());

    // Reopen and press Approve
    await user.click(waitingSub);
    const approveBtn = screen.getByRole("button", { name: "Approve" });
    await user.click(approveBtn);
    expect(onResolve).toHaveBeenCalledWith(sampleFleet[0]!.children![1], "approve");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("supports keyboard navigation and announces fleet total updates with zero axe violations", async () => {
    const { container, rerender } = render(<AgentFleet agents={sampleFleet} />);

    const leadBtn = screen.getByRole("button", { name: /Credit Lead, Running/i });
    const claimsBtn = screen.getByRole("button", { name: /Claims Lead, Failed/i });
    leadBtn.focus();
    fireEvent.keyDown(leadBtn, { key: "ArrowDown" });
    expect(claimsBtn).toHaveFocus();

    // Update fleet totals to verify polite announcement
    const updated: FleetAgent[] = [
      { ...sampleFleet[0]!, cost: 0.45 },
      sampleFleet[1]!,
      sampleFleet[2]!,
    ];
    rerender(<AgentFleet agents={updated} />);
    expect(screen.getByRole("status")).toHaveTextContent(/Fleet updated: 6 agents/i);

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/*  AgentRouter                                                               */
/* -------------------------------------------------------------------------- */

const routerNode: RouterAgent = {
  id: "router-1",
  name: "Triage Router",
  model: "claude-haiku-4",
};

const routerTargets: RouterAgent[] = [
  { id: "billing", name: "Billing", model: "claude-sonnet-4" },
  { id: "tech", name: "Tech Support", model: "gpt-4.1" },
  { id: "human", name: "Risk Desk", human: true },
];

const routerRequests: RouterRequest[] = [
  {
    id: "r1",
    title: "Refund for order #4821",
    from: "maria@northwind.io",
    channel: "email",
    status: "routed",
    to: "billing",
    confidence: 0.94,
    scores: { billing: 0.94, tech: 0.05, human: 0.08 },
    reason: "Matches invoice refund pattern.",
    tags: ["Refund", { label: "SEPA", color: "#0b63c4" }],
  },
  {
    id: "r2",
    title: "Disputed cross-border insolvency",
    from: "counsel@iberia.es",
    channel: "ticket",
    status: "escalated",
    to: "human",
    confidence: 0.39,
    reason: "Low confidence on contested jurisdiction.",
  },
  {
    id: "r3",
    title: "Webhook 401 after secret rotation",
    from: "ops@acme.dev",
    channel: "slack",
    status: "routing",
    confidence: 0.88,
  },
];

describe("AgentRouter", () => {
  it("renders descriptive accessible request cards, opens routing explanation dialog, and supports onReroute", async () => {
    const user = userEvent.setup();
    const onReroute = vi.fn();
    const onSelect = vi.fn();

    render(
      <AgentRouter
        router={routerNode}
        agents={routerTargets}
        requests={routerRequests}
        onReroute={onReroute}
        onSelect={onSelect}
      />,
    );

    const refundCard = screen.getByRole("button", {
      name: /Refund for order #4821, from maria@northwind.io: Routed, to Billing, 94% sure/i,
    });
    await user.click(refundCard);
    expect(onSelect).toHaveBeenCalledWith(routerRequests[0]);

    const dialog = screen.getByRole("dialog", {
      name: /Routing details for Refund for order #4821/i,
    });
    expect(within(dialog).getByText("Matches invoice refund pattern.")).toBeInTheDocument();

    // Reroute to Tech Support
    const techBtn = within(dialog).getByRole("button", { name: /Tech Support/i });
    await user.click(techBtn);
    expect(onReroute).toHaveBeenCalledWith(routerRequests[0], "tech");

    // Escape closes dialog and restores focus
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(refundCard).toHaveFocus());
  });

  it("isolates requests by selected agent, enforces max cap in columns layout, and passes axe", async () => {
    const user = userEvent.setup();
    const manyRequests: RouterRequest[] = [
      ...routerRequests,
      { id: "r4", title: "Invoice PDF typo", status: "new" },
      { id: "r5", title: "VAT ID update", status: "new" },
    ];

    const { container, rerender } = render(
      <AgentRouter
        layout="columns"
        max={3}
        router={routerNode}
        agents={routerTargets}
        requests={manyRequests}
      />,
    );

    // Only 3 shown initially + "+2 more" button
    expect(screen.queryByRole("button", { name: /VAT ID update/i })).not.toBeInTheDocument();
    const moreBtn = screen.getByRole("button", { name: "+2 more" });
    await user.click(moreBtn);
    expect(screen.getByRole("button", { name: /VAT ID update/i })).toBeInTheDocument();

    // Click Billing agent to isolate its requests
    const billingAgentBtn = screen.getByRole("button", { name: /Billing, claude-sonnet-4, 1 request/i });
    await user.click(billingAgentBtn);
    expect(billingAgentBtn).toHaveAttribute("aria-pressed", "true");

    const webhookCard = screen.getByRole("button", { name: /Webhook 401 after secret rotation/i });
    expect(webhookCard).toHaveAttribute("data-dimmed", "true");

    // Escape clears agent isolation
    fireEvent.keyDown(billingAgentBtn, { key: "Escape" });
    expect(billingAgentBtn).toHaveAttribute("aria-pressed", "false");

    // Announce routing completion when r3 transitions to routed
    const nextRequests = manyRequests.map((r) =>
      r.id === "r3" ? { ...r, status: "routed" as const, to: "tech" } : r,
    );
    rerender(
      <AgentRouter
        layout="columns"
        max={3}
        router={routerNode}
        agents={routerTargets}
        requests={nextRequests}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      /Webhook 401 after secret rotation routed to Tech Support/i,
    );

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/*  AgentWorkbench                                                            */
/* -------------------------------------------------------------------------- */

const wbFiles: WorkbenchFile[] = [
  { id: "f1", name: "Audit_2025.pdf", meta: "1.2 MB", details: [{ label: "Pages", value: "28" }] },
  { id: "f2", name: "Aging.xlsx", meta: "92 KB" },
  { id: "f3", name: "Covenants.docx", meta: "44 KB" },
  { id: "f4", name: "Guarantee.pdf", meta: "310 KB" },
  { id: "f5", name: "Registry_Extract.pdf", meta: "68 KB" },
];

const wbTools: WorkbenchTool[] = [
  { id: "t1", name: "KYB Registry", scope: "Read-only · SE", last: "Checked directors", when: "12s ago" },
  { id: "t2", name: "Credit Ledger", scope: "Read · Exposure" },
  { id: "t3", name: "Memo Writer", scope: "Draft · Committee" },
  { id: "t4", name: "Slack Notify", scope: "Post · #credit-desk" },
  { id: "t5", name: "Archive Vault", scope: "Write · Compliance" },
];

const wbSteps: WorkbenchStep[] = [
  { id: "s1", text: "Verified corporate registration", at: "t1" },
  { id: "s2", text: "Checked current group utilization", at: "t2" },
  { id: "s3", text: " pulled historical loss ratio", at: "t2" },
  { id: "s4", text: "Reading FY25 cash-flow statement", at: "f1", running: true },
];

describe("AgentWorkbench", () => {
  it("shows latest 3 steps newest-on-top, caps files & tools at 4 + summary counts, and opens one info card at a time", async () => {
    const user = userEvent.setup();

    render(
      <AgentWorkbench
        title="Request Workbench"
        user={{
          name: "Astrid Lindqvist",
          message: "Review Nordisk Stål financials and draft a €1.1M limit memo.",
          photo: "https://invalid.example/broken.jpg",
        }}
        agent={{
          id: "analyst",
          name: "Underwriting Analyst",
          subtitle: "claude-sonnet-4",
          details: [{ label: "Region", value: "Nordics" }],
        }}
        files={wbFiles}
        tools={wbTools}
        steps={wbSteps}
        reading="f1"
      />,
    );

    // Broken photo falls back gracefully to person mark
    const img = document.querySelector("img.cf-wb-photo");
    if (img) fireEvent.error(img);
    expect(document.querySelector(".cf-wb-mark[data-person='true']")).toBeInTheDocument();

    // Work area shows latest 3 steps (s4, s3, s2) newest on top; s1 is scrolled out of the 3-row window
    const stepList = screen.getByRole("list", { name: /Recent steps of Underwriting Analyst/i });
    const items = within(stepList).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Reading FY25 cash-flow statement");
    expect(within(stepList).queryByText("Verified corporate registration")).not.toBeInTheDocument();

    // 4 files + "+1 more", 4 tools + "+1 more tool"
    expect(screen.getByRole("button", { name: "+1 more files details" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+1 more tools details" })).toBeInTheDocument();

    // Active file f1 is marked as Reading
    const fileBtn = screen.getByRole("button", { name: "Audit_2025.pdf details" });
    expect(fileBtn).toHaveAttribute("data-reading", "true");

    // Open file info card, then switch to tool info card (only one open at a time)
    await user.click(fileBtn);
    expect(screen.getByRole("region", { name: "Audit_2025.pdf details" })).toBeInTheDocument();

    const toolBtn = screen.getByRole("button", { name: "KYB Registry details" });
    await user.click(toolBtn);
    expect(screen.queryByRole("region", { name: "Audit_2025.pdf details" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "KYB Registry details" })).toBeInTheDocument();

    // Escape closes info card and restores focus to tool button
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "KYB Registry details" })).not.toBeInTheDocument();
    await waitFor(() => expect(toolBtn).toHaveFocus());
  });

  it("announces new steps, handles empty/done states cleanly, and passes axe", async () => {
    const { container, rerender } = render(
      <AgentWorkbench
        user={{ name: "Ryan", message: "Prepare summary." }}
        agent={{ id: "a1", name: "Helper" }}
        tools={[{ id: "t1", name: "Mailer" }]}
        steps={[]}
      />,
    );

    expect(screen.getByText("Waiting for a request")).toBeInTheDocument();
    expect(screen.getByText("Nothing yet")).toBeInTheDocument();

    // Add a running step targeting Mailer
    rerender(
      <AgentWorkbench
        user={{ name: "Ryan", message: "Prepare summary." }}
        agent={{ id: "a1", name: "Helper" }}
        tools={[{ id: "t1", name: "Mailer" }]}
        steps={[{ id: "st-new", text: "Drafting summary email", at: "t1", running: true }]}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Helper: Drafting summary email");
    expect(screen.getByText("Calling")).toBeInTheDocument();

    // Finish run
    rerender(
      <AgentWorkbench
        user={{ name: "Ryan", message: "Prepare summary." }}
        agent={{ id: "a1", name: "Helper" }}
        tools={[{ id: "t1", name: "Mailer" }]}
        steps={[{ id: "st-new", text: "Drafting summary email", at: "t1", running: true }]}
        done
      />,
    );
    expect(screen.getByText("Done")).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
