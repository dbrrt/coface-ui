"use client";
import { Menu } from "@base-ui/react/menu";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { cx } from "../lib/cx.js";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";
import { Avatar, Badge } from "./status.js";

export interface CommentAuthor {
  name: string;
  src?: string;
  role?: string;
  kind?: "person" | "agent";
}

export interface PanelComment {
  id: string;
  author: CommentAuthor;
  text: string;
  createdAt: number | Date | string;
  resolved?: boolean;
  editApplied?: boolean;
}

export type CommentsFilter = "open" | "resolved" | "all";
export type CommentsSort = "newest" | "oldest" | "unresolved";

export interface CommentsPanelProps {
  /** Controlled list of comments. Omit to manage newly added comments internally. */
  comments?: PanelComment[];
  /** Starting comments when uncontrolled. */
  defaultComments?: PanelComment[];
  title?: string;
  /** Author used for newly submitted comments. */
  currentUser?: CommentAuthor;
  /** Runs an `/edit` command comment. The button shows "Running…" until the promise settles. */
  onRunEdit?: (comment: PanelComment) => Promise<void> | void;
  /** Called whenever a new comment is submitted from the composer. */
  onAdd?: (comment: PanelComment) => void;
  /** Called when a comment's resolved state toggles. */
  onResolveChange?: (id: string, resolved: boolean) => void;
  /** Shows a close button in the header when provided. */
  onClose?: () => void;
  placeholder?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const FILTERS: { id: CommentsFilter; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "resolved", label: "Resolved" },
  { id: "all", label: "All" },
];

const SORTS: { id: CommentsSort; label: string }[] = [
  { id: "newest", label: "Newest" },
  { id: "oldest", label: "Oldest" },
  { id: "unresolved", label: "Unresolved first" },
];

function toTimestamp(value: number | Date | string): number {
  if (typeof value === "number") return value;
  const parsed = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toIso(value: number | Date | string): string {
  const ts = toTimestamp(value);
  return ts > 0 ? new Date(ts).toISOString() : new Date().toISOString();
}

function formatTimeLabel(value: number | Date | string): string {
  const ts = toTimestamp(value);
  if (!ts) return typeof value === "string" ? value : "";
  const diffSec = Math.round((Date.now() - ts) / 1000);
  if (Math.abs(diffSec) < 45) return "Just now";
  const diffMin = Math.round(diffSec / 60);
  if (diffMin > 0 && diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr > 0 && diffHr < 24) return `${diffHr}h ago`;
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(ts));
}

function parseEditCommand(text: string): string | null {
  const trimmed = text.trimStart();
  if (!/^\/edit(\s|$)/i.test(trimmed)) return null;
  return trimmed.replace(/^\/edit\s*/i, "").trim();
}

