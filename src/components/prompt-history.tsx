"use client";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { FileIcon, FolderIcon, PencilIcon } from "../lib/icons.js";
import { PixelMark } from "../lib/mark.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

export type PromptTurnStatus = "writing" | "done" | "failed" | "stopped";

export interface PromptTurn {
  id: string;
  prompt: string;
  /** Parent turn id. A turn whose parent already has an earlier child starts a new branch lane. */
  parent?: string;
  status?: PromptTurnStatus;
  /** Files written or edited by the answer. Names ending in "/" render as folders. */
  files?: string[];
  cost?: number;
}

export interface PromptHistoryProps {
  title?: string;
  /** Topic or chat name shown next to the title. */
  chat?: string;
  turns: PromptTurn[];
  /** Active turn id. Defaults to the last turn. */
  head?: string;
  /** Called when an edited prompt is submitted. Without it, turns cannot be edited. */
  onEdit?: (turn: PromptTurn, prompt: string) => void;
  /** Called when an abandoned version is opened. Without it, abandoned turns have no Open action. */
  onOpen?: (turn: PromptTurn) => void;
  /** Shows the inline edit box on a turn without taking focus (for demos and replays). */
  draft?: { id: string; text: string } | null;
  agent?: { id: string; name: string };
  /** Custom icon for a file chip. Return nullish to use the built-in file/folder icon. */
  fileIcon?: (name: string) => ReactNode;
  formatCost?: (amount: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const ROW_HEIGHT = 40;
const LANE_GAP = 14;
const RAIL_PAD = 12;

function shortenFileName(name: string, maxLen = 20): string {
  if (name.length <= maxLen) return name;
  if (name.endsWith("/")) {
    return `${name.slice(0, maxLen - 2)}…/`;
  }
  const dot = name.lastIndexOf(".");
  if (dot > 0 && dot < name.length - 1 && name.length - dot <= 7) {
    const ext = name.slice(dot);
    const keep = Math.max(4, maxLen - ext.length - 1);
    return `${name.slice(0, keep)}…${ext}`;
  }
  return `${name.slice(0, maxLen - 1)}…`;
}

interface LayoutRow {
  turn: PromptTurn;
  index: number;
  lane: number;
  parentIndex: number;
  parentLane: number;
  active: boolean;
  version?: number;
}

function buildLayout(turns: PromptTurn[], headId: string | undefined): {
  rows: LayoutRow[];
  activeSet: Set<string>;
  maxLane: number;
  versionCount: number;
} {
  const byId = new Map<string, PromptTurn>();
  const indexById = new Map<string, number>();
  turns.forEach((t, i) => {
    byId.set(t.id, t);
    indexById.set(t.id, i);
  });

  // Walk ancestors from head.
  const activeSet = new Set<string>();
  let cursor = headId ?? turns[turns.length - 1]?.id;
  const guard = new Set<string>();
  while (cursor && byId.has(cursor) && !guard.has(cursor)) {
    guard.add(cursor);
    activeSet.add(cursor);
    cursor = byId.get(cursor)?.parent;
  }

  // Group siblings by parent to assign version numbers.
  const siblingGroups = new Map<string, string[]>();
  for (const t of turns) {
    const key = t.parent ?? "__root__";
    const list = siblingGroups.get(key) ?? [];
    list.push(t.id);
    siblingGroups.set(key, list);
  }

  let branchCount = 1;
  for (const list of siblingGroups.values()) {
    if (list.length > 1) branchCount += list.length - 1;
  }

  // Assign lanes: first child inherits parent lane; subsequent siblings open a new lane.
  const laneById = new Map<string, number>();
  const firstChildTaken = new Set<string>();
  let nextLane = 1;

  const rows: LayoutRow[] = turns.map((turn, index) => {
    const parentKey = turn.parent ?? "__root__";
    const parentIndex = turn.parent !== undefined ? (indexById.get(turn.parent) ?? -1) : -1;
    const parentLane = turn.parent !== undefined ? (laneById.get(turn.parent) ?? 0) : 0;

    let lane: number;
    if (!firstChildTaken.has(parentKey)) {
      firstChildTaken.add(parentKey);
      lane = parentIndex >= 0 ? parentLane : 0;
    } else {
      lane = nextLane++;
    }
    laneById.set(turn.id, lane);

    const siblings = siblingGroups.get(parentKey) ?? [];
    const version = siblings.length > 1 ? siblings.indexOf(turn.id) + 1 : undefined;

    return {
      turn,
      index,
      lane,
      parentIndex,
      parentLane,
      active: activeSet.has(turn.id),
      version,
    };
  });

  const maxLane = rows.reduce((m, r) => Math.max(m, r.lane), 0);
  return { rows, activeSet, maxLane, versionCount: branchCount };
}

/** Git-like branching history of chat prompts with in-place editing and version switching. */
export function PromptHistory({
  title = "Prompt history",
  chat,
  turns,
  head,
  onEdit,
  onOpen,
  draft = null,
  agent = { id: "assistant", name: "Assistant" },
  fileIcon,
  formatCost = (amount) => `$${amount.toFixed(2)}`,
  headingLevel = 3,
  className,
}: PromptHistoryProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const resolvedHead = head ?? turns[turns.length - 1]?.id;

  const { rows, maxLane, versionCount } = useMemo(
    () => buildLayout(turns, resolvedHead),
    [turns, resolvedHead],
  );

  const [focusedIndex, setFocusedIndex] = useState(() => Math.max(0, rows.length - 1));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const pendingFocusNew = useRef(false);
  const prevLength = useRef(turns.length);

  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep focusedIndex in range and move focus to newly created version after editing.
  useEffect(() => {
    if (pendingFocusNew.current && turns.length > prevLength.current) {
      pendingFocusNew.current = false;
      const last = turns.length - 1;
      setFocusedIndex(last);
      rowRefs.current[last]?.focus();
    } else if (focusedIndex >= turns.length && turns.length > 0) {
      setFocusedIndex(turns.length - 1);
    }
    prevLength.current = turns.length;
  }, [turns.length, focusedIndex]);

  // Keep head scrolled into view when list overflows.
  useEffect(() => {
    const idx = rows.findIndex((r) => r.turn.id === resolvedHead);
    if (idx >= 0) {
      rowRefs.current[idx]?.scrollIntoView?.({ block: "nearest" });
    }
  }, [resolvedHead, rows.length]);

  // Focus edit input only when user opened it interactively (not passive `draft` prop).
  useEffect(() => {
    if (editingId) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingId]);

  const totalCost = turns.reduce((sum, t) => sum + (Number.isFinite(t.cost) ? (t.cost ?? 0) : 0), 0);
  const hasCost = turns.some((t) => t.cost !== undefined);

  const startEdit = (turn: PromptTurn) => {
    if (!onEdit) return;
    setEditingId(turn.id);
    setEditText(turn.prompt);
  };

  const cancelEdit = (returnIndex: number) => {
    setEditingId(null);
    setEditText("");
    window.requestAnimationFrame(() => rowRefs.current[returnIndex]?.focus());
  };

  const commitEdit = (turn: PromptTurn, returnIndex: number) => {
    const trimmed = editText.trim();
    if (!onEdit || !trimmed || trimmed === turn.prompt.trim()) return;
    pendingFocusNew.current = true;
    onEdit(turn, trimmed);
    setEditingId(null);
    setEditText("");
    // If parent didn't synchronously add a turn, ensure focus isn't lost.
    window.requestAnimationFrame(() => {
      if (pendingFocusNew.current) {
        pendingFocusNew.current = false;
        rowRefs.current[returnIndex]?.focus();
      }
    });
  };

  const handleRowKeyDown = (event: KeyboardEvent<HTMLButtonElement>, row: LayoutRow) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = Math.min(rows.length - 1, row.index + 1);
      setFocusedIndex(next);
      rowRefs.current[next]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev = Math.max(0, row.index - 1);
      setFocusedIndex(prev);
      rowRefs.current[prev]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      setFocusedIndex(0);
      rowRefs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      const last = rows.length - 1;
      setFocusedIndex(last);
      rowRefs.current[last]?.focus();
    }
  };

