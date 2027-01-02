import { CommentsPanel, type PanelComment } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Comments Panel" };

const now = Date.now();
const initialComments: PanelComment[] = [
  {
    id: "c1",
    author: { name: "Ana Lindqvist", role: "Underwriter" },
    text: "/edit Tighten the renewal clause to mention the 30-day notice window.",
    createdAt: now - 4 * 60_000,
  },
  {
    id: "c2",
    author: { name: "Renewal agent", kind: "agent" },
    text: "Cross-checked against the 2025 master agreement; section 4.2 already sets a 30-day window.",
    createdAt: now - 19 * 60_000,
  },
  {
    id: "c3",
    author: { name: "Tom Becker", role: "Legal" },
    text: "Looks good once the notice period is stated plainly.",
    createdAt: now - 2 * 3600_000,
    resolved: true,
  },
];

export const Interactive = () => (
  <Stack width={440}>
    <CommentsPanel
      defaultComments={initialComments}
      currentUser={{ name: "Mina Sato", role: "Reviewer" }}
      onRunEdit={() => new Promise((resolve) => setTimeout(resolve, 700))}
      onClose={() => {}}
    />
  </Stack>
);

export const EditFails = () => (
  <Stack width={440}>
    <CommentsPanel
      defaultComments={initialComments}
      onRunEdit={() => new Promise((_, reject) => setTimeout(() => reject(new Error("offline")), 500))}
    />
  </Stack>
);

export const Empty = () => (
  <Stack width={440}>
    <CommentsPanel defaultComments={[]} />
  </Stack>
);
