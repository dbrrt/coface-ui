/** Shared model for anything an agent runs: steps, tool calls, tasks. */
export type RunStatus = "queued" | "running" | "waiting" | "done" | "failed" | "cancelled";

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger";

export const statusTone: Record<RunStatus, Tone> = {
  queued: "neutral",
  running: "accent",
  waiting: "warning",
  done: "success",
  failed: "danger",
  cancelled: "neutral",
};

export const statusLabel: Record<RunStatus, string> = {
  queued: "Queued",
  running: "Running",
  waiting: "Waiting",
  done: "Done",
  failed: "Failed",
  cancelled: "Cancelled",
};

/** 840 → "840ms", 4200 → "4.2s", 75000 → "1m 15s", 3900000 → "1h 5m" */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.max(0, Math.round(ms))}ms`;
  if (ms < 9950) return `${(ms / 1000).toFixed(1)}s`;
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}
