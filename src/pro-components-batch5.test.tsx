import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import {
  CitedAnswer, HandoffSwimlanes, MultiAgentRun,
  type CitedSource, type HandoffLane, type HandoffTask, type MultiAgentLead,
} from "./index.js";
import { layoutSwimlanes, routeHandoff } from "./lib/swimlanes.js";

const sources: CitedSource[] = [
  { id: "a", name: "Registry", title: "Accounts", quote: "Revenue (net) was 48m in 2025.", match: ["revenue (net)", "48m"], url: "https://example.com/a" },
  { id: "b", name: "Watch", title: "Payments", quote: "Paid 9 days late." },
];
const segments = [
  { text: "Intro. " },
  { text: "Revenue is up.", cite: ["a"] },
  { text: " It pays late.", cite: ["b", "a", "unknown"] },
];
const chips = () => within(screen.getByRole("group", { name: "Sources" })).getAllByRole("button");

describe("CitedAnswer", () => {
  it("highlights one passage from a marker and every passage from a chip", async () => {
    const user = userEvent.setup();
    render(<CitedAnswer segments={segments} sources={sources} pagesRead={1} />);
    expect(screen.getByText("2 sources · 1 page read")).toBeInTheDocument();
    const markers = screen.getAllByRole("button", { name: "Source 1: Registry – Accounts" });
    // Two markers and the chip. The unknown id has no marker.
    expect(markers).toHaveLength(3);
    await user.hover(markers[0]!);
    expect(screen.getByText("Revenue is up.")).toHaveAttribute("data-lit");
    expect(screen.getByText("It pays late.")).not.toHaveAttribute("data-lit");
    expect(chips()[0]).toHaveAttribute("data-lit");
    await user.hover(chips()[0]!);
    expect(screen.getByText("Revenue is up.")).toHaveAttribute("data-lit");
    expect(screen.getByText("It pays late.")).toHaveAttribute("data-lit");
    expect(screen.getByText("Intro.")).not.toHaveAttribute("data-lit");
  });

  it("opens the quote with its matches, copies it, and closes with Escape", async () => {
    const user = userEvent.setup();
    const onPreviewChange = vi.fn();
    const onOpenSource = vi.fn();
    const { container } = render(<CitedAnswer segments={segments} sources={sources} onPreviewChange={onPreviewChange} onOpenSource={onOpenSource} />);
    await user.click(screen.getAllByRole("button", { name: /^Source 1/ })[0]!);
    expect(onPreviewChange).toHaveBeenLastCalledWith("a");
    expect([...container.querySelectorAll("mark")].map((mark) => mark.textContent)).toEqual(["Revenue (net)", "48m"]);

    await user.click(screen.getByRole("button", { name: "Copy quote" }));
    expect(await navigator.clipboard.readText()).toBe(sources[0]!.quote);
    expect(await screen.findByRole("status")).toHaveTextContent("Quote copied");
    await user.click(screen.getByRole("link", { name: "Open source" }));
    expect(onOpenSource).toHaveBeenCalledWith(sources[0]);

    await user.keyboard("{Escape}");
    expect(onPreviewChange).toHaveBeenLastCalledWith(null);
    expect(chips()[0]).toHaveFocus();
    expect(container.querySelector(".cf-ca-clip")).toHaveAttribute("inert");
  });

  it("walks the chips with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<CitedAnswer segments={segments} sources={sources} />);
    act(() => chips()[0]!.focus());
    await user.keyboard("{ArrowRight}");
    expect(chips()[1]).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(chips()[1]).toHaveFocus();
    await user.keyboard("{Home}");
    expect(chips()[0]).toHaveFocus();
  });

  it("has no accessibility violations", async () => {
    const { container, rerender } = render(<CitedAnswer segments={segments} sources={sources} defaultOpen="a" action={{ label: "Follow up", onClick: () => {} }} />);
    expect((await axe.run(container)).violations).toEqual([]);
    rerender(<CitedAnswer segments={segments} sources={[]} />);
    expect((await axe.run(container)).violations).toEqual([]);
  });
});

