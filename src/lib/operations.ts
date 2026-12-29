/** Everything undoing one change affects. Both lists run newest first, the order to undo in. */
export function planUndo<T extends { id: string; at: number; dependsOn?: string[]; reversible?: boolean; undone?: boolean }>(
  changes: T[],
  id: string,
): { undo: T[]; stuck: T[] } {
  const affected = new Set([id]);
  for (let size = 0; size !== affected.size; ) {
    size = affected.size;
    for (const change of changes) if (change.dependsOn?.some((other) => affected.has(other))) affected.add(change.id);
  }
  const list = changes.filter((change) => affected.has(change.id) && !change.undone).sort((a, b) => b.at - a.at);
  return { undo: list.filter((change) => change.reversible !== false), stuck: list.filter((change) => change.reversible === false) };
}

/** Puts overlapping spans on separate rows. Returns the row of each span, in the order given. */
export function packRows(spans: { from: number; to: number }[]): { rows: number[]; count: number } {
  const rows = new Array<number>(spans.length).fill(0);
  const ends: number[] = [];
  const order = spans.map((_, index) => index).sort((a, b) => spans[a]!.from - spans[b]!.from);
  for (const index of order) {
    const span = spans[index]!;
    const free = ends.findIndex((end) => end <= span.from);
    const row = free === -1 ? ends.length : free;
    ends[row] = span.to;
    rows[index] = row;
  }
  return { rows, count: Math.max(1, ends.length) };
}

/** How many jobs were waiting at evenly spaced moments up to `now`. */
export function queueDepth(
  jobs: { queuedAt: number; startedAt?: number; endedAt?: number }[],
  now: number,
  windowMs: number,
  points = 60,
): number[] {
  return Array.from({ length: points }, (_, index) => {
    const at = now - windowMs + (windowMs * index) / (points - 1);
    return jobs.filter((job) => job.queuedAt <= at && (job.startedAt ?? job.endedAt ?? Infinity) > at).length;
  });
}
