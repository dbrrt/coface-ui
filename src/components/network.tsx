"use client";
import { useId, useState } from "react";
import { cx } from "../lib/cx.js";
import { statusLabel, statusTone, type RunStatus } from "../lib/run.js";
import { Button } from "./actions.js";
import { StatusBadge } from "./agents.js";

export interface NetworkNode {
  id: string;
  name: string;
  /** A second line, for example the current task. */
  detail?: string;
  status?: RunStatus;
}

export interface NetworkColumn {
  id: string;
  /** For example "Agents", "Tools" or "Projects". */
  label: string;
  nodes: NetworkNode[];
}

export interface NetworkLink {
  from: string;
  to: string;
  /** How often it was used. Busier links are thicker. */
  calls?: number;
  failed?: number;
  /** In use right now. */
  active?: boolean;
}

export interface AgentNetworkProps {
  title?: string;
  /** From left to right. */
  columns: NetworkColumn[];
  /** Links within one column are listed but not drawn. */
  links: NetworkLink[];
  defaultSelectedId?: string;
  /** Shows a button for the selected node. */
  onOpen?: (node: NetworkNode) => void;
  openLabel?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const ROW = 56;
const GAP = 10;
/** Width of a column compared to the space between two. */
const SHARE = 2.5;

/** Agents, what they use and what they work on, in linked columns. Selecting one shows only its links. */
export function AgentNetwork({
  title = "Network", columns, links, defaultSelectedId, onOpen, openLabel = "Open", headingLevel = 3, className,
}: AgentNetworkProps) {
  const [selectedId, setSelectedId] = useState<string | null>(defaultSelectedId ?? null);
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  const rows = Math.max(1, ...columns.map((column) => column.nodes.length));
  const height = rows * (ROW + GAP) - GAP;
  const total = columns.length * SHARE + Math.max(0, columns.length - 1);
  const places = new Map(columns.flatMap((column, index) => {
    const top = (height - (column.nodes.length * (ROW + GAP) - GAP)) / 2;
    return column.nodes.map((node, row) => [node.id, { node, column: index, y: top + row * (ROW + GAP) + ROW / 2 }] as const);
  }));
  const known = links.filter((link) => places.has(link.from) && places.has(link.to));
  const busiest = Math.max(1, ...known.map((link) => link.calls ?? 0));
  const selected = selectedId === null ? undefined : places.get(selectedId)?.node;
  const touching = selected ? known.filter((link) => link.from === selected.id || link.to === selected.id) : [];
  const near = new Set(touching.flatMap((link) => [link.from, link.to]));

  const curve = (link: NetworkLink) => {
    const from = places.get(link.from)!;
    const to = places.get(link.to)!;
    const [left, right] = from.column < to.column ? [from, to] : [to, from];
    const x1 = ((left.column * (SHARE + 1) + SHARE) / total) * 100;
    const x2 = ((right.column * (SHARE + 1)) / total) * 100;
    const middle = (x1 + x2) / 2;
    return `M${x1} ${left.y}C${middle} ${left.y} ${middle} ${right.y} ${x2} ${right.y}`;
  };
  const usage = (link: NetworkLink) =>
    [link.calls !== undefined && `${link.calls} ${link.calls === 1 ? "call" : "calls"}`, link.failed && `${link.failed} failed`, link.active && "in use"].filter(Boolean).join(", ");

  return (
    <section className={cx("cf-card cf-network", className)} aria-labelledby={`${id}-title`}>
      <header className="cf-card-head">
        <Heading id={`${id}-title`} className="cf-card-title">{title}</Heading>
        <span className="cf-muted">Select one to see its links</span>
      </header>
      <div className="cf-network-scroll">
        <div className="cf-network-inner" style={{ minWidth: columns.length * 200 }}>
          <div className="cf-network-columns" style={{ gridTemplateColumns: columns.map(() => `minmax(0, ${SHARE}fr)`).join(" minmax(0, 1fr) ") }}>
            {columns.map((column, index) => (
              <div key={column.id} style={{ gridColumn: index * 2 + 1 }}>
                <p className="cf-muted" id={`${id}-${column.id}`}>{column.label}</p>
                <ul aria-labelledby={`${id}-${column.id}`} style={{ height, gap: GAP }}>
                  {column.nodes.map((node) => (
                    <li key={node.id} style={{ height: ROW }}>
                      <button
                        type="button" aria-pressed={node.id === selectedId} data-tone={node.status && statusTone[node.status]} data-status={node.status}
                        data-far={(selected && node !== selected && !near.has(node.id)) || undefined} onClick={() => setSelectedId(node.id === selectedId ? null : node.id)}
                      >
                        <span className="cf-network-name">{node.status && <span className="cf-dot" data-live={node.status === "running" || undefined} aria-hidden="true" />}<span>{node.name}</span></span>
                        {node.status && <span className="cf-sr-only">, {statusLabel[node.status]}</span>}
                        {node.detail && <span className="cf-muted">{node.detail}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <svg viewBox={`0 0 100 ${height}`} height={height} preserveAspectRatio="none" aria-hidden="true">
            {known.filter((link) => places.get(link.from)!.column !== places.get(link.to)!.column).map((link) => (
              <path
                key={`${link.from}/${link.to}`} d={curve(link)} strokeWidth={1 + ((link.calls ?? 0) / busiest) * 3} data-tone={link.failed ? "danger" : link.active ? "accent" : "neutral"}
                data-active={link.active || undefined} data-far={(selected && !touching.includes(link)) || undefined}
              />
            ))}
          </svg>
        </div>
      </div>
      <div role="status">
        {selected && (
          <div className="cf-network-detail">
            <div className="cf-network-selected">
              <span className="cf-fold-text"><span>{selected.name}</span>{selected.detail && <span className="cf-muted">{selected.detail}</span>}</span>
              {selected.status && <StatusBadge status={selected.status} />}
              {onOpen && <Button size="sm" onClick={() => onOpen(selected)}>{openLabel}</Button>}
            </div>
            {touching.length === 0 ? <p className="cf-muted">No links</p> : (
              <ul aria-label={`Links of ${selected.name}`}>
                {touching.map((link) => (
                  <li key={`${link.from}/${link.to}`}>
                    <span>{places.get(link.from)!.node.name} <span aria-hidden="true">→</span><span className="cf-sr-only">to</span> {places.get(link.to)!.node.name}</span>
                    <span className="cf-time" data-failed={link.failed ? true : undefined}>{usage(link)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
