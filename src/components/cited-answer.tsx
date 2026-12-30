"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { CopyIcon } from "../lib/icons.js";
import { Button } from "./actions.js";

export interface CitedSource {
  id: string;
  /** Short name for the chip, such as the publisher. */
  name: string;
  title: string;
  /** The passage that supports the answer. */
  quote?: string;
  /** Words or phrases of the quote to mark. Upper and lower case are the same. */
  match?: string[];
  date?: string;
  url?: string;
}

export interface CitedSegment {
  text: string;
  /** Ids of the sources it rests on. Each gets a marker. */
  cite?: string[];
  /** Starts a new paragraph. */
  paragraph?: boolean;
}

export interface CitedAnswerProps {
  /** The answer, in order. */
  segments: CitedSegment[];
  sources: CitedSource[];
  /** Pages read while searching. */
  pagesRead?: number;
  /** The source whose preview is open at first. */
  defaultOpen?: string;
  /** Handles "Open source". Without it, the url opens in a new tab. */
  onOpenSource?: (source: CitedSource) => void;
  /** A preview opened or switched, or closed with null. */
  onPreviewChange?: (id: string | null) => void;
  /** A button next to the sources, such as a follow-up. */
  action?: { label: string; onClick: () => void };
  className?: string;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function marked(quote: string, match: string[] = []): ReactNode {
  const words = match.filter(Boolean).sort((a, b) => b.length - a.length).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (words.length === 0) return quote;
  // A split with one group puts the matches at the odd places.
  return quote.split(new RegExp(`(${words.join("|")})`, "gi")).map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : part));
}

