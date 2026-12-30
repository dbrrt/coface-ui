export interface SwimNode {
  id: string;
  lane: string;
  /** Ids that hand over to this one. Default is the one before it in the list. */
  after?: string[];
}

export interface SwimLayout<T> {
  /** In reading order: column by column, top to bottom. */
  nodes: { task: T; column: number; row: number }[];
  edges: { from: string; to: string }[];
  columns: number;
}

/**
 * Puts each task one column after the last task it depends on.
 * Unknown lanes, unknown ids and repeated ids are left out, and a loop is cut where it closes.
 */
export function layoutSwimlanes<T extends SwimNode>(laneIds: string[], tasks: T[]): SwimLayout<T> {
  const known = new Map<string, { task: T; after: string[] }>();
  let previous: string | undefined;
  for (const task of tasks) {
    if (known.has(task.id) || !laneIds.includes(task.lane)) continue;
    known.set(task.id, { task, after: [...new Set(task.after ?? (previous === undefined ? [] : [previous]))] });
    previous = task.id;
  }

  const columns = new Map<string, number>();
  const visiting = new Set<string>();
  const taken = new Set<string>();
  const edges: SwimLayout<T>["edges"] = [];

  const place = (id: string): number => {
    const placed = columns.get(id);
    if (placed !== undefined) return placed;
    const { task, after } = known.get(id)!;
    visiting.add(id);
    let column = 0;
    for (const from of after) {
      if (!known.has(from) || visiting.has(from)) continue;
      column = Math.max(column, place(from) + 1);
      edges.push({ from, to: id });
    }
    visiting.delete(id);
    // Two tasks of one lane never share a column.
    while (taken.has(`${column} ${task.lane}`)) column += 1;
    taken.add(`${column} ${task.lane}`);
    columns.set(id, column);
    return column;
  };
  for (const id of known.keys()) place(id);

  const nodes = [...known.values()]
    .map(({ task }) => ({ task, column: columns.get(task.id)!, row: laneIds.indexOf(task.lane) }))
    .sort((a, b) => a.column - b.column || a.row - b.row);
  return { nodes, edges, columns: nodes.reduce((most, node) => Math.max(most, node.column + 1), 0) };
}

export type Point = [x: number, y: number];

/**
 * The corners of a handoff line. It turns only in the gaps between columns, and a line that
 * passes other columns runs along the edge of the target's lane, so it never crosses a box.
 */
export function routeHandoff(
  from: { column: number; row: number; reach: number },
  to: { column: number; row: number; reach: number },
  columnWidth: number,
  laneHeight: number,
): Point[] {
  const middle = (column: number) => (column + 0.5) * columnWidth;
  const level = (row: number) => (row + 0.5) * laneHeight;
  const start: Point = [middle(from.column) + from.reach, level(from.row)];
  const end: Point = [middle(to.column) - to.reach, level(to.row)];
  const leave = (from.column + 1) * columnWidth;
  if (to.column - from.column <= 1) {
    return from.row === to.row ? [start, end] : [start, [leave, start[1]], [leave, end[1]], end];
  }
  const arrive = to.column * columnWidth;
  const along = (from.row < to.row ? to.row : to.row + 1) * laneHeight;
  return [start, [leave, start[1]], [leave, along], [arrive, along], [arrive, end[1]], end];
}

/** An SVG path through the points with rounded corners. */
export function roundedPath(points: Point[], radius = 6): string {
  return points
    .map(([x, y], i) => {
      const before = points[i - 1];
      const after = points[i + 1];
      if (!before) return `M${x} ${y}`;
      if (!after) return `L${x} ${y}`;
      const toward = ([px, py]: Point): Point => {
        const length = Math.hypot(px - x, py - y);
        const part = length === 0 ? 0 : Math.min(radius, length / 2) / length;
        return [x + (px - x) * part, y + (py - y) * part];
      };
      const [ax, ay] = toward(before);
      const [bx, by] = toward(after);
      return `L${ax} ${ay}Q${x} ${y} ${bx} ${by}`;
    })
    .join("");
}
