import { Checkbox, FieldControl, FormField, Select, Switch, TextArea, TextField } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Form controls" };

export const FormFields = () => (
  <Stack>
    <FormField label="Budget date" hint="Any native or custom control fits inside.">
      <FieldControl type="date" className="cf-textarea" style={{ minHeight: 0 }} />
    </FormField>
  </Stack>
);
FormFields.storyName = "Form Field";

export const TextFields = () => (
  <Stack>
    <TextField label="Agent name" defaultValue="Invoice triage" clearable hint="Shown to everyone in the workspace." />
    <TextField label="Webhook" prefix="https://" placeholder="example.com/hook" optional />
    <TextField label="API key" type="password" defaultValue="demo-key-123" />
    <TextField label="Monthly limit" suffix="EUR" defaultValue="-20" error="Enter an amount above zero." required />
    <TextField label="Short code" maxLength={12} defaultValue="triage" />
    <TextField label="Region" defaultValue="eu-west" disabled />
  </Stack>
);
TextFields.storyName = "Text Field";

export const TextAreas = () => (
  <Stack>
    <TextArea label="Instructions" maxLength={200} defaultValue="Flag invoices that do not match a purchase order." hint="⌘ Enter submits." />
  </Stack>
);
TextAreas.storyName = "Text Area";

export const Checkboxes = () => (
  <Stack>
    <Checkbox label="All sources" indeterminate />
    <Checkbox label="Email" description="Reads the shared inbox only." defaultChecked />
    <Checkbox label="Calendar" />
    <Checkbox label="Payroll" description="Ask an admin for access." disabled />
  </Stack>
);
Checkboxes.storyName = "Checkbox";

export const Switches = () => (
  <Stack>
    <Switch label="Live updates" defaultChecked />
    <Switch align="end" label="Pause overnight" description="Queued work resumes at 07:00." />
    <Switch align="end" label="Audit log" description="Required by your workspace." defaultChecked disabled />
  </Stack>
);
Switches.storyName = "Switch";

export const Selects = () => (
  <Stack>
    <Select
      label="Escalate to"
      placeholder="Choose a team"
      options={[
        { value: "finance", label: "Finance", description: "Replies within an hour" },
        { value: "support", label: "Support", description: "Replies within a day" },
        { value: "legal", label: "Legal", disabled: true },
      ]}
    />
    <Select label="Environment" defaultValue="prod" error="Production is locked today."
      options={[{ value: "prod", label: "Production" }, { value: "staging", label: "Staging" }]} />
  </Stack>
);
Selects.storyName = "Select";
