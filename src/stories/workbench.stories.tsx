import { useState } from "react";
import {
  AgentWorkbench,
  Button,
  type WorkbenchFile,
  type WorkbenchStep,
  type WorkbenchTool,
} from "../index.js";
import { Row, Stack } from "./frame.js";

export default { title: "Agent Workbench" };

const files: WorkbenchFile[] = [
  {
    id: "f-financials",
    name: "Nordic_FY25_Audited.pdf",
    meta: "1.8 MB",
    details: [
      { label: "Pages", value: "42 pages" },
      { label: "Auditor", value: "KPMG Stockholm" },
    ],
  },
  {
    id: "f-aging",
    name: "AR_Aging_Q1.xlsx",
    meta: "164 KB",
    details: [
      { label: "Rows", value: "1,240 invoices" },
      { label: "Overdue >60d", value: "3.1%" },
    ],
  },
  {
    id: "f-policy",
    name: "Master_Policy_2026.docx",
    meta: "84 KB",
  },
];

const tools: WorkbenchTool[] = [
  {
    id: "t-registry",
    name: "Bolagsverket KYB",
    scope: "Read-only · SE corporate registry",
    last: "Verified directors & active status",
    when: "18s ago",
    details: [
      { label: "Endpoint", value: "kyb.nordics.internal/v2" },
      { label: "Calls", value: "2 requests" },
    ],
  },
  {
    id: "t-ledger",
    name: "Exposure Ledger",
    scope: "Read · Group credit exposure",
    last: "Queried buyer group #SE-4410",
    when: "6s ago",
    details: [
      { label: "Current limit", value: "€800,000" },
      { label: "Utilization", value: "78%" },
    ],
  },
  {
    id: "t-memo",
    name: "Committee Memo",
    scope: "Draft only · Credit portal",
    details: [{ label: "Template", value: "Standard Limit Uplift v4" }],
  },
];

const initialSteps: WorkbenchStep[] = [
  { id: "s1", text: "Verified company registration & directors", at: "t-registry" },
  { id: "s2", text: "Checked current group utilization (€624k / €800k)", at: "t-ledger" },
  { id: "s3", text: "Extracting EBITDA & cash-flow ratios from FY25 PDF", at: "f-financials", running: true },
];

export function LiveWorkbench() {
  const [steps, setSteps] = useState<WorkbenchStep[]>(initialSteps);
  const [reading, setReading] = useState<string | undefined>("f-financials");
  const [done, setDone] = useState(false);

  const advanceToDraft = () => {
    setReading(undefined);
    setDone(false);
    setSteps((prev) => [
      ...prev.map((s) => ({ ...s, running: false })),
      {
        id: `s-${prev.length + 1}`,
        text: "Drafting €1.1M limit recommendation memo",
        at: "t-memo",
        running: true,
      },
    ]);
  };

  const finishRun = () => {
    setReading(undefined);
    setDone(true);
    setSteps((prev) => prev.map((s) => ({ ...s, running: false })));
  };

  return (
    <Stack width={940}>
      <Row>
        <Button size="sm" variant="secondary" onClick={advanceToDraft}>
          Call memo tool
        </Button>
        <Button size="sm" variant="secondary" onClick={finishRun}>
          Mark done
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setSteps(initialSteps);
            setReading("f-financials");
            setDone(false);
          }}
        >
          Reset
        </Button>
      </Row>

      <AgentWorkbench
        title="Active Underwriting Request"
        user={{
          name: " Astrid Lindqvist",
          role: "Senior Account Underwriter",
          message:
            "Review Nordisk Stål's FY25 audited financials and AR aging, check existing group exposure, and draft a credit committee memo for a €1.1M buyer limit.",
        }}
        agent={{
          id: "uw-analyst",
          name: "Underwriting Analyst",
          subtitle: "claude-sonnet-4 · EU Trade Credit",
          details: [
            { label: "Model", value: "claude-sonnet-4" },
            { label: "Policybook", value: "Nordic Industrial 2026" },
          ],
        }}
        files={files}
        tools={tools}
        steps={steps}
        reading={reading}
        done={done}
      />
    </Stack>
  );
}
