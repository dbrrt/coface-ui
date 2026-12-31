import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { useState, type ComponentType } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ActivityLog, AgentFindings, AgentGroup, AgentHealth, AgentInbox, AgentLanes, AgentMonitor, AgentNetwork, AgentPlan, AgentTree, AlertDialog, ApprovalCard, Avatar, AwayRecap, Button, ChangeLedger, Checkbox, ContentSwap, Dialog, DialogClose, DropdownMenu, formatDuration, HandoffTrail, HoverCard, IconButton, IncidentCard, Pagination, Popover, RunHistory,
  SegmentedControl, Select, SequenceDiagram, SteeringInput, Switch, TaskCard, TaskColumn, TextArea, TextField, ToolCallCard, Tooltip, TooltipProvider, WorkQueue, type ActivityEvent, type PlanStep,
} from "./index.js";
import { pageWindow } from "./components/navigation.js";
import { mergeSlots, successRate } from "./lib/health.js";
import { ancestry, layoutHistory } from "./lib/history.js";
import { layoutLanes } from "./lib/lanes.js";
import { packRows, planUndo, queueDepth } from "./lib/operations.js";
import { thin } from "./lib/series.js";

type StoryModule = Record<string, ComponentType>;
const modules = import.meta.glob<StoryModule>("./stories/*.stories.tsx", { eager: true });
const stories = Object.entries(modules).flatMap(([file, module]) =>
  Object.entries(module).filter(([name]) => name !== "default").map(([name, Story]) => [`${file} ${name}`, Story] as const),
);

