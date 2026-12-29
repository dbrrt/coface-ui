import { useState } from "react";
import { Button, DataTable, StatCard, TrendChart, UsageMeter } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Data" };

export const Stats = () => (
  <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", maxWidth: 720 }}>
    <StatCard label="Invoices handled" value="1,284" change={{ text: "+12%", good: true }} compare="on November" values={[31, 38, 35, 44, 41, 52, 58]} />
    <StatCard label="Sent to a person" value="6.1%" change={{ text: "+0.8 pts", good: false }} compare="on November" values={[5, 5.2, 4.9, 5.6, 5.8, 6, 6.1]} />
    <StatCard label="Connected systems" value="9" change={{ text: "No change" }} />
  </div>
);
Stats.storyName = "Stat Card";

export const Trends = () => (
  <Stack width={640}>
    <TrendChart
      title="Invoices per day" labels={["7 Dec", "8 Dec", "9 Dec", "10 Dec", "11 Dec", "12 Dec", "13 Dec"]}
      series={[
        { id: "auto", label: "Handled alone", values: [142, 168, 159, 187, 204, null, 88] },
        { id: "help", label: "With help", values: [21, 18, 26, 14, 12, null, 6] },
      ]}
    />
  </Stack>
);
Trends.storyName = "Trend Chart";

export const Usage = () => (
  <Stack>
    <UsageMeter label="Agent runs" used={3120} limit={10_000} note="Starts again on 1 January" />
    <UsageMeter label="Storage" used={43.5} limit={50} format={(value) => `${value} GB`} />
    <UsageMeter label="Seats" used={12} limit={12} note="Remove someone or add seats." />
  </Stack>
);
Usage.storyName = "Usage Meter";

const suppliers = [
  { id: "1", name: "Norte Papel", country: "Spain", open: 4180, due: "2026-12-29" }, { id: "2", name: "Lindqvist AB", country: "Sweden", open: 960, due: "2027-01-08" },
  { id: "3", name: "Hafen Logistik", country: "Germany", open: 12_400, due: "2026-12-31" }, { id: "4", name: "Orto Verde", country: "Italy", open: 0, due: null },
  { id: "5", name: "Atelier Roche", country: "France", open: 2275, due: "2027-01-15" }, { id: "6", name: "Kowalski Druk", country: "Poland", open: 310, due: "2027-01-03" },
];
export const Tables = () => {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <Stack width={720}>
      <DataTable
        title="Suppliers" rows={suppliers} rowId={(row) => row.id} pageSize={4} selected={selected} onSelect={setSelected}
        defaultSort={{ columnId: "open", descending: true }} actions={() => <Button size="sm" onClick={() => setSelected([])}>Clear</Button>}
        columns={[
          { id: "name", header: "Supplier", value: (row) => row.name },
          { id: "country", header: "Country", value: (row) => row.country },
          { id: "open", header: "Open", align: "end", value: (row) => row.open, cell: (row) => `€${row.open.toLocaleString()}` },
          { id: "due", header: "Next due", value: (row) => row.due, cell: (row) => row.due ?? "None" },
        ]}
      />
    </Stack>
  );
};
Tables.storyName = "Data Table";
