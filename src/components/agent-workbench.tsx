"use client";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx.js";
import { CloseIcon } from "../lib/icons.js";

export interface WorkbenchDetail {
  label: string;
  value: ReactNode;
}

export interface WorkbenchUser {
  name: string;
  message: string;
  /** Round photo URL shown beside the requester's name; falls back to full person mark on error. */
  photo?: string;
  /** Custom avatar node rendered instead of photo or person mark. */
  avatar?: ReactNode;
  role?: string;
}

export interface WorkbenchStep {
  id?: string;
  /** Step summary text; defaults to "Working…" or "Done" when omitted. */
  text?: string;
  /** Optional alias for text. */
  title?: string;
  /** Target reached by this step: a tool id, a file id, "files", or "user". */
  at?: string;
  /** Marks the currently running step whose connector carries the animated light. */
  running?: boolean;
}

export interface WorkbenchAgent {
  id?: string;
  name: string;
  subtitle?: string;
  model?: string;
  logo?: ReactNode;
  color?: string;
  details?: WorkbenchDetail[];
  /** Optional fallback if top-level steps prop is omitted. */
  steps?: WorkbenchStep[];
}

export interface WorkbenchTool {
  id: string;
  name: string;
  logo?: ReactNode;
  /** Scope & account description, e.g. "Read & send · ryan@lumen.co". */
  scope?: string;
  /** Most recent completed action description. */
  last?: string;
  /** Optional alias for last. */
  lastAction?: string;
  /** Relative timestamp of the last action. */
  when?: string;
  /** Optional explicit flag marking the tool currently in use. */
  active?: boolean;
  details?: WorkbenchDetail[];
}

export interface WorkbenchFile {
  id: string;
  name: string;
  logo?: ReactNode;
  /** Short metadata such as "48 KB" or "PDF". */
  meta?: string;
  details?: WorkbenchDetail[];
}

export interface AgentWorkbenchProps {
  /** Requester and prompt on the left. */
  user: WorkbenchUser;
  /** Central agent card with its 3-row live work area. */
  agent: WorkbenchAgent;
  /** Tools shown in the bottom row (up to 4 cards before a "+N more tools" summary). */
  tools?: WorkbenchTool[];
  /** Supplied files shown on the right under a folder header (up to 4 before "+N more"). */
  files?: WorkbenchFile[];
  /** Ordered steps oldest-first; the latest 3 appear newest-on-top in the work area. */
  steps?: WorkbenchStep[];
  /** File id currently being read by the agent. */
  reading?: string;
  /** Marks the request finished ("Done"), stopping active lights and twinkles. */
  done?: boolean;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function WorkbenchPixelMark({
  seed,
  color,
  person,
  twinkle,
}: {
  seed: string;
  color?: string;
  person?: boolean;
  twinkle?: boolean;
}) {
  if (person) {
    return (
      <span className="cf-wb-mark" data-person="true" aria-hidden="true">
        <svg viewBox="0 0 4 4" width="14" height="14">
          <rect x="0.3" y="0.3" width="3.4" height="3.4" rx="0.65" fill="currentColor" />
        </svg>
      </span>
    );
  }

  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const cells: number[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 2; c++) {
      if (((hash >> (r * 2 + c)) & 1) === 1) {
        cells.push(r * 4 + c, r * 4 + (3 - c));
      }
    }
  }
  if (cells.length === 0) cells.push(5, 6, 9, 10);

