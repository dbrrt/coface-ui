import type { RunStatus } from "./run.js";

export interface TraceSpan {
  id: string;
  parentId?: string;
  name: string;
  /** Milliseconds from the start of the run. */
  startMs: number;
  /** Leave out while it is still running. */
  endMs?: number;
  status?: RunStatus;
}

export interface TraceRow {
  span: TraceSpan;
  depth: number;
  children: number;
}

export function traceEnd(spans: TraceSpan[]): number {
  return spans.reduce((end, span) => Math.max(end, span.endMs ?? span.startMs), 1);
}

/** Spans in tree order, by start time. A span whose parent is missing counts as a root. */
export function traceRows(spans: TraceSpan[], folded: string[] = []): TraceRow[] {
  const ids = new Set(spans.map((span) => span.id));
  const byParent = new Map<string | undefined, TraceSpan[]>();
  for (const span of [...spans].sort((a, b) => a.startMs - b.startMs)) {
    const parent = span.parentId !== undefined && ids.has(span.parentId) ? span.parentId : undefined;
    byParent.set(parent, [...(byParent.get(parent) ?? []), span]);
  }
  const rows: TraceRow[] = [];
  const visit = (parent: string | undefined, depth: number) => {
    for (const span of byParent.get(parent) ?? []) {
      rows.push({ span, depth, children: byParent.get(span.id)?.length ?? 0 });
      if (!folded.includes(span.id)) visit(span.id, depth + 1);
    }
  };
  visit(undefined, 0);
  return rows;
}

/** A level for each span: below its parent, and never on top of another span. */
export function flameLevels(spans: TraceSpan[]): Map<string, number> {
  const end = traceEnd(spans);
  const levels = new Map<string, number>();
  const taken: { from: number; to: number }[][] = [];
  for (const { span } of traceRows(spans)) {
    const to = span.endMs ?? end;
    let level = (levels.get(span.parentId ?? "") ?? -1) + 1;
    while (taken[level]?.some((other) => span.startMs < other.to && other.from < to)) level++;
    (taken[level] ??= []).push({ from: span.startMs, to });
    levels.set(span.id, level);
  }
  return levels;
}
