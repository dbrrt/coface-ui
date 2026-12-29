"use client";
import { useId, type CSSProperties, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { formatDuration, type Tone } from "../lib/run.js";
import { Popover } from "./overlays.js";
import { Avatar } from "./status.js";

export interface SequenceParticipant {
  id: string;
  name: string;
  kind?: "person" | "agent" | "tool";
}

export interface SequenceMessage {
  id: string;
  from: string;
  to: string;
  label: string;
  /** Replies are dashed. */
  kind?: "call" | "reply";
  status?: "ok" | "failed" | "waiting";
  /** Milliseconds since the run started. */
  atMs?: number;
  /** Shown when the message is opened. */
  detail?: ReactNode;
  /** Neighbouring messages with the same group share a frame: "In parallel", "Retry". */
  group?: string;
}

export interface SequenceDiagramProps {
  title?: string;
  /** Left to right. */
  participants: SequenceParticipant[];
  /** Top to bottom. */
  messages: SequenceMessage[];
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const tones: Record<NonNullable<SequenceMessage["status"]>, Tone> = { ok: "neutral", failed: "danger", waiting: "warning" };

/** Who talked to whom in a run, message by message. */
export function SequenceDiagram({ title = "Messages", participants, messages, headingLevel = 3, className }: SequenceDiagramProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const indexOf = new Map(participants.map((participant, index) => [participant.id, index]));
  const nameOf = (id: string) => participants[indexOf.get(id) ?? -1]?.name ?? id;
  const known = messages.filter((message) => indexOf.has(message.from) && indexOf.has(message.to));
  const center = (index: number) => ((index + 0.5) / participants.length) * 100;

  const frames: { group?: string; messages: SequenceMessage[] }[] = [];
  for (const message of known) {
    const last = frames[frames.length - 1];
    if (last && last.group === message.group) last.messages.push(message);
    else frames.push({ group: message.group, messages: [message] });
  }

  const row = (message: SequenceMessage) => {
    const from = indexOf.get(message.from)!;
    const to = indexOf.get(message.to)!;
    const self = from === to;
    const status = message.status ?? "ok";
    const spoken = (
      <span className="cf-sr-only">
        {self ? nameOf(message.from) : `${nameOf(message.from)} to ${nameOf(message.to)}`}{message.kind === "reply" && ", reply"}{status !== "ok" && `, ${status}`}:{" "}
      </span>
    );
    const place: CSSProperties = self
      ? { left: `${center(from)}%`, width: `${50 / participants.length}%` }
      : { left: `${center(Math.min(from, to))}%`, width: `${center(Math.max(from, to)) - center(Math.min(from, to))}%` };
    return (
      <li key={message.id} data-tone={tones[status]}>
        <div className="cf-sequence-message" data-kind={message.kind ?? "call"} data-direction={self ? "self" : to > from ? "right" : "left"} style={place}>
          {message.detail ? (
            <Popover title={message.label} description={self ? nameOf(message.from) : `${nameOf(message.from)} to ${nameOf(message.to)}`} trigger={<button type="button" className="cf-sequence-label">{spoken}{message.label}</button>}>
              <div className="cf-sequence-detail">{message.detail}</div>
            </Popover>
          ) : <span className="cf-sequence-label">{spoken}{message.label}</span>}
          <span className="cf-sequence-arrow" aria-hidden="true" />
        </div>
        {message.atMs !== undefined && <span className="cf-time cf-sequence-time">{formatDuration(message.atMs)}</span>}
      </li>
    );
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-muted">{known.length} {known.length === 1 ? "message" : "messages"}</span>
      </header>
      <div className="cf-sequence-scroll" tabIndex={0} role="region" aria-label={`${title} diagram`}>
        <div className="cf-sequence" style={{ minWidth: participants.length * 150 + 56 }}>
          <ul className="cf-sequence-heads" aria-label="Participants">
            {participants.map((participant) => (
              <li key={participant.id}>
                <span>
                  {participant.kind !== "tool" && <Avatar name={participant.name} kind={participant.kind ?? "agent"} size={18} decorative />}
                  <span>{participant.name}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="cf-sequence-body">
            <div className="cf-sequence-lines" aria-hidden="true">{participants.map((participant, index) => <span key={participant.id} style={{ left: `${center(index)}%` }} />)}</div>
            <ol className="cf-sequence-rows" aria-label="Messages">
              {frames.map((frame) => frame.group === undefined ? frame.messages.map(row) : (
                <li key={frame.messages[0]!.id} className="cf-sequence-frame">
                  <span className="cf-sequence-group">{frame.group}</span>
                  <ol aria-label={frame.group}>{frame.messages.map(row)}</ol>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
