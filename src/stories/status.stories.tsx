import { useState } from "react";
import { Avatar, AvatarGroup, Badge, Button, EmptyState, Kbd, Skeleton, SkeletonGroup, Spinner } from "../index.js";
import { PlusIcon } from "../lib/icons.js";
import { Row, Stack } from "./frame.js";

export default { title: "Status" };

export const Badges = () => (
  <Row>
    <Badge>Draft</Badge>
    <Badge tone="accent" dot="live">Running</Badge>
    <Badge tone="success" dot>Healthy</Badge>
    <Badge tone="warning" dot>Waiting</Badge>
    <Badge tone="danger" dot>Failed</Badge>
  </Row>
);
Badges.storyName = "Badge";

const people = ["Mira Kovac", "Jonas Weber", "Aiko Tan", "Sam Osei", "Lea Martin", "Noor Aziz"].map((name) => ({ name }));
export const Avatars = () => (
  <Stack>
    <Row>
      <Avatar name="Mira Kovac" size={36} />
      <Avatar name="Finance" kind="workspace" size={36} />
      {["triage", "reviewer", "router", "scribe"].map((name) => <Avatar key={name} name={name} kind="agent" size={36} />)}
    </Row>
    <AvatarGroup aria-label="Reviewers" people={people} />
  </Stack>
);
Avatars.storyName = "Avatar";

export const Keys = () => <Row><Kbd keys="mod+k" /><Kbd keys="shift+enter" /><Kbd keys="esc" /></Row>;
Keys.storyName = "Kbd";

export const Spinners = () => <Row><Spinner label="Loading runs" /><Spinner size={24} /><Row><Spinner /> Syncing</Row></Row>;
Spinners.storyName = "Spinner";

export const Skeletons = () => {
  const [loading, setLoading] = useState(true);
  return (
    <Stack>
      <Button onClick={() => setLoading(!loading)}>Toggle loading</Button>
      <SkeletonGroup loading={loading} fallback={<><Skeleton width="60%" /><Skeleton /><Skeleton shape="box" /></>}>
        The report is ready.
      </SkeletonGroup>
    </Stack>
  );
};
Skeletons.storyName = "Skeleton";

export const Empty = () => (
  <EmptyState icon={<PlusIcon />} title="No agents yet" description="Create one to start automating work." action={<Button variant="primary">New agent</Button>} />
);
Empty.storyName = "Empty State";
