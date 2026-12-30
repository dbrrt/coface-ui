import { act, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DecisionInbox, type InboxDecision } from "./index.js";

// In a file of its own: focus under fake timers breaks the focus of Base UI menus in later tests.
afterEach(() => void vi.useRealTimers());

const decisions: InboxDecision[] = [
  { id: "9", title: "First", primary: { label: "Yes", done: "Agreed" }, secondary: "No" },
  { id: "5", title: "Second", primary: "Accept", secondary: "Decline", collapsed: true },
];
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe("DecisionInbox", () => {
  it("confirms, folds away, opens the next and keeps the focus", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const onDecide = vi.fn();
    render(<DecisionInbox decisions={decisions} onDecide={onDecide} />);
    const second = screen.getByRole("button", { name: "Second" });
    expect(second).toHaveAttribute("aria-expanded", "false");
    const yes = screen.getByRole("button", { name: "Yes" });
    act(() => yes.focus());
    fireEvent.click(yes);
    expect(onDecide).toHaveBeenCalledWith(decisions[0], "primary");
    expect(screen.getByRole("status")).toHaveTextContent("First: Agreed. 1 left.");
    expect(screen.getByText("1 open")).toBeInTheDocument();
    expect(document.activeElement).toHaveTextContent("Agreed");
    await wait(1_400);
    expect(second).toHaveAttribute("aria-expanded", "true");
    expect(second).toHaveFocus();
    await wait(300);
    expect(screen.queryByText("First")).not.toBeInTheDocument();

    const decline = screen.getByRole("button", { name: "Decline" });
    act(() => decline.focus());
    fireEvent.click(decline);
    expect(screen.getByRole("status")).toHaveTextContent("Second: Answered: Decline. None left.");
    await wait(1_400);
    expect(screen.getByRole("heading", { name: "Decisions" })).toHaveFocus();
    await wait(300);
    expect(screen.getByText("Nothing to decide")).toBeInTheDocument();
  });

  it("still confirms answers that leave the list at once, in their old place", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const all = [{ id: "x", title: "Top", primary: "Go", secondary: "Stop" }, ...decisions];
    const { rerender } = render(<DecisionInbox decisions={all} />);
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    rerender(<DecisionInbox decisions={all.filter(({ id }) => id !== "9")} />);
    expect(screen.getAllByRole("listitem").map((row) => row.textContent)).toEqual(["TopGoStop", "AgreedFirst", "SecondAcceptDecline"]);
    await wait(1_700);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("brings the answers back when saving fails", async () => {
    let fail = () => {};
    render(<DecisionInbox decisions={decisions} onDecide={() => new Promise((_, reject) => { fail = () => reject(new Error("offline")); })} />);
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(screen.getByRole("button", { name: /Yes/ })).toHaveAttribute("aria-busy", "true");
    await act(async () => fail());
    expect(screen.getByText("Could not save the answer. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Yes" })).not.toHaveAttribute("aria-busy");
    expect(screen.getByText("2 open")).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<DecisionInbox decisions={decisions} />);
    expect((await axe.run(container)).violations).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
