"use client";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { ChevronDownIcon } from "../lib/icons.js";
import { Tooltip } from "./overlays.js";

export interface ThinkingSource {
  id?: string;
  label: string;
  href?: string;
  domain?: string;
  icon?: ReactNode;
}

export interface ThinkingStep {
  id?: string;
  kind?: "search" | "think" | "read" | "plan";
  label: string;
  detail?: string;
  sources?: ThinkingSource[];
  /** Hidden behind a "+N more" chip until expanded. */
  moreSources?: ThinkingSource[];
}

export interface ThinkingStateProps {
  /** Searches and thinking steps revealed in order. */
  steps: ThinkingStep[];
  /** Label of the final completed row. */
  doneLabel?: string;
  /** Pause between revealed steps in ms. Set 0 to show all steps immediately. */
  stepMs?: number;
  /** Restarts the sequence shortly after finishing (ignored under reduced motion). */
  loop?: boolean;
  /** Called once all steps have completed, with elapsed seconds. */
  onDone?: (seconds: number) => void;
  /** Controlled open/collapsed state of the step list. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

const prefersReduced = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

function hostOf(href?: string): string | undefined {
  if (!href) return undefined;
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem === 0 ? `${mins}m` : `${mins}m ${rem}s`;
}

function SourceChip({ source, index }: { source: ThinkingSource; index: number }) {
  const domain = source.domain ?? hostOf(source.href);
  const style = { "--i": Math.min(index, 12) } as CSSProperties;
  const content = (
    <>
      {source.icon ? (
        <span className="cf-ts-source-icon" aria-hidden="true">{source.icon}</span>
      ) : (
        <span className="cf-ts-source-dot" aria-hidden="true" />
      )}
      <span className="cf-ts-source-label">{source.label}</span>
      {domain && <span className="cf-ts-source-domain">{domain}</span>}
    </>
  );

  if (source.href) {
    return (
      <Tooltip content={source.href}>
        <a
          className="cf-ts-source"
          data-link=""
          href={source.href}
          target="_blank"
          rel="noopener noreferrer"
          style={style}
        >
          {content}
        </a>
      </Tooltip>
    );
  }
  return (
    <span className="cf-ts-source" style={style}>
      {content}
    </span>
  );
}

/** Working reasoning panel with a live timer, step timeline, sources, and completion state. */
export function ThinkingState({
  steps,
  doneLabel = "Finished thinking",
  stepMs = 1300,
  loop = false,
  onDone,
  open,
  defaultOpen = true,
  onOpenChange,
  className,
}: ThinkingStateProps) {
  const panelId = useId();
  const [isOpen, setIsOpen] = useControlled(open, defaultOpen, onOpenChange);
  const instant = steps.length === 0 || stepMs <= 0 || prefersReduced();
  const [cycle, setCycle] = useState(0);
  const [revealed, setRevealed] = useState(() => (instant ? steps.length + 1 : 1));
  const [elapsed, setElapsed] = useState(0);
  const [expandedMore, setExpandedMore] = useState<Record<string, boolean>>({});
  const startedAt = useRef(Date.now());
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const totalSteps = steps.length;
  const done = revealed > totalSteps;

  // Reset when steps length or cycle changes.
  useEffect(() => {
    const immediate = totalSteps === 0 || stepMs <= 0 || prefersReduced();
    startedAt.current = Date.now();
    setExpandedMore({});
    if (immediate) {
      setRevealed(totalSteps + 1);
      setElapsed(0);
      return;
    }
    setRevealed(1);
    setElapsed(0);
  }, [totalSteps, stepMs, cycle]);

  // Step reveal timer.
  useEffect(() => {
    if (done || totalSteps === 0 || stepMs <= 0 || prefersReduced()) return;
    const timer = window.setTimeout(() => {
      setRevealed((count) => count + 1);
    }, stepMs);
    return () => window.clearTimeout(timer);
  }, [revealed, done, totalSteps, stepMs]);

  // Live elapsed clock while thinking (elapsed time is information, keeps ticking).
  useEffect(() => {
    if (done) return;
    const id = window.setInterval(() => {
      setElapsed(Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [done, cycle]);

  // Fire onDone once per completion and optionally restart when looping.
  const notifiedCycle = useRef(-1);
  useEffect(() => {
    if (!done) return;
    const finalSeconds = Math.max(elapsed, Math.round((Date.now() - startedAt.current) / 1000));
    setElapsed(finalSeconds);
    if (notifiedCycle.current !== cycle) {
      notifiedCycle.current = cycle;
      onDoneRef.current?.(finalSeconds);
    }
    if (!loop || prefersReduced() || stepMs <= 0) return;
    const restart = window.setTimeout(() => setCycle((c) => c + 1), 2800);
    return () => window.clearTimeout(restart);
  }, [done, loop, stepMs, cycle]);

  const visibleSteps = steps.slice(0, Math.min(revealed, totalSteps));
  const activeIndex = done ? -1 : visibleSteps.length - 1;
  const headerText = done ? `Worked for ${formatSeconds(elapsed)}` : `Thinking…`;
  const liveAnnouncement = done
    ? `${headerText}. ${doneLabel}.`
    : visibleSteps[activeIndex]?.label ?? "";

  return (
    <section className={cx("cf-card cf-ts", className)} data-done={done || undefined}>
      <button
        type="button"
        className="cf-ts-head"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="cf-ts-head-left">
          <span className="cf-ts-indicator" aria-hidden="true">
            {done ? (
              <svg className="cf-ts-head-check" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3.5 8.5l3 3 6-7" pathLength={1} />
              </svg>
            ) : (
              <span className="cf-ts-live-dot">
                <span className="cf-ts-live-ring" />
              </span>
            )}
          </span>
          <span className={cx("cf-ts-title", !done && "cf-ts-shimmer")}>{headerText}</span>
          {!done && (
            <span className="cf-time cf-ts-clock">{formatSeconds(elapsed)}</span>
          )}
        </span>
        <ChevronDownIcon className="cf-ts-chevron" />
      </button>

      <div className="cf-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <div id={panelId} className="cf-ts-fold" data-open={isOpen || undefined}>
        <div className="cf-ts-clip" inert={!isOpen || undefined}>
          <ol className="cf-ts-list" key={cycle}>
            {visibleSteps.map((step, index) => {
              const key = step.id ?? String(index);
              const isActive = index === activeIndex;
              const hasNext = index < visibleSteps.length - 1 || done;
              const showMore = Boolean(expandedMore[key]);
              const sources = step.sources ?? [];
              const moreSources = step.moreSources ?? [];
              const displayedSources = showMore ? [...sources, ...moreSources] : sources;

              return (
                <li
                  key={key}
                  className="cf-ts-step"
                  data-active={isActive || undefined}
                  data-kind={step.kind ?? "think"}
                >
                  <div className="cf-ts-rail" aria-hidden="true">
                    <span className="cf-ts-node">
                      {isActive && <span className="cf-ts-node-ring" />}
                    </span>
                    {hasNext && <span className="cf-ts-line" />}
                  </div>
                  <div className="cf-ts-content">
                    <div className={cx("cf-ts-label", isActive && "cf-ts-shimmer")}>
                      {step.label}
                    </div>
                    {step.detail && <p className="cf-muted cf-ts-detail">{step.detail}</p>}
                    {(displayedSources.length > 0 || moreSources.length > 0) && (
                      <div className="cf-ts-sources">
                        {displayedSources.map((source, sIdx) => (
                          <SourceChip
                            key={source.id ?? `${source.label}-${sIdx}`}
                            source={source}
                            index={sIdx}
                          />
                        ))}
                        {!showMore && moreSources.length > 0 && (
                          <button
                            type="button"
                            className="cf-ts-more"
                            onClick={() => setExpandedMore((prev) => ({ ...prev, [key]: true }))}
                          >
                            +{moreSources.length} more
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}

            {done && (
              <li className="cf-ts-step cf-ts-done-row">
                <div className="cf-ts-rail" aria-hidden="true">
                  <span className="cf-ts-check-badge">
                    <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <path className="cf-ts-tick" d="M3.5 8.5l3 3 6-7" pathLength={1} />
                    </svg>
                  </span>
                </div>
                <div className="cf-ts-content">
                  <div className="cf-ts-label cf-ts-done-label">{doneLabel}</div>
                </div>
              </li>
            )}
          </ol>
        </div>
      </div>
    </section>
  );
}
