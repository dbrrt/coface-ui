import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  ActivityLog,
  ApprovalCard,
  Badge,
  Button,
  Calendar,
  Card,
  CardBody,
  CardContent,
  CardFooter,
  CardHeader,
  ChatComposer,
  DataTable,
  DateRangePicker,
  DecisionMatrix,
  FlameGraph,
  FlowEditor,
  HumanHandoff,
  InlineDiff,
  Input,
  KpiChart,
  Loading,
  MemoryPanel,
  PermissionRequest,
  ProgressBar,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  ResponseStream,
  Skeleton,
  StatusBadge,
  StepperChoices,
  StepperField,
  StepperForm,
  StepperInput,
  StepperReview,
  Textarea,
  Toaster,
  toast,
  TraceWaterfall,
  VoiceInput,
} from "./index.js";

describe("100 parity waves — Batch 1 (fields, actions, pickers, stepper)", () => {
  it("supports Input/Textarea aliases, Escape clear, and Button destructive/iconRight", async () => {
    const onClear = vi.fn();
    render(
      <>
        <Input label="API token" defaultValue="sk-test" clearable onClear={onClear} />
        <Textarea label="System prompt" defaultValue="Be concise" maxLength={40} />
        <Button variant="destructive" iconRight={<span data-testid="end-ic">→</span>}>Continue</Button>
      </>,
    );
    const input = screen.getByLabelText("API token");
    input.focus();
    await userEvent.keyboard("{Escape}");
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue("");
    expect(screen.getByText("10/40")).toBeInTheDocument();
    expect(screen.getByTestId("end-ic")).toBeInTheDocument();
  });

  it("resizes ResizablePanelGroup with keyboard and renders DateRangePicker comparison", async () => {
    const onLayout = vi.fn();
    render(
      <>
        <ResizablePanelGroup direction="horizontal" onLayout={onLayout} keyboardStep={10}>
          <ResizablePanel defaultSize={40}>Left</ResizablePanel>
          <ResizableHandle withHandle aria-label="Split handle" />
          <ResizablePanel defaultSize={60}>Right</ResizablePanel>
        </ResizablePanelGroup>
        <DateRangePicker label="Window" defaultValue={{ from: "2026-04-01", to: "2026-04-07" }} />
      </>,
    );
    const sep = screen.getByRole("separator", { name: "Split handle" });
    sep.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onLayout).toHaveBeenCalledWith([50, 50]);
    expect(screen.getByRole("button", { name: /Window/ })).toBeInTheDocument();
  });

  it("drives StepperForm with StepperField, StepperInput, StepperChoices, and StepperReview", async () => {
    const onComplete = vi.fn();
    render(
      <StepperForm
        initialValues={{ workspace: "Risk EU", tier: "pro" }}
        onComplete={onComplete}
        submitLabel="Launch"
        steps={[
          {
            id: "s1",
            title: "Setup",
            content: ({ values, setValue }) => (
              <>
                <StepperField name="workspace" label="Workspace">
                  <StepperInput />
                </StepperField>
                <StepperChoices
                  label="Tier"
                  value={String(values.tier)}
                  onChange={(v) => setValue("tier", v)}
                  options={[
                    { value: "basic", title: "Basic" },
                    { value: "pro", title: "Pro" },
                  ]}
                />
              </>
            ),
          },
          {
            id: "s2",
            title: "Confirm",
            content: ({ values }) => (
              <StepperReview rows={[{ label: "Workspace", value: String(values.workspace), step: 0 }]} />
            ),
          },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Risk EU")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Launch" }));
    expect(onComplete).toHaveBeenCalledWith({ workspace: "Risk EU", tier: "pro" });
  });
});

