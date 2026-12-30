import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import {
  AgentRecap,
  AgentTaskQueue,
  CostWaterfall,
  type CostStep,
  type RecapEvent,
  type TaskQueueJob,
} from "./index.js";

/* -------------------------------------------------------------------------- */
/*  AgentRecap                                                                */
/* -------------------------------------------------------------------------- */

const sampleRecapEvents: RecapEvent[] = [
  {
    id: "n1",
    at: "2026-03-10T02:00:00.000Z",
    kind: "needs",
    title: "Approve €450K limit for Nordisk Stål",
    detail: "DSCR improved to 2.1x.",
    action: "Approve",
    doneLabel: "Approved",
  },
  {
    id: "f1",
    at: "2026-03-10T03:30:00.000Z",
    kind: "failed",
    title: "Port registry verification failed",
    detail: "HTTP 503 timeout.",
  },
  {
    id: "d1",
    at: "2026-03-10T01:15:00.000Z",
    kind: "done",
    title: "Reconciled 38 DACH remittances",
  },
  {
    id: "d2",
    at: "2026-03-10T04:10:00.000Z",
    kind: "done",
    title: "Updated maritime sector weights",
  },
  {
    id: "d3",
    at: "2026-03-10T05:00:00.000Z",
    kind: "done",
    title: "Archived 19 expired endorsements",
  },
];

