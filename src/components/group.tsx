"use client";
import { useId } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { ChevronRightIcon } from "../lib/icons.js";
import type { RunStatus } from "../lib/run.js";
import { StatusBadge } from "./agents.js";
import { Avatar } from "./status.js";

export interface GroupMember {
  id: string;
  name: string;
  src?: string;
  /** What it was asked to do. */
  task?: string;
  status?: RunStatus;
}

export interface AgentGroupProps {
  /** What the group works on. */
  title: string;
  lead: GroupMember;
  members: GroupMember[];
  /** The latest message. `from` and `to` are ids. */
  message?: { from: string; to: string; text: string };
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/** A lead agent and its helpers in one line that unfolds to who was given what. */
export function AgentGroup({ title, lead, members, message, open, defaultOpen = false, onOpenChange, className }: AgentGroupProps) {
  const [expanded, setExpanded] = useControlled(open, defaultOpen, onOpenChange);
  const panelId = useId();
  const done = members.filter((member) => member.status === "done").length;
  const everyone = [lead, ...members];
  const name = (id: string) => everyone.find((member) => member.id === id)?.name ?? id;
  return (
    <section className={cx("cf-run-card cf-group", className)} aria-label={title}>
      <button type="button" className="cf-fold" aria-expanded={expanded} aria-controls={expanded ? panelId : undefined} onClick={() => setExpanded(!expanded)}>
        <span className="cf-group-marks" aria-hidden="true">
          {everyone.slice(0, 5).map((member) => <Avatar key={member.id} name={member.name} src={member.src} kind="agent" size={24} decorative />)}
        </span>
        <span className="cf-fold-text">
          <span>{title}</span>
          <span className="cf-muted">{lead.name} and {members.length} {members.length === 1 ? "helper" : "helpers"} · {done} of {members.length} done</span>
        </span>
        <ChevronRightIcon className="cf-disclosure" />
      </button>
      {expanded && (
        <div id={panelId} className="cf-fold-panel">
          <ul className="cf-group-members" aria-label="Agents">
            {everyone.map((member) => (
              <li key={member.id} data-lead={member === lead || undefined}>
                <Avatar name={member.name} src={member.src} kind="agent" size={24} decorative />
                <span className="cf-fold-text">
                  <span>{member.name}{member === lead && <span className="cf-muted"> Lead</span>}</span>
                  {member.task && <span className="cf-muted">{member.task}</span>}
                </span>
                {member.status && <StatusBadge status={member.status} />}
              </li>
            ))}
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
