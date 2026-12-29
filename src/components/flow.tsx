"use client";
import { useEffect, useId, useRef, useState } from "react";
import { cx } from "../lib/cx.js";
import { editFlow, type FlowStep } from "../lib/flow.js";
import { ArrowDownIcon, ArrowUpIcon, CloseIcon, PlusIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";
import { Badge } from "./status.js";

export interface FlowEditorProps {
  title?: string;
  /** What starts the flow: "An invoice arrives". */
  trigger: string;
  steps: FlowStep[];
  /** Leave out to show the flow without editing. */
  onChange?: (steps: FlowStep[]) => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** An automation as steps and conditions. It is edited as a nested list, so the keyboard reaches all of it. */
export function FlowEditor({ title = "Automation", trigger, steps, onChange, headingLevel = 3, className }: FlowEditorProps) {
  const [message, setMessage] = useState("");
  const root = useRef<HTMLElement>(null);
  const pending = useRef<string | null>(null);
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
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
    onChange?.(editFlow(steps, step.id, (list) => list.filter((other) => other.id !== step.id)));
  };
  const newStep = (kind: "action" | "condition"): FlowStep => {
    const id = `step-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    pending.current = id;
    return kind === "condition" ? { id, title: "", kind, yes: [], no: [] } : { id, title: "", kind };
  };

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
                  {onChange ? (
                    <>
                      <input
                        data-step={step.id} className="cf-plan-input" value={step.title} placeholder={condition ? "Describe the condition" : "Describe the step"}
                        aria-label={`${condition ? "Condition" : "Step"} ${index + 1} ${place}`}
                        onChange={(event) => onChange(editFlow(steps, step.id, (all) => all.map((other) => (other.id === step.id ? { ...other, title: event.target.value } : other))))}
                      />
                      <span className="cf-plan-tools">
                        <IconButton size="sm" tooltip={false} label={`Move ${name} up`} icon={<ArrowUpIcon />} disabled={index === 0} onClick={() => move(step, -1)} />
                        <IconButton size="sm" tooltip={false} label={`Move ${name} down`} icon={<ArrowDownIcon />} disabled={index === list.length - 1} onClick={() => move(step, 1)} />
                        <IconButton size="sm" tooltip={false} label={`Remove ${name}`} icon={<CloseIcon />} onClick={() => remove(step)} />
                      </span>
                    </>
                  ) : <span>{step.title}</span>}
                </div>
                {condition && <div className="cf-flow-branches">{inner("yes", "Yes")}{inner("no", "No")}</div>}
              </li>
            );
          })}
        </ol>
      )}
      {onChange ? (
        <div role="group" aria-label={`Add ${place}`} className="cf-fold-actions">
          <Button size="sm" variant="ghost" icon={<PlusIcon />} onClick={() => change([...list, newStep("action")])}>Step</Button>
          <Button size="sm" variant="ghost" icon={<PlusIcon />} onClick={() => change([...list, newStep("condition")])}>Condition</Button>
        </div>
      ) : list.length === 0 && <p className="cf-muted">Nothing happens</p>}
    </>
  );

  return (
    <section ref={root} tabIndex={-1} className={cx("cf-card cf-flow", className)} aria-labelledby={titleId}>
      <header className="cf-card-head"><Heading id={titleId} className="cf-card-title">{title}</Heading></header>
      <div className="cf-card-body">
        <div className="cf-flow-step" data-kind="trigger"><span className="cf-muted">When</span><span>{trigger}</span></div>
        {branch(steps, "in the flow", (next) => onChange?.(next))}
      </div>
      <span role="status" className="cf-sr-only">{message}</span>
    </section>
  );
}
