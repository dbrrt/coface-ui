import { Button, Card, ScrollArea, Separator } from "../index.js";
import { Row, Stack } from "./frame.js";

export default { title: "Surfaces" };

export const Cards = () => (
  <Stack>
    <Card title="Invoice triage" description="Last run 4 minutes ago" action={<Button size="sm">Run</Button>} footer={<span className="cf-muted">Owned by Finance</span>}>
      Matched 318 of 326 invoices.
    </Card>
    <Card title="Contract review" description="The whole card is a link" href="#contract" />
    <Card title="Support replies" description="Selected" selected />
  </Stack>
);
Cards.storyName = "Card";

export const Separators = () => (
  <Stack>
    <Separator />
    <Separator label="Earlier" />
    <Row>Tokens <Separator orientation="vertical" /> Cost <Separator orientation="vertical" /> Latency</Row>
  </Stack>
);
Separators.storyName = "Separator";

export const ScrollAreas = () => (
  <Stack>
    <Card title="Events" flush>
      <ScrollArea aria-label="Events" maxHeight={200}>
        <ul style={{ margin: 0, padding: "0 16px 12px 32px" }}>
          {Array.from({ length: 30 }, (_, index) => <li key={index}>Event {index + 1}</li>)}
        </ul>
      </ScrollArea>
    </Card>
  </Stack>
);
ScrollAreas.storyName = "Scroll Area";
