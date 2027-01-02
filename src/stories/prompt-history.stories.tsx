import { useRef, useState } from "react";
import { PromptHistory, type PromptTurn } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Prompt History" };

const initialTurns: PromptTurn[] = [
  { id: "t1", prompt: "Scaffold the policy renewal service", files: ["src/renewal/"], cost: 0.08 },
  { id: "t2", parent: "t1", prompt: "Add a 15-day reminder schedule", files: ["src/renewal/schedule.ts"], cost: 0.11 },
  { id: "t3", parent: "t2", prompt: "Send plain text emails only", status: "stopped", files: ["src/renewal/mailer.ts"], cost: 0.04 },
  { id: "t4", parent: "t1", prompt: "Use a 30-day reminder schedule with PDF attachment", files: ["src/renewal/schedule.ts", "src/renewal/pdf-export.ts"], cost: 0.16 },
  { id: "t5", parent: "t4", prompt: "Add retry tests for flaky SMTP", files: ["src/renewal/schedule.test.ts"], cost: 0.09 },
];

export const Branching = () => {
  const [turns, setTurns] = useState<PromptTurn[]>(initialTurns);
  const [head, setHead] = useState<string>("t5");
  const counter = useRef(6);

  return (
    <Stack width={560}>
      <PromptHistory
        chat="renewal-service"
        turns={turns}
        head={head}
        agent={{ id: "coder-1", name: "Coding agent" }}
        onOpen={(turn) => setHead(turn.id)}
        onEdit={(turn, prompt) => {
          const id = `t${counter.current++}`;
          setTurns((prev) => [
            ...prev,
            { id, parent: turn.parent, prompt, files: turn.files, cost: 0.07 },
          ]);
          setHead(id);
        }}
      />
    </Stack>
  );
};

export const Writing = () => (
  <Stack width={560}>
    <PromptHistory
      chat="credit-rules"
      turns={[
        ...initialTurns.slice(0, 4),
        {
          id: "t6",
          parent: "t4",
          prompt: "Generate contract test suite for Nordhaven webhook payloads",
          status: "writing",
          files: ["src/webhooks/nordhaven.contract.test.ts", "src/webhooks/fixtures/"],
        },
      ]}
      head="t6"
    />
  </Stack>
);

export const DraftPreview = () => (
  <Stack width={560}>
    <PromptHistory
      chat="renewal-service"
      turns={initialTurns}
      head="t5"
      draft={{ id: "t4", text: "Use a 30-day and 7-day reminder cadence with PDF terms" }}
    />
  </Stack>
);

export const Empty = () => (
  <Stack width={560}>
    <PromptHistory chat="new-chat" turns={[]} />
  </Stack>
);
