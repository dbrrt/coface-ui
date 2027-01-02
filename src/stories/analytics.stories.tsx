import {
  AgentTimeSplit, BreakdownChart, ContextCompaction, EventCalendar, ExperimentCard, KpiChart, LatencyRange,
  MeteringChart, ModelFit, RepoMap, TokenBudget, TokenForecast, ToolActivity,
} from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Analytics & Observability" };

export const ChartsAndModels = () => (
  <Stack width={640}>
    <KpiChart
      title="Weekly completions"
      value="18,420"
      delta={{ text: "+14%", good: true }}
      labels={["Mon", "Tue", "Wed", "Thu", "Fri"]}
      series={[
        { id: "auto", label: "Autonomous", values: [2800, 3100, 3450, 3900, 4120] },
        { id: "assist", label: "Reviewed", values: [420, 390, 410, 340, 290] },
      ]}
    />
    <BreakdownChart
      title="Token spend by category"
      dimensions={[
        {
          id: "team",
          label: "Team",
          parts: [
            { id: "fin", label: "Finance", value: 420_000, note: "Invoice match" },
            { id: "sup", label: "Support", value: 310_000, note: "Draft replies" },
            { id: "eng", label: "Engineering", value: 185_000, note: "PR checks" },
          ],
        },
        {
          id: "model",
          label: "Model",
          parts: [
            { id: "fast", label: "Fast tier", value: 640_000 },
            { id: "deep", label: "Reasoning tier", value: 275_000 },
          ],
        },
      ]}
    />
    <MeteringChart
      title="Daily provider usage"
      unit="k"
      days={[
        { label: "Mon", segments: [{ provider: "Anthropic", value: 120 }, { provider: "OpenAI", value: 80 }] },
        { label: "Tue", segments: [{ provider: "Anthropic", value: 140 }, { provider: "OpenAI", value: 95 }] },
        { label: "Wed", segments: [{ provider: "Anthropic", value: 165 }, { provider: "OpenAI", value: 110 }] },
        { label: "Thu", live: true, segments: [{ provider: "Anthropic", value: 98 }, { provider: "OpenAI", value: 72 }] },
      ]}
    />
    <TokenForecast
      title="Monthly token forecast"
      limit={1_000_000}
      points={[
        { label: "W1", actual: 210_000 },
        { label: "W2", actual: 460_000 },
        { label: "W3", actual: 690_000, projected: 690_000, low: 690_000, high: 690_000 },
        { label: "W4", projected: 920_000, low: 850_000, high: 1_040_000 },
      ]}
    />
    <ExperimentCard
      title="Invoice matching prompt v4"
      status="Running · 14d"
      metrics={[{ id: "acc", label: "Accuracy" }, { id: "cost", label: "Cost" }]}
      variants={[
        { id: "a", name: "Control (v3)", samples: 1240, metrics: { acc: { value: "91.4%", rate: 0.914 }, cost: { value: "€0.018", rate: 0.45 } } },
        { id: "b", name: "Variant (v4)", samples: 1265, winner: true, metrics: { acc: { value: "96.2%", rate: 0.962, delta: "+4.8%" }, cost: { value: "€0.014", rate: 0.35, delta: "-22%" } } },
      ]}
    />
    <EventCalendar
      title="Scheduled runs"
      defaultDate="2026-12-15"
      events={[
        { id: "1", date: "2026-12-15", title: "VAT reconciliation", time: "09:00", tone: "accent" },
        { id: "2", date: "2026-12-18", title: "Month-end close dry run", time: "14:00", tone: "warning" },
      ]}
    />
    <ModelFit
      availableGb={24}
      models={[
        { id: "m1", name: "Llama-3.3-8B-Instruct", memoryGb: 6.2, quantization: "Q4_K_M", pullLayers: [{ name: "weights", doneMb: 4200, totalMb: 5000 }] },
        { id: "m2", name: "Qwen-2.5-32B", memoryGb: 20.4, quantization: "Q4_K_M" },
        { id: "m3", name: "DeepSeek-70B", memoryGb: 42, quantization: "Q4_K_M" },
      ]}
      onPull={() => {}}
    />
  </Stack>
);
ChartsAndModels.storyName = "Charts, Calendar & Models";

