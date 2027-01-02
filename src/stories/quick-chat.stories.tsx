import { useEffect, useState } from "react";
import { QuickChat, type QuickChatTurn } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Quick Chat" };

const agent = { id: "deck-writer", name: "Deck writer" };
const files = ["Summary.pdf", "Slides.key", "Figures.csv"];
const steps = ["Reading the report", "Picking the key figures", "Laying out slides"];
const swaps = [
  [{ value: "short" }, { value: "detailed" }],
  [{ value: "deck" }, { value: "memo" }, { value: "table" }],
];

export const Live = () => {
  const [turns, setTurns] = useState<QuickChatTurn[]>([]);
  const turn = turns[turns.length - 1];
  const change = (id: string, next: Partial<QuickChatTurn>) =>
    setTurns((list) => list.map((item) => (item.id === id ? { ...item, ...next } : item)));

  useEffect(() => {
    if (turn?.status !== "running") return;
    const done = turn.steps?.length ?? 0;
    const timer = window.setTimeout(() => {
      if (done < steps.length) {
        change(turn.id, { steps: steps.slice(0, done + 1), result: { label: "Q4 report", files: files.slice(0, done + 1) } });
      } else {
        change(turn.id, { status: "done", label: "Finished", durationMs: Date.now() - turn.startedAt!, answer: "Done. Revenue is on the first page, and the open risks are at the end." });
      }
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [turn]);

  const start = { status: "running", label: "Working on it", steps: [], result: undefined, answer: undefined, acted: false } as const;
  return (
    <Stack width={340}>
      <QuickChat
        agent={agent}
        turns={turns}
        defaultValue="Turn the Q4 report from Drive into a short deck"
        mentions={[{ name: "Drive" }]}
        swaps={swaps}
        models={[{ value: "fast", label: "Fast" }, { value: "careful", label: "Careful" }]}
        action={{ label: "Share", doneLabel: "Shared" }}
        onSend={(message) => setTurns((list) => [...list, { ...start, steps: [], id: String(list.length), message, startedAt: Date.now() }])}
        onNew={() => setTurns([])}
        onSwap={(id, message) => change(id, { ...start, steps: [], message, startedAt: Date.now() })}
        onAction={(id) => change(id, { acted: true })}
        onOpenResult={() => {}}
      />
    </Stack>
  );
};

export const Finished = () => (
  <Stack width={340}>
    <QuickChat
      agent={agent}
      turns={[{ id: "1", message: "Turn the Q4 report into a short deck", status: "done", label: "Finished", durationMs: 42_000, answer: "Done. Revenue is on the first page.", result: { label: "Q4 report", files } }]}
      swaps={swaps}
      onSwap={() => {}}
      onSend={() => {}}
      onNew={() => {}}
      onOpenResult={() => {}}
      action={{ label: "Share", doneLabel: "Shared" }}
    />
  </Stack>
);

export const Failed = () => (
  <Stack width={340}>
    <QuickChat
      agent={agent}
      turns={[{ id: "1", message: "Turn the Q4 report into a short deck", status: "failed", durationMs: 9_000, answer: "The report could not be opened. Check that it is shared, then send the message again." }]}
      onSend={() => {}}
      onNew={() => {}}
    />
  </Stack>
);

export const FieldOnly = () => (
  <Stack width={340}>
    <QuickChat agent={agent} turns={[]} onSend={() => {}} />
  </Stack>
);
