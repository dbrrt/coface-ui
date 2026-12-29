"use client";
import { useId, useState } from "react";
import { cx } from "../lib/cx.js";
import type { Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { Badge, EmptyState } from "./status.js";

export type RecapKind = "attention" | "failed" | "done";

export interface RecapItem {
  id: string;
  kind: RecapKind;
  /** Epoch milliseconds. */
  at: number;
  title: string;
  agent?: string;
  detail?: string;
  /** Shows a button, for example "Approve" or "Retry". */
  actionLabel?: string;
  /** Set once acted on, for example "Approved". Replaces the button. */
  outcome?: string;
}

export interface AwayRecapProps {
  title?: string;
  /** Epoch milliseconds. */
  since: number;
  until: number;
  items: RecapItem[];
  /** Return a promise to keep the button busy. If it rejects, an error is shown. */
  onAction?: (item: RecapItem) => void | Promise<unknown>;
  /** Items per group before "Show all". */
  limit?: number;
  formatTime?: (at: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const groups: { kind: RecapKind; label: string; tone: Tone }[] = [
  { kind: "attention", label: "Needs you", tone: "warning" },
  { kind: "failed", label: "Failed", tone: "danger" },
  { kind: "done", label: "Done", tone: "success" },
];
const BUCKETS = 32;
const clock = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/** What agents did while someone was away. What needs a decision comes first. */
export function AwayRecap({
  title = "While you were away", since, until, items, onAction, limit = 3, formatTime = clock, headingLevel = 3, className,
}: AwayRecapProps) {
  const [shown, setShown] = useState<RecapKind[]>([]);
  const [busy, setBusy] = useState<string[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const GroupHeading = `h${headingLevel + 1}` as "h3" | "h4" | "h5";
  const of = (kind: RecapKind) => items.filter((item) => item.kind === kind).sort((a, b) => b.at - a.at);
  const buckets = Array.from({ length: BUCKETS }, () => ({ attention: 0, failed: 0, done: 0 }));
  for (const item of items) {
    if (item.at < since || item.at > until) continue;
    buckets[Math.min(BUCKETS - 1, Math.floor(((item.at - since) / (until - since || 1)) * BUCKETS))]![item.kind]++;
  }
  const peak = Math.max(1, ...buckets.map((bucket) => bucket.attention + bucket.failed + bucket.done));

  const act = async (item: RecapItem, button: HTMLElement) => {
    // The button may go away, so keep focus on the item.
    button.closest("li")?.focus();
    setBusy((list) => [...list, item.id]);
    setFailed((list) => list.filter((other) => other !== item.id));
    try {
      await onAction?.(item);
    } catch {
      setFailed((list) => [...list, item.id]);
    }
    setBusy((list) => list.filter((other) => other !== item.id));
  };

  return (
    <section className={cx("cf-card cf-recap", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span className="cf-time" suppressHydrationWarning>{formatTime(since)} – {formatTime(until)}</span>
      </header>
      {items.length === 0 ? <div className="cf-card-body"><EmptyState title="Nothing happened" /></div> : (
        <>
          <div className="cf-recap-chart" role="img" aria-label={groups.map(({ kind, label }) => `${label}: ${of(kind).length}`).join(", ")}>
            {buckets.map((bucket, index) => (
              <span key={index}>
                {groups.map(({ kind, tone }) => bucket[kind] > 0 && <span key={kind} data-tone={tone} style={{ height: `${(bucket[kind] / peak) * 100}%` }} />)}
              </span>
            ))}
          </div>
          {groups.map(({ kind, label, tone }) => {
            const list = of(kind);
            if (list.length === 0) return null;
            const visible = shown.includes(kind) ? list : list.slice(0, limit);
            return (
              <div key={kind} className="cf-recap-group">
                <GroupHeading id={`${id}-${kind}`} data-tone={tone}><span className="cf-dot" aria-hidden="true" />{label}<span className="cf-muted">{list.length}</span></GroupHeading>
                <ul aria-labelledby={`${id}-${kind}`}>
                  {visible.map((item) => (
                    <li key={item.id} tabIndex={-1}>
                      <div>
                        <p id={`${id}-${item.id}`}>{item.title}</p>
                        <p className="cf-muted">
                          {item.agent && `${item.agent} · `}<time dateTime={new Date(item.at).toISOString()} suppressHydrationWarning>{formatTime(item.at)}</time>
                          {item.detail && ` · ${item.detail}`}
                        </p>
                        {failed.includes(item.id) && <p className="cf-recap-error" role="alert">That did not work. Try again.</p>}
                      </div>
                      <span role="status">{item.outcome && <Badge>{item.outcome}</Badge>}</span>
                      {!item.outcome && item.actionLabel && onAction && (
                        <Button
                          size="sm" variant={kind === "attention" ? "primary" : "secondary"} loading={busy.includes(item.id)} aria-describedby={`${id}-${item.id}`}
                          onClick={(event) => void act(item, event.currentTarget)}
                        >
                          {item.actionLabel}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
                {list.length > limit && (
                  <Button
                    size="sm" variant="ghost" aria-expanded={shown.includes(kind)}
                    onClick={() => setShown(shown.includes(kind) ? shown.filter((other) => other !== kind) : [...shown, kind])}
                  >
                    {shown.includes(kind) ? "Show fewer" : `Show all ${list.length}`}
                  </Button>
                )}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
