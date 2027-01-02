import { useState } from "react";
import {
  Button,
  Calendar,
  Card,
  CardBody,
  CardContent,
  CardFooter,
  CardHeader,
  DateRangePicker,
  HumanHandoff,
  Input,
  Loading,
  ProgressBar,
  Resizable,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  Skeleton,
  StepperChoices,
  StepperField,
  StepperForm,
  StepperInput,
  StepperReview,
  StepperSuccess,
  StepperTags,
  StreamControls,
  Textarea,
  Toaster,
  toast,
  VoiceInput,
} from "../index.js";
import { Row, Stack } from "./frame.js";

export default { title: "Parity Waves" };

export const FieldAliasesAndCards = () => (
  <Stack width={480}>
    <Input label="Workspace name" defaultValue="Coface Risk Ops" clearable />
    <Textarea label="Escalation instructions" defaultValue="Route export claims above €150,000 to senior trade underwriters with buyer ledger context." />
    <Card>
      <CardHeader
        title="Buyer credit policy · #CF-4021"
        description="Automated underwriting guardrails for European paper & logistics suppliers"
        action={<Button size="sm">Edit policy</Button>}
      />
      <CardContent>Single-invoice autonomous approval up to €75,000 when VAT and IBAN match historical ledger records.</CardContent>
      <CardBody><span className="cf-muted">Exceptions route to the regional credit committee within 15 minutes.</span></CardBody>
      <CardFooter><span className="cf-muted">Verified 4 minutes ago · 99.4% policy compliance</span></CardFooter>
    </Card>
  </Stack>
);
FieldAliasesAndCards.storyName = "Field Aliases & Compound Card";

export const ResizableAndPickers = () => (
  <Stack width={580}>
    <ResizablePanelGroup direction="horizontal">
      <ResizablePanel defaultSize={45}>
        <strong>Review queue</strong>
        <p className="cf-muted">12 pending buyer limit checks</p>
      </ResizablePanel>
      <ResizableHandle withHandle aria-label="Resize queue and detail panes" />
      <ResizablePanel defaultSize={55}>
        <strong>Active dossier</strong>
        <p className="cf-muted">Norte Papel S.A. · Policy #CF-4021</p>
      </ResizablePanel>
    </ResizablePanelGroup>
    <Resizable direction="horizontal">
      <ResizablePanel defaultSize={50}>
        <strong>Insured exposure</strong>
        <p className="cf-muted">€2.4M active across 18 buyers</p>
      </ResizablePanel>
      <ResizableHandle aria-label="Resize exposure and signal split" />
      <ResizablePanel defaultSize={50}>
        <strong>Payment signals</strong>
        <p className="cf-muted">0 overdue declarations this week</p>
      </ResizablePanel>
    </Resizable>
    <DateRangePicker label="Audit window" defaultValue={{ from: "2026-03-01", to: "2026-03-14" }} />
  </Stack>
);
ResizableAndPickers.storyName = "Resizable Panels & DateRangePicker";

export const StepperPrimitives = () => {
  const [tags, setTags] = useState<string[]>(["ops@coface.example", "risk-eu@coface.example"]);
  const [plan, setPlan] = useState("pro");
  return (
    <Stack width={540}>
      <StepperForm
        aria-label="Workspace onboarding"
        initialValues={{ org: "Coface Europe" }}
        steps={[
          {
            id: "org",
            title: "Organization",
            content: () => (
              <Stack width={500}>
                <StepperField name="org" label="Organization name">
                  <StepperInput placeholder="Coface Europe" />
                </StepperField>
                <StepperField name="invites" label="Invite reviewers">
                  <StepperTags value={tags} onChange={setTags} />
                </StepperField>
                <StepperChoices
                  label="Autonomy tier"
                  value={plan}
                  onChange={setPlan}
                  options={[
                    { value: "standard", title: "Standard", description: "Require human confirmation before external ledger posts" },
                    { value: "pro", title: "Managed", aside: "Recommended", description: "Auto-execute verified reconciliations under policy thresholds" },
                  ]}
                />
              </Stack>
            ),
          },
          {
            id: "review",
            title: "Review",
            content: ({ values }) => (
              <StepperReview
                rows={[
                  { label: "Organization", value: String(values.org ?? "Coface Europe"), step: 0 },
                  { label: "Reviewers", value: `${tags.length} invited`, step: 0 },
                  { label: "Autonomy tier", value: plan === "pro" ? "Managed" : "Standard", step: 0 },
                ]}
              />
            ),
          },
        ]}
      />
      <StepperSuccess title="Onboarding ready" description="All underwriting guardrails and reviewer roles are verified." />
    </Stack>
  );
};
StepperPrimitives.storyName = "Stepper Primitives";

export const FeedbackMetricsAndSchedule = () => (
  <Stack width={560}>
    <Toaster position="bottom-right">
      <Row>
        <Button size="sm" variant="primary" onClick={() => toast.success("Policy #CF-4021 approved")}>Approve policy</Button>
        <Button size="sm" onClick={() => toast("Queued export for compliance review")}>Queue export</Button>
      </Row>
    </Toaster>
    <Loading label="Refreshing portfolio telemetry">
      <Skeleton lines={2} />
    </Loading>
    <ProgressBar label="Monthly token quota" used={64_200} limit={100_000} unit="tokens" />
    <Calendar
      title="Release & audit schedule"
      date="2026-04-15"
      view="agenda"
      events={[
        { id: "e1", title: "Model evaluation review", date: "2026-04-15", time: "10:00", tone: "accent" },
        { id: "e2", title: "Q2 trade credit guardrail audit", date: "2026-04-16", time: "14:30" },
        { id: "e3", title: "ERP closing ledger sync", date: "2026-04-17", time: "17:00", tone: "success" },
      ]}
    />
  </Stack>
);
FeedbackMetricsAndSchedule.storyName = "Toaster, Loading, ProgressBar & Calendar";

export const AgentVoiceStreamAndHandoff = () => (
  <Stack width={520}>
    <Card title="Stream controls">
      <StreamControls status="streaming" onPause={() => {}} onStop={() => {}} />
    </Card>
    <VoiceInput status="listening" muted={false} durationMs={14_000} transcript="Summarize Q1 trade credit exposure." />
    <HumanHandoff
      agent="Claims Router"
      reason="Approve exception on €180k export limit?"
      topic="Credit limit exception"
      customer="Nordic Freight AB"
      urgent
      suggestions={["Approve with 30-day review", "Escalate to committee"]}
      onReply={() => {}}
    />
  </Stack>
);
AgentVoiceStreamAndHandoff.storyName = "StreamControls, VoiceInput & HumanHandoff";
