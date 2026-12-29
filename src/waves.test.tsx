import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  AgentIsland, ApprovalQueue, BillingSchedule, BreakdownChart, CodeBlock, CommentThread, ConfidenceGate,
  ConflictRadar, ContextMenu, DatePicker, DecisionMatrix, FilterMenu, InlineDiff, IntegrationSettings,
  KpiChart, LatencyRange, MeteringChart, NotificationStack, NumberInput, OtpInput, parseTimeText,
  PlanActualTimeline, PromptLibrary, Rating, ReactionBar, ResponseStream, ReviewCenter, RunningNow,
  SmartRecommendation, TagInput, TimePicker, TokenForecast, TreeView,
} from "./index.js";

describe("extended controls & pickers", () => {
  it("toggles reactions and steps numbers", async () => {
    const onToggle = vi.fn();
    const onNum = vi.fn();
    render(
      <>
        <ReactionBar reactions={[{ emoji: "👍", count: 2, reacted: false }]} onToggle={onToggle} />
        <NumberInput label="Retries" defaultValue={3} min={1} max={5} onChange={onNum} />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: /👍/ }));
    expect(onToggle).toHaveBeenCalledWith("👍");
    await userEvent.click(screen.getByRole("button", { name: "Increase" }));
    expect(onNum).toHaveBeenCalledWith(4);
  });

  it("handles OTP paste, ratings, and tag chips", async () => {
    const onComplete = vi.fn();
    const onRate = vi.fn();
    const onTags = vi.fn();
    render(
      <>
        <OtpInput label="Code" length={4} onComplete={onComplete} />
        <Rating label="Score" value={2} onChange={onRate} />
        <TagInput label="Tags" defaultValue={["vat"]} maxTags={2} onChange={onTags} />
      </>,
    );
    const digits = screen.getAllByRole("textbox", { name: /digit \d of 4/i });
    await userEvent.click(digits[0]!);
    await userEvent.paste("4829");
    expect(onComplete).toHaveBeenCalledWith("4829");

    await userEvent.click(screen.getByRole("radio", { name: "4 stars" }));
    expect(onRate).toHaveBeenCalledWith(4);

    const tagInput = screen.getByLabelText(/Tags/);
    await userEvent.type(tagInput, "eu{Enter}");
    expect(onTags).toHaveBeenLastCalledWith(["vat", "eu"]);
    await userEvent.type(tagInput, "extra{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("Up to 2 tags allowed.");
  });

  it("parses time text, picks dates, and toggles filter chips", async () => {
    expect([parseTimeText("930"), parseTimeText("2:15 pm"), parseTimeText("bad")]).toEqual(["09:30", "14:15", null]);
    const onDate = vi.fn();
    const onFilter = vi.fn();
    render(
      <>
        <DatePicker label="Due" defaultValue="2026-12-10" onChange={onDate} />
        <TimePicker label="Run at" defaultValue="09:00" />
        <FilterMenu
          groups={[{ id: "status", label: "Status", options: [{ value: "open", label: "Open" }] }]}
          value={{ status: [] }}
          onChange={onFilter}
        />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: /Due/ }));
    await userEvent.click(await screen.findByRole("button", { name: /December 15/ }));
    expect(onDate).toHaveBeenCalledWith("2026-12-15");

    await userEvent.click(screen.getByRole("button", { name: /Filter/ }));
    await userEvent.click(await screen.findByRole("checkbox", { name: "Open" }));
    expect(onFilter).toHaveBeenCalledWith({ status: ["open"] });
  });
});

describe("workspace navigation & feedback", () => {
  it("navigates TreeView with arrow keys and saves IntegrationSettings", async () => {
    const onSelect = vi.fn();
    const onSave = vi.fn();
    render(
      <>
        <TreeView
          aria-label="Files"
          onSelect={onSelect}
          items={[{ id: "src", label: "src", children: [{ id: "app", label: "app.tsx" }] }]}
        />
        <IntegrationSettings
          service="ERP"
          fields={[{ id: "url", label: "Endpoint", kind: "text", value: "https://a.test" }]}
          onSave={onSave}
        />
        <ContextMenu items={[{ label: "Inspect", onSelect: () => {} }]}>
          <div>Context area</div>
        </ContextMenu>
      </>,
    );
    const rootItem = screen.getByRole("treeitem", { name: /src/ });
    rootItem.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowDown}{Enter}");
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "app" }));

    const endpoint = screen.getByLabelText("Endpoint");
    await userEvent.clear(endpoint);
    await userEvent.type(endpoint, "https://b.test");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith({ url: "https://b.test" });
  });

  it("dismisses notifications and applies/undoes recommendations", async () => {
    const onDismiss = vi.fn();
    const onUndo = vi.fn();
    render(
      <>
        <NotificationStack items={[{ id: "n1", title: "Done" }]} onDismiss={onDismiss} />
        <SmartRecommendation
          title="Pick model"
          reason="Lower latency"
          options={[{ id: "fast", label: "Fast", confidence: 0.9 }]}
          onApply={() => {}}
          onUndo={onUndo}
        />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Dismiss Done" }));
    expect(onDismiss).toHaveBeenCalledWith("n1");

    await userEvent.click(screen.getByRole("button", { name: "Apply suggestion" }));
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalledOnce();
  });
});

