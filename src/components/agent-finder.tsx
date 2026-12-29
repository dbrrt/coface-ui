"use client";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";
import { useControlled } from "../lib/hooks.js";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  CopyIcon,
  EyeIcon,
  MoreIcon,
} from "../lib/icons.js";
import { formatDuration, type Tone } from "../lib/run.js";
import { Button } from "./actions.js";
import { Badge } from "./status.js";

export type FinderAgentStatus = "running" | "waiting" | "failed" | "done" | "idle";

export type FinderAction =
  | "open"
  | "info"
  | "quick-look"
  | "pause"
  | "start"
  | "restart"
  | "duplicate"
  | "copy-id"
  | "retry"
  | "copy-request"
  | "copy-response"
  | "remove";

export interface FinderFile {
  id: string;
  name: string;
  /** Defaults to the file name's extension. */
  type?: string;
  logo?: ReactNode;
  tool?: string;
  detail?: string;
  size?: number | string;
  duration?: number | string;
  updated?: string | number;
  failed?: boolean;
  request?: unknown;
  response?: unknown;
}

export interface FinderAgent {
  id: string;
  name: string;
  status?: FinderAgentStatus;
  model?: string;
  logo?: ReactNode;
  task?: string;
  tokens?: number;
  cost?: number;
  updated?: string | number;
  /** 0–1 progress under a running agent's folder; omit for an indeterminate shimmer. */
  progress?: number;
  children?: FinderAgent[];
  files?: FinderFile[];
}

export interface FinderPosition {
  x: number;
  y: number;
}

