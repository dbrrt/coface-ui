import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { useState, type ComponentType } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AgentPlan, AlertDialog, ApprovalCard, Avatar, Button, Checkbox, Dialog, DropdownMenu, formatDuration, Pagination,
  SegmentedControl, Select, Switch, TextArea, TextField, ToolCallCard, type PlanStep,
} from "./index.js";
import { pageWindow } from "./components/navigation.js";

type StoryModule = Record<string, ComponentType>;
const modules = import.meta.glob<StoryModule>("./stories/*.stories.tsx", { eager: true });
const stories = Object.entries(modules).flatMap(([file, module]) =>
  Object.entries(module).filter(([name]) => name !== "default").map(([name, Story]) => [`${file} ${name}`, Story] as const),
);

describe("every story", () => {
  it.each(stories)("%s renders on the server and has no axe violations", async (_, Story) => {
    expect(renderToString(<Story />)).not.toBe("");
    const { container } = render(<Story />);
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
    screen.getByRole("combobox", { name: "Team" }).focus();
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
});
