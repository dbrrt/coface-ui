import { useEffect, useRef, useState } from "react";
import {
  RunControls,
  type RunControlsStatus,
  type RunQueuedMessage,
  type RunSteerNote,
} from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Run Controls" };

const FULL_ANSWER =
  "I checked the three overdue invoices for Baltic Timber and compared them against the credit policy. " +
  "Two invoices are within the 15-day grace window, while INV-4092 is 34 days overdue. " +
  "I will prepare a polite second reminder and flag the account for review if unpaid by Friday.";

export const Streaming = () => {
  const [status, setStatus] = useState<RunControlsStatus>("running");
  const [prompt, setPrompt] = useState("Review Baltic Timber overdue invoices and draft follow-up");
  const [chars, setChars] = useState(96);
  const [steers, setSteers] = useState<RunSteerNote[]>([
    { at: 64, text: "Keep the tone calm and mention the grace window." },
  ]);
  const [queue, setQueue] = useState<RunQueuedMessage[]>([
    { id: "q1", text: "Also summarize exposure across the Baltics region." },
  ]);
  const nextQ = useRef(2);

  useEffect(() => {
    if (status !== "running") return;
    if (chars >= FULL_ANSWER.length) {
      setStatus("done");
      return;
    }
    const id = window.setTimeout(() => setChars((c) => Math.min(FULL_ANSWER.length, c + 6)), 180);
    return () => window.clearTimeout(id);
  }, [status, chars]);

  return (
    <Stack width={560}>
      <RunControls
        status={status}
        agent={{ id: "collections-1", name: "Collections agent" }}
        prompt={prompt}
        answer={FULL_ANSWER.slice(0, chars)}
        steers={steers}
        queue={queue}
        context={0.42}
        took={status === "done" ? 18 : undefined}
        onSend={(text) => {
          setPrompt(text);
          setSteers([]);
          setChars(12);
          setStatus("running");
        }}
        onSteer={(text) => setSteers((prev) => [...prev, { at: chars, text }])}
        onQueue={(text) => setQueue((prev) => [...prev, { id: `q-${nextQ.current++}`, text }])}
        onUnqueue={(id) => setQueue((prev) => prev.filter((item) => item.id !== id))}
        onStop={() => setStatus("stopped")}
        onResume={() => setStatus("running")}
        onRetry={() => {
          setChars(12);
          setSteers([]);
          setStatus("running");
        }}
        onDismiss={() => {
          setPrompt("");
          setChars(0);
          setSteers([]);
          setStatus("idle");
        }}
      />
    </Stack>
  );
};

export const Stopped = () => (
  <Stack width={560}>
    <RunControls
      status="stopped"
      agent={{ id: "collections-1", name: "Collections agent" }}
      prompt="Audit all invoices over €10,000"
      answer="Checked 14 invoices across five accounts. Three require manual sign-off before reminders go out."
      queue={[{ id: "q1", text: "Export the list as CSV after finishing" }]}
      context={0.58}
      onSend={() => {}}
      onResume={() => {}}
      onRetry={() => {}}
      onDismiss={() => {}}
      onUnqueue={() => {}}
    />
  </Stack>
);

export const HighContextFailed = () => (
  <Stack width={560}>
    <RunControls
      status="failed"
      agent={{ id: "underwriter-2", name: "Underwriting agent" }}
      prompt="Cross-check 2024 and 2025 filings for Verano Textiles"
      answer="Loaded balance sheets and started reconciling receivables before the upstream document store timed out."
      context={0.86}
      defaultPermission="full"
      onSend={() => {}}
      onRetry={() => {}}
      onDismiss={() => {}}
    />
  </Stack>
);

export const Idle = () => (
  <Stack width={560}>
    <RunControls
      status="idle"
      agent={{ id: "analyst-3", name: "Risk analyst" }}
      defaultMode="chat"
      context={0.12}
      onSend={() => {}}
    />
  </Stack>
);
