import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import {
  AgentBoard,
  AgentCrew,
  AgentCursors,
  acceptSuggestion,
  formatCrewElapsed,
  type BoardAgent,
  type BoardDestination,
  type BoardLead,
  type BoardOutput,
  type BoardProject,
  type BoardUpdate,
  type CrewAgent,
  type CursorAgent,
  type DocBlock,
  type DocComment,
  type DocSuggestion,
} from "./index.js";

/* -------------------------------------------------------------------------- */
/*  AgentBoard                                                                */
/* -------------------------------------------------------------------------- */

const boardLeads: BoardLead[] = [
  { id: "l1", name: "Mira Vance", tone: "blue", agents: ["a1", "a2"] },
];

const boardAgents: BoardAgent[] = [
  { id: "a1", name: "Intake Bot", status: "working", tone: "blue" },
  { id: "a2", name: "Credit Bot", status: "waiting", tone: "purple" },
];

const boardProjects: BoardProject[] = [
  {
    id: "p1",
    name: "Nordic Review",
    source: "risk/nordic",
    needs: { agent: "Credit Bot", text: "Approve €180k cap" },
  },
  { id: "p2", name: "Ledger Rollout", source: "db/ledger" },
];

const boardOutputs: BoardOutput[] = [
  { id: "o1", name: "Memo #412" },
  { id: "o2", name: "PR #1084" },
];

const boardDestinations: BoardDestination[] = [
  { id: "d1", name: "Credit Committee", from: ["o1"] },
];

const boardUpdates: BoardUpdate[] = [
  { id: "u1", agent: "a1", project: "p1", output: "o1", text: "Parsed balance sheet", ref: "#412" },
  { id: "u2", agent: "a2", project: "p2", output: "o2", text: "Checked index lock", ref: "#1084" },
];

