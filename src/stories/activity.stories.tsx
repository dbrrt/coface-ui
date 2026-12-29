import { useState } from "react";
import { ActivityLog, type ActivityEvent } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Activity" };

const start = Date.now() - 24 * 60_000;
const minute = (count: number) => start + count * 60_000;
const close: ActivityEvent[] = [
  { id: "1", section: "Prepare", actor: "Ana Ruiz", actorKind: "person", text: "asked for the December close", detail: "Match everything you can and check with me before posting.", at: minute(0) },
  { id: "2", section: "Prepare", actor: "Close agent", text: "collected 326 invoices from", target: { label: "Billing inbox", href: "#inbox" }, at: minute(1) },
  { id: "3", section: "Match", branch: "orders", actor: "Order matcher", text: "compared totals with", target: { label: "purchase-orders.csv" }, at: minute(4) },
  { id: "4", section: "Match", branch: "rates", actor: "Rate checker", text: "could not reach", target: { label: "ECB rates" }, status: "failed", detail: "The service timed out after 30 seconds.", at: minute(5) },
  { id: "5", section: "Match", branch: "orders", actor: "Order matcher", text: "matched 318 invoices and set 8 aside", at: minute(9) },
  { id: "6", section: "Match", branch: "rates", actor: "Rate checker", text: "loaded rates from the backup source", at: minute(11) },
  { id: "7", section: "Match", actor: "Close agent", text: "combined both results in", target: { label: "December close", href: "#close" }, joins: ["orders", "rates"], at: minute(14) },
  { id: "8", section: "Post", actor: "Close agent", text: "wants to post 318 entries to the ledger", decision: null, at: minute(16) },
  { id: "9", section: "Post", branch: "mismatches", actor: "Mismatch agent", text: "is drafting questions about the other 8", status: "running", at: minute(17) },
];

export const Log = () => {
  const [events, setEvents] = useState(close);
  return (
    <Stack width={640}>
      <ActivityLog
        title="December close" events={events}
        onDecide={(event, decision) => setEvents(events.map((other) => (other.id === event.id ? { ...other, decision } : other)))}
      />
    </Stack>
  );
};
Log.storyName = "Activity Log";

export const Scrolling = () => <Stack width={640}><ActivityLog title="Scrolls and follows" events={close} maxHeight={240} /></Stack>;

export const Empty = () => <Stack width={640}><ActivityLog events={[]} /></Stack>;
