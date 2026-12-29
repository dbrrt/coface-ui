"use client";
import { useId, useState } from "react";
import { cx } from "../lib/cx.js";
import { planUndo } from "../lib/operations.js";
import { Button } from "./actions.js";
import { Badge, EmptyState } from "./status.js";

export interface LedgerChange {
  id: string;
  /** What was done: "Updated the billing address of". */
  action: string;
  target?: string;
  /** Where it happened: "CRM". */
  system: string;
  /** Epoch milliseconds. */
  at: number;
  before?: string;
  after?: string;
  detail?: string;
  /** False for what cannot be taken back, like a sent email. */
  reversible?: boolean;
  /** Changes this one builds on. Undoing one of those undoes this too. */
  dependsOn?: string[];
  undone?: boolean;
}

export interface ChangeLedgerProps {
  title?: string;
  /** Any order. The newest is shown first. */
  changes: LedgerChange[];
  /** Gets every change to undo, newest first. Mark them `undone` afterwards. If the promise rejects, an error is shown. */
  onUndo?: (changes: LedgerChange[]) => void | Promise<unknown>;
  formatTime?: (at: number) => string;
  emptyLabel?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const clock = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const nameOf = (change: LedgerChange) => (change.target ? `${change.action} ${change.target}` : change.action);

/** What an agent changed, each with an undo that says first what else it takes back and what it cannot. */
export function ChangeLedger({
  title = "Changes", changes, onUndo, formatTime = clock, emptyLabel = "Nothing changed yet", headingLevel = 3, className,
}: ChangeLedgerProps) {
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const sorted = [...changes].sort((a, b) => b.at - a.at);
  const plan = asking === null ? null : planUndo(changes, asking);
  const undone = changes.filter((change) => change.undone).length;

  const undo = async (change: LedgerChange, list: LedgerChange[], button: HTMLElement) => {
    // The button is about to go away, so keep focus on the change.
    button.closest("li")?.focus();
    setBusy(change.id);
    setFailed(null);
    try {
      await onUndo?.(list);
      setMessage(`${list.length} ${list.length === 1 ? "change" : "changes"} undone`);
    } catch {
      setFailed(change.id);
    }
    setBusy(null);
    setAsking(null);
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span className="cf-muted">{changes.length} {changes.length === 1 ? "change" : "changes"}{undone > 0 && `, ${undone} undone`}</span>
      </header>
      {changes.length === 0 ? <div className="cf-card-body"><EmptyState title={emptyLabel} /></div> : (
        <ol className="cf-ledger">
          {sorted.map((change, index) => {
            const open = asking === change.id && plan !== null;
            const fate = plan?.undo.includes(change) ? "undo" : plan?.stuck.includes(change) ? "stuck" : undefined;
            return (
              <li key={change.id} tabIndex={-1} data-undone={change.undone || undefined} data-fate={fate}>
                <div className="cf-ledger-row">
                  <div className="cf-ledger-text">
                    <p id={`${id}-${index}`}>{change.action}{change.target && <> <strong>{change.target}</strong></>}</p>
                    {(change.before !== undefined || change.after !== undefined) && (
                      <p className="cf-ledger-diff">
                        {change.before !== undefined && <del><span className="cf-sr-only">Before: </span>{change.before}</del>}
                        {change.after !== undefined && <ins><span className="cf-sr-only">After: </span>{change.after}</ins>}
                      </p>
                    )}
                    {change.detail && <p className="cf-muted">{change.detail}</p>}
                    <p className="cf-muted">
                      {change.system} · <time dateTime={new Date(change.at).toISOString()} suppressHydrationWarning>{formatTime(change.at)}</time>
                    </p>
                  </div>
                  {change.undone ? <Badge>Undone</Badge> : change.reversible === false ? <span className="cf-muted">Can’t be undone</span> : onUndo && !open && (
                    <Button
                      size="sm" loading={busy === change.id} disabled={busy !== null && busy !== change.id} aria-describedby={`${id}-${index}`}
                      onClick={(event) => {
                        const next = planUndo(changes, change.id);
                        if (next.undo.length + next.stuck.length > 1) setAsking(change.id);
                        else void undo(change, next.undo, event.currentTarget);
                      }}
                    >
                      Undo
                    </Button>
                  )}
                </div>
                {open && (
                  <div className="cf-ledger-confirm" role="group" aria-label={`Undo: ${nameOf(change)}`}>
                    {plan.undo.length > 1 && (
                      <div>
                        <p>This also undoes</p>
                        <ul>{plan.undo.filter((other) => other !== change).map((other) => <li key={other.id}>{nameOf(other)}</li>)}</ul>
                      </div>
                    )}
                    {plan.stuck.length > 0 && (
                      <div className="cf-ledger-stuck">
                        <p>This builds on it and can’t be undone</p>
                        <ul>{plan.stuck.map((other) => <li key={other.id}>{nameOf(other)}</li>)}</ul>
                      </div>
                    )}
                    <div className="cf-ledger-actions">
                      <Button
                        size="sm" disabled={busy !== null}
                        onClick={(event) => {
                          event.currentTarget.closest<HTMLElement>("li[tabindex]")?.focus();
                          setAsking(null);
                        }}
                      >
                        Keep
                      </Button>
                      <Button size="sm" variant="danger" autoFocus loading={busy === change.id} onClick={(event) => void undo(change, plan.undo, event.currentTarget)}>
                        Undo {plan.undo.length === 1 ? "1 change" : `${plan.undo.length} changes`}
                      </Button>
                    </div>
                  </div>
                )}
                {failed === change.id && <p className="cf-ledger-error" role="alert">Undo did not work. Try again.</p>}
              </li>
            );
          })}
        </ol>
      )}
      <span role="status" className="cf-sr-only">{message}</span>
    </section>
  );
}
