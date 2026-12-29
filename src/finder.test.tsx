import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { AgentFinder, type FinderAgent } from "./index.js";

const agents: FinderAgent[] = [
  {
    id: "writer",
    name: "Writer",
    status: "waiting",
    model: "claude-sonnet-4",
    task: "Draft customer summary",
    tokens: 2_400_000_000,
    cost: 4.5,
    updated: "2m ago",
    children: [
      { id: "sub-1", name: "Editor", status: "done", model: "claude-haiku-4", tokens: 12_000, cost: 0.03 },
      { id: "sub-2", name: "Translator", status: "running", model: "claude-sonnet-4", progress: 0.5, tokens: 45_000 },
    ],
    files: [
      {
        id: "f-log",
        name: "staging-login.log",
        tool: "browser.verify",
        detail: "Timeout calling OAuth endpoint",
        size: 8_192,
        duration: 4_200,
        updated: "1m ago",
        failed: true,
        request: { url: "https://staging.local/login", method: "POST" },
        response: { status: 502, error: "upstream_timeout" },
      },
    ],
  },
  {
    id: "researcher",
    name: "Researcher",
    status: "running",
    model: "gpt-4.1",
    task: "Scan release PRs",
    tokens: 18_250,
    cost: 0.14,
    updated: "Just now",
  },
  {
    id: "notifier",
    name: "Notifier",
    status: "idle",
  },
];