describe("AgentRecap", () => {
  it("groups events into three lanes, caps rendered cards via limit while preserving full lane counts", () => {
    const { container } = render(
      <AgentRecap
        title="Overnight recap"
        events={sampleRecapEvents}
        limit={2}
        replay={0}
      />,
    );

    expect(screen.getByRole("heading", { name: "Overnight recap" })).toBeInTheDocument();

    const doneLane = container.querySelector('.cf-recap-lane[data-kind="done"]') as HTMLElement;
    expect(doneLane).not.toBeNull();
    // Lane badge still counts all 3 done events even though limit={2}
    expect(within(doneLane).getByText("3")).toBeInTheDocument();
    expect(within(doneLane).getAllByRole("listitem")).toHaveLength(2);
    expect(within(doneLane).getByText("+1 more in done")).toBeInTheDocument();
  });

  it("handles async onAction promises, focuses Undo on completion, supports Redo, and reverts on rejection", async () => {
    const user = userEvent.setup();
    let resolveApprove!: () => void;
    const onAction = vi
      .fn<(ev: RecapEvent) => Promise<void>>()
      .mockImplementationOnce(
        () =>
          new Promise<void>((res) => {
            resolveApprove = res;
          }),
      )
      .mockRejectedValueOnce(new Error("Gateway down"));
    const onUndo = vi.fn();
    const onRedo = vi.fn();
    const onReview = vi.fn();

    render(
      <AgentRecap
        events={sampleRecapEvents}
        replay={0}
        onAction={onAction}
        onUndo={onUndo}
        onRedo={onRedo}
        onReview={onReview}
      />,
    );

    // Trigger Review
    const reviewBtns = screen.getAllByRole("button", { name: /^Review:/i });
    await user.click(reviewBtns[0]!);
    expect(onReview).toHaveBeenCalledWith(expect.objectContaining({ id: "n1" }));

    // Trigger async Approve on n1
    const approveBtn = screen.getByRole("button", {
      name: /Approve: Approve €450K limit for Nordisk Stål/i,
    });
    await user.click(approveBtn);
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ id: "n1" }));
    expect(approveBtn).toBeDisabled();
    expect(screen.getByText("Working…")).toBeInTheDocument();

    // Settle promise -> shows Approved tag and focuses Undo
    resolveApprove();
    const undoN1 = await screen.findByRole("button", {
      name: /Undo: Approve €450K limit for Nordisk Stål/i,
    });
    expect(screen.getByText("Approved")).toBeInTheDocument();
    await waitFor(() => expect(undoN1).toHaveFocus());

    // Undo -> Redo
    await user.click(undoN1);
    expect(onUndo).toHaveBeenCalledWith(expect.objectContaining({ id: "n1" }));
    const redoN1 = screen.getByRole("button", {
      name: /Redo: Approve €450K limit for Nordisk Stål/i,
    });
    await user.click(redoN1);
    expect(onRedo).toHaveBeenCalledWith(expect.objectContaining({ id: "n1" }));

    // Rejecting promise on Failed card restores Retry button
    const retryBtn = screen.getByRole("button", {
      name: /Retry: Port registry verification failed/i,
    });
    await user.click(retryBtn);
    await waitFor(() =>
      expect(
        screen.getByRole("button", {
          name: /Retry: Port registry verification failed/i,
        }),
      ).toBeEnabled(),
    );
  });

  it("passes axe accessibility audit", async () => {
    const { container } = render(
      <AgentRecap
        events={sampleRecapEvents}
        replay={0}
        onAction={() => {}}
        onUndo={() => {}}
        onReview={() => {}}
      />,
    );
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/*  AgentTaskQueue                                                            */
/* -------------------------------------------------------------------------- */

const sampleJobs: TaskQueueJob[] = [
  {
    id: "j1",
    title: "Parse FY25 financial statements",
    text: "Extract balance sheet and cash-flow notes.",
    eta: 45,
    tools: 4,
  },
  {
    id: "j2",
    title: "Screen beneficial owners",
    text: "Verify holding entities against sanctions lists.",
    eta: 30,
    tools: 2,
  },
  {
    id: "j3",
    title: "Run freight-rate stress test",
    text: "Simulate 180bps shock on DSCR.",
    eta: 50,
    tools: 3,
  },
];

describe("AgentTaskQueue", () => {
  it("renders closed card stack with hidden background layers, fans open, reorders, removes, and reports hold state", async () => {
    const user = userEvent.setup();
    const onJobsChange = vi.fn();
    const onHoldChange = vi.fn();

    const { rerender } = render(
      <AgentTaskQueue
        agent={{ id: "uw", name: "Credit Underwriter" }}
        jobs={sampleJobs}
        progress={0.45}
        elapsed={18}
        done={6}
        onJobsChange={onJobsChange}
        onHoldChange={onHoldChange}
      />,
    );

    expect(screen.getByRole("heading", { name: "Credit Underwriter" })).toBeInTheDocument();
    expect(screen.getByText("2 waiting")).toBeInTheDocument();
    expect(screen.getByText("Working now")).toBeInTheDocument();
    expect(screen.getByText("6 done today")).toBeInTheDocument();

    // Fan open via Show all button
    const showAllBtn = screen.getByRole("button", { name: "Show all" });
    expect(showAllBtn).toHaveAttribute("aria-expanded", "false");
    await user.click(showAllBtn);
    expect(screen.getByRole("button", { name: "Stack" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByText("Up next")).toBeInTheDocument();

    // Hovering open body pauses live transitions
    const list = screen.getByRole("list", { name: "Queue" });
    fireEvent.mouseEnter(list.parentElement!);
    expect(onHoldChange).toHaveBeenCalledWith(true);
    expect(screen.getByText("Paused while you look")).toBeInTheDocument();
    fireEvent.mouseLeave(list.parentElement!);
    expect(onHoldChange).toHaveBeenCalledWith(false);

    // Move index 2 ("Run freight-rate stress test") to run next (index 1)
    await user.click(
      screen.getByRole("button", { name: "Run next: Run freight-rate stress test" }),
    );
    expect(onJobsChange).toHaveBeenCalledWith([
      sampleJobs[0],
      sampleJobs[2],
      sampleJobs[1],
    ]);

    // Remove waiting job
    await user.click(
      screen.getByRole("button", { name: "Remove Screen beneficial owners" }),
    );
    expect(onJobsChange).toHaveBeenLastCalledWith([sampleJobs[0], sampleJobs[2]]);

    // Progress = 1 shows Done label
    rerender(
      <AgentTaskQueue
        agent={{ id: "uw", name: "Credit Underwriter" }}
        jobs={sampleJobs}
        progress={1}
        done={7}
      />,
    );
    expect(screen.getByText("Done")).toBeInTheDocument();
  });

  it("passes axe accessibility audit in both stack and open modes", async () => {
    const { container, rerender } = render(
      <AgentTaskQueue
        agent={{ id: "uw", name: "Credit Underwriter" }}
        jobs={sampleJobs}
        progress={0.5}
        onJobsChange={() => {}}
      />,
    );
    expect((await axe.run(container)).violations).toEqual([]);

    rerender(
      <AgentTaskQueue
        agent={{ id: "uw", name: "Credit Underwriter" }}
        jobs={sampleJobs}
        progress={0.5}
        open
        onJobsChange={() => {}}
      />,
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/*  CostWaterfall                                                             */
/* -------------------------------------------------------------------------- */

const longPrompt = Array.from(
  { length: 8 },
  (_, i) => `Schedule ${i + 1}: Consolidated audited figures and working capital bridge notes.`,
).join("\n");

const sampleWaterfallSteps: CostStep[] = [
  {
    id: "step-plan",
    name: "Plan workflow",
    kind: "llm",
    status: "done",
    model: "claude-sonnet-4",
    tokensIn: 2_000,
    tokensOut: 500,
    cost: 0.015,
    duration: 1_200,
    input: "Plan credit analysis.",
    output: "1. Parse PDF\n2. Compute ratios",
  },
  {
    id: "sub-fin",
    name: "Financials Sub-Agent",
    kind: "agent",
    status: "done",
    input: "Extract FY25 ratios.",
    output: "DSCR 2.1x.",
    children: [
      {
        id: "tool-ocr",
        name: "pdf.extract",
        kind: "tool",
        status: "done",
        tokensIn: 1_000,
        tokensOut: 3_000,
        cost: 0.01,
        duration: 1_800,
        input: '{ "file": "fy25.pdf" }',
        output: "Extracted 6 tables.",
      },
      {
        id: "llm-dearest",
        name: "Synthesize ratios",
        kind: "llm",
        status: "done",
        model: "claude-opus-4",
        tokensIn: 15_000,
        tokensOut: 2_500,
        cost: 0.085,
        duration: 4_500,
        input: longPrompt,
        output: "Net debt / EBITDA = 1.8x.",
      },
      {
        id: "tool-credit",
        name: "Prompt cache discount",
        kind: "tool",
        status: "done",
        cost: -0.01,
        duration: 20,
        output: "Cache hit credit.",
      },
    ],
  },
  {
    id: "tool-fail",
    name: "registry.lookup",
    kind: "tool",
    status: "failed",
    tokensIn: 200,
    tokensOut: 50,
    cost: 0.005,
    duration: 3_000,
    error: "HTTP 503 Service Unavailable",
  },
];

describe("CostWaterfall", () => {
  it("calculates branch rollups & negative credits, switches cost/tokens mode, and jumps to most expensive inside folded sub-agents", async () => {
    const user = userEvent.setup();
    const onModeChange = vi.fn();
    const onCollapsedChange = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <CostWaterfall
        title="Underwriting spend"
        task="Nordisk Stål AB"
        steps={sampleWaterfallSteps}
        defaultCollapsed={["sub-fin"]}
        onModeChange={onModeChange}
        onCollapsedChange={onCollapsedChange}
        onOpenChange={onOpenChange}
      />,
    );

    // Total cost = 0.015 + (0.01 + 0.085 - 0.01) + 0.005 = $0.105
    expect(screen.getByText("$0.105")).toBeInTheDocument();
    expect(screen.getByText("Failed")).toBeInTheDocument();

    // Initially sub-fin is folded, so only 3 top-level treeitems are visible
    expect(screen.getAllByRole("treeitem")).toHaveLength(3);

    // Clicking "Most expensive" unfolds sub-fin, opens llm-dearest, and focuses its row
    const dearestBtn = screen.getByRole("button", {
      name: /Most expensive:.*Synthesize ratios/i,
    });
    await user.click(dearestBtn);

    expect(onCollapsedChange).toHaveBeenCalledWith([]);
    expect(onOpenChange).toHaveBeenCalledWith(
      "llm-dearest",
      expect.objectContaining({ id: "llm-dearest" }),
    );
    expect(screen.getAllByRole("treeitem")).toHaveLength(6);

    const dearestRow = screen.getByRole("treeitem", { name: /Synthesize ratios/i });
    await waitFor(() => expect(dearestRow).toHaveFocus());

    // LLM details use Prompt / Response labels, and long prompt is keyboard scrollable (tabIndex=0)
    expect(screen.getByText("Prompt")).toBeInTheDocument();
    expect(screen.getByText("Response")).toBeInTheDocument();
    const scrollablePre = screen.getByLabelText("Synthesize ratios Prompt");
    expect(scrollablePre).toHaveAttribute("tabIndex", "0");

    // Pressing Escape inside the scrollable prompt closes details and returns focus to the row
    act(() => {
      scrollablePre.focus();
    });
    fireEvent.keyDown(scrollablePre, { key: "Escape" });
    expect(onOpenChange).toHaveBeenLastCalledWith(null, undefined);
    expect(dearestRow).toHaveFocus();

    // Switch metric to Tokens
    const tokensBtn = screen.getByRole("button", { name: "Tokens" });
    await user.click(tokensBtn);
    expect(onModeChange).toHaveBeenCalledWith("tokens");
    expect(tokensBtn).toHaveAttribute("aria-pressed", "true");
    // Total tokens = 2500 + 4000 + 17500 + 250 = 24,250 -> 24.3k tokens
    expect(screen.getByText("24.3k tokens")).toBeInTheDocument();
  });

  it("supports full ARIA tree keyboard navigation (ArrowUp/Down, Home/End, ArrowLeft/Right fold & parent hop, Enter/Esc)", () => {
    render(<CostWaterfall steps={sampleWaterfallSteps} />);

    const items = screen.getAllByRole("treeitem");
    expect(items).toHaveLength(6);
    // Only one row in tab order (roving tabindex)
    expect(items.filter((el) => el.tabIndex === 0)).toHaveLength(1);

    // Focus first row -> ArrowDown to sub-fin
    act(() => {
      items[0]!.focus();
    });
    fireEvent.keyDown(items[0]!, { key: "ArrowDown" });
    const subFinRow = screen.getByRole("treeitem", { name: /Financials Sub-Agent/i });
    expect(subFinRow).toHaveFocus();

    // ArrowRight on open sub-agent moves to its first child (pdf.extract)
    fireEvent.keyDown(subFinRow, { key: "ArrowRight" });
    const ocrRow = screen.getByRole("treeitem", { name: /pdf\.extract/i });
    expect(ocrRow).toHaveFocus();

    // ArrowLeft on child moves back to parent sub-agent
    fireEvent.keyDown(ocrRow, { key: "ArrowLeft" });
    expect(subFinRow).toHaveFocus();

    // ArrowLeft on open sub-agent folds it
    fireEvent.keyDown(subFinRow, { key: "ArrowLeft" });
    expect(subFinRow).toHaveAttribute("aria-expanded", "false");
    expect(screen.getAllByRole("treeitem")).toHaveLength(3);

    // ArrowRight on folded sub-agent unfolds it
    fireEvent.keyDown(subFinRow, { key: "ArrowRight" });
    expect(subFinRow).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("treeitem")).toHaveLength(6);

    // End jumps to failed tool row; Enter opens Error details
    fireEvent.keyDown(subFinRow, { key: "End" });
    const failRow = screen.getByRole("treeitem", { name: /registry\.lookup/i });
    expect(failRow).toHaveFocus();
    fireEvent.keyDown(failRow, { key: "Enter" });
    expect(screen.getByText("HTTP 503 Service Unavailable")).toBeInTheDocument();

    // Home jumps back to first row
    fireEvent.keyDown(failRow, { key: "Home" });
    expect(screen.getByRole("treeitem", { name: /Plan workflow/i })).toHaveFocus();
  });

  it("passes axe accessibility audit with open scrollable details", async () => {
    const { container } = render(
      <CostWaterfall
        steps={sampleWaterfallSteps}
        defaultOpenId="llm-dearest"
      />,
    );
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
