import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  acceptsFile, Button, ChatComposer, Combobox, CommandMenu, ContextUsage, DataTable, DateRangeField, DecisionCard, Dropzone, FlameGraph, FlowEditor,
  formatBytes, HelpRequest, MemoryPanel, ModelPicker, PermissionRequest, sortRows, SourcedAnswer, StepperForm, TextField, ToastProvider, TraceWaterfall,
  TrendChart, UsageMeter, useToast, type FlowStep, type Memory,
} from "./index.js";
import { addMonths, monthWeeks } from "./lib/dates.js";
import { niceMax } from "./lib/series.js";
import { flameLevels, traceRows } from "./lib/trace.js";

afterEach(() => vi.useRealTimers());

describe("review", () => {
  it("answers a decision with own words and preselects nothing", async () => {
    const onAnswer = vi.fn();
    render(<DecisionCard question="Which rate?" agent="Bot" allowOther options={[{ id: "a", label: "Daily", recommended: true }]} onAnswer={onAnswer} />);
    expect(screen.getByRole("button", { name: "Send answer" })).toBeDisabled();
    await userEvent.click(screen.getByRole("radio", { name: "Something else" }));
    expect(screen.getByRole("button", { name: "Send answer" })).toBeDisabled();
    await userEvent.type(screen.getByRole("textbox", { name: "Your answer" }), "Ask Mira");
    await userEvent.click(screen.getByRole("button", { name: "Send answer" }));
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith({ text: "Ask Mira" });
    expect(screen.getByRole("article")).toHaveFocus();
    expect(screen.getByRole("article")).toHaveTextContent("Ask Mira");
  });

  it("grants only the chosen scopes and ends on time", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<PermissionRequest agent="Bot" resource="mail" onChange={onChange} durations={[{ label: "Short", ms: 3000 }]} scopes={[{ id: "r", label: "Read", required: true }, { id: "s", label: "Send" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Allow" }));
    expect(onChange).toHaveBeenCalledWith({ status: "granted", scopeIds: ["r"], until: Date.now() + 3000 });
    expect(screen.getByRole("listitem")).toHaveTextContent("Read");
    act(() => void vi.advanceTimersByTime(4000));
    expect(screen.getByRole("status")).toHaveTextContent("Ended");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows when taking over fails", async () => {
    render(<HelpRequest title="Late parcel" agent="Bot" person="Ana" reason="Not allowed" onTake={() => Promise.reject(new Error("no"))} />);
    await userEvent.click(screen.getByRole("button", { name: "Take over" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("did not work");
  });

  it("removes context parts and warns when full", async () => {
    const onRemove = vi.fn();
    const file = { id: "f", label: "File", tokens: 90, removable: true };
    render(<ContextUsage parts={[{ id: "s", label: "System", tokens: 20 }, file]} limit={100} onRemove={onRemove} />);
    expect(screen.getByText("110% used")).toHaveAttribute("data-tone", "danger");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Remove File" }));
    expect(onRemove).toHaveBeenCalledWith(file);
  });

  it("edits, forgets and restores a memory in its place", async () => {
    function Panel() {
      const [memories, setMemories] = useState<Memory[]>([{ id: "a", text: "One" }, { id: "b", text: "Two" }]);
      return <MemoryPanel memories={memories} onChange={setMemories} />;
    }
    render(<Panel />);
    await userEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]!);
    await userEvent.type(screen.getByRole("textbox"), "!");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await userEvent.click(screen.getAllByRole("button", { name: "Forget" })[0]!);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getAllByRole("listitem").map((item) => item.querySelector("span")!.textContent)).toEqual(["One!", "Two"]);
  });
});

describe("inputs", () => {
  it("filters and picks in a combobox", async () => {
    const onChange = vi.fn();
    render(<Combobox label="Supplier" onChange={onChange} options={[{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }]} />);
    await userEvent.type(screen.getByRole("combobox", { name: "Supplier" }), "bet");
    await userEvent.click(await screen.findByRole("option", { name: "Beta" }));
    expect(onChange).toHaveBeenLastCalledWith("b");
    expect(screen.queryByRole("option", { name: "Alpha" })).toBeNull();
  });

  it("opens commands with the hotkey, finds by keyword and runs one", async () => {
    const onSelect = vi.fn();
    render(<CommandMenu hotkey commands={[{ id: "a", label: "Start", onSelect: () => {} }, { id: "b", label: "Settings", keywords: "preferences", onSelect }]} />);
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(await screen.findByRole("combobox"), "prefer");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("does calendar arithmetic", () => {
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
    const weeks = monthWeeks("2026-12-10");
    expect([weeks.length, weeks[0]![0], weeks.at(-1)!.at(-1)]).toEqual([5, "2026-11-30", "2027-01-03"]);
    expect(monthWeeks("2026-02-01", 0)[0]![0]).toBe("2026-02-01");
  });

  it("picks a range from the keyboard, in either order, inside the limits", async () => {
    const onChange = vi.fn();
    render(<DateRangeField label="When" defaultValue={{ from: "2026-12-10", to: "2026-12-10" }} max="2026-12-11" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /When/ }));
    const grid = await screen.findByRole("grid");
    grid.querySelector<HTMLElement>('[data-date="2026-12-10"]')!.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{Enter}{ArrowUp}{Enter}");
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ from: "2026-12-04", to: "2026-12-11" });
  });

  it("refuses files of the wrong type or size", () => {
    const onAdd = vi.fn();
    const { container } = render(<Dropzone label="Add files" accept=".pdf" maxSize={5} onAdd={onAdd} />);
    const files = [new File(["ok"], "a.pdf"), new File(["ok"], "b.exe"), new File(["too long"], "c.pdf")];
    fireEvent.drop(container.querySelector("label")!, { dataTransfer: { files } });
    expect(onAdd).toHaveBeenCalledExactlyOnceWith([files[0]]);
    expect(screen.getByRole("alert")).toHaveTextContent("b.exe has the wrong typec.pdf is larger than 5 B");
    expect(acceptsFile({ name: "x.png", type: "image/png" }, "image/*")).toBe(true);
    expect([999, 1500, 284_000].map(formatBytes)).toEqual(["999 B", "1.5 KB", "284 KB"]);
  });

  it("checks each step, keeps values and finishes once", async () => {
    const onFinish = vi.fn();
    const validate = vi.fn().mockResolvedValueOnce("Taken").mockResolvedValue(null);
    render(
      <StepperForm
        aria-label="Setup" onFinish={onFinish}
        steps={[{ id: "a", title: "Name", validate, content: <TextField label="Name" required /> }, { id: "b", title: "Check", content: "Ready" }]}
      />,
    );
    const next = () => userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await next();
    expect(validate).not.toHaveBeenCalled();
    await userEvent.type(screen.getByRole("textbox"), "Bot");
    await next();
    expect(await screen.findByRole("alert")).toHaveTextContent("Taken");
    await next();
    await waitFor(() => expect(screen.getByRole("group", { name: "Check" })).toHaveFocus());
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("textbox")).toHaveValue("Bot");
    await next();
    await userEvent.click(await screen.findByRole("button", { name: "Finish" }));
    expect(onFinish).toHaveBeenCalledOnce();
  });

  it("shows a toast and runs its action", async () => {
    const onSelect = vi.fn();
    function Trigger() {
      const toast = useToast();
      return <Button onClick={() => toast.show({ title: "Archived", action: { label: "Undo", onSelect } })}>Archive</Button>;
    }
    render(<ToastProvider><Trigger /></ToastProvider>);
    await userEvent.click(screen.getByRole("button", { name: "Archive" }));
    expect(await screen.findByRole("dialog", { name: "Archived" })).toBeInTheDocument();
    await userEvent.click(screen.getByText("Undo"));
    expect(onSelect).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByText("Undo")).toBeNull());
  });
});

