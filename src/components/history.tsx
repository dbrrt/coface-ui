"use client";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { cx } from "../lib/cx.js";
import { ancestry, layoutHistory, type HistorySegment } from "../lib/history.js";
import { ChevronRightIcon, CopyIcon } from "../lib/icons.js";
import { statusTone, type RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
import { StatusBadge } from "./agents.js";
import { Avatar, Badge, EmptyState } from "./status.js";

export interface Checkpoint {
  id: string;
  title: string;
  /** Ids of the checkpoints it follows. Two with the same parent fork; one with several parents joins them. */
  parents?: string[];
  status?: RunStatus;
  agent?: string;
  /** Epoch milliseconds. */
  at?: number;
  detail?: string;
}

export interface RunHistoryProps {
  title?: string;
  /** Oldest first, parents before what follows them. */
  checkpoints: Checkpoint[];
  /** Where the run stands. What does not lead there is shown as an earlier attempt. Leave out for a run with parallel work. */
  currentId?: string;
  /** Shows "Go back" on finished checkpoints. If the promise rejects, an error is shown. */
  onRewind?: (checkpoint: Checkpoint) => void | Promise<unknown>;
  formatTime?: (at: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const LANE = 18;
const clock = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const x = (lane: number) => (lane + 0.5) * LANE;
const path = ({ from, to, part }: HistorySegment) => {
  const [top, bottom] = part === "top" ? [0, 50] : part === "bottom" ? [50, 100] : [0, 100];
  const middle = (top + bottom) / 2;
  return `M${x(from)} ${top}C${x(from)} ${middle} ${x(to)} ${middle} ${x(to)} ${bottom}`;
};

/** A run as a line of checkpoints that forks and joins. Going back starts a new branch; the old one stays. */
export function RunHistory({
  title = "History", checkpoints, currentId, onRewind, formatTime = clock, headingLevel = 3, className,
}: RunHistoryProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const { lanes, count, segments } = layoutHistory(checkpoints);
  const kept = currentId === undefined ? null : ancestry(checkpoints, currentId);
  const left = (row: number) => kept !== null && !kept.has(checkpoints[row]!.id);
  const titleOf = (other: string) => checkpoints.find((checkpoint) => checkpoint.id === other)?.title;

  const rewind = async (checkpoint: Checkpoint) => {
    // The button goes away once this is the current checkpoint.
    root.current?.focus();
    setBusy(checkpoint.id);
    setFailed(null);
    try {
      await onRewind?.(checkpoint);
    } catch {
      setFailed(checkpoint.id);
    }
    setBusy(null);
  };

  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-history", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span className="cf-muted">{checkpoints.length} {checkpoints.length === 1 ? "checkpoint" : "checkpoints"}</span>
      </header>
      {checkpoints.length === 0 ? <div className="cf-card-body"><EmptyState title="No checkpoints yet" /></div> : (
        <ol aria-labelledby={`${id}-title`}>
          {checkpoints.map((checkpoint, row) => {
            const joins = (checkpoint.parents ?? []).slice(1).flatMap((other) => titleOf(other) ?? []);
            const previous = checkpoints[row - 1];
            const parent = checkpoint.parents?.[0];
            const forksFrom = parent !== undefined && parent !== previous?.id ? titleOf(parent) : undefined;
            const current = checkpoint.id === currentId;
            return (
              <li key={checkpoint.id} data-left={left(row) || undefined} data-tone={statusTone[checkpoint.status ?? "done"]} aria-current={current ? "step" : undefined}>
                <span className="cf-history-graph" style={{ width: count * LANE }} aria-hidden="true">
                  <svg viewBox={`0 0 ${count * LANE} 100`} preserveAspectRatio="none">
                    {segments[row]!.map((segment) => (
                      <path key={`${segment.parent}-${segment.child}-${segment.part}`} d={path(segment)} data-left={left(segment.child) || undefined} />
                    ))}
                  </svg>
                  <span className="cf-history-dot" data-current={current || undefined} style={{ left: x(lanes[row]!) }} />
                </span>
                <div className="cf-history-text">
                  <p id={`${id}-${row}`}>{checkpoint.title}</p>
                  <p className="cf-muted">
                    {checkpoint.agent}
                    {checkpoint.agent && checkpoint.at !== undefined && " · "}
                    {checkpoint.at !== undefined && <time dateTime={new Date(checkpoint.at).toISOString()} suppressHydrationWarning>{formatTime(checkpoint.at)}</time>}
                    {left(row) && <span> · Earlier attempt</span>}
                    {forksFrom && <span className="cf-sr-only"> · Follows {forksFrom}</span>}
                    {joins.length > 0 && <span className="cf-sr-only"> · Joins {joins.join(", ")}</span>}
                  </p>
                  {checkpoint.detail && <p className="cf-muted">{checkpoint.detail}</p>}
                  {failed === checkpoint.id && <p className="cf-error-text" role="alert">That did not work. Try again.</p>}
                </div>
                {current && <Badge tone="accent">Current</Badge>}
                {checkpoint.status && checkpoint.status !== "done" && <StatusBadge status={checkpoint.status} />}
                {onRewind && !current && (checkpoint.status ?? "done") === "done" && (
                  <Button size="sm" loading={busy === checkpoint.id} disabled={busy !== null && busy !== checkpoint.id} aria-describedby={`${id}-${row}`} onClick={() => void rewind(checkpoint)}>Go back</Button>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export interface QueueBranch {
  id: string;
  name: string;
  commits: number;
  status?: "queued" | "merging" | "conflict" | "merged";
  progress?: number;
  added?: number;
  removed?: number;
  commit?: string;
  conflicts?: number;
}

export interface MergeQueueProps {
  title?: string;
  target?: string;
  branches: QueueBranch[];
  onResolve?: (branch: QueueBranch) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function shortLines(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  return n.toLocaleString();
}

/** Branches waiting to land on main, with a live merge graph and conflict resolution. */
export function MergeQueue({
  title = "Merge queue", target = "main", branches, onResolve, headingLevel = 3, className,
}: MergeQueueProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const conflicts = branches.reduce((sum, b) => sum + (b.status === "conflict" ? Math.max(1, b.conflicts ?? 1) : 0), 0);
  const mergedCount = branches.filter((b) => b.status === "merged").length;
  const mergingIndex = branches.findIndex((b) => b.status === "merging");
  const statusSummary = conflicts > 0
    ? `${conflicts} ${conflicts === 1 ? "conflict" : "conflicts"}`
    : mergingIndex >= 0
      ? `Merging ${mergingIndex + 1} of ${branches.length}`
      : branches.length > 0 && mergedCount === branches.length
        ? `All ${branches.length} merged`
        : `${branches.length} in queue`;

  const visibleGraph = branches.slice(0, 4);
  const graphWidth = 360;
  const graphHeight = Math.max(76, 34 + visibleGraph.length * 22);
  const trunkY = 20;

  return (
    <section className={cx("cf-card cf-merge-queue", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-fold-text">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-muted">Target <span className="cf-mono">{target}</span></span>
        </div>
        <span role="status" className="cf-time">{statusSummary}</span>
      </header>
      {branches.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="Queue is empty" /></div>
      ) : (
        <>
          <div className="cf-merge-graph" aria-hidden="true">
            <svg viewBox={`0 0 ${graphWidth} ${graphHeight}`} className="cf-merge-svg">
              <line x1={18} y1={trunkY} x2={graphWidth - 18} y2={trunkY} className="cf-merge-trunk" />
              <text x={18} y={trunkY - 7} className="cf-merge-label">{target}</text>
              {visibleGraph.map((b, i) => {
                const y = 44 + i * 22;
                const xStart = 36 + i * 24;
                const xMerge = Math.min(graphWidth - 26, xStart + 180);
                const state = b.status ?? "queued";
                const dots = Math.min(5, Math.max(1, b.commits));
                const progress = state === "merged" ? 1 : state === "queued" ? 0 : Math.min(1, Math.max(0.15, b.progress ?? 0.55));
                const activeX = xStart + (xMerge - xStart) * progress;
                const pathD = `M${xStart} ${trunkY} C${xStart + 14} ${trunkY} ${xStart + 12} ${y} ${xStart + 26} ${y} L${xMerge - 26} ${y} C${xMerge - 12} ${y} ${xMerge - 14} ${trunkY} ${xMerge} ${trunkY}`;
                return (
                  <g key={b.id} data-state={state}>
                    <path d={pathD} className="cf-merge-branch" />
                    {progress > 0 && (
                      <line
                        x1={xStart + 20} y1={y}
                        x2={Math.min(xMerge - 20, activeX)} y2={y}
                        className="cf-merge-progress" data-state={state}
                      />
                    )}
                    {Array.from({ length: dots }, (_, di) => {
                      const cxPos = xStart + 32 + ((xMerge - xStart - 64) * (di + 1)) / (dots + 1);
                      return <circle key={di} cx={cxPos} cy={y} r={3.5} className="cf-merge-dot" data-state={state} />;
                    })}
                    {state === "merged" && <circle cx={xMerge} cy={trunkY} r={4} className="cf-merge-dot" data-state="merged" />}
                  </g>
                );
              })}
            </svg>
          </div>
          <ol className="cf-rows cf-merge-list" aria-labelledby={titleId} tabIndex={branches.length > 8 ? 0 : undefined}>
            {branches.map((b) => {
              const state = b.status ?? "queued";
              const labelMap = { queued: "Queued", merging: "Merging", conflict: "Conflict", merged: "Merged" } as const;
              const toneMap = { queued: "neutral", merging: "accent", conflict: "danger", merged: "success" } as const;
              return (
                <li key={b.id} className="cf-merge-row" data-state={state}>
                  <span className="cf-dot" data-tone={toneMap[state]} data-live={state === "merging" || undefined} aria-hidden="true" />
                  <div className="cf-fold-text">
                    <span className="cf-int-head">
                      <strong className="cf-mono">{b.name}</strong>
                      <span className="cf-muted cf-merge-commits">{b.commits} {b.commits === 1 ? "commit" : "commits"}</span>
                      {b.commit && state === "merged" && <Badge tone="neutral">{b.commit.slice(0, 7)}</Badge>}
                    </span>
                    {(b.added !== undefined || b.removed !== undefined) && (
                      <span className="cf-time">
                        {b.added !== undefined ? `+${shortLines(b.added)}` : ""}{b.added !== undefined && b.removed !== undefined ? " / " : ""}{b.removed !== undefined ? `-${shortLines(b.removed)}` : ""}
                      </span>
                    )}
                  </div>
                  {state === "conflict" && onResolve ? (
                    <Button size="sm" variant="danger" aria-label={`Resolve conflicts in ${b.name}`} onClick={() => onResolve(b)}>
                      Resolve{b.conflicts ? ` (${b.conflicts})` : ""}
                    </Button>
                  ) : (
                    <Badge tone={toneMap[state]}>{labelMap[state]}</Badge>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}

export interface CommitAuthor {
  name: string;
  agent?: boolean;
  color?: string;
  avatar?: string;
}

export interface TrailCommit {
  id: string;
  message: string;
  author: CommitAuthor;
  coAuthor?: CommitAuthor;
  time?: number | Date | string;
  kind?: string;
  tag?: string;
  files?: string[];
  added?: number;
  removed?: number;
  body?: string;
  commits?: TrailCommit[];
  pending?: boolean;
}

export interface CommitTrailProps {
  title?: string;
  branch?: string;
  branches?: string[];
  onBranchChange?: (branch: string) => void;
  commits: TrailCommit[];
  refs?: Record<string, string>;
  kinds?: Record<string, { label?: string; color?: string }>;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const DEFAULT_KINDS: Record<string, { label: string; tone: "success" | "warning" | "accent" | "neutral" | "danger" }> = {
  feat: { label: "Feature", tone: "success" },
  fix: { label: "Fix", tone: "warning" },
  refactor: { label: "Refactor", tone: "accent" },
  perf: { label: "Perf", tone: "accent" },
  docs: { label: "Docs", tone: "neutral" },
  test: { label: "Tests", tone: "warning" },
  chore: { label: "Chore", tone: "neutral" },
  release: { label: "Release", tone: "accent" },
  merge: { label: "Merge", tone: "accent" },
};

function relativeTime(time?: number | Date | string): string {
  if (time === undefined) return "";
  if (typeof time === "string" && Number.isNaN(Date.parse(time))) return time;
  const ms = time instanceof Date ? time.getTime() : typeof time === "number" ? time : Date.parse(time);
  if (Number.isNaN(ms)) return String(time);
  const diffSec = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (diffSec < 60) return "now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  if (diffSec < 86400 * 7) return `${Math.floor(diffSec / 86400)}d`;
  if (diffSec < 86400 * 30) return `${Math.floor(diffSec / (86400 * 7))}w`;
  if (diffSec < 86400 * 365) return `${Math.floor(diffSec / (86400 * 30))}mo`;
  return `${Math.floor(diffSec / (86400 * 365))}y`;
}

function renderMessageTokens(message: string, refs?: Record<string, string>) {
  const parts = message.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      const token = part.slice(1, -1);
      const isFile = /\.[a-z0-9]{1,8}$/i.test(token);
      const note = refs?.[token] ?? (isFile ? "File" : "Branch");
      return (
        <code key={idx} className="cf-trail-ref" data-kind={isFile ? "file" : "branch"} title={`${token} · ${note}`}>
          {token}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

/** One line per commit on a trail with kind tags, expandable details, and folded merge branches. */
export function CommitTrail({
  title = "Commits", branch = "main", branches, onBranchChange, commits, refs, kinds, headingLevel = 3, className,
}: CommitTrailProps) {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const titleId = useId();
  const listRef = useRef<HTMLOListElement>(null);
  const Heading = `h${headingLevel}` as const;

  const toggle = (commit: TrailCommit) => {
    if (commit.pending) return;
    setOpenIds((prev) => {
      const next = prev.includes(commit.id) ? prev.filter((id) => id !== commit.id) : [...prev, commit.id];
      setAnnouncement(`${commit.message} ${next.includes(commit.id) ? "expanded" : "collapsed"}`);
      return next;
    });
  };

  const copyHash = async (id: string) => {
    try {
      await navigator.clipboard?.writeText(id);
    } catch {
      // ignore in environments without clipboard
    }
    setCopiedId(id);
    setAnnouncement(`Copied ${id.slice(0, 7)}`);
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLOListElement>) => {
    const items = [...(listRef.current?.querySelectorAll<HTMLButtonElement>("button.cf-commit-row-btn") ?? [])];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (index === -1) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[Math.min(items.length - 1, index + 1)]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[Math.max(0, index - 1)]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === "Escape") {
      const id = (document.activeElement as HTMLButtonElement).dataset.commitId;
      if (id && openIds.includes(id)) {
        event.preventDefault();
        setOpenIds((prev) => prev.filter((x) => x !== id));
      }
    }
  };

  return (
    <section className={cx("cf-card cf-commit-trail", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {branches && branches.length > 0 && onBranchChange ? (
            <select
              aria-label="Branch"
              className="cf-select cf-trail-branch-select"
              value={branch}
              onChange={(e) => onBranchChange(e.target.value)}
            >
              {branches.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          ) : (
            <Badge tone="neutral">{branch}</Badge>
          )}
        </div>
        <span className="cf-time">{commits.length} {commits.length === 1 ? "commit" : "commits"}</span>
      </header>
      <span className="cf-sr-only" role="status">{announcement}</span>
      {commits.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No commits yet" /></div>
      ) : (
        <ol ref={listRef} className="cf-commit-list" aria-label={`Commits on ${branch}`} onKeyDown={onListKeyDown}>
          {commits.map((commit) => {
            const expanded = openIds.includes(commit.id);
            const isMerge = (commit.commits?.length ?? 0) > 0;
            const kindMeta = commit.kind
              ? {
                  label: kinds?.[commit.kind]?.label ?? DEFAULT_KINDS[commit.kind]?.label ?? commit.kind,
                  tone: DEFAULT_KINDS[commit.kind]?.tone ?? "neutral",
                  color: kinds?.[commit.kind]?.color,
                }
              : undefined;
            const rel = relativeTime(commit.time);
            const authorLabel = commit.coAuthor ? `${commit.author.name} with ${commit.coAuthor.name}` : commit.author.name;
            return (
              <li key={commit.id} className="cf-commit-item" data-pending={commit.pending || undefined} data-open={expanded || undefined}>
                <div className="cf-commit-line">
                  <span className="cf-commit-rail" aria-hidden="true">
                    <span className="cf-commit-dot" data-pending={commit.pending || undefined} />
                  </span>
                  {commit.pending ? (
                    <div className="cf-commit-row-static" aria-label={`${commit.author.name}: Committing – ${commit.message}`}>
                      <span className="cf-commit-msg">{renderMessageTokens(commit.message, refs)}</span>
                      <Badge tone="accent" dot="live">Committing</Badge>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-commit-id={commit.id}
                      className="cf-commit-row-btn"
                      aria-expanded={expanded}
                      aria-label={`${commit.message}, ${authorLabel}${rel ? `, ${rel}` : ""}${isMerge ? `, merges ${commit.commits!.length} commits` : ""}`}
                      onClick={() => toggle(commit)}
                    >
                      {isMerge && <ChevronRightIcon className="cf-disclosure" data-open={expanded || undefined} />}
                      <span className="cf-commit-msg">{renderMessageTokens(commit.message, refs)}</span>
                      {commit.tag && <Badge tone="neutral">{commit.tag}</Badge>}
                      {kindMeta && (
                        <span className="cf-commit-kind" style={kindMeta.color ? { color: kindMeta.color } : undefined}>
                          <Badge tone={kindMeta.tone}>{kindMeta.label}</Badge>
                        </span>
                      )}
                      {rel && <span className="cf-time cf-commit-when">{rel}</span>}
                    </button>
                  )}
                </div>
                {expanded && !commit.pending && (
                  <div className="cf-commit-detail">
                    <div className="cf-commit-meta">
                      <Avatar name={commit.author.name} src={commit.author.avatar} kind={commit.author.agent ? "agent" : "person"} size={20} decorative />
                      <span>{authorLabel}</span>
                      {(commit.added !== undefined || commit.removed !== undefined) && (
                        <span className="cf-time">
                          {commit.added !== undefined ? `+${commit.added}` : ""}{commit.added !== undefined && commit.removed !== undefined ? " " : ""}{commit.removed !== undefined ? `-${commit.removed}` : ""}
                        </span>
                      )}
                      <Button size="sm" variant="ghost" icon={<CopyIcon />} onClick={() => void copyHash(commit.id)}>
                        {copiedId === commit.id ? "Copied" : commit.id.slice(0, 7)}
                      </Button>
                    </div>
                    {commit.body && <p className="cf-muted">{commit.body}</p>}
                    {commit.files && commit.files.length > 0 && (
                      <ul className="cf-commit-files" aria-label="Changed files">
                        {commit.files.map((f) => <li key={f} className="cf-mono">{f}</li>)}
                      </ul>
                    )}
                    {isMerge && (
                      <ol className="cf-commit-sublist" aria-label={`Merged commits in ${commit.message}`}>
                        {commit.commits!.map((sub) => (
                          <li key={sub.id} className="cf-commit-sub">
                            <span className="cf-commit-subdot" aria-hidden="true" />
                            <span className="cf-commit-msg">{renderMessageTokens(sub.message, refs)}</span>
                            {sub.kind && <Badge tone={DEFAULT_KINDS[sub.kind]?.tone ?? "neutral"}>{kinds?.[sub.kind]?.label ?? DEFAULT_KINDS[sub.kind]?.label ?? sub.kind}</Badge>}
                            {sub.time !== undefined && <span className="cf-time">{relativeTime(sub.time)}</span>}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
