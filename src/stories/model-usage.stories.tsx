import { ModelUsage, type ModelUsageCompany } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Model Usage" };

const Mark = ({ letter }: { letter: string }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <rect width="16" height="16" rx="4" fill="currentColor" opacity="0.12" />
    <text x="8" y="11.5" textAnchor="middle" fontSize="9" fontWeight="600" fill="currentColor">{letter}</text>
  </svg>
);

const companies: ModelUsageCompany[] = [
  {
    id: "north", name: "Northwind AI", logo: <Mark letter="N" />,
    models: [
      { id: "n-large", name: "North Large", usage: { tokens: 1_240_000_000, cost: 8_900, requests: 210_000 }, tasks: { coding: { tokens: 900_000_000, cost: 6_400, requests: 120_000 }, research: { tokens: 340_000_000, cost: 2_500, requests: 90_000 } } },
      { id: "n-small", name: "North Small", usage: { tokens: 610_000_000, cost: 900, requests: 540_000 }, tasks: { support: { tokens: 610_000_000, cost: 900, requests: 540_000 } } },
      { id: "n-nano", name: "North Nano", usage: { tokens: 9_000_000, cost: 4, requests: 12_000 } },
    ],
  },
  {
    id: "lumen", name: "Lumen Labs", logo: <Mark letter="L" />,
    models: [
      { id: "l-pro", name: "Lumen Pro", usage: { tokens: 720_000_000, cost: 5_100, requests: 96_000 }, tasks: { writing: { tokens: 480_000_000, cost: 3_300, requests: 60_000 }, data: { tokens: 240_000_000, cost: 1_800, requests: 36_000 } } },
      { id: "l-fast", name: "Lumen Fast", usage: { tokens: 310_000_000, cost: 420, requests: 180_000 }, tasks: { support: { tokens: 310_000_000, cost: 420, requests: 180_000 } } },
    ],
  },
  {
    id: "tern", name: "Tern", logo: <Mark letter="T" />,
    models: [
      { id: "t-1", name: "Tern 1", usage: { tokens: 280_000_000, cost: 640, requests: 44_000 }, tasks: { translation: { tokens: 280_000_000, cost: 640, requests: 44_000 } } },
    ],
  },
];

export const Overview = () => (
  <Stack width={620}>
    <ModelUsage companies={companies} previous={{ tokens: 2_300_000_000, cost: 14_200, requests: 1_140_000 }} />
  </Stack>
);

export const Narrow = () => (
  <Stack width={340}>
    <ModelUsage companies={companies} defaultMetric="cost" />
  </Stack>
);

export const NoUsage = () => (
  <Stack width={620}>
    <ModelUsage companies={companies.map((c) => ({ ...c, models: [] }))} emptyLabel="No usage this week" />
  </Stack>
);
