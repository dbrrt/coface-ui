import { CostWaterfall, type CostStep } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Cost Waterfall" };

const sampleSteps: CostStep[] = [
  {
    id: "plan-llm",
    name: "Plan underwriting workflow",
    kind: "llm",
    status: "done",
    model: "claude-sonnet-4",
    tokensIn: 2_400,
    tokensOut: 620,
    cost: 0.016,
    duration: 1_850,
    input: "Underwrite €1.4M trade credit facility for Nordisk Stål AB. Identify required registry, financial, and stress checks.",
    output: "1. Pull commercial registry & UBO chain.\n2. Parse FY23–FY25 audited statements.\n3. Run sector stress simulation.\n4. Synthesize credit memo.",
  },
  {
    id: "fin-agent",
    name: "Financials Sub-Agent",
    kind: "agent",
    status: "done",
    detail: "2 steps",
    input: "Extract audited ratios and apply prompt-cache discount on 64-page annual report.",
    output: "Net debt / EBITDA = 1.8x, DSCR = 2.1x, current ratio = 1.45x.",
    children: [
      {
        id: "ocr-tool",
        name: "pdf.extract_tables",
        kind: "tool",
        status: "done",
        detail: "64 pages",
        tokensIn: 800,
        tokensOut: 4_200,
        cost: 0.012,
        duration: 2_400,
        input: '{ "documentId": "doc_fy25_nordisk", "tables": ["balance_sheet", "cash_flow"] }',
        output: "Extracted 9 normalized financial schedules (FY23–FY25) with zero checksum discrepancies.",
      },
      {
        id: "ratio-llm",
        name: "Synthesize covenant ratios",
        kind: "llm",
        status: "done",
        model: "claude-opus-4",
        tokensIn: 14_800,
        tokensOut: 2_150,
        cost: 0.084,
        duration: 5_100,
        input: "Analyze the 9 extracted schedules for working-capital drift, off-balance-sheet guarantees, and covenant headroom.\n\nSchedule 1: Consolidated Balance Sheet (SEK millions)...\nSchedule 2: Operating Cash Flow Bridge...\nSchedule 3: Debt Maturity Profile (2026–2030)...",
        output: "EBITDA margin expanded +140bps YoY. Working capital cycle stable at 48 days. Recommend €1.4M limit with quarterly inventory reporting.",
      },
      {
        id: "cache-credit",
        name: "Prompt cache credit",
        kind: "tool",
        status: "done",
        detail: "90% cache hit",
        cost: -0.018,
        duration: 40,
        output: "Applied -$0.018 cached prefix discount across 12,400 shared financial context tokens.",
      },
    ],
  },
  {
    id: "kyb-agent",
    name: "Sanctions & Registry Sub-Agent",
    kind: "agent",
    status: "running",
    children: [
      {
        id: "customs-tool",
        name: "port_registry.verify_bol",
        kind: "tool",
        status: "failed",
        tokensIn: 320,
        tokensOut: 140,
        cost: 0.004,
        duration: 3_200,
        input: '{ "bolNumber": "SE-99241-A", "jurisdiction": "SE" }',
        error: "RegistryGatewayError: Upstream maritime customs endpoint returned HTTP 503 after 3 retries.",
      },
      {
        id: "memo-llm",
        name: "Draft executive credit memo",
        kind: "llm",
        status: "running",
        model: "claude-sonnet-4",
        tokensIn: 9_600,
        tokensOut: 1_450,
        cost: 0.049,
        duration: 2_900,
        input: "Draft committee memo incorporating financial ratios and noting pending customs BOL verification.",
      },
    ],
  },
];

export const LiveRunWaterfall = () => (
  <Stack width={920}>
    <CostWaterfall
      title="Underwriting run"
      task="Nordisk Stål AB · €1.4M limit review"
      steps={sampleSteps}
    />
  </Stack>
);

export const TokensView = () => (
  <Stack width={920}>
    <CostWaterfall
      title="Token spend breakdown"
      task="Nordisk Stål AB"
      steps={sampleSteps}
      defaultMode="tokens"
      defaultOpenId="ratio-llm"
    />
  </Stack>
);
