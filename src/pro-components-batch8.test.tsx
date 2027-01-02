import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AgentScore, AgentVitals, QuickChat, TooltipProvider, type QuickChatProps, type QuickChatTurn, type Vital } from "./index.js";

const vitals: Vital[] = [
  { id: "context", label: "Context", value: 72, max: 100, unit: "%" },
  { id: "budget", label: "Budget", value: 31, max: 50, format: (n) => `€${Math.round(n)}` },
  { id: "tools", label: "Tool calls", value: 250, max: 200 },
];

describe("AgentScore", () => {
  it("reads the final score with its level, and counts up to it", async () => {
    const { container } = render(<AgentScore title="Health" score={8.4} />);
    expect(screen.getByText("8.4 of 10,")).toBeInTheDocument();
    expect(screen.getByText("Excellent")).toBeInTheDocument();
    expect(container.querySelector(".cf-av-count > :last-child")).toHaveTextContent("0");
    await waitFor(() => expect(container.querySelector(".cf-av-count > :last-child")).toHaveTextContent("8.4"));
    expect(container.querySelector<HTMLElement>(".cf-av-marker")!.style.left).toBe("84%");
  });

  it.each([[0, "Poor"], [2.5, "Fair"], [5, "Good"], [12, "Excellent"], [-1, "Poor"]])("names a score of %s %s", (score, level) => {
    render(<AgentScore title="Health" score={score} view="dial" />);
    expect(screen.getByText(level)).toBeInTheDocument();
  });

  it("is a link, a button or plain content", async () => {
    const onOpen = vi.fn();
    const { rerender } = render(<AgentScore title="Health" score={5} href="#agent" />);
    expect(screen.getByRole("link", { name: "Health" })).toHaveAttribute("href", "#agent");
    rerender(<AgentScore title="Health" score={5} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole("button", { name: "Health" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    rerender(<AgentScore title="Health" score={5} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("AgentVitals", () => {
  it.each(["bars", "gauges", "rings"] as const)("reads every number with its limit as %s, without accessibility violations", async (view) => {
    const { container } = render(<AgentVitals title="Limits" view={view} vitals={vitals} total={{ label: "Tokens", value: 1_200_000 }} href="#limits" />);
    expect(screen.getByText("Context: 72 of 100%")).toBeInTheDocument();
    expect(screen.getByText("Budget: €31 of €50")).toBeInTheDocument();
    expect(screen.getByText("Tokens: 1.2M")).toBeInTheDocument();
    expect((await axe.run(container)).violations).toEqual([]);
  });

  it("never draws more than the limit", async () => {
    const { container } = render(<AgentVitals title="Limits" vitals={vitals} />);
    await waitFor(() => expect(container.querySelector<HTMLElement>("[data-vital=tools] .cf-av-bar > span")!.style.width).toBe("100%"));
    expect(screen.getByText("Tool calls: 250 of 200")).toBeInTheDocument();
  });

  it("dims the others while one is pointed at", () => {
    const { container } = render(<AgentVitals title="Limits" vitals={vitals} href="#limits" />);
    const items = [...container.querySelectorAll<HTMLElement>("[data-vital]")];
    items.forEach((item, index) => {
      item.getBoundingClientRect = () => new DOMRect(index * 100, 0, 90, 50);
    });
    const card = container.querySelector("section")!;
    fireEvent(card, new MouseEvent("pointermove", { bubbles: true, clientX: 120, clientY: 10 }));
    expect(items.map((item) => item.hasAttribute("data-dim"))).toEqual([true, false, true]);
    fireEvent(card, new MouseEvent("pointermove", { bubbles: true, clientX: 95, clientY: 10 }));
    expect(items.some((item) => item.hasAttribute("data-dim"))).toBe(false);
  });
});

const finished: QuickChatTurn = {
  id: "1", message: "Turn Notes into a short deck, shortly", status: "done", label: "Finished", durationMs: 42_000,
  answer: "The deck is ready.", result: { label: "Q4", files: ["a.pdf", "b.pdf"] },
};

function Chat(props: Partial<QuickChatProps>) {
  const [turns, setTurns] = useState<QuickChatTurn[]>(props.turns ?? []);
  return (
    <TooltipProvider>
      <QuickChat
        onSend={(message) => setTurns((list) => [...list, { id: String(list.length), message, status: "running", steps: ["Reading"] }])}
        onNew={() => setTurns([])}
        {...props}
        turns={turns}
      />
    </TooltipProvider>
  );
}

describe("QuickChat", () => {
  it("sends with Enter, keeps Shift+Enter for lines, and waits for the running turn", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    const { rerender } = render(<TooltipProvider><QuickChat turns={[]} onSend={onSend} defaultValue="Hello" /></TooltipProvider>);
    const field = screen.getByRole("textbox", { name: "Message Agent" });
    await user.type(field, "{Shift>}{Enter}{/Shift}there{Enter}");
    expect(onSend).toHaveBeenCalledExactlyOnceWith("Hello\nthere");
    expect(field).toHaveValue("");

    rerender(<TooltipProvider><QuickChat turns={[{ id: "1", message: "Hello", status: "running" }]} onSend={onSend} /></TooltipProvider>);
    expect(screen.getByRole("status")).toHaveTextContent("Agent is working");
    await user.type(field, "Next{Enter}");
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(field).toHaveValue("Next");
  });

  it("opens on the first message, and a new chat leaves an empty focused field", async () => {
    const user = userEvent.setup();
    const { container } = render(<Chat defaultValue="Make a deck" />);
    expect(container.querySelector(".cf-qc-clip")).toHaveAttribute("inert");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(container.querySelector(".cf-qc-clip")).not.toHaveAttribute("inert");
    expect(screen.getByText("Reading")).toHaveAttribute("aria-current", "step");
    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(container.querySelector(".cf-qc-clip")).toHaveAttribute("inert");
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(screen.getByRole("textbox")).toHaveFocus();
  });

  it("moves the focus between the title and the fold button", async () => {
    const user = userEvent.setup();
    render(<Chat turns={[finished]} title="Quarterly deck" />);
    await user.click(screen.getByRole("button", { name: "Fold chat" }));
    const title = screen.getByRole("button", { name: "Quarterly deck" });
    expect(title).toHaveFocus();
    expect(title).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await user.click(title);
    expect(screen.getByRole("button", { name: "Fold chat" })).toHaveFocus();
  });

  it("swaps only the whole word and hands over the new message", async () => {
    const user = userEvent.setup();
    const onSwap = vi.fn();
    render(<Chat turns={[finished]} mentions={[{ name: "Notes" }]} swaps={[[{ value: "short" }, { value: "long" }]]} onSwap={onSwap} />);
    expect(screen.getByText("Notes")).toHaveClass("cf-qc-mention");
    await user.click(screen.getByRole("button", { name: "short, change" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "long" }));
    expect(onSwap).toHaveBeenCalledExactlyOnceWith("1", "Turn Notes into a long deck, shortly");
  });

  it("offers the action and the files, then shows that the action was taken", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const onOpenResult = vi.fn();
    const props = { action: { label: "Share", doneLabel: "Shared" }, onAction, onOpenResult };
    const { unmount } = render(<Chat turns={[finished]} {...props} />);
    expect(screen.getByRole("status")).toHaveTextContent("The deck is ready.");
    await user.click(screen.getByRole("button", { name: "Share" }));
    await user.click(screen.getByRole("button", { name: /Q4\s*2 files/ }));
    expect(onAction).toHaveBeenCalledWith("1");
    expect(onOpenResult).toHaveBeenCalledWith("1");
    unmount();
    render(<Chat turns={[{ ...finished, acted: true }]} {...props} />);
    expect(screen.getByText("Shared")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeInTheDocument();
  });

  it("changes the model", async () => {
    const user = userEvent.setup();
    const onModelChange = vi.fn();
    render(<Chat turns={[finished]} models={[{ value: "a", label: "Fast" }, { value: "b", label: "Careful" }]} onModelChange={onModelChange} />);
    await user.click(screen.getByRole("button", { name: "Model: Fast" }));
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitemradio", { name: "Careful" }));
    expect(onModelChange).toHaveBeenCalledWith("b");
    expect(screen.getByRole("button", { name: "Model: Careful" })).toBeInTheDocument();
  });

  it.each([["running"], ["done"], ["failed"]] as const)("has no accessibility violations while %s", async (status) => {
    const { container } = render(<Chat turns={[{ ...finished, status, steps: ["Reading"] }]} />);
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
