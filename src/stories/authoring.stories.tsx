import { useState } from "react";
import {
  ChangeSummary, CodeBlock, CommentThread, EmailComposer, InlineDiff, MessageActions, NotificationStack, ProgressTracker,
  ProjectCard, PromptLibrary, ReasoningSummary, ResponseStream, SetupGuide, SmartRecommendation, ThinkingIndicator,
  TipsPanel, VoiceSession, WritingAssistant, type DiffSegment,
} from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Feedback & Authoring" };

export const FeedbackCards = () => {
  const [notices, setNotices] = useState([
    { id: "1", title: "Monthly close finished", body: "142 invoices reconciled.", tone: "success" as const, time: "2m ago", actionLabel: "View" },
    { id: "2", title: "Exchange rate missing", body: "SEK invoice waiting on rate.", tone: "warning" as const, time: "14m ago" },
  ]);
  const [steps, setSteps] = useState([
    { id: "a", label: "Connect mailbox", done: true },
    { id: "b", label: "Set approval limit", done: false, detail: "Required before auto-paying." },
  ]);
  return (
    <Stack width={540}>
      <NotificationStack items={notices} onDismiss={(id) => setNotices(notices.filter((n) => n.id !== id))} onDismissAll={() => setNotices([])} />
      <ProgressTracker steps={steps} onToggle={(id, done) => setSteps(steps.map((s) => (s.id === id ? { ...s, done } : s)))} />
      <SetupGuide
        groups={[
          { id: "g1", title: "Core setup", tasks: [{ id: "t1", label: "Invite finance lead", done: true }, { id: "t2", label: "Upload policy PDF", done: false, actionLabel: "Upload", onAction: () => {} }] },
        ]}
      />
      <TipsPanel
        tips={[
          { id: "1", title: "Cap spend per supplier", description: "Ask for review above €500.", actionLabel: "Set cap", onAction: () => {} },
          { id: "2", title: "Keyboard triage", description: "Use J and K in Review Center." },
        ]}
      />
      <ChangeSummary
        items={[
          { id: "1", label: "Approval turnaround", before: "18m", after: "6m", delta: "-67%", tone: "success" },
          { id: "2", label: "Escalations", before: "12", after: "15", delta: "+3", tone: "warning" },
        ]}
      />
      <SmartRecommendation
        title="Auto-approve small postage bills"
        reason="19 of the last 20 postage invoices under €30 were approved without edits."
        options={[
          { id: "a", label: "Auto-approve under €30", detail: "Saves ~40 reviews per month", confidence: 0.92 },
          { id: "b", label: "Keep manual review", confidence: 0.41 },
        ]}
        onApply={() => {}}
        onUndo={() => {}}
      />
      <ProjectCard
        title="Q4 Vendor Audit"
        summary="Cross-checking 24 supplier contracts"
        status={{ label: "On track", tone: "success" }}
        defaultOpen
        subtasks={[
          { id: "1", title: "Extract payment terms", done: true, assignee: "Intake" },
          { id: "2", title: "Flag auto-renewals", done: false, assignee: "Mira" },
        ]}
      />
    </Stack>
  );
};
FeedbackCards.storyName = "Notices, Onboarding & Recommendations";

export const ChatAuthoring = () => {
  const [rating, setRating] = useState<"up" | "down" | null>(null);
  const [streamStatus, setStreamStatus] = useState<"streaming" | "paused" | "done" | "stopped" | "failed">("streaming");
  const [queued, setQueued] = useState<string[]>(["Keep the summary under 3 bullets"]);
  return (
    <Stack width={560}>
      <CodeBlock
        filename="reconcile.ts"
        highlightLines={[2]}
        code={`export function netAmount(gross: number, taxRate: number) {\n  return Math.round((gross / (1 + taxRate)) * 100) / 100;\n}`}
      />
      <ThinkingIndicator
        label="Checking invoice ledger"
        elapsedMs={4200}
        expanded
        phases={[
          { id: "1", label: "Fetched 14 invoices", status: "done" },
          { id: "2", label: "Comparing tax codes", status: "running", detail: "3 left" },
        ]}
        sources={[{ title: "VAT Policy 2026" }, { title: "November Close" }]}
      />
      <ReasoningSummary durationMs={6400} stepsCount={4} models={[{ name: "Coface Fast", share: "70%" }, { name: "Coface Deep", share: "30%" }]} sources={[{ title: "Ledger DB", count: 14 }]} />
      <MessageActions rating={rating} onRate={setRating} onCopy={() => {}} onRegenerate={() => {}} onSpeakToggle={() => {}} />
      <ResponseStream
        status={streamStatus}
        text="Reconciled 14 invoices across 3 suppliers. Total variance is €0.00."
        queuedNotes={queued}
        onPause={() => setStreamStatus("paused")}
        onResume={() => setStreamStatus("streaming")}
        onStop={() => setStreamStatus("stopped")}
        onRetry={() => setStreamStatus("streaming")}
        onQueue={(note) => setQueued([...queued, note])}
      />
    </Stack>
  );
};
ChatAuthoring.storyName = "Code, Thinking & Stream";

export const EditingAndVoice = () => {
  const [comments, setComments] = useState([
    { id: "c1", author: "Mira", time: "10:14", text: "Check the Swedish VAT rate on line 4.", replies: [{ id: "r1", author: "Bot", time: "10:15", text: "Verified at 25%." }] },
  ]);
  const [segments, setSegments] = useState<DiffSegment[]>([
    { kind: "same", text: "Please remit payment " },
    { kind: "edit", id: "e1", before: "at your earliest convenience", after: "within 14 days", status: "pending" },
    { kind: "same", text: " to the account listed below." },
  ]);
  return (
    <Stack width={560}>
      <CommentThread
        comments={comments}
        onResolveToggle={(id, resolved) => setComments(comments.map((c) => (c.id === id ? { ...c, resolved } : c)))}
        onNewComment={(text) => setComments([...comments, { id: String(Date.now()), author: "You", time: "Now", text, replies: [] }])}
      />
      <InlineDiff
        segments={segments}
        onDecide={(id, decision) => setSegments(segments.map((s) => (s.kind === "edit" && s.id === id ? { ...s, status: decision } : s)))}
      />
      <PromptLibrary
        prompts={[
          { id: "p1", title: "Supplier follow-up", category: "Finance", body: "Ask {{supplier}} for invoice {{number}}.", versions: [{ id: "v1", label: "v1", body: "Ask {{supplier}} for {{number}}." }, { id: "v2", label: "v2", body: "Politely ask {{supplier}} to send invoice {{number}}." }] },
          { id: "p2", title: "Variance note", category: "Close", body: "Explain why {{account}} shifted by {{amount}}." },
        ]}
        onUse={() => {}}
      />
      <EmailComposer to="billing@norte.es" subject="Missing PO number" body="Hi {{contact}}, could you confirm the PO number for INV-402?" variables={{ contact: "Ana" }} onSend={() => {}} />
      <WritingAssistant
        text="We are writing to inform you that the shipment has arrived."
        suggestions={[{ id: "w1", label: "Concise", excerpt: "We are writing to inform you that", replacement: "Good news:" }]}
        onApply={() => {}}
      />
      <VoiceSession
        agent="Support voice agent"
        status="listening"
        durationMs={42_000}
        latencyMs={210}
        transcript={[{ id: "1", speaker: "Caller", text: "Can we switch delivery to Tuesday?" }]}
        onToggleMute={() => {}}
        onEnd={() => {}}
      />
    </Stack>
  );
};
EditingAndVoice.storyName = "Comments, Diffs, Mail & Voice";
