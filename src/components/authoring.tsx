"use client";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { formatDuration } from "../lib/run.js";
import { Button } from "./actions.js";
import { TextArea, TextField } from "./fields.js";
import { SegmentedControl } from "./navigation.js";
import { Avatar, Badge } from "./status.js";

export interface CommentReply {
  id: string;
  author: string;
  time: string;
  text: string;
}

export interface CommentItem {
  id: string;
  author: string;
  time: string;
  text: string;
  resolved?: boolean;
  reactions?: Record<string, number>;
  replies?: CommentReply[];
}

export interface CommentThreadProps {
  title?: string;
  comments: CommentItem[];
  currentUser?: string;
  filterResolved?: boolean;
  onReply?: (commentId: string, text: string) => void;
  onResolveToggle?: (commentId: string, resolved: boolean) => void;
  onNewComment?: (text: string) => void;
  onEdit?: (commentId: string, text: string) => void;
  onDelete?: (commentId: string) => void;
  onReact?: (commentId: string, emoji: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Filterable comment thread with replies, edits, reactions and resolve/reopen actions. */
export function CommentThread({
  title = "Comments", comments, currentUser, filterResolved = true,
  onReply, onResolveToggle, onNewComment, onEdit, onDelete, onReact, headingLevel = 3, className,
}: CommentThreadProps) {
  const [filter, setFilter] = useState(filterResolved ? "open" : "all");
  const [replyTarget, setReplyTarget] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [editTarget, setEditTarget] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [newDraft, setNewDraft] = useState("");
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const shown = comments.filter((c) => (filter === "all" ? true : filter === "resolved" ? c.resolved : !c.resolved));

  const submitNew = (event: FormEvent) => {
    event.preventDefault();
    if (!newDraft.trim() || !onNewComment) return;
    onNewComment(newDraft.trim());
    setNewDraft("");
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        {filterResolved && (
          <SegmentedControl
            aria-label="Filter comments"
            value={filter}
            onChange={setFilter}
            options={[{ value: "open", label: "Open" }, { value: "resolved", label: "Resolved" }, { value: "all", label: "All" }]}
          />
        )}
      </header>
      <div className="cf-card-body cf-decision">
        {shown.length === 0 ? <p className="cf-muted">No comments in this view.</p> : (
          <ul className="cf-comment-list">
            {shown.map((comment) => {
              const canAuthorAct = !currentUser || currentUser === comment.author;
              return (
                <li key={comment.id} className="cf-comment">
                  <div className="cf-comment-head">
                    <Avatar name={comment.author} size={22} decorative />
                    <strong>{comment.author}</strong>
                    <span className="cf-time">{comment.time}</span>
                    {comment.resolved && <Badge tone="success">Resolved</Badge>}
                    <div className="cf-fold-actions" style={{ marginLeft: "auto" }}>
                      {onEdit && canAuthorAct && editTarget !== comment.id && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditTarget(comment.id);
                            setEditDraft(comment.text);
                          }}
                        >
                          Edit
                        </Button>
                      )}
                      {onDelete && canAuthorAct && (
                        <Button size="sm" variant="ghost" onClick={() => onDelete(comment.id)}>Delete</Button>
                      )}
                      {onResolveToggle && (
                        <Button size="sm" variant="ghost" onClick={() => onResolveToggle(comment.id, !comment.resolved)}>
                          {comment.resolved ? "Reopen" : "Resolve"}
                        </Button>
                      )}
                    </div>
                  </div>
                  {editTarget === comment.id && onEdit ? (
                    <form
                      className="cf-time-row"
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (!editDraft.trim()) return;
                        onEdit(comment.id, editDraft.trim());
                        setEditTarget(null);
                      }}
                    >
                      <div className="cf-input">
                        <input type="text" aria-label={`Edit comment by ${comment.author}`} value={editDraft} onChange={(e) => setEditDraft(e.target.value)} />
                      </div>
                      <Button size="sm" variant="primary" type="submit" disabled={!editDraft.trim()}>Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditTarget(null)}>Cancel</Button>
                    </form>
                  ) : (
                    <p className="cf-comment-body">{comment.text}</p>
                  )}
                  {(comment.reactions || onReact) && (
                    <div className="cf-fold-actions">
                      {Object.entries(comment.reactions ?? {}).map(([emoji, count]) => (
                        <Button key={emoji} size="sm" variant="ghost" onClick={() => onReact?.(comment.id, emoji)}>
                          {emoji} {count}
                        </Button>
                      ))}
                      {onReact && !comment.reactions && (
                        <Button size="sm" variant="ghost" aria-label={`React to ${comment.author}`} onClick={() => onReact(comment.id, "👍")}>👍</Button>
                      )}
                    </div>
                  )}
                  {comment.replies && comment.replies.length > 0 && (
                    <ul className="cf-comment-replies">
                      {comment.replies.map((reply) => (
                        <li key={reply.id}>
                          <div className="cf-comment-head">
                            <Avatar name={reply.author} size={18} decorative />
                            <strong>{reply.author}</strong>
                            <span className="cf-time">{reply.time}</span>
                          </div>
                          <p className="cf-comment-body">{reply.text}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                  {onReply && (
                    replyTarget === comment.id ? (
                      <form
                        className="cf-time-row"
                        onSubmit={(event) => {
                          event.preventDefault();
                          if (!replyDraft.trim()) return;
                          onReply(comment.id, replyDraft.trim());
                          setReplyDraft("");
                          setReplyTarget(null);
                        }}
                      >
                        <div className="cf-input">
                          <input type="text" aria-label={`Reply to ${comment.author}`} placeholder="Write a reply…" value={replyDraft} onChange={(e) => setReplyDraft(e.target.value)} />
                        </div>
                        <Button size="sm" variant="primary" type="submit" disabled={!replyDraft.trim()}>Reply</Button>
                        <Button size="sm" variant="ghost" onClick={() => setReplyTarget(null)}>Cancel</Button>
                      </form>
                    ) : (
                      <div><Button size="sm" variant="ghost" onClick={() => setReplyTarget(comment.id)}>Reply</Button></div>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {onNewComment && (
          <form className="cf-time-row" onSubmit={submitNew}>
            <div className="cf-input">
              <input type="text" aria-label="New comment" placeholder="Add a comment…" value={newDraft} onChange={(e) => setNewDraft(e.target.value)} />
            </div>
            <Button size="sm" variant="primary" type="submit" disabled={!newDraft.trim()}>Post</Button>
          </form>
        )}
      </div>
    </section>
  );
}

export type DiffSegment =
  | { kind: "same"; text: string }
  | { kind: "edit"; id: string; before: string; after: string; status?: "pending" | "accepted" | "rejected" };

export interface InlineDiffProps {
  title?: string;
  segments: DiffSegment[];
  mode?: "inline" | "split";
  filename?: string;
  language?: string;
  onDecide?: (editId: string, decision: "accepted" | "rejected") => void;
  onAccept?: (editId?: string) => void;
  onReject?: (editId?: string) => void;
  onAcceptAll?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Prose or code edit diff where each suggested change can be accepted or rejected individually. */
export function InlineDiff({
  title = "Suggested edits", segments, mode = "inline", filename, language,
  onDecide, onAccept, onReject, onAcceptAll, headingLevel = 3, className,
}: InlineDiffProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const edits = segments.filter((s): s is Extract<DiffSegment, { kind: "edit" }> => s.kind === "edit");
  const pending = edits.filter((e) => (e.status ?? "pending") === "pending");
  const hasDecisions = Boolean(onDecide || onAccept || onReject);
  const decide = (editId: string, decision: "accepted" | "rejected") => {
    onDecide?.(editId, decision);
    if (decision === "accepted") onAccept?.(editId);
    else onReject?.(editId);
  };

  return (
    <section className={cx("cf-card", className)} data-mode={mode} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div>
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          {(filename || language) && (
            <span className="cf-time">{filename ?? language}{filename && language ? ` · ${language}` : ""}</span>
          )}
        </div>
        <div className="cf-fold-actions">
          <span className="cf-time">{pending.length} pending</span>
          {onReject && pending.length > 0 && !onDecide && (
            <Button size="sm" variant="ghost" onClick={() => onReject()}>Reject all</Button>
          )}
          {(onAcceptAll || (onAccept && !onDecide)) && pending.length > 0 && (
            <Button size="sm" variant="primary" onClick={() => (onAcceptAll ? onAcceptAll() : onAccept?.())}>Accept all</Button>
          )}
        </div>
      </header>
      <div className="cf-card-body cf-decision">
        {mode === "split" ? (
          <div className="cf-diff-split" role="group" aria-label="Split diff comparison">
            <div className="cf-diff-pane" aria-label="Before">
              <span className="cf-muted cf-time">Before</span>
              <p className="cf-diff-prose">
                {segments.map((seg, idx) => {
                  if (seg.kind === "same") return <span key={idx}>{seg.text}</span>;
                  if (seg.status === "accepted") return <span key={seg.id} className="cf-diff-kept">{seg.after}</span>;
                  return <del key={seg.id} className="cf-diff-del">{seg.before}</del>;
                })}
              </p>
            </div>
            <div className="cf-diff-pane" aria-label="After">
              <span className="cf-muted cf-time">After</span>
              <p className="cf-diff-prose">
                {segments.map((seg, idx) => {
                  if (seg.kind === "same") return <span key={idx}>{seg.text}</span>;
                  if (seg.status === "rejected") return <span key={seg.id} className="cf-diff-kept">{seg.before}</span>;
                  return <ins key={seg.id} className="cf-diff-ins">{seg.after}</ins>;
                })}
              </p>
            </div>
          </div>
        ) : (
          <p className="cf-diff-prose">
            {segments.map((seg, idx) => {
              if (seg.kind === "same") return <span key={idx}>{seg.text}</span>;
              if (seg.status === "accepted") return <span key={seg.id} className="cf-diff-kept">{seg.after}</span>;
              if (seg.status === "rejected") return <span key={seg.id} className="cf-diff-kept">{seg.before}</span>;
              return (
                <span key={seg.id} className="cf-diff-hunk">
                  {seg.before && <del className="cf-diff-del">{seg.before}</del>}
                  {seg.after && <ins className="cf-diff-ins">{seg.after}</ins>}
                </span>
              );
            })}
          </p>
        )}
        {edits.length > 0 && hasDecisions && (
          <ul className="cf-diff-list" aria-label="Edit decisions">
            {edits.map((edit) => {
              const st = edit.status ?? "pending";
              return (
                <li key={edit.id}>
                  <span className="cf-fold-text">
                    <span><del className="cf-diff-del">{edit.before}</del> → <ins className="cf-diff-ins">{edit.after}</ins></span>
                  </span>
                  {st === "pending" ? (
                    <span className="cf-fold-actions">
                      <Button size="sm" variant="ghost" onClick={() => decide(edit.id, "rejected")}>Reject</Button>
                      <Button size="sm" variant="secondary" onClick={() => decide(edit.id, "accepted")}>Accept</Button>
                    </span>
                  ) : (
                    <Badge tone={st === "accepted" ? "success" : "neutral"}>{st === "accepted" ? "Accepted" : "Rejected"}</Badge>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

export interface PromptVariableMeta {
  description?: string;
  default?: string;
}

export interface PromptTemplate {
  id: string;
  title: string;
  category?: string;
  tone?: string;
  body: string;
  variables?: Record<string, PromptVariableMeta>;
  versions?: { id: string; label: string; body: string }[];
}

export interface PromptLibraryProps {
  title?: string;
  templates?: PromptTemplate[];
  prompts?: PromptTemplate[];
  value?: string;
  defaultValue?: string;
  onSelect?: (id: string) => void;
  onCopy?: (prompt: string) => void;
  onUse?: (renderedPrompt: string, template: PromptTemplate) => void;
  useLabel?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function extractPromptVars(body: string): string[] {
  const names: string[] = [];
  const re = /\{\{(\w+)\}\}|\{(\w+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(body)) !== null) {
    const name = (match[1] ?? match[2])!;
    if (!names.includes(name)) names.push(name);
  }
  return names;
}

/** Prompt template browser with inline variable fill-in, search, clipboard copy and version preview. */
export function PromptLibrary({
  title = "Prompt library",
  templates,
  prompts,
  value,
  defaultValue,
  onSelect,
  onCopy,
  onUse,
  useLabel = "Use prompt",
  headingLevel = 3,
  className,
}: PromptLibraryProps) {
  const list = templates ?? prompts ?? [];
  const strictVariables = templates !== undefined;
  const [selectedId, setSelectedId] = useControlled(value, defaultValue ?? list[0]?.id ?? "", onSelect);
  const [query, setQuery] = useState("");
  const [vars, setVars] = useState<Record<string, string>>({});
  const [versionIdx, setVersionIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const optionRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const filtered = query.trim()
    ? list.filter((p) => `${p.title} ${p.category ?? ""} ${p.body}`.toLowerCase().includes(query.trim().toLowerCase()))
    : list;

  const active = list.find((p) => p.id === selectedId) ?? filtered[0] ?? list[0];
  const body = active?.versions?.[versionIdx]?.body ?? active?.body ?? "";
  const varNames = extractPromptVars(body);

  useEffect(() => {
    if (!active?.variables) return;
    setVars((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const [k, meta] of Object.entries(active.variables!)) {
        if (meta.default !== undefined && next[k] === undefined) {
          next[k] = meta.default;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [active]);

  const getVal = (key: string) => {
    const typed = vars[key];
    if (typed !== undefined) return typed;
    return active?.variables?.[key]?.default ?? "";
  };

  const missingCount = varNames.filter((name) => !getVal(name).trim()).length;
  const rendered = body
    .replace(/\{\{(\w+)\}\}/g, (_, key: string) => getVal(key).trim() || `{{${key}}}`)
    .replace(/\{(\w+)\}/g, (full, key: string) => (full.startsWith("{{") ? full : getVal(key).trim() || `{${key}}`));

  const handleCopy = () => {
    void navigator.clipboard?.writeText?.(rendered).catch(() => {});
    setCopied(true);
    setAnnouncement("Prompt copied to clipboard");
    onCopy?.(rendered);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleUse = () => {
    if (!active || !onUse) return;
    if (strictVariables && missingCount > 0) {
      setAnnouncement(`${missingCount} variable${missingCount === 1 ? "" : "s"} remaining`);
      return;
    }
    setAnnouncement(`Used prompt ${active.title}`);
    onUse(rendered, active);
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (filtered.length === 0) return;
    const currentIdx = Math.max(0, filtered.findIndex((p) => p.id === active?.id));
    let nextIdx = -1;
    if (event.key === "ArrowDown") nextIdx = Math.min(filtered.length - 1, currentIdx + 1);
    else if (event.key === "ArrowUp") nextIdx = Math.max(0, currentIdx - 1);
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = filtered.length - 1;
    if (nextIdx >= 0) {
      event.preventDefault();
      const target = filtered[nextIdx]!;
      setSelectedId(target.id);
      setVersionIdx(0);
      optionRefs.current.get(target.id)?.focus();
    }
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        {active?.versions && active.versions.length > 1 && (
          <SegmentedControl
            aria-label="Prompt version"
            value={String(versionIdx)}
            onChange={(next) => setVersionIdx(Number(next))}
            options={active.versions.map((v, idx) => ({ value: String(idx), label: v.label }))}
          />
        )}
      </header>
      <div className="cf-card-body cf-prompt-lib">
        {list.length > 2 && (
          <div className="cf-input">
            <input
              type="search"
              aria-label="Search templates"
              placeholder="Search templates…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && query) {
                  e.preventDefault();
                  setQuery("");
                } else if (e.key === "ArrowDown" && filtered[0]) {
                  e.preventDefault();
                  optionRefs.current.get(filtered[0].id)?.focus();
                }
              }}
            />
          </div>
        )}
        <div className="cf-prompt-tabs" role="listbox" aria-label="Templates" onKeyDown={onListKeyDown}>
          {filtered.map((p, idx) => {
            const isSelected = p.id === active?.id;
            return (
              <button
                key={p.id}
                ref={(el) => { if (el) optionRefs.current.set(p.id, el); else optionRefs.current.delete(p.id); }}
                type="button"
                role="option"
                tabIndex={isSelected || (!active && idx === 0) ? 0 : -1}
                aria-selected={isSelected}
                onClick={() => { setSelectedId(p.id); setVersionIdx(0); }}
              >
                <span>{p.title}</span>
                {(p.category || p.tone) && <span className="cf-muted">{p.category ?? p.tone}</span>}
              </button>
            );
          })}
        </div>
        {active && (
          <div className="cf-decision">
            {varNames.length > 0 && (
              <div className="cf-prompt-vars">
                {varNames.map((name) => {
                  const meta = active.variables?.[name];
                  return (
                    <TextField
                      key={name}
                      label={name}
                      hint={meta?.description}
                      placeholder={`Enter ${name}…`}
                      value={getVal(name)}
                      onChange={(next) => setVars({ ...vars, [name]: next })}
                    />
                  );
                })}
              </div>
            )}
            <pre className="cf-prompt-preview">{rendered}</pre>
            <footer className="cf-approval-foot">
              {strictVariables && missingCount > 0 && (
                <span className="cf-muted">{missingCount} variable{missingCount === 1 ? "" : "s"} missing</span>
              )}
              {onCopy && (
                <Button size="sm" variant="secondary" onClick={handleCopy}>
                  {copied ? "Copied" : "Copy"}
                </Button>
              )}
              {onUse && (
                <Button
                  size="sm"
                  variant="primary"
                  aria-disabled={strictVariables && missingCount > 0 ? true : undefined}
                  onClick={handleUse}
                >
                  {useLabel}
                </Button>
              )}
            </footer>
            <span className="cf-sr-only" aria-live="polite">{announcement}</span>
          </div>
        )}
      </div>
    </section>
  );
}

export interface EmailComposerProps {
  to: string;
  subject: string;
  body: string;
  variables?: Record<string, string>;
  onSend?: (payload: { to: string; subject: string; body: string }) => void;
  onDiscard?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Reviewable agent-drafted email with variable tokens, editing and undo. */
export function EmailComposer({
  to: initialTo, subject: initialSubject, body: initialBody, variables = {}, onSend, onDiscard, headingLevel = 3, className,
}: EmailComposerProps) {
  const [to, setTo] = useState(initialTo);
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState(initialBody);
  const [sent, setSent] = useState(false);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const dirty = to !== initialTo || subject !== initialSubject || body !== initialBody;
  const resolved = body.replace(/\{\{(\w+)\}\}/g, (_, k: string) => variables[k] ?? `{{${k}}}`);

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">Draft email</Heading>
        {sent ? <Badge tone="success">Sent</Badge> : dirty && (
          <Button size="sm" variant="ghost" onClick={() => { setTo(initialTo); setSubject(initialSubject); setBody(initialBody); }}>Reset</Button>
        )}
      </header>
      <div className="cf-card-body cf-decision">
        <TextField label="To" value={to} disabled={sent} onChange={setTo} />
        <TextField label="Subject" value={subject} disabled={sent} onChange={setSubject} />
        <TextArea label="Message" rows={4} value={body} disabled={sent} onChange={setBody} />
        {Object.keys(variables).length > 0 && (
          <p className="cf-muted">Preview: {resolved}</p>
        )}
      </div>
      {!sent && (
        <footer className="cf-card-foot">
          {onDiscard && <Button size="sm" variant="ghost" onClick={onDiscard}>Discard</Button>}
          {onSend && <Button size="sm" variant="primary" onClick={() => { setSent(true); onSend({ to, subject, body: resolved }); }}>Send email</Button>}
        </footer>
      )}
    </section>
  );
}

export interface WritingSuggestion {
  id: string;
  label: string;
  excerpt: string;
  replacement: string;
}

export interface WritingAssistantProps {
  title?: string;
  text: string;
  suggestions: WritingSuggestion[];
  onApply?: (suggestion: WritingSuggestion, nextText: string) => void;
  onDismiss?: (id: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Writing assistant sidebar showing concrete phrasing suggestions with apply and dismiss. */
export function WritingAssistant({
  title = "Writing suggestions", text, suggestions, onApply, onDismiss, headingLevel = 3, className,
}: WritingAssistantProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-time">{suggestions.length} open</span>
      </header>
      <div className="cf-card-body cf-decision">
        {suggestions.length === 0 ? <p className="cf-muted">Everything looks clear.</p> : (
          <ul className="cf-diff-list">
            {suggestions.map((s) => (
              <li key={s.id} className="cf-writing-item">
                <div className="cf-fold-text">
                  <Badge>{s.label}</Badge>
                  <span><del className="cf-diff-del">{s.excerpt}</del> → <strong>{s.replacement}</strong></span>
                </div>
                <div className="cf-fold-actions">
                  {onDismiss && <Button size="sm" variant="ghost" onClick={() => onDismiss(s.id)}>Ignore</Button>}
                  {onApply && <Button size="sm" variant="secondary" onClick={() => onApply(s, text.replace(s.excerpt, s.replacement))}>Apply</Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export interface VoiceTranscriptLine {
  id: string;
  speaker: string;
  text: string;
}

export interface VoiceDevice {
  id: string;
  label: string;
}

export interface VoiceSessionProps {
  agent?: string;
  status?: "listening" | "speaking" | "muted" | "ended";
  durationMs?: number;
  latencyMs?: number;
  levels?: number[];
  transcript?: VoiceTranscriptLine[] | string;
  muted?: boolean;
  onMuteChange?: (muted: boolean) => void;
  onToggleMute?: () => void;
  devices?: VoiceDevice[];
  selectedDevice?: string;
  onSelectDevice?: (deviceId: string) => void;
  onEnd?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Live voice session panel with audio levels, device selector, transcript and latency readout. */
export function VoiceSession({
  agent = "Voice assistant", status: statusProp = "listening", durationMs = 0, latencyMs,
  levels = [0.3, 0.6, 0.9, 0.5, 0.7, 0.4, 0.8, 0.3],
  transcript = [], muted, onMuteChange, onToggleMute, devices = [], selectedDevice, onSelectDevice,
  onEnd, headingLevel = 3, className,
}: VoiceSessionProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const status = muted === true && statusProp !== "ended" ? "muted" : statusProp;
  const label = { listening: "Listening", speaking: "Speaking", muted: "Muted", ended: "Ended" }[status];
  const tone = status === "speaking" ? "accent" : status === "listening" ? "success" : "neutral";
  const hasMute = Boolean(onToggleMute || onMuteChange);
  const lines: VoiceTranscriptLine[] = typeof transcript === "string"
    ? (transcript ? [{ id: "t-0", speaker: "You", text: transcript }] : [])
    : transcript;

  const handleMute = () => {
    onToggleMute?.();
    onMuteChange?.(status !== "muted");
  };

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <div className="cf-int-head">
          <Avatar name={agent} kind="agent" decorative />
          <div>
            <Heading id={titleId} className="cf-card-title">{agent}</Heading>
            <span className="cf-time">{formatDuration(durationMs)}{latencyMs !== undefined ? ` · ${latencyMs}ms latency` : ""}</span>
          </div>
        </div>
        <div className="cf-fold-actions">
          {devices.length > 0 && (
            <select
              className="cf-table-edit"
              aria-label="Microphone device"
              value={selectedDevice ?? devices[0]?.id ?? ""}
              onChange={(e) => onSelectDevice?.(e.target.value)}
            >
              {devices.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select>
          )}
          <span role="status"><Badge tone={tone}>{label}</Badge></span>
        </div>
      </header>
      <div className="cf-card-body cf-decision">
        <div className="cf-voice-bars" role="img" aria-label={`Audio level, ${label.toLowerCase()}`}>
          {levels.map((level, idx) => (
            <span key={idx} style={{ height: `${Math.max(15, Math.min(100, level * 100))}%` }} data-live={status === "listening" || status === "speaking" || undefined} />
          ))}
        </div>
        {lines.length > 0 && (
          <ol className="cf-excerpt" aria-label="Transcript">
            {lines.map((line) => (
              <li key={line.id}>
                <span className="cf-muted">{line.speaker}</span>
                <span>{line.text}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      {status !== "ended" && (hasMute || onEnd) && (
        <footer className="cf-card-foot">
          {hasMute && <Button size="sm" variant="secondary" onClick={handleMute}>{status === "muted" ? "Unmute" : "Mute"}</Button>}
          {onEnd && <Button size="sm" variant="danger" onClick={onEnd}>End call</Button>}
        </footer>
      )}
    </section>
  );
}

/** Alias for `VoiceSession`. */
export const VoiceInput = VoiceSession;
export type VoiceInputProps = VoiceSessionProps;
