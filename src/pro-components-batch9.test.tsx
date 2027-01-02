import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AgentGroup,
  AgentIsland,
  AgentMonitor,
  AgentTimeSplit,
  ComputerUse,
  ContextCompaction,
  DeepResearchProgress,
  LatencyRange,
  RepoMap,
  RunningNow,
  RunTransit,
  TokenBudget,
  ToolActivity,
  TooltipProvider,
} from "./index.js";

const axeOpts = { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } };

describe("AgentIsland (Pro)", () => {
  it("expands to show last-3 step well, triggers pause/stop, closes on Escape, and has no axe violations", async () => {
    const user = userEvent.setup();
    const onPause = vi.fn();
    const onStop = vi.fn();
    const { container } = render(
      <AgentIsland
        agent="Reconcile bot"
        status="running"
        kind="edit"
        progress={0.62}
        elapsedMs={18_000}
        steps={[
          { id: "1", kind: "think", label: "Planned batch", done: true },
          { id: "2", kind: "read", label: "Read bank lines", done: true },
          { id: "3", kind: "search", label: "Matched VAT codes", done: true },
          { id: "4", kind: "edit", label: "Posting journal draft", detail: "26/42" },
        ]}
        onPause={onPause}
        onStop={onStop}
      />,
    );

    expect(container.querySelector(".cf-island")).toHaveAttribute("data-step-kind", "edit");
    const toggle = screen.getByRole("button", { name: /Reconcile bot/i });
    await user.click(toggle);

    // Shows only the last 3 steps in the recessed well
    expect(screen.queryByText("Planned batch")).not.toBeInTheDocument();
    expect(screen.getByText("Read bank lines")).toBeInTheDocument();
    expect(screen.getByText("62%")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Pause" }));
    expect(onPause).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(toggle, { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("draws completion check when status is done", async () => {
    const { container } = render(<AgentIsland agent="Close bot" status="done" step="Completed" />);
    expect(container.querySelector(".cf-island-check-path")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);
  });
});

describe("RunningNow (Pro)", () => {
  const runs = [
    { id: "r1", title: "Close December", agent: "Finance", step: "Matching lines", progress: 0.25, elapsedMs: 12_000 },
    { id: "r2", title: "Draft replies", agent: "Support", step: "Sending", progress: 0.8, elapsedMs: 34_000 },
  ];

  it("renders inline card mode with pie progress rings, roving focus, and callbacks without axe violations", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onPauseToggle = vi.fn();
    const onOpenAll = vi.fn();
    const { container } = render(
      <RunningNow
        inline
        runs={runs}
        onSelect={onSelect}
        onPauseToggle={onPauseToggle}
        onOpenAll={onOpenAll}
      />,
    );

    expect(screen.getByText("2 active background runs")).toBeInTheDocument();
    expect(container.querySelectorAll(".cf-running-pie circle")).toHaveLength(4);
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    const list = screen.getByRole("list", { name: "Background runs" });
    const items = list.querySelectorAll("li");
    act(() => {
      items[0]!.focus();
    });
    fireEvent.keyDown(list, { key: "ArrowDown" });
    expect(items[1]).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Close December" }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "r1" }));

    await user.click(screen.getAllByRole("button", { name: "Pause" })[0]!);
    expect(onPauseToggle).toHaveBeenCalledWith("r1", true);

    await user.click(screen.getByRole("button", { name: "Open all" }));
    expect(onOpenAll).toHaveBeenCalledTimes(1);
  });
});

describe("RunTransit (Pro)", () => {
  it("renders flight-board origin/destination, progressbar, and agent rider without axe violations", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const { container } = render(
      <RunTransit
        subject="EU VAT export"
        from={{ code: "ERP", label: "SAP Ledger" }}
        to={{ code: "TAX", label: "AEAT Gateway" }}
        agent="Tax courier"
        status="running"
        progress={0.68}
        eta="1m left"
        onAction={onAction}
      />,
    );

    expect(screen.getByText("ERP")).toBeInTheDocument();
    expect(screen.getByText("TAX")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "68");
    expect(container.querySelector(".cf-rtransit-rider")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe("ComputerUse (Pro)", () => {
  it("renders browser chrome, gliding cursor, shimmering step, and takeover handoff without axe violations", async () => {
    const user = userEvent.setup();
    const onTakeOver = vi.fn();
    const onHandBack = vi.fn();
    const { container, rerender } = render(
      <ComputerUse
        agent="Portal runner"
        model="Computer-Pro"
        url="https://portal.example.com/invoices"
        controlledBy="agent"
        onTakeOver={onTakeOver}
        onHandBack={onHandBack}
        cursor={{ x: 55, y: 40, label: "Portal runner", clicking: true }}
        currentStep={{ kind: "click", label: "Clicking export button", target: "#export" }}
      />,
    );

    expect(screen.getByText("https://portal.example.com/invoices")).toBeInTheDocument();
    expect(container.querySelector(".cf-cuse-cursor")).toHaveAttribute("data-clicking", "true");
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Take over" }));
    expect(onTakeOver).toHaveBeenCalledTimes(1);

    rerender(
      <ComputerUse
        agent="Portal runner"
        url="https://portal.example.com/invoices"
        controlledBy="user"
        onTakeOver={onTakeOver}
        onHandBack={onHandBack}
        cursor={{ x: 55, y: 40 }}
      />,
    );
    expect(screen.getByText("Human control")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hand back" }));
    expect(onHandBack).toHaveBeenCalledTimes(1);
  });
});

describe("DeepResearchProgress (Pro)", () => {
  it("connects sources to report sections with SVG links and inspects pinned sources via keyboard", async () => {
    const { container } = render(
      <DeepResearchProgress
        question="Cross-border e-invoicing rules"
        sources={[
          { id: "s1", title: "ViDA directive", domain: "ec.europa.eu", status: "cited", sectionIds: ["sec1"], snippet: "Structured UBL required." },
          { id: "s2", title: "Peppol guide", domain: "peppol.org", status: "reading", sectionIds: ["sec2"] },
        ]}
        sections={[
          { id: "sec1", title: "Scope & dates", status: "done", words: 320, citations: 3 },
          { id: "sec2", title: "Technical format", status: "writing", words: 140, citations: 1 },
        ]}
      />,
    );

    expect(container.querySelectorAll(".cf-drp-link").length).toBeGreaterThanOrEqual(2);
    expect(container.querySelectorAll(".cf-drp-link-pulse").length).toBeGreaterThanOrEqual(1);
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    const sourceList = screen.getByRole("list", { name: "Research sources" });
    fireEvent.keyDown(sourceList, { key: "Enter" });
    expect(screen.getByText("Structured UBL required.")).toBeInTheDocument();

    fireEvent.keyDown(sourceList, { key: "Escape" });
    expect(screen.queryByText("Structured UBL required.")).not.toBeInTheDocument();
  });
});

describe("AgentGroup & AgentMonitor (Pro)", () => {
  it("renders AgentGroup maxLogos overflow badge and folds on Escape without axe violations", async () => {
    const { container } = render(
      <AgentGroup
        title="Close squad"
        defaultOpen
        maxLogos={2}
        lead={{ id: "l", name: "Lead agent", task: "Coordinates" }}
        agents={[
          { id: "a1", name: "VAT agent", status: "done" },
          { id: "a2", name: "Bank agent", status: "running", task: "Matching feed" },
        ]}
      />,
    );

    expect(screen.getByText("+1")).toBeInTheDocument();
    expect(screen.getByText("Lead agent and 2 helpers · 1 of 2 done")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    const foldBtn = screen.getByRole("button", { name: /Close squad/i });
    fireEvent.keyDown(foldBtn, { key: "Escape" });
    expect(foldBtn).toHaveAttribute("aria-expanded", "false");
  });

  it("renders AgentMonitor step timebars, collapsible header, and approval gate shortcuts without axe violations", async () => {
    const user = userEvent.setup();
    const onAllow = vi.fn();
    const onDecline = vi.fn();
    const { container } = render(
      <TooltipProvider>
        <AgentMonitor
          collapsible
          agent="Payments agent"
          status="waiting"
          steps={[
            { id: "1", label: "Checked supplier IBAN", durationMs: 8_000 },
            { id: "2", label: "Requesting wire approval", durationMs: 16_000 },
          ]}
          approval={{
            command: "wire.execute(4180)",
            reason: "New supplier beneficiary",
            onAllow,
            onDecline,
          }}
        />
      </TooltipProvider>,
    );

    expect(container.querySelectorAll(".cf-monitor-timebars > span")).toHaveLength(2);
    expect(screen.getByText("wire.execute(4180)")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    const card = container.querySelector("section.cf-monitor")!;
    fireEvent.keyDown(card, { key: "Enter" });
    expect(onAllow).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(card, { key: "Escape" });
    expect(onDecline).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Collapse Payments agent" }));
    expect(screen.getByRole("button", { name: "Expand Payments agent" })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Observability Pro suite", () => {
  let restoreMotion: (() => void) | undefined;

  beforeEach(() => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as typeof window.matchMedia;
    restoreMotion = () => {
      window.matchMedia = original;
    };
  });

  afterEach(() => {
    restoreMotion?.();
  });

  it("renders ContextCompaction segmented entries, rolling token count, and keyboard inspection without axe violations", async () => {
    const user = userEvent.setup();
    const onCompact = vi.fn();
    const { container } = render(
      <ContextCompaction
        limit={100_000}
        threshold={0.8}
        model="Sonnet 4.5"
        onCompact={onCompact}
        entries={[
          { id: "e1", kind: "system", label: "System prompt", tokens: 5_000 },
          { id: "e2", kind: "summary", label: "Compacted turns 1–10", tokens: 8_000, replacedCount: 10, savedTokens: 32_000 },
          { id: "e3", kind: "file", label: "ledger.csv", tokens: 22_000 },
        ]}
      />,
    );

    expect(screen.getAllByText("35,000 tok").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Saved 32,000 tok")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    const list = screen.getByRole("list", { name: "Context entries" });
    fireEvent.keyDown(list, { key: "ArrowDown" });
    fireEvent.keyDown(list, { key: "Enter" });
    expect(screen.getByText(/Replaced 10 older entries/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Compact now" }));
    expect(onCompact).toHaveBeenCalledTimes(1);
  });

  it("renders RepoMap treemap, conflict badge, agent filter pills, and keyboard navigation without axe violations", async () => {
    const user = userEvent.setup();
    const onSelectFile = vi.fn();
    const { container } = render(
      <RepoMap
        files={[
          { path: "src/billing/reconcile.ts", lines: 300, agent: "Finance bot", status: "editing", added: 24, removed: 6, conflictAgents: ["Finance bot", "Refactor bot"] },
          { path: "src/tax/vat.ts", lines: 180, agent: "Tax bot", status: "reading" },
        ]}
        onSelectFile={onSelectFile}
      />,
    );

    expect(screen.getByText("1 conflict")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    const taxBtn = screen.getByRole("button", { name: "Tax bot" });
    await user.click(taxBtn);
    expect(taxBtn).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelectorAll(".cf-rmap-tile[data-dim]")).toHaveLength(1);

    const treemap = screen.getByRole("group", { name: /Repository map treemap/i });
    fireEvent.keyDown(treemap, { key: "ArrowRight" });
    expect(screen.getByText(/Conflict between Finance bot & Refactor bot/)).toBeInTheDocument();
    fireEvent.keyDown(treemap, { key: "Enter" });
    expect(onSelectFile).toHaveBeenCalledWith(expect.objectContaining({ path: "src/billing/reconcile.ts" }));
  });

  it("renders AgentTimeSplit 60-tick strip with exact tick & percentage sum and focus-dim without axe violations", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <AgentTimeSplit workingMs={70_000} toolMs={35_000} waitingMs={25_000} idleMs={10_000} live />,
    );

    const ticks = container.querySelectorAll(".cf-tsplit-tick");
    expect(ticks).toHaveLength(60);
    expect(container.querySelector(".cf-tsplit-tick[data-live]")).toBeInTheDocument();

    const pctTexts = [...container.querySelectorAll(".cf-tsplit-pct")].map((el) => Number.parseInt(el.textContent ?? "0", 10));
    expect(pctTexts.reduce((a, b) => a + b, 0)).toBe(100);
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    await user.click(screen.getByRole("button", { name: /Working/i }));
    expect(container.querySelectorAll(".cf-tsplit-tick[data-dim]").length).toBeGreaterThan(0);
  });

  it("renders LatencyRange blood-pressure bars, pink SLA target overflow, keyboard inspection, and Table toggle", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <LatencyRange
        target={1500}
        points={[
          { label: "09:00", p50: 400, p95: 1200, runs: 110 },
          { label: "10:00", p50: 520, p95: 1950, runs: 145 },
        ]}
      />,
    );

    expect(container.querySelector(".cf-lrange-excess")).toBeInTheDocument();
    expect(screen.getByText("Over 1.5s target")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    const plot = screen.getByRole("group", { name: /Latency range, 2 buckets/i });
    fireEvent.keyDown(plot, { key: "Home" });
    await waitFor(() => expect(screen.getByText(/09:00 · 110 runs/)).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Table" }));
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);
  });

  it("renders TokenBudget per-run bars with pink excess caps and legacy gauge mode without axe violations", async () => {
    const { container, rerender } = render(
      <TokenBudget
        limit={40_000}
        runs={[
          { id: "r1", label: "#1", tokens: 28_000, model: "Haiku" },
          { id: "r2", label: "#2", tokens: 52_000, model: "Sonnet" },
        ]}
      />,
    );

    expect(screen.getByText("1 over limit")).toBeInTheDocument();
    expect(container.querySelector(".cf-tbudget-excess")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    const plot = screen.getByRole("group", { name: /Token budget, 2 runs/i });
    fireEvent.keyDown(plot, { key: "End" });
    expect(screen.getByText("#2 · Sonnet")).toBeInTheDocument();

    rerender(<TokenBudget used={84_000} budget={100_000} runsCount={12} />);
    expect(screen.getByText("84,000 / 100,000 (84%)")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);
  });

  it("renders ToolActivity colored dot matrix and supports 2D arrow-key inspection without axe violations", async () => {
    const { container } = render(
      <ToolActivity
        days={["Mon", "Tue", "Wed"]}
        tools={[
          { name: "search_ledger", counts: [10, 20, 30] },
          { name: "verify_vat", counts: [4, 8, 12] },
        ]}
      />,
    );

    expect(screen.getByText("84 total calls")).toBeInTheDocument();
    expect((await axe.run(container, axeOpts)).violations).toEqual([]);

    const grid = screen.getByRole("group", { name: /Tool activity dot matrix/i });
    fireEvent.keyDown(grid, { key: "ArrowDown" });
    fireEvent.keyDown(grid, { key: "ArrowLeft" });
    expect(screen.getByText("calls · verify_vat on Tue")).toBeInTheDocument();
  });
});
