export interface FlowStep {
  id: string;
  title: string;
  /** A condition splits the flow into `yes` and `no`. */
  kind?: "action" | "condition";
  yes?: FlowStep[];
  no?: FlowStep[];
}

/** Changes the list that holds a step, wherever it is nested. */
export function editFlow(steps: FlowStep[], id: string, edit: (list: FlowStep[], index: number) => FlowStep[]): FlowStep[] {
  const index = steps.findIndex((step) => step.id === id);
  if (index >= 0) return edit(steps, index);
  return steps.map((step) =>
    step.kind === "condition" ? { ...step, yes: editFlow(step.yes ?? [], id, edit), no: editFlow(step.no ?? [], id, edit) } : step,
  );
}
