import { useEffect, useState } from "react";
import {
  AgentCursors,
  Button,
  acceptSuggestion,
  type AgentCursor,
  type CursorAgent,
  type DocBlock,
  type DocComment,
  type DocSuggestion,
  type DocTab,
} from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Agent Cursors" };

const collaborators: CursorAgent[] = [
  { id: "mira", name: "Mira", color: "#0b63c4", cost: 0.24 },
  { id: "sol", name: "Sol", color: "#17713f", cost: 0.17 },
  { id: "kai", name: "Kai", color: "#9a5000", cost: 0.09 },
];

const docTabs: DocTab[] = [
  { id: "memo", label: "Credit Memo.md" },
  { id: "runbook", label: "Rollout Checklist.md" },
];

const initialMemoBlocks: DocBlock[] = [
  {
    id: "b-title",
    kind: "title",
    text: "Q4 Nordic Supplier Exposure Assessment",
  },
  {
    id: "b-intro",
    kind: "paragraph",
    text: "Following December FX settlement, aggregate SEK trade receivable exposure stands at €1.42M across three tier-one manufacturing suppliers. All invoices cleared intake validation without manual intervention.",
  },
  {
    id: "b-h2",
    kind: "h2",
    text: "Verification Matrix",
  },
  {
    id: "b-table",
    kind: "table",
    columns: ["Supplier", "Exposure", "Check"],
    rows: [
      ["Vattenfall Components AB", "€640,000", { text: "Verified", status: "done" }],
      ["Nordic Precision Oy", "€490,000", { text: "FX hedge pending", status: "waiting" }],
      ["Skåne Logistics Group", "€290,000", { text: "Auditing filings", status: "running" }],
    ],
  },
  {
    id: "b-code",
    kind: "code",
    language: "sql",
    text: "SELECT supplier_id, SUM(net_eur) FROM receivables WHERE quarter = '2026-Q4' GROUP BY 1;",
  },
  {
    id: "b-chart",
    kind: "image",
    loading: true,
    height: 120,
    alt: "Exposure sensitivity chart rendering",
    caption: "Figure 1 — Sol is generating Monte Carlo FX sensitivity bands…",
  },
  {
    id: "b-rec",
    kind: "paragraph",
    text: "Recommendation: raise automatic approval ceiling from €120k to €150k for suppliers with 12 consecutive clean closes.",
  },
];

const runbookBlocks: DocBlock[] = [
  { id: "r-title", kind: "h1", text: "Policy Rollout Checklist" },
  {
    id: "r-list",
    kind: "ordered-list",
    items: [
      "Snapshot existing supplier credit ceilings in Postgres.",
      "Apply SEK hedge threshold rule to Nordic Precision Oy.",
      "Notify Credit Committee channel with signed memo digest.",
    ],
  },
];

const initialSuggestions: DocSuggestion[] = [
  {
    id: "sug-1",
    agent: "mira",
    block: "b-intro",
    at: 84,
    remove: "€1.42M",
    insert: "€1.48M (spot-adjusted)",
    note: "Updated with 16:00 ECB SEK/EUR fixing.",
  },
  {
    id: "sug-2",
    agent: "kai",
    block: "b-rec",
    at: 63,
    remove: "€150k",
    insert: "€165k with 30-day review",
    note: "Matches Q3 committee precedent.",
  },
];

const initialComments: DocComment[] = [
  {
    id: "com-1",
    agent: "kai",
    block: "b-table",
    x: 0.92,
    y: 6,
    text: "Nordic Precision treasury confirmed hedge confirmation arrives by 17:30 CET.",
    replies: [
      { id: "rep-1", author: "Mira", text: "Noted — holding final sign-off until receipt." },
    ],
  },
];

export const CollaborativeDocument = () => {
  const [tab, setTab] = useState("memo");
  const [blocks, setBlocks] = useState<DocBlock[]>(initialMemoBlocks);
  const [suggestions, setSuggestions] = useState<DocSuggestion[]>(initialSuggestions);
  const [comments, setComments] = useState<DocComment[]>(initialComments);
  const [liveMotion, setLiveMotion] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!liveMotion) return;
    const timer = window.setInterval(() => {
      setTick((t) => (t + 1) % 24);
    }, 900);
    return () => window.clearInterval(timer);
  }, [liveMotion]);

  const cursors: Record<string, AgentCursor | null> =
    tab === "memo"
      ? {
          mira: {
            block: "b-intro",
            at: 26 + (tick % 18),
            select: [10, 26],
            doing: "Checking FX fixing",
            typing: true,
          },
          sol: {
            block: "b-chart",
            point: "corner",
            doing: "Rendering figure",
          },
          kai: tick % 6 === 5 ? null : {
            block: "b-rec",
            at: 16 + ((tick * 3) % 30),
            doing: "Reviewing ceiling",
          },
        }
      : {
          mira: {
            block: "r-title",
            at: 24,
            doing: "Reading checklist",
          },
          sol: null,
          kai: null,
        };

  const handleAccept = (sug: DocSuggestion) => {
    const next = acceptSuggestion(blocks, suggestions, sug.id);
    setBlocks(next.blocks);
    setSuggestions(next.suggestions);
  };

  const handleAcceptAll = () => {
    let curBlocks = blocks;
    let curSugs = suggestions;
    for (const s of suggestions) {
      const res = acceptSuggestion(curBlocks, curSugs, s.id);
      curBlocks = res.blocks;
      curSugs = res.suggestions;
    }
    setBlocks(curBlocks);
    setSuggestions(curSugs);
  };

  return (
    <Stack width={820}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <Button size="sm" variant="secondary" onClick={() => setLiveMotion((m) => !m)}>
            {liveMotion ? "Pause live cursors" : "Resume live cursors"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setBlocks(initialMemoBlocks);
              setSuggestions(initialSuggestions);
              setComments(initialComments);
              setTab("memo");
            }}
          >
            Reset document
          </Button>
        </div>
        <span className="cf-muted">Click a face to follow · Click inline edits to review</span>
      </div>

      <AgentCursors
        title="Q4 Supplier Risk Memo"
        agents={collaborators}
        tabs={docTabs}
        tab={tab}
        onTabChange={setTab}
        blocks={tab === "memo" ? blocks : runbookBlocks}
        cursors={cursors}
        suggestions={tab === "memo" ? suggestions : []}
        comments={tab === "memo" ? comments : []}
        onAccept={handleAccept}
        onReject={(sug) => setSuggestions((prev) => prev.filter((s) => s.id !== sug.id))}
        onAcceptAll={handleAcceptAll}
        onResolveComment={(c) => setComments((prev) => prev.filter((item) => item.id !== c.id))}
        onReply={(c, text) =>
          setComments((prev) =>
            prev.map((item) =>
              item.id === c.id
                ? {
                    ...item,
                    replies: [...(item.replies ?? []), { id: `r-${Date.now()}`, author: "You", text }],
                  }
                : item,
            ),
          )
        }
      />
    </Stack>
  );
};
CollaborativeDocument.storyName = "Multiplayer Document with Suggestions, Comments & Tabs";