describe("data", () => {
  it("rounds an axis and sorts empty values last", () => {
    expect([0, 3, 12, 204, 1000].map(niceMax)).toEqual([1, 5, 20, 500, 1000]);
    const rows = [{ v: 2 }, { v: null }, { v: 10 }];
    expect(sortRows(rows, (row) => row.v, true).map((row) => row.v)).toEqual([10, 2, null]);
    expect(sortRows(rows, (row) => row.v, false).map((row) => row.v)).toEqual([2, 10, null]);
  });

  it("shows a chart as a table", async () => {
    render(<TrendChart title="Runs" labels={["Mon", "Tue"]} series={[{ id: "a", label: "Done", values: [4, null] }]} />);
    expect(screen.getByRole("img")).toHaveAccessibleName("Runs, Mon to Tue. Done: latest No data");
    await userEvent.click(screen.getByRole("button", { name: "Table" }));
    expect(screen.getByRole("row", { name: "Mon 4" })).toBeInTheDocument();
  });

  it("caps the meter but says the real number", () => {
    render(<UsageMeter label="Runs" used={12} limit={10} />);
    expect(screen.getByRole("meter", { name: "Runs" })).toHaveAttribute("aria-valuenow", "10");
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "12 of 10");
    expect(screen.getByText("Limit reached.")).toBeInTheDocument();
  });

  it("sorts, selects a page and keeps other pages selected", async () => {
    const onSelect = vi.fn();
    render(<DataTable title="Rows" rows={["b", "c", "a"]} rowId={(row) => row} pageSize={2} onSelect={onSelect} columns={[{ id: "n", header: "Name", value: (row) => row }]} />);
    await userEvent.click(screen.getByRole("button", { name: "Name" }));
    expect(screen.getByRole("columnheader")).toHaveAttribute("aria-sort", "ascending");
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all rows on this page" }));
    expect(onSelect).toHaveBeenLastCalledWith(["a", "b"]);
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Select c" }));
    expect(onSelect).toHaveBeenLastCalledWith(["a", "b", "c"]);
  });
});

