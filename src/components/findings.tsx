"use client";
import { useId, useState } from "react";
import { cx } from "../lib/cx.js";
import type { RunStatus, Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { StatusBadge } from "./agents.js";
import { Avatar, Badge } from "./status.js";

export type FindingSeverity = "critical" | "warning" | "note";

export interface Checker {
  id: string;
  name: string;
  /** Checks finished so far. */
  done: number;
  total: number;
  /** Worked out from `done` when left out. */
  status?: RunStatus;
  /** What it is looking at now. */
  activity?: string;
}

export interface Finding {
  id: string;
  /** Id of the checker that found it. */
  checkerId: string;
  title: string;
  severity: FindingSeverity;
  /** For example a file and line, or a record number. */
  location?: string;
}

export interface AgentFindingsProps {
  title?: string;
  checkers: Checker[];
  /** In the order they were found. The most serious are shown first, then the newest. */
  findings: Finding[];
  /** Makes each finding a button. */
  onSelect?: (finding: Finding) => void;
  /** Findings listed before "Show all". */
  limit?: number;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const severities: { value: FindingSeverity; label: string; tone: Tone }[] = [
  { value: "critical", label: "Critical", tone: "danger" },
  { value: "warning", label: "Warning", tone: "warning" },
  { value: "note", label: "Note", tone: "neutral" },
];

/** Agents checking something side by side, and what they have found so far. */
export function AgentFindings({ title = "Checks", checkers, findings, onSelect, limit = 5, headingLevel = 3, className }: AgentFindingsProps) {
  const [all, setAll] = useState(false);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const SubHeading = `h${headingLevel + 1}` as "h3" | "h4" | "h5";
  const sorted = severities.flatMap(({ value }) => findings.filter((finding) => finding.severity === value).reverse());
  const counts = severities.map((severity) => ({ ...severity, count: findings.filter((finding) => finding.severity === severity.value).length }));
  return (
    <section className={cx("cf-card cf-findings", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span className="cf-findings-counts" role="status">
          {findings.length === 0 && <span className="cf-muted">No findings</span>}
          {counts.map(({ value, label, tone, count }) => count > 0 && <Badge key={value} tone={tone}>{label}: {count}</Badge>)}
        </span>
      </header>
      <ul className="cf-findings-checkers" aria-label="Checkers">
        {checkers.map((checker) => {
          const complete = checker.done >= checker.total;
          const share = checker.total > 0 ? Math.min(1, Math.max(0, checker.done / checker.total)) : 1;
          return (
            <li key={checker.id}>
              <Avatar name={checker.name} kind="agent" size={24} decorative />
              <span className="cf-fold-text">
                <span>{checker.name}</span>
                {checker.activity && !complete && <span className="cf-muted">{checker.activity}</span>}
              </span>
              <span className="cf-time">{checker.done} of {checker.total}</span>
              <StatusBadge status={checker.status ?? (complete ? "done" : "running")} />
              <span className="cf-bar" role="progressbar" aria-label={checker.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
                <span style={{ width: `${share * 100}%` }} />
              </span>
            </li>
          );
        })}
      </ul>
      {sorted.length > 0 && (
        <>
          <SubHeading id={`${id}-found`} className="cf-subhead">Findings</SubHeading>
          <ol className="cf-findings-list" aria-labelledby={`${id}-found`}>
            {(all ? sorted : sorted.slice(0, limit)).map((finding) => {
              const severity = severities.find((other) => other.value === finding.severity)!;
              const checker = checkers.find((other) => other.id === finding.checkerId);
              return (
                <li key={finding.id} data-tone={severity.tone}>
                  <span className="cf-dot" aria-hidden="true" />
                  <span className="cf-fold-text">
                    <span>
                      <span className="cf-sr-only">{severity.label}: </span>
                      {onSelect ? <button type="button" onClick={() => onSelect(finding)}>{finding.title}</button> : finding.title}
                    </span>
                    <span className="cf-muted">{[checker?.name, finding.location].filter(Boolean).join(" · ")}</span>
                  </span>
                </li>
              );
            })}
          </ol>
          {sorted.length > limit && (
            <div className="cf-findings-more">
              <Button size="sm" variant="ghost" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${sorted.length}`}</Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
