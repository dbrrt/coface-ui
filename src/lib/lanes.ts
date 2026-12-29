/** Which rail segments to draw in each row of a log. Lane 0 is the main run, branches sit to its right. */
export interface LaneRow {
  /** Lane of the row's own dot. */
  lane: number;
  /** Lanes with a line from the row's top edge down to its dot. */
  above: number[];
  /** Lanes with a line from the row's dot down to its bottom edge. */
  below: number[];
  /** Lane that leaves the main run in this row. */
  fork?: number;
  /** Lanes that return to the main run in this row. */
  joins: number[];
}

export interface LaneItem {
  branch?: string;
  joins?: string[];
}

interface Branch {
  lane: number;
  start: number;
  end: number;
  joined: boolean;
}

export function layoutLanes(items: LaneItem[]): { rows: LaneRow[]; laneCount: number } {
  const branches = new Map<string, Branch>();
  items.forEach(({ branch }, index) => {
    if (branch === undefined) return;
    const known = branches.get(branch);
    if (known) known.end = index;
    else branches.set(branch, { lane: 0, start: index, end: index, joined: false });
  });
  items.forEach(({ branch, joins }, index) => {
    if (branch !== undefined) return;
    for (const id of joins ?? []) {
      const target = branches.get(id);
      // A join before the branch's last event is ignored, so its lane never breaks.
      if (target && !target.joined && index > target.end) Object.assign(target, { end: index, joined: true });
    }
  });

  // The map is ordered by start, so each branch can take the first lane that is free again.
  const busyUntil: number[] = [];
  for (const branch of branches.values()) {
    const free = busyUntil.findIndex((end) => end < branch.start);
    const slot = free === -1 ? busyUntil.length : free;
    busyUntil[slot] = branch.end;
    branch.lane = slot + 1;
  }

  const firstMain = items.findIndex((item) => item.branch === undefined);
  const lastMain = items.findLastIndex((item) => item.branch === undefined);
  const forks = [...branches.values()].filter((branch) => firstMain !== -1 && branch.start > firstMain);
  const lastFork = Math.max(-1, ...forks.map((branch) => branch.start));

  const rows = items.map((item, index): LaneRow => {
    const row: LaneRow = { lane: item.branch === undefined ? 0 : branches.get(item.branch)!.lane, above: [], below: [], joins: [] };
    if (firstMain !== -1) {
      if (index > firstMain && (index <= lastMain || index < lastFork)) row.above.push(0);
      if (index >= firstMain && (index < lastMain || index < lastFork)) row.below.push(0);
    }
    for (const branch of branches.values()) {
      if (index < branch.start || index > branch.end) continue;
      if (index === branch.start && forks.includes(branch)) row.fork = branch.lane;
      if (index === branch.end && branch.joined) row.joins.push(branch.lane);
      else if (index > branch.start) row.above.push(branch.lane);
      if (index < branch.end) row.below.push(branch.lane);
    }
    return row;
  });
  return { rows, laneCount: busyUntil.length + 1 };
}
