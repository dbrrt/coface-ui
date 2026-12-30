import { DecisionInbox, type InboxDecision } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Decision Inbox" };

const decisions: InboxDecision[] = [
  { id: "limit", title: "Raise the limit for Nordhaven Foods to €250,000?", detail: "Revenue is up 14% and invoices are paid 9 days late on average, down from 21.", primary: { label: "Raise limit", done: "Limit raised" }, secondary: { label: "Keep €180,000", done: "Limit kept" } },
  { id: "claim", title: "Accept the late claim from Baltic Timber?", detail: "Filed 4 days after the deadline. It is their first late claim.", primary: { label: "Accept", done: "Claim accepted" }, secondary: "Decline", collapsed: true },
  { id: "reminder", title: "Send a second reminder to Verano Textiles?", detail: "€8,900 is 30 days overdue.", primary: { label: "Send", done: "Reminder sent" }, secondary: { label: "Wait a week", done: "Waiting a week" }, collapsed: true },
];

export const Open = () => <Stack width={460}><DecisionInbox decisions={decisions} /></Stack>;

export const SavingFails = () => (
  <Stack width={460}>
    <DecisionInbox decisions={decisions} onDecide={() => new Promise((_, reject) => setTimeout(() => reject(new Error("offline")), 800))} />
  </Stack>
);

export const Narrow = () => <Stack width={260}><DecisionInbox decisions={decisions} /></Stack>;

export const Empty = () => <Stack width={460}><DecisionInbox decisions={[]} /></Stack>;
