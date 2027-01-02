"use client";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useRolling } from "../lib/hooks.js";
import { PixelMark } from "../lib/mark.js";
import { formatDuration, type Tone } from "../lib/run.js";
import { niceMax } from "../lib/series.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

const OBS_CATEGORICAL = [
  "light-dark(#0b63c4, #70b8ff)", // Blue
  "light-dark(#7c3aed, #b794f4)", // Purple
  "light-dark(#db2777, #f472b6)", // Pink
  "light-dark(#0d9488, #4fd1c5)", // Teal/Cyan
  "light-dark(#d97706, #fbbf24)", // Amber
  "light-dark(#17713f, #5fc88a)", // Emerald
  "light-dark(#4f46e5, #818cf8)", // Indigo
  "light-dark(#71717a, #a1a1aa)", // Slate
];

function RollingHeroValue({ target, format }: { target: number; format: (n: number) => string }) {
  const map = useMemo(() => new Map([["v", target]]), [target]);
  const shown = useRolling(map);
  const current = shown.get("v") ?? target;
  const finalText = format(target);
  return (
    <span className="cf-obs-count">
      <span aria-hidden="true">{finalText}</span>
      <span aria-hidden="true">{format(Math.round(current))}</span>
      <span className="cf-sr-only">{finalText}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* ContextCompaction                                                  */
/* ------------------------------------------------------------------ */

export type ContextEntryKind = "system" | "tools" | "user" | "assistant" | "tool" | "file" | "summary";

export interface ContextEntry {
  id: string;
  kind: ContextEntryKind;
  label: string;
  tokens: number;
  detail?: string;
  replacedCount?: number;
  savedTokens?: number;
}

export interface CompactionTurn {
  turn: number;
  tokens: number;
  compacted?: boolean;
  savedTokens?: number;
}

export interface ContextCompactionProps {
  title?: string;
  limit?: number;
  /** Automatic compaction threshold fraction (0..1, default 0.8). */
  threshold?: number;
  model?: string;
  /** Live context window entries (segmented bar + entry list mode). */
  entries?: ContextEntry[];
  /** Turn-by-turn token history (sawtooth turn chart mode). */
  turns?: CompactionTurn[];
  onCompact?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const CONTEXT_KIND_COLOR: Record<ContextEntryKind, string> = {
  system: "light-dark(#475569, #94a3b8)",
  tools: "light-dark(#7c3aed, #b794f4)",
  user: "light-dark(#0284c7, #38bdf8)",
  assistant: "var(--cf-accent)",
  tool: "light-dark(#0d9488, #4fd1c5)",
  file: "light-dark(#d97706, #fbbf24)",
  summary: "var(--cf-success)",
};

const CONTEXT_KIND_LABEL: Record<ContextEntryKind, string> = {
  system: "System",
  tools: "Tools",
  user: "User",
  assistant: "Assistant",
  tool: "Tool result",
  file: "File",
  summary: "Summary",
};

/** Context window usage & compaction card supporting segmented entry breakdown or turn-by-turn growth. */
export function ContextCompaction({
  title = "Context compaction",
  limit = 128_000,
  threshold = 0.8,
  model,
  entries,
  turns,
  onCompact,
  headingLevel = 3,
  className,
}: ContextCompactionProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const [hoverId, setHoverId] = useState<string | null>(null);
  const [focusIdx, setFocusIdx] = useState(0);
  const [pinnedId, setPinnedId] = useState<string | null>(null);

  if (entries && entries.length > 0) {
    const usedTokens = entries.reduce((sum, e) => sum + e.tokens, 0);
    const totalSaved = entries.reduce((sum, e) => sum + (e.savedTokens ?? 0), 0);
    const overThreshold = usedTokens >= limit * threshold;
    const activeId = pinnedId ?? hoverId;
    const inspectedEntry = entries.find((e) => e.id === (pinnedId ?? hoverId));
    const presentKinds = Array.from(new Set(entries.map((e) => e.kind)));

    const handleListKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = Math.min(entries.length - 1, focusIdx + 1);
        setFocusIdx(next);
        setHoverId(entries[next]?.id ?? null);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const next = Math.max(0, focusIdx - 1);
        setFocusIdx(next);
        setHoverId(entries[next]?.id ?? null);
      } else if (e.key === "Home") {
        e.preventDefault();
        setFocusIdx(0);
        setHoverId(entries[0]?.id ?? null);
      } else if (e.key === "End") {
        e.preventDefault();
        const last = entries.length - 1;
        setFocusIdx(last);
        setHoverId(entries[last]?.id ?? null);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const target = entries[focusIdx];
        if (target) setPinnedId((cur) => (cur === target.id ? null : target.id));
      } else if (e.key === "Escape") {
        e.preventDefault();
        setPinnedId(null);
        setHoverId(null);
      }
    };

    return (
      <section className={cx("cf-card cf-obs-card", className)} aria-labelledby={titleId}>
        <header className="cf-card-head">
          <div className="cf-obs-head-left">
            <Heading id={titleId} className="cf-card-title">{title}</Heading>
            {model && <Badge tone="neutral">{model}</Badge>}
          </div>
          <div className="cf-int-head">
            <span className="cf-time">Limit {limit.toLocaleString()} tok</span>
            {onCompact && (
              <Button size="sm" variant="secondary" onClick={onCompact}>Compact now</Button>
            )}
          </div>
        </header>

        <div className="cf-card-body">
          <div className="cf-obs-hero">
            <div className="cf-obs-hero-main">
              <span style={{ color: overThreshold ? "var(--cf-warning)" : undefined }}>
                <RollingHeroValue target={usedTokens} format={(n) => `${n.toLocaleString()} tok`} />
              </span>
              <span className="cf-muted">
                ({Math.round((usedTokens / Math.max(1, limit)) * 100)}% of window)
              </span>
            </div>
            {totalSaved > 0 && (
              <Badge tone="success">Saved {totalSaved.toLocaleString()} tok</Badge>
            )}
          </div>

          <div className="cf-ccomp-bar-wrap">
            <div
              className="cf-ccomp-bar"
              role="img"
              aria-label={`Context usage: ${usedTokens.toLocaleString()} of ${limit.toLocaleString()} tokens`}
            >
              {entries.map((entry) => {
                const widthPct = Math.max(0.8, (entry.tokens / Math.max(limit, usedTokens, 1)) * 100);
                const dimmed = activeId !== null && activeId !== entry.id;
                return (
                  <span
                    key={entry.id}
                    className="cf-ccomp-slice"
                    data-dim={dimmed || undefined}
                    style={
                      {
                        width: `${widthPct}%`,
                        "--cf-slice-color": CONTEXT_KIND_COLOR[entry.kind],
                      } as CSSProperties
                    }
                    onMouseEnter={() => setHoverId(entry.id)}
                    onMouseLeave={() => setHoverId(null)}
                  />
                );
              })}
            </div>
            <span
              className="cf-ccomp-threshold"
              style={{ insetInlineStart: `${Math.round(threshold * 100)}%` }}
              title={`Auto-compact at ${Math.round(threshold * 100)}%`}
              aria-hidden="true"
            />
          </div>

          <ul
            className="cf-ccomp-list"
            tabIndex={0}
            aria-label="Context entries"
            onKeyDown={handleListKeyDown}
            onBlur={() => setHoverId(null)}
          >
            {entries.map((entry, idx) => {
              const isActive = activeId === entry.id;
              const dimmed = activeId !== null && !isActive;
              return (
                <li
                  key={entry.id}
                  className="cf-ccomp-row"
                  data-kind={entry.kind}
                  data-active={isActive || undefined}
                  data-dim={dimmed || undefined}
                  onMouseEnter={() => {
                    setFocusIdx(idx);
                    setHoverId(entry.id);
                  }}
                  onMouseLeave={() => setHoverId(null)}
                  onClick={() => {
                    setFocusIdx(idx);
                    setPinnedId((cur) => (cur === entry.id ? null : entry.id));
                  }}
                >
                  <span
                    className="cf-ccomp-dot"
                    style={{ "--cf-slice-color": CONTEXT_KIND_COLOR[entry.kind] } as CSSProperties}
                    aria-hidden="true"
                  />
                  <span className="cf-island-step-label">{entry.label}</span>
                  <span className="cf-muted" style={{ fontSize: "var(--cf-text-sm)" }}>
                    {CONTEXT_KIND_LABEL[entry.kind]}
                  </span>
                  <span className="cf-time">{entry.tokens.toLocaleString()}</span>
                </li>
              );
            })}
          </ul>

          {inspectedEntry && (
            <div className="cf-ccomp-detail">
              <span>
                <strong>{inspectedEntry.label}</strong>
                {" · "}
                {inspectedEntry.tokens.toLocaleString()} tok
                {inspectedEntry.replacedCount ? ` · Replaced ${inspectedEntry.replacedCount} older entries` : ""}
                {inspectedEntry.savedTokens ? ` · Saved ${inspectedEntry.savedTokens.toLocaleString()} tok` : ""}
                {inspectedEntry.detail ? ` — ${inspectedEntry.detail}` : ""}
              </span>
              {pinnedId && (
                <Button size="sm" variant="ghost" onClick={() => setPinnedId(null)}>Close</Button>
              )}
            </div>
          )}

          <ul className="cf-ccomp-legend" aria-hidden="true">
            {presentKinds.map((k) => (
              <li key={k}>
                <span className="cf-ccomp-dot" style={{ "--cf-slice-color": CONTEXT_KIND_COLOR[k] } as CSSProperties} />
                <span>{CONTEXT_KIND_LABEL[k]}</span>
              </li>
            ))}
          </ul>

          {totalSaved > 0 && (
            <span role="status" className="cf-sr-only">
              Compaction reclaimed {totalSaved.toLocaleString()} tokens
            </span>
          )}
        </div>
      </section>
    );
  }

  const turnList = turns ?? [];
  const max = Math.max(limit, ...turnList.map((t) => t.tokens), 1);

  return (
    <section className={cx("cf-card cf-obs-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-obs-head-left">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {model && <Badge tone="neutral">{model}</Badge>}
        </div>
        <div className="cf-int-head">
          <span className="cf-time">Limit {limit.toLocaleString()} tok</span>
          {onCompact && <Button size="sm" variant="secondary" onClick={onCompact}>Compact now</Button>}
        </div>
      </header>
      <div className="cf-card-body">
        <div className="cf-meter-bars" role="img" aria-label={`${title}, ${turnList.length} turns`}>
          {turnList.map((t) => (
            <div key={t.turn} className="cf-meter-col">
              <div className="cf-meter-stack" style={{ height: `${Math.round((t.tokens / max) * 100)}%` }}>
                <span
                  data-tone={t.compacted ? "success" : t.tokens > limit * threshold ? "warning" : "accent"}
                  style={{ height: "100%" }}
                  title={`Turn ${t.turn}: ${t.tokens.toLocaleString()} tok${t.compacted ? " (compacted)" : ""}`}
                />
              </div>
              <span className="cf-time">T{t.turn}{t.compacted ? "*" : ""}</span>
            </div>
          ))}
        </div>
        {turnList.some((t) => t.compacted) && (
          <p className="cf-muted" style={{ marginTop: 8 }}>* Summarised older messages to stay within context window.</p>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* RepoMap                                                            */
/* ------------------------------------------------------------------ */

export interface RepoFile {
  path: string;
  lines: number;
  agent?: string;
  agentColor?: string;
  status?: "editing" | "reading" | "idle";
  added?: number;
  removed?: number;
  /** Multiple agents editing the same file triggers a conflict highlight. */
  conflictAgents?: string[];
}

export interface RepoArea {
  path: string;
  files: number;
  activeAgent?: string;
  recentEdits: number;
}

export interface RepoMapProps {
  title?: string;
  /** File-level treemap mode. */
  files?: RepoFile[];
  agents?: { id?: string; name: string; color?: string }[];
  selectedAgent?: string | null;
  defaultSelectedAgent?: string | null;
  onSelectAgent?: (agent: string | null) => void;
  onSelectFile?: (file: RepoFile) => void;
  /** Area-level bar mode. */
  areas?: RepoArea[];
  onSelectArea?: (area: RepoArea) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function folderPrefix(filePath: string): string {
  const parts = filePath.split("/").filter(Boolean);
  if (parts.length <= 1) return "/";
  return parts.slice(0, Math.min(2, parts.length - 1)).join("/");
}

function baseFileName(filePath: string): string {
  const parts = filePath.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? filePath;
}

/** Proportional codebase treemap (or area summary) highlighting active agents, live edits, and file conflicts. */
export function RepoMap({
  title = "Repository map",
  files,
  agents,
  selectedAgent,
  defaultSelectedAgent = null,
  onSelectAgent,
  onSelectFile,
  areas,
  onSelectArea,
  headingLevel = 3,
  className,
}: RepoMapProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const [activeAgent, setActiveAgent] = useControlled<string | null>(selectedAgent, defaultSelectedAgent, onSelectAgent);
  const [focusIdx, setFocusIdx] = useState<number>(-1);

  const discoveredAgents = useMemo(() => {
    if (!files || files.length === 0) return [];
    const map = new Map<string, string>();
    (agents ?? []).forEach((a, i) => map.set(a.name, a.color ?? OBS_CATEGORICAL[i % OBS_CATEGORICAL.length]!));
    files.forEach((f) => {
      if (f.agent && !map.has(f.agent)) {
        map.set(f.agent, f.agentColor ?? OBS_CATEGORICAL[map.size % OBS_CATEGORICAL.length]!);
      }
      (f.conflictAgents ?? []).forEach((ca) => {
        if (!map.has(ca)) map.set(ca, OBS_CATEGORICAL[map.size % OBS_CATEGORICAL.length]!);
      });
    });
    return Array.from(map.entries()).map(([name, color]) => ({ name, color }));
  }, [agents, files]);

  const grouped = useMemo(() => {
    if (!files || files.length === 0) return [];
    const folders = new Map<string, { file: RepoFile; flatIdx: number }[]>();
    files.forEach((file, flatIdx) => {
      const key = folderPrefix(file.path);
      const bucket = folders.get(key) ?? [];
      bucket.push({ file, flatIdx });
      folders.set(key, bucket);
    });
    return Array.from(folders.entries());
  }, [files]);

  if (files && files.length > 0) {
    const colorOf = (name?: string) => discoveredAgents.find((a) => a.name === name)?.color ?? "var(--cf-accent)";

    const conflictCount = files.filter((f) => (f.conflictAgents?.length ?? 0) > 1).length;
    const focusedFile = focusIdx >= 0 ? files[focusIdx] : undefined;

    const handleMapKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        setFocusIdx((i) => (i < 0 ? 0 : Math.min(files.length - 1, i + 1)));
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        setFocusIdx((i) => (i <= 0 ? 0 : i - 1));
      } else if (e.key === "Home") {
        e.preventDefault();
        setFocusIdx(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setFocusIdx(files.length - 1);
      } else if ((e.key === "Enter" || e.key === " ") && focusedFile) {
        e.preventDefault();
        onSelectFile?.(focusedFile);
      } else if (e.key === "Escape") {
        e.preventDefault();
        if (focusIdx >= 0) setFocusIdx(-1);
        else if (activeAgent) setActiveAgent(null);
      }
    };

    return (
      <section className={cx("cf-card cf-obs-card", className)} aria-labelledby={titleId}>
        <header className="cf-card-head">
          <div className="cf-obs-head-left">
            <Heading id={titleId} className="cf-card-title">{title}</Heading>
            {conflictCount > 0 && (
              <Badge tone="warning">{conflictCount} {conflictCount === 1 ? "conflict" : "conflicts"}</Badge>
            )}
          </div>
          <span className="cf-time">
            {files.length} files · {files.reduce((s, f) => s + f.lines, 0).toLocaleString()} lines
          </span>
        </header>

        <div className="cf-card-body">
          {discoveredAgents.length > 0 && (
            <div className="cf-rmap-agents" role="group" aria-label="Filter by agent">
              {discoveredAgents.map((ag) => {
                const pressed = activeAgent === ag.name;
                return (
                  <button
                    key={ag.name}
                    type="button"
                    className="cf-rmap-agent-pill"
                    aria-pressed={pressed}
                    style={{ "--cf-agent-color": ag.color } as CSSProperties}
                    onClick={() => setActiveAgent(pressed ? null : ag.name)}
                  >
                    <PixelMark seed={ag.name} working size={13} color={ag.color} />
                    <span>{ag.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div
            className="cf-rmap-treemap"
            tabIndex={0}
            role="group"
            aria-label={`${title} treemap, ${files.length} files`}
            onKeyDown={handleMapKeyDown}
          >
            {grouped.map(([folder, entries]) => (
              <div key={folder} className="cf-rmap-folder">
                <span className="cf-rmap-folder-name">{folder}</span>
                <div className="cf-rmap-tiles">
                  {entries.map(({ file, flatIdx }) => {
                    const isConflict = (file.conflictAgents?.length ?? 0) > 1;
                    const primaryAgent = file.agent ?? file.conflictAgents?.[0];
                    const tileColor = file.agentColor ?? colorOf(primaryAgent);
                    const st = file.status ?? (primaryAgent ? "editing" : "idle");
                    const involved = primaryAgent === activeAgent || Boolean(activeAgent && file.conflictAgents?.includes(activeAgent));
                    const dimmed = activeAgent !== null && !involved;

                    return (
                      <div
                        key={file.path}
                        className="cf-rmap-tile"
                        data-status={st}
                        data-conflict={isConflict || undefined}
                        data-dim={dimmed || undefined}
                        data-focused={focusIdx === flatIdx || undefined}
                        style={
                          {
                            flexGrow: Math.max(1, Math.round(file.lines / 20)),
                            "--cf-tile-color": tileColor,
                          } as CSSProperties
                        }
                        onMouseEnter={() => setFocusIdx(flatIdx)}
                        onClick={() => {
                          setFocusIdx(flatIdx);
                          onSelectFile?.(file);
                        }}
                      >
                        <div className="cf-rmap-tile-head">
                          <span className="cf-rmap-tile-name">{baseFileName(file.path)}</span>
                          {primaryAgent && (
                            <PixelMark
                              seed={primaryAgent}
                              working={st === "editing"}
                              size={13}
                              color={isConflict ? "var(--cf-pro-amber)" : tileColor}
                            />
                          )}
                        </div>
                        <div className="cf-rmap-tile-diff">
                          {(file.added !== undefined || file.removed !== undefined) ? (
                            <>
                              {file.added !== undefined && <span className="cf-rmap-add">+{file.added}</span>}
                              {file.removed !== undefined && <span className="cf-rmap-del">-{file.removed}</span>}
                            </>
                          ) : (
                            <span className="cf-muted">{file.lines}L</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {focusedFile && (
            <div className="cf-rmap-inspector">
              <span>
                <strong className="cf-mono">{focusedFile.path}</strong>
                {" · "}
                {focusedFile.lines.toLocaleString()} lines
                {(focusedFile.conflictAgents?.length ?? 0) > 1
                  ? ` · Conflict between ${focusedFile.conflictAgents!.join(" & ")}`
                  : focusedFile.agent
                    ? ` · ${focusedFile.status === "reading" ? "Read by" : "Edited by"} ${focusedFile.agent}`
                    : ""}
              </span>
              {(focusedFile.added !== undefined || focusedFile.removed !== undefined) && (
                <span className="cf-rmap-tile-diff">
                  {focusedFile.added !== undefined && <span className="cf-rmap-add">+{focusedFile.added}</span>}
                  {focusedFile.removed !== undefined && <span className="cf-rmap-del">-{focusedFile.removed}</span>}
                </span>
              )}
            </div>
          )}

          <span role="status" className="cf-sr-only">
            {activeAgent ? `Filtering repository map by ${activeAgent}` : `${files.length} files in repository map`}
          </span>
        </div>
      </section>
    );
  }

  const areaList = areas ?? [];
  const maxFiles = Math.max(1, ...areaList.map((a) => a.files));

  return (
    <section className={cx("cf-card cf-obs-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{areaList.reduce((s, a) => s + a.files, 0)} files</span>
      </header>
      <ul className="cf-rows" aria-labelledby={titleId}>
        {areaList.map((area) => (
          <li key={area.path} className="cf-sched-row">
            <span className="cf-fold-text">
              <span className="cf-int-head">
                {onSelectArea ? (
                  <button type="button" className="cf-inline-link cf-mono" onClick={() => onSelectArea(area)}>{area.path}</button>
                ) : <strong className="cf-mono">{area.path}</strong>}
                {area.activeAgent && (
                  <Badge tone="accent" icon={<PixelMark seed={area.activeAgent} working size={12} />}>
                    {area.activeAgent}
                  </Badge>
                )}
              </span>
              <span className="cf-muted">{area.files} files · {area.recentEdits} edits</span>
            </span>
            <div className="cf-sched-meter">
              <span className="cf-bar"><span style={{ width: `${Math.round((area.files / maxFiles) * 100)}%`, background: area.activeAgent ? "var(--cf-accent)" : "var(--cf-line-strong)" }} /></span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* AgentTimeSplit                                                     */
/* ------------------------------------------------------------------ */

export interface TimeSlice {
  id?: string;
  label: string;
  ms: number;
  color?: string;
  live?: boolean;
}

export interface AgentTimeSplitProps {
  title?: string;
  /** Flexible slice list. Overrides `workingMs`/`toolMs`/`waitingMs`/`idleMs` when supplied. */
  slices?: TimeSlice[];
  workingMs?: number;
  toolMs?: number;
  waitingMs?: number;
  idleMs?: number;
  /** Number of thin ticks in the strip (12..160, default 60). */
  tickCount?: number;
  /** Pulse the active working tick while live. */
  live?: boolean;
  actionLabel?: string;
  onAction?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const TIME_SPLIT_COLORS = [
  "light-dark(#0b63c4, #70b8ff)", // Working: Blue
  "light-dark(#7c3aed, #b794f4)", // Tools: Purple
  "light-dark(#db2777, #f472b6)", // Waiting / Review: Pink
  "light-dark(#d97706, #fbbf24)", // Extra / Queued: Amber
  "light-dark(#71717a, #a1a1aa)", // Idle: Slate
];

function allocateCounts(values: number[], targetTotal: number): number[] {
  const sum = values.reduce((a, b) => a + Math.max(0, b), 0);
  if (sum <= 0) return values.map((_, i) => (i === 0 ? targetTotal : 0));
  const raw = values.map((v) => (Math.max(0, v) / sum) * targetTotal);
  const floors = raw.map((r) => Math.floor(r));
  let rem = targetTotal - floors.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - floors[i]! })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < order.length && rem > 0; k++, rem--) {
    floors[order[k]!.i]! += 1;
  }
  return floors;
}

/** Proportional split of agent wall-clock time across 60 thin ticks with rolling total and focus-dim isolation. */
export function AgentTimeSplit({
  title = "Time split",
  slices,
  workingMs = 0,
  toolMs = 0,
  waitingMs = 0,
  idleMs = 0,
  tickCount = 60,
  live = false,
  actionLabel = "Open",
  onAction,
  headingLevel = 3,
  className,
}: AgentTimeSplitProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [pinnedPart, setPinnedPart] = useState<string | null>(null);
  const [hoverPart, setHoverPart] = useState<string | null>(null);
  const activePart = pinnedPart ?? hoverPart;

  const normalizedSlices = useMemo(() => {
    const raw: TimeSlice[] =
      slices && slices.length > 0
        ? slices
        : [
            { id: "working", label: "Working", ms: workingMs, color: TIME_SPLIT_COLORS[0], live },
            { id: "tools", label: "Tools", ms: toolMs, color: TIME_SPLIT_COLORS[1] },
            { id: "waiting", label: "Waiting", ms: waitingMs, color: TIME_SPLIT_COLORS[2] },
            { id: "idle", label: "Idle", ms: idleMs, color: TIME_SPLIT_COLORS[4] },
          ];
    return raw.map((s, idx) => ({
      id: s.id ?? s.label,
      label: s.label,
      ms: Math.max(0, s.ms),
      color: s.color ?? TIME_SPLIT_COLORS[Math.min(idx, TIME_SPLIT_COLORS.length - 1)]!,
      live: s.live ?? (live && idx === 0),
    }));
  }, [slices, workingMs, toolMs, waitingMs, idleMs, live]);

  const total = normalizedSlices.reduce((s, p) => s + p.ms, 0);
  const clampedTicks = Math.max(12, Math.min(160, Math.round(tickCount)));
  const tickShares = useMemo(
    () => allocateCounts(normalizedSlices.map((p) => p.ms), clampedTicks),
    [normalizedSlices, clampedTicks],
  );
  const pctShares = useMemo(
    () => (total > 0 ? allocateCounts(normalizedSlices.map((p) => p.ms), 100) : normalizedSlices.map(() => 0)),
    [normalizedSlices, total],
  );

  const ticks: { key: string; partId: string; color: string; isLiveTip: boolean }[] = [];
  normalizedSlices.forEach((part, pIdx) => {
    const count = tickShares[pIdx] ?? 0;
    for (let i = 0; i < count; i++) {
      ticks.push({
        key: `${part.id}-${i}`,
        partId: part.id,
        color: part.color,
        isLiveTip: Boolean(part.live && i === count - 1),
      });
    }
  });

  return (
    <section className={cx("cf-card cf-obs-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-obs-head-left">
          <span className="cf-obs-glyph" style={{ "--cf-glyph-color": "var(--cf-pro-purple)" } as CSSProperties} aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="8" cy="9" r="5" />
              <path d="M6.5 2h3M8 6.5V9l1.8 1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
        </div>
        <div className="cf-int-head">
          {onAction && <Button size="sm" variant="ghost" onClick={onAction}>{actionLabel}</Button>}
        </div>
      </header>

      <div className="cf-card-body">
        <div className="cf-obs-hero">
          <div className="cf-obs-hero-main">
            <RollingHeroValue target={total} format={(ms) => formatDuration(ms)} />
            <span className="cf-muted">elapsed</span>
          </div>
        </div>

        <div className="cf-tsplit-ticks" aria-hidden="true">
          {ticks.map((t) => (
            <span
              key={t.key}
              className="cf-tsplit-tick"
              data-dim={(activePart !== null && activePart !== t.partId) || undefined}
              data-live={t.isLiveTip || undefined}
              style={{ "--cf-tick-color": t.color } as CSSProperties}
            />
          ))}
        </div>

        <ul className="cf-tsplit-legend" aria-label={`${title} breakdown`}>
          {normalizedSlices.map((part, idx) => {
            const isActive = activePart === part.id;
            const isDim = activePart !== null && !isActive;
            return (
              <li key={part.id}>
                <button
                  type="button"
                  className="cf-tsplit-item"
                  aria-pressed={pinnedPart === part.id}
                  data-active={isActive || undefined}
                  data-dim={isDim || undefined}
                  onMouseEnter={() => setHoverPart(part.id)}
                  onMouseLeave={() => setHoverPart(null)}
                  onFocus={() => setHoverPart(part.id)}
                  onBlur={() => setHoverPart(null)}
                  onClick={() => setPinnedPart((cur) => (cur === part.id ? null : part.id))}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && pinnedPart) {
                      e.preventDefault();
                      setPinnedPart(null);
                    }
                  }}
                >
                  <span className="cf-tsplit-swatch" style={{ "--cf-slice-color": part.color } as CSSProperties} aria-hidden="true" />
                  <span className="cf-tsplit-name">{part.label}</span>
                  <span className="cf-tsplit-val">{formatDuration(part.ms)}</span>
                  <span className="cf-tsplit-pct">{pctShares[idx]}%</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* LatencyRange                                                       */
/* ------------------------------------------------------------------ */

export interface LatencyBucket {
  label: string;
  p50Ms: number;
  p95Ms: number;
  runs?: number;
}

export interface LatencyPoint {
  label: string;
  /** Median latency in milliseconds. */
  p50: number;
  /** 95th percentile latency in milliseconds. */
  p95: number;
  runs?: number;
}

export interface LatencyRangeProps {
  title?: string;
  buckets?: LatencyBucket[];
  /** Pro alias using `p50` / `p95` in ms. */
  points?: LatencyPoint[];
  /** SLA target latency in ms (renders dashed pink line + pink overflow segments). */
  target?: number;
  actionLabel?: string;
  onAction?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Median-to-tail (p50–p95) blood-pressure range chart with pink SLA target overflow, keyboard inspection, and table view. */
export function LatencyRange({
  title = "Latency range",
  buckets,
  points,
  target,
  actionLabel = "Open",
  onAction,
  headingLevel = 3,
  className,
}: LatencyRangeProps) {
  const [table, setTable] = useState(false);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const items = useMemo(
    () =>
      points
        ? points.map((p) => ({ label: p.label, p50Ms: p.p50, p95Ms: p.p95, runs: p.runs }))
        : (buckets ?? []),
    [points, buckets],
  );

  const max = niceMax(Math.max(1, target ?? 0, ...items.map((b) => b.p95Ms)));
  const shownIdx = activeIdx !== null && items[activeIdx] ? activeIdx : Math.max(0, items.length - 1);
  const current = items[shownIdx];
  const overTargetItems = target !== undefined ? items.filter((b) => b.p95Ms > target) : [];

  const handlePlotKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (items.length === 0) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveIdx((cur) => (cur === null ? Math.max(0, items.length - 2) : Math.max(0, cur - 1)));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveIdx((cur) => (cur === null ? items.length - 1 : Math.min(items.length - 1, cur + 1)));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIdx(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIdx(items.length - 1);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setActiveIdx(null);
    }
  };

  const targetBottomPct = target !== undefined ? Math.min(100, Math.round((target / max) * 100)) : undefined;

  return (
    <section className={cx("cf-card cf-obs-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-obs-head-left">
          <span className="cf-obs-glyph" style={{ "--cf-glyph-color": "var(--cf-accent)" } as CSSProperties} aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M4 4v8M8 2.5v11M12 5.5v6" strokeLinecap="round" />
            </svg>
          </span>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
        </div>
        <div className="cf-int-head">
          <Button size="sm" variant="ghost" aria-pressed={table} onClick={() => setTable(!table)}>Table</Button>
          {onAction && <Button size="sm" variant="ghost" onClick={onAction}>{actionLabel}</Button>}
        </div>
      </header>

      <div className="cf-card-body">
        {current && (
          <div className="cf-obs-hero">
            <div className="cf-obs-hero-main">
              <RollingHeroValue target={current.p50Ms} format={(ms) => formatDuration(ms)} />
              <span className="cf-muted">–</span>
              <RollingHeroValue target={current.p95Ms} format={(ms) => formatDuration(ms)} />
              <span className="cf-muted">
                p50–p95 · {current.label}
                {current.runs !== undefined ? ` · ${current.runs.toLocaleString()} runs` : ""}
              </span>
            </div>
            {target !== undefined && current.p95Ms > target && (
              <span className="cf-obs-pink-pill">Over {formatDuration(target)} target</span>
            )}
          </div>
        )}

        {table ? (
          <div className="cf-table-scroll" tabIndex={0}>
            <table className="cf-table">
              <thead>
                <tr>
                  <th scope="col">Bucket</th>
                  <th scope="col" data-align="end">p50</th>
                  <th scope="col" data-align="end">p95</th>
                  {items.some((b) => b.runs !== undefined) && <th scope="col" data-align="end">Runs</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((b) => (
                  <tr key={b.label}>
                    <th scope="row">{b.label}</th>
                    <td data-align="end">{formatDuration(b.p50Ms)}</td>
                    <td data-align="end">{formatDuration(b.p95Ms)}</td>
                    {items.some((x) => x.runs !== undefined) && <td data-align="end">{b.runs?.toLocaleString() ?? "—"}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div
            className="cf-lrange-plot"
            tabIndex={items.length > 0 ? 0 : undefined}
            role="group"
            aria-label={`${title}, ${items.length} buckets${overTargetItems.length > 0 ? `, ${overTargetItems.length} over target` : ""}`}
            onKeyDown={handlePlotKeyDown}
            onMouseLeave={() => setActiveIdx(null)}
          >
            {targetBottomPct !== undefined && target !== undefined && (
              <div className="cf-lrange-target" style={{ bottom: `calc(22px + (100% - 30px) * ${targetBottomPct / 100})` }} aria-hidden="true">
                <span className="cf-lrange-target-tag">Target {formatDuration(target)}</span>
              </div>
            )}

            {items.map((b, idx) => {
              const isLatest = idx === items.length - 1;
              const isAged = items.length >= 5 && idx === 0;
              const isDim = activeIdx !== null && activeIdx !== idx;
              const bottomPct = Math.round((b.p50Ms / max) * 100);
              const spanMs = Math.max(1, b.p95Ms - b.p50Ms);
              const heightPct = Math.max(5, Math.round((spanMs / max) * 100));

              const excessMs = target !== undefined && b.p95Ms > target ? b.p95Ms - Math.max(target, b.p50Ms) : 0;
              const excessRatio = excessMs > 0 ? Math.min(1, excessMs / spanMs) : 0;

              return (
                <div
                  key={b.label}
                  className="cf-lrange-col"
                  data-latest={isLatest || undefined}
                  data-aged={isAged || undefined}
                  data-active={activeIdx === idx || undefined}
                  data-dim={isDim || undefined}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => setActiveIdx(idx)}
                >
                  <div className="cf-lrange-track">
                    <span
                      className="cf-lrange-bar"
                      style={{ bottom: `${bottomPct}%`, height: `${heightPct}%` }}
                      title={`${b.label}: p50 ${formatDuration(b.p50Ms)}, p95 ${formatDuration(b.p95Ms)}`}
                    >
                      {excessRatio > 0 && (
                        <span className="cf-lrange-excess" style={{ height: `${Math.round(excessRatio * 100)}%` }} />
                      )}
                    </span>
                  </div>
                  <span className="cf-lrange-axis">{b.label}</span>
                </div>
              );
            })}
          </div>
        )}

        {target !== undefined && overTargetItems.length > 0 && (
          <span className="cf-sr-only">
            Over {formatDuration(target)} target: {overTargetItems.map((b) => `${b.label} (${formatDuration(b.p95Ms)})`).join(", ")}
          </span>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* TokenBudget                                                        */
/* ------------------------------------------------------------------ */

export interface BudgetRun {
  id: string;
  tokens: number;
  model?: string;
  label?: string;
  color?: string;
}

export interface TokenBudgetProps {
  label?: string;
  title?: string;
  /** Per-run token bars mode. */
  runs?: BudgetRun[];
  /** Per-run token limit (pink dashed line + pink excess caps). */
  limit?: number;
  /** Aggregate gauge mode (when `runs` is omitted). */
  used?: number;
  budget?: number;
  runsCount?: number;
  actionLabel?: string;
  onAction?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const MODEL_COLORS = [
  "light-dark(#17713f, #5fc88a)", // Emerald
  "light-dark(#0d9488, #4fd1c5)", // Cyan/Teal
  "light-dark(#7c3aed, #b794f4)", // Violet
  "light-dark(#0b63c4, #70b8ff)", // Blue
];

/** Per-run token budget comparison with model-colored bars and pink excess caps (or compact aggregate budget gauge). */
export function TokenBudget({
  label = "Token budget",
  title,
  runs,
  limit,
  used = 0,
  budget = 0,
  runsCount,
  actionLabel = "Open",
  onAction,
  headingLevel = 3,
  className,
}: TokenBudgetProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const modelPalette = useMemo(() => {
    if (!runs || runs.length === 0) return [];
    const m = new Map<string, string>();
    runs.forEach((r) => {
      const key = r.model ?? "Default";
      if (!m.has(key)) m.set(key, r.color ?? MODEL_COLORS[m.size % MODEL_COLORS.length]!);
    });
    return Array.from(m.entries()).map(([name, color]) => ({ name, color }));
  }, [runs]);

  if (runs && runs.length > 0) {
    const perRunLimit = limit ?? (budget > 0 ? Math.round(budget / Math.max(1, runs.length)) : 50_000);
    const avgTokens = Math.round(runs.reduce((s, r) => s + r.tokens, 0) / runs.length);
    const overCount = runs.filter((r) => r.tokens > perRunLimit).length;
    const maxVal = niceMax(Math.max(1, perRunLimit, ...runs.map((r) => r.tokens)));
    const limitPct = Math.min(100, Math.round((perRunLimit / maxVal) * 100));

    const colorForModel = (model?: string, custom?: string) =>
      custom ?? modelPalette.find((m) => m.name === (model ?? "Default"))?.color ?? MODEL_COLORS[0]!;

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setActiveIdx((cur) => (cur === null ? Math.max(0, runs.length - 2) : Math.max(0, cur - 1)));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setActiveIdx((cur) => (cur === null ? runs.length - 1 : Math.min(runs.length - 1, cur + 1)));
      } else if (e.key === "Home") {
        e.preventDefault();
        setActiveIdx(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setActiveIdx(runs.length - 1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setActiveIdx(null);
      }
    };

    const inspected = activeIdx !== null ? runs[activeIdx] : undefined;

    return (
      <section className={cx("cf-card cf-obs-card", className)} aria-labelledby={titleId}>
        <header className="cf-card-head">
          <div className="cf-obs-head-left">
            <span className="cf-obs-glyph" style={{ "--cf-glyph-color": "var(--cf-success)" } as CSSProperties} aria-hidden="true">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="8" cy="8" r="5.5" />
                <circle cx="8" cy="8" r="2" />
              </svg>
            </span>
            <Heading id={titleId} className="cf-card-title">{title ?? label}</Heading>
          </div>
          {onAction && <Button size="sm" variant="ghost" onClick={onAction}>{actionLabel}</Button>}
        </header>

        <div className="cf-card-body">
          <div className="cf-obs-hero">
            <div className="cf-obs-hero-main">
              <RollingHeroValue target={inspected ? inspected.tokens : avgTokens} format={(n) => `${n.toLocaleString()} tok`} />
              <span className="cf-muted">
                {inspected ? `${inspected.label ?? inspected.id}${inspected.model ? ` · ${inspected.model}` : ""}` : "avg / run"}
              </span>
            </div>
            {overCount > 0 ? (
              <span className="cf-obs-pink-pill">{overCount} over limit</span>
            ) : (
              <span className="cf-muted">All within limit</span>
            )}
          </div>

          <div
            className="cf-tbudget-plot"
            tabIndex={0}
            role="group"
            aria-label={`${title ?? label}, ${runs.length} runs, ${overCount} over ${perRunLimit.toLocaleString()} token limit`}
            onKeyDown={handleKeyDown}
            onMouseLeave={() => setActiveIdx(null)}
          >
            <div
              className="cf-tbudget-limit"
              style={{ bottom: `calc(20px + (100% - 32px) * ${limitPct / 100})` }}
              aria-hidden="true"
            >
              <span className="cf-tbudget-limit-pill">Limit {perRunLimit.toLocaleString()}</span>
            </div>

            {runs.map((run, idx) => {
              const heightPct = Math.max(4, Math.round((run.tokens / maxVal) * 100));
              const excessRatio = run.tokens > perRunLimit ? (run.tokens - perRunLimit) / run.tokens : 0;
              const isAged = runs.length >= 6 && idx === 0;
              const isDim = activeIdx !== null && activeIdx !== idx;

              return (
                <div
                  key={run.id}
                  className="cf-tbudget-col"
                  data-aged={isAged || undefined}
                  data-dim={isDim || undefined}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => setActiveIdx(idx)}
                >
                  <div
                    className="cf-tbudget-bar"
                    style={
                      {
                        height: `${heightPct}%`,
                        "--cf-model-color": colorForModel(run.model, run.color),
                      } as CSSProperties
                    }
                    title={`${run.label ?? run.id}${run.model ? ` (${run.model})` : ""}: ${run.tokens.toLocaleString()} tok`}
                  >
                    {excessRatio > 0 && (
                      <span className="cf-tbudget-excess" style={{ height: `${Math.round(excessRatio * 100)}%` }} />
                    )}
                  </div>
                  <span className="cf-tbudget-label">{run.label ?? `#${idx + 1}`}</span>
                </div>
              );
            })}
          </div>

          <div className="cf-tbudget-models">
            <ul className="cf-tbudget-legend" aria-label="Models">
              {modelPalette.map((m) => (
                <li key={m.name}>
                  <span className="cf-ccomp-dot" style={{ "--cf-slice-color": m.color } as CSSProperties} aria-hidden="true" />
                  <span>{m.name}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    );
  }

  const ratio = budget > 0 ? used / budget : 0;
  const pct = Math.min(100, Math.round(ratio * 100));
  const tone: Tone = ratio >= 1 ? "danger" : ratio >= 0.8 ? "warning" : "accent";

  return (
    <div className={cx("cf-card cf-card-body cf-usage", className)} data-tone={tone}>
      <div className="cf-usage-line">
        <span>{title ?? label}</span>
        <strong>{used.toLocaleString()} / {budget.toLocaleString()} ({pct}%)</strong>
      </div>
      <div className="cf-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
      {runsCount !== undefined && (
        <span className="cf-muted">~{Math.round(used / Math.max(1, runsCount)).toLocaleString()} tokens/run across {runsCount} runs</span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ToolActivity                                                       */
/* ------------------------------------------------------------------ */

export interface ToolActivityRow {
  tool: string;
  counts: number[];
  color?: string;
}

export interface ActivityTool {
  id?: string;
  name: string;
  counts: number[];
  color?: string;
}

export interface ToolActivityProps {
  title?: string;
  days: string[];
  rows?: ToolActivityRow[];
  /** Pro alias for `rows` with per-tool colors. */
  tools?: ActivityTool[];
  /** Counted unit label (default "calls"). */
  unit?: string;
  actionLabel?: string;
  onAction?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const TOOL_ROW_COLORS = [
  "light-dark(#0b63c4, #70b8ff)", // Blue
  "light-dark(#db2777, #f472b6)", // Pink
  "light-dark(#7c3aed, #b794f4)", // Purple
  "light-dark(#0d9488, #4fd1c5)", // Cyan
  "light-dark(#d97706, #fbbf24)", // Amber
  "light-dark(#17713f, #5fc88a)", // Emerald
];

/** Colored per-tool daily dot matrix with today + overall total hero and 2D keyboard dot inspection. */
export function ToolActivity({
  title = "Tool activity",
  days,
  rows,
  tools,
  unit = "calls",
  actionLabel = "Open",
  onAction,
  headingLevel = 3,
  className,
}: ToolActivityProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const normalizedRows = useMemo(
    () =>
      (tools
        ? tools.map((t, i) => ({ id: t.id ?? t.name, name: t.name, counts: t.counts, color: t.color ?? TOOL_ROW_COLORS[i % TOOL_ROW_COLORS.length]! }))
        : (rows ?? []).map((r, i) => ({ id: r.tool, name: r.tool, counts: r.counts, color: r.color ?? TOOL_ROW_COLORS[i % TOOL_ROW_COLORS.length]! }))),
    [tools, rows],
  );

  const [focusedCell, setFocusedCell] = useState<{ r: number; c: number } | null>(null);

  const max = Math.max(1, ...normalizedRows.flatMap((r) => r.counts));
  const totalAll = normalizedRows.reduce((sum, r) => sum + r.counts.reduce((a, b) => a + b, 0), 0);
  const lastDayIdx = Math.max(0, days.length - 1);
  const todayTotal = normalizedRows.reduce((sum, r) => sum + (r.counts[lastDayIdx] ?? 0), 0);

  const handleGridKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (normalizedRows.length === 0 || days.length === 0) return;
    const cur = focusedCell ?? { r: 0, c: lastDayIdx };
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setFocusedCell({ r: cur.r, c: Math.max(0, cur.c - 1) });
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setFocusedCell({ r: cur.r, c: Math.min(days.length - 1, cur.c + 1) });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedCell({ r: Math.max(0, cur.r - 1), c: cur.c });
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedCell({ r: Math.min(normalizedRows.length - 1, cur.r + 1), c: cur.c });
    } else if (e.key === "Home") {
      e.preventDefault();
      setFocusedCell({ r: cur.r, c: 0 });
    } else if (e.key === "End") {
      e.preventDefault();
      setFocusedCell({ r: cur.r, c: days.length - 1 });
    } else if (e.key === "Escape") {
      e.preventDefault();
      setFocusedCell(null);
    }
  };

  const activeRow = focusedCell ? normalizedRows[focusedCell.r] : undefined;
  const activeDay = focusedCell ? days[focusedCell.c] : undefined;
  const activeCount = focusedCell && activeRow ? (activeRow.counts[focusedCell.c] ?? 0) : undefined;

  return (
    <section className={cx("cf-card cf-obs-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-obs-head-left">
          <span className="cf-obs-glyph" style={{ "--cf-glyph-color": "var(--cf-pro-amber)" } as CSSProperties} aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M9 2L4 9h4l-1 5 5-7H8z" strokeLinejoin="round" />
            </svg>
          </span>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
        </div>
        <div className="cf-int-head">
          <span className="cf-time">{totalAll.toLocaleString()} total {unit}</span>
          {onAction && <Button size="sm" variant="ghost" onClick={onAction}>{actionLabel}</Button>}
        </div>
      </header>

      <div className="cf-card-body">
        <div className="cf-obs-hero">
          <div className="cf-obs-hero-main">
            <RollingHeroValue target={activeCount ?? todayTotal} format={(n) => `${n.toLocaleString()}`} />
            <span className="cf-muted">
              {activeRow && activeDay
                ? `${unit} · ${activeRow.name} on ${activeDay}`
                : `${unit} today (${days[lastDayIdx] ?? "latest"})`}
            </span>
          </div>
          <span className="cf-time">Peak {max}/day</span>
        </div>

        <div
          className="cf-tact-grid"
          tabIndex={normalizedRows.length > 0 ? 0 : undefined}
          role="group"
          aria-label={`${title} dot matrix, ${normalizedRows.length} tools across ${days.length} days`}
          onKeyDown={handleGridKeyDown}
          onMouseLeave={() => setFocusedCell(null)}
        >
          <div className="cf-tact-header" aria-hidden="true">
            <span />
            <div className="cf-tact-days">
              {days.map((d, cIdx) => {
                const showLabel = days.length <= 7 || cIdx % 2 === 0 || cIdx === days.length - 1;
                return (
                  <span key={`${d}-${cIdx}`} className="cf-tact-day">
                    {showLabel ? d : ""}
                  </span>
                );
              })}
            </div>
          </div>

          {normalizedRows.map((row, rIdx) => {
            const rowDim = focusedCell !== null && focusedCell.r !== rIdx;
            return (
              <div key={row.id} className="cf-tact-row" data-dim={rowDim || undefined}>
                <div className="cf-tact-tool">
                  <span className="cf-ccomp-dot" style={{ "--cf-slice-color": row.color } as CSSProperties} aria-hidden="true" />
                  <span className="cf-tact-tool-name">{row.name}</span>
                </div>
                <div className="cf-tact-dots">
                  {days.map((d, cIdx) => {
                    const count = row.counts[cIdx] ?? 0;
                    const ratio = count / max;
                    const sizePx = count === 0 ? 4 : Math.round(6 + ratio * 7);
                    const opacity = count === 0 ? 0.45 : Number((0.4 + ratio * 0.6).toFixed(2));
                    const isFocused = focusedCell?.r === rIdx && focusedCell?.c === cIdx;
                    const cellDim =
                      focusedCell !== null && focusedCell.r !== rIdx && focusedCell.c !== cIdx;
                    const isAged = days.length >= 6 && cIdx === 0;

                    return (
                      <span
                        key={`${d}-${cIdx}`}
                        className="cf-tact-cell"
                        data-active={isFocused || undefined}
                        data-dim={cellDim || undefined}
                        data-aged={isAged || undefined}
                        title={`${row.name} on ${d}: ${count} ${unit}`}
                        onMouseEnter={() => setFocusedCell({ r: rIdx, c: cIdx })}
                        onClick={() => setFocusedCell({ r: rIdx, c: cIdx })}
                      >
                        <span
                          className="cf-tact-dot"
                          data-empty={count === 0 || undefined}
                          style={
                            {
                              width: sizePx,
                              height: sizePx,
                              opacity,
                              "--cf-tool-color": row.color,
                            } as CSSProperties
                          }
                          aria-hidden="true"
                        />
                        <span className="cf-sr-only">{`${row.name} on ${d}: ${count} ${unit}`}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Shared helpers for observability views                              */
/* ------------------------------------------------------------------ */

function ObsPixelMark({ seed, color, active = false, size = 16 }: { seed: string; color?: string; active?: boolean; size?: number }) {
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
      className={cx("cf-pixel-mark", active && "cf-pixel-twinkle")}
      style={{ "--cf-mark-color": color ?? "var(--cf-accent)", width: size, height: size } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 4 4" width={size} height={size}>
        {cells.map((idx) => (
          <rect key={idx} x={idx % 4} y={Math.floor(idx / 4)} width="0.92" height="0.92" rx="0.15" fill="currentColor" />
        ))}
      </svg>
    </span>
  );
}

function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return n.toLocaleString();
}

function formatCompactUsd(n: number): string {
  if (!Number.isFinite(n)) return "$0.00";
  if (n > 0 && n < 0.01) return `$${n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")}`;
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/* ------------------------------------------------------------------ */
/* AgentObservabilityStack                                             */
/* ------------------------------------------------------------------ */

export type SignalView = "lanes" | "trend" | "crew" | "blocks" | "limits" | "health" | "columns" | "custom";

export interface SignalFact {
  icon?: "time" | "handoff" | "alert" | "agents" | "tokens" | "runs";
  label: string;
}

export interface AgentSignal {
  id: string;
  title: string;
  value?: string;
  view: SignalView;
  facts?: SignalFact[];
  agent?: { id: string; name: string } | string;
  time?: string;
  icon?: ReactNode;
  color?: string;
  series?: number[];
  bars?: { label: string; value: number; tone?: Tone }[];
  render?: (signal: AgentSignal) => ReactNode;
}

export interface AgentObservabilityStackProps {
  signals: AgentSignal[];
  autoPlay?: boolean;
  interval?: number;
  label?: string;
  onChange?: (signal: AgentSignal, index: number) => void;
  className?: string;
}

const VIEW_COLORS: Record<SignalView, string> = {
  lanes: "var(--cf-accent)",
  trend: "var(--cf-accent)",
  crew: "var(--cf-purple, #7c3aed)",
  blocks: "var(--cf-danger)",
  limits: "var(--cf-warning)",
  health: "var(--cf-success)",
  columns: "var(--cf-teal, #0d9488)",
  custom: "var(--cf-accent)",
};

const FACT_GLYPH: Record<NonNullable<SignalFact["icon"]>, string> = {
  time: "◷",
  handoff: "⇄",
  alert: "!",
  agents: "◈",
  tokens: "◎",
  runs: "▶",
};

/** Rotating stack of compact live observability cards, one open at a time with keyboard stepping. */
export function AgentObservabilityStack({
  signals,
  autoPlay = true,
  interval = 4800,
  label = "Agent observability",
  onChange,
  className,
}: AgentObservabilityStackProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const reducedMotionRef = useRef(false);

  const safeIndex = signals.length > 0 ? Math.min(activeIndex, signals.length - 1) : 0;
  const active = signals[safeIndex];

  useEffect(() => {
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      reducedMotionRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
  }, []);

  useEffect(() => {
    if (!autoPlay || paused || signals.length <= 1 || reducedMotionRef.current) return;
    if (typeof document !== "undefined" && document.hidden) return;
    const ms = Math.max(2000, interval);
    const id = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % signals.length;
        const sig = signals[next];
        if (sig) onChange?.(sig, next);
        return next;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [autoPlay, paused, interval, signals, onChange]);

  const selectIndex = (next: number, announce: boolean) => {
    if (signals.length === 0) return;
    const clamped = ((next % signals.length) + signals.length) % signals.length;
    setActiveIndex(clamped);
    setHoverIdx(null);
    const sig = signals[clamped];
    if (sig) {
      if (announce) {
        setAnnouncement(`${sig.title}${sig.value ? `, ${sig.value}` : ""}`);
      }
      onChange?.(sig, clamped);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (signals.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      selectIndex(safeIndex + 1, true);
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      selectIndex(safeIndex - 1, true);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectIndex(0, true);
    } else if (event.key === "End") {
      event.preventDefault();
      selectIndex(signals.length - 1, true);
    }
  };

  const renderSignalChart = (sig: AgentSignal) => {
    if (sig.view === "custom" && sig.render) return sig.render(sig);
    const vals = sig.series && sig.series.length > 0 ? sig.series : [32, 48, 41, 64, 58, 76, 70, 88];
    const maxVal = Math.max(1, ...vals);
    const color = sig.color ?? VIEW_COLORS[sig.view];

    if (sig.view === "trend") {
      const pts = vals.map((v, i) => {
        const x = vals.length > 1 ? (i / (vals.length - 1)) * 220 : 110;
        const y = 48 - (v / maxVal) * 40;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });
      return (
        <svg className="cf-obs-svg" viewBox="0 0 220 54" aria-hidden="true">
          <polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={pts.join(" ")} />
          {vals.map((v, i) => {
            const x = vals.length > 1 ? (i / (vals.length - 1)) * 220 : 110;
            const y = 48 - (v / maxVal) * 40;
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={hoverIdx === i ? 4 : 2.5}
                fill={color}
                opacity={hoverIdx === null || hoverIdx === i ? 1 : 0.35}
                onPointerEnter={() => setHoverIdx(i)}
                onPointerLeave={() => setHoverIdx(null)}
              />
            );
          })}
        </svg>
      );
    }

    if (sig.view === "lanes" || sig.view === "crew") {
      const rows = sig.bars ?? [
        { label: "Lead", value: 78, tone: "accent" as const },
        { label: "Search", value: 54, tone: "success" as const },
        { label: "Verify", value: 38, tone: "warning" as const },
      ];
      return (
        <div className="cf-obs-lanes" aria-hidden="true">
          {rows.slice(0, 3).map((r, i) => (
            <div
              key={r.label}
              className="cf-obs-lane-row"
              data-dimmed={hoverIdx !== null && hoverIdx !== i ? "true" : undefined}
              onPointerEnter={() => setHoverIdx(i)}
              onPointerLeave={() => setHoverIdx(null)}
            >
              <span className="cf-obs-lane-bar" data-tone={r.tone ?? "accent"} style={{ width: `${Math.min(100, Math.max(12, r.value))}%`, background: color }} />
            </div>
          ))}
        </div>
      );
    }

    const items: NonNullable<AgentSignal["bars"]> = sig.bars ?? vals.map((v, i) => ({ label: `${i + 1}`, value: v }));
    const itemMax = Math.max(1, ...items.map((b) => b.value));
    return (
      <div className="cf-obs-bars" aria-hidden="true">
        {items.map((b, i) => (
          <span
            key={`${b.label}-${i}`}
            className="cf-obs-bar"
            data-tone={b.tone}
            data-dimmed={hoverIdx !== null && hoverIdx !== i ? "true" : undefined}
            style={{
              height: `${Math.max(18, Math.round((b.value / itemMax) * 100))}%`,
              background: b.tone ? undefined : color,
            }}
            onPointerEnter={() => setHoverIdx(i)}
            onPointerLeave={() => setHoverIdx(null)}
          />
        ))}
      </div>
    );
  };

  if (signals.length === 0) {
    return (
      <section className={cx("cf-card cf-card-body cf-obs-stack", className)} aria-label={label}>
        <p className="cf-muted">No active signals.</p>
      </section>
    );
  }

  return (
    <div
      className={cx("cf-obs-stack", className)}
      role="region"
      aria-label={label}
      aria-roledescription="signal stack"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="cf-sr-only" aria-live="polite">{announcement}</div>
      {signals.map((sig, idx) => {
        const isOpen = idx === safeIndex;
        const tileColor = sig.color ?? VIEW_COLORS[sig.view];
        const agentName = typeof sig.agent === "string" ? sig.agent : sig.agent?.name;
        const agentId = typeof sig.agent === "string" ? sig.agent : sig.agent?.id;

        if (!isOpen) {
          return (
            <button
              key={sig.id}
              type="button"
              tabIndex={-1}
              className="cf-card cf-obs-strip"
              onClick={() => selectIndex(idx, true)}
            >
              <span className="cf-obs-tile" aria-hidden="true">{sig.icon ?? "◈"}</span>
              <span className="cf-obs-strip-title">{sig.title}</span>
              {sig.value && <span className="cf-time">{sig.value}</span>}
            </button>
          );
        }

        return (
          <article key={sig.id} className="cf-card cf-obs-open" style={{ "--cf-obs-color": tileColor } as CSSProperties}>
            <header className="cf-obs-open-head">
              <span className="cf-obs-tile cf-obs-tile-active" aria-hidden="true">{sig.icon ?? "◈"}</span>
              <strong className="cf-obs-open-title">{sig.title}</strong>
              {sig.value && <span className="cf-obs-open-val">{sig.value}</span>}
            </header>
            <div className="cf-obs-viz">{renderSignalChart(sig)}</div>
            {(sig.facts?.length || agentName || sig.time) && (
              <footer className="cf-obs-foot">
                <div className="cf-obs-facts">
                  {sig.facts?.slice(0, 3).map((fact, fi) => (
                    <span key={fi} className="cf-obs-fact">
                      {fact.icon && <span aria-hidden="true">{FACT_GLYPH[fact.icon]}</span>}
                      <span>{fact.label}</span>
                    </span>
                  ))}
                </div>
                {(agentName || sig.time) && (
                  <span className="cf-obs-who">
                    {agentId && <ObsPixelMark seed={agentId} color={tileColor} size={14} />}
                    <span className="cf-time">{agentName ?? sig.time}</span>
                  </span>
                )}
              </footer>
            )}
          </article>
        );
      })}
      {active && <span className="cf-sr-only">Signal {safeIndex + 1} of {signals.length}: {active.title}</span>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DiffTimeline                                                        */
/* ------------------------------------------------------------------ */

export interface DiffEdit {
  id?: string;
  at: number;
  file: string;
  added: number;
  removed: number;
  diff?: string[];
}

export interface DiffTimelineProps {
  agent: { id: string; name: string };
  context?: string;
  edits: DiffEdit[];
  elapsed?: number;
  live?: boolean;
  duration?: number;
  maxRows?: number;
  className?: string;
}

/** Pull request edit-by-edit diff timeline with overlaid add/remove curves and per-file bars. */
export function DiffTimeline({
  agent,
  context,
  edits,
  elapsed,
  live = false,
  duration,
  maxRows = 7,
  className,
}: DiffTimelineProps) {
  const titleId = useId();
  const lastAt = edits.length > 0 ? Math.max(...edits.map((e) => e.at)) : 0;
  const effectiveElapsed = elapsed ?? lastAt;
  const effectiveDuration = duration ?? Math.max(60, Math.ceil(Math.max(lastAt, effectiveElapsed, 1) / 60) * 60);

  const visibleEdits = useMemo(
    () => edits.filter((e) => e.at <= effectiveElapsed).sort((a, b) => a.at - b.at),
    [edits, effectiveElapsed],
  );

  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hoveredFile, setHoveredFile] = useState<string | null>(null);

  const allMaxDelta = Math.max(1, ...edits.map((e) => Math.max(e.added, e.removed)));

  const fileRows = useMemo(() => {
    const byFile = new Map<string, { file: string; added: number; removed: number; lastAt: number }>();
    for (const e of visibleEdits) {
      const cur = byFile.get(e.file) ?? { file: e.file, added: 0, removed: 0, lastAt: e.at };
      cur.added += e.added;
      cur.removed += e.removed;
      cur.lastAt = Math.max(cur.lastAt, e.at);
      byFile.set(e.file, cur);
    }
    return [...byFile.values()];
  }, [visibleEdits]);

  const maxFileTotal = useMemo(() => {
    const totals = new Map<string, number>();
    for (const e of edits) {
      totals.set(e.file, (totals.get(e.file) ?? 0) + e.added + e.removed);
    }
    return Math.max(1, ...totals.values());
  }, [edits]);

  const totalAdded = visibleEdits.reduce((s, e) => s + e.added, 0);
  const totalRemoved = visibleEdits.reduce((s, e) => s + e.removed, 0);
  const activeEdit = selectedIdx !== null ? visibleEdits[selectedIdx] : undefined;
  const latestEdit = visibleEdits[visibleEdits.length - 1];

  const handleChartKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (visibleEdits.length === 0) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setSelectedIdx((prev) => (prev === null ? 0 : Math.min(visibleEdits.length - 1, prev + 1)));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSelectedIdx((prev) => (prev === null ? visibleEdits.length - 1 : Math.max(0, prev - 1)));
    } else if (event.key === "Home") {
      event.preventDefault();
      setSelectedIdx(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setSelectedIdx(visibleEdits.length - 1);
    } else if (event.key === "Escape") {
      setSelectedIdx(null);
    }
  };

  const w = 360;
  const h = 88;
  const padX = 10;
  const padY = 12;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const toX = (at: number) => padX + (effectiveDuration > 0 ? Math.min(1, Math.max(0, at / effectiveDuration)) * plotW : 0);
  const toY = (val: number) => padY + plotH - (val / allMaxDelta) * plotH;

  const addedPoints = visibleEdits.map((e) => `${toX(e.at).toFixed(1)},${toY(e.added).toFixed(1)}`).join(" ");
  const removedPoints = visibleEdits.map((e) => `${toX(e.at).toFixed(1)},${toY(e.removed).toFixed(1)}`).join(" ");

  return (
    <section className={cx("cf-card cf-diff-tl", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-diff-tl-who">
          <ObsPixelMark seed={agent.id} active={live} size={18} />
          <div className="cf-fold-text">
            <h3 id={titleId} className="cf-card-title">
              {agent.name}
              {context && <span className="cf-muted" style={{ fontWeight: 400 }}> · {context}</span>}
            </h3>
            <span className="cf-muted" role="status">
              {live && latestEdit ? `Editing ${latestEdit.file}` : `${fileRows.length} ${fileRows.length === 1 ? "file" : "files"} · ${visibleEdits.length} edits`}
            </span>
          </div>
        </div>
        <div className="cf-diff-tl-totals">
          <span className="cf-diff-add">+{formatCompactCount(totalAdded)}</span>
          <span className="cf-diff-rem">-{formatCompactCount(totalRemoved)}</span>
        </div>
      </header>

      <div className="cf-diff-tl-tray">
        <div
          className="cf-diff-tl-panel"
          role="group"
          tabIndex={0}
          aria-label={`Edit timeline, ${visibleEdits.length} edits`}
          onKeyDown={handleChartKeyDown}
        >
          <svg className="cf-diff-tl-svg" viewBox={`0 0 ${w} ${h}`}>
            <line x1={padX} y1={padY + plotH} x2={w - padX} y2={padY + plotH} stroke="var(--cf-line-hover)" strokeWidth="1" />
            {visibleEdits.length > 1 && (
              <>
                <polyline fill="none" stroke="var(--cf-success)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" points={addedPoints} />
                <polyline fill="none" stroke="var(--cf-danger)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" points={removedPoints} />
              </>
            )}
            {visibleEdits.map((e, i) => {
              const cxPos = toX(e.at);
              const isSelected = selectedIdx === i;
              const isFileMatch = hoveredFile === e.file;
              return (
                <g key={e.id ?? `${e.file}-${e.at}-${i}`}>
                  {(isSelected || isFileMatch) && (
                    <line x1={cxPos} y1={padY} x2={cxPos} y2={padY + plotH} stroke="var(--cf-accent)" strokeWidth="1" strokeDasharray="2 2" />
                  )}
                  <circle
                    cx={cxPos}
                    cy={toY(e.added)}
                    r={isSelected ? 4 : 2.5}
                    fill="var(--cf-success)"
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelectedIdx(isSelected ? null : i)}
                  />
                  <circle
                    cx={cxPos}
                    cy={toY(e.removed)}
                    r={isSelected ? 3.5 : 2}
                    fill="var(--cf-danger)"
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelectedIdx(isSelected ? null : i)}
                  />
                </g>
              );
            })}
          </svg>
          <div className="cf-diff-tl-axis">
            <span className="cf-time">0s</span>
            <span className="cf-diff-tl-legend">
              <span className="cf-diff-add">● Added</span>
              <span className="cf-diff-rem">● Removed</span>
            </span>
            <span className="cf-time">{formatDuration(effectiveDuration * 1000)}</span>
          </div>
          {activeEdit && (
            <div className="cf-diff-tl-detail" aria-live="polite">
              <div className="cf-diff-tl-detail-head">
                <strong className="cf-mono">{activeEdit.file}</strong>
                <span className="cf-time">{activeEdit.at}s · +{activeEdit.added} / -{activeEdit.removed}</span>
              </div>
              {activeEdit.diff && activeEdit.diff.length > 0 && (
                <pre className="cf-diff-tl-pre">{activeEdit.diff.join("\n")}</pre>
              )}
            </div>
          )}
        </div>

        <div className="cf-diff-tl-panel cf-diff-tl-files" style={{ maxHeight: maxRows * 34 }}>
          {fileRows.length === 0 ? (
            <p className="cf-muted" style={{ padding: "8px 12px" }}>Waiting for first edit…</p>
          ) : (
            <ul className="cf-diff-tl-list" aria-label="Edited files">
              {fileRows.map((row) => {
                const addW = Math.round((row.added / maxFileTotal) * 100);
                const remW = Math.round((row.removed / maxFileTotal) * 100);
                const isLatest = live && latestEdit?.file === row.file;
                return (
                  <li
                    key={row.file}
                    className="cf-diff-tl-row"
                    data-active={isLatest || hoveredFile === row.file || undefined}
                    onPointerEnter={() => setHoveredFile(row.file)}
                    onPointerLeave={() => setHoveredFile(null)}
                  >
                    <span className="cf-mono cf-diff-tl-file">{row.file}</span>
                    <span className="cf-diff-tl-bar" aria-hidden="true">
                      <span className="cf-diff-tl-bar-add" style={{ width: `${addW}%` }} />
                      <span className="cf-diff-tl-bar-rem" style={{ width: `${remW}%` }} />
                    </span>
                    <span className="cf-diff-tl-counts">
                      <span className="cf-diff-add">+{formatCompactCount(row.added)}</span>
                      <span className="cf-diff-rem">-{formatCompactCount(row.removed)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* TokenFlow                                                           */
/* ------------------------------------------------------------------ */

export interface TokenSourceApp {
  name: string;
  path?: string;
  icon?: ReactNode;
  color?: string;
  tile?: string;
}

export interface TokenSource {
  id: string;
  label: string;
  kind?: "system" | "user" | "agent" | "tool" | "file" | "memory";
  color?: string;
  avatar?: string;
  apps?: TokenSourceApp[];
  total?: number;
  file?: string;
}

export interface TokenModel {
  id: string;
  label: string;
  logo?: ReactNode;
  price?: number;
  color?: string;
}

export interface TokenOutcome {
  id: string;
  label: string;
  tone?: "delivered" | "retried" | "wasted";
  color?: string;
}

export interface TokenLink {
  from: string;
  to: string;
  tokens: number;
  cost?: number;
}

export interface TokenFlowProps {
  sources: TokenSource[];
  models: TokenModel[];
  outcomes: TokenOutcome[];
  links: TokenLink[];
  previous?: { tokens?: number; cost?: number };
  unit?: "tokens" | "cost";
  defaultUnit?: "tokens" | "cost";
  onUnitChange?: (unit: "tokens" | "cost") => void;
  streaming?: boolean;
  title?: string;
  height?: number;
  className?: string;
}

const SOURCE_GLYPH: Record<NonNullable<TokenSource["kind"]>, string> = {
  system: "⚙",
  user: "☺",
  agent: "◈",
  tool: "⌘",
  file: "▤",
  memory: "◎",
};

const OUTCOME_COLORS: Record<NonNullable<TokenOutcome["tone"]>, string> = {
  delivered: "var(--cf-success)",
  retried: "var(--cf-warning)",
  wasted: "var(--cf-danger)",
};

const OUTCOME_GLYPH: Record<NonNullable<TokenOutcome["tone"]>, string> = {
  delivered: "✓",
  retried: "↻",
  wasted: "✕",
};

/** Three-column Sankey token and cost flow from context sources through models to outcomes. */
export function TokenFlow({
  sources,
  models,
  outcomes,
  links,
  previous,
  unit,
  defaultUnit = "tokens",
  onUnitChange,
  streaming = false,
  title = "Token flow",
  height = 400,
  className,
}: TokenFlowProps) {
  const titleId = useId();
  const [activeUnit, setActiveUnit] = useControlled(unit, defaultUnit, onUnitChange);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const validSourceIds = useMemo(() => new Set(sources.map((s) => s.id)), [sources]);
  const validModelIds = useMemo(() => new Set(models.map((m) => m.id)), [models]);
  const validOutcomeIds = useMemo(() => new Set(outcomes.map((o) => o.id)), [outcomes]);

  const modelPrice = useMemo(() => new Map(models.map((m) => [m.id, m.price ?? 0])), [models]);

  const mergedLinks = useMemo(() => {
    const map = new Map<string, TokenLink>();
    for (const l of links) {
      const isLeft = validSourceIds.has(l.from) && validModelIds.has(l.to);
      const isRight = validModelIds.has(l.from) && validOutcomeIds.has(l.to);
      if (!isLeft && !isRight) continue;
      const key = `${l.from}→${l.to}`;
      const modelId = isLeft ? l.to : l.from;
      const derivedCost = l.cost ?? (l.tokens / 1_000_000) * (modelPrice.get(modelId) ?? 0);
      const prev = map.get(key);
      if (prev) {
        prev.tokens += l.tokens;
        prev.cost = (prev.cost ?? 0) + derivedCost;
      } else {
        map.set(key, { from: l.from, to: l.to, tokens: l.tokens, cost: derivedCost });
      }
    }
    return [...map.values()];
  }, [links, validSourceIds, validModelIds, validOutcomeIds, modelPrice]);

  const stats = useMemo(() => {
    const tokensById = new Map<string, number>();
    const costById = new Map<string, number>();
    const add = (id: string, tokens: number, cost: number) => {
      tokensById.set(id, (tokensById.get(id) ?? 0) + tokens);
      costById.set(id, (costById.get(id) ?? 0) + cost);
    };
    let totalTokens = 0;
    let totalCost = 0;
    for (const l of mergedLinks) {
      const cost = l.cost ?? 0;
      if (validSourceIds.has(l.from)) {
        add(l.from, l.tokens, cost);
        add(l.to, l.tokens, cost);
        totalTokens += l.tokens;
        totalCost += cost;
      } else {
        add(l.to, l.tokens, cost);
      }
    }
    return { tokensById, costById, totalTokens: totalTokens || 1, totalCost: totalCost || 0.0001 };
  }, [mergedLinks, validSourceIds]);

  const focusId = openId ?? hoveredId;

  const connectedSet = useMemo(() => {
    if (!focusId) return null;
    const set = new Set<string>([focusId]);
    for (const l of mergedLinks) {
      if (l.from === focusId || l.to === focusId) {
        set.add(l.from);
        set.add(l.to);
      }
    }
    if (validSourceIds.has(focusId)) {
      const midIds = new Set(mergedLinks.filter((l) => l.from === focusId).map((l) => l.to));
      for (const l of mergedLinks) if (midIds.has(l.from)) set.add(l.to);
    } else if (validOutcomeIds.has(focusId)) {
      const midIds = new Set(mergedLinks.filter((l) => l.to === focusId).map((l) => l.from));
      for (const l of mergedLinks) if (midIds.has(l.to)) set.add(l.from);
    }
    return set;
  }, [focusId, mergedLinks, validSourceIds, validOutcomeIds]);

  const prevVal = activeUnit === "tokens" ? previous?.tokens : previous?.cost;
  const curVal = activeUnit === "tokens" ? stats.totalTokens : stats.totalCost;
  const deltaPct = prevVal && prevVal > 0 ? Math.round(((curVal - prevVal) / prevVal) * 100) : null;

  const cols = useMemo(() => [sources.map((s) => s.id), models.map((m) => m.id), outcomes.map((o) => o.id)], [sources, models, outcomes]);

  const handleCardKeyDown = (colIdx: number, rowIdx: number, event: KeyboardEvent<HTMLButtonElement>) => {
    const col = cols[colIdx] ?? [];
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = col[(rowIdx + 1) % col.length];
      if (next) cardRefs.current[next]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const next = col[(rowIdx - 1 + col.length) % col.length];
      if (next) cardRefs.current[next]?.focus();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      const nextCol = cols[Math.min(2, colIdx + 1)] ?? [];
      const target = nextCol[Math.min(rowIdx, nextCol.length - 1)];
      if (target) cardRefs.current[target]?.focus();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      const prevCol = cols[Math.max(0, colIdx - 1)] ?? [];
      const target = prevCol[Math.min(rowIdx, prevCol.length - 1)];
      if (target) cardRefs.current[target]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      const first = cols[0]?.[0];
      if (first) cardRefs.current[first]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      const lastCol = cols[2] ?? [];
      const last = lastCol[lastCol.length - 1];
      if (last) cardRefs.current[last]?.focus();
    } else if (event.key === "Escape") {
      setOpenId(null);
      setHoveredId(null);
    }
  };

  const maxColCount = Math.max(sources.length, models.length, outcomes.length);
  const effectiveHeight = Math.max(height, maxColCount > 7 ? maxColCount * 42 : height);

  const posMap = useMemo(() => {
    const map = new Map<string, { col: number; y: number }>();
    const layoutCol = (ids: string[], col: number) => {
      ids.forEach((id, idx) => {
        const y = ((idx + 0.5) / Math.max(1, ids.length)) * 100;
        map.set(id, { col, y });
      });
    };
    layoutCol(cols[0] ?? [], 0);
    layoutCol(cols[1] ?? [], 1);
    layoutCol(cols[2] ?? [], 2);
    return map;
  }, [cols]);

  const maxLinkVal = Math.max(
    1,
    ...mergedLinks.map((l) => (activeUnit === "tokens" ? l.tokens : l.cost ?? 0)),
  );

  const labelForId = (id: string) =>
    sources.find((s) => s.id === id)?.label ?? models.find((m) => m.id === id)?.label ?? outcomes.find((o) => o.id === id)?.label ?? id;

  const openDetails = openId
    ? {
        id: openId,
        label: labelForId(openId),
        tokens: stats.tokensById.get(openId) ?? 0,
        cost: stats.costById.get(openId) ?? 0,
        model: models.find((m) => m.id === openId),
        incoming: mergedLinks.filter((l) => l.to === openId),
        outgoing: mergedLinks.filter((l) => l.from === openId),
      }
    : null;

  return (
    <section className={cx("cf-card cf-tflow", streaming && "cf-tflow-streaming", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-fold-text">
          <div className="cf-int-head">
            <h3 id={titleId} className="cf-card-title">{title}</h3>
            {deltaPct !== null && (
              <Badge tone={deltaPct <= 0 ? "success" : "danger"}>
                {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`} vs last run
              </Badge>
            )}
          </div>
          <span className="cf-time">
            {activeUnit === "tokens" ? `${formatCompactCount(stats.totalTokens)} tokens` : formatCompactUsd(stats.totalCost)}
          </span>
        </div>
        <div className="cf-seg" role="radiogroup" aria-label="Display unit">
          {(["tokens", "cost"] as const).map((u) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={activeUnit === u}
              className="cf-seg-btn"
              onClick={() => setActiveUnit(u)}
            >
              {u === "tokens" ? "Tokens" : "Cost"}
            </button>
          ))}
        </div>
      </header>

      <div className="cf-card-body">
        <div className="cf-tflow-stage" style={{ minHeight: effectiveHeight }}>
          <svg className="cf-tflow-svg" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
            {mergedLinks.map((l) => {
              const p1 = posMap.get(l.from);
              const p2 = posMap.get(l.to);
              if (!p1 || !p2) return null;
              const x1 = p1.col === 0 ? 175 : 395;
              const x2 = p2.col === 1 ? 205 : 425;
              const cxMid = (x1 + x2) / 2;
              const val = activeUnit === "tokens" ? l.tokens : l.cost ?? 0;
              const strokeW = Math.max(1.5, (val / maxLinkVal) * 14);
              const active = !connectedSet || (connectedSet.has(l.from) && connectedSet.has(l.to));
              const srcColor = sources.find((s) => s.id === l.from)?.color ?? models.find((m) => m.id === l.from)?.color;
              const outcomeNode = outcomes.find((o) => o.id === l.to);
              const dstColor = outcomeNode?.color ?? (outcomeNode?.tone ? OUTCOME_COLORS[outcomeNode.tone] : undefined);
              return (
                <path
                  key={`${l.from}-${l.to}`}
                  d={`M ${x1} ${p1.y} C ${cxMid} ${p1.y}, ${cxMid} ${p2.y}, ${x2} ${p2.y}`}
                  fill="none"
                  stroke={dstColor ?? srcColor ?? "var(--cf-accent)"}
                  strokeWidth={strokeW}
                  strokeOpacity={active ? 0.34 : 0.08}
                  className="cf-tflow-band"
                />
              );
            })}
          </svg>

          <div className="cf-tflow-cols" data-compact-rows={maxColCount > 7 ? "true" : undefined}>
            <div className="cf-tflow-col">
              {sources.map((src, idx) => {
                const tok = stats.tokensById.get(src.id) ?? 0;
                const cost = stats.costById.get(src.id) ?? 0;
                const share = Math.round((tok / stats.totalTokens) * 100);
                const outLinks = mergedLinks.filter((l) => l.from === src.id).map((l) => `${labelForId(l.to)} ${formatCompactCount(l.tokens)}`).join(", ");
                const dimmed = connectedSet && !connectedSet.has(src.id);
                return (
                  <button
                    key={src.id}
                    ref={(el) => { cardRefs.current[src.id] = el; }}
                    type="button"
                    aria-expanded={openId === src.id}
                    aria-label={`${src.label}, ${formatCompactCount(tok)} tokens, ${formatCompactUsd(cost)}, ${share}% of all${outLinks ? ` – to ${outLinks}` : ""}`}
                    className="cf-tflow-card"
                    data-dimmed={dimmed ? "true" : undefined}
                    data-active={openId === src.id ? "true" : undefined}
                    style={{ "--cf-tflow-color": src.color ?? "var(--cf-accent)" } as CSSProperties}
                    onClick={() => setOpenId(openId === src.id ? null : src.id)}
                    onPointerEnter={() => setHoveredId(src.id)}
                    onPointerLeave={() => setHoveredId(null)}
                    onKeyDown={(e) => handleCardKeyDown(0, idx, e)}
                  >
                    <span className="cf-tflow-ico" aria-hidden="true">{src.kind ? SOURCE_GLYPH[src.kind] : "•"}</span>
                    <span className="cf-tflow-name">{src.label}</span>
                    <span className="cf-time">{activeUnit === "tokens" ? formatCompactCount(tok) : formatCompactUsd(cost)}</span>
                  </button>
                );
              })}
            </div>

            <div className="cf-tflow-col">
              {models.map((m, idx) => {
                const tok = stats.tokensById.get(m.id) ?? 0;
                const cost = stats.costById.get(m.id) ?? 0;
                const share = Math.round((tok / stats.totalTokens) * 100);
                const dimmed = connectedSet && !connectedSet.has(m.id);
                return (
                  <button
                    key={m.id}
                    ref={(el) => { cardRefs.current[m.id] = el; }}
                    type="button"
                    aria-expanded={openId === m.id}
                    aria-label={`${m.label}, ${formatCompactCount(tok)} tokens, ${formatCompactUsd(cost)}, ${share}% of all${m.price !== undefined ? `, $${(m.price / 1000).toFixed(4)} per 1K` : ""}`}
                    className="cf-tflow-card"
                    data-dimmed={dimmed ? "true" : undefined}
                    data-active={openId === m.id ? "true" : undefined}
                    style={{ "--cf-tflow-color": m.color ?? "var(--cf-ink-muted)" } as CSSProperties}
                    onClick={() => setOpenId(openId === m.id ? null : m.id)}
                    onPointerEnter={() => setHoveredId(m.id)}
                    onPointerLeave={() => setHoveredId(null)}
                    onKeyDown={(e) => handleCardKeyDown(1, idx, e)}
                  >
                    <span className="cf-tflow-ico" aria-hidden="true">{m.logo ?? m.label[0]}</span>
                    <span className="cf-tflow-name">{m.label}</span>
                    <span className="cf-time">{activeUnit === "tokens" ? formatCompactCount(tok) : formatCompactUsd(cost)}</span>
                  </button>
                );
              })}
            </div>

            <div className="cf-tflow-col">
              {outcomes.map((out, idx) => {
                const tok = stats.tokensById.get(out.id) ?? 0;
                const cost = stats.costById.get(out.id) ?? 0;
                const share = Math.round((tok / stats.totalTokens) * 100);
                const dimmed = connectedSet && !connectedSet.has(out.id);
                const color = out.color ?? (out.tone ? OUTCOME_COLORS[out.tone] : "var(--cf-accent)");
                return (
                  <button
                    key={out.id}
                    ref={(el) => { cardRefs.current[out.id] = el; }}
                    type="button"
                    aria-expanded={openId === out.id}
                    aria-label={`${out.label}, ${formatCompactCount(tok)} tokens, ${formatCompactUsd(cost)}, ${share}% of all`}
                    className="cf-tflow-card"
                    data-dimmed={dimmed ? "true" : undefined}
                    data-active={openId === out.id ? "true" : undefined}
                    style={{ "--cf-tflow-color": color } as CSSProperties}
                    onClick={() => setOpenId(openId === out.id ? null : out.id)}
                    onPointerEnter={() => setHoveredId(out.id)}
                    onPointerLeave={() => setHoveredId(null)}
                    onKeyDown={(e) => handleCardKeyDown(2, idx, e)}
                  >
                    <span className="cf-tflow-ico" aria-hidden="true">{out.tone ? OUTCOME_GLYPH[out.tone] : "•"}</span>
                    <span className="cf-tflow-name">{out.label}</span>
                    <span className="cf-time">{activeUnit === "tokens" ? formatCompactCount(tok) : formatCompactUsd(cost)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {openDetails && (
          <div className="cf-tflow-dialog" role="dialog" aria-label={openDetails.label}>
            <div className="cf-tflow-dialog-head">
              <strong>{openDetails.label}</strong>
              <span className="cf-time">
                {formatCompactCount(openDetails.tokens)} tokens · {formatCompactUsd(openDetails.cost)}
                {openDetails.model?.price !== undefined && ` · $${(openDetails.model.price / 1000).toFixed(4)}/1K`}
              </span>
              <Button size="sm" variant="ghost" onClick={() => setOpenId(null)}>Close</Button>
            </div>
            <div className="cf-tflow-dialog-lists">
              {openDetails.incoming.length > 0 && (
                <div>
                  <span className="cf-muted">From: </span>
                  <span>{openDetails.incoming.map((l) => `${labelForId(l.from)} (${formatCompactCount(l.tokens)})`).join(", ")}</span>
                </div>
              )}
              {openDetails.outgoing.length > 0 && (
                <div>
                  <span className="cf-muted">To: </span>
                  <span>{openDetails.outgoing.map((l) => `${labelForId(l.to)} (${formatCompactCount(l.tokens)})`).join(", ")}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
