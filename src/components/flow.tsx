"use client";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { editFlow, type FlowStep } from "../lib/flow.js";
import { useControlled } from "../lib/hooks.js";
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, CloseIcon, PlusIcon } from "../lib/icons.js";
import { formatDuration } from "../lib/run.js";
import { Button, IconButton } from "./actions.js";
import { Avatar, Badge, EmptyState } from "./status.js";

export interface FlowEditorProps {
  title?: string;
  /** What starts the flow: "An invoice arrives". */
  trigger: string;
  steps: FlowStep[];
  /** Leave out to show the flow without editing. */
  onChange?: (steps: FlowStep[]) => void;
  readOnly?: boolean;
  zoom?: number;
  defaultZoom?: number;
  onZoomChange?: (zoom: number) => void;
  fitView?: boolean;
  minimap?: boolean;
  onConnect?: (fromId: string, toId: string) => void;
  onDeleteNode?: (id: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function flattenFlowSteps(steps: FlowStep[], depth = 0): { id: string; title: string; kind: "action" | "condition"; depth: number }[] {
  const out: { id: string; title: string; kind: "action" | "condition"; depth: number }[] = [];
  for (const s of steps) {
    const kind = s.kind === "condition" ? "condition" : "action";
    out.push({ id: s.id, title: s.title || (kind === "condition" ? "Condition" : "Step"), kind, depth });
    if (kind === "condition") {
      out.push(...flattenFlowSteps(s.yes ?? [], depth + 1));
      out.push(...flattenFlowSteps(s.no ?? [], depth + 1));
    }
  }
  return out;
}

/** An automation as steps and conditions. It is edited as a nested list, so the keyboard reaches all of it. */
export function FlowEditor({
  title = "Automation",
  trigger,
  steps,
  onChange,
  readOnly = false,
  zoom: controlledZoom,
  defaultZoom = 1,
  onZoomChange,
  fitView = false,
  minimap = false,
  onConnect,
  onDeleteNode,
  headingLevel = 3,
  className,
}: FlowEditorProps) {
  const [message, setMessage] = useState("");
  const [connectSource, setConnectSource] = useState<string | null>(null);
  const [zoom, setZoom] = useControlled<number>(controlledZoom, fitView ? 1 : defaultZoom, onZoomChange);
  const root = useRef<HTMLElement>(null);
  const pending = useRef<string | null>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const editable = Boolean(onChange) && !readOnly;
  const canDelete = (Boolean(onChange) || Boolean(onDeleteNode)) && !readOnly;
  const showZoom = controlledZoom !== undefined || onZoomChange !== undefined || fitView;

  useEffect(() => {
    if (!pending.current) return;
    const input = [...(root.current?.querySelectorAll("input") ?? [])].find((node) => node.dataset.step === pending.current);
    pending.current = null;
    input?.focus();
  }, [steps]);

  const move = (step: FlowStep, by: -1 | 1) => {
    pending.current = step.id;
    setMessage(`${step.title || "Step"} moved ${by < 0 ? "up" : "down"}`);
    onChange?.(editFlow(steps, step.id, (list, index) => {
      const next = list.filter((other) => other.id !== step.id);
      next.splice(index + by, 0, step);
      return next;
    }));
  };
  const remove = (step: FlowStep) => {
    root.current?.focus();
    setMessage(`${step.title || "Step"} removed`);
    onDeleteNode?.(step.id);
    onChange?.(editFlow(steps, step.id, (list) => list.filter((other) => other.id !== step.id)));
  };
  const newStep = (kind: "action" | "condition"): FlowStep => {
    const id = `step-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    pending.current = id;
    return kind === "condition" ? { id, title: "", kind, yes: [], no: [] } : { id, title: "", kind };
  };
  const handleConnectClick = (stepId: string) => {
    if (!onConnect || readOnly) return;
    if (!connectSource) {
      setConnectSource(stepId);
    } else if (connectSource === stepId) {
      setConnectSource(null);
    } else {
      onConnect(connectSource, stepId);
      setConnectSource(null);
    }
  };

  const flatNodes = useMemo(() => (minimap ? flattenFlowSteps(steps) : []), [minimap, steps]);

  const branch = (list: FlowStep[], place: string, change: (list: FlowStep[]) => void) => (
    <>
      {list.length > 0 && (
        <ol aria-label={`Steps ${place}`}>
          {list.map((step, index) => {
            const condition = step.kind === "condition";
            const name = step.title || `step ${index + 1} ${place}`;
            const inner = (key: "yes" | "no", label: string) => (
              <div className="cf-flow-branch">
                <Badge tone={key === "yes" ? "success" : "neutral"}>{label}</Badge>
                {branch(step[key] ?? [], `if ${name} is ${key}`, (next) => onChange?.(editFlow(steps, step.id, (all) => all.map((other) => (other.id === step.id ? { ...other, [key]: next } : other)))))}
              </div>
            );
            return (
              <li key={step.id}>
                <div className="cf-flow-step" data-kind={condition ? "condition" : "action"}>
                  <span className="cf-muted">{condition ? "If" : "Do"}</span>
                  {editable && onChange ? (
                    <>
                      <input
                        data-step={step.id} className="cf-plan-input" value={step.title} placeholder={condition ? "Describe the condition" : "Describe the step"}
                        aria-label={`${condition ? "Condition" : "Step"} ${index + 1} ${place}`}
                        onChange={(event) => onChange(editFlow(steps, step.id, (all) => all.map((other) => (other.id === step.id ? { ...other, title: event.target.value } : other))))}
                      />
                      <span className="cf-plan-tools">
                        {onConnect && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-pressed={connectSource === step.id}
                            aria-label={connectSource && connectSource !== step.id ? `Connect to ${name}` : `Connect from ${name}`}
                            onClick={() => handleConnectClick(step.id)}
                          >
                            {connectSource && connectSource !== step.id ? "Link here" : "Connect"}
                          </Button>
                        )}
                        <IconButton size="sm" tooltip={false} label={`Move ${name} up`} icon={<ArrowUpIcon />} disabled={index === 0} onClick={() => move(step, -1)} />
                        <IconButton size="sm" tooltip={false} label={`Move ${name} down`} icon={<ArrowDownIcon />} disabled={index === list.length - 1} onClick={() => move(step, 1)} />
                        <IconButton size="sm" tooltip={false} label={`Remove ${name}`} icon={<CloseIcon />} onClick={() => remove(step)} />
                      </span>
                    </>
                  ) : (
                    <>
                      <span>{step.title}</span>
                      {(canDelete || (onConnect && !readOnly)) && (
                        <span className="cf-plan-tools">
                          {onConnect && !readOnly && (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-pressed={connectSource === step.id}
                              aria-label={connectSource && connectSource !== step.id ? `Connect to ${name}` : `Connect from ${name}`}
                              onClick={() => handleConnectClick(step.id)}
                            >
                              {connectSource && connectSource !== step.id ? "Link here" : "Connect"}
                            </Button>
                          )}
                          {canDelete && (
                            <IconButton size="sm" tooltip={false} label={`Remove ${name}`} icon={<CloseIcon />} onClick={() => remove(step)} />
                          )}
                        </span>
                      )}
                    </>
                  )}
                </div>
                {condition && <div className="cf-flow-branches">{inner("yes", "Yes")}{inner("no", "No")}</div>}
              </li>
            );
          })}
        </ol>
      )}
      {editable ? (
        <div role="group" aria-label={`Add ${place}`} className="cf-fold-actions">
          <Button size="sm" variant="ghost" icon={<PlusIcon />} onClick={() => change([...list, newStep("action")])}>Step</Button>
          <Button size="sm" variant="ghost" icon={<PlusIcon />} onClick={() => change([...list, newStep("condition")])}>Condition</Button>
        </div>
      ) : list.length === 0 && <p className="cf-muted">Nothing happens</p>}
    </>
  );

  const changeZoom = (next: number) => {
    const clamped = Math.round(Math.min(2, Math.max(0.5, next)) * 100) / 100;
    setZoom(clamped);
  };

  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-flow", className)} data-readonly={readOnly || undefined} aria-labelledby={titleId}>
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        {showZoom && (
          <div className="cf-fold-actions" role="group" aria-label="Zoom controls">
            <Button size="sm" variant="ghost" aria-label="Zoom out" disabled={zoom <= 0.5} onClick={() => changeZoom(zoom - 0.25)}>−</Button>
            <span className="cf-time">{Math.round(zoom * 100)}%</span>
            <Button size="sm" variant="ghost" aria-label="Zoom in" disabled={zoom >= 2} onClick={() => changeZoom(zoom + 0.25)}>+</Button>
            {fitView && <Button size="sm" variant="ghost" onClick={() => changeZoom(1)}>Fit view</Button>}
          </div>
        )}
      </header>
      <div className="cf-card-body cf-flow-stage" style={zoom !== 1 ? { zoom } as CSSProperties : undefined}>
        <div className="cf-flow-main">
          <div className="cf-flow-step" data-kind="trigger"><span className="cf-muted">When</span><span>{trigger}</span></div>
          {branch(steps, "in the flow", (next) => onChange?.(next))}
        </div>
        {minimap && (
          <div className="cf-flow-minimap" role="group" aria-label="Flow minimap">
            <span className="cf-muted">Minimap ({flatNodes.length + 1})</span>
            <ul>
              <li data-kind="trigger">{trigger}</li>
              {flatNodes.map((n) => (
                <li key={n.id} data-kind={n.kind} style={{ paddingLeft: n.depth * 8 }}>{n.title}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <span role="status" className="cf-sr-only">{message}</span>
    </section>
  );
}

export interface MachineTool {
  name: string;
  logo?: ReactNode;
}

export interface MachineState {
  id: string;
  label: string;
  kind?: "normal" | "waiting" | "error" | "final";
  description?: string;
  color?: string;
  tools?: MachineTool[];
  time?: number;
  visits?: number;
  col?: number;
  row?: number;
}

export interface MachineTransition {
  id?: string;
  from: string;
  to: string;
  label: string;
  count?: number;
  detail?: string;
}

export interface AgentStateMachineProps {
  states: MachineState[];
  transitions: MachineTransition[];
  current?: string;
  agent?: { id?: string; name: string; model?: string; logo?: ReactNode };
  onApprove?: (state: MachineState) => void;
  onReject?: (state: MachineState) => void;
  onSelect?: (selection: { state: MachineState } | { transition: MachineTransition } | null) => void;
  formatTime?: (ms: number) => string;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function fmtShortCount(n: number): string {
  if (n >= 10_000) return `${Math.round(n / 1000)}K×`;
  return `${n.toLocaleString()}×`;
}

/** One agent as a state diagram with transition counts, loop retries, and approval actions. */
export function AgentStateMachine({
  states,
  transitions,
  current,
  agent,
  onApprove,
  onReject,
  onSelect,
  formatTime = formatDuration,
  title,
  headingLevel = 3,
  className,
}: AgentStateMachineProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [selected, setSelected] = useState<{ kind: "state"; id: string } | { kind: "transition"; key: string } | null>(null);
  const [hoveredState, setHoveredState] = useState<string | null>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const cardFocusRef = useRef<HTMLButtonElement | null>(null);

  const stateIds = useMemo(() => new Set(states.map((s) => s.id)), [states]);
  const validTransitions = useMemo(() => {
    const seen = new Set<string>();
    return transitions.filter((t) => {
      if (!stateIds.has(t.from) || !stateIds.has(t.to)) return false;
      if (t.id && seen.has(t.id)) return false;
      if (t.id) seen.add(t.id);
      return true;
    });
  }, [transitions, stateIds]);

  const currentState = states.find((s) => s.id === current) ?? null;
  const headingText = title ?? agent?.name ?? "Agent state machine";

  const activeState = selected?.kind === "state" ? states.find((s) => s.id === selected.id) ?? null : null;
  const activeTrans = selected?.kind === "transition"
    ? validTransitions.find((t, i) => (t.id ?? `${t.from}-${t.to}-${i}`) === selected.key) ?? null
    : null;

  const openState = (s: MachineState) => {
    const same = selected?.kind === "state" && selected.id === s.id;
    const next = same ? null : { kind: "state" as const, id: s.id };
    setSelected(next);
    onSelect?.(next ? { state: s } : null);
  };

  const openTransition = (t: MachineTransition, key: string) => {
    const same = selected?.kind === "transition" && selected.key === key;
    const next = same ? null : { kind: "transition" as const, key };
    setSelected(next);
    onSelect?.(next ? { transition: t } : null);
  };

  useEffect(() => {
    if (selected) cardFocusRef.current?.focus();
  }, [selected]);

  return (
    <section
      className={cx("cf-card cf-fsm", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && selected) {
          e.preventDefault();
          const key = selected.kind === "state" ? `s:${selected.id}` : `t:${selected.key}`;
          setSelected(null);
          onSelect?.(null);
          triggerRefs.current[key]?.focus();
        }
      }}
    >
      <header className="cf-card-head">
        <div className="cf-int-head">
          {agent && (agent.logo ?? <Avatar name={agent.name} kind="agent" size={22} decorative />)}
          <div>
            <Heading id={titleId} className="cf-card-title">{headingText}</Heading>
            {agent?.model && <span className="cf-muted">{agent.model}</span>}
          </div>
        </div>
        <span role="status" className="cf-muted">
          {currentState ? `Current: ${currentState.label}` : `${states.length} states`}
        </span>
      </header>

      {states.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No states" /></div>
      ) : (
        <div className="cf-fsm-stage">
          <div className="cf-fsm-states" role="group" aria-label="States">
            {states.map((st, idx) => {
              const isCur = st.id === current;
              const isDim = hoveredState !== null && hoveredState !== st.id && !validTransitions.some((t) => (t.from === hoveredState && t.to === st.id) || (t.to === hoveredState && t.from === st.id));
              const tools = st.tools ?? [];
              const shownTools = tools.slice(0, 2);
              const extraTools = Math.max(0, tools.length - 2);
              return (
                <button
                  key={st.id}
                  ref={(el) => { triggerRefs.current[`s:${st.id}`] = el; }}
                  type="button"
                  className="cf-fsm-node"
                  data-kind={st.kind ?? "normal"}
                  data-current={isCur || undefined}
                  data-dim={isDim || undefined}
                  aria-expanded={selected?.kind === "state" && selected.id === st.id}
                  aria-label={`${st.label}${isCur ? ", current state" : ""}${st.visits !== undefined ? `, entered ${st.visits} times` : ""}${st.time !== undefined ? `, ${formatTime(st.time)}` : ""}`}
                  style={{
                    ...(st.color ? { "--cf-fsm-tone": st.color } as CSSProperties : {}),
                    ...(st.col !== undefined ? { gridColumn: st.col + 1 } : {}),
                    ...(st.row !== undefined ? { gridRow: st.row + 1 } : {}),
                  }}
                  onMouseEnter={() => setHoveredState(st.id)}
                  onMouseLeave={() => setHoveredState(null)}
                  onClick={() => openState(st)}
                >
                  <span className="cf-fsm-node-head">
                    <span className="cf-dot" data-live={isCur || undefined} aria-hidden="true" />
                    <strong>{st.label}</strong>
                    {idx === 0 && <Badge tone="neutral">Start</Badge>}
                    {st.kind === "waiting" && <Badge tone="warning">Needs you</Badge>}
                    {st.kind === "error" && <Badge tone="danger">Error</Badge>}
                    {st.kind === "final" && <Badge tone="success">Final</Badge>}
                  </span>
                  <span className="cf-fsm-node-meta">
                    {st.time !== undefined && <span className="cf-time">{formatTime(st.time)}</span>}
                    {st.visits !== undefined && <span className="cf-muted">{fmtShortCount(st.visits)}</span>}
                    {shownTools.length > 0 && (
                      <span className="cf-fsm-tools" aria-hidden="true">
                        {shownTools.map((tl, ti) => <span key={ti} className="cf-fsm-tool-chip">{tl.logo ?? tl.name[0]}</span>)}
                        {extraTools > 0 && <span className="cf-muted">+{extraTools}</span>}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {validTransitions.length > 0 && (
            <div className="cf-fsm-trans" role="group" aria-label="Transitions">
              {validTransitions.map((tr, i) => {
                const key = tr.id ?? `${tr.from}-${tr.to}-${i}`;
                const fromName = states.find((s) => s.id === tr.from)?.label ?? tr.from;
                const toName = states.find((s) => s.id === tr.to)?.label ?? tr.to;
                const isDim = hoveredState !== null && tr.from !== hoveredState && tr.to !== hoveredState;
                return (
                  <button
                    key={key}
                    ref={(el) => { triggerRefs.current[`t:${key}`] = el; }}
                    type="button"
                    className="cf-fsm-edge"
                    data-loop={tr.from === tr.to || undefined}
                    data-dim={isDim || undefined}
                    aria-expanded={selected?.kind === "transition" && selected.key === key}
                    aria-label={`${tr.label}: ${fromName} to ${toName}${tr.count !== undefined ? `, ${tr.count} times` : ""}`}
                    onClick={() => openTransition(tr, key)}
                  >
                    <span className="cf-muted">{fromName} → {toName}</span>
                    <span>{tr.label}</span>
                    {tr.count !== undefined && <Badge tone="neutral">{fmtShortCount(tr.count)}</Badge>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {(activeState || activeTrans) && (
        <div className="cf-fsm-card" role="region" aria-label={activeState ? activeState.label : activeTrans!.label}>
          {activeState && (
            <>
              <div className="cf-int-head">
                <strong>{activeState.label}</strong>
                {activeState.visits !== undefined && <span className="cf-muted">{activeState.visits.toLocaleString()} visits</span>}
                {activeState.time !== undefined && <span className="cf-time">{formatTime(activeState.time)}</span>}
              </div>
              {activeState.description && <p className="cf-muted">{activeState.description}</p>}
              {activeState.tools && activeState.tools.length > 0 && (
                <p className="cf-muted">Tools: {activeState.tools.map((t) => t.name).join(", ")}</p>
              )}
              <div className="cf-lanes-actions">
                {activeState.kind === "waiting" && activeState.id === current && onApprove && (
                  <Button
                    ref={cardFocusRef}
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      onApprove(activeState);
                      setSelected(null);
                      onSelect?.(null);
                    }}
                  >
                    Approve
                  </Button>
                )}
                {activeState.kind === "waiting" && activeState.id === current && onReject && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      onReject(activeState);
                      setSelected(null);
                      onSelect?.(null);
                    }}
                  >
                    Reject
                  </Button>
                )}
                <Button
                  ref={!(activeState.kind === "waiting" && activeState.id === current && onApprove) ? cardFocusRef : undefined}
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const id = activeState.id;
                    setSelected(null);
                    onSelect?.(null);
                    triggerRefs.current[`s:${id}`]?.focus();
                  }}
                >
                  Close
                </Button>
              </div>
            </>
          )}
          {activeTrans && (
            <>
              <div className="cf-int-head">
                <strong>{activeTrans.label}</strong>
                {activeTrans.count !== undefined && <Badge tone="neutral">{activeTrans.count.toLocaleString()}×</Badge>}
              </div>
              {activeTrans.detail && <p className="cf-muted">{activeTrans.detail}</p>}
              <Button
                ref={cardFocusRef}
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSelected(null);
                  onSelect?.(null);
                }}
              >
                Close
              </Button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export interface LoopStepItem {
  id: string;
  label: string;
  status: "queued" | "running" | "done" | "failed";
  agent?: { id?: string; name?: string; color?: string };
  model?: string;
  logo?: ReactNode;
  summary?: string;
  time?: number;
  tokens?: number;
  progress?: number;
  tools?: { name: string; logo?: ReactNode }[];
}

export interface LoopBackArc {
  id?: string;
  from: string;
  to: string;
  count: number;
  label?: string;
  reasons?: string[];
}

export interface LoopArtifact {
  id: string;
  title: string;
  kind?: "screenshot" | "diff" | "report" | "file";
  detail?: string;
}

export interface AgentLoopProps {
  steps: LoopStepItem[];
  loops?: LoopBackArc[];
  artifacts?: LoopArtifact[];
  logo?: ReactNode;
  title?: string;
  subtitle?: string;
  iteration?: number;
  onSelect?: (selection: { step: LoopStepItem } | { loop: LoopBackArc } | { artifact: LoopArtifact } | null) => void;
  children?: ReactNode;
  formatTime?: (ms: number) => string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

function fmtTokensShort(n?: number): string | null {
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

/** Step-by-step agent loop with counted backward retry arcs and artifact tiles. */
export function AgentLoop({
  steps,
  loops = [],
  artifacts = [],
  logo,
  title = "Agent loop",
  subtitle,
  iteration,
  onSelect,
  children,
  formatTime = formatDuration,
  headingLevel = 3,
  className,
}: AgentLoopProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [selected, setSelected] = useState<{ kind: "step"; id: string } | { kind: "loop"; key: string } | { kind: "artifact"; id: string } | null>(null);
  const stepRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const stepIdxMap = useMemo(() => new Map(steps.map((s, i) => [s.id, i])), [steps]);
  const validLoops = useMemo(() => {
    const seen = new Set<string>();
    return loops.filter((l) => {
      const fi = stepIdxMap.get(l.from);
      const ti = stepIdxMap.get(l.to);
      if (fi === undefined || ti === undefined || ti > fi) return false;
      if (l.id && seen.has(l.id)) return false;
      if (l.id) seen.add(l.id);
      return true;
    });
  }, [loops, stepIdxMap]);

  const computedIter = iteration ?? 1 + validLoops.reduce((s, l) => s + l.count, 0);
  const runningStep = steps.find((s) => s.status === "running");
  const failedStep = steps.find((s) => s.status === "failed");

  const onStepKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      const next = steps[Math.min(steps.length - 1, idx + 1)];
      if (next) stepRefs.current[next.id]?.focus();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      const prev = steps[Math.max(0, idx - 1)];
      if (prev) stepRefs.current[prev.id]?.focus();
    } else if (e.key === "Home" && steps[0]) {
      e.preventDefault();
      stepRefs.current[steps[0].id]?.focus();
    } else if (e.key === "End" && steps[steps.length - 1]) {
      e.preventDefault();
      stepRefs.current[steps[steps.length - 1]!.id]?.focus();
    }
  };

  const activeStep = selected?.kind === "step" ? steps.find((s) => s.id === selected.id) : undefined;
  const activeLoop = selected?.kind === "loop" ? validLoops.find((l, i) => (l.id ?? `${l.from}-${l.to}-${i}`) === selected.key) : undefined;
  const activeArt = selected?.kind === "artifact" ? artifacts.find((a) => a.id === selected.id) : undefined;

  return (
    <section
      className={cx("cf-card cf-loop", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && selected) {
          e.preventDefault();
          setSelected(null);
          onSelect?.(null);
        }
      }}
    >
      <header className="cf-card-head">
        <div className="cf-int-head">
          {logo && <span className="cf-loop-logo" aria-hidden="true">{logo}</span>}
          <div>
            <Heading id={titleId} className="cf-card-title">{title}</Heading>
            {subtitle && <span className="cf-muted">{subtitle}</span>}
          </div>
        </div>
        <div className="cf-int-head" role="status">
          <Badge tone={failedStep ? "danger" : runningStep ? "accent" : "success"}>
            {failedStep ? `Failed · ${failedStep.label}` : runningStep ? `Running · ${runningStep.label}` : "Done"}
          </Badge>
          <span className="cf-time">Iter {computedIter}</span>
        </div>
      </header>

      {steps.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No steps" /></div>
      ) : (
        <div className="cf-loop-flow" role="group" aria-label="Loop steps">
          {steps.map((st, idx) => {
            const tok = fmtTokensShort(st.tokens);
            const isSel = selected?.kind === "step" && selected.id === st.id;
            return (
              <button
                key={st.id}
                ref={(el) => { stepRefs.current[st.id] = el; }}
                type="button"
                className="cf-loop-step"
                data-status={st.status}
                aria-expanded={isSel}
                aria-label={`${st.label}, step ${idx + 1} of ${steps.length}, ${st.status}${st.model ? `, ${st.model}` : ""}${st.summary ? `, ${st.summary}` : ""}${tok ? `, ${tok} tokens` : ""}`}
                onKeyDown={(e) => onStepKeyDown(e, idx)}
                onClick={() => {
                  const next = isSel ? null : { kind: "step" as const, id: st.id };
                  setSelected(next);
                  onSelect?.(next ? { step: st } : null);
                }}
              >
                <span className="cf-loop-step-head">
                  <strong>{st.label}</strong>
                  {st.logo && <span aria-hidden="true">{st.logo}</span>}
                  <Badge tone={st.status === "failed" ? "danger" : st.status === "running" ? "accent" : st.status === "done" ? "success" : "neutral"}>
                    {st.status}
                  </Badge>
                </span>
                {st.summary && <span className="cf-muted cf-loop-summary">{st.summary}</span>}
                <span className="cf-loop-step-foot">
                  {tok && <span className="cf-time">{tok}</span>}
                  {st.tools && st.tools.length > 0 && (
                    <span className="cf-muted">{st.tools.length} tools</span>
                  )}
                </span>
                {st.status === "running" && (
                  <span className="cf-loop-bar" aria-hidden="true">
                    <span style={{ width: `${Math.round((st.progress ?? 0.6) * 100)}%` }} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {validLoops.length > 0 && (
        <div className="cf-loop-arcs" role="group" aria-label="Loop backs">
          {validLoops.map((l, i) => {
            const key = l.id ?? `${l.from}-${l.to}-${i}`;
            const fromLabel = steps.find((s) => s.id === l.from)?.label ?? l.from;
            const toLabel = steps.find((s) => s.id === l.to)?.label ?? l.to;
            const isSel = selected?.kind === "loop" && selected.key === key;
            return (
              <button
                key={key}
                type="button"
                className="cf-loop-arc-btn"
                aria-expanded={isSel}
                aria-label={`${l.label ?? "Retry"}: ${fromLabel} back to ${toLabel}, ${l.count} ${l.count === 1 ? "time" : "times"}`}
                onClick={() => {
                  const next = isSel ? null : { kind: "loop" as const, key };
                  setSelected(next);
                  onSelect?.(next ? { loop: l } : null);
                }}
              >
                <span>↩ {fromLabel} → {toLabel}</span>
                {l.label && <span className="cf-muted">{l.label}</span>}
                <Badge tone="warning">{l.count}×</Badge>
              </button>
            );
          })}
        </div>
      )}

      {artifacts.length > 0 && (
        <div className="cf-loop-artifacts" role="group" aria-label="Artifacts">
          {artifacts.map((art) => {
            const isSel = selected?.kind === "artifact" && selected.id === art.id;
            return (
              <button
                key={art.id}
                type="button"
                className="cf-loop-artifact"
                aria-expanded={isSel}
                onClick={() => {
                  const next = isSel ? null : { kind: "artifact" as const, id: art.id };
                  setSelected(next);
                  onSelect?.(next ? { artifact: art } : null);
                }}
              >
                <Badge tone="neutral">{art.kind ?? "file"}</Badge>
                <span>{art.title}</span>
              </button>
            );
          })}
        </div>
      )}

      {(activeStep || activeLoop || activeArt) && (
        <div className="cf-loop-detail" role="region" aria-label="Selection detail">
          {activeStep && (
            <>
              <div className="cf-int-head">
                <strong>{activeStep.label}</strong>
                {activeStep.model && <span className="cf-muted">{activeStep.model}</span>}
                {typeof activeStep.time === "number" && <span className="cf-time">{formatTime(activeStep.time)}</span>}
              </div>
              {activeStep.summary && <p>{activeStep.summary}</p>}
              {activeStep.tools && activeStep.tools.length > 0 && (
                <p className="cf-muted">Tools: {activeStep.tools.map((t) => t.name).join(", ")}</p>
              )}
            </>
          )}
          {activeLoop && (
            <>
              <strong>{activeLoop.label ?? `${activeLoop.from} → ${activeLoop.to}`} ({activeLoop.count}×)</strong>
              {activeLoop.reasons && activeLoop.reasons.length > 0 && (
                <ul className="cf-rows">{activeLoop.reasons.map((r, ri) => <li key={ri}>{r}</li>)}</ul>
              )}
            </>
          )}
          {activeArt && (
            <>
              <strong>{activeArt.title}</strong>
              {activeArt.detail && <p className="cf-muted">{activeArt.detail}</p>}
            </>
          )}
        </div>
      )}

      {children && <div className="cf-card-body">{children}</div>}
    </section>
  );
}

export interface MetroStation {
  id: string;
  label: string;
  col: number;
  row: number;
  labelSide?: "below" | "above" | "left" | "right";
  status?: "waiting" | "failed";
  detail?: string;
  tools?: string[];
  duration?: number;
}

export interface MetroLine {
  id: string;
  name: string;
  stations: string[];
  at?: string;
  status?: "running" | "done" | "idle";
  color?: string;
  model?: string;
  logo?: ReactNode;
}

export interface AgentMetroMapProps {
  stations: MetroStation[];
  lines: MetroLine[];
  onApprove?: (station: MetroStation) => void;
  onReject?: (station: MetroStation) => void;
  onSelect?: (selection: { station: MetroStation } | { line: MetroLine } | null) => void;
  title?: string;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const METRO_PALETTE = ["var(--cf-accent)", "#7c3aed", "#0d9488", "#d97706", "#ec4899"];

/** Multi-agent orchestration rendered as a metro map with lines, interchanges, and trains. */
export function AgentMetroMap({
  stations,
  lines,
  onApprove,
  onReject,
  onSelect,
  title = "Agent metro map",
  headingLevel = 3,
  className,
}: AgentMetroMapProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  const [selected, setSelected] = useState<{ kind: "station"; id: string } | { kind: "line"; id: string } | null>(null);
  const [hoveredLineId, setHoveredLineId] = useState<string | null>(null);
  const approveRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const stationMap = useMemo(() => new Map(stations.map((s) => [s.id, s])), [stations]);
  const maxCol = Math.max(1, ...stations.map((s) => s.col));
  const maxRow = Math.max(1, ...stations.map((s) => s.row));
  const width = (maxCol + 1) * 120 + 60;
  const height = (maxRow + 1) * 84 + 40;
  const ptOf = (st: MetroStation) => ({ x: 60 + st.col * 120, y: 44 + st.row * 84 });

  const activeStation = selected?.kind === "station" ? stationMap.get(selected.id) ?? null : null;
  const activeLine = selected?.kind === "line" ? lines.find((l) => l.id === selected.id) ?? null : null;

  useEffect(() => {
    if (activeStation?.status === "waiting" && onApprove) approveRef.current?.focus();
    else if (selected) closeRef.current?.focus();
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section
      className={cx("cf-card cf-metro", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && selected) {
          e.preventDefault();
          setSelected(null);
          onSelect?.(null);
        }
      }}
    >
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{title}</Heading>
        <div className="cf-metro-legend" role="group" aria-label="Agent lines">
          {lines.map((line, li) => {
            const color = line.color ?? METRO_PALETTE[li % METRO_PALETTE.length]!;
            const trainIdx = line.at ? line.stations.indexOf(line.at) : -1;
            const atStation = line.at ? stationMap.get(line.at)?.label ?? line.at : undefined;
            return (
              <button
                key={line.id}
                type="button"
                className="cf-metro-line-chip"
                aria-expanded={selected?.kind === "line" && selected.id === line.id}
                aria-label={`${line.name} line${line.model ? `, ${line.model}` : ""}${atStation ? ` – at ${atStation}` : ""}, ${Math.max(0, trainIdx + 1)} of ${line.stations.length} stations`}
                onMouseEnter={() => setHoveredLineId(line.id)}
                onMouseLeave={() => setHoveredLineId(null)}
                onClick={() => {
                  const same = selected?.kind === "line" && selected.id === line.id;
                  const next = same ? null : { kind: "line" as const, id: line.id };
                  setSelected(next);
                  onSelect?.(next ? { line } : null);
                }}
              >
                <span className="cf-dot" style={{ background: color }} aria-hidden="true" />
                {line.logo && <span aria-hidden="true">{line.logo}</span>}
                <span>{line.name}</span>
              </button>
            );
          })}
        </div>
      </header>

      {stations.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No stations" /></div>
      ) : (
        <div className="cf-metro-map" style={{ aspectRatio: `${width} / ${height}` }}>
          <svg viewBox={`0 0 ${width} ${height}`} className="cf-metro-svg" aria-hidden="true">
            {lines.map((line, li) => {
              const color = line.color ?? METRO_PALETTE[li % METRO_PALETTE.length]!;
              const validStops = line.stations.map((id) => stationMap.get(id)).filter((s): s is MetroStation => Boolean(s));
              if (validStops.length < 2) return null;
              const atIdx = line.status === "done" ? validStops.length - 1 : line.status === "idle" ? -1 : validStops.findIndex((s) => s.id === line.at);
              const pts = validStops.map(ptOf);
              const fullD = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
              const donePts = atIdx >= 0 ? pts.slice(0, atIdx + 1) : [];
              const doneD = donePts.length >= 2 ? donePts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ") : "";
              const offset = (li - (lines.length - 1) / 2) * 3;
              const dim = hoveredLineId !== null && hoveredLineId !== line.id;
              return (
                <g key={line.id} transform={`translate(0, ${offset})`} opacity={dim ? 0.25 : 1}>
                  <path d={fullD} fill="none" stroke={color} strokeWidth={3.5} strokeOpacity={0.25} strokeLinecap="round" strokeLinejoin="round" />
                  {doneD && <path d={doneD} fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />}
                  {line.status !== "idle" && atIdx >= 0 && pts[atIdx] && (
                    <circle cx={pts[atIdx]!.x} cy={pts[atIdx]!.y} r={6} fill={color} stroke="var(--cf-surface)" strokeWidth={2} />
                  )}
                </g>
              );
            })}
          </svg>

          {stations.map((st) => {
            const pt = ptOf(st);
            const serving = lines.filter((l) => l.stations.includes(st.id));
            const isInterchange = serving.length > 1;
            const hasTrain = lines.some((l) => l.at === st.id && l.status !== "idle");
            return (
              <button
                key={st.id}
                type="button"
                className="cf-metro-station"
                data-status={st.status}
                data-interchange={isInterchange || undefined}
                data-train={hasTrain || undefined}
                aria-expanded={selected?.kind === "station" && selected.id === st.id}
                aria-label={`${st.label}${isInterchange ? " – interchange" : ""}, ${serving.map((l) => l.name).join(" and ")} lines${hasTrain ? ", a train is here" : ""}${st.status ? `, ${st.status}` : ""}`}
                style={{ left: `${(pt.x / width) * 100}%`, top: `${(pt.y / height) * 100}%` }}
                onClick={() => {
                  const same = selected?.kind === "station" && selected.id === st.id;
                  const next = same ? null : { kind: "station" as const, id: st.id };
                  setSelected(next);
                  onSelect?.(next ? { station: st } : null);
                }}
              >
                <span className="cf-metro-dot" aria-hidden="true" />
                <span className="cf-metro-label" data-side={st.labelSide ?? "below"}>{st.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {(activeStation || activeLine) && (
        <div className="cf-metro-card" role="region" aria-label={activeStation ? activeStation.label : activeLine!.name}>
          {activeStation && (
            <>
              <div className="cf-int-head">
                <strong>{activeStation.label}</strong>
                {activeStation.status && (
                  <Badge tone={activeStation.status === "failed" ? "danger" : "warning"}>
                    {activeStation.status === "waiting" ? "Needs approval" : "Failed"}
                  </Badge>
                )}
                {activeStation.duration !== undefined && <span className="cf-time">{formatDuration(activeStation.duration)}</span>}
              </div>
              {activeStation.detail && <p className="cf-muted">{activeStation.detail}</p>}
              {activeStation.tools && activeStation.tools.length > 0 && (
                <p className="cf-muted">Tools: {activeStation.tools.join(", ")}</p>
              )}
              <div className="cf-lanes-actions">
                {activeStation.status === "waiting" && onApprove && (
                  <Button
                    ref={approveRef}
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      onApprove(activeStation);
                      setSelected(null);
                      onSelect?.(null);
                    }}
                  >
                    Approve
                  </Button>
                )}
                {activeStation.status === "waiting" && onReject && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      onReject(activeStation);
                      setSelected(null);
                      onSelect?.(null);
                    }}
                  >
                    Reject
                  </Button>
                )}
                <Button ref={closeRef} size="sm" variant="ghost" onClick={() => { setSelected(null); onSelect?.(null); }}>Close</Button>
              </div>
            </>
          )}
          {activeLine && (
            <>
              <div className="cf-int-head">
                <strong>{activeLine.name}</strong>
                {activeLine.model && <span className="cf-muted">{activeLine.model}</span>}
              </div>
              <ol className="cf-rows">
                {activeLine.stations.map((sid) => (
                  <li key={sid} className="cf-row-compact">
                    <span>{stationMap.get(sid)?.label ?? sid}</span>
                    {activeLine.at === sid && <Badge tone="accent">Train here</Badge>}
                  </li>
                ))}
              </ol>
              <Button ref={closeRef} size="sm" variant="ghost" onClick={() => { setSelected(null); onSelect?.(null); }}>Close</Button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export interface PetriPlace {
  id: string;
  label: string;
  col: number;
  row: number;
  tokens?: number;
  kind?: "normal" | "end";
}

export interface PetriTransition {
  id: string;
  label: string;
  col: number;
  row: number;
  inputs: string[];
  outputs: string[];
  agent?: { id?: string; name: string; color?: string };
  person?: { name: string; photo?: ReactNode };
}

export interface PetriNetProps {
  name?: string;
  places: PetriPlace[];
  transitions: PetriTransition[];
  run?: (string | string[])[];
  loop?: boolean;
  pace?: number;
  onFire?: (transitionId: string) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Petri net diagram showing token synchronization, parallel transitions, and human approval gates. */
export function PetriNet({
  name = "Petri net",
  places,
  transitions,
  run,
  loop = true,
  pace = 650,
  onFire,
  headingLevel = 3,
  className,
}: PetriNetProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const initialTokens = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of places) map[p.id] = p.tokens ?? 0;
    return map;
  }, [places]);

  const [tokens, setTokens] = useState<Record<string, number>>(initialTokens);
  const [paused, setPaused] = useState(false);
  const [runStep, setRunStep] = useState(0);
  const [firedIds, setFiredIds] = useState<Set<string>>(new Set());
  const [openTransId, setOpenTransId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    setTokens(initialTokens);
    setRunStep(0);
    setFiredIds(new Set());
  }, [initialTokens]);

  const canFire = (t: PetriTransition, tok: Record<string, number>) =>
    t.inputs.every((pid) => (tok[pid] ?? 0) > 0);

  const fireTransition = (t: PetriTransition) => {
    setTokens((prev) => {
      if (!canFire(t, prev)) return prev;
      const next = { ...prev };
      for (const pid of t.inputs) next[pid] = Math.max(0, (next[pid] ?? 0) - 1);
      for (const pid of t.outputs) next[pid] = (next[pid] ?? 0) + 1;
      return next;
    });
    setFiredIds((prev) => new Set([...prev, t.id]));
    setAnnouncement(`${t.label} fired`);
    onFire?.(t.id);
  };

  useEffect(() => {
    if (!run || run.length === 0 || paused) return;
    if (runStep >= run.length) {
      if (!loop) return;
      const resetTimer = setTimeout(() => {
        setTokens(initialTokens);
        setRunStep(0);
        setFiredIds(new Set());
      }, pace * 2);
      return () => clearTimeout(resetTimer);
    }
    const timer = setTimeout(() => {
      const entry = run[runStep]!;
      const ids = Array.isArray(entry) ? entry : [entry];
      for (const id of ids) {
        const tr = transitions.find((t) => t.id === id);
        if (tr) fireTransition(tr);
      }
      setRunStep((s) => s + 1);
    }, pace);
    return () => clearTimeout(timer);
  }, [run, runStep, paused, loop, pace, initialTokens]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetNet = () => {
    setTokens(initialTokens);
    setRunStep(0);
    setFiredIds(new Set());
    setAnnouncement("Reset net");
  };

  const maxCol = Math.max(1, ...places.map((p) => p.col), ...transitions.map((t) => t.col));
  const maxRow = Math.max(1, ...places.map((p) => p.row), ...transitions.map((t) => t.row));
  const width = (maxCol + 1) * 140 + 60;
  const height = (maxRow + 1) * 100 + 40;
  const ptOf = (col: number, row: number) => ({ x: 60 + col * 140, y: 50 + row * 100 });
  const placeMap = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  const openTrans = transitions.find((t) => t.id === openTransId) ?? null;

  return (
    <section
      className={cx("cf-card cf-petri", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && openTransId) {
          e.preventDefault();
          setOpenTransId(null);
        }
      }}
    >
      <header className="cf-card-head">
        <Heading id={titleId} className="cf-card-title">{name}</Heading>
        {run && run.length > 0 && (
          <div className="cf-int-head">
            <Button size="sm" variant="secondary" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
              {paused ? "Resume" : "Pause"}
            </Button>
            <Button size="sm" variant="ghost" onClick={resetNet}>Reset</Button>
          </div>
        )}
      </header>

      <div className="cf-petri-scroll">
        <div className="cf-petri-canvas" style={{ minWidth: width, height }}>
          <svg viewBox={`0 0 ${width} ${height}`} className="cf-petri-svg" aria-hidden="true">
            {transitions.map((t) => {
              const tp = ptOf(t.col, t.row);
              return (
                <g key={t.id}>
                  {t.inputs.map((pid) => {
                    const p = placeMap.get(pid);
                    if (!p) return null;
                    const pp = ptOf(p.col, p.row);
                    return <line key={`${pid}->${t.id}`} x1={pp.x} y1={pp.y} x2={tp.x} y2={tp.y} className="cf-petri-arc" data-ready={(tokens[pid] ?? 0) > 0 || undefined} />;
                  })}
                  {t.outputs.map((pid) => {
                    const p = placeMap.get(pid);
                    if (!p) return null;
                    const pp = ptOf(p.col, p.row);
                    return <line key={`${t.id}->${pid}`} x1={tp.x} y1={tp.y} x2={pp.x} y2={pp.y} className="cf-petri-arc" />;
                  })}
                </g>
              );
            })}
          </svg>

          {places.map((p) => {
            const pt = ptOf(p.col, p.row);
            const count = tokens[p.id] ?? 0;
            return (
              <div
                key={p.id}
                className="cf-petri-place"
                data-kind={p.kind ?? "normal"}
                data-has-token={count > 0 || undefined}
                title={`${p.label}: ${count} ${count === 1 ? "token" : "tokens"}`}
                style={{ left: `${(pt.x / width) * 100}%`, top: `${(pt.y / height) * 100}%` }}
              >
                {p.kind === "end" && count > 0 ? (
                  <CheckIcon />
                ) : (
                  <span className="cf-petri-tokens" aria-hidden="true">
                    {Array.from({ length: Math.min(4, count) }, (_, i) => <span key={i} className="cf-petri-token" />)}
                  </span>
                )}
                <span className="cf-petri-place-label">{p.label}</span>
              </div>
            );
          })}

          {transitions.map((t) => {
            const pt = ptOf(t.col, t.row);
            const ready = canFire(t, tokens);
            const readyInputs = t.inputs.filter((pid) => (tokens[pid] ?? 0) > 0).length;
            const fired = firedIds.has(t.id);
            const who = t.person ? t.person.name : t.agent?.name ?? "System";
            const stateWord = t.person && ready ? "waiting for approval" : ready ? "can fire" : fired ? "fired" : "waiting for inputs";
            return (
              <button
                key={t.id}
                type="button"
                className="cf-petri-trans"
                data-ready={ready || undefined}
                data-approval={(t.person && ready) || undefined}
                data-fired={fired || undefined}
                aria-expanded={openTransId === t.id}
                aria-label={`${t.label}, ${who}, ${stateWord}, ${readyInputs} of ${t.inputs.length} inputs`}
                style={{ left: `${(pt.x / width) * 100}%`, top: `${(pt.y / height) * 100}%` }}
                onClick={() => setOpenTransId(openTransId === t.id ? null : t.id)}
              >
                <span className="cf-petri-trans-who">
                  {t.person ? (t.person.photo ?? <Avatar name={t.person.name} kind="person" size={18} decorative />) : t.agent ? <Avatar name={t.agent.name} kind="agent" size={18} decorative /> : null}
                  <span>{who}</span>
                </span>
                <strong>{t.label}</strong>
                <span className="cf-time">{readyInputs}/{t.inputs.length} inputs</span>
              </button>
            );
          })}
        </div>
      </div>

      {openTrans && (
        <div className="cf-petri-card" role="region" aria-label={openTrans.label}>
          <div className="cf-int-head">
            <strong>{openTrans.label}</strong>
            <span className="cf-muted">Needs: {openTrans.inputs.map((id) => placeMap.get(id)?.label ?? id).join(", ")}</span>
            <span className="cf-muted">Gives: {openTrans.outputs.map((id) => placeMap.get(id)?.label ?? id).join(", ")}</span>
          </div>
          <div className="cf-lanes-actions">
            {canFire(openTrans, tokens) && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  fireTransition(openTrans);
                  setOpenTransId(null);
                }}
              >
                {openTrans.person ? "Approve" : "Fire"}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setOpenTransId(null)}>Close</Button>
          </div>
        </div>
      )}

      <span role="status" aria-live="polite" className="cf-sr-only">{announcement}</span>
    </section>
  );
}

export interface CaseStage {
  id: string;
  label: string;
}

export interface CaseItem {
  id: string;
  label: string;
  at?: number;
}

export interface CaseTask {
  id: string;
  stage: string;
  label: string;
  kind: "agent" | "person" | "tool";
  by: string;
  agentId?: string;
  color?: string;
  photo?: ReactNode;
  logo?: ReactNode;
  entry?: string[];
  optional?: boolean;
  takes?: number;
}

export interface CaseMilestone {
  id: string;
  stage: string;
  label: string;
  entry?: string[];
}

export interface CaseFile {
  id: string;
  name: string;
  detail?: string;
  color?: string;
  stages: CaseStage[];
  items?: CaseItem[];
  tasks: CaseTask[];
  milestones?: CaseMilestone[];
  planned?: string[];
}

export interface CaseModelProps {
  cases?: CaseFile[];
  defaultCase?: string;
  onCaseChange?: (caseId: string) => void;
  name?: string;
  detail?: string;
  stages?: CaseStage[];
  items?: CaseItem[];
  tasks?: CaseTask[];
  milestones?: CaseMilestone[];
  planned?: string[];
  autoApprove?: boolean;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** CMMN-style adaptive case plan with stages, case file items, discretionary tasks, and milestones. */
export function CaseModel({
  cases,
  defaultCase,
  onCaseChange,
  name = "Case plan",
  detail,
  stages = [],
  items = [],
  tasks = [],
  milestones = [],
  planned: initialPlanned = [],
  autoApprove = false,
  headingLevel = 3,
  className,
}: CaseModelProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;

  const caseList = useMemo<CaseFile[]>(() => {
    if (cases && cases.length > 0) return cases;
    return [{ id: "default", name, detail, stages, items, tasks, milestones, planned: initialPlanned }];
  }, [cases, name, detail, stages, items, tasks, milestones, initialPlanned]);

  const [activeCaseId, setActiveCaseId] = useState(defaultCase ?? caseList[0]!.id);
  const currentCase = caseList.find((c) => c.id === activeCaseId) ?? caseList[0]!;

  const [elapsedMs, setElapsedMs] = useState(0);
  const [paused, setPaused] = useState(false);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [plannedIds, setPlannedIds] = useState<Set<string>>(new Set(currentCase.planned ?? []));
  const [openId, setOpenId] = useState<string | null>(null);
  const [liveMsg, setLiveMsg] = useState("");

  useEffect(() => {
    setElapsedMs(0);
    setCompletedIds(new Set());
    setPlannedIds(new Set(currentCase.planned ?? []));
    setOpenId(null);
  }, [currentCase.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const itemsIn = useMemo(() => {
    const set = new Set<string>();
    for (const it of currentCase.items ?? []) {
      if ((it.at ?? 0) <= elapsedMs) set.add(it.id);
    }
    return set;
  }, [currentCase.items, elapsedMs]);

  const isSatisfied = (entry?: string[]) =>
    !entry || entry.every((eid) => itemsIn.has(eid) || completedIds.has(eid));

  const reachedMilestones = useMemo(() => {
    const set = new Set<string>();
    for (const m of currentCase.milestones ?? []) {
      if (isSatisfied(m.entry)) set.add(m.id);
    }
    return set;
  }, [currentCase.milestones, itemsIn, completedIds]); // eslint-disable-line react-hooks/exhaustive-deps

  const isSatisfiedFull = (entry?: string[]) =>
    !entry || entry.every((eid) => itemsIn.has(eid) || completedIds.has(eid) || reachedMilestones.has(eid));

  useEffect(() => {
    if (paused || openId !== null) return;
    const id = setInterval(() => {
      setElapsedMs((ms) => ms + 300);
    }, 300);
    return () => clearInterval(id);
  }, [paused, openId]);

  useEffect(() => {
    if (paused || openId !== null) return;
    for (const t of currentCase.tasks) {
      if (completedIds.has(t.id)) continue;
      if (t.optional && !plannedIds.has(t.id)) continue;
      if (!isSatisfiedFull(t.entry)) continue;
      if (t.kind === "person" && !autoApprove) continue;
      const takes = t.takes ?? 600;
      if (elapsedMs >= takes) {
        setCompletedIds((prev) => new Set([...prev, t.id]));
        setLiveMsg(`${t.label} completed`);
      }
    }
  }, [elapsedMs, paused, openId, currentCase.tasks, plannedIds, autoApprove]); // eslint-disable-line react-hooks/exhaustive-deps

  const restartCase = () => {
    setElapsedMs(0);
    setCompletedIds(new Set());
    setPlannedIds(new Set(currentCase.planned ?? []));
    setLiveMsg("Case restarted");
  };

  const openTask = currentCase.tasks.find((t) => t.id === openId) ?? null;
  const openMilestone = currentCase.milestones?.find((m) => m.id === openId) ?? null;

  return (
    <section
      className={cx("cf-card cf-case", className)}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && openId) {
          e.preventDefault();
          setOpenId(null);
        }
      }}
    >
      <header className="cf-card-head">
        <div className="cf-int-head">
          <Heading id={titleId} className="cf-card-title">{currentCase.name}</Heading>
          {currentCase.detail && <span className="cf-muted">{currentCase.detail}</span>}
        </div>
        <div className="cf-int-head">
          <Button size="sm" variant="secondary" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
            {paused ? "Resume" : "Pause"}
          </Button>
          <Button size="sm" variant="ghost" onClick={restartCase}>Restart</Button>
        </div>
      </header>

      {caseList.length > 1 && (
        <div role="tablist" aria-label="Cases" className="cf-case-tabs">
          {caseList.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={c.id === currentCase.id}
              tabIndex={c.id === currentCase.id ? 0 : -1}
              className="cf-case-tab"
              title={c.detail}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  const next = caseList[(idx + 1) % caseList.length]!;
                  setActiveCaseId(next.id);
                  onCaseChange?.(next.id);
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  const prev = caseList[(idx - 1 + caseList.length) % caseList.length]!;
                  setActiveCaseId(prev.id);
                  onCaseChange?.(prev.id);
                } else if (e.key === "Home") {
                  e.preventDefault();
                  setActiveCaseId(caseList[0]!.id);
                  onCaseChange?.(caseList[0]!.id);
                } else if (e.key === "End") {
                  e.preventDefault();
                  const last = caseList[caseList.length - 1]!;
                  setActiveCaseId(last.id);
                  onCaseChange?.(last.id);
                }
              }}
              onClick={() => {
                setActiveCaseId(c.id);
                onCaseChange?.(c.id);
              }}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {currentCase.items && currentCase.items.length > 0 && (
        <ul className="cf-case-files" aria-label="Case file">
          {currentCase.items.map((it) => {
            const arrived = itemsIn.has(it.id);
            return (
              <li key={it.id} className="cf-case-file" data-arrived={arrived || undefined}>
                <span>{it.label}</span>
                <Badge tone={arrived ? "success" : "neutral"}>{arrived ? "In" : "Pending"}</Badge>
              </li>
            );
          })}
        </ul>
      )}

      {currentCase.stages.length === 0 ? (
        <div className="cf-card-body"><EmptyState title="No stages" /></div>
      ) : (
        <div className="cf-case-stages">
          {currentCase.stages.map((st) => {
            const stTasks = currentCase.tasks.filter((t) => t.stage === st.id);
            const stMilestones = (currentCase.milestones ?? []).filter((m) => m.stage === st.id);
            return (
              <div key={st.id} className="cf-case-stage">
                <h4 className="cf-case-stage-title">{st.label}</h4>
                <div className="cf-case-tasks">
                  {stTasks.map((t) => {
                    const done = completedIds.has(t.id);
                    const planned = !t.optional || plannedIds.has(t.id);
                    const ready = planned && isSatisfiedFull(t.entry);
                    const state = done ? "done" : ready ? (t.kind === "person" ? "waiting" : "running") : "pending";
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className="cf-case-task"
                        data-state={state}
                        data-optional={t.optional || undefined}
                        aria-expanded={openId === t.id}
                        aria-label={`${t.label}, by ${t.by}, ${state}${t.optional ? ", optional" : ""}`}
                        onClick={() => setOpenId(openId === t.id ? null : t.id)}
                      >
                        <span className="cf-case-task-top">
                          <strong>{t.label}</strong>
                          {t.optional && !plannedIds.has(t.id) && <Badge tone="neutral">Optional</Badge>}
                        </span>
                        <span className="cf-case-task-by">
                          {t.photo ?? t.logo ?? <Avatar name={t.by} kind={t.kind === "person" ? "person" : "agent"} size={18} decorative />}
                          <span className="cf-muted">{t.by}</span>
                          <Badge tone={state === "done" ? "success" : state === "waiting" ? "warning" : state === "running" ? "accent" : "neutral"}>
                            {state === "waiting" ? "Needs approval" : state}
                          </Badge>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {stMilestones.length > 0 && (
                  <div className="cf-case-milestones">
                    {stMilestones.map((m) => {
                      const reached = reachedMilestones.has(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          className="cf-case-milestone"
                          data-reached={reached || undefined}
                          aria-expanded={openId === m.id}
                          aria-label={`${m.label}, ${reached ? "reached" : "not reached"}`}
                          onClick={() => setOpenId(openId === m.id ? null : m.id)}
                        >
                          {reached && <CheckIcon />}
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {(openTask || openMilestone) && (
        <div className="cf-case-detail" role="region" aria-label={openTask ? openTask.label : openMilestone!.label}>
          {openTask && (
            <>
              <div className="cf-int-head">
                <strong>{openTask.label}</strong>
                <span className="cf-muted">Stage: {currentCase.stages.find((s) => s.id === openTask.stage)?.label ?? openTask.stage}</span>
              </div>
              {openTask.entry && openTask.entry.length > 0 && (
                <p className="cf-muted">Waits for: {openTask.entry.join(", ")}</p>
              )}
              <div className="cf-lanes-actions">
                {openTask.optional && !plannedIds.has(openTask.id) && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setPlannedIds((prev) => new Set([...prev, openTask.id]));
                      setLiveMsg(`Planned ${openTask.label}`);
                    }}
                  >
                    Plan task
                  </Button>
                )}
                {openTask.kind === "person" && !completedIds.has(openTask.id) && isSatisfiedFull(openTask.entry) && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setCompletedIds((prev) => new Set([...prev, openTask.id]));
                      setLiveMsg(`${openTask.label} approved`);
                      setOpenId(null);
                    }}
                  >
                    Approve
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setOpenId(null)}>Close</Button>
              </div>
            </>
          )}
          {openMilestone && (
            <>
              <strong>{openMilestone.label}</strong>
              <p className="cf-muted">{reachedMilestones.has(openMilestone.id) ? "Milestone reached" : "Waiting for entry criteria"}</p>
              <Button size="sm" variant="ghost" onClick={() => setOpenId(null)}>Close</Button>
            </>
          )}
        </div>
      )}

      <span role="status" aria-live="polite" className="cf-sr-only">{liveMsg}</span>
    </section>
  );
}