  return (
    <span
      className="cf-wb-mark"
      data-twinkle={twinkle || undefined}
      style={{ "--cf-wb-color": color ?? "var(--cf-accent)" } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 4 4" width="14" height="14">
        {cells.map((idx) => (
          <rect
            key={idx}
            x={idx % 4}
            y={Math.floor(idx / 4)}
            width="0.9"
            height="0.9"
            rx="0.16"
            fill="currentColor"
          />
        ))}
      </svg>
    </span>
  );
}

function FolderGlyph() {
  return (
    <svg
      viewBox="0 0 18 16"
      width="16"
      height="15"
      fill="none"
      className="cf-wb-folder-icon"
      aria-hidden="true"
    >
      <path
        d="M1.5 4A1.5 1.5 0 013 2.5h4.1c.45 0 .88.2 1.17.55l.93 1.1H15A1.5 1.5 0 0116.5 5.65v6.85A1.5 1.5 0 0115 14H3a1.5 1.5 0 01-1.5-1.5V4z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.3"
      />
    </svg>
  );
}

function FilePageGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      aria-hidden="true"
    >
      <path d="M4 2.5h5.5L12.5 5.5v8A1 1 0 0111.5 14.5h-7A1 1 0 013.5 13.5v-10A1 1 0 014.5 2.5z" />
      <path d="M9.2 2.5v3.2h3.3" />
    </svg>
  );
}

function ToolGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      aria-hidden="true"
    >
      <rect x="2.5" y="2.5" width="11" height="11" rx="2.2" />
      <path d="M5.5 8h5M8 5.5v5" />
    </svg>
  );
}

type OpenInfoKey =
  | "agent"
  | "more-tools"
  | "more-files"
  | `tool:${string}`
  | `file:${string}`;

interface WorkbenchConnector {
  key: string;
  d: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  active: boolean;
}

function resolveStepLabel(step: WorkbenchStep, done: boolean): string {
  const raw = (step.text ?? step.title ?? "").trim();
  if (raw.length > 0) return raw;
  return done && !step.running ? "Done" : "Working…";
}

