"use client";
import { useId, useRef, useState, type CSSProperties } from "react";
import { cx } from "../lib/cx.js";
import { CloseIcon } from "../lib/icons.js";
import type { Tone } from "../lib/run.js";
import { Button, IconButton } from "./actions.js";
import { Badge, EmptyState } from "./status.js";

export interface ContextPart {
  id: string;
  label: string;
  tokens: number;
  removable?: boolean;
}

export interface ContextUsageProps {
  title?: string;
  parts: ContextPart[];
  /** How many tokens fit. */
  limit: number;
  onRemove?: (part: ContextPart) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** What fills an agent's context, largest first, and what can be taken out. */
export function ContextUsage({ title = "Context", parts, limit, onRemove, headingLevel = 3, className }: ContextUsageProps) {
  const root = useRef<HTMLElement>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const total = parts.reduce((sum, part) => sum + part.tokens, 0);
  const share = limit > 0 ? total / limit : 0;
  const tone: Tone = share >= 1 ? "danger" : share >= 0.8 ? "warning" : "neutral";
  const sorted = [...parts].sort((a, b) => b.tokens - a.tokens);
  const shade = (index: number) => ({ "--cf-shade": `${Math.max(20, 100 - index * 18)}%` }) as CSSProperties;
  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-context", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <Badge tone={tone}>{Math.round(share * 100)}% used</Badge>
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
}

export interface MemoryPanelProps {
  title?: string;
  memories: Memory[];
  onChange: (memories: Memory[]) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** What an assistant remembers, to correct or forget. The last one forgotten can be brought back. */
export function MemoryPanel({ title = "Memory", memories, onChange, headingLevel = 3, className }: MemoryPanelProps) {
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [forgotten, setForgotten] = useState<{ memory: Memory; index: number } | null>(null);
  const root = useRef<HTMLElement>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const save = () => {
    if (!editing?.text.trim()) return;
    root.current?.focus();
    onChange(memories.map((memory) => (memory.id === editing.id ? { ...memory, text: editing.text.trim() } : memory)));
    setEditing(null);
  };
  const cancel = () => {
    root.current?.focus();
    setEditing(null);
  };
  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-memory", className)} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <span className="cf-muted">{memories.length} saved</span>
      </header>
      {memories.length === 0 && <div className="cf-card-body"><EmptyState title="Nothing remembered" /></div>}
      {memories.length > 0 && (
        <ul className="cf-rows">
          {memories.map((memory, index) => (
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
                    {memory.source && <span className="cf-muted">{memory.source}</span>}
                  </div>
                  <Button size="sm" variant="ghost" aria-describedby={`${titleId}-${memory.id}`} onClick={() => setEditing({ id: memory.id, text: memory.text })}>Edit</Button>
                  <Button
                    size="sm" variant="ghost" aria-describedby={`${titleId}-${memory.id}`}
                    onClick={() => {
                      root.current?.focus();
                      setForgotten({ memory, index });
                      onChange(memories.filter((other) => other.id !== memory.id));
                    }}
                  >
                    Forget
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <div role="status">
        {forgotten && (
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
