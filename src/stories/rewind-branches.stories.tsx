import { RewindBranches, type RewindBranch } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Rewind Branches" };

const branches: RewindBranch[] = [
  {
    id: "a1",
    name: "Attempt 1",
    tone: "accent",
    checkpoints: [
      { id: "cp-plan", label: "Plan approved", at: 4 },
      { id: "cp-patch", label: "Schema patched", at: 10 },
    ],
    tasks: [
      { id: "t1", label: "Inspect ledger", start: 0, end: 4, tool: "read_file", tokens: 18_000 },
      { id: "t2", label: "Patch schema", start: 4, end: 10, tool: "edit_file", tokens: 24_000 },
      { id: "t3", label: "Run migration", start: 10, end: 16, tool: "bash", tokens: 31_000, failed: true },
    ],
    result: { ok: false, label: "FK constraint failed" },
  },
  {
    id: "a2",
    name: "Attempt 2",
    parent: "a1",
    checkpoint: "cp-patch",
    tone: "warning",
    tasks: [
      { id: "t4", label: "Backfill nulls", start: 10, end: 15, tool: "bash", tokens: 19_000 },
      { id: "t5", label: "Run test suite", start: 15, end: 21, tool: "bash", tokens: 27_000, failed: true },
    ],
    result: { ok: false, label: "2 tests failed" },
  },
  {
    id: "a3",
    name: "Attempt 3",
    parent: "a1",
    checkpoint: "cp-plan",
    tone: "success",
    tasks: [
      { id: "t6", label: "Add nullable col", start: 4, end: 11, tool: "edit_file", tokens: 16_000 },
      { id: "t7", label: "Backfill & swap", start: 11, end: 18, tool: "bash", tokens: 21_000 },
      { id: "t8", label: "Verify suite", start: 18, end: 24, tool: "bash", tokens: 14_000 },
    ],
    result: { ok: true, label: "All 48 tests passed" },
  },
];

export const Replaying = () => (
  <Stack width={680}>
    <RewindBranches
      title="Migration retries"
      agentId="migrator-1"
      branches={branches}
      speed={6}
      autoPlay
    />
  </Stack>
);

export const StaticFinal = () => (
  <Stack width={680}>
    <RewindBranches
      title="Migration retries"
      agentId="migrator-1"
      branches={branches}
      autoPlay={false}
    />
  </Stack>
);

export const Empty = () => (
  <Stack width={680}>
    <RewindBranches title="Migration retries" branches={[]} />
  </Stack>
);
