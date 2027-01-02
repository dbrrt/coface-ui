import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CommentsPanel,
  PromptHistory,
  RewindBranches,
  RunControls,
  ThinkingState,
  TooltipProvider,
  type PanelComment,
  type PromptTurn,
  type RewindBranch,
  type ThinkingStep,
} from "./index.js";

function mockReducedMotion(matches: boolean) {
  const original = window.matchMedia;
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)" ? matches : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as typeof window.matchMedia;
  return () => {
    window.matchMedia = original;
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("ThinkingState", () => {
  const steps: ThinkingStep[] = [
    {
      id: "s1",
      kind: "search",
      label: "Searching filings",
      detail: "Checking Q1 revenue.",
      sources: [{ label: "Q1 report", href: "https://filings.example.com/q1" }],
      moreSources: [{ label: "Memo", domain: "internal" }],
    },
    { id: "s2", kind: "plan", label: "Drafting summary" },
  ];

  it("reveals steps over time, ticks elapsed seconds, and calls onDone once", () => {
    vi.useFakeTimers();
    const restore = mockReducedMotion(false);
    const onDone = vi.fn();
    try {
      render(
        <TooltipProvider>
          <ThinkingState steps={steps} stepMs={1000} onDone={onDone} doneLabel="Done reasoning" />
        </TooltipProvider>,
      );

      expect(screen.getByText("Thinking…")).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("Searching filings");
      expect(screen.getAllByRole("listitem")).toHaveLength(1);
      expect(screen.queryByText("Drafting summary")).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(screen.getByRole("status")).toHaveTextContent("Drafting summary");
      expect(screen.getAllByRole("listitem")).toHaveLength(2);
      expect(onDone).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(screen.getByText("Done reasoning")).toBeInTheDocument();
      expect(screen.getByText(/^Worked for \d+s$/)).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(/Worked for \d+s\. Done reasoning\./);
      expect(onDone).toHaveBeenCalledTimes(1);
    } finally {
      restore();
    }
  });

  it("expands hidden sources and collapses the step panel with inert", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TooltipProvider>
        <ThinkingState steps={steps} stepMs={0} />
      </TooltipProvider>,
    );

    expect(screen.queryByText("Memo")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "+1 more" }));
    expect(screen.getByText("Memo")).toBeInTheDocument();

    const toggle = screen.getByRole("button", { name: /Worked for/ });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(container.querySelector(".cf-ts-clip")).toHaveAttribute("inert");
  });

  it("shows the completed state immediately under reduced motion and ignores loop", () => {
    vi.useFakeTimers();
    const restore = mockReducedMotion(true);
    const onDone = vi.fn();
    try {
      render(
        <TooltipProvider>
          <ThinkingState steps={steps} stepMs={1000} loop onDone={onDone} />
        </TooltipProvider>,
      );
      expect(screen.getByText("Finished thinking")).toBeInTheDocument();
      expect(onDone).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(screen.getByText("Finished thinking")).toBeInTheDocument();
      expect(onDone).toHaveBeenCalledTimes(1);
    } finally {
      restore();
    }
  });

  it("has no accessibility violations", async () => {
    const restore = mockReducedMotion(false);
    try {
      const { container } = render(
        <TooltipProvider>
          <ThinkingState steps={steps} stepMs={0} />
        </TooltipProvider>,
      );
      expect((await axe.run(container)).violations).toEqual([]);
    } finally {
      restore();
    }
  });
});

