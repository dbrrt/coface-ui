"use client";
import { useId, useState, type FormEvent } from "react";
import { cx } from "../lib/cx.js";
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
  replies?: CommentReply[];
}

export interface CommentThreadProps {
  title?: string;
  comments: CommentItem[];
  onReply?: (commentId: string, text: string) => void;
  onResolveToggle?: (commentId: string, resolved: boolean) => void;
  onNewComment?: (text: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Filterable comment thread with replies and resolve/reopen actions. */
export function CommentThread({
  title = "Comments", comments, onReply, onResolveToggle, onNewComment, headingLevel = 3, className,
}: CommentThreadProps) {
  const [filter, setFilter] = useState("open");
  const [replyTarget, setReplyTarget] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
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
        <SegmentedControl
          aria-label="Filter comments"
          value={filter}
          onChange={setFilter}
          options={[{ value: "open", label: "Open" }, { value: "resolved", label: "Resolved" }, { value: "all", label: "All" }]}
        />
      </header>
      <div className="cf-card-body cf-decision">
        {shown.length === 0 ? <p className="cf-muted">No comments in this view.</p> : (
          <ul className="cf-comment-list">
            {shown.map((comment) => (
              <li key={comment.id} className="cf-comment">
                <div className="cf-comment-head">
                  <Avatar name={comment.author} size={22} decorative />
                  <strong>{comment.author}</strong>
                  <span className="cf-time">{comment.time}</span>
                  {comment.resolved && <Badge tone="success">Resolved</Badge>}
                  {onResolveToggle && (
                    <Button size="sm" variant="ghost" onClick={() => onResolveToggle(comment.id, !comment.resolved)}>
                      {comment.resolved ? "Reopen" : "Resolve"}
                    </Button>
                  )}
                </div>
                <p className="cf-comment-body">{comment.text}</p>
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
            ))}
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
  onDecide?: (editId: string, decision: "accepted" | "rejected") => void;
  onAcceptAll?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Prose edit diff where each suggested change can be accepted or rejected individually. */
export function InlineDiff({ title = "Suggested edits", segments, onDecide, onAcceptAll, headingLevel = 3, className }: InlineDiffProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const edits = segments.filter((s): s is Extract<DiffSegment, { kind: "edit" }> => s.kind === "edit");
  const pending = edits.filter((e) => (e.status ?? "pending") === "pending");

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-fold-actions">
          <span className="cf-time">{pending.length} pending</span>
          {onAcceptAll && pending.length > 0 && <Button size="sm" variant="primary" onClick={onAcceptAll}>Accept all</Button>}
        </div>
      </header>
      <div className="cf-card-body cf-decision">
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
        {edits.length > 0 && onDecide && (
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
                      <Button size="sm" variant="ghost" onClick={() => onDecide(edit.id, "rejected")}>Reject</Button>
                      <Button size="sm" variant="secondary" onClick={() => onDecide(edit.id, "accepted")}>Accept</Button>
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

export interface PromptTemplate {
  id: string;
  title: string;
  category: string;
  body: string;
  versions?: { id: string; label: string; body: string }[];
}

export interface PromptLibraryProps {
  title?: string;
  prompts: PromptTemplate[];
  onUse?: (renderedPrompt: string, template: PromptTemplate) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Prompt template browser with inline variable fill-in and version preview. */
export function PromptLibrary({ title = "Prompt library", prompts, onUse, headingLevel = 3, className }: PromptLibraryProps) {
  const [selectedId, setSelectedId] = useState(prompts[0]?.id ?? "");
  const [vars, setVars] = useState<Record<string, string>>({});
  const [versionIdx, setVersionIdx] = useState(0);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const active = prompts.find((p) => p.id === selectedId) ?? prompts[0];
  const body = active?.versions?.[versionIdx]?.body ?? active?.body ?? "";
  const varNames = Array.from(new Set(Array.from(body.matchAll(/\{\{(\w+)\}\}/g), (m) => m[1]!)));
  const rendered = body.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key]?.trim() || `{{${key}}}`);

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
        <div className="cf-prompt-tabs" role="listbox" aria-label="Templates">
          {prompts.map((p) => (
            <button
              key={p.id}
              type="button"
              role="option"
              aria-selected={p.id === active?.id}
              onClick={() => { setSelectedId(p.id); setVersionIdx(0); }}
            >
              <span>{p.title}</span>
              <span className="cf-muted">{p.category}</span>
            </button>
          ))}
        </div>
        {active && (
          <div className="cf-decision">
            {varNames.length > 0 && (
              <div className="cf-prompt-vars">
                {varNames.map((name) => (
                  <TextField
                    key={name}
                    label={name}
                    placeholder={`Enter ${name}…`}
                    value={vars[name] ?? ""}
                    onChange={(next) => setVars({ ...vars, [name]: next })}
                  />
                ))}
              </div>
            )}
            <pre className="cf-prompt-preview">{rendered}</pre>
            {onUse && (
              <footer className="cf-approval-foot">
                <Button size="sm" variant="primary" onClick={() => onUse(rendered, active)}>Use prompt</Button>
              </footer>
            )}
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

export interface VoiceSessionProps {
  agent: string;
  status: "listening" | "speaking" | "muted" | "ended";
  durationMs: number;
  latencyMs?: number;
  levels?: number[];
  transcript?: VoiceTranscriptLine[];
  onToggleMute?: () => void;
  onEnd?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Live voice session panel with audio levels, transcript and latency readout. */
export function VoiceSession({
  agent, status, durationMs, latencyMs, levels = [0.3, 0.6, 0.9, 0.5, 0.7, 0.4, 0.8, 0.3],
  transcript = [], onToggleMute, onEnd, headingLevel = 3, className,
}: VoiceSessionProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const label = { listening: "Listening", speaking: "Speaking", muted: "Muted", ended: "Ended" }[status];
  const tone = status === "speaking" ? "accent" : status === "listening" ? "success" : "neutral";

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
        <span role="status"><Badge tone={tone}>{label}</Badge></span>
      </header>
      <div className="cf-card-body cf-decision">
        <div className="cf-voice-bars" role="img" aria-label={`Audio level, ${label.toLowerCase()}`}>
          {levels.map((level, idx) => (
            <span key={idx} style={{ height: `${Math.max(15, Math.min(100, level * 100))}%` }} data-live={status === "listening" || status === "speaking" || undefined} />
          ))}
        </div>
        {transcript.length > 0 && (
          <ol className="cf-excerpt" aria-label="Transcript">
            {transcript.map((line) => (
              <li key={line.id}>
                <span className="cf-muted">{line.speaker}</span>
                <span>{line.text}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      {status !== "ended" && (onToggleMute || onEnd) && (
        <footer className="cf-card-foot">
          {onToggleMute && <Button size="sm" variant="secondary" onClick={onToggleMute}>{status === "muted" ? "Unmute" : "Mute"}</Button>}
          {onEnd && <Button size="sm" variant="danger" onClick={onEnd}>End call</Button>}
        </footer>
      )}
    </section>
  );
}

export interface CursorDocumentLine {
  id: string;
  text: string;
}

export interface AgentCursor {
  id: string;
  agent: string;
  lineId: string;
  column: number;
  selectionEnd?: number;
  status?: "reading" | "editing" | "idle";
  action?: string;
}

export interface AgentCursorsProps {
  title?: string;
  lines: CursorDocumentLine[];
  cursors: AgentCursor[];
  onSelectCursor?: (cursor: AgentCursor) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Collaborative document view showing live agent cursor positions, selections, and actions. */
export function AgentCursors({
  title = "Document", lines, cursors, onSelectCursor, headingLevel = 3, className,
}: AgentCursorsProps) {
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  return (
    <section className={cx("cf-card", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-collab-tags" role="group" aria-label="Active agent cursors">
          {cursors.map((c) => (
            <Button
              key={c.id}
              size="sm"
              variant={focusedId === c.id ? "primary" : "ghost"}
              onClick={() => {
                setFocusedId(focusedId === c.id ? null : c.id);
                onSelectCursor?.(c);
              }}
            >
              {c.agent}{c.status ? ` · ${c.status}` : ""}
            </Button>
          ))}
        </div>
      </header>
      <div className="cf-card-body">
        <ol className="cf-cursor-doc" aria-labelledby={titleId}>
          {lines.map((line, index) => {
            const lineCursors = cursors.filter((c) => c.lineId === line.id);
            return (
              <li key={line.id} className="cf-cursor-line" data-highlighted={lineCursors.some((c) => c.id === focusedId) || undefined}>
                <span className="cf-time cf-cursor-num" aria-hidden="true">{index + 1}</span>
                <span className="cf-cursor-text">{line.text}</span>
                {lineCursors.length > 0 && (
                  <span className="cf-cursor-badges">
                    {lineCursors.map((c) => (
                      <Badge key={c.id} tone={c.status === "editing" ? "accent" : "neutral"}>
                        {c.agent} @ col {c.column}{c.action ? `: ${c.action}` : ""}
                      </Badge>
                    ))}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