describe("every story", () => {
  it.each(stories)("%s renders on the server and has no axe violations", async (_, Story) => {
    expect(renderToString(<Story />)).not.toBe("");
    const { container } = render(<Story />);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    // Contrast needs real layout and landmarks depend on the host page.
    const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html}`)).toEqual([]);
  });
});

describe("controls", () => {
  it("ignores presses while a button is loading", async () => {
    const onClick = vi.fn();
    render(<Button loading onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it("links label, error and clearing in a text field", async () => {
    const onChange = vi.fn();
    render(<TextField label="Name" defaultValue="Ana" error="Taken" clearable onChange={onChange} />);
    const input = screen.getByLabelText("Name");
    expect(input).toHaveAccessibleDescription("Taken");
    expect(input).toHaveAttribute("aria-invalid", "true");
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(input).toHaveValue("");
    expect(onChange).toHaveBeenLastCalledWith("");
  });

  it("submits a text area with Ctrl Enter", async () => {
    const submit = vi.fn();
    render(<TextArea label="Prompt" onSubmitShortcut={submit} />);
    await userEvent.type(screen.getByLabelText("Prompt"), "Go{Control>}{Enter}{/Control}");
    expect(submit).toHaveBeenCalledWith("Go");
  });

  it("toggles a checkbox and a switch from the keyboard", async () => {
    const check = vi.fn();
    const toggle = vi.fn();
    render(<><Checkbox label="Email" onChange={check} /><Switch label="Live" onChange={toggle} /></>);
    await userEvent.tab();
    await userEvent.keyboard(" ");
    await userEvent.tab();
    await userEvent.keyboard(" ");
    expect(check).toHaveBeenCalledWith(true);
    expect(toggle).toHaveBeenCalledWith(true);
  });

  it("picks a select option from the keyboard", async () => {
    const onChange = vi.fn();
    render(<Select label="Team" onChange={onChange} options={[{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }]} />);
    act(() => screen.getByRole("combobox", { name: "Team" }).focus());
    await userEvent.keyboard("{ArrowDown}");
    await screen.findByRole("option", { name: "Beta" });
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("moves a segmented control with arrow keys", async () => {
    const onChange = vi.fn();
    render(<SegmentedControl aria-label="Show" onChange={onChange} options={[{ value: "a", label: "All" }, { value: "b", label: "Mine" }]} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("overlays", () => {
  it("opens a dialog, closes it on Escape and returns focus", async () => {
    render(<Dialog trigger={<Button>Open</Button>} title="Rename">Body</Dialog>);
    const trigger = screen.getByRole("button", { name: "Open" });
    await userEvent.click(trigger);
    expect(await screen.findByRole("dialog", { name: "Rename" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("confirms only on the confirm button", async () => {
    const onConfirm = vi.fn();
    render(<AlertDialog trigger={<Button>Delete</Button>} title="Sure?" description="Gone for good" confirmLabel="Yes" onConfirm={onConfirm} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(onConfirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(await screen.findByRole("button", { name: "Yes" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("selects a menu item", async () => {
    const onSelect = vi.fn();
    render(<DropdownMenu trigger={<Button>More</Button>} items={[{ label: "Export", onSelect }]} />);
    await userEvent.click(screen.getByRole("button", { name: "More" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Export" }));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it("opens a tooltip on hover without waiting 600ms, both with and without TooltipProvider", async () => {
    const { unmount } = render(<Tooltip content="Standalone hint"><Button>Solo</Button></Tooltip>);
    await userEvent.hover(screen.getByRole("button", { name: "Solo" }));
    expect(await screen.findByText("Standalone hint", {}, { timeout: 450 })).toBeInTheDocument();
    await userEvent.unhover(screen.getByRole("button", { name: "Solo" }));
    await waitFor(() => expect(screen.queryByText("Standalone hint")).toBeNull());
    unmount();

    render(
      <TooltipProvider>
        <Tooltip content="Provider hint"><Button>Grouped</Button></Tooltip>
      </TooltipProvider>,
    );
    await userEvent.hover(screen.getByRole("button", { name: "Grouped" }));
    expect(await screen.findByText("Provider hint", {}, { timeout: 450 })).toBeInTheDocument();
  });

  it("opens a hover card on hover", async () => {
    render(<HoverCard href="#mira" label="Mira Kovac"><strong>Operations</strong></HoverCard>);
    await userEvent.hover(screen.getByRole("link", { name: "Mira Kovac" }));
    expect(await screen.findByText("Operations", {}, { timeout: 500 })).toBeInTheDocument();
  });

  it("opens a popover and closes it on Escape", async () => {
    render(<Popover trigger={<Button>Usage</Button>} title="Usage this week">62% used</Popover>);
    await userEvent.click(screen.getByRole("button", { name: "Usage" }));
    expect(await screen.findByText("Usage this week")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByText("Usage this week")).toBeNull());
  });

  it("forwards trigger props through Tooltip and IconButton when composed with overlays", async () => {
    const onSelect = vi.fn();
    render(
      <TooltipProvider>
        <Popover trigger={<Tooltip content="View usage"><Button>Usage</Button></Tooltip>} title="Usage details">
          Body
        </Popover>
        <Dialog
          trigger={<Tooltip content="Edit name"><Button>Rename</Button></Tooltip>}
          title="Rename dialog"
          footer={<Tooltip content="Dismiss"><DialogClose><Button>Cancel</Button></DialogClose></Tooltip>}
        >
          Fields
        </Dialog>
        <DropdownMenu
          trigger={<IconButton label="More actions" icon={<span aria-hidden="true">…</span>} />}
          items={[{ label: "Archive", onSelect }]}
        />
      </TooltipProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Usage" }));
    expect(await screen.findByText("Usage details")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByText("Usage details")).toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "Rename" }));
    expect(await screen.findByRole("dialog", { name: "Rename dialog" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "More actions" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Archive" }));
    expect(onSelect).toHaveBeenCalledOnce();
  });
});

describe("navigation", () => {
  it("keeps the page window a constant length", () => {
    for (let page = 1; page <= 20; page++) {
      expect(pageWindow(page, 20)).toHaveLength(7);
      expect(pageWindow(page, 20)).toContain(page);
    }
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
  });

  it("changes page and stops at the end", async () => {
    render(<Pagination total={45} pageSize={20} defaultPage={2} />);
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("41–45 of 45")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });
});

describe("agents", () => {
  afterEach(() => vi.useRealTimers());

  it("formats durations", () => {
    expect([840, 4200, 9960, 59_600, 75_000, 3_900_000].map(formatDuration)).toEqual(["840ms", "4.2s", "10s", "1m 0s", "1m 15s", "1h 5m"]);
  });

  it("names people and hides decorative avatars", () => {
    const { container } = render(<><Avatar name="Ana Ruiz" /><Avatar name="Bot" kind="agent" decorative /></>);
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(container.querySelector("[data-kind=agent]")).toHaveAttribute("aria-hidden", "true");
  });

  it("times a running tool call and opens its details", () => {
    vi.useFakeTimers();
    render(<ToolCallCard name="search" status="running" startedAt={Date.now()} args={{ q: "x" }} />);
    act(() => void vi.advanceTimersByTime(12_000));
    expect(screen.getByText("12s")).toBeInTheDocument();
    act(() => screen.getByRole("button", { name: /search/ }).click());
    expect(screen.getByRole("region", { name: "Arguments" })).toHaveTextContent('"q": "x"');
  });

  it("records an approval and removes the buttons", async () => {
    const onDecide = vi.fn();
    render(<ApprovalCard title="Send email" agent="Mailer" onDecide={onDecide} />);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onDecide).toHaveBeenCalledWith("approved");
    expect(screen.getByRole("status")).toHaveTextContent("Approved");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("article")).toHaveFocus();
  });

  it("expires without approving", () => {
    vi.useFakeTimers();
    const onDecide = vi.fn();
    const onExpire = vi.fn();
    render(<ApprovalCard title="Send email" agent="Mailer" expiresAt={Date.now() + 3000} {...{ onDecide, onExpire }} />);
    act(() => void vi.advanceTimersByTime(4000));
    expect(screen.getByRole("status")).toHaveTextContent("Expired");
    expect(screen.queryByRole("button")).toBeNull();
    expect(onExpire).toHaveBeenCalledOnce();
    expect(onDecide).not.toHaveBeenCalled();
  });

  it("reorders, removes and adds plan steps, keeping focus", async () => {
    function Plan() {
      const [steps, setSteps] = useState<PlanStep[]>([{ id: "a", title: "One" }, { id: "b", title: "Two" }]);
      return <AgentPlan steps={steps} onStepsChange={setSteps} onApprove={() => {}} />;
    }
    render(<Plan />);
    const titles = () => screen.getAllByRole("textbox").map((input) => (input as HTMLInputElement).value);
    await userEvent.click(screen.getByRole("button", { name: "Move One down" }));
    expect(titles()).toEqual(["Two", "One"]);
    expect(screen.getByDisplayValue("One")).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("One moved to position 2 of 2");
    await userEvent.click(screen.getByRole("button", { name: "Remove Two" }));
    expect(titles()).toEqual(["One"]);
    await userEvent.click(screen.getByRole("button", { name: "Add step" }));
    expect(screen.getByRole("button", { name: "Approve plan" })).toBeDisabled();
    await userEvent.keyboard("Three");
    expect(titles()).toEqual(["One", "Three"]);
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(2);
  });

  it("forks, joins and reuses lanes", () => {
    const { rows, laneCount } = layoutLanes([{}, { branch: "a" }, { branch: "b" }, { joins: ["a", "b"] }, { branch: "c" }]);
    expect(laneCount).toBe(3);
    expect(rows).toEqual([
      { lane: 0, above: [], below: [0], joins: [] },
      { lane: 1, above: [0], below: [0, 1], fork: 1, joins: [] },
      { lane: 2, above: [0, 1], below: [0, 1, 2], fork: 2, joins: [] },
      { lane: 0, above: [0], below: [0], joins: [1, 2] },
      { lane: 1, above: [], below: [], fork: 1, joins: [] },
    ]);
  });

  it("answers a request in the activity log and keeps focus there", async () => {
    const onDecide = vi.fn();
    function Log() {
      const [events, setEvents] = useState<ActivityEvent[]>([{ id: "a", actor: "Mailer", text: "wants to send 40 emails", decision: null }]);
      return (
        <ActivityLog
          events={events}
          onDecide={(event, decision) => {
            onDecide(event.id, decision);
            setEvents([{ ...event, decision }]);
          }}
        />
      );
    }
    render(<Log />);
    expect(screen.getByRole("status")).toHaveTextContent("1 waiting for you");
    const approve = screen.getByRole("button", { name: "Approve" });
    expect(approve).toHaveAccessibleDescription(/Mailer wants to send 40 emails/);
    await userEvent.click(approve);
    expect(onDecide).toHaveBeenCalledExactlyOnceWith("a", "approved");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("listitem")).toHaveFocus();
    expect(screen.getByRole("listitem")).toHaveTextContent("Approved");
  });

  it("follows new events until the reader scrolls up", () => {
    const event = (id: string): ActivityEvent => ({ id, actor: "Bot", text: `did ${id}` });
    const { rerender } = render(<ActivityLog events={[event("1")]} maxHeight={100} />);
    const viewport = screen.getByRole("region", { name: "Activity events" });
    Object.defineProperties(viewport, { scrollHeight: { value: 500 }, clientHeight: { value: 100 } });
    rerender(<ActivityLog events={[event("1"), event("2")]} maxHeight={100} />);
    expect(viewport.scrollTop).toBe(500);
    viewport.scrollTop = 50;
    fireEvent.scroll(viewport);
    rerender(<ActivityLog events={[event("1"), event("2"), event("3")]} maxHeight={100} />);
    expect(viewport.scrollTop).toBe(50);
  });

  it("thins a long series without losing a spike", () => {
    const samples = Array.from({ length: 5000 }, (_, at) => ({ at, value: at === 3333 ? 1 : 0.01 }));
    const result = thin(samples);
    expect(result.length).toBeLessThanOrEqual(240);
    expect(result).toContainEqual({ at: 3333, value: 1 });
    expect([result[0]!.at, result.at(-1)!.at]).toEqual([0, 4999]);
    expect(result.every((sample, index) => index === 0 || sample.at > result[index - 1]!.at)).toBe(true);
  });

  it("opens an incident, retries a failed remedy and keeps focus", async () => {
    let settle: { resolve: () => void; reject: () => void };
    const onRun = vi.fn(() => new Promise<void>((resolve, reject) => { settle = { resolve, reject }; }));
    render(
      <IncidentCard
        title="Refunds fail" agent="Support" startedAt={0} endedAt={60_000} baseline={0.02}
        samples={[{ at: 0, value: 0.02 }, { at: 60_000, value: 0.4 }]} remedy={{ label: "Roll back", doneLabel: "Rolled back", onRun }}
      />,
    );
    expect(screen.queryByRole("img")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Refunds fail/ }));
    expect(screen.getByRole("img")).toHaveAccessibleName("Failure rate 40%, peak 40%, usually 2%");

    const button = screen.getByRole("button", { name: "Roll back" });
    await userEvent.click(button);
    await userEvent.click(button);
    expect(onRun).toHaveBeenCalledOnce();
    await act(async () => settle.reject());
    expect(screen.getByRole("alert")).toHaveTextContent("did not work");

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => settle.resolve());
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Active, Rolled back");
    expect(screen.getByRole("region", { name: "Refunds fail" })).toHaveFocus();
  });
});

describe("operations", () => {
  const changes = [
    { id: "a", action: "Created", target: "Acme", system: "CRM", at: 1 },
    { id: "b", action: "Edited", target: "Acme", system: "CRM", at: 2, dependsOn: ["a"] },
    { id: "c", action: "Emailed", target: "Acme", system: "Mail", at: 3, dependsOn: ["b"], reversible: false },
    { id: "d", action: "Tagged", target: "Other", system: "CRM", at: 4 },
  ];

  it("plans an undo, packs overlaps and counts waiting jobs", () => {
    const plan = planUndo(changes, "a");
    expect(plan.undo.map((change) => change.id)).toEqual(["b", "a"]);
    expect(plan.stuck.map((change) => change.id)).toEqual(["c"]);
    expect(packRows([{ from: 0, to: 5 }, { from: 3, to: 8 }, { from: 5, to: 6 }])).toEqual({ rows: [0, 1, 0], count: 2 });
    expect(queueDepth([{ queuedAt: 0, startedAt: 10 }, { queuedAt: 5 }], 10, 10, 3)).toEqual([1, 2, 1]);
  });

  it("asks before an undo that affects other changes", async () => {
    const onUndo = vi.fn();
    render(<ChangeLedger changes={changes} onUndo={onUndo} />);
    const [other, , first] = screen.getAllByRole("button", { name: "Undo" });
    await userEvent.click(first!);
    expect(onUndo).not.toHaveBeenCalled();
    const group = screen.getByRole("group", { name: "Undo: Created Acme" });
    expect(group).toHaveTextContent("Emailed Acme");
    await userEvent.click(within(group).getByRole("button", { name: "Undo 2 changes" }));
    expect(onUndo.mock.lastCall![0].map((change: { id: string }) => change.id)).toEqual(["b", "a"]);
    await userEvent.click(other!);
    expect(onUndo.mock.lastCall![0].map((change: { id: string }) => change.id)).toEqual(["d"]);
  });

  it("says when an undo fails", async () => {
    render(<ChangeLedger changes={[changes[0]!]} onUndo={() => Promise.reject(new Error("no"))} />);
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("did not work");
  });

  it("opens a compact monitor and pauses it", async () => {
    const onPausedChange = vi.fn();
    render(<AgentMonitor compact agent="Bot" steps={[{ id: "1", label: "Reading" }]} onPausedChange={onPausedChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Bot, Running: Reading. Show details" }));
    await userEvent.click(await screen.findByRole("button", { name: "Pause" }));
    expect(onPausedChange).toHaveBeenCalledWith(true);
  });

  it("decides on a waiting task from its lane", async () => {
    const onDecide = vi.fn();
    const task = { id: "t", agentId: "a", title: "Pay", status: "waiting" as const, startedAt: 0 };
    render(<AgentLanes agents={[{ id: "a", name: "Bot" }]} tasks={[task]} now={60_000} onDecide={onDecide} />);
    const block = within(screen.getByRole("list", { name: "Bot" })).getByRole("button", { name: "Pay, Waiting, 1m 0s" });
    await userEvent.click(block);
    await userEvent.click(await screen.findByRole("button", { name: "Approve" }));
    expect(onDecide).toHaveBeenCalledExactlyOnceWith(task, "approved");
    await waitFor(() => expect(block).toHaveFocus());
  });

  it("flags a backlog and moves or cancels waiting jobs", async () => {
    const onMoveToFront = vi.fn();
    const onCancel = vi.fn();
    const jobs = ["One", "Two"].map((name) => ({ id: name, name, status: "queued" as const, queuedAt: 0 }));
    render(<WorkQueue jobs={jobs} workers={[{ id: "w", name: "Worker" }]} now={1000} warnAbove={1} {...{ onMoveToFront, onCancel }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Backlog");
    expect(screen.getByRole("button", { name: "Move One to front" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Move Two to front" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel One" }));
    expect(onMoveToFront).toHaveBeenCalledWith(jobs[1]);
    expect(onCancel).toHaveBeenCalledWith(jobs[0]);
  });
});

describe("tasks", () => {
  it("unfolds a task into its subtasks", async () => {
    render(<TaskCard title="Move data" status="running" subtasks={[{ id: "1", title: "Export", status: "done" }, { id: "2", title: "Import", attempts: 2 }]} />);
    const head = screen.getByRole("button", { name: /Move data/ });
    expect(head).toHaveTextContent("1 of 2 done");
    expect(screen.queryByRole("listitem")).toBeNull();
    await userEvent.click(head);
    expect(screen.getAllByRole("listitem")[1]).toHaveTextContent("Import, QueuedAttempt 2");
  });

  it("adds a task to a column", async () => {
    const onAdd = vi.fn();
    render(<TaskColumn title="Doing" tasks={[]} onAdd={onAdd} />);
    await userEvent.type(screen.getByRole("textbox", { name: "New task in Doing" }), "  Call Ana {Enter}");
    expect(onAdd).toHaveBeenCalledExactlyOnceWith("Call Ana");
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("queues guidance with Enter and interrupts with Ctrl Enter", async () => {
    const onSend = vi.fn();
    render(<SteeringInput agent="Bot" onSend={onSend} />);
    const input = screen.getByRole("textbox", { name: "Guide Bot" });
    await userEvent.type(input, "Skip{Shift>}{Enter}{/Shift}drafts{Enter}");
    await userEvent.type(input, "Stop{Control>}{Enter}{/Control}");
    await userEvent.type(input, "  {Enter}");
    expect(onSend.mock.calls).toEqual([["Skip\ndrafts", "next"], ["Stop", "now"]]);
  });

  it("shows a failed recap action and lets it be repeated", async () => {
    const onAction = vi.fn().mockRejectedValueOnce(new Error("no")).mockResolvedValue(undefined);
    render(<AwayRecap since={0} until={10} items={[{ id: "a", kind: "attention", at: 5, title: "Pay", actionLabel: "Approve" }]} onAction={onAction} />);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onAction).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("reads a sequence as sentences and frames neighbours", () => {
    render(
      <SequenceDiagram
        participants={[{ id: "a", name: "Ana" }, { id: "b", name: "Bot" }]}
        messages={[{ id: "1", from: "a", to: "b", label: "Hi", group: "Retry" }, { id: "2", from: "b", to: "a", label: "Error", kind: "reply", status: "failed", group: "Retry" }, { id: "3", from: "a", to: "gone", label: "Lost" }]}
      />,
    );
    const items = within(screen.getByRole("list", { name: "Retry" })).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(["Ana to Bot: Hi", "Bot to Ana, reply, failed: Error"]);
    expect(screen.queryByText("Lost")).toBeNull();
  });

  it("hides the leaving content while swapping, then removes it", () => {
    vi.useFakeTimers();
    const { rerender } = render(<ContentSwap contentKey="a">First</ContentSwap>);
    rerender(<ContentSwap contentKey="b">Second</ContentSwap>);
    expect(screen.getByText("First")).toHaveAttribute("aria-hidden", "true");
    act(() => void vi.advanceTimersByTime(400));
    expect(screen.queryByText("First")).toBeNull();
    expect(screen.getByText("Second")).toBeInTheDocument();
    vi.useRealTimers();
  });
});

describe("teams", () => {
  it("filters the inbox and acts on a task", async () => {
    const onDecide = vi.fn().mockRejectedValueOnce(new Error("no")).mockResolvedValue(undefined);
    const tasks = [{ id: "a", title: "Pay", agent: "Bot", status: "waiting" as const }, { id: "b", title: "Sort", agent: "Bot", status: "done" as const }];
    render(<AgentInbox tasks={tasks} onDecide={onDecide} />);
    expect(screen.getByRole("status")).toHaveTextContent("1 needs you");
    await userEvent.click(screen.getByRole("radio", { name: /Needs you/ }));
    expect(screen.queryByText("Sort")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Pay/ }));
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("did not work");
    await userEvent.click(screen.getByRole("button", { name: "Deny" }));
    expect(onDecide).toHaveBeenLastCalledWith(tasks[0], "denied");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lists serious findings first, then the newest", async () => {
    const finding = (id: string, severity: "critical" | "note") => ({ id, checkerId: "c", title: id, severity });
    render(<AgentFindings checkers={[{ id: "c", name: "Bot", done: 1, total: 4 }]} findings={[finding("Old", "note"), finding("Bad", "critical"), finding("New", "note")]} limit={2} />);
    const items = () => within(screen.getByRole("list", { name: "Findings" })).getAllByRole("listitem").map((item) => item.textContent);
    expect(items()).toEqual(["Critical: BadBot", "Note: NewBot"]);
    await userEvent.click(screen.getByRole("button", { name: "Show all 3" }));
    expect(items()).toHaveLength(3);
    expect(screen.getByRole("progressbar", { name: "Bot" })).toHaveAttribute("aria-valuenow", "25");
  });

  it("unfolds a group to its agents and last message", async () => {
    render(<AgentGroup title="Launch" lead={{ id: "l", name: "Lead" }} members={[{ id: "h", name: "Helper", status: "done" }]} message={{ from: "h", to: "l", text: "Ready" }} />);
    const head = screen.getByRole("button", { name: /Launch/ });
    expect(head).toHaveTextContent("Lead and 1 helper · 1 of 1 done");
    await userEvent.click(head);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("status")).toHaveTextContent("Helper to LeadReady");
  });

  it("sends a lost item again", async () => {
    const onResend = vi.fn();
    const handoff = { id: "1", from: "A", to: "B", items: [{ id: "x", label: "Brief" }, { id: "y", label: "Notes", lost: true }] };
    render(<HandoffTrail handoffs={[handoff]} onResend={onResend} />);
    expect(screen.getByRole("status")).toHaveTextContent("1 lost");
    expect(screen.getByText("1 of 2 passed on")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Send again" }));
    expect(onResend).toHaveBeenCalledExactlyOnceWith(handoff.items[1], handoff);
  });

  it("adds up health and flags the failing agent", async () => {
    expect(mergeSlots([[{ at: 2, runs: 1, failed: 0, responseMs: 100 }], [{ at: 1, runs: 1, failed: 1 }, { at: 2, runs: 3, failed: 1, responseMs: 500 }]])).toEqual([
      { at: 1, runs: 1, failed: 1 }, { at: 2, runs: 4, failed: 1, responseMs: 400 },
    ]);
    expect(successRate({ runs: 3000, failed: 1 })).toBe("99.9%");
    expect(successRate({ runs: 0, failed: 0 })).toBe("No runs");
    render(<AgentHealth agents={[{ id: "a", name: "Mail", slots: [{ at: 0, runs: 4, failed: 2, note: "Timed out" }] }, { id: "b", name: "Order", slots: [{ at: 0, runs: 4, failed: 0 }] }]} />);
    const head = screen.getByRole("button", { name: /Mail failing often/ });
    expect(screen.getByRole("img", { name: "All agents: 2 of 8 runs failed" })).toBeInTheDocument();
    await userEvent.click(head);
    expect(screen.getByRole("list", { name: "Problems of Mail" })).toHaveTextContent("Timed out (2 of 4)");
  });
});

describe("structure", () => {
  it("gives forks their own lane, joins them and reuses free lanes", () => {
    const nodes = [
      { id: "a" }, { id: "b", parents: ["a"] }, { id: "c", parents: ["a"] }, { id: "d", parents: ["b", "c"] },
      { id: "e", parents: ["d"] }, { id: "f", parents: ["d"] }, { id: "g", parents: ["gone"] },
    ];
    const { lanes, count, segments } = layoutHistory(nodes);
    expect(lanes).toEqual([0, 0, 1, 0, 0, 1, 0]);
    expect(count).toBe(2);
    expect(segments[1]).toContainEqual({ from: 1, to: 1, part: "full", parent: 0, child: 2 });
    expect(segments[3]).toContainEqual({ from: 1, to: 0, part: "top", parent: 2, child: 3 });
    expect([...ancestry(nodes, "d")].sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("goes back to a checkpoint and marks the attempt it left", async () => {
    const onRewind = vi.fn().mockRejectedValueOnce(new Error("no"));
    const checkpoints = [{ id: "a", title: "Start" }, { id: "b", title: "First try", parents: ["a"] }, { id: "c", title: "Second try", parents: ["a"] }];
    render(<RunHistory checkpoints={checkpoints} currentId="c" onRewind={onRewind} />);
    const [start, first, second] = screen.getAllByRole("listitem");
    expect(first).toHaveTextContent("Earlier attempt");
    expect(start).not.toHaveTextContent("Earlier attempt");
    expect(second).toHaveAttribute("aria-current", "step");
    expect(within(second!).queryByRole("button")).toBeNull();
    await userEvent.click(within(first!).getByRole("button", { name: "Go back" }));
    expect(onRewind).toHaveBeenCalledExactlyOnceWith(checkpoints[1]);
    expect(await screen.findByRole("alert")).toHaveTextContent("did not work");
  });

  it("folds a branch and still shows who waits in it", async () => {
    render(<AgentTree agents={[{ id: "a", name: "Ana", kind: "person" }, { id: "b", name: "Bot", parentId: "a" }, { id: "c", name: "Sub", parentId: "b", status: "waiting" }]} />);
    await userEvent.click(screen.getByRole("button", { name: "Agents under Ana" }));
    expect(screen.queryByText("Sub")).toBeNull();
    expect(screen.getByRole("listitem")).toHaveTextContent("2 below1 waiting");
    await userEvent.click(screen.getByRole("button", { name: "Agents under Ana" }));
    expect(screen.getByText("Sub")).toBeInTheDocument();
  });

  it("lists the links of the selected node", async () => {
    render(
      <AgentNetwork
        columns={[{ id: "1", label: "Agents", nodes: [{ id: "a", name: "Bot" }, { id: "b", name: "Other" }] }, { id: "2", label: "Tools", nodes: [{ id: "t", name: "Mail" }] }]}
        links={[{ from: "a", to: "t", calls: 3, failed: 1 }, { from: "b", to: "t" }, { from: "a", to: "gone" }]}
      />,
    );
    const bot = screen.getByRole("button", { name: "Bot" });
    await userEvent.click(bot);
    const items = within(screen.getByRole("list", { name: "Links of Bot" })).getAllByRole("listitem");
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent("3 calls, 1 failed");
    await userEvent.click(bot);
    expect(screen.queryByRole("list", { name: "Links of Bot" })).toBeNull();
  });
});