export const Observability = () => (
  <Stack width={640}>
    <ContextCompaction
      limit={128_000}
      threshold={0.8}
      model="Claude Sonnet 4.5"
      onCompact={() => {}}
      entries={[
        { id: "e1", kind: "system", label: "Finance governance & chart of accounts", tokens: 6_400 },
        { id: "e2", kind: "tools", label: "ERP, bank feed & VAT verification schemas", tokens: 9_200 },
        { id: "e3", kind: "summary", label: "Compacted turns 1–18", tokens: 12_400, replacedCount: 18, savedTokens: 58_600, detail: "Retained 14 matched invoice IDs and open discrepancies." },
        { id: "e4", kind: "file", label: "statements/2026-12-eur.csv", tokens: 28_500 },
        { id: "e5", kind: "tool", label: "search_ledger(month='2026-12')", tokens: 19_800 },
        { id: "e6", kind: "user", label: "Reconcile remaining Norte Papel lines", tokens: 1_900 },
        { id: "e7", kind: "assistant", label: "Drafting closing journal entries", tokens: 8_600 },
      ]}
    />
    <RepoMap
      files={[
        { path: "src/billing/reconcile.ts", lines: 420, agent: "Invoice bot", status: "editing", added: 38, removed: 12, conflictAgents: ["Invoice bot", "Refactor bot"] },
        { path: "src/billing/ledger.ts", lines: 310, agent: "Invoice bot", status: "editing", added: 19, removed: 4 },
        { path: "src/billing/types.ts", lines: 140, status: "idle" },
        { path: "src/tax/vat-eu.ts", lines: 265, agent: "Tax checker", status: "reading" },
        { path: "src/tax/rates.ts", lines: 180, status: "idle" },
        { path: "tests/e2e/close.spec.ts", lines: 290, agent: "QA checker", status: "editing", added: 44, removed: 0 },
      ]}
      onSelectFile={() => {}}
    />
    <AgentTimeSplit
      workingMs={84_000}
      toolMs={39_000}
      waitingMs={52_000}
      idleMs={15_000}
      live
      onAction={() => {}}
    />
    <LatencyRange
      target={1500}
      points={[
        { label: "08:00", p50: 380, p95: 1120, runs: 142 },
        { label: "09:00", p50: 420, p95: 1380, runs: 198 },
        { label: "10:00", p50: 540, p95: 1920, runs: 264 },
        { label: "11:00", p50: 490, p95: 1680, runs: 231 },
        { label: "12:00", p50: 390, p95: 1190, runs: 175 },
        { label: "13:00", p50: 410, p95: 1340, runs: 210 },
      ]}
      onAction={() => {}}
    />
    <TokenBudget
      title="Per-run token budget"
      limit={40_000}
      runs={[
        { id: "r1", label: "#101", tokens: 24_200, model: "Haiku 4.5" },
        { id: "r2", label: "#102", tokens: 31_800, model: "Sonnet 4.5" },
        { id: "r3", label: "#103", tokens: 48_900, model: "Sonnet 4.5" },
        { id: "r4", label: "#104", tokens: 19_400, model: "Haiku 4.5" },
        { id: "r5", label: "#105", tokens: 53_600, model: "Opus 4.5" },
        { id: "r6", label: "#106", tokens: 36_100, model: "Sonnet 4.5" },
      ]}
      onAction={() => {}}
    />
    <ToolActivity
      days={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}
      tools={[
        { name: "search_ledger", counts: [14, 28, 22, 35, 31, 8, 19] },
        { name: "verify_vat", counts: [9, 16, 18, 21, 24, 4, 12] },
        { name: "fetch_statement", counts: [6, 12, 11, 15, 14, 2, 9] },
        { name: "send_reminder", counts: [2, 0, 5, 8, 6, 0, 3] },
      ]}
      onAction={() => {}}
    />
  </Stack>
);
Observability.storyName = "Observability & Code";