/** Comment feed with filter tabs, sort radio menu, runnable /edit commands, resolve toggle, and composer. */
export function CommentsPanel({
  comments,
  defaultComments = [],
  title = "Comments",
  currentUser = { name: "You" },
  onRunEdit,
  onAdd,
  onResolveChange,
  onClose,
  placeholder = "Add a comment or /edit…",
  headingLevel = 3,
  className,
}: CommentsPanelProps) {
  const titleId = useId();
  const listId = useId();
  const composerId = useId();
  const Heading = `h${headingLevel}` as const;

  const [internal, setInternal] = useState<PanelComment[]>(defaultComments);
  const items = comments ?? internal;

  const [filter, setFilter] = useState<CommentsFilter>("open");
  const [sort, setSort] = useState<CommentsSort>("newest");
  const [draft, setDraft] = useState("");
  const [runningIds, setRunningIds] = useState<Record<string, boolean>>({});
  const [appliedIds, setAppliedIds] = useState<Record<string, boolean>>({});
  const [failedIds, setFailedIds] = useState<Record<string, string>>({});
  const [resolvedOverrides, setResolvedOverrides] = useState<Record<string, boolean>>({});
  const [announcement, setAnnouncement] = useState("");

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const nextId = useRef(1);

  const isResolved = (comment: PanelComment) =>
    comments !== undefined && onResolveChange !== undefined
      ? Boolean(comment.resolved)
      : (resolvedOverrides[comment.id] ?? Boolean(comment.resolved));

  const openCount = items.filter((item) => !isResolved(item)).length;
  const resolvedCount = items.length - openCount;
  const counts: Record<CommentsFilter, number> = {
    open: openCount,
    resolved: resolvedCount,
    all: items.length,
  };

  const visible = items
    .filter((item) => {
      if (filter === "open") return !isResolved(item);
      if (filter === "resolved") return isResolved(item);
      return true;
    })
    .sort((a, b) => {
      if (sort === "unresolved") {
        const ra = isResolved(a) ? 1 : 0;
        const rb = isResolved(b) ? 1 : 0;
        if (ra !== rb) return ra - rb;
      }
      const ta = toTimestamp(a.createdAt);
      const tb = toTimestamp(b.createdAt);
      return sort === "oldest" ? ta - tb : tb - ta;
    });

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % FILTERS.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + FILTERS.length) % FILTERS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = FILTERS.length - 1;
    else return;
    event.preventDefault();
    setFilter(FILTERS[next]!.id);
    tabRefs.current[next]?.focus();
  };

  const handleToggleResolve = (comment: PanelComment) => {
    const next = !isResolved(comment);
    if (comments === undefined) {
      setInternal((prev) => prev.map((c) => (c.id === comment.id ? { ...c, resolved: next } : c)));
    } else if (!onResolveChange) {
      setResolvedOverrides((prev) => ({ ...prev, [comment.id]: next }));
    }
    onResolveChange?.(comment.id, next);
    setAnnouncement(next ? `Resolved comment by ${comment.author.name}.` : `Reopened comment by ${comment.author.name}.`);
  };

  const handleRunEdit = async (comment: PanelComment) => {
    if (!onRunEdit || runningIds[comment.id]) return;
    setRunningIds((prev) => ({ ...prev, [comment.id]: true }));
    setFailedIds((prev) => {
      const copy = { ...prev };
      delete copy[comment.id];
      return copy;
    });
    try {
      await onRunEdit(comment);
      setAppliedIds((prev) => ({ ...prev, [comment.id]: true }));
      if (comments === undefined) {
        setInternal((prev) => prev.map((c) => (c.id === comment.id ? { ...c, editApplied: true } : c)));
      }
      setAnnouncement("Edit applied.");
    } catch {
      setFailedIds((prev) => ({ ...prev, [comment.id]: "Could not run edit. Try again." }));
      setAnnouncement("Edit failed.");
    } finally {
      setRunningIds((prev) => ({ ...prev, [comment.id]: false }));
    }
  };

  const submitDraft = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    const created: PanelComment = {
      id: `comment-${Date.now()}-${nextId.current++}`,
      author: currentUser,
      text: trimmed,
      createdAt: Date.now(),
      resolved: false,
    };
    if (comments === undefined) {
      setInternal((prev) => [created, ...prev]);
    }
    onAdd?.(created);
    setDraft("");
    if (filter === "resolved") setFilter("open");
    setAnnouncement(`New comment from ${currentUser.name}: ${trimmed}`);
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitDraft();
    }
  };

  const currentSortLabel = SORTS.find((s) => s.id === sort)?.label ?? "Newest";
  const draftIsEdit = parseEditCommand(draft) !== null;

  return (
    <section className={cx("cf-card cf-cp", className)} aria-labelledby={titleId}>
      <header className="cf-card-head cf-cp-head">
        <div className="cf-cp-head-title">
          <Heading id={titleId} className="cf-card-title">{title}</Heading>
          <Badge tone="neutral">{items.length}</Badge>
        </div>
        <div className="cf-cp-head-actions">
          <Menu.Root>
            <Menu.Trigger className="cf-button cf-cp-sort-trigger" data-variant="ghost" data-size="sm">
              <span>{currentSortLabel}</span>
              <ChevronDownIcon />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner className="cf-positioner" side="bottom" align="end" sideOffset={4}>
                <Menu.Popup className="cf-popup cf-menu">
                  <Menu.RadioGroup value={sort} onValueChange={(v) => setSort(v as CommentsSort)}>
                    {SORTS.map((option) => (
                      <Menu.RadioItem key={option.id} value={option.id} className="cf-menu-item">
                        <span className="cf-menu-text">{option.label}</span>
                        <Menu.RadioItemIndicator className="cf-menu-end">
                          <CheckIcon />
                        </Menu.RadioItemIndicator>
                      </Menu.RadioItem>
                    ))}
                  </Menu.RadioGroup>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          {onClose && (
            <IconButton label="Close comments" variant="ghost" size="sm" icon={<CloseIcon />} onClick={onClose} />
          )}
        </div>
      </header>

      <div className="cf-cp-tabs" role="tablist" aria-label="Filter comments">
        {FILTERS.map((tab, index) => {
          const selected = filter === tab.id;
          return (
            <button
              key={tab.id}
              id={`${titleId}-tab-${tab.id}`}
              ref={(node) => { tabRefs.current[index] = node; }}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={listId}
              tabIndex={selected ? 0 : -1}
              className="cf-cp-tab"
              onClick={() => setFilter(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              <span>{tab.label}</span>
              <span className="cf-cp-tab-count">{counts[tab.id]}</span>
            </button>
          );
        })}
      </div>

      <div className="cf-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div id={listId} role="tabpanel" aria-labelledby={`${titleId}-tab-${filter}`} className="cf-cp-feed">
        {visible.length === 0 ? (
          <p className="cf-muted cf-cp-empty">
            {filter === "open" ? "No open comments." : filter === "resolved" ? "No resolved comments." : "No comments yet."}
          </p>
        ) : (
          <ol className="cf-cp-list">
            {visible.map((comment) => {
              const resolved = isResolved(comment);
              const editInstruction = parseEditCommand(comment.text);
              const running = Boolean(runningIds[comment.id]);
              const applied = Boolean(comment.editApplied || appliedIds[comment.id]);
              const errorText = failedIds[comment.id];

              return (
                <li
                  key={comment.id}
                  className="cf-cp-item"
                  data-resolved={resolved || undefined}
                >
                  <div className="cf-cp-item-head">
                    <Avatar
                      name={comment.author.name}
                      src={comment.author.src}
                      kind={comment.author.kind ?? "person"}
                      size={24}
                      decorative
                    />
                    <div className="cf-cp-meta">
                      <span className="cf-cp-author">{comment.author.name}</span>
                      {comment.author.role && <span className="cf-muted cf-cp-role">{comment.author.role}</span>}
                      <time className="cf-time" dateTime={toIso(comment.createdAt)}>
                        {formatTimeLabel(comment.createdAt)}
                      </time>
                    </div>
                    <button
                      type="button"
                      className="cf-cp-resolve"
                      aria-pressed={resolved}
                      aria-label={resolved ? `Reopen comment by ${comment.author.name}` : `Resolve comment by ${comment.author.name}`}
                      onClick={() => handleToggleResolve(comment)}
                    >
                      <CheckIcon />
                      <span>{resolved ? "Resolved" : "Resolve"}</span>
                    </button>
                  </div>

                  {editInstruction !== null ? (
                    <div className="cf-cp-edit-box">
                      <div className="cf-cp-edit-row">
                        <Badge tone="accent">/edit</Badge>
                        <p className="cf-cp-text">{editInstruction || "Apply edit"}</p>
                      </div>
                      {onRunEdit && (
                        <div className="cf-cp-edit-actions">
                          {applied ? (
                            <Badge tone="success" icon={<CheckIcon />}>Applied</Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={running}
                              onClick={() => void handleRunEdit(comment)}
                            >
                              {running ? "Running…" : "Run edit"}
                            </Button>
                          )}
                        </div>
                      )}
                      {errorText && <p className="cf-cp-error" role="alert">{errorText}</p>}
                    </div>
                  ) : (
                    <p className="cf-cp-text">{comment.text}</p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <form
        className="cf-cp-composer"
        onSubmit={(event) => {
          event.preventDefault();
          submitDraft();
        }}
      >
        <label htmlFor={composerId} className="cf-sr-only">
          Add a comment
        </label>
        <textarea
          id={composerId}
          className="cf-cp-input"
          rows={2}
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleComposerKeyDown}
        />
        <div className="cf-cp-composer-bar">
          <span className="cf-muted cf-cp-hint">
            {draftIsEdit ? (
              <Badge tone="accent">/edit command</Badge>
            ) : (
              "Start with /edit for a runnable edit"
            )}
          </span>
          <Button type="submit" size="sm" variant="primary" disabled={!draft.trim()}>
            Send
          </Button>
        </div>
      </form>
    </section>
  );
}
