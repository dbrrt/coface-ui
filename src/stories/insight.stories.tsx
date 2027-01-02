import { useState } from "react";
import {
  AgentObservabilityStack, ContextMap, CriticalPath, DiffTimeline, FeedbackMemory, MemoryGraph, ModelPull, TokenFlow, ToolCallLens,
  ToolCallsNetwork, type ContextBlock, type MemoryGraphNode, type MemoryRule, type ToolCall,
} from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Memory & Insight" };

const now = Date.now();
const ago = (minutes: number) => now - minutes * 60_000;

export const Memories = () => {
  const [memories, setMemories] = useState<MemoryGraphNode[]>([
    { id: "1", text: "Ana wants totals without VAT", source: "Chat with Ana", tag: "Preference", uses: 14, learned: ago(9_000) },
    { id: "2", text: "The close is on the third working day", tag: "Rule", uses: 3, related: ["1"] },
    { id: "3", text: "Nordwind sends paper invoices", outdated: true, tag: "Supplier" },
  ]);
  const [off, setOff] = useState<string[]>([]);
  return (
    <Stack width={860}>
      <MemoryGraph
        agent={{ id: "close", name: "Close agent", subtitle: "Closing December" }} memories={memories} using={["1", "erp"]}
        tools={[
          { id: "erp", name: "ERP", access: "Read and write", calls: 212, disabled: off.includes("erp") },
          { id: "bank", name: "Bank", access: "Read only", calls: 14, disabled: off.includes("bank") },
        ]}
        onToggle={(kind, id, enabled) => {
          if (kind === "tool") setOff(enabled ? off.filter((item) => item !== id) : [...off, id]);
          else setMemories(memories.map((memory) => (memory.id === id ? { ...memory, disabled: !enabled } : memory)));
        }}
        onAdd={(memory) => setMemories([...memories, { ...memory, id: String(memories.length + 1) }])}
      />
    </Stack>
  );
};
Memories.storyName = "Memory Graph";

const full: ContextBlock[] = [
  { id: "system", label: "Instructions", kind: "system", tokens: 4_200 },
  { id: "tools", label: "Tools", kind: "tools", tokens: 9_800, items: [{ label: "ERP" }, { label: "Bank" }] },
  { id: "chat", label: "Conversation", kind: "chat", tokens: 61_000 },
  { id: "file", label: "orders.csv", kind: "file", tokens: 72_000, detail: "326 rows" },
  { id: "result", label: "Bank statement", kind: "result", tokens: 31_000 },
];
const summary: ContextBlock = { id: "summary", label: "Summary so far", kind: "summary", tokens: 3_400 };

export const Contexts = () => (
  <Stack width={760}>
    <ContextMap
      limit={200_000} blocks={[...full.filter((block) => block.id !== "chat" && block.id !== "result"), summary]}
      compaction={{ before: full, summarized: ["chat"], dropped: ["result"], summary }}
    />
  </Stack>
);
Contexts.storyName = "Context Map";

export const Feedback = () => {
  const [rules, setRules] = useState<MemoryRule[]>([
    { id: "tone", text: "Write to customers without exclamation marks", topic: "Tone", state: "new" },
    { id: "vat", text: "Show totals without VAT", topic: "Reports", used: 14, state: "kept" },
  ]);
  return (
    <Stack width={760}>
      <FeedbackMemory
        agent={{ id: "writer", name: "Writer" }} rules={rules}
        feedback={[
          { id: "1", text: "Too cheerful for a complaint.", author: "Tom Berg", source: { label: "Mail draft" }, at: "Today", rule: "tone" },
          { id: "2", text: "Please leave VAT out.", author: "Ana Ruiz", at: "Monday", rule: "vat" },
        ]}
        onKeep={(id) => setRules(rules.map((rule) => (rule.id === id ? { ...rule, state: "kept" } : rule)))}
        onForget={(id) => setRules(rules.filter((rule) => rule.id !== id))}
      />
    </Stack>
  );
};
Feedback.storyName = "Feedback Memory";

export const Download = () => {
  const [paused, setPaused] = useState(false);
  return (
    <Stack width={540}>
      <ModelPull
        model="qwen2.5-coder" tag="14b-q4_K_M" status={paused ? "paused" : "pulling"} speedBytesPerSec={42_000_000} onPauseToggle={() => setPaused(!paused)} onCancel={() => {}}
        layers={[
          { id: "manifest", label: "Manifest", kind: "manifest", doneBytes: 4_000, totalBytes: 4_000 },
          { id: "weights", label: "Weights", kind: "weights", doneBytes: 5_400_000_000, totalBytes: 8_900_000_000 },
          { id: "tokenizer", label: "Tokenizer", kind: "tokenizer", doneBytes: 0, totalBytes: 11_000_000 },
        ]}
      />
    </Stack>
  );
};
Download.storyName = "Model Pull";

