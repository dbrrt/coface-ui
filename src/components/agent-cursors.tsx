"use client";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { CheckIcon, CloseIcon } from "../lib/icons.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

export interface CursorAgent {
  id: string;
  name: string;
  /** CSS color for pointer, selection and proposed edits; defaults to ink when omitted. */
  color?: string;
  avatar?: ReactNode;
  /** Fill tint when this agent's face is followed in the header. */
  tint?: string;
  /** Running cost accrued by this agent. */
  cost?: number;
}

export type DocTableStatus = "done" | "running" | "waiting" | "failed" | "neutral";

export type DocTableCell =
  | string
  | {
      text: string;
      status?: DocTableStatus;
    };

export type DocBlockKind =
  | "title"
  | "h1"
  | "h2"
  | "h3"
  | "paragraph"
  | "list"
  | "ordered-list"
  | "code"
  | "image"
  | "table";

export interface DocBlock {
  id: string;
  kind?: DocBlockKind;
  text?: string;
  items?: string[];
  language?: string;
  src?: string;
  alt?: string;
  caption?: string;
  width?: number;
  height?: number;
  loading?: boolean;
  columns?: string[];
  rows?: DocTableCell[][];
}

export interface AgentCursor {
  /** Target block id (or comment id when `in === "comment"`). */
  block: string;
  /** Character offset inside `block.text`. */
  at?: number;
  in?: "block" | "comment";
  /** Selected character range `[start, end]` inside `block.text`. */
  select?: [number, number];
  /** Anchor point on an image block. */
  point?: "middle" | "corner";
  /** Short live action label on the pointer flag, e.g. "Drafting intro". */
  doing?: string;
  /** Holds a typing caret while the pointer advances letter by letter. */
  typing?: boolean;
}

export interface DocCommentReply {
  id: string;
  author: string;
  text: string;
}

export interface DocComment {
  id: string;
  agent: string;
  block: string;
  at?: number;
  /** Horizontal offset 0–1 across the block. */
  x?: number;
  /** Vertical offset in px from the top of the block. */
  y?: number;
  text: string;
  /** Keeps the comment window expanded (e.g. while an agent writes). */
  open?: boolean;
  replies?: DocCommentReply[];
}

export interface DocSuggestion {
  id: string;
  agent: string;
  block: string;
  /** Character index in `block.text` where the proposed edit starts. */
  at: number;
  remove?: string;
  insert?: string;
  note?: string;
}

export interface DocTab {
  id: string;
  label: string;
}

