import { useState } from "react";
import { AlertDialog, Button, Dialog, DialogClose, DropdownMenu, HoverCard, Kbd, Popover, TextField, Tooltip } from "../index.js";
import { Row } from "./frame.js";

export default { title: "Overlays" };

export const Tooltips = () => (
  <div
    style={{
      display: "grid",
      gap: 20,
      maxWidth: 640,
      padding: "40px 28px 28px",
      borderRadius: "var(--cf-radius)",
      background: "var(--cf-surface)",
      boxShadow: "var(--cf-shadow)",
    }}
  >
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 14, padding: "12px 16px" }}>
      <Tooltip content="Runs against live ledger" shortcut="⌘↵"><Button variant="primary">Run now</Button></Tooltip>
      <Tooltip content="Simulates without writing entries" side="bottom"><Button>Dry run</Button></Tooltip>
      <Tooltip content="Previous checkpoint" side="left" shortcut="["><Button variant="ghost">Rewind</Button></Tooltip>
      <Tooltip content="Opens trace inspector" side="right" shortcut="T"><Button variant="ghost">Inspect trace</Button></Tooltip>
    </div>
    <p className="cf-muted" style={{ margin: 0, textAlign: "center" }}>
      Hover or focus any trigger — directional tooltips remain responsive across adjacent controls and clicks.
    </p>
  </div>
);
Tooltips.storyName = "Tooltip";

export const Popovers = () => (
  <Popover trigger={<Button>Token usage</Button>} title="Usage this week" description="Resets every Monday at 00:00 UTC.">
    <div style={{ display: "grid", gap: 6, marginTop: 8, fontVariantNumeric: "tabular-nums" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
        <span className="cf-muted">Consumed</span>
        <strong>1.24M / 2.00M tokens (62%)</strong>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
        <span className="cf-muted">Top workflow</span>
        <span>Invoice triage · 740k</span>
      </div>
    </div>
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
