import { useState } from "react";
import { AutonomyControl, ContextUsage, DecisionCard, HelpRequest, MemoryPanel, PermissionRequest, type Memory } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Review" };

export const Decisions = () => (
  <Stack width={560}>
    <DecisionCard
      question="Which exchange rate should the December report use?" agent="Close agent" allowOther
      context="Three invoices are in Swedish kronor and the policy does not say which rate applies."
      options={[
        { id: "day", label: "Rate on the invoice date", detail: "Matches how November was closed", recommended: true },
        { id: "month", label: "Average for the month", detail: "Changes the total by €112" },
      ]}
    />
    <DecisionCard question="Who should receive the summary?" agent="Report agent" options={[{ id: "fin", label: "Finance only" }]} defaultAnswer={{ optionId: "fin" }} />
  </Stack>
);
Decisions.storyName = "Decision Card";

const scopes = [
  { id: "read", label: "Read invoices", detail: "Only messages with an attachment.", required: true },
  { id: "label", label: "Add labels", detail: "So that you can see what was handled." },
  { id: "send", label: "Send replies" },
];
export const Permissions = () => (
  <Stack width={560}>
    <PermissionRequest agent="Intake agent" resource="the Billing mailbox" reason="Suppliers send most invoices there." scopes={scopes} />
    <PermissionRequest agent="Archive agent" resource="the contracts folder" scopes={scopes} defaultValue={{ status: "granted", scopeIds: ["read"], until: null }} />
  </Stack>
);
Permissions.storyName = "Permission Request";

export const Autonomy = () => (
  <Stack width={560}>
    <AutonomyControl
      defaultValue="routine"
      levels={[
        { id: "suggest", label: "Suggest", alone: ["Read invoices"], asks: ["Any change", "Any message"] },
        { id: "routine", label: "Routine", alone: ["Read invoices", "Match orders"], asks: ["Payments", "Messages to suppliers"] },
        { id: "free", label: "Independent", alone: ["Read invoices", "Match orders", "Pay up to €500"], asks: ["Payments over €500"] },
      ]}
    />
  </Stack>
);
Autonomy.storyName = "Autonomy Control";

const since = Date.now() - 260_000;
export const Help = () => {
  const [owner, setOwner] = useState<string | null>(null);
  return (
    <Stack width={560}>
      <HelpRequest
        title="Delivery to a closed warehouse" person="Jonas Lindqvist" agent="Support agent" waitingSince={since} owner={owner}
        reason="He wants a new delivery address after dispatch. I am not allowed to change that."
        messages={[{ id: "1", from: "Jonas", text: "The warehouse is closed until Monday. Can it go to our office?" }, { id: "2", from: "Support agent", text: "I am getting a colleague who can change the address." }]}
        onTake={() => setOwner("Mira")} onReturn={() => setOwner(null)}
      />
    </Stack>
  );
};
Help.storyName = "Help Request";

export const Context = () => {
  const [parts, setParts] = useState([
    { id: "sys", label: "Instructions", tokens: 6200 },
    { id: "chat", label: "Conversation", tokens: 48_300 },
    { id: "policy", label: "Travel policy.pdf", tokens: 71_900, removable: true },
    { id: "orders", label: "Order export.csv", tokens: 39_400, removable: true },
  ]);
  return <Stack width={480}><ContextUsage parts={parts} limit={200_000} onRemove={(part) => setParts(parts.filter((other) => other !== part))} /></Stack>;
};
Context.storyName = "Context Usage";

export const Memories = () => {
  const [memories, setMemories] = useState<Memory[]>([
    { id: "1", text: "Reports go out on the second working day of the month", source: "From a chat on 3 December" },
    { id: "2", text: "Norte Papel is always paid by bank transfer", source: "From a correction on 9 December" },
  ]);
  return <Stack width={560}><MemoryPanel memories={memories} onChange={setMemories} /></Stack>;
};
Memories.storyName = "Memory Panel";
