import { useState } from "react";
import { AgentNetwork, AgentTree, RunHistory, type Checkpoint } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Structure" };

const now = Date.now();
const ago = (minutes: number) => now - minutes * 60_000;

const attempts: Checkpoint[] = [
  { id: "1", title: "Read the supplier list", at: ago(50) },
  { id: "2", title: "Grouped by country", parents: ["1"], at: ago(44) },
  { id: "3", title: "Merged by name", parents: ["2"], at: ago(38), detail: "Joined two different companies" },
  { id: "4", title: "Merged by VAT number", parents: ["2"], at: ago(20) },
  { id: "5", title: "Checked totals", parents: ["4"], at: ago(12) },
];
export const Rewind = () => {
  const [current, setCurrent] = useState("5");
  return (
    <Stack width={520}>
      <RunHistory
        checkpoints={attempts} currentId={current}
        onRewind={async (checkpoint) => {
          await new Promise((resolve) => setTimeout(resolve, 600));
          setCurrent(checkpoint.id);
        }}
      />
    </Stack>
  );
};
Rewind.storyName = "Run History";

export const Parallel = () => (
  <Stack width={520}>
    <RunHistory
      title="Market report"
      checkpoints={[
        { id: "plan", title: "Split the work", agent: "Report agent", at: ago(30) },
        { id: "news", title: "Read 40 articles", agent: "News agent", parents: ["plan"], at: ago(24) },
        { id: "price", title: "Collected prices", agent: "Price agent", parents: ["plan"], at: ago(18) },
        { id: "forum", title: "Reading customer forums", agent: "Forum agent", parents: ["plan"], status: "running", at: ago(16) },
        { id: "join", title: "Write the report", agent: "Report agent", parents: ["news", "price", "forum"], status: "queued" },
      ]}
    />
  </Stack>
);
Parallel.storyName = "Run History, Parallel";

export const Tree = () => (
  <Stack width={640}>
    <AgentTree
      title="Finance team" defaultFolded={["support"]} onSelect={() => {}}
      agents={[
        { id: "ines", name: "Inés Vidal", kind: "person", detail: "Head of finance" },
        { id: "close", name: "Close agent", parentId: "ines", detail: "Closing December", status: "running", context: 0.62 },
        { id: "match", name: "Order matcher", parentId: "close", detail: "Comparing 326 totals", status: "running", context: 0.91 },
        { id: "bank", name: "Bank agent", parentId: "close", detail: "Statement fetched", status: "done", context: 0.18 },
        { id: "tom", name: "Tom Berg", kind: "person", detail: "Customer care" },
        { id: "support", name: "Support agent", parentId: "tom", detail: "Answering 84 emails", status: "running", context: 0.4 },
        { id: "refund", name: "Refund agent", parentId: "support", detail: "Needs approval for €240", status: "waiting" },
        { id: "lookup", name: "Order lookup", parentId: "support", status: "failed" },
      ]}
    />
  </Stack>
);
Tree.storyName = "Agent Tree";

export const Network = () => (
  <Stack width={860}>
    <AgentNetwork
      title="Who uses what" onOpen={() => {}}
      columns={[
        { id: "agents", label: "Agents", nodes: [{ id: "close", name: "Close agent", detail: "Closing December", status: "running" }, { id: "support", name: "Support agent", detail: "Answering emails", status: "running" }, { id: "contract", name: "Contract agent", detail: "Needs archive access", status: "waiting" }] },
        { id: "tools", label: "Tools", nodes: [{ id: "erp", name: "ERP" }, { id: "mail", name: "Mail" }, { id: "archive", name: "Archive" }, { id: "bank", name: "Bank" }] },
        { id: "work", label: "Projects", nodes: [{ id: "dec", name: "December close", detail: "212 of 326 matched" }, { id: "care", name: "Customer care", detail: "31 replies drafted" }] },
      ]}
      links={[
        { from: "close", to: "erp", calls: 212, active: true }, { from: "close", to: "bank", calls: 14, failed: 2 }, { from: "support", to: "mail", calls: 84, active: true },
        { from: "support", to: "erp", calls: 31 }, { from: "contract", to: "archive", calls: 3 }, { from: "erp", to: "dec", calls: 212 }, { from: "bank", to: "dec", calls: 12 }, { from: "mail", to: "care", calls: 84 },
      ]}
    />
  </Stack>
);
Network.storyName = "Agent Network";
