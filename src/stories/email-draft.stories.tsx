import { EmailDraft, type EmailDraftContact, type EmailDraftProps } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Email Draft" };

const first = (contact: EmailDraftContact) => contact.name.split(" ")[0];
const draft: EmailDraftProps = {
  reference: "POL-2041", account: "Nordhaven Foods", amount: "€8,900", status: "Renews in 5 days", agent: "Renewal agent",
  subject: "Your policy renews on 1 June",
  contacts: [
    { id: "ana", name: "Ana Lindqvist", email: "ana.lindqvist@nordhaven.example" },
    { id: "tom", name: "Tom Becker", email: "tom.becker@nordhaven.example" },
  ],
  tones: [
    { id: "friendly", label: "Friendly", body: (c) => `Hi ${first(c)},\n\nYour policy renews in five days. Nothing changes in your cover, and the terms are attached.\n\nIs there anything you would like to adjust first?` },
    { id: "short", label: "Short", body: (c) => `Hi ${first(c)},\n\nYour policy renews in five days. The terms are attached.` },
    { id: "formal", label: "Formal", body: (c) => `Dear ${c.name},\n\nWe would like to inform you that your policy renews in five days. Please find the terms attached.\n\nKind regards` },
  ],
  attachment: "renewal-terms-2026.pdf",
  link: { label: "View your policy", href: "https://example.com/policy" },
  onSend: () => new Promise((resolve) => setTimeout(resolve, 900)),
  onUndo: () => {},
};

export const Draft = () => <Stack width={520}><EmailDraft {...draft} /></Stack>;

export const SendingFails = () => (
  <Stack width={520}><EmailDraft {...draft} onSend={() => new Promise((_, reject) => setTimeout(() => reject(new Error("offline")), 800))} /></Stack>
);

export const Narrow = () => <Stack width={300}><EmailDraft {...draft} attachment="a-very-long-file-name-for-the-renewal-terms-2026.pdf" /></Stack>;
