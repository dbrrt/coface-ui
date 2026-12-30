import { useState } from "react";
import { AgentRecap, type RecapEvent } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Agent Recap" };

const now = Date.now();
const hour = 3_600_000;

const sampleEvents: RecapEvent[] = [
  {
    id: "n-1",
    at: now - 5.2 * hour,
    kind: "needs",
    title: "Approve €450K buyer limit increase for Nordisk Stål AB",
    detail: "DSCR improved to 2.1x after FY25 audit; awaits senior underwriter sign-off.",
    action: "Approve",
    doneLabel: "Approved",
    count: 2,
  },
  {
    id: "n-2",
    at: now - 2.4 * hour,
    kind: "needs",
    title: "Release Iberia textile renewal batch (14 policies)",
    detail: "All 14 policies cleared sanctions & payment history thresholds.",
    action: "Send",
    doneLabel: "Sent",
    count: 3,
  },
  {
    id: "f-1",
    at: now - 3.9 * hour,
    kind: "failed",
    title: "Customs bill-of-lading verification timed out",
    detail: "Spanish port registry returned HTTP 503 after 3 exponential backoff attempts.",
    count: 2,
  },
  {
    id: "d-1",
    at: now - 6.6 * hour,
    kind: "done",
    title: "Reconciled 38 overdue ledger notifications across DACH",
    detail: "Matched bank remittance advice for 34 buyers; escalated 4 genuine arrears.",
    count: 4,
  },
  {
    id: "d-2",
    at: now - 1.5 * hour,
    kind: "done",
    title: "Refreshed Q2 country sector risk Watchlist",
    detail: "Updated maritime freight & construction volatility weights.",
    count: 2,
  },
  {
    id: "d-3",
    at: now - 0.6 * hour,
    kind: "done",
    title: "Archived 19 expired temporary credit endorsements",
    detail: "Notified account managers and updated ERP exposure caps.",
    count: 1,
  },
];

export const OvernightRecap = () => {
  const [log, setLog] = useState<string>("Hover the timeline or act on cards below.");

  return (
    <Stack width={960}>
      <AgentRecap
        title="While you were away"
        since={now - 8 * hour}
        until={now}
        events={sampleEvents}
        onAction={async (ev) => {
          await new Promise((r) => setTimeout(r, 320));
          setLog(`Acted on: ${ev.title}`);
        }}
        onReview={(ev) => setLog(`Reviewing: ${ev.title}`)}
        onUndo={(ev) => setLog(`Undid: ${ev.title}`)}
        onRedo={(ev) => setLog(`Redid: ${ev.title}`)}
      />
      <p className="cf-muted">{log}</p>
    </Stack>
  );
};

export const InstantNoReplay = () => (
  <Stack width={960}>
    <AgentRecap
      title="Morning shift handoff"
      events={sampleEvents}
      limit={2}
      replay={0}
      onAction={() => {}}
      onUndo={() => {}}
    />
  </Stack>
);
