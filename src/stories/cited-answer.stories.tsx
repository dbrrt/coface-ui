import { CitedAnswer, type CitedSegment, type CitedSource } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Cited Answer" };

const sources: CitedSource[] = [
  {
    id: "registry", name: "Trade Registry", title: "Annual accounts, Nordhaven Foods", date: "12 Mar 2026", url: "https://example.com/registry",
    quote: "Revenue rose to €48.2m in 2025, while operating cash flow turned positive for the first time in three years.",
    match: ["€48.2m", "operating cash flow turned positive"],
  },
  {
    id: "payments", name: "Payment Watch", title: "Supplier payment behaviour, food sector", date: "2 Apr 2026", url: "https://example.com/payments",
    quote: "Nordhaven settled invoices 9 days after the due date on average, down from 21 days a year earlier.",
    match: ["9 days after the due date"],
  },
  { id: "note", name: "Analyst note with a rather long name", title: "Call with the finance team", quote: "The new credit line runs until 2028." },
];

const segments: CitedSegment[] = [
  { text: "Nordhaven Foods looks stable enough for the requested limit. " },
  { text: "Revenue reached €48.2m in 2025 and operating cash flow is positive again.", cite: ["registry"] },
  { text: " It also pays faster: invoices are now settled about 9 days late, not 21.", cite: ["payments"] },
  { text: "The main risk is refinancing, but the credit line is in place until 2028", cite: ["note", "registry"], paragraph: true },
  { text: ", which covers the policy period." },
];

export const Answer = () => (
  <Stack width={480}>
    <CitedAnswer segments={segments} sources={sources} pagesRead={12} action={{ label: "Follow up", onClick: () => {} }} />
  </Stack>
);

export const QuoteOpen = () => (
  <Stack width={480}>
    <CitedAnswer segments={segments} sources={sources} defaultOpen="registry" />
  </Stack>
);

export const Narrow = () => (
  <Stack width={300}>
    <CitedAnswer segments={segments} sources={sources} pagesRead={12} defaultOpen="payments" action={{ label: "Follow up", onClick: () => {} }} />
  </Stack>
);