describe("chat", () => {
  it("sends on Enter, not on Shift Enter, and stops a running answer", async () => {
    const onSend = vi.fn();
    const onStop = vi.fn();
    const { rerender } = render(<ChatComposer onSend={onSend} />);
    await userEvent.type(screen.getByRole("textbox"), "One{Shift>}{Enter}{/Shift}two{Enter}");
    expect(onSend).toHaveBeenCalledExactlyOnceWith("One\ntwo", []);
    expect(screen.getByRole("textbox")).toHaveValue("");
    rerender(<ChatComposer onSend={onSend} running onStop={onStop} />);
    await userEvent.type(screen.getByRole("textbox"), "Next{Enter}");
    expect(onSend).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(onStop).toHaveBeenCalledOnce();
  });

  it("changes the model", async () => {
    const onChange = vi.fn();
    render(<ModelPicker models={[{ id: "a", name: "Quick" }, { id: "b", name: "Careful" }]} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Model: Quick" }));
    await userEvent.click(await screen.findByRole("radio", { name: "Careful" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("numbers sources and skips unknown ones", () => {
    render(<SourcedAnswer parts={[{ text: "Yes.", sourceIds: ["gone", "b"] }]} sources={[{ id: "a", title: "First" }, { id: "b", title: "Second" }]} />);
    const link = screen.getByRole("link", { name: "Source 2: Second" });
    expect(document.getElementById(link.getAttribute("href")!.slice(1))).toHaveTextContent("Second");
  });
});

describe("traces", () => {
  const spans = [
    { id: "a", name: "Run", startMs: 0, endMs: 100 }, { id: "c", parentId: "a", name: "Later", startMs: 40, endMs: 90 },
    { id: "b", parentId: "a", name: "First", startMs: 10, endMs: 60 }, { id: "d", parentId: "gone", name: "Lost", startMs: 5 },
  ];

  it("orders spans as a tree and never overlaps them", () => {
    expect(traceRows(spans).map(({ span, depth }) => `${span.id}${depth}`)).toEqual(["a0", "b1", "c1", "d0"]);
    expect(Object.fromEntries(flameLevels(spans))).toEqual({ a: 0, b: 1, c: 2, d: 3 });
  });

  it("folds a trace and zooms a flame graph", async () => {
    render(<><TraceWaterfall spans={spans} /><FlameGraph spans={spans} /></>);
    const trace = screen.getByRole("region", { name: "Trace" });
    await userEvent.click(within(trace).getByRole("button", { name: "Steps under Run" }));
    expect(within(trace).getAllByRole("listitem")).toHaveLength(2);
    const flame = screen.getByRole("region", { name: "Time by step" });
    await userEvent.click(within(flame).getByRole("button", { name: "First, 50ms" }));
    expect(within(flame).getByRole("status")).toHaveTextContent("First, 50ms");
    await userEvent.click(within(flame).getByRole("button", { name: "Whole run" }));
    expect(within(flame).getAllByRole("listitem")).toHaveLength(4);
  });

  it("adds, moves and removes steps inside a branch", async () => {
    const onChange = vi.fn();
    function Flow() {
      const [steps, setSteps] = useState<FlowStep[]>([{ id: "c", kind: "condition", title: "Big", yes: [{ id: "y", title: "Ask" }], no: [] }]);
      return <FlowEditor trigger="Mail" steps={steps} onChange={(next) => { onChange(next); setSteps(next); }} />;
    }
    render(<Flow />);
    await userEvent.click(within(screen.getByRole("group", { name: "Add if Big is yes" })).getByRole("button", { name: "Step" }));
    await userEvent.keyboard("Pay");
    const yes = () => (onChange.mock.lastCall![0] as FlowStep[])[0]!.yes!.map((step) => step.title);
    expect(yes()).toEqual(["Ask", "Pay"]);
    await userEvent.click(screen.getByRole("button", { name: "Move Pay up" }));
    expect(yes()).toEqual(["Pay", "Ask"]);
    expect(screen.getByDisplayValue("Pay")).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Remove Ask" }));
    expect(yes()).toEqual(["Pay"]);
  });
});
