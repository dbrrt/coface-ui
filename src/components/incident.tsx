"use client";
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useNow } from "../lib/hooks.js";
import { CheckIcon, ChevronRightIcon } from "../lib/icons.js";
import { formatDuration, type Tone } from "../lib/run.js";
import { nearest, thin, type Sample } from "../lib/series.js";
import { Button } from "./actions.js";
import { Avatar, Badge } from "./status.js";

export type IncidentState = "active" | "recovering" | "resolved";
export type IncidentSample = Sample;

export interface IncidentMarker {
  id: string;
  /** Epoch milliseconds. */
  at: number;
  label: string;
  /** Something that changed, or something done to repair it. */
  kind?: "change" | "fix";
}

export interface IncidentFailure {
  id: string;
  title: string;
  error: string;
  href?: string;
}

export interface IncidentRemedy {
  /** The repair as an action: "Roll back to v13". */
  label: string;
  doneLabel?: string;
  /** Return a promise to keep the button busy. If it rejects, the reader can try again. */
  onRun: () => void | Promise<unknown>;
}

export interface IncidentCardProps {
  /** What is wrong: "Refunds are failing". */
  title: string;
  agent: string;
  state?: IncidentState;
  /** Failure rate over time, oldest first. Start well before the incident, so the change is visible. */
  samples: IncidentSample[];
  /** The normal value, drawn as a dashed line. */
  baseline?: number;
  /** Percent of 0 to 1 by default. */
  formatValue?: (value: number) => string;
  formatTime?: (at: number) => string;
  /** Epoch milliseconds. */
  startedAt: number;
  endedAt?: number;
  /** Numbered on the chart and listed below it. */
  markers?: IncidentMarker[];
  likelyCause?: { title: string; detail?: ReactNode };
  /** Examples of what failed. The first three are shown. */
  failures?: IncidentFailure[];
  /** Total number of failures, when `failures` is only a sample. */
  failureCount?: number;
  remedy?: IncidentRemedy;
  onViewFailures?: () => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const stateLabel: Record<IncidentState, string> = { active: "Active", recovering: "Recovering", resolved: "Resolved" };
const stateTone: Record<IncidentState, Tone> = { active: "danger", recovering: "warning", resolved: "success" };
const percent = (value: number) => `${(value * 100).toFixed(value > 0 && value < 0.1 ? 1 : 0).replace(/\.0$/, "")}%`;
const clock = (at: number) => new Date(at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Positions in percent, so the chart follows its container without measuring. */
function createScale(samples: Sample[], baseline = 0) {
  const from = samples[0]!.at;
  const span = samples[samples.length - 1]!.at - from || 1;
  const top = Math.max(baseline, ...samples.map((sample) => sample.value)) * 1.12 || 1;
  return {
    from,
    span,
    x: (at: number) => ((at - from) / span) * 100,
    y: (value: number) => 100 - (value / top) * 100,
  };
}

function Line({ samples, baseline, area }: { samples: Sample[]; baseline?: number; area?: boolean }) {
  const { x, y } = createScale(samples, baseline);
  const line = `M${samples.map((sample) => `${x(sample.at).toFixed(2)} ${y(sample.value).toFixed(2)}`).join("L")}`;
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {area && <path className="cf-incident-area" d={`${line}L100 100L0 100Z`} />}
      {area && baseline !== undefined && <path className="cf-incident-baseline" d={`M0 ${y(baseline)}H100`} />}
      <path className="cf-incident-line" d={line} />
    </svg>
  );
}

interface ChartProps {
  samples: Sample[];
  baseline?: number;
  markers: IncidentMarker[];
  startedAt: number;
  endedAt?: number;
  live: boolean;
  formatValue: (value: number) => string;
  formatTime: (at: number) => string;
}

function Chart({ samples, baseline, markers, startedAt, endedAt, live, formatValue, formatTime }: ChartProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const { from, span, x, y } = createScale(samples, baseline);
  const last = samples[samples.length - 1]!;
  const point = hovered === null ? null : samples[Math.min(hovered, samples.length - 1)]!;
  const shown = point ?? last;
  const inside = (at: number) => Math.min(100, Math.max(0, x(at)));
  const peak = Math.max(...samples.map((sample) => sample.value));
  const track = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width > 0) setHovered(nearest(samples, from + ((event.clientX - box.left) / box.width) * span));
  };
  return (
    <div className="cf-incident-chart">
      <p className="cf-incident-reading">
        <strong>{formatValue(shown.value)}</strong>
        <span className="cf-muted">{point ? formatTime(point.at) : live ? "failing now" : "failing at the end"}</span>
        {baseline !== undefined && <span className="cf-muted cf-incident-usual">Usually {formatValue(baseline)}</span>}
      </p>
      <div
        className="cf-incident-plot" role="img"
        aria-label={`Failure rate ${formatValue(last.value)}, peak ${formatValue(peak)}${baseline === undefined ? "" : `, usually ${formatValue(baseline)}`}`}
        onPointerDown={track} onPointerMove={track} onPointerLeave={() => setHovered(null)}
      >
        <span className="cf-incident-span" style={{ left: `${inside(startedAt)}%`, right: `${100 - inside(endedAt ?? last.at)}%` }} />
        <Line samples={samples} baseline={baseline} area />
        {markers.map((marker, index) => marker.at >= from && marker.at <= last.at && (
          <span key={marker.id} className="cf-incident-mark" data-kind={marker.kind ?? "change"} style={{ left: `${x(marker.at)}%` }}>
            <span>{index + 1}</span>
          </span>
        ))}
        {point && <span className="cf-incident-cursor" style={{ left: `${x(point.at)}%` }} />}
        <span className="cf-incident-point" data-live={(live && !point) || undefined} style={{ left: `${x(shown.at)}%`, top: `${y(shown.value)}%` }} />
      </div>
    </div>
  );
}