describe("100 parity waves — Batch 2 (surfaces, toaster, status, metrics)", () => {
  it("renders compound Card slots, Loading, ProgressBar, Badge count, and imperative toast", async () => {
    const onRemove = vi.fn();
    render(
      <Toaster>
        <Card>
          <CardHeader title="Exposure" description="Q2 summary" />
          <CardContent>Primary body</CardContent>
          <CardBody>Extra body</CardBody>
          <CardFooter>Footer note</CardFooter>
        </Card>
        <Loading label="Fetching portfolio"><Skeleton lines={2} /></Loading>
        <ProgressBar label="Quota" used={75} limit={100} />
        <Badge count={120} max={99} onRemove={onRemove} />
      </Toaster>,
    );
    expect(screen.getByText("Exposure")).toBeInTheDocument();
    expect(screen.getByText("99+")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Fetching portfolio" })).toBeInTheDocument();

    const id = toast.success("Saved policy");
    expect(await screen.findByText("Saved policy")).toBeInTheDocument();
    toast.dismiss(id);
  });
});

describe("100 parity waves — Batch 3 (datatable, charts, diff, voice, stream)", () => {
  it("supports DataTable key/label columns, search, selection, and inline cell editing", async () => {
    const onChange = vi.fn();
    const onSelect = vi.fn();
    function EditableTable() {
      const [rows, setRows] = useState([
        { id: "p1", name: "Nordic AB", limit: 50000 },
        { id: "p2", name: "Alpine GmbH", limit: 80000 },
      ]);
      return (
        <DataTable
          title="Policies"
          rowId={(r) => r.id}
          searchable
          selectable
          onSelectionChange={onSelect}
          onChange={(rowId, colKey, val) => {
            onChange(rowId, colKey, val);
            setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [colKey]: val } : r)));
          }}
          columns={[
            { key: "name", label: "Buyer", editable: true },
            { key: "limit", label: "Limit", type: "number" },
          ]}
          rows={rows}
        />
      );
    }
    render(<EditableTable />);
    await userEvent.click(screen.getByRole("checkbox", { name: /Nordic AB|p1/i }));
    expect(onSelect).toHaveBeenCalledWith(["p1"]);

    const editor = screen.getByLabelText("Buyer for p1");
    await userEvent.clear(editor);
    await userEvent.type(editor, "Nordic Group");
    expect(onChange).toHaveBeenLastCalledWith("p1", "name", "Nordic Group");

    await userEvent.type(screen.getByRole("searchbox", { name: /Search/i }), "Alpine");
    expect(screen.queryByLabelText("Buyer for p1")).toBeNull();
    expect(screen.getByLabelText("Buyer for p2")).toHaveValue("Alpine GmbH");
  });

  it("renders KpiChart periods/variant, Calendar agenda, split InlineDiff, VoiceInput, and ResponseStream", async () => {
    const onAccept = vi.fn();
    const onMute = vi.fn();
    const onSteer = vi.fn();
    render(
      <>
        <KpiChart
          title="Latency"
          value="142ms"
          target={150}
          variant="area"
          periods={["24h", "7d"]}
          labels={["Mon", "Tue"]}
          series={[{ id: "p95", label: "p95", values: [150, 142] }]}
        />
        <Calendar
          title="Ops schedule"
          date="2026-04-15"
          view="agenda"
          events={[{ id: "1", title: "Audit", date: "2026-04-15", time: "09:00", tone: "success" }]}
        />
        <InlineDiff
          filename="policy.ts"
          mode="split"
          segments={[{ kind: "edit", id: "e1", before: "limit = 10", after: "limit = 20" }]}
          onAccept={onAccept}
        />
        <VoiceInput status="listening" muted={false} onMuteChange={onMute} transcript="Check exposure" />
        <ResponseStream text="Evaluating buyer..." streaming speed={48} onSteer={onSteer} />
      </>,
    );
    expect(screen.getByText("Audit")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Accept all" }));
    expect(onAccept).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: /Mute/i }));
    expect(onMute).toHaveBeenCalledWith(true);
    await userEvent.type(screen.getByLabelText("Queue follow-up guidance"), "Focus on EU{Enter}");
    expect(onSteer).toHaveBeenCalledWith("Focus on EU");
  });
});