const runs: MultiAgentLead[] = [
  { id: "1", title: "Accounts", lead: { name: "Atlas" }, result: "All good", agents: [{ id: "x", name: "Ledger", task: "Read", state: "done" }] },
  { id: "2", title: "News", lead: { name: "Scout" }, result: "Too early", agents: [{ id: "x", name: "Press", task: "Search", state: "working" }, { id: "y", name: "Court" }] },
];

describe("MultiAgentRun", () => {
  it("shows the result only when all subagents are done, and folds a lead", async () => {
    const user = userEvent.setup();
    render(<MultiAgentRun title="Goal" runs={runs} />);
    expect(screen.getByText("All good")).toBeInTheDocument();
    expect(screen.queryByText("Too early")).not.toBeInTheDocument();
    expect(screen.getByText("Scout · 0 of 2 done")).toBeInTheDocument();
    expect(screen.getByText("Press, at work: Search")).toBeInTheDocument();
    expect(screen.getByText("Court, queued")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /News/ }));
    expect(screen.queryByText("Court, queued")).not.toBeInTheDocument();
  });

  it("swaps Stop for Run again, freezes the clock and announces the end", async () => {
    const user = userEvent.setup();
    const onStop = vi.fn();
    const onRestart = vi.fn();
    const props = { title: "Goal", runs, startedAt: new Date(0), onStop, onRestart };
    const { rerender } = render(<MultiAgentRun {...props} />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await user.click(screen.getByRole("button", { name: "Stop" }));
    expect(onStop).toHaveBeenCalledOnce();
    rerender(<MultiAgentRun {...props} state="stopped" endedAt={75_000} />);
    expect(screen.getByText("1m 15s")).toBeInTheDocument();
    expect(screen.getByText("Press, stopped: Search")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("The run was stopped.");
    expect(screen.getByRole("button", { name: "Run again" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Run again" }));
    expect(onRestart).toHaveBeenCalledOnce();
  });

  it("follows new agents until the user scrolls up, and again after the jump", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<MultiAgentRun title="Goal" runs={runs.slice(0, 1)} />);
    const list = screen.getByRole("group", { name: "Agents" });
    const scrollTo = vi.fn();
    list.scrollTo = scrollTo;
    Object.defineProperty(list, "scrollHeight", { value: 1_000 });
    Object.defineProperty(list, "clientHeight", { value: 300 });
    rerender(<MultiAgentRun title="Goal" runs={runs} />);
    expect(scrollTo).toHaveBeenCalledTimes(1);

    list.scrollTop = 500;
    fireEvent.scroll(list);
    expect(screen.queryByRole("button", { name: /^Jump/ })).not.toBeInTheDocument();
    list.scrollTop = 400;
    fireEvent.scroll(list);
    rerender(<MultiAgentRun title="Goal" runs={[...runs, { ...runs[0]!, id: "3" }]} />);
    expect(scrollTo).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /^Jump/ }));
    expect(scrollTo).toHaveBeenCalledTimes(2);
    expect(list).toHaveFocus();
    expect(screen.queryByRole("button", { name: /^Jump/ })).not.toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container, rerender } = render(<MultiAgentRun title="Goal" runs={runs} startedAt={0} stats={[{ label: "Cost", value: "$1", icon: "$" }]} onStop={() => {}} />);
    expect((await axe.run(container)).violations).toEqual([]);
    rerender(<MultiAgentRun title="Goal" runs={[]} />);
    expect((await axe.run(container)).violations).toEqual([]);
  });
});

const lanes: HandoffLane[] = [
  { id: "p", name: "Maya", kind: "person", role: "Lead" },
  { id: "a", name: "Atlas" },
];
const tasks: HandoffTask[] = [
  { id: "plan", lane: "a", title: "Plan", status: "done" },
  { id: "ok", lane: "p", title: "Approve", kind: "gate", status: "waiting" },
  { id: "ship", lane: "a", title: "Ship" },
];

