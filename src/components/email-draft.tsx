"use client";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { cx } from "../lib/cx.js";
import { CheckIcon, CloseIcon, PaperclipIcon, PencilIcon } from "../lib/icons.js";
import type { Tone } from "../lib/run.js";
import { Button, IconButton, ToggleGroup } from "./actions.js";
import { Select } from "./fields.js";
import { Badge } from "./status.js";

export interface EmailDraftContact {
  id: string;
  name: string;
  email: string;
}

export interface EmailDraftTone {
  id: string;
  label: string;
  /** The text in this tone. A function can greet the chosen contact. */
  body: string | ((contact: EmailDraftContact) => string);
}

export interface EmailDraftMessage {
  contact: EmailDraftContact;
  /** Id of the tone. */
  tone: string;
  /** The text as shown, with the link on a last line of its own. */
  body: string;
  attachment: string | null;
}

export interface EmailDraftProps {
  /** People it can go to. The first is chosen at the start. */
  contacts: EmailDraftContact[];
  /** Versions of the text. The first is shown at the start. */
  tones: EmailDraftTone[];
  /** Record the email is about. */
  reference?: string;
  account?: string;
  amount?: string;
  status?: string;
  statusTone?: Tone;
  subject?: string;
  /** Who wrote the draft. */
  agent?: string;
  /** File name. It can be removed and added back. */
  attachment?: string | null;
  /** Added below the text. */
  link?: { label: string; href: string };
  /** Returning a promise shows progress, and brings the draft back if it is rejected. */
  onSend?: (message: EmailDraftMessage) => void | Promise<unknown>;
  onDiscard?: () => void;
  /** Takes the email back. A sent email has an Undo button only when this is set. */
  onUndo?: (from: "sent" | "discarded") => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** An email written by an agent, to check, change and send. It folds into a receipt with an undo. */
export function EmailDraft({
  contacts, tones, reference, account, amount, status, statusTone = "warning", subject, agent, attachment = null, link,
  onSend, onDiscard, onUndo, headingLevel = 3, className,
}: EmailDraftProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [contactId, setContactId] = useState(contacts[0]?.id);
  const [toneId, setToneId] = useState(tones[0]?.id);
  // An edit belongs to one tone and one contact, so a greeting never goes to someone else.
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [attached, setAttached] = useState(true);
  const [phase, setPhase] = useState<"draft" | "sending" | "sent" | "discarded">("draft");
  const [receipt, setReceipt] = useState<"sent" | "discarded">("sent");
  const [failed, setFailed] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const field = useRef<HTMLTextAreaElement>(null);
  const pencil = useRef<HTMLButtonElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const receiptLine = useRef<HTMLDivElement>(null);
  // Runs once the change is on the page.
  const focusNext = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    focusNext.current?.();
    focusNext.current = null;
  }, [editing, phase]);

  const contact = contacts.find((other) => other.id === contactId) ?? contacts[0];
  const tone = tones.find((other) => other.id === toneId) ?? tones[0];
  const editKey = JSON.stringify([tone?.id, contact?.id]);
  const written = !tone || !contact ? "" : typeof tone.body === "string" ? tone.body : tone.body(contact);
  const text = edits[editKey] ?? written;
  const folded = phase === "sent" || phase === "discarded";
  const canSend = contact !== undefined && tone !== undefined && text.trim() !== "";

  const edit = (next: boolean) => {
    focusNext.current = () => (next ? field : pencil).current?.focus();
    setEditing(next);
  };
  const restore = () => {
    const { [editKey]: _dropped, ...others } = edits;
    setEdits(others);
  };
  const finish = (to: "sent" | "discarded", message: string) => {
    focusNext.current = () => (undoButton.current ?? receiptLine.current)?.focus();
    setEditing(false);
    setReceipt(to);
    setPhase(to);
    setAnnouncement(message);
  };

  const send = async () => {
    if (phase !== "draft" || !canSend) return;
    setFailed(false);
    setPhase("sending");
    try {
      const result = onSend?.({
        contact, tone: tone.id, attachment: attached ? attachment : null,
        body: link ? `${text.trimEnd()}\n\n${link.label}: ${link.href}` : text,
      });
      if (result instanceof Promise) await result;
      finish("sent", `Email sent to ${contact.name}`);
    } catch {
      // While sending, the text field is inert and has lost the focus.
      focusNext.current = () => { if (document.activeElement === document.body) (field.current ?? pencil.current)?.focus(); };
      setPhase("draft");
      setFailed(true);
    }
  };
  const discard = () => {
    if (phase !== "draft") return;
    finish("discarded", "Draft discarded");
    onDiscard?.();
  };
  const undo = () => {
    if (!folded) return;
    focusNext.current = () => pencil.current?.focus();
    setPhase("draft");
    setAnnouncement("Draft restored");
    onUndo?.(receipt);
  };

  return (
    <section className={cx("cf-card cf-emd", className)} aria-labelledby={titleId}>
      <p className="cf-sr-only" role="status">{announcement}</p>
      <div className="cf-emd-fold" data-open={!folded || undefined} inert={folded}>
        <div className="cf-emd-clip">
          <header className="cf-emd-head">
            <div className="cf-emd-record">
              <Heading id={titleId} className="cf-card-title">
                {reference ? <><span className="cf-sr-only">Email draft for </span>{reference}</> : "Email draft"}
              </Heading>
              {status && <Badge tone={statusTone}>{status}</Badge>}
              {account && <span className="cf-muted cf-emd-account">{account}</span>}
            </div>
            {amount && <strong className="cf-emd-amount">{amount}</strong>}
          </header>

          <div className="cf-emd-body" inert={phase === "sending"}>
            <div className="cf-emd-to">
              <span className="cf-muted" aria-hidden="true">To</span>
              <Select
                label="Recipient"
                hideLabel
                className="cf-emd-contact"
                value={contact?.id ?? null}
                onChange={(next) => { if (next) setContactId(next); }}
                options={contacts.map(({ id, name, email }) => ({ value: id, label: name, description: email }))}
              />
              {contact && <span className="cf-muted cf-emd-address">{contact.email}</span>}
            </div>
            {subject && <p className="cf-emd-subject"><span className="cf-muted">Subject</span> {subject}</p>}

            <div className="cf-emd-tools">
              {tones.length > 1 && (
                <ToggleGroup
                  aria-label="Tone"
                  value={tone ? [tone.id] : []}
                  onChange={([next]) => { if (next) setToneId(next); }}
                  options={tones.map(({ id, label }) => ({ value: id, label }))}
                />
              )}
              <span className="cf-emd-edit">
                {text !== written && <Button size="sm" variant="ghost" onClick={restore}>Reset text</Button>}
                <IconButton
                  ref={pencil}
                  size="sm"
                  label={editing ? "Finish editing" : "Edit text"}
                  icon={editing ? <CheckIcon /> : <PencilIcon />}
                  onClick={() => edit(!editing)}
                />
              </span>
            </div>

            {editing ? (
              <textarea
                ref={field}
                className="cf-textarea cf-emd-field"
                aria-label="Email text"
                aria-keyshortcuts="Meta+Enter Control+Enter"
                rows={6}
                value={text}
                onChange={(event) => setEdits({ ...edits, [editKey]: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.stopPropagation();
                    edit(false);
                  } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && onSend) {
                    event.preventDefault();
                    void send();
                  }
                }}
              />
            ) : (
              // The pencil does the same for the keyboard.
              <p key={editKey} className="cf-emd-text" onClick={() => { if (!window.getSelection()?.toString()) edit(true); }}>{text}</p>
            )}
            {link && <a className="cf-link cf-emd-link" href={link.href} target="_blank" rel="noreferrer">{link.label}</a>}
            {attachment && (attached ? (
              <span className="cf-emd-file">
                <PaperclipIcon />
                <span>{attachment}</span>
                <IconButton size="sm" label={`Remove ${attachment}`} icon={<CloseIcon />} onClick={() => setAttached(false)} />
              </span>
            ) : (
              <Button size="sm" variant="ghost" className="cf-emd-attach" icon={<PaperclipIcon />} onClick={() => setAttached(true)}>
                Attach {attachment}
              </Button>
            ))}
            {failed && <p className="cf-emd-error" role="alert">Could not send the email. Try again.</p>}
          </div>

          <footer className="cf-emd-foot">
            <span className="cf-muted cf-emd-agent">{agent && `Written by ${agent}`}</span>
            <Button size="sm" variant="ghost" aria-disabled={phase === "sending" || undefined} onClick={discard}>Discard</Button>
            {onSend && (
              <Button size="sm" variant="primary" loading={phase === "sending"} disabled={!canSend} onClick={() => void send()}>
                Send
                {/* Editing starts in the browser, so the platform is known here. */}
                {editing && <kbd className="cf-emd-hint" aria-hidden="true">{/Mac|iP/.test(navigator.platform) ? "⌘" : "Ctrl "}↵</kbd>}
              </Button>
            )}
          </footer>
        </div>
      </div>

      <div className="cf-emd-fold" data-open={folded || undefined} inert={!folded}>
        <div className="cf-emd-clip">
          <div ref={receiptLine} className="cf-emd-receipt" tabIndex={-1}>
            <span className="cf-emd-mark" data-kind={receipt}>{receipt === "sent" ? <CheckIcon /> : <CloseIcon />}</span>
            <span className="cf-emd-line">
              {receipt === "sent" ? `Sent to ${contact?.name}` : "Draft discarded"}
              {reference && <span className="cf-muted"> · {reference}</span>}
            </span>
            {(receipt === "discarded" || onUndo) && <Button ref={undoButton} size="sm" onClick={undo}>Undo</Button>}
          </div>
        </div>
      </div>
    </section>
  );
}
