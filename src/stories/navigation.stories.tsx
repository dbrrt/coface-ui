import { Breadcrumb, Pagination, SegmentedControl } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Navigation" };

export const Breadcrumbs = () => (
  <Stack width={640}>
    <Breadcrumb items={[{ label: "Agents", href: "#agents" }, { label: "Invoice triage", href: "#triage" }, { label: "Run 1042" }]} />
    <Breadcrumb
      aria-label="Folded breadcrumb"
      items={["Workspace", "Europe", "Finance", "Agents", "Run 1042"].map((label) => ({ label, href: `#${label}` }))}
    />
  </Stack>
);
Breadcrumbs.storyName = "Breadcrumb";

export const Paginations = () => <Stack width={640}><Pagination total={12480} pageSize={25} defaultPage={6} /></Stack>;
Paginations.storyName = "Pagination";

export const Segmented = () => (
  <SegmentedControl
    aria-label="Runs"
    options={[{ value: "all", label: "All", count: 48 }, { value: "active", label: "Active", count: 3 }, { value: "failed", label: "Failed", count: 2 }]}
  />
);
Segmented.storyName = "Segmented Control";