describe("AgentBoard", () => {
  it("renders up to 5 stacked rows, handles onOpen & onReview, and isolates highlighted chains", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const onReview = vi.fn();
    const onHighlight = vi.fn();

    render(
      <AgentBoard
        title="Org Flow"
        leads={boardLeads}
        agents={boardAgents}
        projects={boardProjects}
        outputs={boardOutputs}
        destinations={boardDestinations}
        updates={boardUpdates}
        onOpen={onOpen}
        onReview={onReview}
        onHighlight={onHighlight}
      />,
    );

    expect(screen.getByRole("list", { name: "Leads" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Agents" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Projects" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Outputs" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Destinations" })).toBeInTheDocument();

    // Focusing/hovering Intake Bot highlights its chain (a1 -> p1 -> o1 -> d1) and dims p2/o2
    const intakeBtn = screen.getByRole("button", { name: /Intake Bot: working, 1 update/i });
    fireEvent.focus(intakeBtn);
    expect(onHighlight).toHaveBeenCalledWith("a1");
    expect(intakeBtn).toHaveAttribute("data-highlighted", "true");

    const prBtn = screen.getByRole("button", { name: /PR #1084/i });
    expect(prBtn).toHaveAttribute("data-dimmed", "true");

    // Clicking a card invokes onOpen with typed target
    await user.click(intakeBtn);
    expect(onOpen).toHaveBeenCalledWith({
      kind: "agent",
      id: "a1",
      item: boardAgents[0],
    });

    // Review button on flagged project calls onReview without firing card onOpen
    onOpen.mockClear();
    const reviewBtn = screen.getByRole("button", { name: /^Review$/i });
    await user.click(reviewBtn);
    expect(onReview).toHaveBeenCalledWith(boardProjects[0]);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("omits optional rows when absent and announces newly arrived updates after initial mount", () => {
    const { rerender } = render(
      <AgentBoard
        agents={boardAgents}
        projects={boardProjects}
        updates={boardUpdates}
      />,
    );

    expect(screen.queryByRole("list", { name: "Leads" })).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Outputs" })).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Destinations" })).not.toBeInTheDocument();

    const liveRegion = screen.getByRole("status");
    expect(liveRegion).toHaveTextContent("");

    rerender(
      <AgentBoard
        agents={boardAgents}
        projects={boardProjects}
        updates={[
          ...boardUpdates,
          { id: "u3", agent: "a1", project: "p2", text: "Published migration summary" },
        ]}
      />,
    );

    expect(liveRegion).toHaveTextContent("Intake Bot: Published migration summary in Ledger Rollout");
  });

  it("settles without the optional rows when cards have a size", () => {
    // jsdom has no layout, so without this nothing is measured.
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 40));
    try {
      render(<AgentBoard title="Org Flow" agents={boardAgents} projects={boardProjects} />);
      expect(screen.getByRole("heading", { name: "Org Flow" })).toBeInTheDocument();
    } finally {
      rect.mockRestore();
    }
  });

  it("has zero axe accessibility violations", async () => {
    const { container } = render(
      <div className="cf-root">
        <AgentBoard
          title="Org Flow"
          leads={boardLeads}
          agents={boardAgents}
          projects={boardProjects}
          outputs={boardOutputs}
          destinations={boardDestinations}
          updates={boardUpdates}
          onOpen={() => {}}
          onReview={() => {}}
        />
      </div>,
    );
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/*  AgentCrew                                                                 */
/* -------------------------------------------------------------------------- */

const sampleCrewRoot: CrewAgent = {
  id: "lead",
  name: "Release Lead",
  status: "active",
  activity: "Coordinating checks",
  model: "claude-sonnet-4",
  context: 0.5,
  tokens: 100_000,
  contextLimit: 200_000,
  cost: 0.32,
  started: 1_000,
  tools: ["plan.split", "slack.post", "gh.pr", "locks.check", "extra.tool"],
  children: [
    {
      id: "gate",
      name: "Auth Verifier",
      status: "waiting",
      activity: "Waiting on secret rotation",
      context: 1.4, // clamped to 1 -> critical
      cost: 0.12,
      started: 2_000,
      ended: 67_000,
      last: { from: "Release Lead", text: "Check OAuth callback" },
    },
    {
      id: "canary",
      name: "Canary Probe",
      status: "failed",
      activity: "HTTP 502 timeout",
      context: Number.NaN, // safely ignored
      cost: Number.NaN,
    },
  ],
};

describe("AgentCrew", () => {
  it("formats elapsed durations cleanly", () => {
    expect(formatCrewElapsed(1_000, 46_000)).toBe("45s");
    expect(formatCrewElapsed(0, 125_000)).toBe("2m 5s");
  });

  it("navigates the tree by keyboard, switches projects, announces handoffs, and steers agents", async () => {
    const user = userEvent.setup();
    const onSteer = vi.fn();
    const onProjectChange = vi.fn();

    const { rerender } = render(
      <AgentCrew
        root={sampleCrewRoot}
        now={61_000}
        projects={[
          { id: "p1", name: "Release v2.14", working: 1, needsYou: 1 },
          { id: "p2", name: "VAT Audit", working: 2 },
        ]}
        defaultProject="p1"
        onProjectChange={onProjectChange}
        onSteer={onSteer}
        handoffs={[{ id: "h0", from: "lead", to: "gate" }]}
      />,
    );

    const tree = screen.getByRole("tree");
    const leadItem = within(tree).getByRole("treeitem", { name: /Release Lead: Working.*context 50%/i });
    expect(leadItem).toHaveAttribute("tabindex", "0");
    expect(leadItem).toHaveAttribute("aria-level", "1");

    // ArrowRight moves focus to first child (Auth Verifier, clamped to 100%)
    fireEvent.keyDown(tree, { key: "ArrowRight" });
    const gateItem = within(tree).getByRole("treeitem", { name: /Auth Verifier: Needs you.*context 100%/i });
    expect(gateItem).toHaveAttribute("tabindex", "0");
    expect(gateItem).toHaveAttribute("aria-level", "2");

    // Clicking Auth Verifier opens details dialog with Approve / Decline / Message steering controls
    await user.click(gateItem);
    const dialog = screen.getByRole("dialog", { name: "Auth Verifier" });
    await user.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(onSteer).toHaveBeenCalledWith(sampleCrewRoot.children![0], "approve", undefined);

    // Send a steering message
    await user.click(within(dialog).getByRole("button", { name: "Message" }));
    const msgInput = within(dialog).getByRole("textbox", { name: /Message Auth Verifier/i });
    await user.type(msgInput, "Use staging key B{Enter}");
    expect(onSteer).toHaveBeenCalledWith(sampleCrewRoot.children![0], "message", "Use staging key B");

    // Escape closes the details dialog
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Project switcher opens listbox and selects second project
    const switcherBtn = screen.getByRole("button", { name: /Release v2\.14/i });
    await user.click(switcherBtn);
    const listbox = screen.getByRole("listbox", { name: "Projects" });
    await user.click(within(listbox).getByRole("option", { name: /VAT Audit/i }));
    expect(onProjectChange).toHaveBeenCalledWith("p2");

    // Appending a new handoff announces in live region and glows recipient card
    rerender(
      <AgentCrew
        root={sampleCrewRoot}
        now={61_000}
        onSteer={onSteer}
        handoffs={[
          { id: "h0", from: "lead", to: "gate" },
          { id: "h1", from: "lead", to: "canary", label: "Retry EU probe" },
        ]}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Release Lead handed to Canary Probe: Retry EU probe");
    const canaryItem = screen.getByRole("treeitem", { name: /Canary Probe: Failed/i });
    expect(canaryItem).toHaveAttribute("data-glow", "top");
  });

  it("has zero axe accessibility violations including open steering dialog", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <div className="cf-root">
        <AgentCrew
          title="Deploy Crew"
          root={sampleCrewRoot}
          now={61_000}
          onSteer={() => {}}
        />
      </div>,
    );

    const leadItem = screen.getByRole("treeitem", { name: /Release Lead/i });
    await user.click(leadItem);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/*  AgentCursors & acceptSuggestion                                           */
/* -------------------------------------------------------------------------- */

const cursorAgents: CursorAgent[] = [
  { id: "mira", name: "Mira", color: "#0b63c4", cost: 0.25 },
  { id: "kai", name: "Kai", color: "#17713f", cost: 0.15 },
];

const docBlocks: DocBlock[] = [
  { id: "b1", kind: "title", text: "Supplier Credit Policy" },
  { id: "b2", kind: "paragraph", text: "Approve limits up to €120k automatically for tier-one vendors." },
  {
    id: "b3",
    kind: "table",
    columns: ["Vendor", "Status"],
    rows: [["Nordic AB", { text: "Verified", status: "done" }]],
  },
];

const docSuggestions: DocSuggestion[] = [
  {
    id: "s1",
    agent: "mira",
    block: "b2",
    at: 21,
    remove: "€120k",
    insert: "€150k (spot-adjusted)",
    note: "Updated ceiling",
  },
  {
    id: "s2",
    agent: "kai",
    block: "b2",
    at: 45,
    remove: "tier-one",
    insert: "audited tier-one",
  },
];

const docComments: DocComment[] = [
  {
    id: "c1",
    agent: "kai",
    block: "b3",
    text: "Treasury sign-off received.",
    replies: [{ id: "r1", author: "Mira", text: "Confirmed." }],
  },
];

describe("AgentCursors & acceptSuggestion", () => {
  it("applies accepted suggestions cleanly and shifts subsequent offsets in the same block", () => {
    const first = acceptSuggestion(docBlocks, docSuggestions, "s1");
    expect(first.blocks[1]?.text).toBe(
      "Approve limits up to €150k (spot-adjusted) automatically for tier-one vendors.",
    );
    expect(first.suggestions).toHaveLength(1);
    // "€150k (spot-adjusted)" (21 chars) - "€120k" (5 chars) = +16 offset shift
    expect(first.suggestions[0]?.at).toBe(45 + 16);

    const second = acceptSuggestion(first.blocks, first.suggestions, "s2");
    expect(second.blocks[1]?.text).toBe(
      "Approve limits up to €150k (spot-adjusted) automatically for audited tier-one vendors.",
    );
    expect(second.suggestions).toHaveLength(0);
  });

  it("supports face follow mode, tabs, suggestion review dialog, comments reply/resolve, and live announcements", async () => {
    const user = userEvent.setup();
    const onAccept = vi.fn();
    const onReject = vi.fn();
    const onAcceptAll = vi.fn();
    const onReply = vi.fn();
    const onResolveComment = vi.fn();
    const onTabChange = vi.fn();

    const { container, rerender } = render(
      <AgentCursors
        title="Risk Policy"
        agents={cursorAgents}
        tabs={[
          { id: "t1", label: "Policy.md" },
          { id: "t2", label: "Appendix.md" },
        ]}
        defaultTab="t1"
        onTabChange={onTabChange}
        blocks={docBlocks}
        cursors={{
          mira: { block: "b1", at: 8, doing: "Editing heading", typing: true },
          kai: { block: "b2", at: 5, select: [0, 7], doing: "Reviewing" },
        }}
        suggestions={docSuggestions}
        comments={docComments}
        onAccept={onAccept}
        onReject={onReject}
        onAcceptAll={onAcceptAll}
        onReply={onReply}
        onResolveComment={onResolveComment}
      />,
    );

    // Total cost ($0.25 + $0.15 = $0.40) and Accept all button (>1 suggestion)
    expect(screen.getByLabelText("Total cost $0.40")).toBeInTheDocument();
    const acceptAllBtn = screen.getByRole("button", { name: "Accept all" });
    await user.click(acceptAllBtn);
    expect(onAcceptAll).toHaveBeenCalledTimes(1);

    // Clicking Mira's face follows Mira and dims Kai's pointer/selection
    const miraFace = screen.getByRole("button", { name: /Mira, Editing heading/i });
    await user.click(miraFace);
    expect(miraFace).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector(".cf-cursors-selection")).toHaveAttribute("data-dimmed", "true");

    // Clicking inline suggestion opens review dialog with Accept and Reject
    const sugBtn = screen.getByRole("button", {
      name: /Mira suggests replacing "€120k" with "€150k \(spot-adjusted\)"/i,
    });
    await user.click(sugBtn);
    const sugDialog = screen.getByRole("dialog", {
      name: /Mira suggests replacing "€120k" with "€150k \(spot-adjusted\)"/i,
    });
    expect(within(sugDialog).getByText("Updated ceiling")).toBeInTheDocument();
    await user.click(within(sugDialog).getByRole("button", { name: "Accept" }));
    expect(onAccept).toHaveBeenCalledWith(docSuggestions[0]);

    // Expand comment pin, send a reply with Enter, and resolve
    const pinBtn = screen.getByRole("button", { name: "Comment from Kai" });
    await user.click(pinBtn);
    const replyInput = screen.getByRole("textbox", { name: "Reply to Kai" });
    await user.type(replyInput, "Filing archived{Enter}");
    expect(onReply).toHaveBeenCalledWith(docComments[0], "Filing archived");

    await user.click(screen.getByRole("button", { name: "Resolve comment from Kai" }));
    expect(onResolveComment).toHaveBeenCalledWith(docComments[0]);

    // Keyboard ArrowRight switches document tabs
    const firstTab = screen.getByRole("tab", { name: "Policy.md" });
    fireEvent.keyDown(firstTab, { key: "ArrowRight" });
    expect(onTabChange).toHaveBeenCalledWith("t2");

    // Newly added suggestion announces in polite live region
    rerender(
      <AgentCursors
        title="Risk Policy"
        agents={cursorAgents}
        blocks={docBlocks}
        suggestions={[
          ...docSuggestions,
          { id: "s3", agent: "mira", block: "b1", at: 22, insert: " 2026" },
        ]}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Mira suggests adding: 2026");
  });

  it("has zero axe accessibility violations with open suggestion dialog and expanded comment", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <div className="cf-root">
        <AgentCursors
          title="Risk Policy"
          agents={cursorAgents}
          tabs={[
            { id: "t1", label: "Policy.md" },
            { id: "t2", label: "Appendix.md" },
          ]}
          blocks={docBlocks}
          cursors={{
            mira: { block: "b1", at: 8, doing: "Editing heading" },
          }}
          suggestions={docSuggestions}
          comments={[{ ...docComments[0]!, open: true }]}
          onAccept={() => {}}
          onReject={() => {}}
          onAcceptAll={() => {}}
          onReply={() => {}}
          onResolveComment={() => {}}
        />
      </div>,
    );

    const sugBtn = screen.getByRole("button", {
      name: /Mira suggests replacing "€120k"/i,
    });
    await user.click(sugBtn);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
