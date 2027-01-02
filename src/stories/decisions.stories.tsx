import {
  AgentConsensus, BeliefTrail, CacheFlow, DecisionLoop, DecisionPipeline, DecisionTree, FallbackChain, JudgeBracket, ModelCascade, RerankList,
} from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Decisions" };

export const Tree = () => (
  <Stack width={680}>
    <DecisionTree
      allowOther
      decisions={[
        {
          id: "dup", question: "Two invoices have the same number. What should I do?", agent: "Close agent", risk: "medium", context: "Both are from Nordwind GmbH.",
          options: [
            { label: "Ask the supplier", pick: true, effects: ["Payment waits about two days"] },
            { label: "Pay both", effects: [{ text: "May pay €2,480 twice", note: "The totals are equal.", source: "Invoice 8841" }] },
          ],
        },
        { id: "late", question: "Send a reminder to Lumen SARL?", agent: "Close agent", risk: "low", options: [{ label: "Send it", pick: true }, { label: "Wait a week" }] },
      ]}
      onChoose={() => new Promise((resolve) => setTimeout(() => resolve("Done"), 600))}
    />
  </Stack>
);
Tree.storyName = "Decision Tree";

export const Bracket = () => (
  <Stack width={860}>
    <JudgeBracket
      task="Write the shortest correct summary" judge="Judge agent" judging="1:0"
      contenders={[
        { id: "a", name: "Draft A", output: "Sales rose 12% in December." }, { id: "b", name: "Draft B", output: "December was a good month." },
        { id: "c", name: "Draft C", output: "Sales rose." }, { id: "d", name: "Draft D", output: "Sales rose 12%, mostly in France." },
      ]}
      verdicts={{ "0:0": { winner: "a", reason: "It names the number.", scores: [8, 5] }, "0:1": { winner: "d", reason: "It says where.", scores: [4, 9] } }}
    />
  </Stack>
);
Bracket.storyName = "Judge Bracket";

export const Cascade = () => (
  <Stack width={760}>
    <ModelCascade
      baseline="large"
      tiers={[
        { id: "small", name: "Small model", latencyMs: 300, costPer1k: 0.2, tone: "teal" },
        { id: "large", name: "Large model", latencyMs: 2_400, costPer1k: 6, tone: "purple" },
        { id: "person", name: "Tom Berg", kind: "person", costPer1k: 1.5, tone: "orange" },
      ]}
      items={[
        { id: "1", tier: "small", title: "Where is my parcel?", output: { name: "topic", value: "delivery" } },
        { id: "2", tier: "small", title: "Change my address", output: { name: "topic", value: "account" } },
        { id: "3", tier: "large", title: "Wrong VAT on two invoices", source: { name: "Mail" } },
        { id: "4", tier: "person", title: "Threat of legal action" },
      ]}
    />
  </Stack>
);
Cascade.storyName = "Model Cascade";

export const Fallback = () => (
  <Stack width={760}>
    <FallbackChain
      route="summaries" request={{ name: "Close agent", text: "Summarize December" }} response={{ name: "Answer", text: "326 invoices, two open" }} onRetry={() => {}}
      attempts={[
        { id: "1", model: "Large model", provider: "Provider A", status: "failed", durationMs: 30_000, error: "Timeout" },
        { id: "2", model: "Medium model", provider: "Provider B", status: "answered", durationMs: 2_100, cost: 0.004 },
        { id: "3", model: "Local model", status: "skipped" },
      ]}
    />
  </Stack>
);
Fallback.storyName = "Fallback Chain";

export const Cache = () => (
  <Stack width={860}>
    <CacheFlow
      previousHitRate={0.38} ranges={[{ id: "hour", label: "1h", long: "Last hour" }, { id: "day", label: "24h", long: "Last 24 hours" }]}
      sources={[{ id: "shop", name: "Shop chat", rate: 42, hitRate: 0.61 }, { id: "mail", name: "Mail", rate: 12, hitRate: 0.22 }]}
      models={[{ id: "small", name: "Small model", share: 0.8, errorRate: 0.01 }, { id: "large", name: "Large model", share: 0.2, errorRate: 0.03 }]}
    />
  </Stack>
);
Cache.storyName = "Cache Flow";

