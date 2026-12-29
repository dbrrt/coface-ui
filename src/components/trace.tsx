"use client";
import { useId, useState } from "react";
import { cx } from "../lib/cx.js";
import { ChevronRightIcon } from "../lib/icons.js";
import { formatDuration, statusLabel, statusTone } from "../lib/run.js";
import { flameLevels, traceEnd, traceRows, type TraceSpan } from "../lib/trace.js";
import { Button, IconButton } from "./actions.js";
import { EmptyState } from "./status.js";

export interface TraceProps {
  title?: string;
  spans: TraceSpan[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

export interface TraceWaterfallProps extends TraceProps {
  /** Makes the names buttons. */
  onSelect?: (span: TraceSpan) => void;
  selectedId?: string;
}

const percent = (value: number) => `${value * 100}%`;

/** Every step of a run on one time axis, nested under what started it. */
export function TraceWaterfall({ title = "Trace", spans, onSelect, selectedId, headingLevel = 3, className }: TraceWaterfallProps) {
  const [folded, setFolded] = useState<string[]>([]);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const end = traceEnd(spans);
  return (
    <section className={cx("cf-card cf-trace", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        {spans.length > 0 && <span className="cf-time">{formatDuration(end)}</span>}
      </header>
      {spans.length === 0 ? <div className="cf-card-body"><EmptyState title="Nothing recorded" /></div> : (
        <ul aria-labelledby={titleId}>
          {traceRows(spans, folded).map(({ span, depth, children }) => {
            const status = span.status ?? (span.endMs === undefined ? "running" : "done");
            const open = !folded.includes(span.id);
            const stop = span.endMs ?? end;
            return (
              <li key={span.id} data-tone={statusTone[status]} aria-current={span.id === selectedId || undefined}>
                <span className="cf-trace-name" style={{ paddingLeft: Math.min(depth, 8) * 14 }}>
                  {children > 0 ? (
                    <IconButton
                      size="sm" tooltip={false} aria-expanded={open} label={`Steps under ${span.name}`} icon={<ChevronRightIcon />}
                      onClick={() => setFolded(open ? [...folded, span.id] : folded.filter((id) => id !== span.id))}
                    />
                  ) : <span className="cf-trace-indent" />}
                  {onSelect ? <button type="button" onClick={() => onSelect(span)}>{span.name}</button> : <span>{span.name}</span>}
                  <span className="cf-sr-only">, {statusLabel[status]}, starts at {formatDuration(span.startMs)}</span>
                </span>
                <span className="cf-trace-track" aria-hidden="true">
                  <span data-live={status === "running" || undefined} style={{ left: percent(span.startMs / end), width: percent(Math.max(0, stop - span.startMs) / end) }} />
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

/** Where the time went: wide is slow. Press a step to fill the width with it. */
export function FlameGraph({ title = "Time by step", spans, headingLevel = 3, className }: TraceProps) {
  const [zoomId, setZoomId] = useState<string | null>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const end = traceEnd(spans);
  const zoom = spans.find((span) => span.id === zoomId);
  const from = zoom?.startMs ?? 0;
  const to = zoom ? Math.max(zoom.endMs ?? end, from + 1) : end;
  const levels = flameLevels(spans);
  const shown = traceRows(spans).filter(({ span }) => span === zoom || (span.startMs < to && (span.endMs ?? end) > from));
  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-muted" role="status">{zoom ? zoom.name : "Whole run"}, {formatDuration(to - from)}</span>
        <Button size="sm" disabled={!zoom} onClick={() => setZoomId(null)}>Whole run</Button>
      </header>
      {spans.length === 0 ? <div className="cf-card-body"><EmptyState title="Nothing recorded" /></div> : (
        <ul className="cf-flame" aria-labelledby={titleId} style={{ height: (Math.max(0, ...levels.values()) + 1) * 26 }}>
          {shown.map(({ span }) => {
            const left = Math.max(span.startMs, from);
            const right = Math.min(span.endMs ?? end, to);
            const status = span.status ?? (span.endMs === undefined ? "running" : "done");
            const text = `${span.name}, ${formatDuration((span.endMs ?? end) - span.startMs)}`;
            return (
              <li key={span.id} style={{ top: (levels.get(span.id) ?? 0) * 26, left: percent((left - from) / (to - from)), width: percent((right - left) / (to - from)) }}>
                <button
                  type="button" title={text} aria-label={status === "failed" ? `${text}, failed` : text} aria-pressed={span.id === zoomId}
                  data-tone={status === "failed" ? "danger" : "accent"} onClick={() => setZoomId(span.id === zoomId ? null : span.id)}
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
