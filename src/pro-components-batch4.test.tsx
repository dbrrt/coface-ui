import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { FanOutGrid, ModelUsage, type FanOutTask, type ModelUsageCompany } from "./index.js";

const tasks: FanOutTask[] = [
  { id: "a", label: "Task A", status: "done", start: 0, end: 2_000, cost: 0.25, result: "Found" },
  { id: "b", label: "Task B", status: "failed", start: 0, end: 1_000, cost: 0.25, attempts: 3, error: "HTTP 503" },
  { id: "c", label: "Task C", status: "running", start: 3_000, worker: "Worker 2" },
  { id: "d", label: "Task D", status: "queued" },
  { id: "e", label: "Task E", status: "failed", error: "Timed out" },
];
const cell = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name},`) });

describe("FanOutGrid", () => {
  it("sums progress and cost and estimates the time left", () => {
    render(<FanOutGrid tasks={tasks} now={4_000} workers={1} />);
    expect(screen.getByText("3").parentElement).toHaveTextContent("3 of 5");
    expect(screen.getByText("$0.500")).toBeInTheDocument();
    // Average 2s: 1s left of the running task and 2s for the queued one.
    expect(screen.getByText("about 3.0s left")).toBeInTheDocument();
  });

  it("walks the cells with one tab stop, keeps details open, and closes them with Escape", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<FanOutGrid tasks={tasks} now={4_000} onSelect={onSelect} />);
    await user.tab();
    expect(cell("Task A")).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(cell("Task B")).toHaveFocus();
    expect(cell("Task B")).toHaveAccessibleDescription(/3 attempts.*HTTP 503/);
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith(tasks[1]);
    expect(cell("Task B")).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Escape}");
    expect(onSelect).toHaveBeenLastCalledWith(null);
    expect(screen.queryByText("HTTP 503")).not.toBeInTheDocument();
    await user.keyboard("{End}");
    expect(cell("Task E")).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Done 1" })).toHaveFocus();
  });

  it("moves by row with the up and down arrows", () => {
    render(<FanOutGrid tasks={tasks} />);
    tasks.forEach((task, i) => Object.defineProperty(cell(task.label), "offsetTop", { value: Math.floor(i / 2) * 20 }));
    act(() => cell("Task B").focus());
    fireEvent.keyDown(cell("Task B"), { key: "ArrowDown" });
    expect(cell("Task D")).toHaveFocus();
    fireEvent.keyDown(cell("Task D"), { key: "ArrowDown" });
    expect(cell("Task D")).toHaveFocus();
    fireEvent.keyDown(cell("Task D"), { key: "ArrowUp" });
    expect(cell("Task B")).toHaveFocus();
  });

  it("filters by state, retries failed tasks, keeps the focus and announces progress", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const { rerender } = render(<FanOutGrid tasks={tasks} onRetry={onRetry} />);
    await user.click(screen.getByRole("button", { name: "Failed 2" }));
    expect(cell("Task A")).toHaveAttribute("data-dim");
    act(() => cell("Task B").focus());
    await user.keyboard("{ArrowRight}");
    expect(cell("Task E")).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Retry failed" }));
    expect(onRetry).toHaveBeenCalledWith(["b", "e"]);
    rerender(<FanOutGrid tasks={tasks.map((t) => ({ ...t, status: "done" }))} onRetry={onRetry} />);
    expect(screen.queryByRole("button", { name: "Retry failed" })).not.toBeInTheDocument();
    expect(cell("Task E")).toHaveFocus();
    expect(cell("Task A")).not.toHaveAttribute("data-dim");
    expect(screen.getByRole("status")).toHaveTextContent("Finished: 5 done, 0 failed.");
  });

  it("has no accessibility violations", async () => {
    const { container, rerender } = render(<FanOutGrid tasks={tasks} onRetry={() => {}} />);
    act(() => cell("Task B").focus());
    expect((await axe.run(container)).violations).toEqual([]);
    rerender(<FanOutGrid tasks={[]} />);
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect((await axe.run(container)).violations).toEqual([]);
  });
});

const companies: ModelUsageCompany[] = [
  {
    id: "n", name: "Northwind",
    models: [
      { id: "n1", name: "Small", usage: { tokens: 1_000, cost: 90 }, tasks: { coding: { tokens: 1_000, cost: 90 } } },
      { id: "n2", name: "Large", usage: { tokens: 999_000, cost: 10 }, tasks: { custom: { tokens: 999_000, cost: 10 } } },
    ],
  },
  { id: "l", name: "Lumen", models: [{ id: "l1", name: "Pro", usage: { tokens: 1_000_000, cost: Number.NaN, requests: -5 } }] },
  { id: "e", name: "Empty", models: [] },
];

describe("ModelUsage", () => {
  it("totals the measure, compares it with the last period and switches", async () => {
    const user = userEvent.setup();
    const onMetricChange = vi.fn();
    render(<ModelUsage companies={companies} previous={{ tokens: 1_000_000, cost: 200 }} onMetricChange={onMetricChange} />);
    expect(screen.getByText("2M tokens")).toBeInTheDocument();
    expect(screen.getByText("+100% since last week")).toHaveAttribute("data-tone", "success");
    await user.click(screen.getByRole("button", { name: "Cost" }));
    expect(onMetricChange).toHaveBeenCalledWith("cost");
    expect(screen.getByText("-50% since last week")).toHaveAttribute("data-tone", "neutral");
    // The invalid cost counts as nothing.
    expect(screen.getByRole("button", { name: "Lumen, $0" })).toBeInTheDocument();
  });

  it("walks the bars, shows the models and that company's tasks, and closes with Escape", async () => {
    const user = userEvent.setup();
    render(<ModelUsage companies={companies} metrics={["tokens"]} />);
    expect(screen.queryByRole("group", { name: "Measure" })).not.toBeInTheDocument();
    await user.tab();
    const first = screen.getByRole("button", { name: /^Northwind,/ });
    expect(first).toHaveFocus();
    const items = within(screen.getByRole("tooltip")).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Large999K100%");
    expect(items[1]).toHaveTextContent("Small1K<1%");
    expect(screen.getByRole("list", { name: "What it went into: Northwind" })).toHaveTextContent("custom");

    await user.keyboard("{End}");
    expect(screen.getByRole("button", { name: /^Empty,/ })).toHaveFocus();
    expect(screen.getByRole("tooltip")).toHaveTextContent("No models");
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tooltip")).toHaveTextContent("Lumen");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "What it went into: all models" })).toBeInTheDocument();
  });

  it("has no accessibility violations, with and without usage", async () => {
    const { container, rerender } = render(<ModelUsage companies={companies} />);
    act(() => screen.getByRole("button", { name: /^Northwind,/ }).focus());
    expect((await axe.run(container)).violations).toEqual([]);
    rerender(<ModelUsage companies={[]} emptyLabel="No usage this week" />);
    expect(screen.getByText("No usage this week")).toBeInTheDocument();
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