export const Loop = () => (
  <Stack width={860}>
    <DecisionLoop
      model={{ id: "triage", name: "Triage model" }} defaultThreshold={0.8} review={{ label: "Ask a person", via: "Inbox" }}
      actions={[{ id: "refund", label: "Refund", via: "Shop", count: 14 }, { id: "answer", label: "Answer", via: "Mail", count: 62 }]}
      rules={[{ id: "limit", code: "amount <= 100", why: "Larger refunds need a person.", test: (event) => event.id !== "2" }]}
      events={[
        { id: "1", title: "Broken cup", text: "The cup arrived broken.", source: "Mail", fields: [{ label: "Amount", value: "€18" }], decision: { choice: "refund", scores: { refund: 0.93, answer: 0.07 } } },
        { id: "2", title: "Broken table", source: "Mail", fields: [{ label: "Amount", value: "€420" }], decision: { choice: "refund", scores: { refund: 0.9, answer: 0.1 } } },
        { id: "3", title: "Unclear request", source: "Chat", decision: { choice: "answer", scores: { refund: 0.44, answer: 0.56 } } },
      ]}
    />
  </Stack>
);
Loop.storyName = "Decision Loop";

export const Pipeline = () => (
  <Stack width={860}>
    <DecisionPipeline
      steps={[
        { id: "extract", label: "Read total", kind: "extract", ask: "What is the total?" },
        { id: "check", label: "Matches order", kind: "check" },
        { id: "route", label: "Next step", kind: "route" },
      ]}
      runs={[
        {
          id: "1", title: "Invoice 8841", text: "The total is €2,480.00.", source: "Mail", action: { label: "Pay", status: "Queued", via: "Bank" },
          results: { extract: { value: "€2,480.00", score: 0.98, ms: 320, cost: 0.0004 }, check: { value: "Yes", score: 0.95, ms: 180, cost: 0.0002 }, route: { value: "pay", ms: 90, cost: 0.0001 } },
        },
        {
          id: "2", title: "Invoice 8850", text: "See attachment.", action: { label: "Ask Ana Ruiz", status: "Waiting", person: true },
          results: { extract: { value: "Not found", missing: true, ms: 410, cost: 0.0004 }, check: { value: "No", score: 0.6, ms: 170, cost: 0.0002 }, route: { value: "person", ms: 80, cost: 0.0001 } },
        },
      ]}
    />
  </Stack>
);
Pipeline.storyName = "Decision Pipeline";

export const Consensus = () => (
  <Stack width={680}>
    <AgentConsensus
      question="Is this review genuine?" quorum={3} round={2}
      agents={[{ id: "a", name: "Text agent" }, { id: "b", name: "Account agent" }, { id: "c", name: "Order agent" }, { id: "d", name: "Image agent" }]}
      options={[{ id: "yes", label: "Genuine" }, { id: "no", label: "Fake", detail: "Hide it and tell the shop" }]}
      votes={[
        { agent: "a", option: "yes", reason: "It names details of the product." }, { agent: "b", option: "no", reason: "The account is one day old." },
        { agent: "c", option: "yes", reason: "There is a matching order." }, { agent: "d" },
      ]}
    />
  </Stack>
);
Consensus.storyName = "Agent Consensus";

export const Belief = () => (
  <Stack width={680}>
    <BeliefTrail
      question="Will the supplier deliver on time?" expected={4} agent={{ id: "research", name: "Research agent" }}
      sources={[
        { id: "1", title: "Last ten deliveries", domain: "ERP", belief: 72, note: "Nine were on time." },
        { id: "2", title: "Port strike announced", domain: "news", belief: 41 },
        { id: "3", title: "Mail from the supplier", domain: "Mail" },
      ]}
    />
  </Stack>
);
Belief.storyName = "Belief Trail";

export const Rerank = () => (
  <Stack width={680}>
    <RerankList
      model={{ id: "rerank", name: "Rerank model" }} topK={2}
      queries={[{
        id: "1", query: "How long do refunds take?",
        chunks: [
          { id: "a", title: "Refund policy", snippet: "Refunds arrive within five days.", source: "Help center", similarity: 0.78, relevance: 0.96 },
          { id: "b", title: "Refund form", snippet: "Fill in this form to ask for a refund.", similarity: 0.84, relevance: 0.41 },
          { id: "c", title: "Payment times", snippet: "Banks need one or two days.", similarity: 0.69, relevance: 0.74 },
        ],
      }]}
    />
  </Stack>
);
Rerank.storyName = "Rerank List";