describe("CommentsPanel", () => {
  const now = Date.now();
  const baseComments: PanelComment[] = [
    {
      id: "c1",
      author: { name: "Ana", role: "Lead" },
      text: "/edit Shorten the intro paragraph",
      createdAt: now - 120_000,
    },
    {
      id: "c2",
      author: { name: "Renewal agent", kind: "agent" },
      text: "Checked the 2025 master agreement.",
      createdAt: now - 600_000,
    },
    {
      id: "c3",
      author: { name: "Tom" },
      text: "Already approved.",
      createdAt: now - 3600_000,
      resolved: true,
    },
  ];

  it("filters tabs with keyboard navigation and resolves comments", async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <CommentsPanel defaultComments={baseComments} onClose={() => {}} />
      </TooltipProvider>,
    );

    const openTab = screen.getByRole("tab", { name: /Open/ });
    const resolvedTab = screen.getByRole("tab", { name: /Resolved/ });
    const allTab = screen.getByRole("tab", { name: /All/ });

    expect(openTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Shorten the intro paragraph")).toBeInTheDocument();
    expect(screen.queryByText("Already approved.")).not.toBeInTheDocument();

    act(() => openTab.focus());
    await user.keyboard("{ArrowRight}");
    expect(resolvedTab).toHaveFocus();
    expect(resolvedTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Already approved.")).toBeInTheDocument();

    await user.keyboard("{End}");
    expect(allTab).toHaveFocus();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);

    const resolveBtn = screen.getByRole("button", { name: "Resolve comment by Ana" });
    await user.click(resolveBtn);
    expect(screen.getByRole("button", { name: "Reopen comment by Ana" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Resolved comment by Ana.");
  });

  it("runs /edit commands and shows applied badge or error alert", async () => {
    const user = userEvent.setup();
    let resolveEdit!: () => void;
    const onRunEdit = vi.fn(
      () => new Promise<void>((resolve) => {
        resolveEdit = resolve;
      }),
    );

    render(<CommentsPanel defaultComments={baseComments} onRunEdit={onRunEdit} />);

    await user.click(screen.getByRole("button", { name: "Run edit" }));
    expect(onRunEdit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Running…" })).toHaveAttribute("aria-busy", "true");

    act(() => resolveEdit());
    expect(await screen.findByText("Applied")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Edit applied.");

    // Failing edit path
    const failing = vi.fn().mockRejectedValue(new Error("boom"));
    const { unmount } = render(<CommentsPanel defaultComments={[baseComments[0]!]} onRunEdit={failing} />);
    await user.click(screen.getByRole("button", { name: "Run edit" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not run edit");
    unmount();
  });

  it("submits comments on Enter, preserves newline on Shift+Enter, and sorts via radio menu", async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<CommentsPanel defaultComments={baseComments} onAdd={onAdd} />);

    const box = screen.getByRole("textbox", { name: "Add a comment" });
    await user.type(box, "/edit Fix date");
    expect(screen.getByText("/edit command")).toBeInTheDocument();
    await user.keyboard("{Enter}");
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ text: "/edit Fix date" }));
    expect(box).toHaveValue("");

    await user.type(box, "Line 1{Shift>}{Enter}{/Shift}Line 2");
    expect(box).toHaveValue("Line 1\nLine 2");

    await user.click(screen.getByRole("button", { name: "Newest" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Oldest" }));
    expect(screen.getByRole("button", { name: "Oldest" })).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <TooltipProvider>
        <CommentsPanel defaultComments={baseComments} onRunEdit={() => {}} onClose={() => {}} />
      </TooltipProvider>,
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });
});

describe("RunControls", () => {
  it("renders inline steer notes, handles Enter/Alt+Enter/Esc shortcuts, and manages mode and permissions", async () => {
    const user = userEvent.setup();
    const onSteer = vi.fn();
    const onQueue = vi.fn();
    const onStop = vi.fn();
    const onUnqueue = vi.fn();

    render(
      <TooltipProvider>
        <RunControls
          status="running"
          agent={{ id: "a1", name: "Collections" }}
          prompt="Audit overdue invoices"
          answer="Checking three invoices now."
          steers={[{ at: 8, text: "Skip disputed ones" }]}
          queue={[{ id: "q1", text: "Export CSV" }]}
          context={0.85}
          onSteer={onSteer}
          onQueue={onQueue}
          onStop={onStop}
          onUnqueue={onUnqueue}
        />
      </TooltipProvider>,
    );

    expect(screen.getByText("Skip disputed ones")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Context usage: 85%" })).toHaveAttribute("data-warn", "true");

    const textarea = screen.getByRole("textbox", { name: "Steer or queue a message for Collections" });
    await user.type(textarea, "Be concise{Enter}");
    expect(onSteer).toHaveBeenCalledWith("Be concise");

    await user.type(textarea, "Then email summary");
    fireEvent.keyDown(textarea, { key: "Enter", altKey: true });
    expect(onQueue).toHaveBeenCalledWith("Then email summary");

    await user.click(screen.getByRole("button", { name: "Remove queued message: Export CSV" }));
    expect(onUnqueue).toHaveBeenCalledWith("q1");

    // Permission menu opens and Escape closes the menu without stopping the run.
    const permTrigger = screen.getByRole("button", { name: "Permissions: Ask first" });
    await user.click(permTrigger);
    await user.click(await screen.findByRole("menuitemradio", { name: /Full access/ }));
    expect(screen.getByRole("button", { name: "Permissions: Full access" })).toHaveAttribute("data-danger", "true");

    // Switching to Chat hides permissions.
    await user.click(screen.getByRole("radio", { name: "Chat" }));
    expect(screen.queryByRole("button", { name: /Permissions:/ })).not.toBeInTheDocument();

    // Escape stops the running turn.
    await user.keyboard("{Escape}");
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it("shows Resume, Retry, and Dismiss when stopped, and sends when idle", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    const onResume = vi.fn();
    const onRetry = vi.fn();
    const onDismiss = vi.fn();

    const { rerender } = render(
      <TooltipProvider>
        <RunControls
          status="stopped"
          agent={{ id: "a1", name: "Helper" }}
          prompt="Draft report"
          answer="One two three"
          onSend={onSend}
          onResume={onResume}
          onRetry={onRetry}
          onDismiss={onDismiss}
        />
      </TooltipProvider>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Stopped at 3 words");
    await user.click(screen.getByRole("button", { name: "Resume" }));
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await user.click(screen.getByRole("button", { name: "Dismiss run" }));
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);

    rerender(
      <TooltipProvider>
        <RunControls status="idle" agent={{ id: "a1", name: "Helper" }} onSend={onSend} />
      </TooltipProvider>,
    );
    const box = screen.getByRole("textbox", { name: "Message Helper" });
    await user.type(box, "Start over{Enter}");
    expect(onSend).toHaveBeenCalledWith("Start over");
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <TooltipProvider>
        <RunControls
          status="running"
          agent={{ id: "a1", name: "Helper" }}
          prompt="Check account"
          answer="Working on it"
          queue={[{ id: "q1", text: "Follow up" }]}
          context={0.5}
          onSteer={() => {}}
          onQueue={() => {}}
          onUnqueue={() => {}}
          onStop={() => {}}
        />
      </TooltipProvider>,
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });
});

describe("PromptHistory", () => {
  const turns: PromptTurn[] = [
    { id: "t1", prompt: "Scaffold service", files: ["src/service/"], cost: 0.1 },
    { id: "t2", parent: "t1", prompt: "Old approach", files: ["src/very-long-implementation-name.ts"], cost: 0.05 },
    { id: "t3", parent: "t1", prompt: "Clean approach", files: ["src/app.ts", "src/app.test.ts"], cost: 0.15 },
  ];

  it("renders branches, opens abandoned versions, supports arrow keys, and edits active prompts", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const onEdit = vi.fn();

    render(
      <PromptHistory
        chat="billing"
        turns={turns}
        head="t3"
        onOpen={onOpen}
        onEdit={onEdit}
      />,
    );

    expect(screen.getByText("3 prompts")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("3 prompts, 2 versions");
    expect(screen.getByText("$0.30")).toBeInTheDocument();

    const rows = screen.getAllByRole("button");
    expect(rows[2]).toHaveAttribute("aria-current", "step");

    // Keyboard navigation
    act(() => rows[2]!.focus());
    await user.keyboard("{ArrowUp}");
    expect(rows[1]).toHaveFocus();
    await user.keyboard("{Home}");
    expect(rows[0]).toHaveFocus();
    await user.keyboard("{End}");
    expect(rows[2]).toHaveFocus();

    // Open abandoned version
    await user.click(rows[1]!);
    expect(onOpen).toHaveBeenCalledWith(turns[1]);

    // Edit active turn
    await user.click(rows[2]!);
    const input = screen.getByRole("textbox", { name: "Edit prompt" });
    expect(input).toHaveFocus();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();

    await user.clear(input);
    await user.type(input, "Cleaner approach with tests");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(onEdit).toHaveBeenCalledWith(turns[2], "Cleaner approach with tests");
  });

  it("renders passive draft without stealing focus and supports writing state", () => {
    render(
      <PromptHistory
        turns={[
          ...turns,
          { id: "t4", parent: "t3", prompt: "Streaming docs", status: "writing", files: ["README.md"] },
        ]}
        head="t4"
        draft={{ id: "t3", text: "Preview draft" }}
      />,
    );

    const input = screen.getByRole("textbox", { name: "Edit prompt" });
    expect(input).toHaveValue("Preview draft");
    expect(input).toHaveAttribute("readonly");
    expect(input).not.toHaveFocus();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <PromptHistory chat="billing" turns={turns} head="t3" onOpen={() => {}} onEdit={() => {}} />,
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });
});

describe("RewindBranches", () => {
  const branches: RewindBranch[] = [
    {
      id: "b1",
      name: "Attempt 1",
      checkpoints: [{ id: "cp1", label: "Plan", at: 5 }],
      tasks: [
        { id: "k1", label: "Inspect", start: 0, end: 5, tokens: 10_000 },
        { id: "k2", label: "Migrate", start: 5, end: 12, tokens: 20_000, failed: true },
      ],
      result: { ok: false, label: "Migration failed" },
    },
    {
      id: "b2",
      name: "Attempt 2",
      parent: "b1",
      checkpoint: "cp1",
      tasks: [
        { id: "k3", label: "Safe migrate", start: 5, end: 14, tokens: 15_000 },
      ],
      result: { ok: true, label: "Passed" },
    },
  ];

  it("shows the final state immediately when autoPlay is false or reduced motion is on, with context bars", async () => {
    const user = userEvent.setup();
    const restore = mockReducedMotion(true);
    try {
      const { container } = render(
        <RewindBranches title="Retries" branches={branches} autoPlay />,
      );

      expect(screen.getByRole("button", { name: "Play" })).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByRole("button", { name: "Replay" })).toBeInTheDocument();
      expect(screen.getByText("Passed")).toBeInTheDocument();
      expect(
        screen.getByRole("img", {
          name: "Attempt 2: 25k of 200k tokens, 10k restored from checkpoint",
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("img", {
          name: "Attempt 1: 10k of 200k tokens, 20k dropped on rewind",
        }),
      ).toBeInTheDocument();

      // Focusing Attempt 1 dims Attempt 2
      const attempt1Btn = screen.getByRole("button", { name: /Attempt 1, initial run/ });
      act(() => attempt1Btn.focus());
      await waitFor(() => {
        const lanes = container.querySelectorAll(".cf-rb-lane");
        expect(lanes[0]).not.toHaveAttribute("data-dim");
        expect(lanes[1]).toHaveAttribute("data-dim", "true");
      });

      // Clicking Play switches to Pause
      await user.click(screen.getByRole("button", { name: "Play" }));
      expect(screen.getByRole("button", { name: "Pause" })).toHaveAttribute("aria-pressed", "true");
    } finally {
      restore();
    }
  });

  it("renders empty state cleanly and has no accessibility violations", async () => {
    const { container, rerender } = render(
      <RewindBranches title="Retries" branches={branches} autoPlay={false} />,
    );
    expect((await axe.run(container)).violations).toEqual([]);

    rerender(<RewindBranches title="Retries" branches={[]} />);
    expect(screen.getByText("No attempts recorded.")).toBeInTheDocument();
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