/** One agent that started failing: how badly, what changed before it, and the way back. */
export function IncidentCard({
  title, agent, state = "active", samples, baseline, formatValue = percent, formatTime = clock, startedAt, endedAt,
  markers = [], likelyCause, failures = [], failureCount = failures.length, remedy, onViewFailures,
  open, defaultOpen = false, onOpenChange, headingLevel = 3, className,
}: IncidentCardProps) {
  const [expanded, setExpanded] = useControlled(open, defaultOpen, onOpenChange);
  const [repair, setRepair] = useState<"idle" | "busy" | "failed" | "done">("idle");
  const root = useRef<HTMLElement>(null);
  const refocus = useRef(false);
  const id = useId();
  const line = useMemo(() => thin(samples), [samples]);
  const now = useNow(endedAt === undefined);
  const until = endedAt ?? now;
  const Heading = `h${headingLevel}` as const;
  const doneLabel = remedy?.doneLabel ?? "Done";
  const drawable = line.length > 1;

  const run = async (button: HTMLElement) => {
    if (!remedy) return;
    setRepair("busy");
    try {
      await remedy.onRun();
      // The button is about to go away. Keep focus on the card, unless the reader has moved on.
      refocus.current = document.activeElement === button;
      setRepair("done");
    } catch {
      setRepair("failed");
    }
  };
  useEffect(() => {
    if (repair === "done" && refocus.current) root.current?.focus();
    refocus.current = false;
  }, [repair]);

  return (
    <section ref={root} tabIndex={-1} aria-labelledby={`${id}-title`} className={cx("cf-run-card cf-incident", className)} data-tone={stateTone[state]}>
      <Heading className="cf-incident-heading">
        <button
          type="button" className="cf-incident-row" aria-expanded={expanded} aria-controls={expanded ? `${id}-panel` : undefined}
          onClick={() => setExpanded(!expanded)}
        >
          <Avatar name={agent} kind="agent" decorative />
          <span className="cf-incident-title">
            <span id={`${id}-title`} title={title}>{title}</span>
            <span className="cf-muted">
              {agent}
              {until !== null && <span className="cf-incident-elapsed">{" · "}{formatDuration(Math.floor(Math.max(0, until - startedAt) / 1000) * 1000)}</span>}
            </span>
          </span>
          {!expanded && drawable && <span className="cf-incident-spark"><Line samples={line} baseline={baseline} /></span>}
          <Badge tone={stateTone[state]} dot={state === "active" ? "live" : true}>{stateLabel[state]}</Badge>
          <ChevronRightIcon className="cf-disclosure" />
        </button>
      </Heading>
      {expanded && (
        <div id={`${id}-panel`} className="cf-incident-panel">
          {drawable
            ? <Chart samples={line} live={state !== "resolved"} {...{ baseline, markers, startedAt, endedAt, formatValue, formatTime }} />
            : <p className="cf-muted">Not enough data for a chart yet.</p>}
          {markers.length > 0 && (
            <ol className="cf-incident-markers" aria-label="Changes">
              {markers.map((marker, index) => (
                <li key={marker.id}>
                  <span className="cf-incident-number" data-kind={marker.kind ?? "change"} aria-hidden="true">{index + 1}</span>
                  <span>{marker.label}{marker.kind === "fix" && <span className="cf-muted"> (fix)</span>}</span>
                  <time className="cf-time" dateTime={new Date(marker.at).toISOString()} suppressHydrationWarning>{formatTime(marker.at)}</time>
                </li>
              ))}
            </ol>
          )}
          {likelyCause && (
            <div className="cf-incident-cause">
              <span className="cf-muted">Likely cause</span>
              <strong>{likelyCause.title}</strong>
              {likelyCause.detail && <span className="cf-muted">{likelyCause.detail}</span>}
            </div>
          )}
          {failureCount > 0 && (
            <div>
              <p className="cf-muted">{failureCount} failed {failureCount === 1 ? "run" : "runs"}</p>
              {failures.length > 0 && (
                <ul className="cf-incident-failures">
                  {failures.slice(0, 3).map((failure) => (
                    <li key={failure.id}>
                      {failure.href ? <a href={failure.href}>{failure.title}</a> : <span>{failure.title}</span>}
                      <span className="cf-incident-error">{failure.error}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {repair === "failed" && remedy && <p className="cf-incident-alert" role="alert">“{remedy.label}” did not work.</p>}
          {(onViewFailures || (remedy && (state !== "resolved" || repair !== "idle"))) && (
            <footer className="cf-incident-foot">
              {onViewFailures && <Button onClick={onViewFailures}>View runs</Button>}
              {remedy && (repair === "done" ? (
                <Badge tone="success" icon={<CheckIcon />}>{doneLabel}</Badge>
              ) : (state !== "resolved" || repair !== "idle") && (
                <Button variant="primary" loading={repair === "busy"} onClick={(event) => void run(event.currentTarget)}>
                  {repair === "failed" ? "Try again" : remedy.label}
                </Button>
              ))}
            </footer>
          )}
        </div>
      )}
      <span role="status" className="cf-sr-only">{stateLabel[state]}{repair === "done" && `, ${doneLabel}`}</span>
    </section>
  );
}