export interface AgentCursorsProps {
  /** Agents who can collaborate in the document. */
  agents: CursorAgent[];
  /** Structured blocks of the document page. */
  blocks: DocBlock[];
  /** Live cursor state keyed by agent id; null or omitted means the agent left. */
  cursors?: Record<string, AgentCursor | null | undefined>;
  /** Comment pins anchored to blocks on the page. */
  comments?: DocComment[];
  /** Inline proposed edits awaiting human review. */
  suggestions?: DocSuggestion[];
  onAccept?: (suggestion: DocSuggestion) => void;
  onReject?: (suggestion: DocSuggestion) => void;
  /** Shows "Accept all" in the header when more than one suggestion is pending. */
  onAcceptAll?: () => void;
  /** Adds a resolve check button to comment windows. */
  onResolveComment?: (comment: DocComment) => void;
  /** Adds an Enter-to-send reply field to comment windows. */
  onReply?: (comment: DocComment, text: string) => void;
  /** Controlled followed agent id; fades other agents' pointers and selections. */
  following?: string | null;
  defaultFollowing?: string | null;
  onFollowingChange?: (agentId: string | null) => void;
  /** Optional document tabs above the page. */
  tabs?: DocTab[];
  tab?: string;
  defaultTab?: string;
  onTabChange?: (tabId: string) => void;
  /** Fixed page height in px; overflowing content scrolls with a bottom fade. */
  height?: number;
  /** Formats per-agent and total costs (defaults to "$0.42"). */
  formatCost?: (amount: number) => string;
  /** Document title shown in the header. */
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/**
 * Pure helper that applies a suggestion to `blocks`, removes it from `suggestions`,
 * and shifts subsequent suggestion offsets in the affected block.
 */
export function acceptSuggestion(
  blocks: DocBlock[],
  suggestions: DocSuggestion[],
  id: string,
): { blocks: DocBlock[]; suggestions: DocSuggestion[] } {
  const target = suggestions.find((s) => s.id === id);
  if (!target) return { blocks, suggestions };

  const removeLen = target.remove?.length ?? 0;
  const insertText = target.insert ?? "";
  const delta = insertText.length - removeLen;

  const nextBlocks = blocks.map((block) => {
    if (block.id !== target.block) return block;
    const baseText = block.text ?? "";
    const clampedAt = Math.max(0, Math.min(baseText.length, target.at));
    const nextText =
      baseText.slice(0, clampedAt) + insertText + baseText.slice(clampedAt + removeLen);
    return { ...block, text: nextText };
  });

  const nextSuggestions = suggestions
    .filter((s) => s.id !== id)
    .map((s) => {
      if (s.block !== target.block) return s;
      if (s.at > target.at) {
        return { ...s, at: Math.max(0, s.at + delta) };
      }
      return s;
    });

  return { blocks: nextBlocks, suggestions: nextSuggestions };
}

function defaultFormatCost(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return "$0.00";
  if (amount > 0 && amount < 0.01) return "<$0.01";
  return `$${amount.toFixed(2)}`;
}

function CursorPixelMark({ seed, color }: { seed: string; color: string }) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const cells: number[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      if (((hash >> (row * 2 + col)) & 1) === 1) {
        cells.push(row * 4 + col, row * 4 + (3 - col));
      }
    }
  }
  if (cells.length === 0) cells.push(5, 6, 9, 10);
  return (
    <span
      className="cf-cursors-mark"
      style={{ "--cf-cursor-color": color } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 4 4" width="12" height="12">
        {cells.map((idx) => (
          <rect key={idx} x={idx % 4} y={Math.floor(idx / 4)} width="0.9" height="0.9" rx="0.16" fill="currentColor" />
        ))}
      </svg>
    </span>
  );
}

function PointerFlag({
  agent,
  cursor,
  dimmed,
  formatCost,
}: {
  agent: CursorAgent;
  cursor: AgentCursor;
  dimmed: boolean;
  formatCost: (amount: number) => string;
}) {
  const color = agent.color ?? "var(--cf-ink)";
  const hasCost = agent.cost !== undefined && Number.isFinite(agent.cost);
  return (
    <span
      className="cf-cursors-pointer"
      data-dimmed={dimmed || undefined}
      data-typing={cursor.typing || undefined}
      style={{ "--cf-cursor-color": color } as CSSProperties}
      aria-hidden="true"
    >
      <span className="cf-cursors-caret" />
      <svg className="cf-cursors-arrow" viewBox="0 0 12 14" width="11" height="13">
        <path
          d="M1 1L10.5 6.2L6.2 7.6L4.3 12.2L1 1Z"
          fill="currentColor"
          stroke="var(--cf-surface)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </svg>
      <span className="cf-cursors-flag">
        <span className="cf-cursors-flag-name">{agent.name}</span>
        {cursor.doing && <span className="cf-cursors-flag-doing">· {cursor.doing}</span>}
        {hasCost && <span className="cf-cursors-flag-cost">{formatCost(agent.cost!)}</span>}
      </span>
    </span>
  );
}

function describeSuggestion(agentName: string, sug: DocSuggestion): string {
  if (sug.remove && sug.insert) {
    return `${agentName} suggests replacing "${sug.remove}" with "${sug.insert}"`;
  }
  if (sug.insert) {
    return `${agentName} suggests adding: ${sug.insert}`;
  }
  if (sug.remove) {
    return `${agentName} suggests removing: ${sug.remove}`;
  }
  return `${agentName} suggestion`;
}

const TABLE_STATUS_TONES: Record<DocTableStatus, "success" | "accent" | "warning" | "danger" | "neutral"> = {
  done: "success",
  running: "accent",
  waiting: "warning",
  failed: "danger",
  neutral: "neutral",
};

