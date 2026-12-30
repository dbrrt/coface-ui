import { useEffect, useState } from "react";
import { MultiAgentRun, type MultiAgentLead } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Multi-agent Run" };

const PLAN = [
  { title: "Check the buyer's accounts", lead: "Atlas", result: "Accounts are complete, no warnings", agents: [["Ledger", "Read the 2025 balance sheet"], ["Ratio", "Work out liquidity and debt"], ["Peer", "Compare with the food sector"]] },
  { title: "Look at payment behaviour", lead: "Beacon", result: "Pays 9 days late on average", agents: [["Invoice", "Collect the last 200 invoices"], ["Pattern", "Find late months"]] },
  { title: "Search news and court records", lead: "Scout", result: "Nothing that changes the decision", agents: [["Press", "Read 12 months of news"], ["Court", "Search insolvency filings"], ["Owner", "Trace the ownership chain"], ["Sanction", "Check the sanctions lists"]] },
  { title: "Write the recommendation", lead: "Quill", result: "Limit of €1.2m recommended", agents: [["Draft", "Summarise the findings"], ["Critic", "Look for gaps in the argument"]] },
] as const;

/** Every agent starts one step after the last and works for four steps. */
function runsAt(step: number): MultiAgentLead[] {
  let start = 0;
  return PLAN.flatMap((run, r) => {
    const from = start;
    start += run.agents.length + 1;
    if (step < from) return [];
    return [{
      id: `run-${r}`, title: run.title, lead: { name: run.lead }, result: run.result,
      agents: run.agents.flatMap(([name, task], a) => {
        const age = step - from - a - 1;
        return age < 0 ? [] : [{ id: name, name, task, state: age === 0 ? "queued" as const : age < 5 ? "working" as const : "done" as const }];
      }),
    }];
  });
}
const LAST = 21;

export const LiveRun = () => {
  const [run, setRun] = useState(() => ({ step: 3, startedAt: Date.now(), endedAt: undefined as number | undefined, stopped: false }));
  const over = run.endedAt !== undefined;
  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => setRun((r) => ({ ...r, step: r.step + 1, endedAt: r.step + 1 >= LAST ? Date.now() : undefined })), 1_200);
    return () => clearInterval(timer);
  }, [over]);
  return (
    <Stack width={400}>
      <MultiAgentRun
        title="Decide on the limit for Nordhaven Foods" runs={runsAt(run.step)}
        state={run.stopped ? "stopped" : over ? "done" : "running"} startedAt={run.startedAt} endedAt={run.endedAt}
        stats={[{ label: "Tokens", value: `${run.step * 6}K` }, { label: "Cost", value: `$${(run.step * 0.03).toFixed(2)}` }]}
        onStop={() => setRun((r) => ({ ...r, stopped: true, endedAt: Date.now() }))}
        onRestart={() => setRun({ step: 0, startedAt: Date.now(), endedAt: undefined, stopped: false })}
      />
    </Stack>
  );
};

export const Stopped = () => (
  <Stack width={400}>
    <MultiAgentRun title="Decide on the limit for Nordhaven Foods" runs={runsAt(7)} state="stopped" startedAt={0} endedAt={42_000} onRestart={() => {}} />
  </Stack>
);

export const Narrow = () => (
  <Stack width={280}>
    <MultiAgentRun
      title="Decide on the limit for Nordhaven Foods" runs={runsAt(LAST)} state="done" startedAt={0} endedAt={95_000} height={240}
      stats={[{ label: "Tokens", value: "126K" }, { label: "Cost", value: "$0.63" }]} onRestart={() => {}}
    />
  </Stack>
);

export const Empty = () => (
  <Stack width={400}>
    <MultiAgentRun title="Decide on the limit" runs={[]} height={160} />
  </Stack>
);