/** Pictures one request at work: requester & message, agent with a fixed 3-row step area, supplied files, and tools connected with live activity pulses. */
export function AgentWorkbench({
  user,
  agent,
  tools = [],
  files = [],
  steps: stepsProp,
  reading,
  done = false,
  title,
  headingLevel = 3,
  className,
}: AgentWorkbenchProps) {
  const steps = stepsProp ?? agent.steps ?? [];
  const [photoFailed, setPhotoFailed] = useState(false);
  const [openInfo, setOpenInfo] = useState<OpenInfoKey | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [isNarrow, setIsNarrow] = useState(false);
  const [stageSize, setStageSize] = useState({ width: 840, height: 360 });
  const [connectors, setConnectors] = useState<WorkbenchConnector[]>([]);

  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const rootRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const userCardRef = useRef<HTMLDivElement | null>(null);
  const agentBoxRef = useRef<HTMLDivElement | null>(null);
  const filesBoxRef = useRef<HTMLDivElement | null>(null);
  const toolBoxRefs = useRef<Map<string, HTMLElement>>(new Map());
  const triggerRefs = useRef<Map<OpenInfoKey, HTMLButtonElement>>(new Map());
  const infoCardRef = useRef<HTMLDivElement | null>(null);
  const prevStepCountRef = useRef<number | null>(null);
  const prevTopStepSigRef = useRef<string | null>(null);

  // Reset photo error flag if photo URL changes
  useEffect(() => {
    setPhotoFailed(false);
  }, [user.photo]);

  const agentColor = agent.color ?? "var(--cf-accent)";
  const agentSeed = agent.id ?? agent.name;

  const runningStep = useMemo(() => {
    if (done) return null;
    for (let i = steps.length - 1; i >= 0; i--) {
      if (steps[i]?.running) return steps[i]!;
    }
    return null;
  }, [steps, done]);

  const activeFileId = useMemo(() => {
    if (done) return null;
    if (reading && files.some((f) => f.id === reading)) return reading;
    if (runningStep?.at && files.some((f) => f.id === runningStep.at)) {
      return runningStep.at;
    }
    return null;
  }, [done, reading, files, runningStep]);

  const isFilesLinkActive =
    !done && (Boolean(activeFileId) || runningStep?.at === "files");

  const activeToolId = useMemo(() => {
    if (done) return null;
    if (runningStep?.at && tools.some((t) => t.id === runningStep.at)) {
      return runningStep.at;
    }
    const explicit = tools.find((t) => t.active);
    return explicit?.id ?? null;
  }, [done, runningStep, tools]);

  const isUserLinkActive =
    !done &&
    (runningStep?.at === "user" ||
      (!activeToolId && !isFilesLinkActive && steps.length > 0));

  const isAgentWorking =
    !done && (Boolean(runningStep) || Boolean(activeFileId) || Boolean(activeToolId) || steps.length > 0);

  const agentStatusWord = done ? "Done" : isAgentWorking ? "Working" : "Ready";

  // Latest 3 steps, newest on top
  const latestThreeSteps = useMemo(() => {
    if (steps.length === 0) return [];
    return steps.slice(-3).reverse();
  }, [steps]);

  const visibleTools = useMemo(() => tools.slice(0, 4), [tools]);
  const extraTools = useMemo(() => tools.slice(4), [tools]);

  const visibleFiles = useMemo(() => files.slice(0, 4), [files]);
  const extraFiles = useMemo(() => files.slice(4), [files]);

  // Announce newly arrived steps politely after initial mount
  useEffect(() => {
    const latest = steps[steps.length - 1];
    const latestText = latest ? resolveStepLabel(latest, done) : "";
    const sig = `${steps.length}|${latest?.id ?? ""}|${latestText}`;
    if (prevStepCountRef.current === null) {
      prevStepCountRef.current = steps.length;
      prevTopStepSigRef.current = sig;
      return;
    }
    if (steps.length > prevStepCountRef.current || (latest && sig !== prevTopStepSigRef.current)) {
      prevStepCountRef.current = steps.length;
      prevTopStepSigRef.current = sig;
      if (latestText) {
        setAnnouncement(`${agent.name}: ${latestText}`);
      }
    }
  }, [steps, done, agent.name]);

  // Close open info card on outside click or Escape
  const closeInfo = useCallback(
    (restoreFocus = false) => {
      const current = openInfo;
      setOpenInfo(null);
      if (restoreFocus && current) {
        window.requestAnimationFrame(() => {
          triggerRefs.current.get(current)?.focus();
        });
      }
    },
    [openInfo],
  );

  useEffect(() => {
    if (!openInfo) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      const activeTrigger = triggerRefs.current.get(openInfo);
      if (
        !infoCardRef.current?.contains(target) &&
        !activeTrigger?.contains(target)
      ) {
        setOpenInfo(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeInfo(true);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openInfo, closeInfo]);

  const toggleInfo = (key: OpenInfoKey) => {
    setOpenInfo((prev) => (prev === key ? null : key));
  };

  // Measure rounded connectors with hollow endpoint dots (>=720px)
  const measureConnectors = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const narrow = rect.width < 720;
    setIsNarrow(narrow);
    setStageSize({ width: rect.width, height: rect.height });

    if (narrow) {
      setConnectors([]);
      return;
    }

    const agentEl = agentBoxRef.current;
    if (!agentEl) {
      setConnectors([]);
      return;
    }
    const rAgent = agentEl.getBoundingClientRect();
    if (rAgent.width === 0) return;

    const next: WorkbenchConnector[] = [];

    // 1. User (left) -> Agent (center)
    const userEl = userCardRef.current;
    if (userEl) {
      const rUser = userEl.getBoundingClientRect();
      if (rUser.width > 0) {
        const x1 = rUser.right - rect.left;
        const y1 = rUser.top - rect.top + Math.min(48, rUser.height / 2);
        const x2 = rAgent.left - rect.left;
        const y2 = rAgent.top - rect.top + Math.min(48, rAgent.height / 2);
        const dx = Math.max(14, (x2 - x1) * 0.5);
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        next.push({
          key: "user->agent",
          d,
          x1,
          y1,
          x2,
          y2,
          active: isUserLinkActive,
        });
      }
    }

    // 2. Agent (center) -> Files (right)
    const filesEl = filesBoxRef.current;
    if (filesEl && files.length > 0) {
      const rFiles = filesEl.getBoundingClientRect();
      if (rFiles.width > 0) {
        const x1 = rAgent.right - rect.left;
        const y1 = rAgent.top - rect.top + Math.min(48, rAgent.height / 2);
        const x2 = rFiles.left - rect.left;
        const y2 = rFiles.top - rect.top + Math.min(48, rFiles.height / 2);
        const dx = Math.max(14, (x2 - x1) * 0.5);
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        next.push({
          key: "agent->files",
          d,
          x1,
          y1,
          x2,
          y2,
          active: isFilesLinkActive,
        });
      }
    }

    // 3. Agent (bottom) -> Each visible Tool card (top)
    for (const tool of visibleTools) {
      const tEl = toolBoxRefs.current.get(tool.id);
      if (!tEl) continue;
      const rTool = tEl.getBoundingClientRect();
      if (rTool.width === 0) continue;

      const x1 = rAgent.left - rect.left + rAgent.width / 2;
      const y1 = rAgent.bottom - rect.top;
      const x2 = rTool.left - rect.left + rTool.width / 2;
      const y2 = rTool.top - rect.top;
      const dy = Math.max(14, (y2 - y1) * 0.5);
      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + dy).toFixed(1)}, ${x2.toFixed(1)} ${(y2 - dy).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      next.push({
        key: `agent->tool:${tool.id}`,
        d,
        x1,
        y1,
        x2,
        y2,
        active: activeToolId === tool.id,
      });
    }

    setConnectors(next);
  }, [
    files.length,
    visibleTools,
    isUserLinkActive,
    isFilesLinkActive,
    activeToolId,
  ]);

  useLayoutEffect(() => {
    measureConnectors();
  }, [measureConnectors, openInfo]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureConnectors());
    observer.observe(stage);
    return () => observer.disconnect();
  }, [measureConnectors]);

  const usedToolNames = useMemo(() => {
    const usedIds = new Set(
      steps.map((s) => s.at).filter((at): at is string => Boolean(at)),
    );
    return tools
      .filter((t) => usedIds.has(t.id) || Boolean(t.last ?? t.lastAction) || t.active)
      .map((t) => t.name);
  }, [steps, tools]);

  const renderInfoCard = () => {
    if (!openInfo) return null;

    if (openInfo === "agent") {
      const currentDesc = done
        ? "Completed request"
        : runningStep
          ? resolveStepLabel(runningStep, done)
          : steps.length > 0
            ? resolveStepLabel(steps[steps.length - 1]!, done)
            : "Waiting for a request";

      return (
        <div
          ref={infoCardRef}
          role="region"
          aria-label={`${agent.name} details`}
          className="cf-wb-info-card"
        >
          <div className="cf-wb-info-head">
            <div className="cf-wb-info-title-group">
              <strong>{agent.name}</strong>
              <span className="cf-wb-status-pill" data-status={agentStatusWord.toLowerCase()}>
                {agentStatusWord}
              </span>
            </div>
            <button
              type="button"
              className="cf-wb-close-btn"
              aria-label={`Close ${agent.name} details`}
              onClick={() => closeInfo(true)}
            >
              <CloseIcon />
            </button>
          </div>

          <p className="cf-wb-info-now">{currentDesc}</p>

          {agent.details && agent.details.length > 0 && (
            <dl className="cf-wb-detail-list">
              {agent.details.map((d) => (
                <div key={d.label} className="cf-wb-detail-row">
                  <dt>{d.label}</dt>
                  <dd>{d.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {usedToolNames.length > 0 && (
            <div className="cf-wb-info-section">
              <span className="cf-muted">Tools used</span>
              <div className="cf-wb-pill-row">
                {usedToolNames.map((n) => (
                  <span key={n} className="cf-wb-chip">
                    {n}
                  </span>
                ))}
              </div>
            </div>
          )}

          {steps.length > 0 && (
            <div className="cf-wb-info-section">
              <span className="cf-muted">Steps ({steps.length})</span>
              <ol className="cf-wb-info-steps">
                {steps.map((st, i) => (
                  <li key={st.id ?? `info-step-${i}`}>
                    <span>{resolveStepLabel(st, done)}</span>
                    {!done && st.running && (
                      <span className="cf-wb-step-state">Working</span>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      );
    }

    if (openInfo === "more-tools") {
      return (
        <div
          ref={infoCardRef}
          role="region"
          aria-label="Additional tools details"
          className="cf-wb-info-card"
        >
          <div className="cf-wb-info-head">
            <strong>Additional tools ({extraTools.length})</strong>
            <button
              type="button"
              className="cf-wb-close-btn"
              aria-label="Close additional tools details"
              onClick={() => closeInfo(true)}
            >
              <CloseIcon />
            </button>
          </div>
          <ul className="cf-wb-extra-list">
            {extraTools.map((t) => (
              <li key={t.id}>
                <strong>{t.name}</strong>
                {t.scope && <span className="cf-muted"> · {t.scope}</span>}
              </li>
            ))}
          </ul>
        </div>
      );
    }

    if (openInfo === "more-files") {
      return (
        <div
          ref={infoCardRef}
          role="region"
          aria-label="Additional files details"
          className="cf-wb-info-card"
        >
          <div className="cf-wb-info-head">
            <strong>Additional files ({extraFiles.length})</strong>
            <button
              type="button"
              className="cf-wb-close-btn"
              aria-label="Close additional files details"
              onClick={() => closeInfo(true)}
            >
              <CloseIcon />
            </button>
          </div>
          <ul className="cf-wb-extra-list">
            {extraFiles.map((f) => (
              <li key={f.id}>
                <strong>{f.name}</strong>
                {f.meta && <span className="cf-muted"> · {f.meta}</span>}
              </li>
            ))}
          </ul>
        </div>
      );
    }

    if (openInfo.startsWith("tool:")) {
      const toolId = openInfo.slice(5);
      const tool = tools.find((t) => t.id === toolId);
      if (!tool) return null;
      const toolSteps = steps.filter((s) => s.at === tool.id);
      const isCalling = activeToolId === tool.id;
      const wasUsed =
        toolSteps.length > 0 || Boolean(tool.last ?? tool.lastAction);
      const statusWord = isCalling ? "Calling" : wasUsed ? "Used" : "Ready";

      return (
        <div
          ref={infoCardRef}
          role="region"
          aria-label={`${tool.name} details`}
          className="cf-wb-info-card"
        >
          <div className="cf-wb-info-head">
            <div className="cf-wb-info-title-group">
              <strong>{tool.name}</strong>
              <span className="cf-wb-status-pill" data-status={statusWord.toLowerCase()}>
                {statusWord}
              </span>
            </div>
            <button
              type="button"
              className="cf-wb-close-btn"
              aria-label={`Close ${tool.name} details`}
              onClick={() => closeInfo(true)}
            >
              <CloseIcon />
            </button>
          </div>

          {tool.scope && <p className="cf-muted">{tool.scope}</p>}

          {tool.details && tool.details.length > 0 && (
            <dl className="cf-wb-detail-list">
              {tool.details.map((d) => (
                <div key={d.label} className="cf-wb-detail-row">
                  <dt>{d.label}</dt>
                  <dd>{d.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="cf-wb-info-section">
            <span className="cf-muted">Activity for this request</span>
            {toolSteps.length > 0 ? (
              <ol className="cf-wb-info-steps">
                {toolSteps.map((st, idx) => (
                  <li key={st.id ?? `${tool.id}-s-${idx}`}>
                    <span>{resolveStepLabel(st, done)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="cf-wb-info-now">
                {tool.last ?? tool.lastAction ?? "Nothing yet"}
              </p>
            )}
          </div>
        </div>
      );
    }

    if (openInfo.startsWith("file:")) {
      const fileId = openInfo.slice(5);
      const file = files.find((f) => f.id === fileId);
      if (!file) return null;
      const isReading = activeFileId === file.id;

      return (
        <div
          ref={infoCardRef}
          role="region"
          aria-label={`${file.name} details`}
          className="cf-wb-info-card"
        >
          <div className="cf-wb-info-head">
            <div className="cf-wb-info-title-group">
              <strong>{file.name}</strong>
              {isReading && (
                <span className="cf-wb-status-pill" data-status="working">
                  Reading
                </span>
              )}
              {file.meta && <span className="cf-time">{file.meta}</span>}
            </div>
            <button
              type="button"
              className="cf-wb-close-btn"
              aria-label={`Close ${file.name} details`}
              onClick={() => closeInfo(true)}
            >
              <CloseIcon />
            </button>
          </div>

          {file.details && file.details.length > 0 ? (
            <dl className="cf-wb-detail-list">
              {file.details.map((d) => (
                <div key={d.label} className="cf-wb-detail-row">
                  <dt>{d.label}</dt>
                  <dd>{d.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="cf-muted">Supplied with the request.</p>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <section
      ref={rootRef}
      className={cx("cf-card cf-workbench", className)}
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : `${agent.name} workbench`}
    >
      {title && (
        <header className="cf-card-head cf-wb-header">
          <Heading id={titleId} className="cf-card-title">
            {title}
          </Heading>
          <span className="cf-wb-status-pill" data-status={agentStatusWord.toLowerCase()}>
            {agentStatusWord}
          </span>
        </header>
      )}

      <div className="cf-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div
        ref={stageRef}
        className="cf-wb-stage"
        data-narrow={isNarrow || undefined}
      >
        {!isNarrow && connectors.length > 0 && (
          <svg
            className="cf-wb-svg"
            viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {connectors.map((c) => (
              <g key={c.key}>
                <path
                  d={c.d}
                  className="cf-wb-connector"
                  data-active={c.active || undefined}
                  style={{ "--cf-wb-color": agentColor } as CSSProperties}
                />
                {c.active && (
                  <path
                    d={c.d}
                    pathLength={100}
                    className="cf-wb-pulse"
                    style={{ "--cf-wb-color": agentColor } as CSSProperties}
                  />
                )}
                <circle
                  cx={c.x1}
                  cy={c.y1}
                  r="3"
                  className="cf-wb-endpoint"
                  data-active={c.active || undefined}
                />
                <circle
                  cx={c.x2}
                  cy={c.y2}
                  r="3"
                  className="cf-wb-endpoint"
                  data-active={c.active || undefined}
                />
              </g>
            ))}
          </svg>
        )}

        {/* Top Row: Requester (left) — Agent & 3-row work area (center) — Files (right) */}
        <div className="cf-wb-top-row" data-no-files={files.length === 0 || undefined}>
          {/* 1. User Card */}
          <div ref={userCardRef} className="cf-wb-panel cf-wb-user-card">
            <div className="cf-wb-user-head">
              {user.avatar ? (
                <span className="cf-wb-avatar" aria-hidden="true">
                  {user.avatar}
                </span>
              ) : user.photo && !photoFailed ? (
                <img
                  src={user.photo}
                  alt=""
                  aria-hidden="true"
                  className="cf-wb-photo"
                  onError={() => setPhotoFailed(true)}
                />
              ) : (
                <WorkbenchPixelMark seed={user.name} person />
              )}
              <div className="cf-wb-user-meta">
                <strong className="cf-wb-user-name" title={user.name}>
                  {user.name}
                </strong>
                {user.role && <span className="cf-muted">{user.role}</span>}
              </div>
            </div>
            <p className="cf-wb-user-msg" title={user.message}>
              {user.message}
            </p>
          </div>

          {/* 2. Agent & Work Area Card */}
          <div
            ref={agentBoxRef}
            className="cf-wb-panel cf-wb-agent-card"
            style={{ "--cf-wb-color": agentColor } as CSSProperties}
          >
            <button
              ref={(el) => {
                if (el) triggerRefs.current.set("agent", el);
                else triggerRefs.current.delete("agent");
              }}
              type="button"
              aria-label={`${agent.name} details`}
              aria-expanded={openInfo === "agent"}
              className="cf-wb-agent-trigger"
              data-open={openInfo === "agent" || undefined}
              onClick={() => toggleInfo("agent")}
            >
              {agent.logo ? (
                <span className="cf-wb-logo" aria-hidden="true">
                  {agent.logo}
                </span>
              ) : (
                <WorkbenchPixelMark
                  seed={agentSeed}
                  color={agentColor}
                  twinkle={isAgentWorking}
                />
              )}
              <span className="cf-wb-agent-titles">
                <span className="cf-wb-agent-name" title={agent.name}>
                  {agent.name}
                </span>
                {(agent.subtitle ?? agent.model) && (
                  <span
                    className="cf-wb-agent-sub"
                    title={agent.subtitle ?? agent.model}
                  >
                    {agent.subtitle ?? agent.model}
                  </span>
                )}
              </span>
              <span
                className="cf-wb-status-pill"
                data-status={agentStatusWord.toLowerCase()}
              >
                {agentStatusWord}
              </span>
            </button>

            {/* Fixed 3-row live work area */}
            <div className="cf-wb-work-area">
              {latestThreeSteps.length === 0 ? (
                <p className="cf-muted cf-wb-empty-steps">Waiting for a request</p>
              ) : (
                <ol className="cf-wb-steps" aria-label={`Recent steps of ${agent.name}`}>
                  {[0, 1, 2].map((slotIdx) => {
                    const step = latestThreeSteps[slotIdx];
                    if (!step) {
                      return (
                        <li
                          key={`empty-${slotIdx}`}
                          className="cf-wb-step-row cf-wb-step-placeholder"
                          aria-hidden="true"
                        />
                      );
                    }
                    const stepRunning = !done && Boolean(step.running);
                    const stepText = resolveStepLabel(step, done);
                    return (
                      <li
                        key={step.id ?? `step-${steps.indexOf(step)}`}
                        className="cf-wb-step-row"
                        data-running={stepRunning || undefined}
                      >
                        <span
                          className="cf-wb-step-dot"
                          data-running={stepRunning || undefined}
                          data-done={done || !stepRunning || undefined}
                          aria-hidden="true"
                        />
                        <span
                          className={cx(
                            "cf-wb-step-text",
                            stepRunning && "cf-wb-shimmer",
                          )}
                          title={stepText}
                        >
                          {stepText}
                        </span>
                        <span className="cf-sr-only">
                          {stepRunning ? " (Working)" : " (Done)"}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>

          {/* 3. Supplied Files Folder Card */}
          {files.length > 0 && (
            <div ref={filesBoxRef} className="cf-wb-panel cf-wb-files-card">
              <div className="cf-wb-files-head">
                <FolderGlyph />
                <span className="cf-wb-files-title">Files</span>
                <span className="cf-time">{files.length}</span>
              </div>

              <ul className="cf-wb-files-list">
                {visibleFiles.map((file) => {
                  const key: OpenInfoKey = `file:${file.id}`;
                  const isReading = activeFileId === file.id;
                  const isOpen = openInfo === key;
                  return (
                    <li key={file.id}>
                      <button
                        ref={(el) => {
                          if (el) triggerRefs.current.set(key, el);
                          else triggerRefs.current.delete(key);
                        }}
                        type="button"
                        aria-label={`${file.name} details`}
                        aria-expanded={isOpen}
                        className="cf-wb-file-btn"
                        data-reading={isReading || undefined}
                        data-open={isOpen || undefined}
                        onClick={() => toggleInfo(key)}
                      >
                        <span className="cf-wb-file-icon" aria-hidden="true">
                          {file.logo ?? <FilePageGlyph />}
                        </span>
                        <span className="cf-wb-file-name" title={file.name}>
                          {file.name}
                        </span>
                        {isReading ? (
                          <span className="cf-wb-reading-tag">Reading</span>
                        ) : (
                          file.meta && <span className="cf-time">{file.meta}</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>

              {extraFiles.length > 0 && (
                <button
                  ref={(el) => {
                    if (el) triggerRefs.current.set("more-files", el);
                    else triggerRefs.current.delete("more-files");
                  }}
                  type="button"
                  aria-label={`+${extraFiles.length} more files details`}
                  aria-expanded={openInfo === "more-files"}
                  className="cf-wb-more-btn"
                  onClick={() => toggleInfo("more-files")}
                >
                  +{extraFiles.length} more
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bottom Row: Tools (up to 4 cards, centered when 1–2, plus "+N more tools") */}
        {tools.length > 0 && (
          <div className="cf-wb-tools-row">
            {visibleTools.map((tool) => {
              const key: OpenInfoKey = `tool:${tool.id}`;
              const isCalling = activeToolId === tool.id;
              const toolSteps = steps.filter((s) => s.at === tool.id);
              const wasUsed =
                toolSteps.length > 0 || Boolean(tool.last ?? tool.lastAction);
              const statusWord = isCalling
                ? "Calling"
                : wasUsed
                  ? "Used"
                  : "Ready";
              const currentStepForTool =
                isCalling && runningStep
                  ? resolveStepLabel(runningStep, done)
                  : null;
              const lastLine =
                currentStepForTool ??
                tool.last ??
                tool.lastAction ??
                (toolSteps.length > 0
                  ? resolveStepLabel(toolSteps[toolSteps.length - 1]!, done)
                  : "Nothing yet");
              const isOpen = openInfo === key;

              return (
                <button
                  key={tool.id}
                  ref={(el) => {
                    if (el) {
                      toolBoxRefs.current.set(tool.id, el);
                      triggerRefs.current.set(key, el);
                    } else {
                      toolBoxRefs.current.delete(tool.id);
                      triggerRefs.current.delete(key);
                    }
                  }}
                  type="button"
                  aria-label={`${tool.name} details`}
                  aria-expanded={isOpen}
                  className="cf-wb-tool-card"
                  data-calling={isCalling || undefined}
                  data-open={isOpen || undefined}
                  style={{ "--cf-wb-color": agentColor } as CSSProperties}
                  onClick={() => toggleInfo(key)}
                >
                  <span className="cf-wb-tool-head">
                    <span className="cf-wb-tool-logo" aria-hidden="true">
                      {tool.logo ?? <ToolGlyph />}
                    </span>
                    <span className="cf-wb-tool-name" title={tool.name}>
                      {tool.name}
                    </span>
                    <span
                      className="cf-wb-status-pill"
                      data-status={statusWord.toLowerCase()}
                    >
                      {statusWord}
                    </span>
                  </span>

                  {tool.scope && (
                    <span className="cf-wb-tool-scope" title={tool.scope}>
                      {tool.scope}
                    </span>
                  )}

                  <span className="cf-wb-tool-foot">
                    <span
                      className={cx(
                        "cf-wb-tool-last",
                        isCalling && "cf-wb-shimmer",
                      )}
                      title={lastLine}
                    >
                      {lastLine}
                    </span>
                    {!isCalling && tool.when && (
                      <span className="cf-time">{tool.when}</span>
                    )}
                  </span>
                </button>
              );
            })}

            {extraTools.length > 0 && (
              <button
                ref={(el) => {
                  if (el) triggerRefs.current.set("more-tools", el);
                  else triggerRefs.current.delete("more-tools");
                }}
                type="button"
                aria-label={`+${extraTools.length} more tools details`}
                aria-expanded={openInfo === "more-tools"}
                className="cf-wb-more-tools-card"
                data-open={openInfo === "more-tools" || undefined}
                onClick={() => toggleInfo("more-tools")}
              >
                +{extraTools.length} more {extraTools.length === 1 ? "tool" : "tools"}
              </button>
            )}
          </div>
        )}

        {/* Single Open Inspection Info Card */}
        {renderInfoCard()}
      </div>
    </section>
  );
}
