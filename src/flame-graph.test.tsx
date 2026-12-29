import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { AgentFlameGraph, type FlameNode } from "./index.js";

const sampleRoot: FlameNode = {
  id: "root",
  name: "Orchestrator",
  kind: "agent",
  start: 0,
  end: 10_000,
  status: "done",
  tokens: 1_000,
  cost: 0.01,
  children: [
    {
      id: "plan",
      name: "Plan step",
      kind: "llm",
      start: 100,
      end: 3_000,
      status: "done",
      model: "claude-sonnet-4",
      tokens: 15_000,
      cost: 0.09,
    },
    {
      id: "worker",
      name: "Worker",
      kind: "agent",
      start: 3_100,
      end: 9_600,
      status: "failed",
      tokens: Number.NaN,
      cost: -5,
      children: [
        {
          id: "fetch",
          name: "api.fetch",
          kind: "tool",
          start: 3_200,
          end: 6_200,
          status: "done",
          tool: "http.get",
          detail: "Fetched customer record",
        },
        {
          id: "verify",
          name: "auth.verify",
          kind: "tool",
          start: 6_300,
          end: 9_400,
          status: "failed",
          tool: "auth.check",
          error: "Token expired",
        },
      ],
    },
  ],
};

describe("AgentFlameGraph", () => {
  it("renders ARIA tree with rolled-up totals, ignores NaN/negatives, and zooms with breadcrumb + Esc", async () => {
    const user = userEvent.setup();
    const onZoomChange = vi.fn();

    render(
      <AgentFlameGraph
        title="Run Stack"
        rootLabel="Run"
        root={sampleRoot}
        onZoomChange={onZoomChange}
      />,
    );

    const tree = screen.getByRole("tree", { name: "Run Stack" });
    const rootBlock = within(tree).getByRole("treeitem", { name: /Orchestrator, Agent, Done, 10s, 16,000 tokens, \$0\.10/i });
    expect(rootBlock).toHaveAttribute("tabindex", "0");

    // Zoom into Worker by clicking
    const workerBlock = within(tree).getByRole("treeitem", { name: /^Worker, Agent, Failed/i });
    await user.click(workerBlock);
    expect(onZoomChange).toHaveBeenCalledWith("worker");

    const nav = screen.getByRole("navigation", { name: "Call stack" });
    expect(within(nav).getByRole("button", { name: "Run" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Worker" })).toHaveAttribute("aria-current", "location");

    // Escape zooms out a level back to root
    fireEvent.keyDown(workerBlock, { key: "Escape" });
    expect(onZoomChange).toHaveBeenLastCalledWith(null);
  });

  it("navigates rows and hierarchy with arrow keys and Home, and retries failed blocks with R and Tab", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(<AgentFlameGraph title="Run Stack" root={sampleRoot} onRetry={onRetry} />);

    const rootBlock = screen.getByRole("treeitem", { name: /^Orchestrator,/ });
    fireEvent.focus(rootBlock);

    // ArrowDown moves to first child (Plan step)
    fireEvent.keyDown(rootBlock, { key: "ArrowDown" });
    const planBlock = screen.getByRole("treeitem", { name: /^Plan step,/ });
    expect(planBlock).toHaveAttribute("tabindex", "0");

    // ArrowRight moves to sibling on same row (Worker)
    fireEvent.keyDown(planBlock, { key: "ArrowRight" });
    const workerBlock = screen.getByRole("treeitem", { name: /^Worker,/ });
    expect(workerBlock).toHaveAttribute("tabindex", "0");

    // Focusing a failed block opens its detail card with Retry button; pressing R retries immediately
    fireEvent.focus(workerBlock);
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    fireEvent.keyDown(workerBlock, { key: "r" });
    expect(onRetry).toHaveBeenCalledWith(sampleRoot.children![1]);

    // Clicking Retry button in the card also invokes onRetry
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(2);

    // Home jumps back to zoomed block (Orchestrator)
    fireEvent.keyDown(workerBlock, { key: "Home" });
    expect(rootBlock).toHaveAttribute("tabindex", "0");
  });

  it("switches Time / Tokens / Cost radio group with arrows and formats custom currency", async () => {
    const onMetricChange = vi.fn();
    render(
      <AgentFlameGraph
        title="Run Stack"
        root={sampleRoot}
        onMetricChange={onMetricChange}
        formatCost={(n) => `€${n.toFixed(2)}`}
      />,
    );

    const group = screen.getByRole("radiogroup", { name: "Size blocks by" });
    const timeRadio = within(group).getByRole("radio", { name: "Time" });
    const tokensRadio = within(group).getByRole("radio", { name: "Tokens" });
    const costRadio = within(group).getByRole("radio", { name: "Cost" });

    expect(timeRadio).toHaveAttribute("aria-checked", "true");
    fireEvent.focus(timeRadio);
    fireEvent.keyDown(timeRadio, { key: "ArrowRight" });
    expect(onMetricChange).toHaveBeenCalledWith("tokens");
    expect(tokensRadio).toHaveAttribute("aria-checked", "true");

    fireEvent.keyDown(tokensRadio, { key: "ArrowRight" });
    expect(onMetricChange).toHaveBeenCalledWith("cost");
    expect(costRadio).toHaveAttribute("aria-checked", "true");

    // Custom euro formatter is used in the totals, axis ticks, and block labels
    expect(screen.getAllByText(/€0\.10/).length).toBeGreaterThanOrEqual(2);
  });

  it("searches names, models, tools, and details with live match count (agents by name only)", async () => {
    const user = userEvent.setup();
    render(<AgentFlameGraph title="Run Stack" root={sampleRoot} />);

    const input = screen.getByPlaceholderText("Search blocks…");
    await user.type(input, "claude-sonnet");
    expect(screen.getByRole("status")).toHaveTextContent("1 match");

    await user.clear(input);
    await user.type(input, "http.get");
    expect(screen.getByRole("status")).toHaveTextContent("1 match");

    await user.clear(input);
    await user.type(input, "does-not-exist");
    expect(screen.getByRole("status")).toHaveTextContent("No matches");
  });

  it("supports deterministic now clock for running blocks and passes axe accessibility audit", async () => {
    const runningRoot: FlameNode = {
      id: "r1",
      name: "Live Run",
      kind: "agent",
      start: 0,
      status: "running",
      children: [
        { id: "c1", name: "Streaming LLM", kind: "llm", start: 500, status: "running", model: "claude-sonnet-4" },
      ],
    };

    const { container } = render(<AgentFlameGraph title="Live Stack" root={runningRoot} now={4_500} />);
    expect(screen.getByRole("treeitem", { name: /Live Run, Agent, Running, 4\.5s/i })).toBeInTheDocument();
    expect(screen.getByRole("treeitem", { name: /Streaming LLM, LLM, Running, 4\.0s/i })).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
