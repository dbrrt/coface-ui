export interface HistoryNode {
  id: string;
  /** Ids of what it follows. The first one is what it continues, the others are joined in. */
  parents?: string[];
}

export interface HistorySegment {
  /** Lanes where the piece starts and ends. */
  from: number;
  to: number;
  part: "top" | "bottom" | "full";
  /** Rows of the two nodes it connects. */
  parent: number;
  child: number;
}

/** Everything a node is built on, itself included. */
export function ancestry(nodes: HistoryNode[], id: string): Set<string> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const found = new Set<string>();
  const open = [id];
  while (open.length > 0) {
    const next = open.pop()!;
    if (found.has(next) || !byId.has(next)) continue;
    found.add(next);
    open.push(...(byId.get(next)!.parents ?? []));
  }
  return found;
}

/** Gives every node a lane and says which lines cross each row. Nodes come oldest first; parents that come later are ignored. */
export function layoutHistory(nodes: HistoryNode[]): { lanes: number[]; count: number; segments: HistorySegment[][] } {
  const rowOf = new Map(nodes.map((node, row) => [node.id, row]));
  const parents = nodes.map((node, row) => [...new Set((node.parents ?? []).flatMap((id) => rowOf.get(id) ?? []))].filter((parent) => parent < row));
  const lanes: number[] = [];
  /** The last row each lane is taken for. */
  const busy: number[] = [];
  const joined = (row: number) => parents.reduce((last, list, child) => (list.indexOf(row) > 0 ? child : last), row);
  const continuing = (row: number) => (joined(row) > row ? -1 : parents.findIndex((list) => list[0] === row));

  nodes.forEach((_, row) => {
    const parent = parents[row]![0];
    let lane: number;
    if (parent !== undefined && continuing(parent) === row) lane = lanes[parent]!;
    else {
      const free = busy.findIndex((until) => until < (parent ?? row));
      lane = free === -1 ? busy.length : free;
    }
    lanes[row] = lane;
    // A join leaves its lane halfway down the row, so a fork can enter it below.
    busy[lane] = Math.max(row, joined(row) - 0.5, continuing(row));
  });

  const segments: HistorySegment[][] = nodes.map(() => []);
  parents.forEach((list, child) => list.forEach((parent, index) => {
    // A fork runs down the child's lane, a join down the parent's.
    const along = index === 0 ? lanes[child]! : lanes[parent]!;
    segments[parent]!.push({ from: lanes[parent]!, to: along, part: "bottom", parent, child });
    for (let row = parent + 1; row < child; row++) segments[row]!.push({ from: along, to: along, part: "full", parent, child });
    segments[child]!.push({ from: along, to: lanes[child]!, part: "top", parent, child });
  }));
  return { lanes, count: Math.max(1, busy.length), segments };
}
