import { useState } from "react";
import { ChatComposer, ModelPicker, SourcedAnswer } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Chat" };

const picker = (
  <ModelPicker
    models={[
      { id: "quick", name: "Quick", detail: "Sorting and short answers", facts: ["About 1s", "Lowest cost"] },
      { id: "careful", name: "Careful", detail: "Contracts and calculations", facts: ["About 12s", "Higher cost"] },
    ]}
    efforts={[{ id: "short", label: "Short" }, { id: "normal", label: "Normal" }, { id: "long", label: "Long" }]} defaultEffort="normal"
  />
);
export const Composer = () => {
  const [running, setRunning] = useState(false);
  return <Stack width={640}><ChatComposer attachments tools={picker} running={running} onSend={() => setRunning(true)} onStop={() => setRunning(false)} /></Stack>;
};
Composer.storyName = "Chat Composer";

export const Models = () => <Stack>{picker}</Stack>;
Models.storyName = "Model Picker";

export const Answers = () => (
  <Stack width={640}>
    <SourcedAnswer
      parts={[
        { text: "Norte Papel can be paid 30 days after the invoice date.", sourceIds: ["contract"] },
        { text: " The last two invoices were paid after 41 days, so a late fee of €38 is possible.", sourceIds: ["contract", "ledger"] },
      ]}
      sources={[
        { id: "contract", title: "Supply contract 2026", href: "#contract", quote: "Payment is due thirty days after the date of the invoice." },
        { id: "ledger", title: "Payments, November", quote: "INV-2207 paid on 41 days" },
      ]}
      followUps={["Which invoices are late now?", "Draft a note to the supplier"]} onFollowUp={() => {}}
    />
    <SourcedAnswer status="writing" parts={[{ text: "I am comparing the two contracts. The first difference is" }]} />
    <SourcedAnswer status="failed" parts={[{ text: "The total for December is" }]} onRetry={() => {}} />
  </Stack>
);
Answers.storyName = "Sourced Answer";
