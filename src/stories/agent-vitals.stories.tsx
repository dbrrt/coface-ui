import { useState } from "react";
import { AgentScore, AgentVitals, Button, type Vital } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Agent Vitals" };

const euros = (n: number) => `€${Math.round(n)}`;
const vitals: Vital[] = [
  { id: "context", label: "Context", value: 72, max: 100, unit: "%" },
  { id: "budget", label: "Budget", value: 31, max: 50, format: euros },
  { id: "tools", label: "Tool calls", value: 148, max: 200 },
  { id: "tasks", label: "Tasks", value: 18, max: 24 },
];

export const Scores = () => (
  <Stack width={360}>
    <AgentScore title="Collections agent" score={8.4} href="#collections" />
    <AgentScore title="Underwriting agent" score={4.1} view="dial" onOpen={() => {}}>
      Two sources timed out this morning, so some checks were skipped.
    </AgentScore>
  </Stack>
);

export const Bars = () => {
  const [busy, setBusy] = useState(false);
  return (
    <Stack width={380}>
      <AgentVitals title="Limits today" vitals={busy ? vitals.map((vital) => ({ ...vital, value: Math.round(vital.max * 0.94) })) : vitals} />
      <Button onClick={() => setBusy(!busy)}>{busy ? "Quiet day" : "Busy day"}</Button>
    </Stack>
  );
};

export const Gauges = () => (
  <Stack width={380}>
    <AgentVitals title="Limits today" view="gauges" vitals={vitals} href="#limits" />
  </Stack>
);

export const Rings = () => (
  <Stack width={380}>
    <AgentVitals
      title="Tokens this week"
      view="rings"
      total={{ label: "of 6M tokens", value: 3_840_000 }}
      vitals={[
        { id: "input", label: "Input", value: 2_600_000, max: 3_000_000 },
        { id: "output", label: "Output", value: 840_000, max: 2_000_000 },
        { id: "cached", label: "Cached", value: 400_000, max: 1_000_000 },
      ]}
    />
  </Stack>
);

export const Narrow = () => (
  <Stack width={230}>
    <AgentScore title="Collections agent" score={6.2} />
    <AgentVitals title="Limits today" vitals={vitals} />
  </Stack>
);
