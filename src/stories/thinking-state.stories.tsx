import { ThinkingState, type ThinkingStep } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Thinking State" };

const steps: ThinkingStep[] = [
  {
    id: "search",
    kind: "search",
    label: "Searching Nordic food distributor filings",
    detail: "Checking Q1 revenue growth and payment delay history for Nordhaven Foods.",
    sources: [
      { label: "Nordhaven Q1 filing", href: "https://filings.example.com/nordhaven-q1", domain: "filings.example.com" },
      { label: "Trade credit ledger", href: "https://ledger.example.com/buyers/8841" },
    ],
    moreSources: [
      { label: "Sector benchmark 2026", href: "https://research.example.com/food-wholesale" },
      { label: "Prior underwriting memo", domain: "internal" },
    ],
  },
  {
    id: "read",
    kind: "read",
    label: "Comparing invoice settlement trends",
    detail: "Average days beyond terms improved from 21 days to 9 days over the last two quarters.",
    sources: [
      { label: "Payment aging report", domain: "internal" },
    ],
  },
  {
    id: "plan",
    kind: "plan",
    label: "Drafting credit limit recommendation",
    detail: "Supporting €250,000 exposure with standard 60-day terms.",
  },
];

export const Working = () => (
  <Stack width={520}>
    <ThinkingState steps={steps} stepMs={1200} />
  </Stack>
);

export const Completed = () => (
  <Stack width={520}>
    <ThinkingState steps={steps} stepMs={0} doneLabel="Ready with recommendation" />
  </Stack>
);

export const Collapsed = () => (
  <Stack width={520}>
    <ThinkingState steps={steps} stepMs={0} defaultOpen={false} />
  </Stack>
);

export const Looping = () => (
  <Stack width={520}>
    <ThinkingState steps={steps} stepMs={1100} loop />
  </Stack>
);
