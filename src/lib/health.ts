export interface HealthSlot {
  /** Epoch milliseconds at the start of the slot. */
  at: number;
  runs: number;
  failed: number;
  /** Typical response time. */
  responseMs?: number;
  /** What went wrong. */
  note?: string;
}

/** Adds up slots that start at the same moment, oldest first. Response time is weighted by runs. */
export function mergeSlots(lists: HealthSlot[][]): HealthSlot[] {
  const byTime = new Map<number, HealthSlot[]>();
  for (const slot of lists.flat()) byTime.set(slot.at, [...(byTime.get(slot.at) ?? []), slot]);
  return [...byTime].sort(([a], [b]) => a - b).map(([at, slots]) => ({ at, ...summarize(slots) }));
}

export function summarize(slots: HealthSlot[]): { runs: number; failed: number; responseMs?: number } {
  const sum = (list: HealthSlot[], value: (slot: HealthSlot) => number) => list.reduce((total, slot) => total + value(slot), 0);
  const timed = slots.filter((slot) => slot.responseMs !== undefined && slot.runs > 0);
  return {
    runs: sum(slots, (slot) => slot.runs),
    failed: sum(slots, (slot) => slot.failed),
    ...(timed.length > 0 && { responseMs: sum(timed, (slot) => slot.responseMs! * slot.runs) / sum(timed, (slot) => slot.runs) }),
  };
}

/** Rounds down, so 99.96% never reads as 100%. */
export function successRate({ runs, failed }: { runs: number; failed: number }): string {
  return runs === 0 ? "No runs" : `${Math.floor(((runs - failed) / runs) * 1000) / 10}%`;
}