describe("AgentFinder", () => {
  it("renders accessible names, folders-first sorting, and navigates into folders with history", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const onSelect = vi.fn();

    render(
      <AgentFinder
        title="Release Run"
        subtitle="Started 14:22"
        agents={agents}
        onOpen={onOpen}
        onSelect={onSelect}
      />,
    );

    const listbox = screen.getByRole("listbox", { name: /Release Run contents/i });
    const options = within(listbox).getAllByRole("option");
    expect(options).toHaveLength(3);
    expect(options[0]).toHaveAccessibleName("Writer, Waiting, 2 subagents, 1 document");
    expect(options[1]).toHaveAccessibleName("Researcher, Running, empty folder");
    expect(options[2]).toHaveAccessibleName("Notifier, empty folder");

    // Roving tabindex: only one item in tab order.
    expect(options[0]).toHaveAttribute("tabindex", "0");
    expect(options[1]).toHaveAttribute("tabindex", "-1");

    // Click selects and notifies onSelect.
    await user.click(options[0]!);
    expect(onSelect).toHaveBeenCalledWith(agents[0]);

    // Double-click opens Writer folder (subagents sorted before documents).
    await user.dblClick(options[0]!);
    expect(onOpen).toHaveBeenCalledWith(agents[0]);

    const innerOptions = within(screen.getByRole("listbox", { name: /Writer contents/i })).getAllByRole("option");
    expect(innerOptions).toHaveLength(3);
    expect(innerOptions[0]).toHaveAccessibleName("Editor, Done, empty folder");
    expect(innerOptions[1]).toHaveAccessibleName("Translator, Running, empty folder");
    expect(innerOptions[2]).toHaveAccessibleName("staging-login.log, Log file, failed");

    // History Back & Forward buttons.
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("listbox", { name: /Release Run contents/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Forward" }));
    expect(screen.getByRole("listbox", { name: /Writer contents/i })).toBeInTheDocument();

    // Backspace navigates up to parent folder.
    fireEvent.keyDown(screen.getByRole("listbox", { name: /Writer contents/i }), { key: "Backspace" });
    expect(screen.getByRole("listbox", { name: /Release Run contents/i })).toBeInTheDocument();
  });

  it("supports spatial arrow keys, Home/End, and Alt+Arrow icon arrangement", async () => {
    const onArrange = vi.fn();
    render(<AgentFinder title="Release Run" agents={agents} onArrange={onArrange} />);

    const options = screen.getAllByRole("option");
    options[0]!.focus();

    // ArrowRight moves to Researcher.
    fireEvent.keyDown(options[0]!, { key: "ArrowRight" });
    expect(options[1]).toHaveAttribute("aria-selected", "true");

    // End jumps to last item, Home jumps back to first.
    fireEvent.keyDown(options[1]!, { key: "End" });
    expect(options[2]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(options[2]!, { key: "Home" });
    expect(options[0]).toHaveAttribute("aria-selected", "true");

    // Alt+ArrowRight moves the selected icon and invokes onArrange.
    fireEvent.keyDown(options[0]!, { key: "ArrowRight", altKey: true });
    expect(onArrange).toHaveBeenCalledTimes(1);
    const [positions, folder] = onArrange.mock.calls[0]!;
    expect(folder).toBeNull();
    expect(positions.writer).toBeDefined();
    expect(positions.writer.x).toBeGreaterThan(16);
  });

  it("supports List view treegrid expand/collapse and compact vs full token display", async () => {
    const user = userEvent.setup();
    render(<AgentFinder title="Release Run" defaultView="list" agents={agents} />);

    const grid = screen.getByRole("treegrid", { name: /Release Run contents/i });
    const rows = within(grid).getAllByRole("row");
    // 1 header row + 3 top-level agents
    expect(rows).toHaveLength(4);
    expect(rows[1]).toHaveAttribute("aria-expanded", "false");
    // Compact token count in list view
    expect(within(rows[1]!).getByText("2.4B")).toBeInTheDocument();

    // Select Writer and verify full token count in preview inspector
    await user.click(rows[1]!);
    expect(screen.getByText("2,400,000,000")).toBeInTheDocument();

    // ArrowRight expands Writer inline in the treegrid
    rows[1]!.focus();
    fireEvent.keyDown(rows[1]!, { key: "ArrowRight" });
    expect(within(grid).getAllByRole("row")).toHaveLength(7);
    expect(screen.getByRole("row", { name: /staging-login\.log, Log file, failed/i })).toBeInTheDocument();

    // ArrowLeft collapses Writer back
    fireEvent.keyDown(rows[1]!, { key: "ArrowLeft" });
    expect(within(grid).getAllByRole("row")).toHaveLength(4);
  });

  it("opens Quick Look with Space for tool-call payloads and Get Info dialog", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<AgentFinder title="Release Run" agents={agents} onAction={onAction} />);

    // Open Writer folder
    await user.dblClick(screen.getByRole("option", { name: /^Writer,/ }));
    const fileOpt = screen.getByRole("option", { name: /staging-login\.log/ });
    fileOpt.focus();

    // Press Space to open Quick Look
    fireEvent.keyDown(fileOpt, { key: " " });
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("staging-login.log")).toBeInTheDocument();
    expect(within(dialog).getByText(/upstream_timeout/)).toBeInTheDocument();

    // Switch to Request tab
    await user.click(within(dialog).getByRole("tab", { name: "Request" }));
    expect(within(dialog).getByText(/https:\/\/staging\.local\/login/)).toBeInTheDocument();

    // Retry button fires onAction("retry", parentAgent, file)
    await user.click(within(dialog).getByRole("button", { name: "Retry" }));
    expect(onAction).toHaveBeenCalledWith("retry", agents[0], agents[0]!.files![0]);

    // Open Get Info sheet/dialog from toolbar button
    await user.click(screen.getByRole("button", { name: "Get Info" }));
    const infoDialog = await screen.findByRole("dialog");
    expect(within(infoDialog).getByText(/Info/)).toBeInTheDocument();
  });

  it("opens context menu via Shift+F10, supports keyboard navigation and first-letter jump", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<AgentFinder title="Release Run" agents={agents} onAction={onAction} />);

    const researcher = screen.getByRole("option", { name: /^Researcher,/ });
    researcher.focus();
    fireEvent.keyDown(researcher, { key: "F10", shiftKey: true });

    const menu = await screen.findByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: /Pause/ })).toBeInTheDocument();

    // First-letter jump to "Pause"
    fireEvent.keyDown(menu, { key: "p" });
    await user.click(within(menu).getByRole("menuitem", { name: /Pause/ }));
    expect(onAction).toHaveBeenCalledWith("pause", agents[1]);

    // Reopen and close with Escape
    fireEvent.keyDown(researcher, { key: "F10", shiftKey: true });
    const reopened = await screen.findByRole("menu");
    fireEvent.keyDown(reopened, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });

  it("filters across nested items with search and clears cleanly", async () => {
    const user = userEvent.setup();
    render(<AgentFinder title="Release Run" agents={agents} />);

    const search = screen.getByPlaceholderText("Search");
    await user.type(search, "staging");

    const matches = screen.getAllByRole("option");
    expect(matches).toHaveLength(1);
    expect(matches[0]).toHaveAccessibleName("staging-login.log, Log file, failed");

    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getAllByRole("option")).toHaveLength(3);
  });

  it("has no axe accessibility violations in Icon View or List View", async () => {
    const { container, rerender } = render(<AgentFinder title="Release Run" agents={agents} />);
    const iconResults = await axe.run(container);
    expect(iconResults.violations).toEqual([]);

    rerender(<AgentFinder title="Release Run" view="list" agents={agents} />);
    const listResults = await axe.run(container);
    expect(listResults.violations).toEqual([]);
  });
});
