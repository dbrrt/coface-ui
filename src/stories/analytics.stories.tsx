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
      turns={[
        { turn: 1, tokens: 18_000 },
        { turn: 2, tokens: 48_000 },
        { turn: 3, tokens: 96_000 },
        { turn: 4, tokens: 118_000 },
        { turn: 5, tokens: 42_000, compacted: true, savedTokens: 76_000 },
      ]}
    />
    <RepoMap
      areas={[
        { path: "src/billing/", files: 24, activeAgent: "Invoice bot", recentEdits: 9 },
        { path: "src/tax/", files: 14, recentEdits: 3 },
        { path: "tests/e2e/", files: 19, activeAgent: "QA checker", recentEdits: 5 },
      ]}
    />
    <AgentTimeSplit workingMs={84_000} toolMs={39_000} waitingMs={52_000} idleMs={15_000} />
    <LatencyRange
      buckets={[
        { label: "09:00", p50Ms: 420, p95Ms: 1380 },
        { label: "10:00", p50Ms: 510, p95Ms: 1850 },
        { label: "11:00", p50Ms: 390, p95Ms: 1120 },
      ]}
    />
    <TokenBudget used={84_200} budget={100_000} runsCount={18} />
    <ToolActivity
      days={["Mon", "Tue", "Wed", "Thu", "Fri"]}
      rows={[
        { tool: "search_ledger", counts: [12, 24, 18, 30, 22] },
        { tool: "send_reminder", counts: [2, 0, 5, 8, 4] },
      ]}
    />
  </Stack>
);
Observability.storyName = "Observability & Code";