export const Signals = () => (
  <Stack width={420}>
    <AgentObservabilityStack
      label="Agent signals"
      signals={[
        { id: "runs", title: "Runs today", value: "184", view: "trend", series: [12, 18, 16, 24, 31, 29, 38], facts: [{ icon: "runs", label: "12 more than yesterday" }] },
        { id: "limits", title: "Limits", value: "71%", view: "limits", agent: "Close agent", bars: [{ label: "Requests", value: 71 }, { label: "Tokens", value: 44 }] },
        { id: "health", title: "Failed calls", value: "3", view: "health", time: "Last hour", series: [0, 1, 0, 2, 0], facts: [{ icon: "alert", label: "All from the bank" }] },
      ]}
    />
  </Stack>
);
Signals.storyName = "Agent Observability Stack";

export const Edits = () => (
  <Stack width={680}>
    <DiffTimeline
      agent={{ id: "code", name: "Code agent" }} context="Fix the export bug" elapsed={150} duration={180}
      edits={[
        { id: "1", at: 20, file: "src/export.ts", added: 18, removed: 4, diff: ["- format(date)", "+ format(date, locale)"] },
        { id: "2", at: 74, file: "src/export.test.ts", added: 31, removed: 0 },
        { id: "3", at: 131, file: "src/export.ts", added: 6, removed: 5 },
      ]}
    />
  </Stack>
);
Edits.storyName = "Diff Timeline";

export const Tokens = () => (
  <Stack width={860}>
    <TokenFlow
      previous={{ tokens: 410_000, cost: 1.9 }}
      sources={[{ id: "system", label: "Instructions", kind: "system" }, { id: "files", label: "Files", kind: "file" }, { id: "chat", label: "Conversation", kind: "user" }]}
      models={[{ id: "small", label: "Small model", price: 0.5 }, { id: "large", label: "Large model", price: 6 }]}
      outcomes={[{ id: "ok", label: "Delivered", tone: "delivered" }, { id: "retry", label: "Retried", tone: "retried" }, { id: "lost", label: "Not used", tone: "wasted" }]}
      links={[
        { from: "system", to: "small", tokens: 60_000 }, { from: "files", to: "large", tokens: 210_000 }, { from: "chat", to: "small", tokens: 90_000 },
        { from: "small", to: "ok", tokens: 130_000 }, { from: "small", to: "lost", tokens: 20_000 }, { from: "large", to: "ok", tokens: 170_000 }, { from: "large", to: "retry", tokens: 40_000 },
      ]}
    />
  </Stack>
);
Tokens.storyName = "Token Flow";

export const Calls = () => (
  <Stack width={860}>
    <ToolCallsNetwork
      now={9_000} defaultOpenId="bank" agents={[{ id: "close", name: "Close agent" }, { id: "match", name: "Order matcher" }]}
      calls={[
        { id: "plan", name: "Plan the work", kind: "llm", status: "done", agent: "close", start: 0, end: 1_800, tokensIn: 2_400, tokensOut: 310, phases: { queued: 120, waiting: 600 } },
        { id: "bank", name: "Get statement", kind: "tool", status: "failed", agent: "close", start: 1_900, end: 5_200, code: 504, error: "The bank did not answer.", request: { account: "main" }, retries: [{ start: 1_900, duration: 1_500, code: 504 }] },
        { id: "orders", name: "Read orders", kind: "tool", status: "done", agent: "match", start: 2_000, end: 3_100, bytes: 48_200, code: 200, response: { rows: 326 } },
        { id: "match", name: "Match orders", kind: "llm", status: "running", agent: "match", start: 3_200 },
      ]}
    />
  </Stack>
);
Calls.storyName = "Tool Calls Network";

const lensCalls: ToolCall[] = Array.from({ length: 60 }, (_, index) => {
  const slow = index > 34 && index < 44;
  return { t: ago(60 - index), ms: slow ? 2_400 + (index % 4) * 500 : 240 + ((index * 37) % 9) * 40, outcome: index === 40 ? "error" : slow ? "slow" : "ok", tool: index % 3 ? "ERP" : "Bank" };
});

export const Lens = () => (
  <Stack width={760}>
    <ToolCallLens calls={lensCalls} slowAfter={2_000} previousP95={900} agent="Close agent" notes={[{ from: ago(26), to: ago(16), text: "The bank answered slowly during its backup." }]} />
  </Stack>
);
Lens.storyName = "Tool Call Lens";

export const Critical = () => (
  <Stack width={860}>
    <CriticalPath
      title="What made the report slow"
      lanes={[{ id: "lead", name: "Report agent" }, { id: "news", name: "News agent" }, { id: "price", name: "Price agent" }]}
      spans={[
        { id: "plan", name: "Plan", lane: "lead", kind: "llm", duration: 2_000 },
        { id: "news", name: "Read news", lane: "news", kind: "tool", duration: 9_000, deps: ["plan"] },
        { id: "price", name: "Get prices", lane: "price", kind: "tool", duration: 4_000, deps: ["plan"] },
        { id: "write", name: "Write report", lane: "lead", kind: "llm", duration: 5_000, deps: ["news", "price"] },
      ]}
    />
  </Stack>
);
Critical.storyName = "Critical Path";
