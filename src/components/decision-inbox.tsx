"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { CheckIcon, ChevronDownIcon } from "../lib/icons.js";
import { Button } from "./actions.js";

export interface InboxAnswer {
  label: string;
  /** The confirmation, such as "Refund approved". */
  done?: string;
}

export interface InboxDecision {
  id: string;
  title: string;
  detail?: ReactNode;
  primary: string | InboxAnswer;
  secondary: string | InboxAnswer;
  /** Starts folded. It opens when the decision before it is answered. */
  collapsed?: boolean;
}

export interface DecisionInboxProps {
  /** Open decisions. An answered one may be removed at once: its confirmation still shows. */
  decisions: InboxDecision[];
  /** Returning a promise keeps the decision busy, and brings the answers back if it is rejected. */
  onDecide?: (decision: InboxDecision, answer: "primary" | "secondary") => void | Promise<unknown>;
  title?: string;
  emptyText?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

interface Answered {
  decision: InboxDecision;
  /** The row above it, to keep its place once it has left the list. */
  after?: string;
  stage: "busy" | "failed" | "confirmed" | "folding" | "gone";
  answer: "primary" | "secondary";
}

const CONFIRM_MS = 1_400;
const FOLD_MS = 280;
const toAnswer = (answer: string | InboxAnswer): InboxAnswer => (typeof answer === "string" ? { label: answer } : answer);
const doneText = ({ decision, answer }: Answered) => {
  const { label, done } = toAnswer(decision[answer]);
  return done ?? `Answered: ${label}`;
};

/** Open decisions with two quick answers each. An answer is confirmed, folds away, and opens the next one. */
export function DecisionInbox({
  decisions, onDecide, title = "Decisions", emptyText = "Nothing to decide", headingLevel = 3, className,
}: DecisionInboxProps) {
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const RowHeading = `h${headingLevel + 1}` as "h3" | "h4" | "h5";
  const [answered, setAnswered] = useState<ReadonlyMap<string, Answered>>(new Map());
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [announcement, setAnnouncement] = useState("");

  const nodes = useRef(new Map<string, HTMLLIElement>());
  const heading = useRef<HTMLHeadingElement>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const rows = decisions.filter((decision) => answered.get(decision.id)?.stage !== "gone");
  for (const { decision, after, stage } of answered.values()) {
    if (stage === "gone" || stage === "failed" || rows.some((row) => row.id === decision.id)) continue;
    rows.splice(rows.findIndex((row) => row.id === after) + 1, 0, decision);
  }
  const isWaiting = (decision: InboxDecision) => {
    const stage = answered.get(decision.id)?.stage;
    return stage === undefined || stage === "busy" || stage === "failed";
  };
  const waiting = rows.filter(isWaiting);
  const isOpen = (decision: InboxDecision) => open[decision.id] ?? !decision.collapsed;

  const latest = useRef({ rows, isWaiting, isOpen });
  // Runs once the change is on the page.
  const focusNext = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    latest.current = { rows, isWaiting, isOpen };
    focusNext.current?.();
    focusNext.current = null;
  });

  const later = (ms: number, action: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      action();
    }, ms);
    timers.current.add(timer);
  };
  const setStage = (rowId: string, stage: Answered["stage"]) =>
    setAnswered((all) => {
      const entry = all.get(rowId);
      return entry ? new Map(all).set(rowId, { ...entry, stage }) : all;
    });
  const hasFocus = (rowId: string) => nodes.current.get(rowId)?.contains(document.activeElement) ?? false;

  const fold = (rowId: string) => {
    const now = latest.current;
    const at = now.rows.findIndex((row) => row.id === rowId);
    const next = [...now.rows.slice(at + 1), ...now.rows.slice(0, Math.max(0, at))].find(now.isWaiting);
    if (hasFocus(rowId)) {
      focusNext.current = () => {
        // The title, not an answer, so that a second press cannot answer the next decision.
        const target = next && nodes.current.get(next.id)?.querySelector<HTMLElement>("button");
        (target ?? heading.current)?.focus();
      };
    }
    if (next && !now.isOpen(next)) setOpen((all) => ({ ...all, [next.id]: true }));
    setStage(rowId, "folding");
    later(FOLD_MS, () => setStage(rowId, "gone"));
  };

  const decide = async (decision: InboxDecision, answer: Answered["answer"]) => {
    const entry: Answered = { decision, answer, after: rows[rows.indexOf(decision) - 1]?.id, stage: "busy" };
    setAnswered((all) => new Map(all).set(decision.id, entry));
    try {
      const result = onDecide?.(decision, answer);
      if (result instanceof Promise) await result;
    } catch {
      setStage(decision.id, "failed");
      setAnnouncement(`Could not save the answer: ${decision.title}`);
      return;
    }
    if (hasFocus(decision.id)) {
      focusNext.current = () => nodes.current.get(decision.id)?.querySelector<HTMLElement>("[data-confirmation]")?.focus();
    }
    setStage(decision.id, "confirmed");
    const left = latest.current.rows.filter((row) => row.id !== decision.id && latest.current.isWaiting(row)).length;
    setAnnouncement(`${decision.title}: ${doneText(entry)}. ${left === 0 ? "None" : left} left.`);
    later(CONFIRM_MS, () => fold(decision.id));
  };

  return (
    <section className={cx("cf-card cf-dib", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} ref={heading} tabIndex={-1} className="cf-card-title cf-dib-title">{title}</Heading>
        <span className="cf-time">{waiting.length} open</span>
      </header>
      <p className="cf-sr-only" role="status">{announcement}</p>

      {rows.length === 0 ? <p className="cf-muted cf-dib-empty">{emptyText}</p> : (
        <ul className="cf-dib-list">
          {rows.map((decision) => {
            const entry = answered.get(decision.id);
            const settled = !isWaiting(decision);
            const shown = isOpen(decision);
            const bodyId = `${id}-${decision.id}`;
            const busy = entry?.stage === "busy";
            const button = (answer: Answered["answer"]) => (
              <Button
                size="sm"
                variant={answer}
                loading={busy && entry.answer === answer}
                aria-disabled={busy || undefined}
                onClick={busy ? undefined : () => void decide(decision, answer)}
              >
                {toAnswer(decision[answer]).label}
              </Button>
            );
            return (
              <li
                key={decision.id}
                ref={(node) => { if (node) nodes.current.set(decision.id, node); else nodes.current.delete(decision.id); }}
                className="cf-dib-fold"
                data-open={entry?.stage !== "folding" || undefined}
                inert={entry?.stage === "folding"}
              >
                <div className="cf-dib-clip">
                  {settled ? (
                    <div className="cf-dib-done" data-confirmation="" tabIndex={-1}>
                      <span className="cf-dib-check"><CheckIcon /></span>
                      <span className="cf-dib-done-text">
                        <strong>{doneText(entry!)}</strong>
                        <span className="cf-muted">{decision.title}</span>
                      </span>
                    </div>
                  ) : (
                    <div className="cf-dib-row">
                      <RowHeading className="cf-dib-heading">
                        <button
                          type="button"
                          className="cf-dib-toggle"
                          aria-expanded={shown}
                          aria-controls={bodyId}
                          onClick={() => setOpen((all) => ({ ...all, [decision.id]: !shown }))}
                        >
                          <span>{decision.title}</span>
                          <ChevronDownIcon />
                        </button>
                      </RowHeading>
                      <div id={bodyId} className="cf-dib-fold" data-open={shown || undefined} inert={!shown}>
                        <div className="cf-dib-clip">
                          <div className="cf-dib-body">
                            {decision.detail && <div className="cf-muted">{decision.detail}</div>}
                            {entry?.stage === "failed" && <p className="cf-dib-error">Could not save the answer. Try again.</p>}
                            <div className="cf-dib-answers">{button("primary")}{button("secondary")}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
