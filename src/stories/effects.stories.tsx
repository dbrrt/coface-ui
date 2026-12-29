import { useState } from "react";
import { Button, Card, ContentSwap, GradientBackdrop, GradientText } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Effects" };

const headline = { margin: 0, padding: "40px 32px 120px", fontSize: 24, fontWeight: 500 } as const;

export const Backdrops = () => (
  <Stack width={640}>
    {(["ember", "violet", "tide"] as const).map((palette) => (
      <GradientBackdrop key={palette} palette={palette}><p style={headline}>Agents that finish the month for you</p></GradientBackdrop>
    ))}
    <GradientBackdrop shape="floor" palette="violet"><p style={headline}>What should we work on?</p></GradientBackdrop>
  </Stack>
);
Backdrops.storyName = "Gradient Backdrop";

export const Text = () => <p style={{ margin: 0, fontSize: 32, fontWeight: 600 }}>Close the books <GradientText>overnight</GradientText></p>;
Text.storyName = "Gradient Text";

const tips = ["Agents ask before they pay anyone.", "Every change an agent makes is in the ledger. Most can be undone there, together with whatever was built on top of them."];
export const Swap = () => {
  const [index, setIndex] = useState(0);
  return (
    <Stack width={320}>
      <Card title="Tip" action={<Button size="sm" onClick={() => setIndex(1 - index)}>Next</Button>}>
        <ContentSwap contentKey={index}><p style={{ margin: 0 }}>{tips[index]}</p></ContentSwap>
      </Card>
    </Stack>
  );
};
Swap.storyName = "Content Swap";