/** An answer wired to its sources: point at either side to see what supports what, and open the quote. */
export function CitedAnswer({
  segments, sources, pagesRead, defaultOpen, onOpenSource, onPreviewChange, action, className,
}: CitedAnswerProps) {
  const id = useId();
  // A marker points from one segment; a chip points from every segment that cites it.
  const [pointed, setPointed] = useState<{ source: string; segment?: number } | null>(null);
  const [open, setOpen] = useState<string | null>(defaultOpen ?? null);
  const [shown, setShown] = useState(open);
  const [copied, setCopied] = useState("");
  const chips = useRef(new Map<string, HTMLButtonElement>());

  const opened = sources.find((source) => source.id === open);
  // Keeps the last source while the preview folds away.
  const preview = opened ?? sources.find((source) => source.id === shown);
  const target = sources.find((source) => source.id === pointed?.source);
  const number = (source: CitedSource) => sources.indexOf(source) + 1;

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 2_000);
    return () => clearTimeout(timer);
  }, [copied]);

  const show = (next: string | null) => {
    setOpen(next);
    if (next !== null) setShown(next);
    setCopied("");
    onPreviewChange?.(next);
  };

  const copy = async (quote: string) => {
    try {
      await navigator.clipboard.writeText(quote);
      setCopied("Quote copied");
    } catch {
      setCopied("Could not copy the quote");
    }
  };

  const pointing = (source: string, segment?: number) => ({
    onMouseEnter: () => setPointed({ source, segment }),
    onMouseLeave: () => setPointed(null),
    onFocus: () => setPointed({ source, segment }),
    onBlur: () => setPointed(null),
  });
  const toggle = (source: CitedSource) => ({
    type: "button" as const,
    "aria-label": `Source ${number(source)}: ${source.name} – ${source.title}`,
    "aria-expanded": opened === source,
    "aria-controls": `${id}-preview`,
    onClick: () => show(opened === source ? null : source.id),
  });

  const onChipKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = sources.findIndex((source) => chips.current.get(source.id) === event.target);
    if (from < 0) return;
    const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    const moves: Record<string, number> = { ArrowRight: from + forward, ArrowLeft: from - forward, Home: 0, End: sources.length - 1 };
    const next = sources[moves[event.key] ?? -1];
    if (!(event.key in moves)) return;
    event.preventDefault();
    if (next) chips.current.get(next.id)?.focus();
  };

  const paragraphs: { segment: CitedSegment; index: number }[][] = [];
  segments.forEach((segment, index) => {
    if (segment.paragraph || paragraphs.length === 0) paragraphs.push([]);
    paragraphs[paragraphs.length - 1]!.push({ segment, index });
  });
  const lit = (segment: CitedSegment, index: number) =>
    pointed !== null && (pointed.segment === undefined ? segment.cite?.includes(pointed.source) : pointed.segment === index);

  return (
    <article
      className={cx("cf-card cf-ca", className)}
      aria-label="Answer"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !opened) return;
        event.stopPropagation();
        chips.current.get(opened.id)?.focus();
        show(null);
      }}
    >
      {sources.length > 0 && (
        <p className="cf-muted cf-ca-head">
          {[plural(sources.length, "source"), pagesRead !== undefined && `${plural(pagesRead, "page")} read`].filter(Boolean).join(" · ")}
        </p>
      )}
      <div className="cf-ca-text" data-fade={(target && pointed?.segment === undefined) || undefined}>
        {paragraphs.map((parts, p) => (
          <p key={p}>
            {parts.map(({ segment, index }) => {
              // Spaces at the edges stay outside the highlight.
              const [, before = "", text = "", after = ""] = /^(\s*)([\s\S]*?)(\s*)$/.exec(segment.text) ?? [];
              return (
                <span key={index}>
                  {before}
                  <span className="cf-ca-segment" data-lit={lit(segment, index) || undefined}>{text}</span>
                  {segment.cite?.map((sourceId) => {
                    const source = sources.find((other) => other.id === sourceId);
                    return source && (
                      <button
                        key={sourceId}
                        className="cf-cite cf-ca-marker"
                        data-lit={pointed?.source === sourceId || undefined}
                        {...toggle(source)}
                        {...pointing(sourceId, index)}
                      >
                        {number(source)}
                      </button>
                    );
                  })}
                  {after}
                </span>
              );
            })}
          </p>
        ))}
      </div>

      {sources.length > 0 && (
        <>
          <div className="cf-ca-fold" data-open={opened !== undefined || undefined}>
            <div id={`${id}-preview`} className="cf-ca-clip" role="region" aria-label={preview ? `Quote from ${preview.name}` : "Quote"} inert={!opened}>
              {preview && (
                <div key={preview.id} className="cf-ca-preview">
                  <p className="cf-ca-source">
                    <span className="cf-cite" aria-hidden="true">{number(preview)}</span>
                    <strong>{preview.title}</strong>
                    <span className="cf-muted">{[preview.name, preview.date].filter(Boolean).join(" · ")}</span>
                  </p>
                  {preview.quote && <blockquote>{marked(preview.quote, preview.match)}</blockquote>}
                  <div className="cf-ca-actions">
                    {preview.quote && (
                      <Button size="sm" icon={<CopyIcon />} aria-label="Copy quote" onClick={() => void copy(preview.quote!)}>
                        <span className="cf-ca-copy">Copy quote</span>
                      </Button>
                    )}
                    {preview.url ? (
                      <a
                        className="cf-button"
                        data-variant="secondary"
                        data-size="sm"
                        href={preview.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={onOpenSource && ((event) => { event.preventDefault(); onOpenSource(preview); })}
                      >
                        Open source
                      </a>
                    ) : (
                      onOpenSource && <Button size="sm" onClick={() => onOpenSource(preview)}>Open source</Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <footer className="cf-ca-tray">
            <div className="cf-ca-chips" role="group" aria-label="Sources" onKeyDown={onChipKey}>
              {sources.map((source) => (
                <button
                  key={source.id}
                  ref={(node) => { if (node) chips.current.set(source.id, node); else chips.current.delete(source.id); }}
                  className="cf-ca-chip"
                  data-lit={pointed?.source === source.id || undefined}
                  {...toggle(source)}
                  {...pointing(source.id)}
                >
                  <span className="cf-cite">{number(source)}</span>
                  <span className="cf-ca-chip-name">{source.name}</span>
                </button>
              ))}
            </div>
            <div className="cf-ca-status">
              {/* What you point at is already the button's name, so only copying is announced. */}
              <span key={copied || target?.id} className="cf-muted cf-ca-line" aria-hidden="true">
                {copied || (target ? target.title : "Point at a number to see its source")}
              </span>
              <span className="cf-sr-only" role="status">{copied}</span>
              {action && <Button size="sm" onClick={action.onClick}>{action.label}</Button>}
            </div>
          </footer>
        </>
      )}
      {sources.length === 0 && action && (
        <footer className="cf-ca-tray"><Button size="sm" onClick={action.onClick}>{action.label}</Button></footer>
      )}
    </article>
  );
}
