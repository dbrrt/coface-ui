"use client";
import { useId, useRef, useState } from "react";
import { cx } from "../lib/cx.js";
import { CheckIcon, MinusIcon } from "../lib/icons.js";
import { Button } from "./actions.js";
import { Avatar, Badge, EmptyState } from "./status.js";

export interface HandoffItem {
  id: string;
  label: string;
  /** It did not reach the next agent. */
  lost?: boolean;
  /** Why it was lost, for example "Too long for the context". */
  reason?: string;
}

export interface Handoff {
  id: string;
  /** Names of the agents. */
  from: string;
  to: string;
  /** What the next agent was asked to do. */
  task?: string;
  items: HandoffItem[];
}

export interface HandoffTrailProps {
  title?: string;
  /** In the order they happened. */
  handoffs: Handoff[];
  /** Shows a button to send a lost item after all. If the promise rejects, an error is shown. */
  onResend?: (item: HandoffItem, handoff: Handoff) => void | Promise<unknown>;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Work passed from agent to agent, with what reached the next one and what was lost. */
export function HandoffTrail({ title = "Handoffs", handoffs, onResend, headingLevel = 3, className }: HandoffTrailProps) {
  const [busy, setBusy] = useState<string[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const root = useRef<HTMLElement>(null);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const lost = handoffs.reduce((sum, handoff) => sum + handoff.items.filter((item) => item.lost).length, 0);

  const resend = async (item: HandoffItem, handoff: Handoff) => {
    const key = `${handoff.id}/${item.id}`;
    // The button goes away once the item has arrived.
    root.current?.focus();
    setBusy((list) => [...list, key]);
    setFailed((list) => list.filter((other) => other !== key));
    try {
      await onResend?.(item, handoff);
    } catch {
      setFailed((list) => [...list, key]);
    }
    setBusy((list) => list.filter((other) => other !== key));
  };

  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-handoff", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span role="status">{handoffs.length > 0 && <Badge tone={lost > 0 ? "warning" : "success"}>{lost > 0 ? `${lost} lost` : "Nothing lost"}</Badge>}</span>
      </header>
      {handoffs.length === 0 ? <div className="cf-card-body"><EmptyState title="No handoffs yet" /></div> : (
        <ol className="cf-handoff-trail" aria-labelledby={`${id}-title`}>
          {handoffs.map((handoff) => (
            <li key={handoff.id}>
              <Avatar name={handoff.to} kind="agent" size={24} decorative />
              <div>
                <p className="cf-handoff-route">{handoff.from} <span aria-hidden="true">→</span><span className="cf-sr-only">to</span> {handoff.to}</p>
                <p className="cf-muted">{handoff.task && `${handoff.task} · `}{handoff.items.filter((item) => !item.lost).length} of {handoff.items.length} passed on</p>
                <ul aria-label={`Passed from ${handoff.from} to ${handoff.to}`}>
                  {handoff.items.map((item) => {
                    const key = `${handoff.id}/${item.id}`;
                    return (
                      <li key={item.id} data-lost={item.lost || undefined}>
                        {item.lost ? <MinusIcon /> : <CheckIcon />}
                        <span className="cf-fold-text">
                          <span id={`${id}-${key}`}>{item.label}{item.lost && <span className="cf-sr-only">, lost</span>}</span>
                          {item.lost && item.reason && <span className="cf-muted">{item.reason}</span>}
                          {failed.includes(key) && <span className="cf-error-text" role="alert">That did not work. Try again.</span>}
                        </span>
                        {item.lost && onResend && <Button size="sm" loading={busy.includes(key)} aria-describedby={`${id}-${key}`} onClick={() => void resend(item, handoff)}>Send again</Button>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
