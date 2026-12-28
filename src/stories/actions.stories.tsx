import { Button, IconButton, ToggleGroup } from "../index.js";
import { CopyIcon, PlusIcon } from "../lib/icons.js";
import { Row, Stack } from "./frame.js";

export default { title: "Actions" };

export const Buttons = () => (
  <Stack width={640}>
    <Row>
      <Button variant="primary">Deploy agent</Button>
      <Button>Duplicate</Button>
      <Button variant="ghost">Skip</Button>
      <Button variant="danger">Delete run</Button>
    </Row>
    <Row>
      <Button size="sm" icon={<PlusIcon />}>Add source</Button>
      <Button variant="primary" loading>Saving</Button>
      <Button disabled>Unavailable</Button>
    </Row>
  </Stack>
);
Buttons.storyName = "Button";

export const IconButtons = () => (
  <Row>
    <IconButton label="Copy link" icon={<CopyIcon />} />
    <IconButton label="Add" icon={<PlusIcon />} variant="secondary" />
    <IconButton label="Pin" icon={<PlusIcon />} pressed />
    <IconButton label="Add small" icon={<PlusIcon />} size="sm" variant="primary" />
  </Row>
);
IconButtons.storyName = "Icon Button";

const kinds = [
  { value: "llm", label: "Model calls" },
  { value: "tool", label: "Tools" },
  { value: "human", label: "People" },
];
export const Toggles = () => <ToggleGroup aria-label="Event kinds" multiple defaultValue={["llm", "tool"]} options={kinds} />;
Toggles.storyName = "Toggle Group";