describe("chat authoring & editing", () => {
  it("streams, queues guidance, comments, and decides inline diffs", async () => {
    const onQueue = vi.fn();
    const onResolve = vi.fn();
    const onAcceptAll = vi.fn();
    const onUse = vi.fn();
    render(
      <>
        <CodeBlock code={"line 1\nline 2"} />
        <ResponseStream status="streaming" text="Working..." onQueue={onQueue} />
        <CommentThread
          comments={[{ id: "c1", author: "Mira", time: "10:00", text: "Check tax", replies: [] }]}
          onResolveToggle={onResolve}
        />
        <InlineDiff
          segments={[{ kind: "edit", id: "e1", before: "old", after: "new", status: "pending" }]}
          onDecide={() => {}}
          onAcceptAll={onAcceptAll}
        />
        <PromptLibrary
          prompts={[{ id: "p1", title: "Greet", category: "Mail", body: "Hi {{name}}" }]}
          onUse={onUse}
        />
      </>,
    );
    await userEvent.type(screen.getByLabelText("Queue follow-up guidance"), "Check VAT{Enter}");
    expect(onQueue).toHaveBeenCalledWith("Check VAT");

    await userEvent.click(screen.getByRole("button", { name: "Resolve" }));
    expect(onResolve).toHaveBeenCalledWith("c1", true);

    await userEvent.click(screen.getByRole("button", { name: "Accept all" }));
    expect(onAcceptAll).toHaveBeenCalledOnce();

    await userEvent.type(screen.getByLabelText("name"), "Ana");
    await userEvent.click(screen.getByRole("button", { name: "Use prompt" }));
    expect(onUse).toHaveBeenCalledWith("Hi Ana", expect.objectContaining({ id: "p1" }));
  });
});

describe("charts, governance, live runs & routing", () => {
  it("toggles chart tables across analytics components", async () => {
    render(
      <>
        <KpiChart title="KPI" value="42" labels={["Mon"]} series={[{ id: "s", label: "Count", values: [42] }]} />
        <BreakdownChart title="Split" dimensions={[{ id: "d", label: "Dim", parts: [{ id: "a", label: "Part A", value: 10 }] }]} />
        <MeteringChart days={[{ label: "Mon", segments: [{ provider: "OpenAI", value: 5 }] }]} />
        <TokenForecast points={[{ label: "W1", actual: 100, projected: 120 }]} />
        <PlanActualTimeline phases={[{ id: "1", label: "Step", plannedMs: 1000, actualMs: 1200 }]} />
        <LatencyRange buckets={[{ label: "09:00", p50Ms: 200, p95Ms: 600 }]} />
      </>,
    );
    const tableButtons = screen.getAllByRole("button", { name: "Table" });
    for (const btn of tableButtons) await userEvent.click(btn);
    expect(screen.getAllByRole("table")).toHaveLength(tableButtons.length);
  });

  it("handles approvals, J/K/A review center, confidence gate, conflict radar, and billing totals", async () => {
    const onQueue = vi.fn();
    const onReview = vi.fn();
    const onResolve = vi.fn();

    function GateWrap() {
      const [threshold, setThreshold] = useState(0.8);
      const [phases, setPhases] = useState([
        { id: "a", label: "Phase 1", percent: 60, due: "Now" },
        { id: "b", label: "Phase 2", percent: 40, due: "Later" },
      ]);
      return (
        <>
          <ConfidenceGate threshold={threshold} onThresholdChange={setThreshold} scores={[0.9, 0.7]} />
          <BillingSchedule totalAmount={1000} phases={phases} onChange={setPhases} />
        </>
      );
    }

    render(
      <>
        <ApprovalQueue items={[{ id: "1", title: "Send €50", agent: "Bot", summary: "Refund" }]} onDecide={onQueue} />
        <ReviewCenter
          items={[
            { id: "low", title: "Low item", agent: "Bot", risk: "low", detail: "Ok" },
            { id: "high", title: "High item", agent: "Bot", risk: "high", detail: "Check" },
          ]}
          onDecide={onReview}
        />
        <ConflictRadar conflicts={[{ resource: "a.ts", agents: ["A", "B"] }]} onResolve={onResolve} />
        <GateWrap />
      </>,
    );
    await userEvent.click(screen.getAllByRole("button", { name: "Approve" })[0]!);
    expect(onQueue).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }), "approved");

    const options = screen.getAllByRole("option");
    expect(options[0]).toHaveTextContent("High item");
    options[0]!.focus();
    await userEvent.keyboard("j");
    await waitFor(() => expect(options[1]).toHaveAttribute("aria-selected", "true"));
    await userEvent.keyboard("a");
    expect(onReview).toHaveBeenCalledWith("low", "approved");

    await userEvent.click(screen.getByRole("button", { name: "Keep A" }));
    expect(onResolve).toHaveBeenCalledWith("a.ts", "A");

    expect(screen.getByText("100% allocated")).toBeInTheDocument();
  });

  it("expands AgentIsland, opens RunningNow, and filters DecisionMatrix", async () => {
    render(
      <>
        <AgentIsland agent="Sync bot" status="running" step="Uploading" detail="Batch 2 of 4" />
        <RunningNow tasks={[{ id: "t1", title: "Sync", agent: "Sync bot", elapsedMs: 5000 }]} />
        <DecisionMatrix
          rules={[
            { id: "1", condition: "A", outcome: "X", matched: true },
            { id: "2", condition: "B", outcome: "Y", matched: false },
          ]}
        />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: /Sync bot/ }));
    expect(screen.getByText("Batch 2 of 4")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "1 running" }));
    expect(await screen.findByText("1 active background runs")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Matched only" }));
    expect(screen.queryByText("B")).toBeNull();
  });
});
