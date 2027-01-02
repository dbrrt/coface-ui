"use client";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import { CloseIcon } from "../lib/icons.js";
import type { Tone } from "../lib/run.js";
import { Button, IconButton } from "./actions.js";
import { SegmentedControl } from "./navigation.js";
import { Badge, EmptyState } from "./status.js";

export interface ContextPart {
  id: string;
  label: string;
  tokens: number;
  removable?: boolean;
}

export interface ContextUsageProps {
  title?: string;
  parts?: ContextPart[];
  /** Alias for `parts`. */
  breakdown?: ContextPart[];
  /** How many tokens fit. */
  limit: number;
  /** Share (0–1) at which warning tone activates, default 0.8. */
  warningAt?: number;
  onRemove?: (part: ContextPart) => void;
  onCompact?: () => void;
  onClear?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** What fills an agent's context, largest first, and what can be taken out or compacted. */
export function ContextUsage({
  title = "Context", parts: partsProp, breakdown, limit, warningAt = 0.8,
  onRemove, onCompact, onClear, headingLevel = 3, className,
}: ContextUsageProps) {
  const parts = partsProp ?? breakdown ?? [];
  const root = useRef<HTMLElement>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const total = parts.reduce((sum, part) => sum + part.tokens, 0);
  const share = limit > 0 ? total / limit : 0;
  const tone: Tone = share >= 1 ? "danger" : share >= warningAt ? "warning" : "neutral";
  const sorted = [...parts].sort((a, b) => b.tokens - a.tokens);
  const shade = (index: number) => ({ "--cf-shade": `${Math.max(20, 100 - index * 18)}%` }) as CSSProperties;
  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-context", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-fold-actions">
          <Badge tone={tone}>{Math.round(share * 100)}% used</Badge>
          {onCompact && total > 0 && <Button size="sm" variant="secondary" onClick={onCompact}>Compact</Button>}
          {onClear && total > 0 && <Button size="sm" variant="ghost" onClick={onClear}>Clear</Button>}
        </div>
      </header>
      <div className="cf-card-body">
        <div className="cf-context-bar" aria-hidden="true">
          {sorted.map((part, index) => <span key={part.id} style={{ ...shade(index), width: `${(part.tokens / Math.max(total, limit, 1)) * 100}%` }} />)}
        </div>
        <p className="cf-muted">{total.toLocaleString()} of {limit.toLocaleString()} tokens{share >= 1 && ". Remove something to continue"}</p>
        <ul>
          {sorted.map((part, index) => (
            <li key={part.id}>
              <span className="cf-swatch" style={shade(index)} aria-hidden="true" />
              <span>{part.label}</span>
              <span className="cf-time">{part.tokens.toLocaleString()}</span>
              {onRemove && part.removable && (
                <IconButton
                  size="sm" tooltip={false} label={`Remove ${part.label}`} icon={<CloseIcon />}
                  onClick={() => {
                    root.current?.focus();
                    onRemove(part);
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export interface Memory {
  id: string;
  text: string;
  /** Where it was learned: "From a chat on 3 December". */
  source?: string;
  category?: string;
  pinned?: boolean;
}

export interface MemoryPanelProps {
  title?: string;
  memories: Memory[];
  onChange?: (memories: Memory[]) => void;
  searchable?: boolean;
  categories?: string[];
  onPin?: (id: string, pinned: boolean) => void;
  onEdit?: (id: string, text: string) => void;
  onAdd?: (text: string, category?: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** What an assistant remembers, to correct, pin, add or forget. The last one forgotten can be brought back. */
export function MemoryPanel({
  title = "Memory", memories, onChange, searchable = false, categories = [],
  onPin, onEdit, onAdd, headingLevel = 3, className,
}: MemoryPanelProps) {
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [forgotten, setForgotten] = useState<{ memory: Memory; index: number } | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [newText, setNewText] = useState("");
  const root = useRef<HTMLElement>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const derivedCategories = categories.length > 0
    ? categories
    : Array.from(new Set(memories.map((m) => m.category).filter((c): c is string => Boolean(c))));

  const filtered = memories.filter((m) => {
    if (category !== "all" && m.category !== category) return false;
    if (searchable && query.trim()) {
      const q = query.trim().toLowerCase();
      return m.text.toLowerCase().includes(q) || Boolean(m.source?.toLowerCase().includes(q));
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  const save = () => {
    if (!editing?.text.trim()) return;
    root.current?.focus();
    const trimmed = editing.text.trim();
    onEdit?.(editing.id, trimmed);
    onChange?.(memories.map((memory) => (memory.id === editing.id ? { ...memory, text: trimmed } : memory)));
    setEditing(null);
  };
  const cancel = () => {
    root.current?.focus();
    setEditing(null);
  };
  const addMemory = () => {
    const trimmed = newText.trim();
    if (!trimmed) return;
    const cat = category !== "all" ? category : undefined;
    onAdd?.(trimmed, cat);
    onChange?.([...memories, { id: `mem-${Date.now().toString(36)}`, text: trimmed, category: cat }]);
    setNewText("");
  };
  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-memory", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-fold-actions">
          {searchable && (
            <div className="cf-input cf-table-search">
              <input
                type="search"
                aria-label={`Search ${title}`}
                placeholder="Search memories…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          )}
          <span className="cf-muted">{memories.length} saved</span>
        </div>
      </header>
      {derivedCategories.length > 0 && (
        <div className="cf-card-head">
          <SegmentedControl
            aria-label="Memory category"
            value={category}
            onChange={setCategory}
            options={[{ value: "all", label: "All" }, ...derivedCategories.map((c) => ({ value: c, label: c }))]}
          />
        </div>
      )}
      {sorted.length === 0 && <div className="cf-card-body"><EmptyState title="Nothing remembered" /></div>}
      {sorted.length > 0 && (
        <ul className="cf-rows">
          {sorted.map((memory) => {
            const origIndex = memories.findIndex((m) => m.id === memory.id);
            return (
              <li key={memory.id}>
                {editing?.id === memory.id ? (
                  <>
                    <textarea
                      autoFocus className="cf-textarea" aria-label="Memory" value={editing.text}
                      onChange={(event) => setEditing({ id: memory.id, text: event.target.value })}
                      onKeyDown={(event) => event.key === "Escape" && cancel()}
                    />
                    <div className="cf-fold-actions">
                      <Button size="sm" variant="primary" disabled={!editing.text.trim()} onClick={save}>Save</Button>
                      <Button size="sm" onClick={cancel}>Cancel</Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="cf-fold-text">
                      <span id={`${titleId}-${memory.id}`}>{memory.text}</span>
                      {(memory.pinned || memory.category) && (
                        <div className="cf-fold-actions">
                          {memory.pinned && <Badge tone="accent">Pinned</Badge>}
                          {memory.category && <Badge>{memory.category}</Badge>}
                        </div>
                      )}
                      {memory.source && <span className="cf-muted">{memory.source}</span>}
                    </div>
                    {(onPin || onChange) && (onPin !== undefined || memory.pinned !== undefined) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-pressed={Boolean(memory.pinned)}
                        onClick={() => {
                          const next = !memory.pinned;
                          onPin?.(memory.id, next);
                          onChange?.(memories.map((m) => (m.id === memory.id ? { ...m, pinned: next } : m)));
                        }}
                      >
                        {memory.pinned ? "Unpin" : "Pin"}
                      </Button>
                    )}
                    {(onChange || onEdit) && (
                      <Button size="sm" variant="ghost" aria-describedby={`${titleId}-${memory.id}`} onClick={() => setEditing({ id: memory.id, text: memory.text })}>Edit</Button>
                    )}
                    {onChange && (
                      <Button
                        size="sm" variant="ghost" aria-describedby={`${titleId}-${memory.id}`}
                        onClick={() => {
                          root.current?.focus();
                          setForgotten({ memory, index: origIndex >= 0 ? origIndex : 0 });
                          onChange(memories.filter((other) => other.id !== memory.id));
                        }}
                      >
                        Forget
                      </Button>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {onAdd && (
        <form
          className="cf-card-foot cf-time-row"
          onSubmit={(e) => {
            e.preventDefault();
            addMemory();
          }}
        >
          <div className="cf-input" style={{ flex: 1 }}>
            <input
              type="text"
              aria-label="Add memory"
              placeholder="Remember something new…"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
            />
          </div>
          <Button size="sm" variant="primary" type="submit" disabled={!newText.trim()}>Add</Button>
        </form>
      )}
      <div role="status">
        {forgotten && onChange && (
          <div className="cf-memory-undo">
            <span>Forgotten: {forgotten.memory.text}</span>
            <Button
              size="sm"
              onClick={() => {
                root.current?.focus();
                onChange([...memories.slice(0, forgotten.index), forgotten.memory, ...memories.slice(forgotten.index)]);
                setForgotten(null);
              }}
            >
              Undo
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Shared helpers for memory.tsx                                       */
/* ------------------------------------------------------------------ */

const MEMORY_PALETTE = [
  "var(--cf-accent, #2563eb)",
  "var(--cf-purple, #7c3aed)",
  "var(--cf-teal, #0d9488)",
  "var(--cf-orange, #ea580c)",
  "var(--cf-pink, #db2777)",
  "var(--cf-success, #16a34a)",
];

function MemoryPixelMark({ seed, color, active = false, size = 18 }: { seed: string; color?: string; active?: boolean; size?: number }) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const cells: number[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      if (((hash >> (row * 2 + col)) & 1) === 1) {
        cells.push(row * 4 + col, row * 4 + (3 - col));
      }
    }
  }
  if (cells.length === 0) cells.push(5, 6, 9, 10);
  return (
    <span
      className={cx("cf-pixel-mark", active && "cf-pixel-twinkle")}
      style={{ "--cf-mark-color": color ?? "var(--cf-accent)", width: size, height: size } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 4 4" width={size} height={size}>
        {cells.map((idx) => (
          <rect key={idx} x={idx % 4} y={Math.floor(idx / 4)} width="0.92" height="0.92" rx="0.15" fill="currentColor" />
        ))}
      </svg>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 1. MemoryGraph                                                      */
/* ------------------------------------------------------------------ */

export interface MemoryGraphAgent {
  id: string;
  name: string;
  subtitle?: string;
  logo?: ReactNode;
}

export interface MemoryGraphNode {
  id: string;
  text: string;
  source?: string;
  tag?: string;
  artifact?: { name: string; kind?: string; logo?: ReactNode; href?: string };
  via?: string;
  replaces?: string;
  outdated?: boolean;
  related?: string[];
  learned?: number;
  uses?: number;
  disabled?: boolean;
}

export interface MemoryGraphTool {
  id: string;
  name: string;
  logo?: ReactNode;
  access?: string;
  scope?: string;
  note?: string;
  used?: number;
  calls?: number;
  disabled?: boolean;
}

export interface MemoryGraphProps {
  agent: MemoryGraphAgent;
  memories: MemoryGraphNode[];
  tools: MemoryGraphTool[];
  using?: string[];
  recalling?: string[];
  onToggle?: (kind: "memory" | "tool", id: string, enabled: boolean) => void;
  onAdd?: (memory: { text: string; tag?: string; source?: string }) => void;
  title?: string;
  className?: string;
}

/** Agent in the center flanked by active memories on the left and reachable tools on the right. */
export function MemoryGraph({
  agent,
  memories,
  tools,
  using = [],
  recalling = [],
  onToggle,
  onAdd,
  title = "Memory graph",
  className,
}: MemoryGraphProps) {
  const titleId = useId();
  const [localDisabled, setLocalDisabled] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<{ kind: "memory" | "tool" | "more-mem" | "more-tool"; id?: string } | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [draftTag, setDraftTag] = useState("Preference");
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const memVisible = memories.slice(0, 5);
  const memOverflow = memories.slice(5);
  const toolVisible = tools.slice(0, 5);
  const toolOverflow = tools.slice(5);

  const isDisabled = (kind: "memory" | "tool", id: string, propDisabled?: boolean) =>
    localDisabled[`${kind}:${id}`] ?? Boolean(propDisabled);

  const toggleItem = (kind: "memory" | "tool", id: string, currentDisabled: boolean) => {
    const nextEnabled = currentDisabled;
    setLocalDisabled((prev) => ({ ...prev, [`${kind}:${id}`]: !nextEnabled }));
    onToggle?.(kind, id, nextEnabled);
  };

  const selectedMem = selected?.kind === "memory" ? memories.find((m) => m.id === selected.id) : undefined;
  const selectedTool = selected?.kind === "tool" ? tools.find((t) => t.id === selected.id) : undefined;

  const activeToolNames = tools.filter((t) => using.includes(t.id) && !isDisabled("tool", t.id, t.disabled)).map((t) => t.name);
  const statusText = activeToolNames.length > 0
    ? `Using ${activeToolNames.join(", ")}`
    : recalling.length > 0
      ? `Recalling ${recalling.length} ${recalling.length === 1 ? "memory" : "memories"}`
      : agent.subtitle ?? "Idle";

  const closeOverlay = () => {
    setSelected(null);
    setAddOpen(false);
    lastTriggerRef.current?.focus();
  };

  const handleSideKeyDown = (e: KeyboardEvent<HTMLUListElement>, side: "memory" | "tool") => {
    const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button.cf-mgraph-node"));
    const idx = buttons.indexOf(e.target as HTMLButtonElement);
    if (idx < 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      buttons[Math.min(buttons.length - 1, idx + 1)]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      buttons[Math.max(0, idx - 1)]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      buttons[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      buttons[buttons.length - 1]?.focus();
    } else if (e.key === "ArrowRight" && side === "memory") {
      e.preventDefault();
      e.currentTarget.closest(".cf-mgraph-grid")?.querySelector<HTMLButtonElement>(".cf-mgraph-center-btn")?.focus();
    } else if (e.key === "ArrowLeft" && side === "tool") {
      e.preventDefault();
      e.currentTarget.closest(".cf-mgraph-grid")?.querySelector<HTMLButtonElement>(".cf-mgraph-center-btn")?.focus();
    }
  };

  return (
    <section
      className={cx("cf-card cf-mgraph", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && (selected || addOpen)) {
          e.preventDefault();
          closeOverlay();
        }
      }}
    >
      <header className="cf-card-head">
        <h3 id={titleId} className="cf-card-title">{title}</h3>
        <span className="cf-time" role="status" aria-live="polite">{statusText}</span>
      </header>

      <div className="cf-mgraph-grid">
        <div className="cf-mgraph-col">
          <span className="cf-dloop-kicker">Memories ({memories.length})</span>
          <ul className="cf-mgraph-list" aria-label="Memories" onKeyDown={(e) => handleSideKeyDown(e, "memory")}>
            {memVisible.map((m) => {
              const off = isDisabled("memory", m.id, m.disabled);
              const isRecalling = recalling.includes(m.id) && !off;
              const replaced = Boolean(m.outdated || memories.some((other) => other.replaces === m.id));
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    className="cf-mgraph-node"
                    data-recalling={isRecalling || undefined}
                    data-outdated={replaced || undefined}
                    data-disabled={off || undefined}
                    aria-expanded={selected?.kind === "memory" && selected.id === m.id}
                    aria-label={`${m.text}${m.source ? `, from ${m.source}` : ""}${replaced ? ", outdated" : ""}${off ? ", switched off" : ""}${isRecalling ? ", recalled" : ""}`}
                    onClick={(e) => {
                      lastTriggerRef.current = e.currentTarget;
                      setAddOpen(false);
                      setSelected(selected?.kind === "memory" && selected.id === m.id ? null : { kind: "memory", id: m.id });
                    }}
                  >
                    <span className="cf-mgraph-text">{m.text}</span>
                    <span className="cf-int-head">
                      {m.source && <span className="cf-time">{m.source}</span>}
                      {replaced && <Badge tone="neutral">Outdated</Badge>}
                      {off && <Badge tone="neutral">Off</Badge>}
                      {isRecalling && <Badge tone="accent">Recalled</Badge>}
                    </span>
                  </button>
                </li>
              );
            })}
            {memOverflow.length > 0 && (
              <li>
                <button
                  type="button"
                  className="cf-mgraph-node cf-mgraph-more"
                  aria-expanded={selected?.kind === "more-mem"}
                  onClick={(e) => {
                    lastTriggerRef.current = e.currentTarget;
                    setSelected(selected?.kind === "more-mem" ? null : { kind: "more-mem" });
                  }}
                >
                  +{memOverflow.length} more memories
                </button>
              </li>
            )}
          </ul>
        </div>

        <div className="cf-mgraph-center">
          <div className="cf-mgraph-hub">
            {agent.logo ?? <MemoryPixelMark seed={agent.id} active={activeToolNames.length > 0 || recalling.length > 0} size={28} />}
            <strong>{agent.name}</strong>
            <span className="cf-muted">{statusText}</span>
            <div className="cf-mgraph-tool-pills" aria-hidden="true">
              {tools.slice(0, 6).map((t) => (
                <span
                  key={t.id}
                  className="cf-mgraph-mini-logo"
                  data-active={using.includes(t.id) || undefined}
                >
                  {t.logo ?? t.name.slice(0, 1).toUpperCase()}
                </span>
              ))}
            </div>
            {onAdd && (
              <Button
                size="sm"
                variant="secondary"
                className="cf-mgraph-center-btn"
                aria-expanded={addOpen}
                onClick={(e) => {
                  lastTriggerRef.current = e.currentTarget;
                  setSelected(null);
                  setAddOpen(!addOpen);
                }}
              >
                Add memory
              </Button>
            )}
          </div>
        </div>

        <div className="cf-mgraph-col">
          <span className="cf-dloop-kicker">Tools ({tools.length})</span>
          <ul className="cf-mgraph-list" aria-label="Tools" onKeyDown={(e) => handleSideKeyDown(e, "tool")}>
            {toolVisible.map((t) => {
              const off = isDisabled("tool", t.id, t.disabled);
              const inUse = using.includes(t.id) && !off;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    className="cf-mgraph-node"
                    data-using={inUse || undefined}
                    data-disabled={off || undefined}
                    aria-expanded={selected?.kind === "tool" && selected.id === t.id}
                    aria-label={`${t.name}${t.scope ? `, ${t.scope}` : ""}${inUse ? ", in use" : ""}${off ? ", switched off" : ""}`}
                    onClick={(e) => {
                      lastTriggerRef.current = e.currentTarget;
                      setAddOpen(false);
                      setSelected(selected?.kind === "tool" && selected.id === t.id ? null : { kind: "tool", id: t.id });
                    }}
                  >
                    <span className="cf-int-head">
                      <span className="cf-mgraph-mini-logo" aria-hidden="true">{t.logo ?? t.name.slice(0, 1).toUpperCase()}</span>
                      <strong>{t.name}</strong>
                      {inUse && <Badge tone="accent">In use</Badge>}
                      {off && <Badge tone="neutral">Off</Badge>}
                    </span>
                    {(t.access || t.scope) && (
                      <span className="cf-time">{[t.access, t.scope].filter(Boolean).join(" · ")}</span>
                    )}
                  </button>
                </li>
              );
            })}
            {toolOverflow.length > 0 && (
              <li>
                <button
                  type="button"
                  className="cf-mgraph-node cf-mgraph-more"
                  aria-expanded={selected?.kind === "more-tool"}
                  onClick={(e) => {
                    lastTriggerRef.current = e.currentTarget;
                    setSelected(selected?.kind === "more-tool" ? null : { kind: "more-tool" });
                  }}
                >
                  +{toolOverflow.length} more tools
                </button>
              </li>
            )}
          </ul>
        </div>
      </div>

      {addOpen && onAdd && (
        <div className="cf-mgraph-dialog" role="dialog" aria-label="Add memory">
          <div className="cf-int-head">
            <strong>New memory for {agent.name}</strong>
            <Button size="sm" variant="ghost" onClick={closeOverlay} aria-label="Close add memory">
              <CloseIcon />
            </Button>
          </div>
          <label className="cf-sr" htmlFor={`${titleId}-add-mem`}>Memory text</label>
          <textarea
            id={`${titleId}-add-mem`}
            className="cf-textarea"
            rows={2}
            placeholder="What should the agent remember?"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
          />
          <div className="cf-row-actions">
            <input
              className="cf-input"
              aria-label="Category tag"
              value={draftTag}
              onChange={(e) => setDraftTag(e.target.value)}
            />
            <Button
              size="sm"
              variant="primary"
              disabled={!draftText.trim()}
              onClick={() => {
                onAdd({ text: draftText.trim(), tag: draftTag.trim() || undefined, source: "Added manually" });
                setDraftText("");
                closeOverlay();
              }}
            >
              Save
            </Button>
          </div>
        </div>
      )}

      {selectedMem && (
        <div className="cf-mgraph-dialog" role="dialog" aria-label={selectedMem.text}>
          <div className="cf-int-head">
            <strong>{selectedMem.tag ?? "Memory"}</strong>
            <Button size="sm" variant="ghost" onClick={closeOverlay} aria-label="Close details">
              <CloseIcon />
            </Button>
          </div>
          <p>{selectedMem.text}</p>
          <div className="cf-mgraph-meta">
            {selectedMem.source && <span>Source: {selectedMem.source}</span>}
            {typeof selectedMem.uses === "number" && Number.isFinite(selectedMem.uses) && <span>Used {selectedMem.uses}×</span>}
            {selectedMem.artifact && (
              <span className="cf-int-head">
                {selectedMem.artifact.logo}
                <span>{selectedMem.artifact.name}</span>
                {selectedMem.artifact.href && (
                  <a href={selectedMem.artifact.href} className="cf-inline-link">Open</a>
                )}
              </span>
            )}
          </div>
          <div className="cf-row-actions">
            <Button
              size="sm"
              role="switch"
              aria-checked={!isDisabled("memory", selectedMem.id, selectedMem.disabled)}
              onClick={() => toggleItem("memory", selectedMem.id, isDisabled("memory", selectedMem.id, selectedMem.disabled))}
            >
              {isDisabled("memory", selectedMem.id, selectedMem.disabled) ? "Enable memory" : "Disable memory"}
            </Button>
          </div>
        </div>
      )}

      {selectedTool && (
        <div className="cf-mgraph-dialog" role="dialog" aria-label={selectedTool.name}>
          <div className="cf-int-head">
            <strong>{selectedTool.name}</strong>
            <Button size="sm" variant="ghost" onClick={closeOverlay} aria-label="Close details">
              <CloseIcon />
            </Button>
          </div>
          <div className="cf-mgraph-meta">
            {selectedTool.access && <span>Access: {selectedTool.access}</span>}
            {selectedTool.scope && <span>Scope: {selectedTool.scope}</span>}
            {typeof selectedTool.calls === "number" && Number.isFinite(selectedTool.calls) && <span>{selectedTool.calls} calls</span>}
          </div>
          {selectedTool.note && <p className="cf-muted">{selectedTool.note}</p>}
          <div className="cf-row-actions">
            <Button
              size="sm"
              role="switch"
              aria-checked={!isDisabled("tool", selectedTool.id, selectedTool.disabled)}
              onClick={() => toggleItem("tool", selectedTool.id, isDisabled("tool", selectedTool.id, selectedTool.disabled))}
            >
              {isDisabled("tool", selectedTool.id, selectedTool.disabled) ? "Enable tool" : "Disable tool"}
            </Button>
          </div>
        </div>
      )}

      {(selected?.kind === "more-mem" || selected?.kind === "more-tool") && (
        <div className="cf-mgraph-dialog" role="dialog" aria-label={selected.kind === "more-mem" ? "More memories" : "More tools"}>
          <div className="cf-int-head">
            <strong>{selected.kind === "more-mem" ? "Additional memories" : "Additional tools"}</strong>
            <Button size="sm" variant="ghost" onClick={closeOverlay} aria-label="Close list">
              <CloseIcon />
            </Button>
          </div>
          <ul className="cf-rows">
            {selected.kind === "more-mem"
              ? memOverflow.map((m) => (
                  <li key={m.id} className="cf-change-row">
                    <span>{m.text}</span>
                    {m.source && <span className="cf-time">{m.source}</span>}
                  </li>
                ))
              : toolOverflow.map((t) => (
                  <li key={t.id} className="cf-change-row">
                    <strong>{t.name}</strong>
                    {t.scope && <span className="cf-time">{t.scope}</span>}
                  </li>
                ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 2. ContextMap                                                       */
/* ------------------------------------------------------------------ */

export type ContextBlockKind = "system" | "tools" | "memory" | "file" | "chat" | "result" | "summary";

export interface ContextBlock {
  id: string;
  label: string;
  kind: ContextBlockKind;
  tokens: number;
  detail?: string;
  icon?: ReactNode;
  items?: Array<{ label: string; icon?: ReactNode }>;
}

export interface ContextAgent {
  id: string;
  name: string;
  limit: number;
  blocks: ContextBlock[];
  model?: string;
  modelIcon?: ReactNode;
}

export interface ContextMapCompaction {
  before: ContextBlock[];
  summarized?: string[];
  dropped?: string[];
  summary?: ContextBlock;
}

export interface ContextMapProps {
  blocks: ContextBlock[];
  limit: number;
  model?: string;
  modelIcon?: ReactNode;
  agents?: ContextAgent[];
  agent?: string;
  onAgentChange?: (id: string) => void;
  compaction?: ContextMapCompaction | null;
  view?: "before" | "after";
  onViewChange?: (view: "before" | "after") => void;
  status?: string;
  onSelect?: (block: ContextBlock | null) => void;
  title?: string;
  className?: string;
}

function formatCompactTokens(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

/** Living proportional treemap of context window blocks with Before/After compaction diffing. */
export function ContextMap({
  blocks,
  limit,
  model,
  modelIcon,
  agents,
  agent: controlledAgent,
  onAgentChange,
  compaction,
  view: controlledView,
  onViewChange,
  status,
  onSelect,
  title = "Context",
  className,
}: ContextMapProps) {
  const titleId = useId();
  const [selectedAgentId, setSelectedAgentId] = useControlled(controlledAgent, agents?.[0]?.id ?? "", onAgentChange);
  const [view, setView] = useControlled<"before" | "after">(controlledView, "after", onViewChange);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const activeAgent = agents?.find((a) => a.id === selectedAgentId);
  const effectiveLimit = activeAgent?.limit ?? limit;
  const effectiveModel = activeAgent?.model ?? model;
  const effectiveModelIcon = activeAgent?.modelIcon ?? modelIcon;
  const baseBlocks = activeAgent?.blocks ?? blocks;

  const displayBlocks = compaction && view === "before" ? compaction.before : baseBlocks;
  const used = displayBlocks.reduce((s, b) => s + Math.max(0, b.tokens), 0);
  const free = Math.max(0, effectiveLimit - used);
  const pct = effectiveLimit > 0 ? Math.min(100, Math.round((used / effectiveLimit) * 100)) : 0;

  const activeBlock = displayBlocks.find((b) => b.id === (pinnedId ?? hoveredId)) ?? null;

  useEffect(() => {
    if (pinnedId && !displayBlocks.some((b) => b.id === pinnedId)) {
      setPinnedId(null);
    }
  }, [pinnedId, displayBlocks]);

  return (
    <section
      className={cx("cf-card cf-cmap", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && pinnedId) {
          e.preventDefault();
          setPinnedId(null);
          onSelect?.(null);
        }
      }}
    >
      <header className="cf-card-head">
        <div className="cf-int-head">
          <h3 id={titleId} className="cf-card-title">{title}</h3>
          {(effectiveModel || effectiveModelIcon) && (
            <Badge tone="neutral">
              <span className="cf-int-head">
                {effectiveModelIcon}
                {effectiveModel && <span>{effectiveModel}</span>}
                <span>{formatCompactTokens(effectiveLimit)}</span>
              </span>
            </Badge>
          )}
          {status && <Badge tone="accent">{status}</Badge>}
        </div>

        <div className="cf-int-head">
          {agents && agents.length > 0 && (
            <select
              className="cf-select-native"
              aria-label="Select agent"
              value={selectedAgentId}
              onChange={(e) => setSelectedAgentId(e.target.value)}
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          )}
          {compaction && (
            <SegmentedControl
              aria-label="Compaction view"
              value={view}
              onChange={(v) => setView(v as "before" | "after")}
              options={[
                { value: "before", label: "Before" },
                { value: "after", label: "After" },
              ]}
            />
          )}
        </div>
      </header>

      <div className="cf-cmap-summary">
        <strong>{used.toLocaleString()}</strong>
        <span className="cf-muted"> of {effectiveLimit.toLocaleString()} tokens ({pct}%)</span>
      </div>

      <ul className="cf-cmap-treemap" aria-label={title}>
        {displayBlocks.map((block) => {
          const share = Math.max(6, (block.tokens / Math.max(effectiveLimit, used, 1)) * 100);
          const isPinned = pinnedId === block.id;
          const compTag = view === "before" && compaction
            ? compaction.dropped?.includes(block.id)
              ? "dropped"
              : compaction.summarized?.includes(block.id)
                ? "summarized"
                : undefined
            : undefined;
          return (
            <li key={block.id} className="cf-cmap-cell" style={{ flexBasis: `${share}%`, flexGrow: block.tokens }}>
              <button
                type="button"
                className="cf-cmap-tile"
                data-kind={block.kind}
                data-pinned={isPinned || undefined}
                data-compaction={compTag}
                aria-label={`${block.label}, ${block.kind}, ${block.tokens.toLocaleString()} tokens`}
                aria-pressed={isPinned}
                onMouseEnter={() => setHoveredId(block.id)}
                onMouseLeave={() => setHoveredId((c) => (c === block.id ? null : c))}
                onClick={() => {
                  const next = isPinned ? null : block.id;
                  setPinnedId(next);
                  onSelect?.(next ? block : null);
                }}
              >
                <span className="cf-int-head">
                  {block.icon}
                  <span className="cf-cmap-label">{block.label}</span>
                </span>
                <span className="cf-time">{formatCompactTokens(block.tokens)}</span>
              </button>
            </li>
          );
        })}
        {free > 0 && (
          <li className="cf-cmap-cell" style={{ flexBasis: `${Math.max(6, (free / Math.max(effectiveLimit, 1)) * 100)}%`, flexGrow: free }}>
            <button
              type="button"
              className="cf-cmap-tile cf-cmap-free"
              aria-label={`Free space, ${free.toLocaleString()} tokens`}
              onClick={() => {
                setPinnedId(null);
                onSelect?.(null);
              }}
            >
              <span className="cf-cmap-label">Free</span>
              <span className="cf-time">{formatCompactTokens(free)}</span>
            </button>
          </li>
        )}
      </ul>

      {activeBlock && (
        <div className="cf-cmap-detail" role="status">
          <div className="cf-int-head">
            {activeBlock.icon}
            <strong>{activeBlock.label}</strong>
            <Badge tone="neutral">{activeBlock.kind}</Badge>
            <span className="cf-time">{activeBlock.tokens.toLocaleString()} tokens</span>
          </div>
          {activeBlock.detail && <p className="cf-muted">{activeBlock.detail}</p>}
          {activeBlock.items && activeBlock.items.length > 0 && (
            <ul className="cf-cmap-items">
              {activeBlock.items.map((it, idx) => (
                <li key={idx} className="cf-int-head">
                  {it.icon}
                  <span>{it.label}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 3. FeedbackMemory                                                   */
/* ------------------------------------------------------------------ */

export interface MemoryFeedback {
  id: string;
  text: string;
  author?: string;
  source?: { label: string; icon?: ReactNode };
  at?: string;
  rule?: string;
}

export interface MemoryRule {
  id: string;
  text: string;
  topic?: string;
  color?: string;
  used?: number;
  state?: "new" | "kept";
}

export interface FeedbackMemoryProps {
  feedback: MemoryFeedback[];
  rules: MemoryRule[];
  onKeep?: (ruleId: string) => void;
  onForget?: (ruleId: string) => void;
  agent?: { id: string; name: string; color?: string };
  limit?: number;
  title?: string;
  className?: string;
}

/** Corrections turned into learned rules, linking feedback items to kept or pending-review rules. */
export function FeedbackMemory({
  feedback,
  rules,
  onKeep,
  onForget,
  agent = { id: "writer", name: "Writer" },
  limit = 8,
  title = "Feedback memory",
  className,
}: FeedbackMemoryProps) {
  const [localState, setLocalState] = useState<Record<string, "kept" | "forgotten">>({});

  const visibleRules = rules.filter((r) => localState[r.id] !== "forgotten");
  const ruleStateOf = (r: MemoryRule) => localState[r.id] === "kept" ? "kept" : r.state ?? "kept";
  const ruleMap = new Map(visibleRules.map((r, idx) => [r.id, { rule: r, color: r.color ?? MEMORY_PALETTE[idx % MEMORY_PALETTE.length] }]));

  const hiddenCount = Math.max(0, feedback.length - limit);
  const visibleFeedback = feedback.slice(-limit);
  const learningCount = feedback.filter((f) => !f.rule).length;
  const keptCount = visibleRules.filter((r) => ruleStateOf(r) === "kept").length;
  const reviewCount = visibleRules.filter((r) => ruleStateOf(r) === "new").length;

  const statusText = [
    learningCount > 0 ? `Learning from ${learningCount} corrections` : null,
    `${keptCount} kept rules`,
    reviewCount > 0 ? `${reviewCount} waiting for review` : null,
  ].filter(Boolean).join(" · ");

  return (
    <section className={cx("cf-card cf-fbmem", className)} aria-label={title}>
      <div className="cf-sr" role="status" aria-live="polite">{statusText}</div>

      <div className="cf-fbmem-grid">
        <div className="cf-fbmem-col">
          <div className="cf-mailroom-col-head">
            <strong>Feedback</strong>
            {hiddenCount > 0 && <span className="cf-time">+{hiddenCount} earlier</span>}
          </div>
          <ul className="cf-rows" aria-label="Your feedback">
            {visibleFeedback.map((fb) => {
              const linked = fb.rule ? ruleMap.get(fb.rule) : undefined;
              const isForgotten = fb.rule ? localState[fb.rule] === "forgotten" : false;
              const stateNote = !fb.rule
                ? "still learning from it"
                : isForgotten
                  ? "not kept"
                  : linked?.rule.text;
              return (
                <li
                  key={fb.id}
                  className="cf-fbmem-fb"
                  data-learning={!fb.rule || undefined}
                  style={linked ? { "--cf-rule-color": linked.color } as CSSProperties : undefined}
                >
                  <span className="cf-fbmem-dot" style={{ background: linked?.color ?? "var(--cf-accent)" }} aria-hidden="true" />
                  <div className="cf-fold-text">
                    <span>{fb.text}</span>
                    <span className="cf-time">
                      {[fb.author, fb.source?.label, fb.at].filter(Boolean).join(" · ")}
                      {stateNote ? ` — ${stateNote}` : ""}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="cf-fbmem-col">
          <div className="cf-mailroom-col-head">
            <span className="cf-int-head">
              <MemoryPixelMark seed={agent.id} color={agent.color} active={learningCount > 0} />
              <strong>{agent.name}</strong>
            </span>
            <span className="cf-time">{keptCount} kept</span>
          </div>
          <ul className="cf-rows" aria-label="Learned rules">
            {visibleRules.map((rule, idx) => {
              const color = rule.color ?? MEMORY_PALETTE[idx % MEMORY_PALETTE.length];
              const state = ruleStateOf(rule);
              const backingCount = feedback.filter((f) => f.rule === rule.id).length;
              return (
                <li
                  key={rule.id}
                  className="cf-fbmem-rule"
                  data-state={state}
                  style={{ "--cf-rule-color": color } as CSSProperties}
                >
                  <div className="cf-fbmem-rule-head">
                    <span className="cf-fbmem-dot" style={{ background: color }} aria-hidden="true" />
                    <div className="cf-fold-text">
                      <strong>{rule.text}</strong>
                      <span className="cf-time">
                        {rule.topic ? `${rule.topic} · ` : ""}
                        from {backingCount} {backingCount === 1 ? "correction" : "corrections"}
                        {rule.used !== undefined ? ` · applied ${rule.used}×` : ""}
                      </span>
                    </div>
                  </div>
                  {state === "new" && (
                    <div className="cf-row-actions">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setLocalState((prev) => ({ ...prev, [rule.id]: "kept" }));
                          onKeep?.(rule.id);
                        }}
                      >
                        Keep
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setLocalState((prev) => ({ ...prev, [rule.id]: "forgotten" }));
                          onForget?.(rule.id);
                        }}
                      >
                        Forget
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