describe("layoutSwimlanes", () => {
  const columns = (list: HandoffTask[]) => Object.fromEntries(layoutSwimlanes(["p", "a"], list).nodes.map((n) => [n.task.id, n.column]));

  it("follows the list by default and joins branches after the longest one", () => {
    expect(columns(tasks)).toEqual({ plan: 0, ok: 1, ship: 2 });
    expect(columns([
      { id: "1", lane: "a", title: "" },
      { id: "2", lane: "a", title: "" },
      { id: "3", lane: "p", title: "", after: ["1"] },
      { id: "4", lane: "p", title: "", after: ["2", "3"] },
      // Its own branch, but the first column of this lane is taken.
      { id: "5", lane: "a", title: "", after: [] },
    ])).toEqual({ 1: 0, 2: 1, 3: 1, 4: 2, 5: 2 });
  });

  it("leaves out unknown lanes and ids and cuts loops", () => {
    const { nodes, edges } = layoutSwimlanes(["a"], [
      { id: "1", lane: "a", after: ["2", "missing"] },
      { id: "2", lane: "a", after: ["1"] },
      { id: "2", lane: "a" },
      { id: "3", lane: "missing" },
    ]);
    expect(nodes.map((n) => n.task.id)).toEqual(["2", "1"]);
    expect(edges).toEqual([{ from: "2", to: "1" }]);
  });

  it("runs long handoffs along the edge of the lane", () => {
    const at = (column: number, row: number) => ({ column, row, reach: 40 });
    expect(routeHandoff(at(0, 0), at(1, 0), 100, 60)).toEqual([[90, 30], [110, 30]]);
    expect(routeHandoff(at(0, 0), at(3, 1), 100, 60)).toEqual([[90, 30], [100, 30], [100, 60], [300, 60], [300, 90], [310, 90]]);
  });
});

describe("HandoffSwimlanes", () => {
  it("opens cards and answers a waiting gate from the keyboard", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onApprove = vi.fn();
    render(<HandoffSwimlanes lanes={lanes} tasks={tasks} onSelect={onSelect} onApprove={onApprove} onReject={() => {}} />);
    expect(screen.getByRole("status")).toHaveTextContent("Waiting for you");
    const gate = screen.getByRole("button", { name: "Approve – Maya, approval, waiting" });
    act(() => gate.focus());
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith(tasks[1]);
    const dialog = await screen.findByRole("dialog", { name: "Approve" });
    expect(dialog).toHaveTextContent("FromPlan");
    expect(dialog).toHaveTextContent("Goes toShip");
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Approve" })).toHaveFocus());
    await user.keyboard("{Enter}");
    expect(onApprove).toHaveBeenCalledWith(tasks[1]);
    expect(onSelect).toHaveBeenLastCalledWith(null);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(gate).toHaveFocus();
  });

  it("switches cards and offers no answer for tasks that do not wait", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<HandoffSwimlanes lanes={lanes} tasks={tasks} onSelect={onSelect} onApprove={() => {}} />);
    await user.click(screen.getByRole("button", { name: /^Maya/ }));
    expect(await screen.findByRole("dialog", { name: "Maya" })).toHaveTextContent("Person · Lead · 0 of 1 done");
    expect(onSelect).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /^Plan/ }));
    const dialog = await screen.findByRole("dialog", { name: "Plan" });
    expect(within(dialog).queryByRole("button")).not.toBeInTheDocument();
    expect(onSelect).toHaveBeenLastCalledWith(tasks[0]);
    await user.keyboard("{Escape}");
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it("fails the run only when the failed work was not handed on", () => {
    const failed: HandoffTask[] = [{ id: "1", lane: "a", title: "Try", status: "failed" }, { id: "2", lane: "p", title: "Fix" }];
    const { rerender } = render(<HandoffSwimlanes lanes={lanes} tasks={failed} />);
    expect(screen.getByRole("status")).toHaveTextContent("Failed");
    rerender(<HandoffSwimlanes lanes={lanes} tasks={[failed[0]!, { ...failed[1]!, status: "done" }]} />);
    expect(screen.getByRole("status")).toHaveTextContent("Done");
  });

  it("has no accessibility violations", async () => {
    const { container, rerender } = render(<HandoffSwimlanes lanes={lanes} tasks={tasks} />);
    expect((await axe.run(container)).violations).toEqual([]);
    rerender(<HandoffSwimlanes lanes={[]} tasks={[]} />);
    expect(screen.getByText("Nothing to hand over yet")).toBeInTheDocument();
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
