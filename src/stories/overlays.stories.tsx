import { useState } from "react";
import { AlertDialog, Button, Dialog, DialogClose, DropdownMenu, HoverCard, Kbd, Popover, TextField, Tooltip } from "../index.js";
import { Row } from "./frame.js";

export default { title: "Overlays" };

export const Tooltips = () => (
  <div style={{ paddingTop: 36, display: "grid", gap: 20 }}>
    <Row>
      <Tooltip content="Runs against live data" shortcut="⌘↵"><Button variant="primary">Run now</Button></Tooltip>
      <Tooltip content="Nothing is saved" side="bottom"><Button>Dry run</Button></Tooltip>
      <Tooltip content="Opens trace inspector" side="right" shortcut="T"><Button variant="ghost">Inspect trace</Button></Tooltip>
    </Row>
    <p className="cf-muted">Hover or focus any trigger — tooltips remain visible across adjacent controls and button clicks.</p>
  </div>
);
Tooltips.storyName = "Tooltip";

export const Popovers = () => (
  <Popover trigger={<Button>Usage</Button>} title="Usage this week" description="Resets on Monday.">
    <p style={{ margin: "8px 0 0" }}>62% of 2M tokens</p>
  </Popover>
);
Popovers.storyName = "Popover";

export const HoverCards = () => (
  <p>
    Last changed by{" "}
    <HoverCard href="#mira" label="Mira Kovac">
      <strong>Mira Kovac</strong>
      <p className="cf-muted">Operations, Zagreb</p>
    </HoverCard>
  </p>
);
HoverCards.storyName = "Hover Card";

export const Dialogs = () => (
  <Row>
    <Dialog
      trigger={<Button>Rename agent</Button>}
      title="Rename agent"
      description="Links to this agent keep working."
      footer={
        <>
          <DialogClose><Button>Cancel</Button></DialogClose>
          <DialogClose><Button variant="primary">Save</Button></DialogClose>
        </>
      }
    >
      <TextField label="Name" defaultValue="Invoice triage" />
    </Dialog>
    <AlertDialog
      trigger={<Button variant="danger">Delete agent</Button>}
      title="Delete Invoice triage?"
      description="Its run history is deleted too. This cannot be undone."
      confirmLabel="Delete agent"
      destructive
      onConfirm={() => {}}
    />
  </Row>
);
Dialogs.storyName = "Dialog";

export const Menus = () => {
  const [follow, setFollow] = useState(true);
  return (
    <DropdownMenu
      trigger={<Button>Run options</Button>}
      items={[
        { label: "Open trace", shortcut: <Kbd keys="mod+o" /> },
        { type: "check", label: "Follow output", checked: follow, onChange: setFollow },
        { type: "submenu", label: "Export", items: [{ label: "JSON" }, { label: "CSV" }] },
        { type: "separator" },
        { label: "Delete run", destructive: true },
      ]}
    />
  );
};
Menus.storyName = "Dropdown Menu";
