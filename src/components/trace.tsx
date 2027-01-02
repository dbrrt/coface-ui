"use client";
import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useNow } from "../lib/hooks.js";
import { ChevronRightIcon, CopyIcon } from "../lib/icons.js";
import { formatDuration, statusLabel, statusTone, type RunStatus } from "../lib/run.js";
import { flameLevels, traceEnd, traceRows, type TraceSpan } from "../lib/trace.js";
import { Button, IconButton } from "./actions.js";
import { SegmentedControl } from "./navigation.js";
import { Avatar, Badge, EmptyState } from "./status.js";

export interface TraceProps {
  title?: string;
  spans: TraceSpan[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

export interface TraceWaterfallProps extends TraceProps {
  /** Makes the names buttons. */
  onSelect?: (span: TraceSpan) => void;
  /** Alias for `onSelect`. */
  onSelectSpan?: (span: TraceSpan) => void;
  selectedId?: string;
  /** Alias for `selectedId`. */
  selectedSpanId?: string;
  searchable?: boolean;
  minDurationMs?: number;
  showCriticalPath?: boolean;
}

const percent = (value: number) => `${value * 100}%`;

function computeCriticalPath(spans: TraceSpan[], end: number): Set<string> {
  if (spans.length === 0) return new Set();
  const byId = new Map(spans.map((s) => [s.id, s]));
  const latest = spans.reduce((best, s) => ((s.endMs ?? end) > (best.endMs ?? end) ? s : best), spans[0]!);
  const critical = new Set<string>();
  let cur: TraceSpan | undefined = latest;
  while (cur && !critical.has(cur.id)) {
    critical.add(cur.id);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return critical;
}

/** Every step of a run on one time axis, nested under what started it. */
export function TraceWaterfall({
  title = "Trace",
  spans,
  onSelect,
  onSelectSpan,
  selectedId,
  selectedSpanId,
  searchable = false,
  minDurationMs,
  showCriticalPath = false,
  headingLevel = 3,
  className,
}: TraceWaterfallProps) {
  const [folded, setFolded] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const end = traceEnd(spans);
  const selectHandler = onSelect ?? onSelectSpan;
  const activeId = selectedId ?? selectedSpanId;
  const criticalSet = useMemo(() => (showCriticalPath ? computeCriticalPath(spans, end) : new Set<string>()), [spans, end, showCriticalPath]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return traceRows(spans, folded).filter(({ span }) => {
      const dur = (span.endMs ?? end) - span.startMs;
      if (minDurationMs !== undefined && dur < minDurationMs) return false;
      if (q && !span.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [spans, folded, query, minDurationMs, end]);

  return (
    <section className={cx("cf-card cf-trace", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-fold-actions">
          {searchable && (
            <div className="cf-input cf-trace-search">
              <input
                type="search"
                aria-label="Filter trace spans"
                placeholder="Filter spans…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          )}
          {showCriticalPath && spans.length > 0 && <Badge tone="warning">Critical path</Badge>}
          {spans.length > 0 && <span className="cf-time">{formatDuration(end)}</span>}
        </div>
      </header>
      {spans.length === 0 ? <div className="cf-card-body"><EmptyState title="Nothing recorded" /></div> : rows.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No matching spans" /></div>
      ) : (
        <ul aria-labelledby={titleId}>
          {rows.map(({ span, depth, children }) => {
            const status = span.status ?? (span.endMs === undefined ? "running" : "done");
            const open = !folded.includes(span.id);
            const stop = span.endMs ?? end;
            const isCritical = criticalSet.has(span.id);
            return (
              <li
                key={span.id}
                data-tone={statusTone[status]}
                data-critical={isCritical || undefined}
                aria-current={span.id === activeId || undefined}
              >
                <span className="cf-trace-name" style={{ paddingLeft: Math.min(depth, 8) * 14 }}>
                  {children > 0 ? (
                    <IconButton
                      size="sm" tooltip={false} aria-expanded={open} label={`Steps under ${span.name}`} icon={<ChevronRightIcon />}
                      onClick={() => setFolded(open ? [...folded, span.id] : folded.filter((id) => id !== span.id))}
                    />
                  ) : <span className="cf-trace-indent" />}
                  {selectHandler ? <button type="button" onClick={() => selectHandler(span)}>{span.name}</button> : <span>{span.name}</span>}
                  <span className="cf-sr-only">
                    , {statusLabel[status]}, starts at {formatDuration(span.startMs)}{isCritical ? ", on critical path" : ""}
                  </span>
                </span>
                <span className="cf-trace-track" aria-hidden="true">
                  <span
                    data-live={status === "running" || undefined}
                    data-critical={isCritical || undefined}
                    style={{ left: percent(span.startMs / end), width: percent(Math.max(0, stop - span.startMs) / end) }}
                  />
                </span>
                <span className="cf-time">{formatDuration(stop - span.startMs)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export interface FlameGraphNode {
  id: string;
  name?: string;
  label?: string;
  durationMs?: number;
  value?: number;
  status?: RunStatus;
  children?: FlameGraphNode[];
}

export interface FlameGraphProps {
  title?: string;
  spans?: TraceSpan[];
  root?: FlameGraphNode;
  zoomId?: string | null;
  defaultZoomId?: string | null;
  onZoomChange?: (id: string | null) => void;
  search?: string | boolean;
  colorBy?: "status" | "depth" | "name";
  unit?: "ms" | "tokens" | "bytes" | (string & {});
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function flattenFlameTree(root: FlameGraphNode): TraceSpan[] {
  const out: TraceSpan[] = [];
  const visit = (node: FlameGraphNode, startMs: number, parentId?: string): number => {
    const childList = node.children ?? [];
    let cursor = startMs;
    const ownVal = node.durationMs ?? node.value;
    const spanId = node.id;
    const entry: TraceSpan = {
      id: spanId,
      parentId,
      name: node.name ?? node.label ?? node.id,
      startMs,
      status: node.status,
    };
    out.push(entry);
    for (const child of childList) {
      cursor = visit(child, cursor, spanId);
    }
    const endMs = ownVal !== undefined ? Math.max(startMs + ownVal, cursor) : Math.max(cursor, startMs + 1);
    entry.endMs = endMs;
    return endMs;
  };
  visit(root, 0);
  return out;
}

const FLAME_TONES = ["accent", "success", "warning", "neutral"] as const;

function hashTone(text: string): (typeof FLAME_TONES)[number] {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return FLAME_TONES[Math.abs(h) % FLAME_TONES.length]!;
}

/** Where the time went: wide is slow. Press a step to fill the width with it. */
export function FlameGraph({
  title = "Time by step",
  spans: spansProp,
  root,
  zoomId: controlledZoomId,
  defaultZoomId = null,
  onZoomChange,
  search,
  colorBy = "status",
  unit = "ms",
  headingLevel = 3,
  className,
}: FlameGraphProps) {
  const [zoomId, setZoomId] = useControlled<string | null>(controlledZoomId, defaultZoomId, onZoomChange);
  const [internalQuery, setInternalQuery] = useState("");
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const spans = useMemo(() => {
    if (spansProp) return spansProp;
    if (root) return flattenFlameTree(root);
    return [];
  }, [spansProp, root]);

  const formatUnit = (val: number) => {
    if (!unit || unit === "ms") return formatDuration(val);
    if (unit === "bytes") return formatBytes(val);
    return `${val.toLocaleString()} ${unit}`;
  };

  const end = traceEnd(spans);
  const zoom = spans.find((span) => span.id === zoomId);
  const from = zoom?.startMs ?? 0;
  const to = zoom ? Math.max(zoom.endMs ?? end, from + 1) : end;
  const levels = flameLevels(spans);
  const shown = traceRows(spans).filter(({ span }) => span === zoom || (span.startMs < to && (span.endMs ?? end) > from));
  const activeQuery = (typeof search === "string" ? search : search ? internalQuery : "").trim().toLowerCase();

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-fold-actions">
          {search === true && (
            <div className="cf-input cf-trace-search">
              <input
                type="search"
                aria-label="Search flame frames"
                placeholder="Search frames…"
                value={internalQuery}
                onChange={(e) => setInternalQuery(e.target.value)}
              />
            </div>
          )}
          <span className="cf-muted" role="status">{zoom ? zoom.name : "Whole run"}, {formatUnit(to - from)}</span>
          <Button size="sm" disabled={!zoom} onClick={() => setZoomId(null)}>Whole run</Button>
        </div>
      </header>
      {spans.length === 0 ? <div className="cf-card-body"><EmptyState title="Nothing recorded" /></div> : (
        <ul className="cf-flame" aria-labelledby={titleId} style={{ height: (Math.max(0, ...levels.values()) + 1) * 26 }}>
          {shown.map(({ span }) => {
            const left = Math.max(span.startMs, from);
            const right = Math.min(span.endMs ?? end, to);
            const status = span.status ?? (span.endMs === undefined ? "running" : "done");
            const level = levels.get(span.id) ?? 0;
            const text = `${span.name}, ${formatUnit((span.endMs ?? end) - span.startMs)}`;
            const matches = activeQuery ? span.name.toLowerCase().includes(activeQuery) : false;
            const dimmed = Boolean(activeQuery && !matches);
            const tone = status === "failed"
              ? "danger"
              : colorBy === "depth"
                ? FLAME_TONES[level % FLAME_TONES.length]
                : colorBy === "name"
                  ? hashTone(span.name)
                  : status === "running"
                    ? "warning"
                    : "accent";
            return (
              <li key={span.id} style={{ top: level * 26, left: percent((left - from) / (to - from)), width: percent((right - left) / (to - from)) }}>
                <button
                  type="button"
                  title={text}
                  aria-label={status === "failed" ? `${text}, failed` : text}
                  aria-pressed={span.id === zoomId}
                  data-tone={tone}
                  data-match={matches || undefined}
                  data-dim={dimmed || undefined}
                  onClick={() => setZoomId(span.id === zoomId ? null : span.id)}
                >
                  {span.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export interface NetworkAttempt {
  start: number;
  duration: number;
  code?: number | string;
  error?: string;
}

export interface NetworkAgent {
  id: string;
  name: string;
  color?: string;
}

export interface NetworkCall {
  id: string;
  name: string;
  detail?: string;
  kind: "llm" | "tool";
  status: "queued" | "running" | "done" | "failed";
  agent: string;
  start: number;
  end?: number;
  phases?: { queued?: number; waiting?: number };
  tokensIn?: number;
  tokensOut?: number;
  bytes?: number;
  code?: number | string;
  icon?: ReactNode;
  request?: unknown;
  response?: unknown;
  error?: string;
  retries?: NetworkAttempt[];
}

export interface ToolCallsNetworkProps {
  calls: NetworkCall[];
  agents?: NetworkAgent[];
  now?: number;
  startedAt?: number;
  live?: boolean;
  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null, call?: NetworkCall) => void;
  rows?: number;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function formatCompactCount(n: number): string {
  if (n >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatPayload(value: unknown): string {
  if (value === undefined) return "";
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

const AGENT_PALETTE = ["var(--cf-accent)", "#7c3aed", "#0d9488", "#d97706", "#64748b", "#16a34a"];

/** DevTools-style waterfall of every LLM and tool call in an agent run. */
export function ToolCallsNetwork({
  calls,
  agents = [],
  now: fixedNow,
  startedAt,
  live: liveProp,
  openId: controlledOpenId,
  defaultOpenId = null,
  onOpenChange,
  rows = 12,
  title = "Tool calls network",
  headingLevel = 3,
  className,
}: ToolCallsNetworkProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const hasActive = calls.some((c) => c.status === "queued" || c.status === "running");
  const isLive = liveProp ?? hasActive;
  const liveClock = useNow(fixedNow === undefined && isLive, 500);
  const currentNow = fixedNow ?? (startedAt !== undefined && liveClock !== null ? Math.max(0, liveClock - startedAt) : Math.max(1000, ...calls.map((c) => c.end ?? c.start + 500)));

  const [kindFilter, setKindFilter] = useState<"all" | "llm" | "tool" | "failed">("all");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"start" | "duration" | "status">("start");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [focusId, setFocusId] = useState<string | null>(calls[0]?.id ?? null);
  const [detailTab, setDetailTab] = useState<"request" | "response" | "retries">("request");
  const [showFullBody, setShowFullBody] = useState<Record<string, boolean>>({});
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [openId, setOpenIdState] = useControlled<string | null>(
    controlledOpenId,
    defaultOpenId,
    (next) => onOpenChange?.(next, calls.find((c) => c.id === next)),
  );

  const agentMap = useMemo(() => {
    const map = new Map<string, { name: string; color: string }>();
    agents.forEach((a, i) => map.set(a.id, { name: a.name, color: a.color ?? AGENT_PALETTE[i % AGENT_PALETTE.length]! }));
    return map;
  }, [agents]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return calls
      .filter((c) => {
        if (kindFilter === "llm" && c.kind !== "llm") return false;
        if (kindFilter === "tool" && c.kind !== "tool") return false;
        if (kindFilter === "failed" && c.status !== "failed") return false;
        if (q) {
          const ag = agentMap.get(c.agent)?.name ?? c.agent;
          return `${c.name} ${c.detail ?? ""} ${ag} ${c.code ?? ""}`.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        const durA = (a.end ?? currentNow) - a.start;
        const durB = (b.end ?? currentNow) - b.start;
        const cmp = sortBy === "duration" ? durA - durB : sortBy === "status" ? a.status.localeCompare(b.status) : a.start - b.start;
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [calls, kindFilter, query, sortBy, sortDir, currentNow, agentMap]);

  const maxEnd = Math.max(currentNow, ...calls.map((c) => c.end ?? currentNow), 1);
  const winStart = isLive && maxEnd > 36_000 ? maxEnd - 36_000 : 0;
  const winSpan = Math.max(1, maxEnd - winStart);

  const selectedCall = calls.find((c) => c.id === openId) ?? null;

  const toggleSort = (col: "start" | "duration" | "status") => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir(col === "duration" ? "desc" : "asc");
    }
  };

  const activeFocus = focusId && filtered.some((c) => c.id === focusId) ? focusId : filtered[0]?.id ?? null;

  const onRowKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End" || e.key === "PageDown" || e.key === "PageUp") {
      e.preventDefault();
      let nextIdx = index;
      if (e.key === "ArrowDown") nextIdx = Math.min(filtered.length - 1, index + 1);
      if (e.key === "ArrowUp") nextIdx = Math.max(0, index - 1);
      if (e.key === "PageDown") nextIdx = Math.min(filtered.length - 1, index + 5);
      if (e.key === "PageUp") nextIdx = Math.max(0, index - 5);
      if (e.key === "Home") nextIdx = 0;
      if (e.key === "End") nextIdx = filtered.length - 1;
      const target = filtered[nextIdx];
      if (target) {
        setFocusId(target.id);
        rowRefs.current[target.id]?.focus();
        if (openId !== null) setOpenIdState(target.id);
      }
    } else if (e.key === "Escape" && openId !== null) {
      e.preventDefault();
      setOpenIdState(null);
    }
  };

  const copyPayload = async (key: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Clipboard unavailable in test/SSR environments.
    }
    setCopiedBlock(key);
    setTimeout(() => setCopiedBlock((prev) => (prev === key ? null : prev)), 1500);
  };

  const totalTokens = calls.reduce((sum, c) => sum + (c.tokensIn ?? 0) + (c.tokensOut ?? 0), 0);
  const failedCount = calls.filter((c) => c.status === "failed").length;

  return (
    <section className={cx("cf-card cf-net", className)} aria-labelledby={titleId}>
      <header className="cf-card-head cf-net-head">
        <div className="cf-int-head">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {isLive && <Badge tone="accent" dot="live">Live</Badge>}
        </div>
        <div className="cf-net-controls">
          <SegmentedControl
            aria-label="Filter calls"
            value={kindFilter}
            onChange={(v) => setKindFilter(v as typeof kindFilter)}
            options={[
              { value: "all", label: `All (${calls.length})` },
              { value: "llm", label: "LLM" },
              { value: "tool", label: "Tools" },
              { value: "failed", label: `Failed (${failedCount})` },
            ]}
          />
          <input
            type="search"
            className="cf-input cf-net-search"
            placeholder="Filter calls…"
            aria-label="Filter calls"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </header>

      <div className="cf-net-body" data-open={selectedCall ? "true" : undefined}>
        <div className="cf-net-grid-wrap">
          <div className="cf-net-cols" role="group" aria-label="Sort calls">
            <button type="button" className="cf-net-col" aria-pressed={sortBy === "start"} onClick={() => toggleSort("start")}>
              Call{sortBy === "start" && <span className="cf-sr-only">, {sortDir === "asc" ? "ascending" : "descending"}</span>}
            </button>
            <span className="cf-net-col cf-net-col-agent">Agent</span>
            <button type="button" className="cf-net-col" aria-pressed={sortBy === "status"} onClick={() => toggleSort("status")}>
              Status{sortBy === "status" && <span className="cf-sr-only">, {sortDir === "asc" ? "ascending" : "descending"}</span>}
            </button>
            <button type="button" className="cf-net-col" aria-pressed={sortBy === "duration"} onClick={() => toggleSort("duration")}>
              Waterfall{sortBy === "duration" && <span className="cf-sr-only">, {sortDir === "asc" ? "ascending" : "descending"}</span>}
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="cf-card-body"><EmptyState title="No matching calls" /></div>
          ) : (
            <div
              role="treegrid"
              aria-labelledby={titleId}
              className="cf-net-list"
              style={{ maxHeight: rows * 34 }}
            >
              {filtered.map((call, idx) => {
                const dur = Math.max(0, (call.end ?? currentNow) - call.start);
                const leftPct = Math.max(0, Math.min(100, ((call.start - winStart) / winSpan) * 100));
                const widthPct = Math.max(1.5, Math.min(100 - leftPct, (dur / winSpan) * 100));
                const qPct = call.phases?.queued && dur > 0 ? Math.min(100, (call.phases.queued / dur) * 100) : 0;
                const wPct = call.phases?.waiting && dur > 0 ? Math.min(100 - qPct, (call.phases.waiting / dur) * 100) : 0;
                const ag = agentMap.get(call.agent) ?? { name: call.agent, color: "var(--cf-accent)" };
                const statusWord = call.status === "failed" ? `Failed${call.code ? ` ${call.code}` : ""}` : call.status === "running" ? "Running" : call.status === "queued" ? "Queued" : call.code ? `${call.code}` : "OK";
                const sizeText = call.tokensIn !== undefined || call.tokensOut !== undefined
                  ? `${formatCompactCount((call.tokensIn ?? 0) + (call.tokensOut ?? 0))} tok`
                  : call.bytes !== undefined
                  ? formatBytes(call.bytes)
                  : "";
                return (
                  <div key={call.id} role="row" aria-selected={openId === call.id} className="cf-net-row" data-kind={call.kind} data-status={call.status}>
                    <button
                      ref={(el) => { rowRefs.current[call.id] = el; }}
                      type="button"
                      role="gridcell"
                      tabIndex={activeFocus === call.id ? 0 : -1}
                      className="cf-net-row-btn"
                      aria-expanded={openId === call.id}
                      aria-label={`${call.name}${call.detail ? ` ${call.detail}` : ""}, ${call.kind === "llm" ? "LLM call" : "Tool call"} by ${ag.name}, ${statusWord}, ${formatDuration(dur)}`}
                      onFocus={() => setFocusId(call.id)}
                      onKeyDown={(e) => onRowKeyDown(e, idx)}
                      onClick={() => setOpenIdState(openId === call.id ? null : call.id)}
                    >
                      <span className="cf-net-name">
                        {call.icon ? <span className="cf-net-ico" aria-hidden="true">{call.icon}</span> : <span className="cf-net-kind-dot" data-kind={call.kind} aria-hidden="true" />}
                        <span className="cf-net-title" title={call.name}>{call.name}</span>
                        {call.detail && <span className="cf-muted cf-net-detail" title={call.detail}>{call.detail}</span>}
                      </span>
                      <span className="cf-net-agent">
                        <span className="cf-dot" style={{ background: ag.color }} aria-hidden="true" />
                        <span>{ag.name}</span>
                      </span>
                      <span className="cf-net-status">
                        <Badge tone={call.status === "failed" ? "danger" : call.status === "running" ? "accent" : call.status === "queued" ? "neutral" : "success"}>
                          {statusWord}
                        </Badge>
                      </span>
                      <span className="cf-net-bar-cell">
                        <span className="cf-net-track" aria-hidden="true">
                          <span className="cf-net-bar" data-kind={call.kind} data-status={call.status} style={{ left: `${leftPct}%`, width: `${widthPct}%` }}>
                            {qPct > 0 && <span className="cf-net-phase-q" style={{ width: `${qPct}%` }} />}
                            {wPct > 0 && <span className="cf-net-phase-w" style={{ left: `${qPct}%`, width: `${wPct}%` }} />}
                          </span>
                        </span>
                        <span className="cf-time">{formatDuration(dur)}</span>
                        {sizeText && <span className="cf-muted cf-net-size">{sizeText}</span>}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {selectedCall && (
          <aside className="cf-net-drawer" aria-label={`Details for ${selectedCall.name}`}>
            <header className="cf-net-drawer-head">
              <div>
                <strong>{selectedCall.name}</strong>
                {selectedCall.detail && <div className="cf-muted">{selectedCall.detail}</div>}
              </div>
              <Button size="sm" variant="ghost" aria-label="Close call details" onClick={() => setOpenIdState(null)}>Close</Button>
            </header>
            <div className="cf-net-tabs" role="tablist" aria-label="Call payload">
              {(["request", "response", "retries"] as const).map((tab) => {
                if (tab === "retries" && (!selectedCall.retries || selectedCall.retries.length === 0)) return null;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={detailTab === tab}
                    className="cf-net-tab"
                    onClick={() => setDetailTab(tab)}
                  >
                    {tab === "request" ? "Request" : tab === "response" ? "Response" : `Retries (${selectedCall.retries?.length ?? 0})`}
                  </button>
                );
              })}
            </div>
            <div className="cf-net-drawer-body">
              {detailTab === "retries" && selectedCall.retries ? (
                <ul className="cf-rows">
                  {selectedCall.retries.map((r, ri) => (
                    <li key={ri} className="cf-row-compact">
                      <span>Attempt {ri + 1}</span>
                      <span className="cf-time">{formatDuration(r.duration)}</span>
                      {r.code && <Badge tone="danger">{String(r.code)}</Badge>}
                      {r.error && <span className="cf-muted">{r.error}</span>}
                    </li>
                  ))}
                </ul>
              ) : (() => {
                const raw = detailTab === "request" ? selectedCall.request : (selectedCall.error ?? selectedCall.response);
                const text = formatPayload(raw) || "No payload";
                const key = `${selectedCall.id}-${detailTab}`;
                const expanded = showFullBody[key];
                const truncated = !expanded && text.length > 600;
                const shown = truncated ? `${text.slice(0, 600)}…` : text;
                return (
                  <div className="cf-net-json-wrap">
                    <div className="cf-net-json-actions">
                      <Button size="sm" variant="ghost" icon={<CopyIcon />} onClick={() => void copyPayload(key, text)}>
                        {copiedBlock === key ? "Copied" : "Copy"}
                      </Button>
                      {truncated && (
                        <Button size="sm" variant="ghost" onClick={() => setShowFullBody((prev) => ({ ...prev, [key]: true }))}>
                          Show all
                        </Button>
                      )}
                    </div>
                    <pre className="cf-code cf-net-pre" tabIndex={0}>{shown}</pre>
                  </div>
                );
              })()}
            </div>
          </aside>
        )}
      </div>

      <footer className="cf-card-foot cf-net-foot">
        <span>{calls.length} calls</span>
        {totalTokens > 0 && <span>{formatCompactCount(totalTokens)} tokens</span>}
        {failedCount > 0 && <span className="cf-net-fail-count">{failedCount} failed</span>}
        <span>{formatDuration(maxEnd)} total</span>
      </footer>
    </section>
  );
}

export interface ToolCall {
  t: number;
  ms: number;
  outcome?: "ok" | "slow" | "error" | "denied";
  tool?: string;
}

export interface ToolCallNote {
  from: number;
  to: number;
  text: string;
}

export interface ToolCallWindow {
  from: number;
  to: number;
  calls: ToolCall[];
  p50: number;
  p95: number;
  usualP95: number;
  errors: number;
}

export interface ToolCallRange {
  id: string;
  label: string;
  long?: string;
}

export interface ToolCallLensProps {
  calls: ToolCall[];
  slowAfter?: number;
  title?: string;
  subtitle?: string;
  agent?: string;
  start?: number;
  end?: number;
  previousP95?: number;
  notes?: ToolCallNote[];
  explain?: (window: ToolCallWindow) => string | null;
  intro?: { from: number; to: number };
  ranges?: ToolCallRange[];
  range?: string;
  onRangeChange?: (id: string) => void;
  timeZone?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[idx]!;
}

const DEFAULT_RANGES: ToolCallRange[] = [
  { id: "24h", label: "24h" },
  { id: "7d", label: "7d" },
  { id: "30d", label: "30d" },
];

/** Bar lens over tool call latency over time, with brushable window and agent explanation. */
export function ToolCallLens({
  calls,
  slowAfter = 500,
  title = "Tool calls",
  subtitle,
  agent,
  start: startProp,
  end: endProp,
  previousP95,
  notes = [],
  explain,
  intro,
  ranges = DEFAULT_RANGES,
  range: controlledRange,
  onRangeChange,
  timeZone,
  headingLevel = 3,
  className,
}: ToolCallLensProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [range, setRange] = useControlled(controlledRange, ranges[0]?.id ?? "24h", onRangeChange);
  const [outcomeFilter, setOutcomeFilter] = useState<Set<"ok" | "slow" | "error" | "denied">>(new Set(["ok", "slow", "error", "denied"]));
  const [windowRange, setWindowRange] = useState<{ from: number; to: number } | null>(intro ?? null);

  const classified = useMemo(() => {
    return calls.map((c) => {
      const outcome = c.outcome ?? (c.ms >= slowAfter ? "slow" : "ok");
      return { ...c, outcome };
    });
  }, [calls, slowAfter]);

  const minT = startProp ?? (classified.length ? Math.min(...classified.map((c) => c.t)) : 0);
  const maxT = endProp ?? (classified.length ? Math.max(...classified.map((c) => c.t)) : minT + 60_000);
  const spanT = Math.max(1, maxT - minT);

  const visible = useMemo(
    () => classified.filter((c) => outcomeFilter.has(c.outcome) && (!windowRange || (c.t >= windowRange.from && c.t <= windowRange.to))),
    [classified, outcomeFilter, windowRange],
  );

  const allSorted = useMemo(() => [...classified].map((c) => c.ms).sort((a, b) => a - b), [classified]);
  const usualP95 = percentile(allSorted, 0.95);
  const winSorted = useMemo(() => [...visible].map((c) => c.ms).sort((a, b) => a - b), [visible]);
  const p50 = percentile(winSorted, 0.5);
  const p95 = percentile(winSorted, 0.95);
  const maxMs = Math.max(100, ...classified.map((c) => c.ms));
  const errors = visible.filter((c) => c.outcome === "error" || c.outcome === "denied").length;

  const explanation = useMemo(() => {
    if (!windowRange) return null;
    const w: ToolCallWindow = { from: windowRange.from, to: windowRange.to, calls: visible, p50, p95, usualP95, errors };
    const custom = explain?.(w);
    if (custom) return custom;
    const winSpan = Math.max(1, windowRange.to - windowRange.from);
    const matchingNote = notes.find((n) => {
      const overlap = Math.max(0, Math.min(n.to, windowRange.to) - Math.max(n.from, windowRange.from));
      return overlap / Math.max(1, n.to - n.from) >= 0.4 || overlap / winSpan >= 0.4;
    });
    if (matchingNote) return matchingNote.text;
    return `${visible.length} calls in window · p95 ${formatDuration(p95)}${errors > 0 ? ` · ${errors} failed` : ""}`;
  }, [windowRange, visible, p50, p95, usualP95, errors, explain, notes]);

  const fmtClock = (ts: number) =>
    new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone }).format(new Date(ts));

  const toggleOutcome = (o: "ok" | "slow" | "error" | "denied") => {
    setOutcomeFilter((prev) => {
      const next = new Set(prev);
      if (next.has(o) && next.size > 1) next.delete(o);
      else next.add(o);
      return next;
    });
  };

  const nudgeEdge = (edge: "from" | "to", deltaPct: number) => {
    const step = spanT * deltaPct;
    setWindowRange((prev) => {
      const cur = prev ?? { from: minT + spanT * 0.25, to: minT + spanT * 0.75 };
      if (edge === "from") {
        const nextFrom = Math.max(minT, Math.min(cur.to - spanT * 0.04, cur.from + step));
        return { from: nextFrom, to: cur.to };
      }
      const nextTo = Math.min(maxT, Math.max(cur.from + spanT * 0.04, cur.to + step));
      return { from: cur.from, to: nextTo };
    });
  };

  const deltaPct = previousP95 && !windowRange && previousP95 > 0 ? Math.round(((p95 - previousP95) / previousP95) * 100) : null;

  return (
    <section className={cx("cf-card cf-lens", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          {agent && <Avatar name={agent} kind="agent" size={22} decorative />}
          <div>
            <Heading id={titleId} className="cf-card-title">{title}</Heading>
            {subtitle && <p className="cf-muted">{subtitle}</p>}
          </div>
        </div>
        {ranges.length > 0 && (
          <SegmentedControl
            aria-label="Time range"
            value={range}
            onChange={setRange}
            options={ranges.map((r) => ({ value: r.id, label: r.label }))}
          />
        )}
      </header>

      <div className="cf-lens-kpis">
        <div className="cf-lens-stat">
          <span className="cf-muted">p95 latency</span>
          <strong className="cf-lens-num">{formatDuration(p95)}</strong>
          {deltaPct !== null && (
            <span className="cf-muted">{deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`} vs prev</span>
          )}
        </div>
        <div className="cf-lens-stat">
          <span className="cf-muted">p50</span>
          <strong>{formatDuration(p50)}</strong>
        </div>
        <div className="cf-lens-stat">
          <span className="cf-muted">Calls</span>
          <strong>{visible.length}</strong>
        </div>
        <div className="cf-lens-stat">
          <span className="cf-muted">Errors</span>
          <strong>{errors}</strong>
        </div>
      </div>

      <div className="cf-lens-tags" role="group" aria-label="Filter by outcome">
        {(["ok", "slow", "error", "denied"] as const).map((o) => {
          const count = classified.filter((c) => c.outcome === o).length;
          return (
            <button
              key={o}
              type="button"
              className="cf-lens-tag"
              aria-pressed={outcomeFilter.has(o)}
              data-outcome={o}
              onClick={() => toggleOutcome(o)}
            >
              <span>{o === "ok" ? "OK" : o === "slow" ? "Slow" : o === "error" ? "Error" : "Denied"}</span>
              <span className="cf-time">{count}</span>
            </button>
          );
        })}
        {windowRange && (
          <Button size="sm" variant="ghost" onClick={() => setWindowRange(null)}>Clear window</Button>
        )}
      </div>

      {classified.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No tool calls" /></div>
      ) : (
        <div
          className="cf-lens-chart"
          role="group"
          aria-label={`${classified.length} tool calls, p95 ${formatDuration(p95)}, ${errors} errors. Press Enter to mark a window.`}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !windowRange) {
              e.preventDefault();
              setWindowRange({ from: minT + spanT * 0.25, to: minT + spanT * 0.75 });
            } else if (e.key === "Escape" && windowRange) {
              e.preventDefault();
              setWindowRange(null);
            }
          }}
        >
          <svg viewBox="0 0 600 120" className="cf-lens-svg" preserveAspectRatio="none" aria-hidden="true">
            {classified.map((c, i) => {
              const x = ((c.t - minT) / spanT) * 588 + 6;
              const h = Math.max(6, (c.ms / maxMs) * 104);
              const inWin = !windowRange || (c.t >= windowRange.from && c.t <= windowRange.to);
              return (
                <rect
                  key={`${c.t}-${i}`}
                  x={x}
                  y={114 - h}
                  width={Math.max(3, Math.min(8, 420 / Math.max(10, classified.length)))}
                  height={h}
                  rx={1.5}
                  className="cf-lens-bar"
                  data-outcome={c.outcome}
                  data-dim={!inWin || undefined}
                />
              );
            })}
            {windowRange && (
              <rect
                x={((windowRange.from - minT) / spanT) * 588 + 6}
                y={2}
                width={Math.max(8, ((windowRange.to - windowRange.from) / spanT) * 588)}
                height={114}
                className="cf-lens-window"
              />
            )}
          </svg>
          {windowRange && (
            <div className="cf-lens-handles">
              <div
                role="slider"
                tabIndex={0}
                aria-label="Window start"
                aria-valuemin={minT}
                aria-valuemax={windowRange.to}
                aria-valuenow={windowRange.from}
                aria-valuetext={fmtClock(windowRange.from)}
                className="cf-lens-handle"
                style={{ left: `${((windowRange.from - minT) / spanT) * 100}%` }}
                onKeyDown={(e) => {
                  const step = e.shiftKey ? 0.1 : 0.03;
                  if (e.key === "ArrowLeft") { e.preventDefault(); nudgeEdge("from", -step); }
                  if (e.key === "ArrowRight") { e.preventDefault(); nudgeEdge("from", step); }
                  if (e.key === "Home") { e.preventDefault(); setWindowRange({ from: minT, to: windowRange.to }); }
                  if (e.key === "Escape") { e.preventDefault(); setWindowRange(null); }
                }}
              />
              <div
                role="slider"
                tabIndex={0}
                aria-label="Window end"
                aria-valuemin={windowRange.from}
                aria-valuemax={maxT}
                aria-valuenow={windowRange.to}
                aria-valuetext={fmtClock(windowRange.to)}
                className="cf-lens-handle"
                style={{ left: `${((windowRange.to - minT) / spanT) * 100}%` }}
                onKeyDown={(e) => {
                  const step = e.shiftKey ? 0.1 : 0.03;
                  if (e.key === "ArrowLeft") { e.preventDefault(); nudgeEdge("to", -step); }
                  if (e.key === "ArrowRight") { e.preventDefault(); nudgeEdge("to", step); }
                  if (e.key === "End") { e.preventDefault(); setWindowRange({ from: windowRange.from, to: maxT }); }
                  if (e.key === "Escape") { e.preventDefault(); setWindowRange(null); }
                }}
              />
            </div>
          )}
          <div className="cf-lens-axis" aria-hidden="true">
            <span>{fmtClock(minT)}</span>
            <span>{fmtClock(minT + spanT / 2)}</span>
            <span>{fmtClock(maxT)}</span>
          </div>
        </div>
      )}

      <div className="cf-lens-note" role="status" aria-live="polite">
        {explanation ? (
          <p>{explanation}</p>
        ) : (
          <p className="cf-muted">Select a window or press Enter on the chart to inspect a stretch.</p>
        )}
      </div>
    </section>
  );
}

export interface CriticalLane {
  id: string;
  name: string;
  model?: string;
  logo?: ReactNode;
  color?: string;
  person?: boolean;
}

export interface CriticalSpan {
  id: string;
  name: string;
  lane: string;
  kind: "llm" | "tool" | "agent";
  duration: number;
  start?: number;
  deps?: string[];
  logo?: ReactNode;
  detail?: ReactNode;
  failed?: boolean;
}

export interface CriticalWhatIf {
  durations: Record<string, number>;
  lanes: Record<string, string>;
  end: number;
  baseEnd: number;
  critical: string[];
}

export interface CriticalPathProps {
  lanes: CriticalLane[];
  spans: CriticalSpan[];
  title?: string;
  step?: number;
  hint?: ReactNode | false;
  onChange?: (whatIf: CriticalWhatIf) => void;
  formatDuration?: (ms: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

interface ComputedSpan extends CriticalSpan {
  computedStart: number;
  computedEnd: number;
  computedLane: string;
  slack: number;
  isCritical: boolean;
}

function computeCriticalSchedule(
  spans: CriticalSpan[],
  lanes: CriticalLane[],
  durations: Record<string, number>,
  laneOverrides: Record<string, string>,
): { items: ComputedSpan[]; end: number; critical: string[] } {
  const laneOrder = new Map(lanes.map((l, i) => [l.id, i]));
  const map = new Map<string, CriticalSpan>();
  spans.forEach((s) => map.set(s.id, s));

  const startMap = new Map<string, number>();
  const endMap = new Map<string, number>();
  const laneCursor = new Map<string, number>();

  // Topological / order pass keeping lane sequential constraints + deps
  const pending = [...spans];
  let guard = 0;
  while (pending.length > 0 && guard < spans.length * spans.length + 5) {
    guard += 1;
    const item = pending.shift()!;
    const deps = item.deps ?? [];
    if (deps.some((d) => map.has(d) && !endMap.has(d))) {
      pending.push(item);
      continue;
    }
    const laneId = laneOverrides[item.id] ?? item.lane;
    const depEnd = deps.reduce((m, d) => Math.max(m, endMap.get(d) ?? 0), 0);
    const laneEnd = laneCursor.get(laneId) ?? 0;
    const baseStart = item.start ?? 0;
    const s = Math.max(baseStart, depEnd, laneEnd);
    const dur = Math.max(100, durations[item.id] ?? item.duration);
    const e = s + dur;
    startMap.set(item.id, s);
    endMap.set(item.id, e);
    laneCursor.set(laneId, e);
  }
  // Fallback for cyclic deps if any
  for (const s of pending) {
    const laneId = laneOverrides[s.id] ?? s.lane;
    const st = laneCursor.get(laneId) ?? s.start ?? 0;
    const dur = Math.max(100, durations[s.id] ?? s.duration);
    startMap.set(s.id, st);
    endMap.set(s.id, st + dur);
    laneCursor.set(laneId, st + dur);
  }

  const totalEnd = Math.max(1, ...Array.from(endMap.values()));

  // Backward pass for slack
  const latestFinish = new Map<string, number>();
  spans.forEach((s) => latestFinish.set(s.id, totalEnd));
  const byEndDesc = [...spans].sort((a, b) => (endMap.get(b.id) ?? 0) - (endMap.get(a.id) ?? 0));
  for (const s of byEndDesc) {
    const lf = latestFinish.get(s.id) ?? totalEnd;
    const dur = (endMap.get(s.id) ?? 0) - (startMap.get(s.id) ?? 0);
    const ls = lf - dur;
    for (const dep of s.deps ?? []) {
      const prevLf = latestFinish.get(dep) ?? totalEnd;
      if (ls < prevLf) latestFinish.set(dep, ls);
    }
  }

  const items: ComputedSpan[] = spans
    .slice()
    .sort((a, b) => (laneOrder.get(laneOverrides[a.id] ?? a.lane) ?? 0) - (laneOrder.get(laneOverrides[b.id] ?? b.lane) ?? 0) || (startMap.get(a.id) ?? 0) - (startMap.get(b.id) ?? 0))
    .map((s) => {
      const cs = startMap.get(s.id) ?? 0;
      const ce = endMap.get(s.id) ?? cs + s.duration;
      const lf = latestFinish.get(s.id) ?? totalEnd;
      const slack = Math.max(0, lf - ce);
      return {
        ...s,
        computedStart: cs,
        computedEnd: ce,
        computedLane: laneOverrides[s.id] ?? s.lane,
        slack,
        isCritical: slack < 1 || ce >= totalEnd - 1,
      };
    });

  const critical = items.filter((i) => i.isCritical).map((i) => i.id);
  return { items, end: totalEnd, critical };
}

/** Agent run timeline highlighting the critical path, with keyboard & drag what-if edits. */
export function CriticalPath({
  lanes,
  spans,
  title = "Agent run",
  step = 500,
  hint,
  onChange,
  formatDuration: fmtDuration = formatDuration,
  headingLevel = 3,
  className,
}: CriticalPathProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [durations, setDurations] = useState<Record<string, number>>({});
  const [laneOverrides, setLaneOverrides] = useState<Record<string, string>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(spans[0]?.id ?? null);
  const [edited, setEdited] = useState(false);
  const spanRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const base = useMemo(() => computeCriticalSchedule(spans, lanes, {}, {}), [spans, lanes]);
  const current = useMemo(() => computeCriticalSchedule(spans, lanes, durations, laneOverrides), [spans, lanes, durations, laneOverrides]);

  const isModified = Object.keys(durations).length > 0 || Object.keys(laneOverrides).length > 0;
  const scaleMax = Math.max(base.end, current.end, 1);

  const emitChange = (nextDurations: Record<string, number>, nextLanes: Record<string, string>) => {
    const next = computeCriticalSchedule(spans, lanes, nextDurations, nextLanes);
    onChange?.({
      durations: nextDurations,
      lanes: nextLanes,
      end: next.end,
      baseEnd: base.end,
      critical: next.critical,
    });
  };

  const resetAll = () => {
    setDurations({});
    setLaneOverrides({});
    emitChange({}, {});
  };

  const adjustDuration = (spanId: string, delta: number) => {
    const orig = spans.find((s) => s.id === spanId)?.duration ?? 1000;
    const prev = durations[spanId] ?? orig;
    const nextVal = Math.max(100, prev + delta);
    const nextDurations = { ...durations, [spanId]: nextVal };
    setDurations(nextDurations);
    setEdited(true);
    emitChange(nextDurations, laneOverrides);
  };

  const moveSpanLane = (spanId: string, dir: -1 | 1) => {
    const curLane = laneOverrides[spanId] ?? spans.find((s) => s.id === spanId)?.lane;
    const idx = lanes.findIndex((l) => l.id === curLane);
    const target = lanes[idx + dir];
    if (!target) return;
    const nextLanes = { ...laneOverrides, [spanId]: target.id };
    setLaneOverrides(nextLanes);
    setEdited(true);
    emitChange(durations, nextLanes);
  };

  const deltaMs = current.end - base.end;
  const critNames = current.items.filter((i) => i.isCritical).map((i) => i.name).join(", ");
  const activeSpan = current.items.find((i) => i.id === openId) ?? null;

  const onSpanKeyDown = (e: KeyboardEvent<HTMLButtonElement>, item: ComputedSpan) => {
    const laneSpans = current.items.filter((s) => s.computedLane === item.computedLane);
    const idxInLane = laneSpans.findIndex((s) => s.id === item.id);
    const laneIdx = lanes.findIndex((l) => l.id === item.computedLane);

    if (e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      adjustDuration(item.id, e.key === "ArrowRight" ? step : -step);
      return;
    }
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      moveSpanLane(item.id, e.key === "ArrowUp" ? -1 : 1);
      return;
    }
    if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      resetAll();
      return;
    }
    if (e.key === "Escape" && openId) {
      e.preventDefault();
      setOpenId(null);
      return;
    }
    if (e.key === "ArrowRight" && idxInLane < laneSpans.length - 1) {
      e.preventDefault();
      const target = laneSpans[idxInLane + 1]!;
      setFocusId(target.id);
      spanRefs.current[target.id]?.focus();
    } else if (e.key === "ArrowLeft" && idxInLane > 0) {
      e.preventDefault();
      const target = laneSpans[idxInLane - 1]!;
      setFocusId(target.id);
      spanRefs.current[target.id]?.focus();
    } else if (e.key === "Home" && laneSpans[0]) {
      e.preventDefault();
      setFocusId(laneSpans[0].id);
      spanRefs.current[laneSpans[0].id]?.focus();
    } else if (e.key === "End" && laneSpans[laneSpans.length - 1]) {
      e.preventDefault();
      const last = laneSpans[laneSpans.length - 1]!;
      setFocusId(last.id);
      spanRefs.current[last.id]?.focus();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const dir = e.key === "ArrowUp" ? -1 : 1;
      for (let li = laneIdx + dir; li >= 0 && li < lanes.length; li += dir) {
        const candidates = current.items.filter((s) => s.computedLane === lanes[li]!.id);
        if (candidates.length > 0) {
          const nearest = candidates.reduce((best, c) =>
            Math.abs(c.computedStart - item.computedStart) < Math.abs(best.computedStart - item.computedStart) ? c : best,
          );
          setFocusId(nearest.id);
          spanRefs.current[nearest.id]?.focus();
          break;
        }
      }
    }
  };

  return (
    <section className={cx("cf-card cf-crit", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <span className="cf-time">{fmtDuration(current.end)}</span>
        </div>
        <div className="cf-int-head">
          <span role="status" className="cf-muted">
            {deltaMs !== 0
              ? `Run ends ${fmtDuration(Math.abs(deltaMs))} ${deltaMs < 0 ? "earlier" : "later"}. Critical path: ${critNames}`
              : `Critical path: ${critNames}`}
          </span>
          {isModified && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                resetAll();
                if (focusId) spanRefs.current[focusId]?.focus();
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </header>

      {spans.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No spans" /></div>
      ) : (
        <div className="cf-crit-lanes">
          {lanes.map((lane) => {
            const laneItems = current.items.filter((s) => s.computedLane === lane.id);
            return (
              <div key={lane.id} className="cf-crit-lane">
                <div className="cf-crit-lane-label">
                  {lane.logo ?? <Avatar name={lane.name} kind={lane.person ? "person" : "agent"} size={20} decorative />}
                  <div className="cf-fold-text">
                    <span>{lane.name}</span>
                    {lane.model && <span className="cf-muted">{lane.model}</span>}
                  </div>
                </div>
                <div className="cf-crit-track" role="group" aria-label={lane.name}>
                  {laneItems.map((item) => {
                    const leftPct = (item.computedStart / scaleMax) * 100;
                    const widthPct = Math.max(3, ((item.computedEnd - item.computedStart) / scaleMax) * 100);
                    const dur = item.computedEnd - item.computedStart;
                    const labelParts = [
                      item.name,
                      lane.name,
                      fmtDuration(dur),
                      durations[item.id] !== undefined && durations[item.id] !== item.duration ? `was ${fmtDuration(item.duration)}` : undefined,
                      item.slack > 0 ? `${fmtDuration(item.slack)} slack` : "critical",
                    ].filter(Boolean);
                    return (
                      <button
                        key={item.id}
                        ref={(el) => { spanRefs.current[item.id] = el; }}
                        type="button"
                        tabIndex={(focusId ?? current.items[0]?.id) === item.id ? 0 : -1}
                        className="cf-crit-bar"
                        data-kind={item.kind}
                        data-critical={item.isCritical || undefined}
                        data-failed={item.failed || undefined}
                        aria-expanded={openId === item.id}
                        aria-label={labelParts.join(", ")}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        onFocus={() => setFocusId(item.id)}
                        onKeyDown={(e) => onSpanKeyDown(e, item)}
                        onClick={() => setOpenId(openId === item.id ? null : item.id)}
                      >
                        {item.logo && <span className="cf-crit-logo" aria-hidden="true">{item.logo}</span>}
                        <span className="cf-crit-name">{item.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeSpan && (
        <div className="cf-crit-detail" role="region" aria-label={activeSpan.name}>
          <div className="cf-int-head">
            <strong>{activeSpan.name}</strong>
            <Badge tone={activeSpan.failed ? "danger" : activeSpan.isCritical ? "accent" : "neutral"}>
              {activeSpan.failed ? "Failed" : activeSpan.isCritical ? "Critical path" : `${fmtDuration(activeSpan.slack)} slack`}
            </Badge>
            <span className="cf-time">{fmtDuration(activeSpan.computedEnd - activeSpan.computedStart)}</span>
          </div>
          {activeSpan.detail && <div className="cf-muted">{activeSpan.detail}</div>}
          <div className="cf-crit-whatif">
            <Button size="sm" variant="secondary" onClick={() => adjustDuration(activeSpan.id, -step)}>-{fmtDuration(step)}</Button>
            <Button size="sm" variant="secondary" onClick={() => adjustDuration(activeSpan.id, step)}>+{fmtDuration(step)}</Button>
            <Button size="sm" variant="ghost" onClick={() => setOpenId(null)}>Close</Button>
          </div>
        </div>
      )}

      {hint !== false && !edited && (
        <p className="cf-muted cf-crit-hint">
          {hint ?? "Use Shift + Left/Right arrows on a span to test what-if durations, or R to reset."}
        </p>
      )}
    </section>
  );
}
