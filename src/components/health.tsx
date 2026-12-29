"use client";
import { useId } from "react";
import { cx } from "../lib/cx.js";
import { mergeSlots, successRate, summarize, type HealthSlot } from "../lib/health.js";
import { useControlled } from "../lib/hooks.js";
import { ChevronRightIcon } from "../lib/icons.js";
import { formatDuration } from "../lib/run.js";
import { Badge } from "./status.js";

export type { HealthSlot } from "../lib/health.js";

export interface HealthAgent {
  id: string;
  name: string;
  /** Oldest first. Use the same start times for every agent, so their bars line up. */
  slots: HealthSlot[];
}

export interface AgentHealthProps {
  title?: string;
  agents: HealthAgent[];
  /** Share of failed runs, 0 to 1, from which an agent is flagged. */
  warnAt?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  formatTime?: (at: number) => string;
  className?: string;
}

const clock = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

function Strip({ slots, label }: { slots: HealthSlot[]; label: string }) {
  return (
    <span className="cf-health-strip" role="img" aria-label={label}>
      {slots.map((slot) => (
        <span key={slot.at} data-empty={slot.runs === 0 || undefined}>
          {slot.failed > 0 && <span style={{ height: `${Math.max(15, Math.min(1, slot.failed / slot.runs) * 100)}%` }} />}
        </span>
      ))}
    </span>
  );
}

/** How reliably agents run: one strip for all of them that unfolds to one per agent and what went wrong. */
export function AgentHealth({
  title = "Agent health", agents, warnAt = 0.05, open, defaultOpen = false, onOpenChange, formatTime = clock, className,
}: AgentHealthProps) {
  const [expanded, setExpanded] = useControlled(open, defaultOpen, onOpenChange);
  const panelId = useId();
  const merged = mergeSlots(agents.map((agent) => agent.slots));
  const total = summarize(merged);
  const rows = agents.map((agent) => {
    const summary = summarize(agent.slots);
    return { ...agent, summary, flagged: summary.runs > 0 && summary.failed > 0 && summary.failed / summary.runs >= warnAt };
  });
  const flagged = rows.filter((row) => row.flagged);
  const describe = (summary: ReturnType<typeof summarize>) =>
    `${successRate(summary)}${summary.runs > 0 ? " succeeded" : ""}${summary.responseMs !== undefined ? ` · ${formatDuration(summary.responseMs)}` : ""}`;
  const stripLabel = (name: string, summary: ReturnType<typeof summarize>) => `${name}: ${summary.failed} of ${summary.runs} runs failed`;
  return (
    <section className={cx("cf-run-card cf-health", className)} aria-label={title}>
      <button type="button" className="cf-fold" aria-expanded={expanded} aria-controls={expanded ? panelId : undefined} onClick={() => setExpanded(!expanded)}>
        <span className="cf-fold-text">
          <span>{title}</span>
          <span className="cf-muted">{describe(total)}</span>
        </span>
        {flagged.length > 0
          ? <Badge tone="warning" dot>{flagged.length === 1 ? flagged[0]!.name : `${flagged.length} agents`}{" "}<span className="cf-sr-only">failing often</span></Badge>
          : total.runs > 0 && <Badge tone="success" dot>Healthy</Badge>}
        <ChevronRightIcon className="cf-disclosure" />
      </button>
      {!expanded && <div className="cf-health-total"><Strip slots={merged} label={stripLabel("All agents", total)} /></div>}
      {expanded && (
        <ul id={panelId} className="cf-fold-panel cf-health-agents" aria-label="Agents">
          {rows.map((row) => {
            const problems = row.slots.filter((slot) => slot.failed > 0 && slot.note).slice(-3).reverse();
            return (
              <li key={row.id}>
                <div className="cf-health-line">
                  <span>{row.name}</span>
                  <span className="cf-time" data-flagged={row.flagged || undefined}>{describe(row.summary)}</span>
                </div>
                <Strip slots={row.slots} label={stripLabel(row.name, row.summary)} />
                {problems.length > 0 && (
                  <ul className="cf-health-problems" aria-label={`Problems of ${row.name}`}>
                    {problems.map((slot) => (
                      <li key={slot.at} className="cf-muted"><time dateTime={new Date(slot.at).toISOString()} suppressHydrationWarning>{formatTime(slot.at)}</time> · {slot.note} ({slot.failed} of {slot.runs})</li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