describe("100 parity waves — Batch 4 (agents, review, governance, memory, chat, trace, flow)", () => {
  it("enforces ApprovalCard reasonRequired, PermissionRequest allow, HumanHandoff suggestion, and StatusBadge dotOnly", async () => {
    const onDecide = vi.fn();
    const onAllow = vi.fn();
    const onReply = vi.fn();
    render(
      <>
        <StatusBadge status="running" dotOnly />
        <ApprovalCard
          title="Wire €50,000"
          agent="Treasury"
          reasonRequired
          diff={{ before: "€0", after: "€50,000" }}
          onDecide={onDecide}
        />
        <PermissionRequest
          agent="Deployer"
          action="DROP COLUMN"
          target="legacy_flag"
          risk="destructive"
          onAllow={onAllow}
        />
        <HumanHandoff
          agent="Support"
          reason="Refund annual fee?"
          suggestions={["Approve full refund"]}
          onReply={onReply}
        />
      </>,
    );
    expect(screen.getByRole("img", { name: "Running" })).toBeInTheDocument();
    const approveBtn = screen.getByRole("button", { name: "Approve" });
    expect(approveBtn).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/reason/i), "CFO sign-off");
    await userEvent.click(approveBtn);
    expect(onDecide).toHaveBeenCalledWith("approved", "CFO sign-off");

    await userEvent.click(screen.getByRole("button", { name: "Allow" }));
    expect(onAllow).toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Approve full refund" }));
    expect(onReply).toHaveBeenCalledWith("Approve full refund");
  });

  it("supports ActivityLog search, DecisionMatrix weighted options, MemoryPanel pin, and ChatComposer slash menu", async () => {
    const onSelectOption = vi.fn();
    const onPin = vi.fn();
    const onSend = vi.fn();
    render(
      <>
        <ActivityLog
          searchable
          entries={[
            { id: "1", actor: "Scorer", text: "Fetched D&B report" },
            { id: "2", actor: "Scorer", text: "Scored credit risk" },
          ]}
        />
        <DecisionMatrix
          highlightWinner
          weights={{ Accuracy: 2, Speed: 1 }}
          options={[
            { id: "m1", label: "Model A", scores: { Accuracy: 9, Speed: 6 } },
            { id: "m2", label: "Model B", scores: { Accuracy: 7, Speed: 8 } },
          ]}
          onSelectOption={onSelectOption}
        />
        <MemoryPanel
          searchable
          memories={[{ id: "mem1", text: "Always quote in EUR", category: "FX" }]}
          onPin={onPin}
        />
        <ChatComposer
          slashCommands={[{ command: "summarize", description: "Summarize thread" }]}
          onSend={onSend}
        />
      </>,
    );
    await userEvent.type(screen.getByRole("searchbox", { name: /Activity/i }), "Scored");
    expect(screen.queryByText(/Fetched D&B report/)).toBeNull();
    expect(screen.getByText(/Scored credit risk/)).toBeInTheDocument();

    await userEvent.click(screen.getAllByRole("button", { name: /Select/i })[0]!);
    expect(onSelectOption).toHaveBeenCalledWith("m1");

    await userEvent.click(screen.getByRole("button", { name: "Pin" }));
    expect(onPin).toHaveBeenCalledWith("mem1", true);

    const promptBox = screen.getByLabelText("Message");
    await userEvent.type(promptBox, "/sum");
    expect(screen.getByText(/summarize/)).toBeInTheDocument();
  });

  it("upgrades TraceWaterfall critical path, FlameGraph root tree, and FlowEditor zoom/minimap/connect", async () => {
    const onSelectSpan = vi.fn();
    const onZoom = vi.fn();
    const onConnect = vi.fn();
    const onDelete = vi.fn();
    render(
      <>
        <TraceWaterfall
          searchable
          showCriticalPath
          onSelectSpan={onSelectSpan}
          spans={[
            { id: "root", name: "Pipeline", startMs: 0, endMs: 200 },
            { id: "child", parentId: "root", name: "LLM call", startMs: 20, endMs: 200 },
          ]}
        />
        <FlameGraph
          title="Token flame"
          unit="tokens"
          onZoomChange={onZoom}
          root={{
            id: "r",
            name: "Total",
            value: 1000,
            children: [{ id: "c1", name: "Retriever", value: 400 }],
          }}
        />
        <FlowEditor
          title="Approval flow"
          trigger="Claim submitted"
          fitView
          minimap
          onConnect={onConnect}
          onDeleteNode={onDelete}
          steps={[
            { id: "n1", title: "Verify policy" },
            { id: "n2", title: "Notify broker" },
          ]}
        />
      </>,
    );
    expect(screen.getByText("Critical path")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "LLM call" }));
    expect(onSelectSpan).toHaveBeenCalledWith(expect.objectContaining({ id: "child" }));

    await userEvent.click(screen.getByRole("button", { name: /Retriever, 400 tokens/ }));
    expect(onZoom).toHaveBeenCalledWith("c1");

    const flow = screen.getByRole("region", { name: "Approval flow" });
    expect(within(flow).getByRole("group", { name: "Flow minimap" })).toBeInTheDocument();
    await userEvent.click(within(flow).getByRole("button", { name: "Connect from Verify policy" }));
    await userEvent.click(within(flow).getByRole("button", { name: "Connect to Notify broker" }));
    expect(onConnect).toHaveBeenCalledWith("n1", "n2");

    await userEvent.click(within(flow).getByRole("button", { name: "Remove Notify broker" }));
    expect(onDelete).toHaveBeenCalledWith("n2");
  });
});