  const handleRowActivate = (row: LayoutRow) => {
    setFocusedIndex(row.index);
    if (!row.active && onOpen) {
      onOpen(row.turn);
    } else if (onEdit) {
      startEdit(row.turn);
    }
  };

  const railWidth = RAIL_PAD * 2 + maxLane * LANE_GAP;
  const svgHeight = Math.max(ROW_HEIGHT, rows.length * ROW_HEIGHT);
  const laneX = (lane: number) => RAIL_PAD + lane * LANE_GAP;
  const rowY = (index: number) => index * ROW_HEIGHT + ROW_HEIGHT / 2;

  const summaryAnnouncement = `${turns.length} ${turns.length === 1 ? "prompt" : "prompts"}${versionCount > 1 ? `, ${versionCount} versions` : ""}`;

  return (
    <section className={cx("cf-card cf-ph", className)} aria-labelledby={titleId}>
      <header className="cf-card-head cf-ph-head">
        <div className="cf-ph-head-start">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {chat && <span className="cf-muted cf-ph-chat">{chat}</span>}
        </div>
        <div className="cf-ph-head-end">
          <span className="cf-muted cf-ph-counts">
            <span>{turns.length} {turns.length === 1 ? "prompt" : "prompts"}</span>
            {versionCount > 1 && <span className="cf-ph-versions"> · {versionCount} versions</span>}
          </span>
          {hasCost && <span className="cf-time cf-ph-total-cost">{formatCost(totalCost)}</span>}
        </div>
      </header>

      <div className="cf-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {summaryAnnouncement}
      </div>

      {rows.length === 0 ? (
        <p className="cf-muted cf-ph-empty">No prompts yet.</p>
      ) : (
        <div className="cf-ph-scroll">
          <div className="cf-ph-canvas">
            <svg
              className="cf-ph-rail"
              width={railWidth}
              height={svgHeight}
              viewBox={`0 0 ${railWidth} ${svgHeight}`}
              aria-hidden="true"
            >
              {rows.map((row) => {
                if (row.parentIndex < 0) return null;
                const x1 = laneX(row.parentLane);
                const y1 = rowY(row.parentIndex);
                const x2 = laneX(row.lane);
                const y2 = rowY(row.index);
                const d =
                  x1 === x2
                    ? `M ${x1} ${y1} L ${x2} ${y2}`
                    : `M ${x1} ${y1} C ${x1} ${y1 + 14}, ${x2} ${y2 - 14}, ${x2} ${y2}`;
                return (
                  <path
                    key={`edge-${row.turn.id}`}
                    d={d}
                    className="cf-ph-edge"
                    data-active={row.active || undefined}
                    pathLength={1}
                  />
                );
              })}
              {rows.map((row) => {
                const status = row.turn.status ?? "done";
                const isHead = row.turn.id === resolvedHead;
                return (
                  <circle
                    key={`dot-${row.turn.id}`}
                    cx={laneX(row.lane)}
                    cy={rowY(row.index)}
                    r={isHead ? 4 : 3}
                    className="cf-ph-dot"
                    data-active={row.active || undefined}
                    data-head={isHead || undefined}
                    data-status={status}
                  />
                );
              })}
            </svg>

            <ol className="cf-ph-list" aria-label={title}>
              {rows.map((row) => {
                const { turn } = row;
                const status = turn.status ?? "done";
                const isWriting = status === "writing";
                const isHead = turn.id === resolvedHead;
                const isInteractiveEdit = editingId === turn.id;
                const isPassiveDraft = !editingId && draft?.id === turn.id;
                const showingEditor = isInteractiveEdit || isPassiveDraft;
                const currentDraftText = isInteractiveEdit ? editText : (draft?.text ?? "");
                const canSubmitEdit =
                  isInteractiveEdit &&
                  Boolean(onEdit) &&
                  Boolean(currentDraftText.trim()) &&
                  currentDraftText.trim() !== turn.prompt.trim();

                const files = turn.files ?? [];
                const firstFile = files[0];
                const extraFiles = files.length > 1 ? files.length - 1 : 0;
                const promptDisplay = turn.prompt.trim() || "Empty prompt";
                const canEditRow = row.active && Boolean(onEdit);
                const canOpenRow = !row.active && Boolean(onOpen);
                const actionable = canEditRow || canOpenRow;

                const ariaLabelParts = [
                  promptDisplay,
                  row.version ? `v${row.version}` : null,
                  status !== "done" ? status : null,
                  files.length > 0 ? `${files.length} ${files.length === 1 ? "file" : "files"}: ${files.join(", ")}` : null,
                  !row.active ? "previous version" : null,
                  isHead ? "current" : null,
                ].filter(Boolean);

                return (
                  <li
                    key={turn.id}
                    className="cf-ph-item"
                    data-active={row.active || undefined}
                    data-head={isHead || undefined}
                    data-status={status}
                    style={{ "--rail-w": `${railWidth}px` } as React.CSSProperties}
                  >
                    {showingEditor ? (
                      <form
                        className="cf-ph-editor"
                        onSubmit={(event) => {
                          event.preventDefault();
                          commitEdit(turn, row.index);
                        }}
                      >
                        <label htmlFor={`${titleId}-edit-${turn.id}`} className="cf-sr-only">
                          Edit prompt
                        </label>
                        <input
                          ref={isInteractiveEdit ? inputRef : undefined}
                          id={`${titleId}-edit-${turn.id}`}
                          className="cf-ph-edit-input"
                          type="text"
                          value={currentDraftText}
                          readOnly={isPassiveDraft}
                          onChange={(e) => {
                            if (isInteractiveEdit) setEditText(e.target.value);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Escape" && isInteractiveEdit) {
                              e.preventDefault();
                              cancelEdit(row.index);
                            }
                          }}
                        />
                        <Button
                          type="submit"
                          size="sm"
                          variant="primary"
                          disabled={!canSubmitEdit}
                        >
                          Send
                        </Button>
                        {isInteractiveEdit && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => cancelEdit(row.index)}
                          >
                            Cancel
                          </Button>
                        )}
                      </form>
                    ) : (
                      <button
                        ref={(node) => { rowRefs.current[row.index] = node; }}
                        type="button"
                        className="cf-ph-row"
                        data-actionable={actionable || undefined}
                        tabIndex={row.index === focusedIndex ? 0 : -1}
                        aria-current={isHead ? "step" : undefined}
                        aria-label={ariaLabelParts.join(", ")}
                        onFocus={() => setFocusedIndex(row.index)}
                        onKeyDown={(e) => handleRowKeyDown(e, row)}
                        onClick={() => handleRowActivate(row)}
                      >
                        <PixelMark
                          seed={`${agent.id}:${turn.id}`}
                          working={isWriting}
                          size={13}
                          className="cf-ph-mark"
                        />
                        <span
                          className={cx("cf-ph-prompt", isWriting && "cf-ph-shimmer", !turn.prompt.trim() && "cf-muted")}
                          title={promptDisplay}
                        >
                          {promptDisplay}
                        </span>

                        {row.version && (
                          <span className="cf-ph-ver" aria-hidden="true">v{row.version}</span>
                        )}

                        {status === "failed" && <Badge tone="danger">Failed</Badge>}
                        {status === "stopped" && <Badge tone="neutral">Stopped</Badge>}

                        {firstFile && (
                          <span className="cf-ph-file" data-writing={isWriting || undefined} title={files.join(", ")}>
                            {isWriting && <span className="cf-ph-file-sheen" aria-hidden="true" />}
                            <span className="cf-ph-file-icon" aria-hidden="true">
                              {fileIcon?.(firstFile) ?? (firstFile.endsWith("/") ? <FolderIcon /> : <FileIcon />)}
                            </span>
                            <span className="cf-ph-file-name">{shortenFileName(firstFile)}</span>
                            {extraFiles > 0 && <span className="cf-ph-file-more">+{extraFiles}</span>}
                          </span>
                        )}

                        {turn.cost !== undefined && (
                          <span className="cf-time cf-ph-cost">{formatCost(turn.cost)}</span>
                        )}

                        {canEditRow && (
                          <span className="cf-ph-action-hint" aria-hidden="true">
                            <PencilIcon />
                          </span>
                        )}
                        {canOpenRow && (
                          <span className="cf-ph-open-hint" aria-hidden="true">Open</span>
                        )}
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
