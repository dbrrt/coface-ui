"use client";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";

export type RecapEventKind = "needs" | "failed" | "done";

export interface RecapEvent {
  id: string;
  /** Timestamp of the event (Date, ISO string, or epoch ms). */
  at: Date | string | number;
  kind: RecapEventKind;
  title: string;
  detail?: string;
  logo?: ReactNode;
  /** Optional grouped occurrence count driving peak amplitude. */
  count?: number;
  /** Main action button label for "needs" cards (defaults to "Approve", or "Retry" for "failed"). */
  action?: string;
  /** Resolved tag shown after acting (defaults to "Approved" or "Fixed"). */
  doneLabel?: string;
}

export interface AgentRecapProps {
  /** Events that happened while away, in any order. */
  events: RecapEvent[];
  /** Start of the away window for the timeline chart. */
  since?: Date | string | number;
  /** End of the away window (defaults to latest event / render time). */
  until?: Date | string | number;
  /** Maximum cards rendered per lane (default 3); lane headings still count all events. */
  limit?: number;
  /** Main action handler (Approve / Retry). Returning a promise keeps the card busy and restores on rejection. */
  onAction?: (event: RecapEvent) => void | Promise<unknown>;
  /** Optional Review button handler on cards. */
  onReview?: (event: RecapEvent) => void;
  /** Undo handler for acted cards and "done" cards. */
  onUndo?: (event: RecapEvent) => void | Promise<unknown>;
  /** Redo handler available after an event has been undone. */
  onRedo?: (event: RecapEvent) => void | Promise<unknown>;
  /** Replay animation duration in ms when opening (default 1800; 0 shows immediately). */
  replay?: number;
  /** Locale for formatting timestamps and counts. */
  locale?: string;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

type CardPhase = "idle" | "busy" | "acted" | "undone";

const LANE_META: Array<{
  kind: RecapEventKind;
  label: string;
  emptyText: string;
}> = [
  { kind: "needs", label: "Needs you", emptyText: "Nothing needs you" },
  { kind: "failed", label: "Failed", emptyText: "No failures" },
  { kind: "done", label: "Done", emptyText: "Nothing finished yet" },
];

function toEpochMs(input: Date | string | number | undefined): number | null {
  if (input === undefined) return null;
  if (input instanceof Date) {
    const t = input.getTime();
    return Number.isFinite(t) ? t : null;
  }
  if (typeof input === "number") {
    return Number.isFinite(input) ? input : null;
  }
  const parsed = Date.parse(input);
  return Number.isFinite(parsed) ? parsed : null;
}

function pastTenseForAction(actionWord: string, kind: RecapEventKind, doneLabel?: string): string {
  if (doneLabel) return doneLabel;
  const lower = actionWord.trim().toLowerCase();
  if (lower === "approve") return "Approved";
  if (lower === "retry") return "Retried";
  if (lower === "fix") return "Fixed";
  if (lower === "merge") return "Merged";
  if (lower === "send") return "Sent";
  return kind === "failed" ? "Fixed" : "Approved";
}

function formatShortTime(ms: number, locale?: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toTimeString().slice(0, 5);
  }
}

function formatFullDateTime(ms: number, locale?: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString();
  }
}

function formatCount(n: number, locale?: string): string {
  try {
    return new Intl.NumberFormat(locale).format(n);
  } catch {
    return String(n);
  }
}

interface ChartPoint {
  event: RecapEvent;
  ms: number;
  x: number;
  y: number;
}

