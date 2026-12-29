import { useState } from "react";
import {
  Button, Combobox, CommandMenu, DateRangeField, Dropzone, Kbd, StepperForm, TextField, ToastProvider, useToast, type UploadItem,
} from "../index.js";
import { Row, Stack } from "./frame.js";

export default { title: "Inputs" };

export const Comboboxes = () => (
  <Stack>
    <Combobox
      label="Supplier" hint="Type a name or a city"
      options={[
        { value: "norte", label: "Norte Papel", description: "Bilbao" }, { value: "lind", label: "Lindqvist AB", description: "Malmö" },
        { value: "hafen", label: "Hafen Logistik", description: "Hamburg" }, { value: "verde", label: "Orto Verde", description: "Bari" },
      ]}
    />
  </Stack>
);
Comboboxes.storyName = "Combobox";

export const Commands = () => {
  const [last, setLast] = useState("");
  const pick = (text: string) => () => setLast(text);
  return (
    <Row>
      <CommandMenu
        hotkey trigger={<Button>Open commands <Kbd keys="mod+k" /></Button>}
        commands={[
          { id: "new", group: "Agents", label: "Start an agent", keywords: "run create", onSelect: pick("Started an agent") },
          { id: "pause", group: "Agents", label: "Pause all agents", keywords: "stop", onSelect: pick("Paused all agents") },
          { id: "inv", group: "Go to", label: "Invoices", keywords: "bills", onSelect: pick("Went to invoices") },
          { id: "set", group: "Go to", label: "Settings", keywords: "preferences", onSelect: pick("Went to settings") },
        ]}
      />
      <span role="status">{last}</span>
    </Row>
  );
};
Commands.storyName = "Command Menu";

export const DateRanges = () => (
  <Stack width={320}>
    <DateRangeField
      label="Invoice date" max="2026-12-31" defaultValue={{ from: "2026-12-07", to: "2026-12-18" }}
      presets={[{ label: "November", range: { from: "2026-11-01", to: "2026-11-30" } }, { label: "Fourth quarter", range: { from: "2026-10-01", to: "2026-12-31" } }]}
    />
  </Stack>
);
DateRanges.storyName = "Date Range Field";

export const Files = () => {
  const [files, setFiles] = useState<UploadItem[]>([
    { id: "1", name: "statement-december.pdf", size: 284_000 },
    { id: "2", name: "receipts.zip", progress: 0.62 },
    { id: "3", name: "contract.pdf", error: "The connection was lost" },
  ]);
  return (
    <Stack>
      <Dropzone
        label="Drop invoices here or choose files" hint="PDF or ZIP, up to 20 MB each" accept=".pdf,.zip" maxSize={20_000_000} files={files}
        onAdd={(added) => setFiles([...files, ...added.map((file, index) => ({ id: `${Date.now()}-${index}`, name: file.name, size: file.size }))])}
        onRemove={(file) => setFiles(files.filter((other) => other.id !== file.id))}
        onRetry={(file) => setFiles(files.map((other) => (other.id === file.id ? { id: file.id, name: file.name, progress: 0.1 } : other)))}
      />
    </Stack>
  );
};
Files.storyName = "Dropzone";

export const Steps = () => {
  const [name, setName] = useState("");
  const [done, setDone] = useState(false);
  return (
    <Stack width={560}>
      <StepperForm
        aria-label="Set up an agent" finishLabel="Create agent" onFinish={() => setDone(true)}
        steps={[
          { id: "name", title: "Name", content: <TextField label="Agent name" required value={name} onChange={setName} />, validate: () => (name.trim().length < 3 ? "Use at least three characters." : null) },
          { id: "work", title: "Work", content: <TextField label="What should it do?" optional /> },
          { id: "check", title: "Check", content: <p style={{ margin: 0 }}>{name} will start in suggest mode.</p> },
        ]}
      />
      <span role="status">{done && `${name} was created`}</span>
    </Stack>
  );
};
Steps.storyName = "Stepper Form";

function ToastButtons() {
  const toast = useToast();
  return (
    <Row>
      <Button onClick={() => toast.show({ title: "Invoice archived", action: { label: "Undo", onSelect: () => toast.show({ title: "Invoice restored" }) } })}>With undo</Button>
      <Button onClick={() => toast.show({ title: "Bank not reached", description: "The next try is in 5 minutes.", tone: "danger" })}>Error</Button>
      <Button onClick={() => void toast.track(new Promise((resolve) => setTimeout(resolve, 1500)), { loading: "Exporting", success: "Export ready", error: "Export failed" })}>Follow work</Button>
    </Row>
  );
}
export const Toasts = () => <ToastProvider><ToastButtons /></ToastProvider>;
Toasts.storyName = "Toast";
