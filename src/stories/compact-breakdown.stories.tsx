import { useState } from "react";
import { CompactBreakdown, type BreakdownItem } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Compact Breakdown" };

const periods = [{ id: "7d", label: "7d" }, { id: "30d", label: "30d" }, { id: "90d", label: "90d" }];
const data: Record<string, { items: BreakdownItem[]; delta: number }> = {
  "7d": { delta: 12.4, items: [{ label: "Credit review", value: 412 }, { label: "Collections", value: 318 }, { label: "Onboarding", value: 164 }, { label: "Reporting", value: 58 }] },
  "30d": { delta: -3, items: [{ label: "Credit review", value: 1480 }, { label: "Collections", value: 1725 }, { label: "Onboarding", value: 690 }, { label: "Fraud checks", value: 240 }] },
  "90d": { delta: 0, items: [{ label: "Credit review", value: 4310 }, { label: "Collections", value: 3902 }, { label: "Onboarding", value: 2480 }, { label: "Reporting", value: 730 }, { label: "Fraud checks", value: 655 }] },
};
const euro = (n: number) => `€${n.toLocaleString("en")}`;

export const Spending = () => {
  const [period, setPeriod] = useState("7d");
  return (
    <Stack width={360}>
      <CompactBreakdown title="Agent spend" periods={periods} period={period} onPeriodChange={setPeriod} items={data[period]!.items} delta={data[period]!.delta} lowerIsBetter format={euro} />
    </Stack>
  );
};

export const Narrow = () => (
  <Stack width={230}>
    <CompactBreakdown title="Agent spend" items={[...data["7d"]!.items, { label: "A workflow with a very long name", value: 96, color: "var(--cf-warning)" }]} footer={null} format={euro} />
  </Stack>
);

export const Empty = () => <Stack width={360}><CompactBreakdown title="Agent spend" items={[]} format={euro} /></Stack>;