/** Summarizes what agents did while the user was away as an interactive peak-per-event area chart above Needs you, Failed, and Done action lanes. */
export function AgentRecap({
  events,
  since,
  until,
  limit = 3,
  onAction,
  onReview,
  onUndo,
  onRedo,
  replay = 1800,
  locale,
  title = "While you were away",
  headingLevel = 3,
  className,
}: AgentRecapProps) {
  const titleId = useId();
  const gradientId = useId();
  const Heading = `h${headingLevel}` as const;
  const LaneHeading = `h${Math.min(6, headingLevel + 1) as 3 | 4 | 5}` as const;

  const [phases, setPhases] = useState<Record<string, CardPhase>>({});
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const svgRef = useRef<SVGSVGElement | null>(null);
  const primaryBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  // Runs once the next phase is on the page: after a promise, a frame can come before React renders.
  const focusNext = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    focusNext.current?.();
    focusNext.current = null;
  }, [phases]);
  const undoBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const redoBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const safeLimit = Math.max(1, limit);

  // Normalize & sort events chronologically for chart, while grouping per lane
  const normalizedEvents = useMemo(() => {
    const fallbackNow = Date.now();
    return events
      .map((event, idx) => ({
        event,
        ms: toEpochMs(event.at) ?? fallbackNow - (events.length - idx) * 60_000,
      }))
      .sort((a, b) => a.ms - b.ms);
  }, [events]);

  const timeRange = useMemo(() => {
    const fallbackEnd = normalizedEvents[normalizedEvents.length - 1]?.ms ?? Date.now();
    const fallbackStart =
      normalizedEvents[0]?.ms !== undefined
        ? Math.min(normalizedEvents[0].ms, fallbackEnd - 3_600_000)
        : fallbackEnd - 8 * 3_600_000;

    const startMs = toEpochMs(since) ?? fallbackStart;
    const endMs = Math.max(startMs + 60_000, toEpochMs(until) ?? fallbackEnd);
    return { startMs, endMs };
  }, [normalizedEvents, since, until]);

  const laneBuckets = useMemo(() => {
    const map: Record<RecapEventKind, Array<{ event: RecapEvent; ms: number }>> = {
      needs: [],
      failed: [],
      done: [],
    };
    // Newest first inside each lane
    for (let i = normalizedEvents.length - 1; i >= 0; i--) {
      const item = normalizedEvents[i]!;
      map[item.event.kind].push(item);
    }
    return map;
  }, [normalizedEvents]);

  // Build SVG chart geometry (viewBox 600 x 88) with smooth Gaussian-like peaks per event
  const CHART_W = 600;
  const CHART_H = 88;
  const BASE_Y = 74;
  const TOP_PAD = 14;

  const chartData = useMemo(() => {
    const span = Math.max(1, timeRange.endMs - timeRange.startMs);
    const maxCount = Math.max(
      1,
      ...normalizedEvents.map((e) => Math.max(1, e.event.count ?? 1)),
    );

    const pts: ChartPoint[] = normalizedEvents.map(({ event, ms }) => {
      const ratio = Math.max(0.03, Math.min(0.97, (ms - timeRange.startMs) / span));
      const x = ratio * CHART_W;
      const weight = Math.max(1, event.count ?? 1) / maxCount;
      const kindBoost = event.kind === "failed" ? 1 : event.kind === "needs" ? 0.88 : 0.68;
      const amp = (0.42 + 0.58 * weight) * kindBoost * (BASE_Y - TOP_PAD);
      const y = BASE_Y - amp;
      return { event, ms, x, y };
    });

    // Sample smooth curve across 96 horizontal steps summing Gaussian bumps per event
    const samples = 96;
    const coords: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= samples; i++) {
      const sx = (i / samples) * CHART_W;
      let lift = 0;
      for (const p of pts) {
        const peakLift = BASE_Y - p.y;
        const dist = (sx - p.x) / 18;
        lift = Math.max(lift, peakLift * Math.exp(-0.5 * dist * dist));
      }
      coords.push({ x: sx, y: BASE_Y - lift });
    }

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(" ");
    const areaPath = `${linePath} L ${CHART_W} ${BASE_Y} L 0 ${BASE_Y} Z`;

    return { pts, linePath, areaPath };
  }, [normalizedEvents, timeRange]);

  const activePoint = useMemo(
    () =>
      activeEventId
        ? chartData.pts.find((p) => p.event.id === activeEventId) ?? null
        : null,
    [activeEventId, chartData.pts],
  );

  // Clear activeEventId if removed from events
  useEffect(() => {
    if (activeEventId && !events.some((e) => e.id === activeEventId)) {
      setActiveEventId(null);
    }
  }, [activeEventId, events]);

  const handleChartMouseMove = (e: ReactMouseEvent<SVGSVGElement>) => {
    if (chartData.pts.length === 0 || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = ((e.clientX - rect.left) / rect.width) * CHART_W;

    let nearest: ChartPoint | null = null;
    let bestDist = Infinity;
    for (const p of chartData.pts) {
      const d = Math.abs(p.x - relX);
      if (d < bestDist) {
        bestDist = d;
        nearest = p;
      }
    }
    if (nearest) setActiveEventId(nearest.event.id);
  };

  const runPrimaryAction = async (event: RecapEvent, actionWord: string) => {
    setPhases((prev) => ({ ...prev, [event.id]: "busy" }));
    try {
      await onAction?.(event);
      const pastWord = pastTenseForAction(actionWord, event.kind, event.doneLabel);
      focusNext.current = () => undoBtnRefs.current.get(event.id)?.focus();
      setPhases((prev) => ({ ...prev, [event.id]: "acted" }));
      setAnnouncement(`${pastWord}: ${event.title}`);
    } catch {
      setPhases((prev) => ({ ...prev, [event.id]: "idle" }));
      setAnnouncement(`Could not ${actionWord.toLowerCase()}: ${event.title}`);
    }
  };

  const runUndo = async (event: RecapEvent) => {
    const prevPhase = phases[event.id] ?? "idle";
    setPhases((prev) => ({ ...prev, [event.id]: "busy" }));
    try {
      await onUndo?.(event);
      const nextPhase: CardPhase = event.kind === "done" ? "undone" : "undone";
      focusNext.current = () => {
        if (event.kind === "done" && onRedo) {
          redoBtnRefs.current.get(event.id)?.focus();
        } else {
          const primary = primaryBtnRefs.current.get(event.id);
          if (primary) primary.focus();
          else redoBtnRefs.current.get(event.id)?.focus();
        }
      };
      setPhases((prev) => ({ ...prev, [event.id]: nextPhase }));
      setAnnouncement(`Undone: ${event.title}`);
    } catch {
      setPhases((prev) => ({ ...prev, [event.id]: prevPhase }));
    }
  };

  const runRedo = async (event: RecapEvent, actionWord: string) => {
    setPhases((prev) => ({ ...prev, [event.id]: "busy" }));
    try {
      await onRedo?.(event);
      const nextPhase: CardPhase = event.kind === "done" ? "idle" : "acted";
      focusNext.current = () => undoBtnRefs.current.get(event.id)?.focus();
      setPhases((prev) => ({ ...prev, [event.id]: nextPhase }));
      const pastWord =
        event.kind === "done"
          ? "Redone"
          : pastTenseForAction(actionWord, event.kind, event.doneLabel);
      setAnnouncement(`${pastWord}: ${event.title}`);
    } catch {
      setPhases((prev) => ({ ...prev, [event.id]: "undone" }));
    }
  };

  const replayMs = Math.max(0, replay);

  return (
    <section
      className={cx("cf-card cf-recap", className)}
      aria-labelledby={titleId}
      style={{ "--cf-recap-replay": `${replayMs}ms` } as CSSProperties}
    >
      <header className="cf-card-head cf-recap-header">
        <Heading id={titleId} className="cf-card-title">
          {title}
        </Heading>

        <span className="cf-time">
          <time
            dateTime={new Date(timeRange.startMs).toISOString()}
            title={formatFullDateTime(timeRange.startMs, locale)}
          >
            {formatShortTime(timeRange.startMs, locale)}
          </time>
          {" – "}
          <time
            dateTime={new Date(timeRange.endMs).toISOString()}
            title={formatFullDateTime(timeRange.endMs, locale)}
          >
            {formatShortTime(timeRange.endMs, locale)}
          </time>
        </span>
      </header>

      <div className="cf-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {/* Decorative Night Event Peak Area Chart */}
      <div
        className="cf-recap-chart-wrap"
        aria-hidden="true"
        onMouseLeave={() => setActiveEventId(null)}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          preserveAspectRatio="none"
          className="cf-recap-chart-svg"
          data-animate={replayMs > 0 || undefined}
          onMouseMove={handleChartMouseMove}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--cf-accent)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--cf-accent)" stopOpacity="0" />
            </linearGradient>
          </defs>

          <line
            x1="0"
            y1={BASE_Y}
            x2={CHART_W}
            y2={BASE_Y}
            className="cf-recap-baseline"
          />

          {chartData.pts.length > 0 && (
            <>
              <path
                d={chartData.areaPath}
                fill={`url(#${gradientId})`}
                className="cf-recap-area"
              />
              <path
                d={chartData.linePath}
                pathLength={100}
                className="cf-recap-line"
              />
            </>
          )}

          {activePoint && (
            <line
              x1={activePoint.x}
              y1={6}
              x2={activePoint.x}
              y2={BASE_Y}
              className="cf-recap-cursor-line"
            />
          )}

          {chartData.pts.map((pt) => {
            const isActive = activeEventId === pt.event.id;
            return (
              <circle
                key={pt.event.id}
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 5 : 3.3}
                className="cf-recap-dot"
                data-kind={pt.event.kind}
                data-active={isActive || undefined}
              />
            );
          })}
        </svg>

        {activePoint && (
          <div className="cf-recap-chart-tip">
            <span className="cf-recap-tip-dot" data-kind={activePoint.event.kind} />
            <span className="cf-recap-tip-title">{activePoint.event.title}</span>
            <span className="cf-time">{formatShortTime(activePoint.ms, locale)}</span>
          </div>
        )}
      </div>

      {/* Three Equal-Height Lanes: Needs you, Failed, Done */}
      <div className="cf-recap-lanes">
        {LANE_META.map((lane) => {
          const allInLane = laneBuckets[lane.kind];
          const shown = allInLane.slice(0, safeLimit);
          const extraCount = Math.max(0, allInLane.length - shown.length);

          return (
            <div
              key={lane.kind}
              className="cf-recap-lane"
              data-kind={lane.kind}
            >
              <div className="cf-recap-lane-head">
                <LaneHeading className="cf-recap-lane-title">
                  <span>{lane.label}</span>
                  <span className="cf-recap-lane-count">
                    {formatCount(allInLane.length, locale)}
                  </span>
                </LaneHeading>
              </div>

              {shown.length === 0 ? (
                <p className="cf-muted cf-recap-empty">{lane.emptyText}</p>
              ) : (
                <ul className="cf-recap-card-list">
                  {shown.map(({ event, ms }) => {
                    const phase = phases[event.id] ?? "idle";
                    const isBusy = phase === "busy";
                    const isHighlighted = activeEventId === event.id;
                    const iso = new Date(ms).toISOString();
                    const fullDate = formatFullDateTime(ms, locale);
                    const shortTime = formatShortTime(ms, locale);

                    const actionWord =
                      event.action ??
                      (event.kind === "failed" ? "Retry" : "Approve");
                    const resolvedLabel =
                      event.kind === "done"
                        ? phase === "undone"
                          ? "Undone"
                          : event.doneLabel ?? "Done"
                        : phase === "acted"
                          ? pastTenseForAction(actionWord, event.kind, event.doneLabel)
                          : event.kind === "failed"
                            ? "Failed"
                            : "Needs you";

                    const showPrimaryAction =
                      event.kind !== "done" &&
                      phase !== "acted" &&
                      Boolean(onAction);

                    const showUndo =
                      (event.kind !== "done" && phase === "acted") ||
                      (event.kind === "done" && phase !== "undone" && Boolean(onUndo));

                    const showRedo =
                      phase === "undone" &&
                      Boolean(onRedo) &&
                      (event.kind === "done" || !showPrimaryAction);

                    return (
                      <li
                        key={event.id}
                        className="cf-recap-card"
                        data-kind={event.kind}
                        data-phase={phase}
                        data-highlighted={isHighlighted || undefined}
                        onMouseEnter={() => setActiveEventId(event.id)}
                        onMouseLeave={() =>
                          setActiveEventId((cur) => (cur === event.id ? null : cur))
                        }
                        onFocus={() => setActiveEventId(event.id)}
                        onBlur={(e) => {
                          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                            setActiveEventId((cur) => (cur === event.id ? null : cur));
                          }
                        }}
                      >
                        <div className="cf-recap-card-top">
                          {event.logo && (
                            <span className="cf-recap-logo" aria-hidden="true">
                              {event.logo}
                            </span>
                          )}
                          <span className="cf-recap-card-title" title={event.title}>
                            {event.title}
                          </span>
                          {event.count !== undefined && event.count > 1 && (
                            <span className="cf-recap-count-pill">
                              ×{formatCount(event.count, locale)}
                            </span>
                          )}
                          <time
                            className="cf-time"
                            dateTime={iso}
                            title={fullDate}
                          >
                            {shortTime}
                          </time>
                        </div>

                        <p className="cf-recap-card-detail" title={event.detail}>
                          {event.detail ?? "\u00A0"}
                        </p>

                        {/* Single-row bottom strip so acting never shifts layout */}
                        <div className="cf-recap-card-foot">
                          <span
                            className="cf-recap-state-tag"
                            data-kind={event.kind}
                            data-acted={
                              phase === "acted" ||
                              (event.kind === "done" && phase !== "undone") ||
                              undefined
                            }
                          >
                            {isBusy ? "Working…" : resolvedLabel}
                          </span>

                          <div className="cf-recap-actions">
                            {onReview && (
                              <button
                                type="button"
                                disabled={isBusy}
                                aria-label={`Review: ${event.title}`}
                                className="cf-recap-btn cf-recap-btn-ghost"
                                onClick={() => onReview(event)}
                              >
                                Review
                              </button>
                            )}

                            {showPrimaryAction && (
                              <button
                                ref={(el) => {
                                  if (el) primaryBtnRefs.current.set(event.id, el);
                                  else primaryBtnRefs.current.delete(event.id);
                                }}
                                type="button"
                                disabled={isBusy}
                                aria-label={`${actionWord}: ${event.title}`}
                                className="cf-recap-btn cf-recap-btn-primary"
                                onClick={() => void runPrimaryAction(event, actionWord)}
                              >
                                {actionWord}
                              </button>
                            )}

                            {showUndo && (
                              <button
                                ref={(el) => {
                                  if (el) undoBtnRefs.current.set(event.id, el);
                                  else undoBtnRefs.current.delete(event.id);
                                }}
                                type="button"
                                disabled={isBusy}
                                aria-label={`Undo: ${event.title}`}
                                className="cf-recap-btn cf-recap-btn-secondary"
                                onClick={() => void runUndo(event)}
                              >
                                Undo
                              </button>
                            )}

                            {phase === "undone" && Boolean(onRedo) && showPrimaryAction && (
                              <button
                                ref={(el) => {
                                  if (el) redoBtnRefs.current.set(event.id, el);
                                  else redoBtnRefs.current.delete(event.id);
                                }}
                                type="button"
                                disabled={isBusy}
                                aria-label={`Redo: ${event.title}`}
                                className="cf-recap-btn cf-recap-btn-ghost"
                                onClick={() => void runRedo(event, actionWord)}
                              >
                                Redo
                              </button>
                            )}

                            {showRedo && (
                              <button
                                ref={(el) => {
                                  if (el) redoBtnRefs.current.set(event.id, el);
                                  else redoBtnRefs.current.delete(event.id);
                                }}
                                type="button"
                                disabled={isBusy}
                                aria-label={`Redo: ${event.title}`}
                                className="cf-recap-btn cf-recap-btn-secondary"
                                onClick={() => void runRedo(event, actionWord)}
                              >
                                Redo
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {extraCount > 0 && (
                <p className="cf-muted cf-recap-more">
                  +{formatCount(extraCount, locale)} more in {lane.label.toLowerCase()}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