/** Multiplayer document editor view with live agent pointers, selections, inline proposed edits and comment pins. */
export function AgentCursors({
  agents,
  blocks,
  cursors = {},
  comments = [],
  suggestions = [],
  onAccept,
  onReject,
  onAcceptAll,
  onResolveComment,
  onReply,
  following,
  defaultFollowing = null,
  onFollowingChange,
  tabs,
  tab,
  defaultTab,
  onTabChange,
  height,
  formatCost = defaultFormatCost,
  title = "Untitled",
  headingLevel = 3,
  className,
}: AgentCursorsProps) {
  const [followedId, setFollowedId] = useControlled<string | null>(
    following,
    defaultFollowing,
    onFollowingChange,
  );
  const [activeTabId, setActiveTabId] = useControlled<string>(
    tab,
    defaultTab ?? tabs?.[0]?.id ?? "",
    onTabChange,
  );

  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const [openSuggestionId, setOpenSuggestionId] = useState<string | null>(null);
  const [openCommentIds, setOpenCommentIds] = useState<Set<string>>(() => new Set());
  const [hoveredCommentId, setHoveredCommentId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [announcement, setAnnouncement] = useState("");

  const rootRef = useRef<HTMLElement | null>(null);
  const sugBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const sugDialogRef = useRef<HTMLDivElement | null>(null);
  const sugPointerDownRef = useRef(false);
  const suppressFocusOpenRef = useRef(false);
  const seenSuggestionsRef = useRef<Set<string> | null>(null);

  const agentById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);

  // Announce newly added suggestions after initial mount
  useEffect(() => {
    if (seenSuggestionsRef.current === null) {
      seenSuggestionsRef.current = new Set(suggestions.map((s) => s.id));
      return;
    }

    const added: DocSuggestion[] = [];
    for (const s of suggestions) {
      if (!seenSuggestionsRef.current.has(s.id)) {
        seenSuggestionsRef.current.add(s.id);
        added.push(s);
      }
    }
    if (added.length === 0) return;

    const latest = added[added.length - 1]!;
    const agentName = agentById.get(latest.agent)?.name ?? latest.agent;
    const summary = describeSuggestion(agentName, latest);
    setAnnouncement(latest.note ? `${summary}. Note: ${latest.note}` : summary);
  }, [suggestions, agentById]);

  // Keep openSuggestionId valid if accepted/rejected externally
  useEffect(() => {
    if (openSuggestionId && !suggestions.some((s) => s.id === openSuggestionId)) {
      setOpenSuggestionId(null);
    }
  }, [openSuggestionId, suggestions]);

  // Dismiss open suggestion dialog on outside pointer click
  useEffect(() => {
    if (!openSuggestionId) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        !sugDialogRef.current?.contains(target) &&
        !sugBtnRefs.current.get(openSuggestionId)?.contains(target)
      ) {
        setOpenSuggestionId(null);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [openSuggestionId]);

  const totalCost = useMemo(() => {
    let hasAny = false;
    let sum = 0;
    for (const a of agents) {
      if (a.cost !== undefined && Number.isFinite(a.cost) && a.cost >= 0) {
        hasAny = true;
        sum += a.cost;
      }
    }
    return hasAny ? sum : null;
  }, [agents]);

  const activeCursorsByBlock = useMemo(() => {
    const map = new Map<string, { agent: CursorAgent; cursor: AgentCursor }[]>();
    for (const agent of agents) {
      const c = cursors[agent.id];
      if (!c || c.in === "comment") continue;
      const list = map.get(c.block) ?? [];
      list.push({ agent, cursor: c });
      map.set(c.block, list);
    }
    return map;
  }, [agents, cursors]);

  const suggestionsByBlock = useMemo(() => {
    const map = new Map<string, DocSuggestion[]>();
    for (const s of suggestions) {
      const list = map.get(s.block) ?? [];
      list.push(s);
      map.set(s.block, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.at - b.at);
    }
    return map;
  }, [suggestions]);

  const commentsByBlock = useMemo(() => {
    const map = new Map<string, DocComment[]>();
    for (const c of comments) {
      const list = map.get(c.block) ?? [];
      list.push(c);
      map.set(c.block, list);
    }
    return map;
  }, [comments]);

  const closeSuggestionWindow = (sugId: string, restoreFocus = true) => {
    setOpenSuggestionId(null);
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        suppressFocusOpenRef.current = true;
        sugBtnRefs.current.get(sugId)?.focus();
      });
    }
  };

  /** Renders plain slice `[sliceStart, sliceEnd)` with active selections and inline cursor pointers. */
  const renderAnnotatedSlice = (
    fullText: string,
    sliceStart: number,
    sliceEnd: number,
    blockCursors: { agent: CursorAgent; cursor: AgentCursor }[],
    includeEndCursors: boolean,
  ): ReactNode[] => {
    const breakpoints = new Set<number>([sliceStart, sliceEnd]);

    for (const { cursor } of blockCursors) {
      if (cursor.select) {
        const s0 = Math.max(sliceStart, Math.min(sliceEnd, Math.min(cursor.select[0], cursor.select[1])));
        const s1 = Math.max(sliceStart, Math.min(sliceEnd, Math.max(cursor.select[0], cursor.select[1])));
        breakpoints.add(s0);
        breakpoints.add(s1);
      }
      if (cursor.at !== undefined) {
        const pos = Math.max(0, Math.min(fullText.length, cursor.at));
        if (pos >= sliceStart && (pos < sliceEnd || (includeEndCursors && pos === sliceEnd))) {
          breakpoints.add(pos);
        }
      }
    }

    const sortedPts = [...breakpoints].sort((a, b) => a - b);
    const out: ReactNode[] = [];

    const emitCursorsAt = (offset: number) => {
      for (const { agent, cursor } of blockCursors) {
        const pos = cursor.at !== undefined ? Math.max(0, Math.min(fullText.length, cursor.at)) : null;
        if (pos === offset) {
          const dimmed = Boolean(followedId && followedId !== agent.id);
          out.push(
            <PointerFlag
              key={`ptr-${agent.id}-${offset}`}
              agent={agent}
              cursor={cursor}
              dimmed={dimmed}
              formatCost={formatCost}
            />,
          );
        }
      }
    };

    for (let i = 0; i < sortedPts.length - 1; i++) {
      const a = sortedPts[i]!;
      const b = sortedPts[i + 1]!;
      emitCursorsAt(a);

      if (b > a) {
        const chunk = fullText.slice(a, b);
        const selecting = blockCursors.find(({ cursor }) => {
          if (!cursor.select) return false;
          const lo = Math.min(cursor.select[0], cursor.select[1]);
          const hi = Math.max(cursor.select[0], cursor.select[1]);
          return a >= lo && b <= hi;
        });

        if (selecting) {
          const selColor = selecting.agent.color ?? "var(--cf-accent)";
          const dimmed = Boolean(followedId && followedId !== selecting.agent.id);
          out.push(
            <span
              key={`sel-${a}-${b}`}
              className="cf-cursors-selection"
              data-dimmed={dimmed || undefined}
              style={{ "--cf-cursor-color": selColor } as CSSProperties}
            >
              {chunk}
            </span>,
          );
        } else {
          out.push(<span key={`txt-${a}-${b}`}>{chunk}</span>);
        }
      }
    }

    if (includeEndCursors) {
      emitCursorsAt(sliceEnd);
    }

    return out;
  };

  /** Renders inline text combining selections, cursor flags and focusable suggestion chips. */
  const renderRichText = (block: DocBlock) => {
    const text = block.text ?? "";
    const blockCursors = activeCursorsByBlock.get(block.id) ?? [];
    const blockSuggestions = suggestionsByBlock.get(block.id) ?? [];

    if (blockSuggestions.length === 0) {
      const nodes = renderAnnotatedSlice(text, 0, text.length, blockCursors, true);
      return nodes.length > 0 ? nodes : text;
    }

    const parts: ReactNode[] = [];
    let cursorOffset = 0;

    blockSuggestions.forEach((sug, idx) => {
      const start = Math.max(cursorOffset, Math.min(text.length, sug.at));
      const removeLen = sug.remove?.length ?? 0;
      const end = Math.max(start, Math.min(text.length, start + removeLen));
      const isLast = idx === blockSuggestions.length - 1;

      if (start > cursorOffset) {
        parts.push(...renderAnnotatedSlice(text, cursorOffset, start, blockCursors, false));
      }

      const sugAgent = agentById.get(sug.agent);
      const agentName = sugAgent?.name ?? sug.agent;
      const color = sugAgent?.color ?? "var(--cf-accent)";
      const isOpen = openSuggestionId === sug.id;
      const dimmed = Boolean(followedId && followedId !== sug.agent);

      parts.push(
        <button
          key={`sug-${sug.id}`}
          ref={(el) => {
            if (el) sugBtnRefs.current.set(sug.id, el);
            else sugBtnRefs.current.delete(sug.id);
          }}
          type="button"
          className="cf-cursors-sug-btn"
          aria-label={describeSuggestion(agentName, sug)}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          data-open={isOpen || undefined}
          data-dimmed={dimmed || undefined}
          style={{ "--cf-cursor-color": color } as CSSProperties}
          onPointerDown={() => {
            sugPointerDownRef.current = true;
          }}
          onMouseDown={() => {
            sugPointerDownRef.current = true;
          }}
          onFocus={() => {
            if (suppressFocusOpenRef.current) {
              suppressFocusOpenRef.current = false;
              return;
            }
            if (!sugPointerDownRef.current) {
              setOpenSuggestionId(sug.id);
            }
          }}
          onClick={() => {
            sugPointerDownRef.current = false;
            setOpenSuggestionId((prev) => (prev === sug.id ? null : sug.id));
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && isOpen) {
              e.preventDefault();
              e.stopPropagation();
              setOpenSuggestionId(null);
            }
          }}
        >
          {sug.remove && <del className="cf-cursors-del">{sug.remove}</del>}
          {sug.insert && <ins className="cf-cursors-ins">{sug.insert}</ins>}
        </button>,
      );

      cursorOffset = end;

      if (isLast) {
        parts.push(...renderAnnotatedSlice(text, cursorOffset, text.length, blockCursors, true));
      }
    });

    return parts;
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (!tabs || tabs.length === 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = tabs[(idx + 1) % tabs.length]!;
      setActiveTabId(next.id);
      const btns = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
      btns?.[(idx + 1) % tabs.length]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prevIdx = (idx - 1 + tabs.length) % tabs.length;
      const prev = tabs[prevIdx]!;
      setActiveTabId(prev.id);
      const btns = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
      btns?.[prevIdx]?.focus();
    }
  };

  return (
    <section
      ref={rootRef}
      className={cx("cf-card cf-cursors", className)}
      aria-labelledby={titleId}
    >
      {/* Optional Document Tabs */}
      {tabs && tabs.length > 0 && (
        <div className="cf-cursors-tabs" role="tablist" aria-label="Documents">
          {tabs.map((t, idx) => {
            const isSelected = t.id === (activeTabId || tabs[0]?.id);
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                className="cf-cursors-tab"
                onClick={() => setActiveTabId(t.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Header: Title, Total Cost, Accept All, Collaborator Faces */}
      <header className="cf-card-head cf-cursors-header">
        <div className="cf-cursors-title-wrap">
          <Heading id={titleId} className="cf-card-title cf-cursors-title">
            {title}
          </Heading>
          {totalCost !== null && (
            <span className="cf-time cf-cursors-total-cost" aria-label={`Total cost ${formatCost(totalCost)}`}>
              {formatCost(totalCost)}
            </span>
          )}
          {suggestions.length > 0 && (
            <span className="cf-muted cf-cursors-sug-count">
              {suggestions.length} {suggestions.length === 1 ? "suggestion" : "suggestions"}
            </span>
          )}
        </div>

        <div className="cf-cursors-header-end">
          {suggestions.length > 1 && onAcceptAll && (
            <Button size="sm" variant="primary" onClick={onAcceptAll}>
              Accept all
            </Button>
          )}

          <div className="cf-cursors-faces" role="group" aria-label="Collaborating agents">
            {agents.map((agent) => {
              const cursor = cursors[agent.id] ?? null;
              const inDoc = Boolean(cursor);
              const isFollowed = followedId === agent.id;
              const color = agent.color ?? "var(--cf-ink)";
              const tint =
                agent.tint ??
                (agent.color
                  ? `color-mix(in oklab, ${agent.color} 18%, var(--cf-surface))`
                  : "var(--cf-subtle)");
              const faceLabel = cursor?.doing
                ? `${agent.name}, ${cursor.doing}`
                : inDoc
                  ? `${agent.name}, in document`
                  : `${agent.name}, away`;

              return (
                <button
                  key={agent.id}
                  type="button"
                  aria-pressed={isFollowed}
                  aria-label={faceLabel}
                  title={faceLabel}
                  className="cf-cursors-face"
                  data-present={inDoc || undefined}
                  data-followed={isFollowed || undefined}
                  style={
                    {
                      "--cf-cursor-color": color,
                      "--cf-cursor-tint": tint,
                    } as CSSProperties
                  }
                  onClick={() => setFollowedId(isFollowed ? null : agent.id)}
                >
                  {inDoc && <span className="cf-cursors-face-arc" aria-hidden="true" />}
                  {agent.avatar ? (
                    <span className="cf-cursors-face-avatar" aria-hidden="true">{agent.avatar}</span>
                  ) : (
                    <CursorPixelMark seed={agent.id} color={color} />
                  )}
                  <span className="cf-cursors-face-name">{agent.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <div className="cf-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {/* Document Page */}
      <div
        key={activeTabId || "default"}
        className="cf-cursors-viewport"
        data-clamped={height !== undefined || undefined}
        style={height !== undefined ? { height } : undefined}
      >
        <div className="cf-cursors-page">
          {blocks.map((block) => {
            const kind = block.kind ?? "paragraph";
            const blockCursors = activeCursorsByBlock.get(block.id) ?? [];
            const blockSuggestions = suggestionsByBlock.get(block.id) ?? [];
            const blockComments = commentsByBlock.get(block.id) ?? [];
            const openBlockSuggestion = blockSuggestions.find((s) => s.id === openSuggestionId) ?? null;

            let content: ReactNode;
            if (kind === "title" || kind === "h1") {
              content = <h1 className="cf-cursors-h1">{renderRichText(block)}</h1>;
            } else if (kind === "h2") {
              content = <h2 className="cf-cursors-h2">{renderRichText(block)}</h2>;
            } else if (kind === "h3") {
              content = <h3 className="cf-cursors-h3">{renderRichText(block)}</h3>;
            } else if (kind === "list" || kind === "ordered-list") {
              const items = block.items ?? (block.text ? block.text.split("\n") : []);
              const ListTag = kind === "ordered-list" ? "ol" : "ul";
              content = (
                <ListTag className="cf-cursors-list">
                  {items.map((item, iIdx) => (
                    <li key={iIdx}>{item}</li>
                  ))}
                </ListTag>
              );
            } else if (kind === "code") {
              content = (
                <pre className="cf-cursors-code" data-lang={block.language}>
                  <code>{renderRichText(block)}</code>
                </pre>
              );
            } else if (kind === "image") {
              const heldBy = blockCursors.find(({ cursor }) => cursor.point === "corner" || cursor.point === "middle");
              const heldColor = heldBy?.agent.color ?? "var(--cf-accent)";
              content = (
                <figure
                  className="cf-cursors-figure"
                  data-held={Boolean(heldBy) || undefined}
                  style={
                    {
                      "--cf-cursor-color": heldColor,
                      maxWidth: block.width ? `${block.width}px` : undefined,
                    } as CSSProperties
                  }
                >
                  {block.loading || !block.src ? (
                    <div
                      className="cf-cursors-img-shimmer"
                      style={{ height: block.height ?? 160 }}
                      role="img"
                      aria-label={block.alt ?? "Loading image"}
                    />
                  ) : (
                    <img
                      src={block.src}
                      alt={block.alt ?? ""}
                      className="cf-cursors-img"
                      style={block.height ? { maxHeight: block.height } : undefined}
                    />
                  )}
                  {heldBy?.cursor.point === "corner" && (
                    <span className="cf-cursors-resize-handle" aria-hidden="true" />
                  )}
                  {block.caption && <figcaption className="cf-cursors-caption">{block.caption}</figcaption>}
                </figure>
              );
            } else if (kind === "table") {
              content = (
                <div className="cf-cursors-table-wrap">
                  <table className="cf-cursors-table">
                    {block.columns && block.columns.length > 0 && (
                      <thead>
                        <tr>
                          {block.columns.map((col, cIdx) => (
                            <th key={cIdx} scope="col">{col}</th>
                          ))}
                        </tr>
                      </thead>
                    )}
                    <tbody>
                      {(block.rows ?? []).map((row, rIdx) => (
                        <tr key={rIdx} className="cf-cursors-tr">
                          {row.map((cell, cIdx) => {
                            if (typeof cell === "string") {
                              return <td key={cIdx}>{cell}</td>;
                            }
                            return (
                              <td key={cIdx}>
                                <span className="cf-cursors-cell">
                                  <span>{cell.text}</span>
                                  {cell.status && (
                                    <Badge tone={TABLE_STATUS_TONES[cell.status]}>{cell.status}</Badge>
                                  )}
                                </span>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            } else {
              content = <p className="cf-cursors-p">{renderRichText(block)}</p>;
            }

            // Block-level cursors for non-inline blocks (list, image, table)
            const nonInlineBlock = kind === "list" || kind === "ordered-list" || kind === "image" || kind === "table";

            return (
              <div key={block.id} className="cf-cursors-block" data-kind={kind}>
                {content}

                {nonInlineBlock && blockCursors.map(({ agent, cursor }) => (
                  <div
                    key={`bptr-${agent.id}`}
                    className="cf-cursors-block-pointer"
                    data-point={cursor.point ?? "middle"}
                  >
                    <PointerFlag
                      agent={agent}
                      cursor={cursor}
                      dimmed={Boolean(followedId && followedId !== agent.id)}
                      formatCost={formatCost}
                    />
                  </div>
                ))}

                {/* Suggestion Review Dialog (rendered outside <p>/<h1..h3> for valid HTML & ARIA) */}
                {openBlockSuggestion && (() => {
                  const sugAgent = agentById.get(openBlockSuggestion.agent);
                  const sugAgentName = sugAgent?.name ?? openBlockSuggestion.agent;
                  const sugColor = sugAgent?.color ?? "var(--cf-accent)";
                  return (
                    <div
                      ref={sugDialogRef}
                      role="dialog"
                      aria-label={describeSuggestion(sugAgentName, openBlockSuggestion)}
                      className="cf-cursors-sug-window"
                      style={{ "--cf-cursor-color": sugColor } as CSSProperties}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          e.stopPropagation();
                          closeSuggestionWindow(openBlockSuggestion.id, true);
                        }
                      }}
                    >
                      <div className="cf-cursors-sug-head">
                        <div className="cf-cursors-sug-author">
                          {sugAgent?.avatar ? (
                            <span aria-hidden="true">{sugAgent.avatar}</span>
                          ) : (
                            <CursorPixelMark seed={openBlockSuggestion.agent} color={sugColor} />
                          )}
                          <strong>{sugAgentName}</strong>
                        </div>
                        <button
                          type="button"
                          className="cf-cursors-icon-btn"
                          aria-label="Close suggestion"
                          onClick={() => closeSuggestionWindow(openBlockSuggestion.id, true)}
                        >
                          <CloseIcon />
                        </button>
                      </div>

                      <div className="cf-cursors-sug-preview">
                        {openBlockSuggestion.remove && (
                          <del className="cf-cursors-del">{openBlockSuggestion.remove}</del>
                        )}
                        {openBlockSuggestion.insert && (
                          <ins className="cf-cursors-ins">{openBlockSuggestion.insert}</ins>
                        )}
                      </div>

                      {openBlockSuggestion.note && (
                        <p className="cf-cursors-sug-note">{openBlockSuggestion.note}</p>
                      )}

                      <div className="cf-cursors-sug-actions">
                        {onAccept && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              onAccept(openBlockSuggestion);
                              setOpenSuggestionId(null);
                            }}
                          >
                            Accept
                          </Button>
                        )}
                        {onReject && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              onReject(openBlockSuggestion);
                              setOpenSuggestionId(null);
                            }}
                          >
                            Reject
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Comment Pins & Expandable Windows */}
                {blockComments.map((comment) => {
                  const cAgent = agentById.get(comment.agent);
                  const cName = cAgent?.name ?? comment.agent;
                  const cColor = cAgent?.color ?? "var(--cf-ink)";
                  const isExpanded =
                    Boolean(comment.open) ||
                    openCommentIds.has(comment.id) ||
                    hoveredCommentId === comment.id;
                  const nearRight = (comment.x ?? 0.88) > 0.65;
                  const anchorStyle: CSSProperties = {
                    "--cf-cursor-color": cColor,
                    insetInlineStart: comment.x !== undefined ? `${Math.max(4, Math.min(94, comment.x * 100))}%` : undefined,
                    insetInlineEnd: comment.x === undefined ? "0px" : undefined,
                    top: comment.y !== undefined ? `${comment.y}px` : "2px",
                  } as CSSProperties;

                  return (
                    <div
                      key={comment.id}
                      className="cf-cursors-comment-anchor"
                      data-open={isExpanded || undefined}
                      data-flip-x={nearRight || undefined}
                      style={anchorStyle}
                      onMouseEnter={() => setHoveredCommentId(comment.id)}
                      onMouseLeave={() => setHoveredCommentId((prev) => (prev === comment.id ? null : prev))}
                      onKeyDown={(e) => {
                        if (e.key === "Escape" && !comment.open) {
                          e.preventDefault();
                          setHoveredCommentId(null);
                          setOpenCommentIds((prev) => {
                            const next = new Set(prev);
                            next.delete(comment.id);
                            return next;
                          });
                        }
                      }}
                    >
                      <button
                        type="button"
                        className="cf-cursors-pin"
                        aria-label={`Comment from ${cName}`}
                        aria-expanded={isExpanded}
                        onClick={() => {
                          setOpenCommentIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(comment.id)) next.delete(comment.id);
                            else next.add(comment.id);
                            return next;
                          });
                        }}
                      >
                        {cAgent?.avatar ?? <CursorPixelMark seed={comment.agent} color="#fff" />}
                      </button>

                      {isExpanded && (
                        <div className="cf-cursors-comment-window" role="region" aria-label={`Comment by ${cName}`}>
                          <div className="cf-cursors-comment-head">
                            <div className="cf-cursors-sug-author">
                              {cAgent?.avatar ? (
                                <span aria-hidden="true">{cAgent.avatar}</span>
                              ) : (
                                <CursorPixelMark seed={comment.agent} color={cColor} />
                              )}
                              <strong>{cName}</strong>
                            </div>
                            {onResolveComment && (
                              <button
                                type="button"
                                className="cf-cursors-resolve-btn"
                                aria-label={`Resolve comment from ${cName}`}
                                title="Resolve comment"
                                onClick={() => onResolveComment(comment)}
                              >
                                <CheckIcon />
                              </button>
                            )}
                          </div>

                          <p className="cf-cursors-comment-text">{comment.text}</p>

                          {comment.replies && comment.replies.length > 0 && (
                            <ul className="cf-cursors-comment-replies">
                              {comment.replies.map((rep) => (
                                <li key={rep.id}>
                                  <strong>{rep.author}:</strong> <span>{rep.text}</span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {onReply && (
                            <form
                              className="cf-cursors-reply-form"
                              onSubmit={(e) => {
                                e.preventDefault();
                                const draft = (replyDrafts[comment.id] ?? "").trim();
                                if (!draft) return;
                                onReply(comment, draft);
                                setReplyDrafts((prev) => ({ ...prev, [comment.id]: "" }));
                              }}
                            >
                              <input
                                type="text"
                                className="cf-cursors-reply-input"
                                aria-label={`Reply to ${cName}`}
                                placeholder="Reply… (Enter to send)"
                                value={replyDrafts[comment.id] ?? ""}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({ ...prev, [comment.id]: e.target.value }))
                                }
                              />
                            </form>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {height !== undefined && <div className="cf-cursors-bottom-fade" aria-hidden="true" />}
      </div>
    </section>
  );
}