export interface AgentFinderProps {
  /** Top folder's agents. */
  agents: FinderAgent[];
  /** Top folder's name. */
  title?: string;
  /** Subtitle under the title — e.g. when the run started or elapsed time. */
  subtitle?: string;
  /** Initial view mode. Defaults to "icons". */
  defaultView?: "icons" | "list";
  /** Controlled view mode. */
  view?: "icons" | "list";
  onViewChange?: (view: "icons" | "list") => void;
  /** Called when an agent folder is opened (double-click, Enter, or menu). */
  onOpen?: (agent: FinderAgent) => void;
  /** Called when a document/tool-call file is opened (double-click, Enter, or menu). */
  onOpenFile?: (file: FinderFile, agent: FinderAgent | null) => void;
  /** Called when the selection changes. */
  onSelect?: (agent: FinderAgent | null, file?: FinderFile) => void;
  /** Called when a context-menu action is chosen. */
  onAction?: (action: FinderAction, agent: FinderAgent | null, file?: FinderFile) => void;
  /** Called when icons are moved in a folder; positions map item id → { x, y } in pixels. */
  onArrange?: (positions: Record<string, FinderPosition>, folder: FinderAgent | null) => void;
  /** Heading level for the window title. Defaults to 3. */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

type FolderEntry =
  | { kind: "agent"; id: string; agent: FinderAgent; parentAgent: FinderAgent | null }
  | { kind: "file"; id: string; file: FinderFile; parentAgent: FinderAgent | null };

interface TreeRow {
  entry: FolderEntry;
  depth: number;
  parentId: string | null;
  hasChildren: boolean;
  expanded: boolean;
}

interface ContextMenuState {
  x: number;
  y: number;
  entry: FolderEntry;
}

interface ContextMenuItemDef {
  action: FinderAction;
  label: string;
  shortcut?: string;
  destructive?: boolean;
  separatorBefore?: boolean;
}

const ROOT_KEY = "__root__";

const STATUS_META: Record<FinderAgentStatus, { label: string; tone: Tone; tagColor: string | null }> = {
  running: { label: "Running", tone: "accent", tagColor: "var(--cf-accent)" },
  waiting: { label: "Waiting", tone: "warning", tagColor: "var(--cf-warning)" },
  failed: { label: "Failed", tone: "danger", tagColor: "var(--cf-danger)" },
  done: { label: "Done", tone: "success", tagColor: "var(--cf-success)" },
  idle: { label: "Idle", tone: "neutral", tagColor: null },
};

const EXT_LABELS: Record<string, string> = {
  log: "Log file",
  json: "JSON document",
  md: "Markdown document",
  markdown: "Markdown document",
  sql: "SQL query",
  ts: "TypeScript file",
  tsx: "TypeScript file",
  js: "JavaScript file",
  jsx: "JavaScript file",
  py: "Python script",
  diff: "Diff patch",
  patch: "Diff patch",
  csv: "CSV table",
  html: "HTML document",
  xml: "XML document",
  yaml: "YAML config",
  yml: "YAML config",
  pdf: "PDF document",
  txt: "Text document",
  png: "Image",
  jpg: "Image",
  jpeg: "Image",
  svg: "Vector image",
  webp: "Image",
};

function hashText(text: string): number {
  let value = 7;
  for (const char of text) value = (value * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return value;
}

function fileExtension(file: FinderFile): string {
  if (file.type && file.type.trim()) return file.type.trim().replace(/^\./, "").toLowerCase();
  const dot = file.name.lastIndexOf(".");
  if (dot > 0 && dot < file.name.length - 1) return file.name.slice(dot + 1).toLowerCase();
  return "";
}

function fileKindLabel(file: FinderFile): string {
  const ext = fileExtension(file);
  if (!ext) return "Document";
  return EXT_LABELS[ext] ?? `${ext.toUpperCase()} file`;
}

function clampProgress(value: number | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(1, value));
}

function formatCompactTokens(tokens: number | undefined): string {
  if (typeof tokens !== "number" || !Number.isFinite(tokens) || tokens < 0) return "—";
  if (tokens < 1_000) return String(Math.round(tokens));
  if (tokens < 1_000_000) return `${(tokens / 1_000).toFixed(tokens >= 100_000 ? 0 : 1).replace(/\.0$/, "")}K`;
  if (tokens < 1_000_000_000) return `${(tokens / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  return `${(tokens / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}B`;
}

function formatFullTokens(tokens: number | undefined): string {
  if (typeof tokens !== "number" || !Number.isFinite(tokens) || tokens < 0) return "—";
  return new Intl.NumberFormat("en-US").format(Math.round(tokens));
}

function formatCost(cost: number | undefined): string {
  if (typeof cost !== "number" || !Number.isFinite(cost) || cost < 0) return "—";
  if (cost === 0) return "$0.00";
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  return `$${cost.toFixed(2)}`;
}

function formatBytes(size: number | string | undefined): string {
  if (size === undefined || size === null || size === "") return "—";
  if (typeof size === "string") return size;
  if (!Number.isFinite(size) || size < 0) return "—";
  if (size < 1024) return `${Math.round(size)} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1).replace(/\.0$/, "")} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1).replace(/\.0$/, "")} GB`;
}

function formatFileDuration(duration: number | string | undefined): string {
  if (duration === undefined || duration === null || duration === "") return "—";
  if (typeof duration === "string") return duration;
  if (!Number.isFinite(duration) || duration < 0) return "—";
  return formatDuration(duration);
}

function formatUpdated(updated: string | number | undefined): string {
  if (updated === undefined || updated === null || updated === "") return "—";
  if (typeof updated === "string") return updated;
  if (!Number.isFinite(updated)) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(updated));
  } catch {
    return "—";
  }
}

function formatPayload(value: unknown): string {
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function describeEntry(entry: FolderEntry): string {
  if (entry.kind === "agent") {
    const { agent } = entry;
    const status = agent.status ?? "idle";
    const subCount = agent.children?.length ?? 0;
    const docCount = agent.files?.length ?? 0;
    const parts = [agent.name];
    if (status !== "idle") parts.push(STATUS_META[status].label);
    if (subCount > 0) parts.push(plural(subCount, "subagent"));
    if (docCount > 0) parts.push(plural(docCount, "document"));
    if (subCount === 0 && docCount === 0) parts.push("empty folder");
    return parts.join(", ");
  }
  const { file } = entry;
  const parts = [file.name, fileKindLabel(file)];
  if (file.failed) parts.push("failed");
  return parts.join(", ");
}

function resolveTrail(agents: FinderAgent[], path: string[]): FinderAgent[] {
  const trail: FinderAgent[] = [];
  let level = agents;
  for (const id of path) {
    const hit = level.find((a) => a.id === id);
    if (!hit) break;
    trail.push(hit);
    level = hit.children ?? [];
  }
  return trail;
}

function aggregateStats(agents: FinderAgent[], files: FinderFile[] = []): {
  subagents: number;
  documents: number;
  tokens: number;
  cost: number;
  running: number;
  failed: number;
} {
  let subagents = 0;
  let documents = files.length;
  let tokens = 0;
  let cost = 0;
  let running = 0;
  let failed = files.filter((f) => f.failed).length;

  const walk = (list: FinderAgent[]) => {
    for (const agent of list) {
      subagents += 1;
      if (typeof agent.tokens === "number" && Number.isFinite(agent.tokens) && agent.tokens > 0) {
        tokens += agent.tokens;
      }
      if (typeof agent.cost === "number" && Number.isFinite(agent.cost) && agent.cost > 0) {
        cost += agent.cost;
      }
      if (agent.status === "running") running += 1;
      if (agent.status === "failed") failed += 1;
      if (agent.files) {
        documents += agent.files.length;
        failed += agent.files.filter((f) => f.failed).length;
      }
      if (agent.children) walk(agent.children);
    }
  };
  walk(agents);
  return { subagents, documents, tokens, cost, running, failed };
}

function collectSearchMatches(
  agents: FinderAgent[],
  files: FinderFile[],
  parentAgent: FinderAgent | null,
  query: string,
): FolderEntry[] {
  const q = query.trim().toLowerCase();
  const matchedAgents: FolderEntry[] = [];
  const matchedFiles: FolderEntry[] = [];

  const matchesAgent = (a: FinderAgent) =>
    a.name.toLowerCase().includes(q) ||
    (a.model?.toLowerCase().includes(q) ?? false) ||
    (a.task?.toLowerCase().includes(q) ?? false) ||
    (a.status?.toLowerCase().includes(q) ?? false);

  const matchesFile = (f: FinderFile) =>
    f.name.toLowerCase().includes(q) ||
    (f.tool?.toLowerCase().includes(q) ?? false) ||
    (f.detail?.toLowerCase().includes(q) ?? false) ||
    fileKindLabel(f).toLowerCase().includes(q) ||
    fileExtension(f).includes(q);

  for (const file of files) {
    if (matchesFile(file)) matchedFiles.push({ kind: "file", id: file.id, file, parentAgent });
  }

  const walk = (list: FinderAgent[], parent: FinderAgent | null) => {
    for (const agent of list) {
      if (matchesAgent(agent)) matchedAgents.push({ kind: "agent", id: agent.id, agent, parentAgent: parent });
      if (agent.files) {
        for (const file of agent.files) {
          if (matchesFile(file)) matchedFiles.push({ kind: "file", id: file.id, file, parentAgent: agent });
        }
      }
      if (agent.children) walk(agent.children, agent);
    }
  };
  walk(agents, parentAgent);
  return [...matchedAgents, ...matchedFiles];
}

/** Deterministic 5×5 pixel mark with optional diagonal twinkle when running. */
function FinderPixelMark({ id, running }: { id: string; running?: boolean }) {
  const bits = hashText(id);
  const cells: ReactNode[] = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      if (!((bits >>> (y * 3 + x)) & 1) && !(x === 2 && y === 2)) continue;
      cells.push(
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width="0.92"
          height="0.92"
          rx="0.18"
          className={running ? "cf-finder-px-live" : undefined}
          style={running ? ({ "--cf-px-d": x + y } as CSSProperties) : undefined}
        />,
      );
      if (x < 2) {
        const mx = 4 - x;
        cells.push(
          <rect
            key={`${mx}-${y}`}
            x={mx}
            y={y}
            width="0.92"
            height="0.92"
            rx="0.18"
            className={running ? "cf-finder-px-live" : undefined}
            style={running ? ({ "--cf-px-d": mx + y } as CSSProperties) : undefined}
          />,
        );
      }
    }
  }
  return (
    <svg viewBox="-0.5 -0.5 6 6" className="cf-finder-mark" fill="currentColor" aria-hidden="true">
      {cells}
    </svg>
  );
}

/** Crisp Coface geometric folder icon with embedded agent mark or custom logo. */
function FolderGlyph({ agent, compact = false }: { agent: FinderAgent; compact?: boolean }) {
  const status = agent.status ?? "idle";
  const running = status === "running";
  return (
    <span className={cx("cf-finder-folder", compact && "cf-finder-folder-sm")} data-status={status} aria-hidden="true">
      <svg viewBox="0 0 56 46" className="cf-finder-folder-svg" fill="none">
        <path
          d="M4 11.5C4 8.74 6.24 6.5 9 6.5H20.4C21.86 6.5 23.25 7.14 24.2 8.25L26.3 10.7C26.9 11.4 27.78 11.8 28.7 11.8H47C49.76 11.8 52 14.04 52 16.8V36.5C52 39.26 49.76 41.5 47 41.5H9C6.24 41.5 4 39.26 4 36.5V11.5Z"
          className="cf-finder-folder-back"
        />
        <rect x="4" y="14.5" width="48" height="27" rx="5" className="cf-finder-folder-front" />
        <path d="M5 18.5C5 16.29 6.79 14.5 9 14.5H47C49.21 14.5 51 16.29 51 18.5" className="cf-finder-folder-edge" />
      </svg>
      <span className="cf-finder-folder-emblem">
        {agent.logo ? <span className="cf-finder-custom-logo">{agent.logo}</span> : <FinderPixelMark id={agent.id || agent.name} running={running} />}
      </span>
    </span>
  );
}

/** Crisp Coface folded-corner document icon with extension chip or custom logo. */
function DocumentGlyph({ file, compact = false }: { file: FinderFile; compact?: boolean }) {
  const ext = fileExtension(file).slice(0, 4).toUpperCase() || "DOC";
  return (
    <span className={cx("cf-finder-doc", compact && "cf-finder-doc-sm")} data-failed={file.failed || undefined} aria-hidden="true">
      <svg viewBox="0 0 42 50" className="cf-finder-doc-svg" fill="none">
        <path
          d="M8.5 3.5H25.2L35.5 13.8V41.5C35.5 44.26 33.26 46.5 30.5 46.5H8.5C5.74 46.5 3.5 44.26 3.5 41.5V8.5C3.5 5.74 5.74 3.5 8.5 3.5Z"
          className="cf-finder-doc-page"
        />
        <path d="M25 3.5V11C25 12.66 26.34 14 28 14H35.5" className="cf-finder-doc-fold" />
      </svg>
      <span className="cf-finder-doc-emblem">
        {file.logo ? (
          <span className="cf-finder-custom-logo">{file.logo}</span>
        ) : (
          <span className="cf-finder-doc-ext">{ext}</span>
        )}
      </span>
    </span>
  );
}

function GridViewIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="2.5" y="2.5" width="4.2" height="4.2" rx="1" />
      <rect x="9.3" y="2.5" width="4.2" height="4.2" rx="1" />
      <rect x="2.5" y="9.3" width="4.2" height="4.2" rx="1" />
      <rect x="9.3" y="9.3" width="4.2" height="4.2" rx="1" />
    </svg>
  );
}

function ListViewIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <path d="M5.5 4h8M5.5 8h8M5.5 12h8" />
      <circle cx="2.75" cy="4" r="0.75" fill="currentColor" stroke="none" />
      <circle cx="2.75" cy="8" r="0.75" fill="currentColor" stroke="none" />
      <circle cx="2.75" cy="12" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <circle cx="7.2" cy="7.2" r="4.5" />
      <path d="M10.7 10.7l2.8 2.8" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <circle cx="8" cy="8" r="5.8" />
      <path d="M8 7.3v3.4" />
      <circle cx="8" cy="5.1" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

function buildContextMenuItems(entry: FolderEntry): ContextMenuItemDef[] {
  if (entry.kind === "agent") {
    const status = entry.agent.status ?? "idle";
    const items: ContextMenuItemDef[] = [
      { action: "open", label: "Open", shortcut: "↵" },
      { action: "quick-look", label: "Quick Look", shortcut: "Space" },
      { action: "info", label: "Get Info", shortcut: "⌘I" },
    ];
    if (status === "running") {
      items.push({ action: "pause", label: "Pause", separatorBefore: true });
    } else if (status === "idle" || status === "waiting") {
      items.push({ action: "start", label: "Start", separatorBefore: true });
    }
    items.push({ action: "restart", label: "Restart", separatorBefore: status === "done" || status === "failed" });
    items.push({ action: "duplicate", label: "Duplicate" });
    items.push({ action: "copy-id", label: "Copy ID", separatorBefore: true });
    items.push({ action: "remove", label: "Remove", destructive: true, separatorBefore: true });
    return items;
  }

  const { file } = entry;
  const items: ContextMenuItemDef[] = [
    { action: "open", label: "Open", shortcut: "↵" },
    { action: "quick-look", label: "Quick Look", shortcut: "Space" },
    { action: "info", label: "Get Info", shortcut: "⌘I" },
  ];
  let needsSep = true;
  if (file.failed) {
    items.push({ action: "retry", label: "Retry", separatorBefore: needsSep });
    needsSep = false;
  }
  if (file.request !== undefined) {
    items.push({ action: "copy-request", label: "Copy Request", separatorBefore: needsSep });
    needsSep = false;
  }
  if (file.response !== undefined) {
    items.push({ action: "copy-response", label: "Copy Response", separatorBefore: needsSep });
    needsSep = false;
  }
  items.push({ action: "copy-id", label: "Copy ID", separatorBefore: needsSep });
  items.push({ action: "remove", label: "Remove", destructive: true, separatorBefore: true });
  return items;
}

function getLayoutMetrics(canvasWidth: number) {
  const narrow = canvasWidth < 480;
  const padX = narrow ? 12 : 16;
  const padY = narrow ? 12 : 16;
  const gapX = 8;
  const gapY = 8;
  const cellW = narrow ? Math.max(82, Math.floor((canvasWidth - padX * 2 - gapX * 2) / 3)) : 104;
  const cellH = narrow ? 102 : 108;
  const cols = narrow ? 3 : Math.max(1, Math.floor((canvasWidth - padX * 2 + gapX) / (cellW + gapX)));
  return { narrow, padX, padY, gapX, gapY, cellW, cellH, cols };
}

function clampPosition(pos: FinderPosition, canvasWidth: number, metrics: ReturnType<typeof getLayoutMetrics>): FinderPosition {
  const maxX = Math.max(metrics.padX, canvasWidth - metrics.cellW - metrics.padX);
  return {
    x: Math.round(Math.max(metrics.padX, Math.min(maxX, pos.x))),
    y: Math.round(Math.max(metrics.padY, pos.y)),
  };
}

function resolveCollisions(
  movedId: string,
  targetPos: FinderPosition,
  existing: Record<string, FinderPosition>,
  allIds: string[],
  canvasWidth: number,
  metrics: ReturnType<typeof getLayoutMetrics>,
): Record<string, FinderPosition> {
  const next: Record<string, FinderPosition> = { ...existing, [movedId]: clampPosition(targetPos, canvasWidth, metrics) };
  const stepX = metrics.cellW + metrics.gapX;
  const stepY = metrics.cellH + metrics.gapY;
  const threshX = metrics.cellW * 0.62;
  const threshY = metrics.cellH * 0.62;

  const overlapsAny = (id: string, pos: FinderPosition, placed: Record<string, FinderPosition>) => {
    for (const [otherId, otherPos] of Object.entries(placed)) {
      if (otherId === id) continue;
      if (Math.abs(otherPos.x - pos.x) < threshX && Math.abs(otherPos.y - pos.y) < threshY) return true;
    }
    return false;
  };

  for (const id of allIds) {
    if (id === movedId) continue;
    const pos = next[id];
    if (!pos) continue;
    if (!overlapsAny(id, pos, { [movedId]: next[movedId]! })) continue;

    // Glide displaced icon to the nearest open slot on the grid.
    const startCol = Math.max(0, Math.round((pos.x - metrics.padX) / stepX));
    const startRow = Math.max(0, Math.round((pos.y - metrics.padY) / stepY));
    let found: FinderPosition | null = null;
    for (let radius = 1; radius <= 8 && !found; radius++) {
      for (let dr = -radius; dr <= radius && !found; dr++) {
        for (let dc = -radius; dc <= radius && !found; dc++) {
          if (Math.abs(dr) !== radius && Math.abs(dc) !== radius) continue;
          const col = startCol + dc;
          const row = startRow + dr;
          if (col < 0 || col >= metrics.cols || row < 0) continue;
          const candidate = clampPosition(
            { x: metrics.padX + col * stepX, y: metrics.padY + row * stepY },
            canvasWidth,
            metrics,
          );
          if (!overlapsAny(id, candidate, next)) {
            found = candidate;
          }
        }
      }
    }
    if (found) next[id] = found;
  }
  return next;
}

function findSpatialNeighbor(
  currentId: string,
  direction: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight",
  ids: string[],
  positions: Record<string, FinderPosition>,
): string | null {
  const origin = positions[currentId];
  if (!origin) return null;

  let bestId: string | null = null;
  let bestScore = Infinity;

  for (const id of ids) {
    if (id === currentId) continue;
    const pos = positions[id];
    if (!pos) continue;
    const dx = pos.x - origin.x;
    const dy = pos.y - origin.y;

    let primary = 0;
    let perp = 0;
    if (direction === "ArrowRight") {
      if (dx <= 10) continue;
      primary = dx;
      perp = Math.abs(dy);
    } else if (direction === "ArrowLeft") {
      if (dx >= -10) continue;
      primary = -dx;
      perp = Math.abs(dy);
    } else if (direction === "ArrowDown") {
      if (dy <= 10) continue;
      primary = dy;
      perp = Math.abs(dx);
    } else {
      if (dy >= -10) continue;
      primary = -dy;
      perp = Math.abs(dx);
    }

    const score = primary + perp * 2.2;
    if (score < bestScore) {
      bestScore = score;
      bestId = id;
    }
  }
  return bestId;
}

function sortReadingOrder(ids: string[], positions: Record<string, FinderPosition>): string[] {
  return [...ids].sort((a, b) => {
    const pa = positions[a] ?? { x: 0, y: 0 };
    const pb = positions[b] ?? { x: 0, y: 0 };
    const rowDiff = Math.round(pa.y / 40) - Math.round(pb.y / 40);
    if (rowDiff !== 0) return rowDiff;
    return pa.x - pb.x;
  });
}

function CopyableButton({
  label,
  copiedLabel = "Copied",
  onCopy,
}: {
  label: string;
  copiedLabel?: string;
  onCopy: () => void;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1400);
    return () => window.clearTimeout(t);
  }, [copied]);

  return (
    <Button
      size="sm"
      variant="secondary"
      icon={copied ? <CheckIcon /> : <CopyIcon />}
      onClick={() => {
        onCopy();
        setCopied(true);
      }}
    >
      {copied ? copiedLabel : label}
    </Button>
  );
}

/** Shared preview / Get Info inspector body used in both the wide inline sidebar and narrow Get Info sheet. */
function InspectorBody({
  entry,
  folderTitle,
  folderSubtitle,
  folderAgents,
  folderFiles,
  onOpenEntry,
  onQuickLook,
  onAction,
  onOpenMenu,
}: {
  entry: FolderEntry | null;
  folderTitle: string;
  folderSubtitle?: string;
  folderAgents: FinderAgent[];
  folderFiles: FinderFile[];
  onOpenEntry: (entry: FolderEntry) => void;
  onQuickLook: (entry: FolderEntry) => void;
  onAction: (action: FinderAction, entry: FolderEntry) => void;
  onOpenMenu?: (entry: FolderEntry, triggerEl: HTMLElement) => void;
}) {
  if (!entry) {
    const stats = aggregateStats(folderAgents, folderFiles);
    return (
      <div className="cf-finder-inspector-inner">
        <div className="cf-finder-inspector-hero">
          <div className="cf-finder-hero-icon cf-finder-hero-root" aria-hidden="true">
            <svg viewBox="0 0 56 46" className="cf-finder-folder-svg" fill="none">
              <path
                d="M4 11.5C4 8.74 6.24 6.5 9 6.5H20.4C21.86 6.5 23.25 7.14 24.2 8.25L26.3 10.7C26.9 11.4 27.78 11.8 28.7 11.8H47C49.76 11.8 52 14.04 52 16.8V36.5C52 39.26 49.76 41.5 47 41.5H9C6.24 41.5 4 39.26 4 36.5V11.5Z"
                className="cf-finder-folder-back"
              />
              <rect x="4" y="14.5" width="48" height="27" rx="5" className="cf-finder-folder-front" />
            </svg>
          </div>
          <h4 className="cf-finder-inspector-name">{folderTitle}</h4>
          {folderSubtitle && <p className="cf-muted">{folderSubtitle}</p>}
        </div>
        <dl className="cf-finder-meta">
          <div>
            <dt>Subagents</dt>
            <dd>{stats.subagents}</dd>
          </div>
          <div>
            <dt>Documents</dt>
            <dd>{stats.documents}</dd>
          </div>
          {stats.tokens > 0 && (
            <div>
              <dt>Total tokens</dt>
              <dd>{formatFullTokens(stats.tokens)}</dd>
            </div>
          )}
          {stats.cost > 0 && (
            <div>
              <dt>Total cost</dt>
              <dd>{formatCost(stats.cost)}</dd>
            </div>
          )}
          {stats.running > 0 && (
            <div>
              <dt>Running</dt>
              <dd>{stats.running}</dd>
            </div>
          )}
          {stats.failed > 0 && (
            <div>
              <dt>Failed</dt>
              <dd>{stats.failed}</dd>
            </div>
          )}
        </dl>
      </div>
    );
  }

  if (entry.kind === "agent") {
    const { agent } = entry;
    const status = agent.status ?? "idle";
    const meta = STATUS_META[status];
    const progress = clampProgress(agent.progress);
    const subCount = agent.children?.length ?? 0;
    const docCount = agent.files?.length ?? 0;

    return (
      <div className="cf-finder-inspector-inner">
        <div className="cf-finder-inspector-hero">
          <div className="cf-finder-hero-icon">
            <FolderGlyph agent={agent} />
          </div>
          <h4 className="cf-finder-inspector-name">{agent.name}</h4>
          <div className="cf-finder-inspector-badges">
            <Badge tone={meta.tone} dot={status === "running" ? "live" : status !== "idle"}>
              {meta.label}
            </Badge>
            {agent.model && <span className="cf-finder-chip">{agent.model}</span>}
          </div>
        </div>

        {status === "running" && (
          <div className="cf-finder-inspector-progress">
            <div className="cf-finder-progress" data-indeterminate={progress === null || undefined}>
              <span className="cf-finder-progress-fill" style={progress !== null ? { width: `${Math.round(progress * 100)}%` } : undefined} />
            </div>
            {progress !== null && <span className="cf-time">{Math.round(progress * 100)}%</span>}
          </div>
        )}

        {agent.task && <p className="cf-finder-task">{agent.task}</p>}

        <div className="cf-finder-inspector-actions">
          <Button size="sm" variant="primary" onClick={() => onOpenEntry(entry)}>
            Open
          </Button>
          <Button size="sm" variant="secondary" icon={<EyeIcon />} onClick={() => onQuickLook(entry)}>
            Quick Look
          </Button>
          {onOpenMenu && (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`More actions for ${agent.name}`}
              icon={<MoreIcon />}
              onClick={(e) => onOpenMenu(entry, e.currentTarget)}
            />
          )}
        </div>

        <dl className="cf-finder-meta">
          <div>
            <dt>Kind</dt>
            <dd>Agent folder</dd>
          </div>
          <div>
            <dt>Contents</dt>
            <dd>
              {subCount > 0 || docCount > 0
                ? [subCount > 0 ? plural(subCount, "subagent") : null, docCount > 0 ? plural(docCount, "document") : null]
                    .filter(Boolean)
                    .join(", ")
                : "Empty"}
            </dd>
          </div>
          {agent.model && (
            <div>
              <dt>Model</dt>
              <dd>{agent.model}</dd>
            </div>
          )}
          {agent.tokens !== undefined && (
            <div>
              <dt>Tokens</dt>
              <dd>{formatFullTokens(agent.tokens)}</dd>
            </div>
          )}
          {agent.cost !== undefined && (
            <div>
              <dt>Cost</dt>
              <dd>{formatCost(agent.cost)}</dd>
            </div>
          )}
          {agent.updated !== undefined && (
            <div>
              <dt>Updated</dt>
              <dd>{formatUpdated(agent.updated)}</dd>
            </div>
          )}
          <div>
            <dt>ID</dt>
            <dd className="cf-finder-mono">{agent.id}</dd>
          </div>
        </dl>
      </div>
    );
  }

  const { file } = entry;
  return (
    <div className="cf-finder-inspector-inner">
      <div className="cf-finder-inspector-hero">
        <div className="cf-finder-hero-icon">
          <DocumentGlyph file={file} />
        </div>
        <h4 className="cf-finder-inspector-name">{file.name}</h4>
        <div className="cf-finder-inspector-badges">
          <span className="cf-finder-chip">{fileKindLabel(file)}</span>
          {file.failed && <Badge tone="danger" dot>Failed</Badge>}
        </div>
      </div>

      {file.detail && <p className="cf-finder-task">{file.detail}</p>}

      <div className="cf-finder-inspector-actions">
        <Button size="sm" variant="primary" icon={<EyeIcon />} onClick={() => onQuickLook(entry)}>
          Quick Look
        </Button>
        {file.failed ? (
          <Button size="sm" variant="secondary" onClick={() => onAction("retry", entry)}>
            Retry
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => onOpenEntry(entry)}>
            Open
          </Button>
        )}
        {onOpenMenu && (
          <Button
            size="sm"
            variant="ghost"
            aria-label={`More actions for ${file.name}`}
            icon={<MoreIcon />}
            onClick={(e) => onOpenMenu(entry, e.currentTarget)}
          />
        )}
      </div>

      <dl className="cf-finder-meta">
        <div>
          <dt>Kind</dt>
          <dd>{fileKindLabel(file)}</dd>
        </div>
        {file.tool && (
          <div>
            <dt>Tool</dt>
            <dd className="cf-finder-mono">{file.tool}</dd>
          </div>
        )}
        {file.size !== undefined && (
          <div>
            <dt>Size</dt>
            <dd>{formatBytes(file.size)}</dd>
          </div>
        )}
        {file.duration !== undefined && (
          <div>
            <dt>Duration</dt>
            <dd>{formatFileDuration(file.duration)}</dd>
          </div>
        )}
        {file.updated !== undefined && (
          <div>
            <dt>Updated</dt>
            <dd>{formatUpdated(file.updated)}</dd>
          </div>
        )}
        {entry.parentAgent && (
          <div>
            <dt>Agent</dt>
            <dd>{entry.parentAgent.name}</dd>
          </div>
        )}
        <div>
          <dt>ID</dt>
          <dd className="cf-finder-mono">{file.id}</dd>
        </div>
      </dl>
    </div>
  );
}

/**
 * Desktop file-manager explorer for a multi-agent run.
 * Every agent is a folder, every tool call is a document, with free-placement icon view,
 * hierarchical list treegrid, Quick Look for request/response payloads, and Get Info.
 */
export function AgentFinder({
  agents,
  title = "Agent run",
  subtitle,
  defaultView = "icons",
  view: controlledView,
  onViewChange,
  onOpen,
  onOpenFile,
  onSelect,
  onAction,
  onArrange,
  headingLevel = 3,
  className,
}: AgentFinderProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const [view, setView] = useControlled(controlledView, defaultView, onViewChange);

  // Navigation history stack (each entry is a folder path of agent IDs; [] = root).
  const [nav, setNav] = useState<{ stack: string[][]; index: number }>({ stack: [[]], index: 0 });
  const currentPath = nav.stack[nav.index] ?? [];

  const trail = useMemo(() => resolveTrail(agents, currentPath), [agents, currentPath]);
  const currentFolder = trail.at(-1) ?? null;
  const currentFolderKey = currentFolder?.id ?? ROOT_KEY;

  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [quickLookOpen, setQuickLookOpen] = useState(false);
  const [quickLookTab, setQuickLookTab] = useState<"request" | "response">("response");
  const [infoOpen, setInfoOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [folderGen, setFolderGen] = useState(0);

  // Custom icon positions per folder key.
  const [customPositions, setCustomPositions] = useState<Record<string, Record<string, FinderPosition>>>({});

  // Canvas width measurement for responsive layout + clamping.
  const canvasRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(560);
  const itemRefs = useRef<Map<string, HTMLElement>>(new Map());
  const menuRef = useRef<HTMLDivElement>(null);
  const menuItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [menuPos, setMenuPos] = useState<{ left: number; top: number } | null>(null);
  const [activeMenuIndex, setActiveMenuIndex] = useState(0);

  // Dragging state (transient live coordinates while pointer is down).
  const [dragState, setDragState] = useState<{
    id: string;
    x: number;
    y: number;
    active: boolean;
  } | null>(null);
  const pointerMetaRef = useRef<{
    id: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    moved: boolean;
    longPressTimer: number | null;
  } | null>(null);

  // Observe canvas container width.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setCanvasWidth(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);

  // Direct folder contents: subagents first, then documents.
  const folderAgents = useMemo(() => (currentFolder ? currentFolder.children ?? [] : agents), [currentFolder, agents]);
  const folderFiles = useMemo(() => (currentFolder ? currentFolder.files ?? [] : []), [currentFolder]);

  const entries: FolderEntry[] = useMemo(() => {
    if (query.trim()) {
      return collectSearchMatches(folderAgents, folderFiles, currentFolder, query);
    }
    const agentEntries: FolderEntry[] = folderAgents.map((agent) => ({
      kind: "agent",
      id: agent.id,
      agent,
      parentAgent: currentFolder,
    }));
    const fileEntries: FolderEntry[] = folderFiles.map((file) => ({
      kind: "file",
      id: file.id,
      file,
      parentAgent: currentFolder,
    }));
    return [...agentEntries, ...fileEntries];
  }, [folderAgents, folderFiles, currentFolder, query]);

  // Flattened hierarchical rows for List View (treegrid).
  const treeRows: TreeRow[] = useMemo(() => {
    if (query.trim()) {
      return entries.map((entry) => ({
        entry,
        depth: 1,
        parentId: null,
        hasChildren: false,
        expanded: false,
      }));
    }
    const out: TreeRow[] = [];
    const appendLevel = (listAgents: FinderAgent[], listFiles: FinderFile[], parent: FinderAgent | null, depth: number) => {
      for (const agent of listAgents) {
        const hasChildren = (agent.children?.length ?? 0) > 0 || (agent.files?.length ?? 0) > 0;
        const expanded = hasChildren && expandedIds.has(agent.id);
        out.push({
          entry: { kind: "agent", id: agent.id, agent, parentAgent: parent },
          depth,
          parentId: parent?.id ?? null,
          hasChildren,
          expanded,
        });
        if (expanded) {
          appendLevel(agent.children ?? [], agent.files ?? [], agent, depth + 1);
        }
      }
      for (const file of listFiles) {
        out.push({
          entry: { kind: "file", id: file.id, file, parentAgent: parent },
          depth,
          parentId: parent?.id ?? null,
          hasChildren: false,
          expanded: false,
        });
      }
    };
    appendLevel(folderAgents, folderFiles, currentFolder, 1);
    return out;
  }, [entries, expandedIds, folderAgents, folderFiles, currentFolder, query]);

  const entryById = useMemo(() => {
    const map = new Map<string, FolderEntry>();
    for (const row of treeRows) map.set(row.entry.id, row.entry);
    for (const entry of entries) map.set(entry.id, entry);
    return map;
  }, [treeRows, entries]);

  const selectedEntry = selectedId ? entryById.get(selectedId) ?? null : null;

  // Layout metrics & clamped icon positions for the current folder.
  const metrics = useMemo(() => getLayoutMetrics(canvasWidth), [canvasWidth]);
  const folderCustom = customPositions[currentFolderKey];
  const hasCustomLayout = !query.trim() && Boolean(folderCustom && Object.keys(folderCustom).length > 0);

  const iconPositions = useMemo(() => {
    const map: Record<string, FinderPosition> = {};
    const stepX = metrics.cellW + metrics.gapX;
    const stepY = metrics.cellH + metrics.gapY;
    entries.forEach((entry, index) => {
      const saved = !query.trim() ? folderCustom?.[entry.id] : undefined;
      if (saved) {
        map[entry.id] = clampPosition(saved, canvasWidth, metrics);
      } else {
        const col = index % metrics.cols;
        const row = Math.floor(index / metrics.cols);
        map[entry.id] = {
          x: metrics.padX + col * stepX,
          y: metrics.padY + row * stepY,
        };
      }
    });
    return map;
  }, [entries, folderCustom, query, canvasWidth, metrics]);

  const canvasMinHeight = useMemo(() => {
    let maxY = 260;
    for (const pos of Object.values(iconPositions)) {
      maxY = Math.max(maxY, pos.y + metrics.cellH + metrics.padY);
    }
    if (dragState?.active) {
      maxY = Math.max(maxY, dragState.y + metrics.cellH + metrics.padY);
    }
    return maxY;
  }, [iconPositions, metrics, dragState]);

  // Selection helper that notifies onSelect.
  const selectEntry = useCallback(
    (entry: FolderEntry | null) => {
      setSelectedId(entry?.id ?? null);
      if (!entry) {
        onSelect?.(null);
      } else if (entry.kind === "agent") {
        onSelect?.(entry.agent);
      } else {
        onSelect?.(entry.parentAgent, entry.file);
      }
    },
    [onSelect],
  );

  // Focus a specific item DOM node.
  const focusItem = useCallback((id: string) => {
    window.requestAnimationFrame(() => {
      itemRefs.current.get(id)?.focus();
    });
  }, []);

  // Push a new folder path onto navigation history.
  const navigateToPath = useCallback(
    (nextPath: string[], announceLabel?: string) => {
      setNav((prev) => {
        const current = prev.stack[prev.index] ?? [];
        if (current.length === nextPath.length && current.every((v, i) => v === nextPath[i])) {
          return prev;
        }
        const sliced = prev.stack.slice(0, prev.index + 1);
        return { stack: [...sliced, nextPath], index: sliced.length };
      });
      setQuery("");
      setSelectedId(null);
      onSelect?.(null);
      setFolderGen((g) => g + 1);
      if (announceLabel) setAnnouncement(announceLabel);
    },
    [onSelect],
  );

  const canGoBack = nav.index > 0;
  const canGoForward = nav.index < nav.stack.length - 1;
  const canGoUp = trail.length > 0;

  const goBack = useCallback(() => {
    if (!canGoBack) return;
    setNav((prev) => ({ ...prev, index: Math.max(0, prev.index - 1) }));
    setSelectedId(null);
    onSelect?.(null);
    setFolderGen((g) => g + 1);
  }, [canGoBack, onSelect]);

  const goForward = useCallback(() => {
    if (!canGoForward) return;
    setNav((prev) => ({ ...prev, index: Math.min(prev.stack.length - 1, prev.index + 1) }));
    setSelectedId(null);
    onSelect?.(null);
    setFolderGen((g) => g + 1);
  }, [canGoForward, onSelect]);

  const goUp = useCallback(() => {
    if (!canGoUp) return;
    const parentPath = trail.slice(0, -1).map((a) => a.id);
    const targetName = trail.at(-2)?.name ?? title;
    navigateToPath(parentPath, `Opened ${targetName}`);
  }, [canGoUp, trail, title, navigateToPath]);

  const openEntry = useCallback(
    (entry: FolderEntry) => {
      if (entry.kind === "agent") {
        // Compute full path to this agent from root.
        const findPath = (list: FinderAgent[], targetId: string, acc: string[]): string[] | null => {
          for (const a of list) {
            const p = [...acc, a.id];
            if (a.id === targetId) return p;
            if (a.children) {
              const hit = findPath(a.children, targetId, p);
              if (hit) return hit;
            }
          }
          return null;
        };
        const fullPath = findPath(agents, entry.agent.id, []) ?? [...trail.map((a) => a.id), entry.agent.id];
        const count = (entry.agent.children?.length ?? 0) + (entry.agent.files?.length ?? 0);
        navigateToPath(fullPath, `Opened ${entry.agent.name}, ${plural(count, "item")}`);
        onOpen?.(entry.agent);
      } else {
        onOpenFile?.(entry.file, entry.parentAgent);
        setQuickLookTab(entry.file.response !== undefined ? "response" : "request");
        setQuickLookOpen(true);
      }
    },
    [agents, trail, navigateToPath, onOpen, onOpenFile],
  );

  const openQuickLook = useCallback(
    (entry: FolderEntry) => {
      selectEntry(entry);
      if (entry.kind === "file") {
        setQuickLookTab(entry.file.response !== undefined ? "response" : "request");
      }
      setQuickLookOpen(true);
    },
    [selectEntry],
  );

  const copyToClipboard = useCallback((text: string, label: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    setAnnouncement(`Copied ${label}`);
  }, []);

  const triggerAction = useCallback(
    (action: FinderAction, entry: FolderEntry) => {
      if (action === "open") {
        openEntry(entry);
      } else if (action === "quick-look") {
        openQuickLook(entry);
      } else if (action === "info") {
        selectEntry(entry);
        setInfoOpen(true);
      } else if (action === "copy-id") {
        copyToClipboard(entry.id, "ID");
      } else if (action === "copy-request" && entry.kind === "file") {
        copyToClipboard(formatPayload(entry.file.request), "request");
      } else if (action === "copy-response" && entry.kind === "file") {
        copyToClipboard(formatPayload(entry.file.response), "response");
      }
      if (entry.kind === "agent") {
        onAction?.(action, entry.agent);
      } else {
        onAction?.(action, entry.parentAgent, entry.file);
      }
    },
    [openEntry, openQuickLook, selectEntry, copyToClipboard, onAction],
  );

  // Open context menu at coordinates.
  const openContextMenuAt = useCallback(
    (entry: FolderEntry, x: number, y: number) => {
      selectEntry(entry);
      setActiveMenuIndex(0);
      setContextMenu({ x, y, entry });
    },
    [selectEntry],
  );

  const openContextMenuForEl = useCallback(
    (entry: FolderEntry, el: HTMLElement | null) => {
      const rect = el?.getBoundingClientRect();
      const x = rect ? Math.round(rect.left + rect.width * 0.5) : 120;
      const y = rect ? Math.round(rect.bottom + 4) : 120;
      openContextMenuAt(entry, x, y);
    },
    [openContextMenuAt],
  );

  const closeContextMenu = useCallback(
    (restoreFocus = true) => {
      const targetId = contextMenu?.entry.id ?? selectedId;
      setContextMenu(null);
      setMenuPos(null);
      if (restoreFocus && targetId) focusItem(targetId);
    },
    [contextMenu, selectedId, focusItem],
  );

  // Position and focus context menu inside viewport bounds.
  useLayoutEffect(() => {
    if (!contextMenu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.max(8, Math.min(contextMenu.x, vw - rect.width - 8));
    const top = Math.max(8, Math.min(contextMenu.y, vh - rect.height - 8));
    setMenuPos({ left, top });
    menuItemRefs.current[0]?.focus();
  }, [contextMenu]);

  // Dismiss context menu on outside click or window scroll/resize.
  useEffect(() => {
    if (!contextMenu) return;
    const onPointerDown = (e: globalThis.PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeContextMenu(false);
      }
    };
    const onWindowChange = () => closeContextMenu(false);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("resize", onWindowChange);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("resize", onWindowChange);
    };
  }, [contextMenu, closeContextMenu]);

  // Keyboard move for an icon in Icon View (Alt + Arrow).
  const moveIconByKeyboard = useCallback(
    (id: string, dir: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight") => {
      if (query.trim()) return;
      const cur = iconPositions[id];
      if (!cur) return;
      const stepX = metrics.cellW + metrics.gapX;
      const stepY = metrics.cellH + metrics.gapY;
      const delta =
        dir === "ArrowRight"
          ? { x: stepX, y: 0 }
          : dir === "ArrowLeft"
            ? { x: -stepX, y: 0 }
            : dir === "ArrowDown"
              ? { x: 0, y: stepY }
              : { x: 0, y: -stepY };
      const target = clampPosition({ x: cur.x + delta.x, y: cur.y + delta.y }, canvasWidth, metrics);
      const ids = entries.map((e) => e.id);
      const nextPositions = resolveCollisions(id, target, iconPositions, ids, canvasWidth, metrics);
      setCustomPositions((prev) => ({ ...prev, [currentFolderKey]: nextPositions }));
      onArrange?.(nextPositions, currentFolder);
      const moved = entryById.get(id);
      if (moved) {
        const name = moved.kind === "agent" ? moved.agent.name : moved.file.name;
        setAnnouncement(`Moved ${name}`);
      }
    },
    [query, iconPositions, metrics, canvasWidth, entries, currentFolderKey, onArrange, currentFolder, entryById],
  );

  // Pointer drag handlers for Icon View.
  const handleIconPointerDown = (e: PointerEvent<HTMLButtonElement>, entry: FolderEntry) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    selectEntry(entry);
    const origin = iconPositions[entry.id] ?? { x: metrics.padX, y: metrics.padY };
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    let longPressTimer: number | null = null;
    if (e.pointerType === "touch") {
      longPressTimer = window.setTimeout(() => {
        if (pointerMetaRef.current && !pointerMetaRef.current.moved) {
          openContextMenuAt(entry, startClientX, startClientY);
          pointerMetaRef.current = null;
        }
      }, 500);
    }
    pointerMetaRef.current = {
      id: entry.id,
      pointerId: e.pointerId,
      startClientX,
      startClientY,
      originX: origin.x,
      originY: origin.y,
      moved: false,
      longPressTimer,
    };
  };

  const handleIconPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const meta = pointerMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId || query.trim()) return;
    const dx = e.clientX - meta.startClientX;
    const dy = e.clientY - meta.startClientY;
    if (!meta.moved && Math.hypot(dx, dy) < 5) return;

    if (!meta.moved) {
      meta.moved = true;
      if (meta.longPressTimer !== null) {
        window.clearTimeout(meta.longPressTimer);
        meta.longPressTimer = null;
      }
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic environments without pointer capture support.
      }
    }

    const nextPos = clampPosition({ x: meta.originX + dx, y: meta.originY + dy }, canvasWidth, metrics);
    setDragState({ id: meta.id, x: nextPos.x, y: nextPos.y, active: true });
  };

  const finishPointerDrag = (e: PointerEvent<HTMLButtonElement>) => {
    const meta = pointerMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    if (meta.longPressTimer !== null) window.clearTimeout(meta.longPressTimer);
    pointerMetaRef.current = null;

    if (meta.moved && dragState?.active && dragState.id === meta.id) {
      const ids = entries.map((item) => item.id);
      const nextPositions = resolveCollisions(
        meta.id,
        { x: dragState.x, y: dragState.y },
        iconPositions,
        ids,
        canvasWidth,
        metrics,
      );
      setCustomPositions((prev) => ({ ...prev, [currentFolderKey]: nextPositions }));
      onArrange?.(nextPositions, currentFolder);
    }
    setDragState(null);
  };

  // Shared navigation shortcuts on the Finder window.
  const handleWindowKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key === "[") {
      e.preventDefault();
      goBack();
      return;
    }
    if (mod && e.key === "]") {
      e.preventDefault();
      goForward();
      return;
    }
    if ((mod && e.key === "ArrowUp") || e.key === "Backspace") {
      e.preventDefault();
      goUp();
      return;
    }
    if (mod && e.key.toLowerCase() === "i") {
      e.preventDefault();
      setInfoOpen(true);
    }
  };

  // Keyboard handling for Icon View (listbox).
  const handleIconKeyDown = (e: KeyboardEvent<HTMLButtonElement>, entry: FolderEntry) => {
    if (e.key === "Enter") {
      e.preventDefault();
      openEntry(entry);
      return;
    }
    if (e.key === " ") {
      e.preventDefault();
      openQuickLook(entry);
      return;
    }
    if ((e.shiftKey && e.key === "F10") || e.key === "ContextMenu") {
      e.preventDefault();
      openContextMenuForEl(entry, e.currentTarget);
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
      if (e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      if (e.altKey) {
        moveIconByKeyboard(entry.id, e.key);
        return;
      }
      const ids = entries.map((item) => item.id);
      const nextId = findSpatialNeighbor(entry.id, e.key, ids, iconPositions);
      if (nextId) {
        const nextEntry = entryById.get(nextId);
        if (nextEntry) {
          selectEntry(nextEntry);
          focusItem(nextId);
        }
      }
      return;
    }
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const ordered = sortReadingOrder(
        entries.map((item) => item.id),
        iconPositions,
      );
      const targetId = e.key === "Home" ? ordered[0] : ordered.at(-1);
      if (targetId) {
        const nextEntry = entryById.get(targetId);
        if (nextEntry) {
          selectEntry(nextEntry);
          focusItem(targetId);
        }
      }
      return;
    }
    // Single-character type-ahead.
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const ch = e.key.toLowerCase();
      const ordered = sortReadingOrder(
        entries.map((item) => item.id),
        iconPositions,
      );
      const start = ordered.indexOf(entry.id);
      const rotated = [...ordered.slice(start + 1), ...ordered.slice(0, start + 1)];
      const hitId = rotated.find((id) => {
        const item = entryById.get(id);
        if (!item) return false;
        const name = item.kind === "agent" ? item.agent.name : item.file.name;
        return name.toLowerCase().startsWith(ch);
      });
      if (hitId) {
        const nextEntry = entryById.get(hitId);
        if (nextEntry) {
          selectEntry(nextEntry);
          focusItem(hitId);
        }
      }
    }
  };

  // Keyboard handling for List View (treegrid).
  const handleRowKeyDown = (e: KeyboardEvent<HTMLTableRowElement>, row: TreeRow, rowIndex: number) => {
    if (e.key === "Enter") {
      e.preventDefault();
      openEntry(row.entry);
      return;
    }
    if (e.key === " ") {
      e.preventDefault();
      openQuickLook(row.entry);
      return;
    }
    if ((e.shiftKey && e.key === "F10") || e.key === "ContextMenu") {
      e.preventDefault();
      openContextMenuForEl(row.entry, e.currentTarget);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = treeRows[rowIndex + 1];
      if (next) {
        selectEntry(next.entry);
        focusItem(next.entry.id);
      }
      return;
    }
    if (e.key === "ArrowUp") {
      if (e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      const prev = treeRows[rowIndex - 1];
      if (prev) {
        selectEntry(prev.entry);
        focusItem(prev.entry.id);
      }
      return;
    }
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const target = e.key === "Home" ? treeRows[0] : treeRows.at(-1);
      if (target) {
        selectEntry(target.entry);
        focusItem(target.entry.id);
      }
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      if (row.hasChildren) {
        if (!row.expanded) {
          setExpandedIds((prev) => new Set(prev).add(row.entry.id));
        } else {
          const child = treeRows[rowIndex + 1];
          if (child && child.parentId === row.entry.id) {
            selectEntry(child.entry);
            focusItem(child.entry.id);
          }
        }
      }
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (row.hasChildren && row.expanded) {
        setExpandedIds((prev) => {
          const next = new Set(prev);
          next.delete(row.entry.id);
          return next;
        });
      } else if (row.parentId) {
        const parentRow = treeRows.find((r) => r.entry.id === row.parentId);
        if (parentRow) {
          selectEntry(parentRow.entry);
          focusItem(parentRow.entry.id);
        }
      }
      return;
    }
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const ch = e.key.toLowerCase();
      const rotated = [...treeRows.slice(rowIndex + 1), ...treeRows.slice(0, rowIndex + 1)];
      const hit = rotated.find((r) => {
        const name = r.entry.kind === "agent" ? r.entry.agent.name : r.entry.file.name;
        return name.toLowerCase().startsWith(ch);
      });
      if (hit) {
        selectEntry(hit.entry);
        focusItem(hit.entry.id);
      }
    }
  };

  // Context menu keyboard handler (arrows, Home/End, first-letter jump, Escape).
  const contextItems = useMemo(() => (contextMenu ? buildContextMenuItems(contextMenu.entry) : []), [contextMenu]);

  const handleMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!contextMenu || contextItems.length === 0) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeContextMenu(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = (activeMenuIndex + 1) % contextItems.length;
      setActiveMenuIndex(next);
      menuItemRefs.current[next]?.focus();
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = (activeMenuIndex - 1 + contextItems.length) % contextItems.length;
      setActiveMenuIndex(prev);
      menuItemRefs.current[prev]?.focus();
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      setActiveMenuIndex(0);
      menuItemRefs.current[0]?.focus();
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      const last = contextItems.length - 1;
      setActiveMenuIndex(last);
      menuItemRefs.current[last]?.focus();
      return;
    }
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const ch = e.key.toLowerCase();
      for (let offset = 1; offset <= contextItems.length; offset++) {
        const idx = (activeMenuIndex + offset) % contextItems.length;
        if (contextItems[idx]?.label.toLowerCase().startsWith(ch)) {
          e.preventDefault();
          setActiveMenuIndex(idx);
          menuItemRefs.current[idx]?.focus();
          break;
        }
      }
    }
  };

  const toggleExpandRow = (id: string, e: MouseEvent) => {
    e.stopPropagation();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Determine the single roving tabbable ID in the active collection.
  const activeTabId = useMemo(() => {
    const list = view === "icons" ? entries.map((e) => e.id) : treeRows.map((r) => r.entry.id);
    if (selectedId && list.includes(selectedId)) return selectedId;
    return list[0] ?? null;
  }, [view, entries, treeRows, selectedId]);

  // Quick Look navigation between siblings in the current folder.
  const quickLookIndex = selectedEntry ? entries.findIndex((e) => e.id === selectedEntry.id) : -1;
  const stepQuickLook = (delta: number) => {
    if (entries.length === 0 || quickLookIndex < 0) return;
    const nextIdx = (quickLookIndex + delta + entries.length) % entries.length;
    const nextEntry = entries[nextIdx];
    if (nextEntry) {
      selectEntry(nextEntry);
      if (nextEntry.kind === "file") {
        setQuickLookTab(nextEntry.file.response !== undefined ? "response" : "request");
      }
    }
  };

  const folderSummary = useMemo(() => aggregateStats(folderAgents, folderFiles), [folderAgents, folderFiles]);
  const currentTitle = currentFolder ? currentFolder.name : title;
  const currentSubtitle = currentFolder ? currentFolder.task ?? currentFolder.model ?? subtitle : subtitle;

  return (
    <section
      className={cx("cf-finder", className)}
      aria-labelledby={titleId}
      onKeyDown={handleWindowKeyDown}
    >
      {/* Window toolbar */}
      <header className="cf-finder-toolbar">
        <div className="cf-finder-toolbar-left">
          <div className="cf-finder-nav" role="group" aria-label="Folder history">
            <button
              type="button"
              className="cf-finder-toolbtn"
              disabled={!canGoBack}
              aria-label="Back"
              title="Back (⌘[)"
              onClick={goBack}
            >
              <ChevronLeftIcon />
            </button>
            <button
              type="button"
              className="cf-finder-toolbtn"
              disabled={!canGoForward}
              aria-label="Forward"
              title="Forward (⌘])"
              onClick={goForward}
            >
              <ChevronRightIcon />
            </button>
          </div>
          <div className="cf-finder-heading">
            <div className="cf-finder-title-row">
              <Heading id={titleId} className="cf-finder-title">
                {currentTitle}
              </Heading>
              {currentFolder?.status && currentFolder.status !== "idle" && (
                <Badge
                  tone={STATUS_META[currentFolder.status].tone}
                  dot={currentFolder.status === "running" ? "live" : true}
                >
                  {STATUS_META[currentFolder.status].label}
                </Badge>
              )}
            </div>
            {currentSubtitle && <p className="cf-finder-subtitle">{currentSubtitle}</p>}
          </div>
        </div>

        <div className="cf-finder-toolbar-right">
          <div className="cf-finder-view-switch" role="group" aria-label="View mode">
            <span
              className="cf-finder-view-pill"
              aria-hidden="true"
              style={{ transform: `translateX(${view === "list" ? "100%" : "0%"})` }}
            />
            <button
              type="button"
              className="cf-finder-view-btn"
              aria-label="Icon view"
              aria-pressed={view === "icons"}
              title="Icons"
              onClick={() => setView("icons")}
            >
              <GridViewIcon />
            </button>
            <button
              type="button"
              className="cf-finder-view-btn"
              aria-label="List view"
              aria-pressed={view === "list"}
              title="List"
              onClick={() => setView("list")}
            >
              <ListViewIcon />
            </button>
          </div>

          <label className="cf-finder-search">
            <span className="cf-sr-only">Search folder</span>
            <SearchIcon />
            <input
              type="search"
              value={query}
              placeholder="Search"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && query) {
                  e.stopPropagation();
                  setQuery("");
                }
              }}
            />
            {query && (
              <button
                type="button"
                className="cf-finder-search-clear"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <CloseIcon />
              </button>
            )}
          </label>

          {hasCustomLayout && view === "icons" && (
            <button
              type="button"
              className="cf-finder-toolbtn cf-finder-cleanup-btn"
              title="Clean up grid"
              onClick={() => {
                setCustomPositions((prev) => {
                  const copy = { ...prev };
                  delete copy[currentFolderKey];
                  return copy;
                });
                setAnnouncement("Arranged icons into grid");
              }}
            >
              Clean up
            </button>
          )}

          <button
            type="button"
            className="cf-finder-toolbtn"
            aria-label="Get Info"
            title="Get Info (⌘I)"
            onClick={() => setInfoOpen(true)}
          >
            <InfoIcon />
          </button>
        </div>
      </header>

      {/* Main split body: Icon/List canvas + Inline Inspector (>= 800px) */}
      <div className="cf-finder-body">
        <div
          ref={canvasRef}
          className="cf-finder-stage"
          onClick={(e) => {
            if (e.target === e.currentTarget) selectEntry(null);
          }}
        >
          {entries.length === 0 ? (
            <div className="cf-finder-empty">
              <p className="cf-finder-empty-title">
                {query.trim() ? `No items matching “${query.trim()}”` : "This folder is empty"}
              </p>
              <p className="cf-muted">
                {query.trim()
                  ? "Try a different agent name, model, or tool call."
                  : "Subagents and tool call documents will appear here."}
              </p>
              {query.trim() && (
                <Button size="sm" variant="secondary" onClick={() => setQuery("")}>
                  Clear search
                </Button>
              )}
            </div>
          ) : view === "icons" ? (
            <div
              key={`icons-${currentFolderKey}-${folderGen}`}
              role="listbox"
              aria-label={`${currentTitle} contents`}
              className="cf-finder-canvas"
              style={{ minHeight: canvasMinHeight }}
              onClick={(e) => {
                if (e.target === e.currentTarget) selectEntry(null);
              }}
            >
              {entries.map((entry, idx) => {
                const pos =
                  dragState?.active && dragState.id === entry.id
                    ? { x: dragState.x, y: dragState.y }
                    : iconPositions[entry.id] ?? { x: metrics.padX, y: metrics.padY };
                const selected = selectedId === entry.id;
                const dragging = dragState?.active && dragState.id === entry.id;
                const isAgent = entry.kind === "agent";
                const status = isAgent ? entry.agent.status ?? "idle" : null;
                const progress = isAgent ? clampProgress(entry.agent.progress) : null;
                const name = isAgent ? entry.agent.name : entry.file.name;
                const tagColor = isAgent
                  ? STATUS_META[status!].tagColor
                  : entry.file.failed
                    ? "var(--cf-danger)"
                    : null;

                return (
                  <button
                    key={entry.id}
                    ref={(node) => {
                      if (node) itemRefs.current.set(entry.id, node);
                      else itemRefs.current.delete(entry.id);
                    }}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    aria-label={describeEntry(entry)}
                    tabIndex={activeTabId === entry.id ? 0 : -1}
                    className="cf-finder-tile"
                    data-selected={selected || undefined}
                    data-dragging={dragging || undefined}
                    title={name}
                    style={
                      {
                        width: metrics.cellW,
                        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
                        "--cf-tile-delay": `${Math.min(idx * 22, 220)}ms`,
                      } as CSSProperties
                    }
                    onPointerDown={(e) => handleIconPointerDown(e, entry)}
                    onPointerMove={handleIconPointerMove}
                    onPointerUp={finishPointerDrag}
                    onPointerCancel={finishPointerDrag}
                    onClick={(e) => {
                      e.stopPropagation();
                      selectEntry(entry);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      openEntry(entry);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      openContextMenuAt(entry, e.clientX, e.clientY);
                    }}
                    onKeyDown={(e) => handleIconKeyDown(e, entry)}
                  >
                    <span className="cf-finder-tile-art">
                      {isAgent ? <FolderGlyph agent={entry.agent} /> : <DocumentGlyph file={entry.file} />}
                    </span>
                    {isAgent && status === "running" && (
                      <span
                        className="cf-finder-progress cf-finder-tile-progress"
                        data-indeterminate={progress === null || undefined}
                        aria-hidden="true"
                      >
                        <span
                          className="cf-finder-progress-fill"
                          style={progress !== null ? { width: `${Math.round(progress * 100)}%` } : undefined}
                        />
                      </span>
                    )}
                    <span className="cf-finder-tile-label">
                      {tagColor && (
                        <span className="cf-finder-tag" style={{ background: tagColor }} aria-hidden="true" />
                      )}
                      <span className="cf-finder-tile-name">{name}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="cf-finder-table-wrap">
              <table className="cf-finder-table" role="treegrid" aria-label={`${currentTitle} contents`}>
                <thead>
                  <tr role="row">
                    <th role="columnheader" scope="col">Name</th>
                    <th role="columnheader" scope="col" className="cf-finder-col-status">Status</th>
                    <th role="columnheader" scope="col" className="cf-finder-col-model">Model / Tool</th>
                    <th role="columnheader" scope="col" className="cf-finder-col-tokens">Tokens / Size</th>
                    <th role="columnheader" scope="col" className="cf-finder-col-updated">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {treeRows.map((row, rowIndex) => {
                    const { entry } = row;
                    const selected = selectedId === entry.id;
                    const isAgent = entry.kind === "agent";
                    const name = isAgent ? entry.agent.name : entry.file.name;
                    const status = isAgent ? entry.agent.status ?? "idle" : null;
                    const tagColor = isAgent
                      ? STATUS_META[status!].tagColor
                      : entry.file.failed
                        ? "var(--cf-danger)"
                        : null;

                    return (
                      <tr
                        key={entry.id}
                        ref={(node) => {
                          if (node) itemRefs.current.set(entry.id, node);
                          else itemRefs.current.delete(entry.id);
                        }}
                        role="row"
                        aria-level={row.depth}
                        aria-expanded={row.hasChildren ? row.expanded : undefined}
                        aria-selected={selected}
                        aria-label={describeEntry(entry)}
                        tabIndex={activeTabId === entry.id ? 0 : -1}
                        className="cf-finder-row"
                        data-selected={selected || undefined}
                        onClick={() => selectEntry(entry)}
                        onDoubleClick={() => openEntry(entry)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          openContextMenuAt(entry, e.clientX, e.clientY);
                        }}
                        onKeyDown={(e) => handleRowKeyDown(e, row, rowIndex)}
                      >
                        <td role="gridcell" className="cf-finder-cell-name">
                          <span
                            className="cf-finder-row-indent"
                            style={{ paddingLeft: `${(row.depth - 1) * 18}px` }}
                          >
                            {row.hasChildren ? (
                              <button
                                type="button"
                                tabIndex={-1}
                                className="cf-finder-disclosure"
                                data-expanded={row.expanded || undefined}
                                aria-label={row.expanded ? `Collapse ${name}` : `Expand ${name}`}
                                onClick={(e) => toggleExpandRow(entry.id, e)}
                              >
                                <ChevronRightIcon />
                              </button>
                            ) : (
                              <span className="cf-finder-disclosure-spacer" aria-hidden="true" />
                            )}
                            {isAgent ? (
                              <FolderGlyph agent={entry.agent} compact />
                            ) : (
                              <DocumentGlyph file={entry.file} compact />
                            )}
                            {tagColor && (
                              <span className="cf-finder-tag" style={{ background: tagColor }} aria-hidden="true" />
                            )}
                            <span className="cf-finder-row-name" title={name}>
                              {name}
                            </span>
                          </span>
                        </td>
                        <td role="gridcell" className="cf-finder-col-status">
                          {isAgent ? (
                            status !== "idle" ? (
                              <Badge tone={STATUS_META[status!].tone} dot={status === "running" ? "live" : true}>
                                {STATUS_META[status!].label}
                              </Badge>
                            ) : (
                              <span className="cf-muted">Idle</span>
                            )
                          ) : entry.file.failed ? (
                            <Badge tone="danger" dot>Failed</Badge>
                          ) : (
                            <span className="cf-muted">{fileKindLabel(entry.file)}</span>
                          )}
                        </td>
                        <td role="gridcell" className="cf-finder-col-model">
                          <span className="cf-finder-cell-ellipsis" title={isAgent ? entry.agent.model : entry.file.tool}>
                            {isAgent ? entry.agent.model ?? "—" : entry.file.tool ?? "—"}
                          </span>
                        </td>
                        <td role="gridcell" className="cf-finder-col-tokens">
                          <span className="cf-time">
                            {isAgent
                              ? formatCompactTokens(entry.agent.tokens)
                              : entry.file.size !== undefined
                                ? formatBytes(entry.file.size)
                                : formatFileDuration(entry.file.duration)}
                          </span>
                        </td>
                        <td role="gridcell" className="cf-finder-col-updated">
                          <span className="cf-time">
                            {isAgent ? formatUpdated(entry.agent.updated) : formatUpdated(entry.file.updated)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Inline Preview / Inspector Sidebar (shown at >= 800px container width) */}
        <aside className="cf-finder-inspector" aria-label="Preview">
          <InspectorBody
            entry={selectedEntry}
            folderTitle={currentTitle}
            folderSubtitle={currentSubtitle}
            folderAgents={folderAgents}
            folderFiles={folderFiles}
            onOpenEntry={openEntry}
            onQuickLook={openQuickLook}
            onAction={triggerAction}
            onOpenMenu={(entry, el) => openContextMenuForEl(entry, el)}
          />
        </aside>
      </div>

      {/* Finder Path & Status Footer */}
      <footer className="cf-finder-footer">
        <nav className="cf-finder-path" aria-label="Folder path">
          <ol>
            <li>
              <button
                type="button"
                className="cf-finder-crumb"
                aria-current={trail.length === 0 ? "location" : undefined}
                onClick={() => navigateToPath([], `Opened ${title}`)}
              >
                {title}
              </button>
            </li>
            {trail.map((agent, index) => {
              const isLast = index === trail.length - 1;
              return (
                <li key={agent.id}>
                  <ChevronRightIcon className="cf-finder-crumb-sep" />
                  <button
                    type="button"
                    className="cf-finder-crumb"
                    aria-current={isLast ? "location" : undefined}
                    onClick={() =>
                      navigateToPath(
                        trail.slice(0, index + 1).map((a) => a.id),
                        `Opened ${agent.name}`,
                      )
                    }
                  >
                    {agent.name}
                  </button>
                </li>
              );
            })}
            {selectedEntry && (
              <li>
                <ChevronRightIcon className="cf-finder-crumb-sep" />
                <span className="cf-finder-crumb-selected">
                  {selectedEntry.kind === "agent" ? selectedEntry.agent.name : selectedEntry.file.name}
                </span>
              </li>
            )}
          </ol>
        </nav>
        <div className="cf-finder-summary">
          <span className="cf-time">
            {plural(entries.length, "item")}
            {folderSummary.tokens > 0 ? ` · ${formatCompactTokens(folderSummary.tokens)} tok` : ""}
            {folderSummary.cost > 0 ? ` · ${formatCost(folderSummary.cost)}` : ""}
          </span>
        </div>
      </footer>

      {/* Floating Context Menu */}
      {contextMenu && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${contextMenu.entry.kind === "agent" ? contextMenu.entry.agent.name : contextMenu.entry.file.name}`}
          className="cf-popup cf-menu cf-finder-context-menu"
          style={
            menuPos
              ? { left: menuPos.left, top: menuPos.top, opacity: 1 }
              : { left: contextMenu.x, top: contextMenu.y, opacity: 0 }
          }
          onKeyDown={handleMenuKeyDown}
        >
          {contextItems.map((item, idx) => (
            <div key={item.action}>
              {item.separatorBefore && <div role="separator" className="cf-menu-separator" />}
              <button
                ref={(node) => {
                  menuItemRefs.current[idx] = node;
                }}
                type="button"
                role="menuitem"
                className="cf-menu-item cf-finder-menu-btn"
                data-destructive={item.destructive || undefined}
                data-highlighted={activeMenuIndex === idx || undefined}
                onMouseEnter={() => setActiveMenuIndex(idx)}
                onClick={() => {
                  const targetEntry = contextMenu.entry;
                  closeContextMenu(item.action !== "quick-look" && item.action !== "info" && item.action !== "open");
                  triggerAction(item.action, targetEntry);
                }}
              >
                <span className="cf-menu-text">{item.label}</span>
                {item.shortcut && <span className="cf-menu-end cf-time">{item.shortcut}</span>}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Quick Look Dialog */}
      <BaseDialog.Root
        open={quickLookOpen && selectedEntry !== null}
        onOpenChange={(open) => {
          setQuickLookOpen(open);
          if (!open && selectedId) focusItem(selectedId);
        }}
      >
        <BaseDialog.Portal>
          <BaseDialog.Backdrop className="cf-backdrop" />
          <BaseDialog.Popup
            className="cf-dialog cf-finder-quicklook"
            data-size="lg"
            onKeyDown={(e) => {
              const tag = (e.target as HTMLElement | null)?.tagName;
              if (e.key === " " && tag !== "BUTTON" && tag !== "INPUT" && tag !== "TEXTAREA") {
                e.preventDefault();
                setQuickLookOpen(false);
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                stepQuickLook(-1);
              } else if (e.key === "ArrowRight") {
                e.preventDefault();
                stepQuickLook(1);
              }
            }}
          >
            {selectedEntry && (
              <>
                <header className="cf-dialog-head cf-finder-ql-head">
                  <div className="cf-finder-ql-title-wrap">
                    {selectedEntry.kind === "agent" ? (
                      <FolderGlyph agent={selectedEntry.agent} compact />
                    ) : (
                      <DocumentGlyph file={selectedEntry.file} compact />
                    )}
                    <div className="cf-finder-ql-heading">
                      <BaseDialog.Title className="cf-dialog-title">
                        {selectedEntry.kind === "agent" ? selectedEntry.agent.name : selectedEntry.file.name}
                      </BaseDialog.Title>
                      <span className="cf-muted">
                        {selectedEntry.kind === "agent"
                          ? [
                              selectedEntry.agent.model,
                              STATUS_META[selectedEntry.agent.status ?? "idle"].label,
                            ]
                              .filter(Boolean)
                              .join(" · ")
                          : [
                              fileKindLabel(selectedEntry.file),
                              selectedEntry.file.tool,
                              selectedEntry.file.duration !== undefined
                                ? formatFileDuration(selectedEntry.file.duration)
                                : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                      </span>
                    </div>
                  </div>
                  <div className="cf-finder-ql-controls">
                    {entries.length > 1 && (
                      <div className="cf-finder-nav" role="group" aria-label="Quick Look items">
                        <button
                          type="button"
                          className="cf-finder-toolbtn"
                          aria-label="Previous item"
                          onClick={() => stepQuickLook(-1)}
                        >
                          <ChevronLeftIcon />
                        </button>
                        <button
                          type="button"
                          className="cf-finder-toolbtn"
                          aria-label="Next item"
                          onClick={() => stepQuickLook(1)}
                        >
                          <ChevronRightIcon />
                        </button>
                      </div>
                    )}
                    <BaseDialog.Close
                      className="cf-button cf-icon-button"
                      data-variant="ghost"
                      data-size="sm"
                      aria-label="Close Quick Look"
                    >
                      <CloseIcon />
                    </BaseDialog.Close>
                  </div>
                </header>

                <div className="cf-dialog-body cf-finder-ql-body">
                  {selectedEntry.kind === "file" ? (
                    <>
                      <div className="cf-finder-ql-meta-bar">
                        {selectedEntry.file.failed && <Badge tone="danger" dot>Failed</Badge>}
                        {selectedEntry.file.detail && <span className="cf-muted">{selectedEntry.file.detail}</span>}
                        {selectedEntry.file.size !== undefined && (
                          <span className="cf-time">{formatBytes(selectedEntry.file.size)}</span>
                        )}
                      </div>

                      {selectedEntry.file.request !== undefined || selectedEntry.file.response !== undefined ? (
                        <div className="cf-finder-ql-payload">
                          {selectedEntry.file.request !== undefined && selectedEntry.file.response !== undefined && (
                            <div className="cf-finder-ql-tabs" role="tablist" aria-label="Payload view">
                              <button
                                type="button"
                                role="tab"
                                aria-selected={quickLookTab === "request"}
                                className="cf-finder-ql-tab"
                                onClick={() => setQuickLookTab("request")}
                              >
                                Request
                              </button>
                              <button
                                type="button"
                                role="tab"
                                aria-selected={quickLookTab === "response"}
                                className="cf-finder-ql-tab"
                                onClick={() => setQuickLookTab("response")}
                              >
                                Response
                              </button>
                            </div>
                          )}

                          <div className="cf-finder-code-panel" role="tabpanel">
                            <pre className="cf-finder-pre">
                              <code>
                                {formatPayload(
                                  selectedEntry.file.request !== undefined && selectedEntry.file.response !== undefined
                                    ? quickLookTab === "request"
                                      ? selectedEntry.file.request
                                      : selectedEntry.file.response
                                    : selectedEntry.file.response !== undefined
                                      ? selectedEntry.file.response
                                      : selectedEntry.file.request,
                                )}
                              </code>
                            </pre>
                          </div>
                        </div>
                      ) : (
                        <p className="cf-muted">No request or response payload recorded for this document.</p>
                      )}
                    </>
                  ) : (
                    <>
                      {selectedEntry.agent.task && <p className="cf-finder-task">{selectedEntry.agent.task}</p>}
                      <div className="cf-finder-ql-stats">
                        <div>
                          <span className="cf-muted">Subagents</span>
                          <strong>{selectedEntry.agent.children?.length ?? 0}</strong>
                        </div>
                        <div>
                          <span className="cf-muted">Documents</span>
                          <strong>{selectedEntry.agent.files?.length ?? 0}</strong>
                        </div>
                        <div>
                          <span className="cf-muted">Tokens</span>
                          <strong>{formatFullTokens(selectedEntry.agent.tokens)}</strong>
                        </div>
                        <div>
                          <span className="cf-muted">Cost</span>
                          <strong>{formatCost(selectedEntry.agent.cost)}</strong>
                        </div>
                      </div>
                      {((selectedEntry.agent.children?.length ?? 0) > 0 ||
                        (selectedEntry.agent.files?.length ?? 0) > 0) && (
                        <ul className="cf-finder-ql-list">
                          {(selectedEntry.agent.children ?? []).map((child) => (
                            <li key={child.id}>
                              <FolderGlyph agent={child} compact />
                              <span className="cf-finder-row-name">{child.name}</span>
                              {child.status && child.status !== "idle" && (
                                <Badge tone={STATUS_META[child.status].tone}>
                                  {STATUS_META[child.status].label}
                                </Badge>
                              )}
                            </li>
                          ))}
                          {(selectedEntry.agent.files ?? []).map((file) => (
                            <li key={file.id}>
                              <DocumentGlyph file={file} compact />
                              <span className="cf-finder-row-name">{file.name}</span>
                              {file.failed ? (
                                <Badge tone="danger">Failed</Badge>
                              ) : (
                                <span className="cf-time">{file.tool ?? fileKindLabel(file)}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>

                <footer className="cf-dialog-foot">
                  {selectedEntry.kind === "file" ? (
                    <>
                      {selectedEntry.file.request !== undefined && (
                        <CopyableButton
                          label="Copy Request"
                          onCopy={() => triggerAction("copy-request", selectedEntry)}
                        />
                      )}
                      {selectedEntry.file.response !== undefined && (
                        <CopyableButton
                          label="Copy Response"
                          onCopy={() => triggerAction("copy-response", selectedEntry)}
                        />
                      )}
                      {selectedEntry.file.failed && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            triggerAction("retry", selectedEntry);
                            setQuickLookOpen(false);
                          }}
                        >
                          Retry
                        </Button>
                      )}
                    </>
                  ) : (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setQuickLookOpen(false);
                        openEntry(selectedEntry);
                      }}
                    >
                      Open Folder
                    </Button>
                  )}
                </footer>
              </>
            )}
          </BaseDialog.Popup>
        </BaseDialog.Portal>
      </BaseDialog.Root>

      {/* Get Info Dialog / Sheet */}
      <BaseDialog.Root
        open={infoOpen}
        onOpenChange={(open) => {
          setInfoOpen(open);
          if (!open && selectedId) focusItem(selectedId);
        }}
      >
        <BaseDialog.Portal>
          <BaseDialog.Backdrop className="cf-backdrop" />
          <BaseDialog.Popup className="cf-dialog cf-finder-sheet" data-size="sm">
            <header className="cf-dialog-head">
              <BaseDialog.Title className="cf-dialog-title">
                {selectedEntry
                  ? `${selectedEntry.kind === "agent" ? selectedEntry.agent.name : selectedEntry.file.name} Info`
                  : `${currentTitle} Info`}
              </BaseDialog.Title>
              <BaseDialog.Close
                className="cf-button cf-icon-button"
                data-variant="ghost"
                data-size="sm"
                aria-label="Close Info"
              >
                <CloseIcon />
              </BaseDialog.Close>
            </header>
            <div className="cf-dialog-body">
              <InspectorBody
                entry={selectedEntry}
                folderTitle={currentTitle}
                folderSubtitle={currentSubtitle}
                folderAgents={folderAgents}
                folderFiles={folderFiles}
                onOpenEntry={(entry) => {
                  setInfoOpen(false);
                  openEntry(entry);
                }}
                onQuickLook={(entry) => {
                  setInfoOpen(false);
                  openQuickLook(entry);
                }}
                onAction={(action, entry) => {
                  setInfoOpen(false);
                  triggerAction(action, entry);
                }}
              />
            </div>
          </BaseDialog.Popup>
        </BaseDialog.Portal>
      </BaseDialog.Root>

      <div className="cf-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>
    </section>
  );
}
