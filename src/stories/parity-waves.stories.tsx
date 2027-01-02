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
  <Stack>
    <Input label="Workspace name" defaultValue="Coface Risk Ops" clearable />
    <Textarea label=" Escalation instructions" defaultValue="Route high-value claims to senior underwriters." />
    <Card>
      <CardHeader title="Compound Card" description="Header, content and footer slots" action={<Button size="sm">Edit</Button>} />
      <CardContent>Primary body inside CardContent.</CardContent>
      <CardBody>Secondary note inside CardBody alias.</CardBody>
      <CardFooter><span className="cf-muted">Updated moments ago</span></CardFooter>
    </Card>
  </Stack>
);
FieldAliasesAndCards.storyName = "Field Aliases & Compound Card";

export const ResizableAndPickers = () => (
  <Stack width={560}>
    <ResizablePanelGroup direction="horizontal">
      <ResizablePanel defaultSize={45}><strong>Queue</strong><p className="cf-muted">12 pending reviews</p></ResizablePanel>
      <ResizableHandle withHandle aria-label="Resize queue and detail panes" />
      <ResizablePanel defaultSize={55}><strong>Detail</strong><p className="cf-muted">Policy #CF-4021</p></ResizablePanel>
    </ResizablePanelGroup>
    <Resizable direction="horizontal">
      <ResizablePanel defaultSize={50}><span>Left pane</span></ResizablePanel>
      <ResizableHandle aria-label="Resize secondary split" />
      <ResizablePanel defaultSize={50}><span>Right pane</span></ResizablePanel>
    </Resizable>
    <DateRangePicker label="Audit window" defaultValue={{ from: "2026-03-01", to: "2026-03-14" }} />
  </Stack>
);
ResizableAndPickers.storyName = "Resizable Panels & DateRangePicker";

export const StepperPrimitives = () => {
  const [tags, setTags] = useState<string[]>(["ops@coface.example"]);
  const [plan, setPlan] = useState("pro");
  return (
    <Stack width={520}>
      <StepperForm
        aria-label="Workspace onboarding"
        initialValues={{ org: "Coface Europe" }}
        steps={[
          {
            id: "org",
            title: "Organization",
            content: () => (
              <Stack>
                <StepperField name="org" label="Organization name">
                  <StepperInput placeholder="Acme Corp" />
                </StepperField>
                <StepperField name="invites" label="Invite reviewers">
                  <StepperTags value={tags} onChange={setTags} />
                </StepperField>
                <StepperChoices
                  label="Autonomy tier"
                  value={plan}
                  onChange={setPlan}
                  options={[
                    { value: "standard", title: "Standard", description: "Ask before external actions" },
                    { value: "pro", title: "Managed", aside: "Recommended", description: "Auto-run verified workflows" },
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
                  { label: "Organization", value: String(values.org ?? ""), step: 0 },
                  { label: "Tier", value: plan, step: 0 },
                ]}
              />
            ),
          },
        ]}
      />
      <StepperSuccess title="Onboarding ready" description="All guardrails verified." />
    </Stack>
  );
};
StepperPrimitives.storyName = "Stepper Primitives";

export const FeedbackMetricsAndSchedule = () => (
  <Stack width={560}>
    <Toaster position="bottom-right">
      <Row>
        <Button size="sm" onClick={() => toast.success("Policy approved")}>Trigger toast</Button>
      </Row>
    </Toaster>
    <Loading label="Loading risk metrics">
      <Skeleton lines={2} />
    </Loading>
    <ProgressBar label="Monthly token quota" used={64_000} limit={100_000} unit="tokens" />
    <Calendar
      title="Release schedule"
      date="2026-04-15"
      view="agenda"
      events={[
        { id: "e1", title: "Model evaluation review", date: "2026-04-15", time: "10:00", tone: "accent" },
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
