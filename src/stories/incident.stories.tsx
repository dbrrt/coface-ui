import { IncidentCard, type IncidentSample } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Incidents" };

const minute = 60_000;
const now = Date.now();
const at = (ago: number) => now - ago * minute;
const wobble = (index: number) => Math.abs(Math.sin(index * 1.7)) * 0.012;

const rising: IncidentSample[] = Array.from({ length: 46 }, (_, index) => ({
  at: at(90 - index * 2),
  value: 0.012 + wobble(index) + (index > 29 ? Math.min(0.36, (index - 29) * 0.045) + wobble(index) * 3 : 0),
}));
const recovered: IncidentSample[] = Array.from({ length: 46 }, (_, index) => ({
  at: at(180 - index * 2),
  value: 0.01 + wobble(index) + (index > 14 && index < 32 ? 0.22 * Math.sin(((index - 14) / 18) * Math.PI) : 0),
}));

const rollBack = () => new Promise((resolve) => setTimeout(resolve, 1500));

export const Incidents = () => (
  <Stack width={480}>
    <IncidentCard
      title="Invoices are not being matched" agent="Close agent" defaultOpen samples={rising} baseline={0.02} startedAt={at(31)}
      markers={[{ id: "schema", at: at(34), label: "Order lookup tool 2.4 released" }]}
      likelyCause={{ title: "Order lookup tool 2.4", detail: "Released 3 minutes before the first failure" }}
      failures={[
        { id: "a", title: "Invoice 20418", error: "Field “order_ref” is missing", href: "#run-a" },
        { id: "b", title: "Invoice 20421", error: "Field “order_ref” is missing", href: "#run-b" },
        { id: "c", title: "Invoice 20425", error: "Timed out after 30s", href: "#run-c" },
      ]}
      failureCount={57}
      remedy={{ label: "Return to tool 2.3", doneLabel: "Returned to 2.3", onRun: rollBack }}
      onViewFailures={() => {}}
    />
    <IncidentCard
      title="Contract summaries are cut off" agent="Contract review" state="recovering" samples={rising} baseline={0.02} startedAt={at(31)}
      remedy={{ label: "Use the previous model", onRun: () => Promise.reject(new Error("Unavailable")) }}
    />
    <IncidentCard
      title="Lead research ran out of searches" agent="Lead research" state="resolved" samples={recovered} baseline={0.02} startedAt={at(150)} endedAt={at(116)}
      markers={[
        { id: "quota", at: at(152), label: "Daily search limit reached" },
        { id: "raise", at: at(134), label: "Limit raised", kind: "fix" },
      ]}
    />
  </Stack>
);
Incidents.storyName = "Incident Card";
