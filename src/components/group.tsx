"use client";
import { useId, useRef, type KeyboardEvent } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { CheckIcon, ChevronRightIcon } from "../lib/icons.js";
import { PixelMark } from "../lib/mark.js";
import type { RunStatus } from "../lib/run.js";
import { StatusBadge } from "./agents.js";
import { Avatar, Spinner } from "./status.js";

export interface GroupMember {
  id: string;
  name: string;
  src?: string;
  /** What it was asked to do. */
  task?: string;
  status?: RunStatus;
  color?: string;
}

export interface AgentGroupProps {
  /** What the group works on. */
  title: string;
  lead: GroupMember;
  members?: GroupMember[];
  /** Alias for `members`. */
  agents?: GroupMember[];
  /** The latest message. `from` and `to` are ids. */
  message?: { from: string; to: string; text: string };
  /** Maximum overlapping logos shown in the folded header (default 4). */
  maxLogos?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/** A lead agent and its helpers in one line that unfolds to who was given what, live state, and latest message. */
export function AgentGroup({
  title,
  lead,
  members,
  agents,
  message,
  maxLogos = 4,
  open,
  defaultOpen = false,
  onOpenChange,
  className,
}: AgentGroupProps) {
  const [expanded, setExpanded] = useControlled(open, defaultOpen, onOpenChange);
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);

  const helpers = members ?? agents ?? [];
  const done = helpers.filter((member) => member.status === "done").length;
  const everyone = [lead, ...helpers];
  const visibleMarks = everyone.slice(0, maxLogos);
  const overflowCount = Math.max(0, everyone.length - maxLogos);
  const name = (id: string) => everyone.find((member) => member.id === id)?.name ?? id;

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape" && expanded) {
      e.stopPropagation();
      setExpanded(false);
      triggerRef.current?.focus();
    }
  };

  return (
    <section className={cx("cf-run-card cf-group", className)} aria-label={title} onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        className="cf-fold"
        aria-expanded={expanded}
        aria-controls={expanded ? panelId : undefined}
        onClick={() => setExpanded(!expanded)}
      >
        <span className="cf-group-marks" aria-hidden="true">
          {visibleMarks.map((member) => (
            <Avatar key={member.id} name={member.name} src={member.src} kind="agent" size={24} decorative />
          ))}
          {overflowCount > 0 && <span className="cf-group-more">+{overflowCount}</span>}
        </span>
        <span className="cf-fold-text">
          <span>{title}</span>
          <span className="cf-muted">
            {lead.name} and {helpers.length} {helpers.length === 1 ? "helper" : "helpers"} · {done} of {helpers.length} done
          </span>
        </span>
        <ChevronRightIcon className="cf-disclosure" />
      </button>
      {expanded && (
        <div id={panelId} className="cf-fold-panel">
          <ul className="cf-group-members" aria-label="Agents">
            {everyone.map((member) => {
              const isLead = member === lead;
              const st = member.status;
              const working = st === "running";
              return (
                <li key={member.id} data-lead={isLead || undefined} data-status={st}>
                  {member.src ? (
                    <Avatar name={member.name} src={member.src} kind="agent" size={24} decorative />
                  ) : (
                    <PixelMark seed={member.name} working={working} size={18} color={member.color} />
                  )}
                  <span className="cf-fold-text">
                    <span>
                      {member.name}
                      {isLead && <span className="cf-muted"> Lead</span>}
                    </span>
                    {member.task && (
                      <span className={cx("cf-muted", working && "cf-pro-shimmer-text")}>{member.task}</span>
                    )}
                  </span>
                  {st === "queued" && <span className="cf-group-ring-queued" aria-hidden="true" />}
                  {st === "running" && <Spinner size={12} />}
                  {st === "done" && (
                    <span style={{ color: "var(--cf-success)", display: "inline-grid" }} aria-hidden="true">
                      <CheckIcon />
                    </span>
                  )}
                  {st && <StatusBadge status={st} />}
                </li>
              );
            })}
          </ul>
          {message && (
            <div className="cf-group-message" role="status">
              <span className="cf-muted">{name(message.from)} to {name(message.to)}</span>
              <p>{message.text}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
