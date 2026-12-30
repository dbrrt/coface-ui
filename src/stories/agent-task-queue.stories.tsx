import { useEffect, useState } from "react";
import { AgentTaskQueue, type TaskQueueJob } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Agent Task Queue" };

const initialJobs: TaskQueueJob[] = [
  {
    id: "job-1",
    title: "Parse FY25 audited consolidated financial statements",
    text: "Extracting balance sheet, cash-flow covenants, and auditor notes from 64-page PDF.",
    eta: 45,
    tools: 4,
  },
  {
    id: "job-2",
    title: "Screen ultimate beneficial owners across 3 holding entities",
    text: "Cross-checking commercial registry extracts against OFAC & EU sanctions feeds.",
    eta: 30,
    tools: 3,
  },
  {
    id: "job-3",
    title: "Simulate 180bps freight-rate shock on DSCR covenant",
    text: "Running 5,000 Monte Carlo revenue & margin trajectories for Nordic maritime exposure.",
    eta: 55,
    tools: 2,
  },
  {
    id: "job-4",
    title: "Draft credit committee executive recommendation memo",
    text: "Synthesizing limit terms, collateral requirements, and quarterly reporting triggers.",
    eta: 25,
    tools: 1,
  },
];

export const LiveCardStack = () => {
  const [jobs, setJobs] = useState<TaskQueueJob[]>(initialJobs);
  const [progress, setProgress] = useState(0.42);
  const [elapsed, setElapsed] = useState(19);
  const [done, setDone] = useState(7);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held || jobs.length === 0) return;
    const timer = setInterval(() => {
      setElapsed((e) => e + 1);
      setProgress((p) => {
        if (p >= 1) {
          setJobs((curr) => curr.slice(1));
          setDone((d) => d + 1);
          setElapsed(0);
          return 0.08;
        }
        return Math.min(1, Number((p + 0.08).toFixed(2)));
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [held, jobs.length]);

  return (
    <Stack width={460}>
      <AgentTaskQueue
        agent={{
          id: "underwriter-1",
          name: "Credit Underwriter",
          color: "#0b63c4",
        }}
        jobs={jobs}
        progress={progress}
        elapsed={elapsed}
        done={done}
        onJobsChange={setJobs}
        onHoldChange={setHeld}
      />
    </Stack>
  );
};

export const FannedOutList = () => {
  const [jobs, setJobs] = useState<TaskQueueJob[]>(initialJobs);
  return (
    <Stack width={460}>
      <AgentTaskQueue
        agent={{
          id: "claims-triage",
          name: "Claims Triage Agent",
          color: "#7c3aed",
        }}
        jobs={jobs}
        progress={0.68}
        elapsed={31}
        done={14}
        defaultOpen
        onJobsChange={setJobs}
      />
    </Stack>
  );
};
