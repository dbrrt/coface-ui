import { useEffect, useState } from "react";
import { FanOutGrid, type FanOutTask, type FanOutTaskStatus } from "../index.js";
import { Stack } from "./frame.js";

export default { title: "Fan-out Grid" };

const WORKERS = 12;
const COUNT = 180;

/** The same clock always gives the same grid. */
function tasksAt(now: number, retriedAt: number | null): FanOutTask[] {
  return Array.from({ length: COUNT }, (_, i) => {
    const takes = 1_600 + ((i * 37) % 11) * 140;
    const start = Math.floor(i / WORKERS) * 2_600 + (i % WORKERS) * 90;
    const end = start + takes;
    const fails = i % 41 === 17;
    const retries = i % 23 === 9;
    const base = { id: `buyer-${i}`, label: `Buyer ${String(i + 1).padStart(3, "0")}`, worker: `Worker ${(i % WORKERS) + 1}` };
    if (now < start) return { id: base.id, label: base.label, status: "queued" };
    if (now < end) {
      const status: FanOutTaskStatus = retries && now > start + takes / 2 ? "retrying" : "running";
      return { ...base, status, start, attempts: status === "retrying" ? 2 : 1 };
    }
    if (fails && (retriedAt === null || now < retriedAt + 1_500)) {
      return retriedAt === null
        ? { ...base, status: "failed", start, end, cost: 0.002, attempts: 3, error: "Registry returned HTTP 503 after 3 attempts" }
        : { ...base, status: "retrying", start: retriedAt, cost: 0.002, attempts: 4 };
    }
    return { ...base, status: "done", start, end, cost: 0.004 + (i % 5) * 0.001, attempts: retries ? 2 : 1, result: "Registry, revenue band and sector found" };
  });
}

export const LiveJob = () => {
  const [now, setNow] = useState(14_000);
  const [retriedAt, setRetriedAt] = useState<number | null>(null);
  useEffect(() => {
    const timer = setInterval(() => setNow((ms) => ms + 250), 250);
    return () => clearInterval(timer);
  }, []);
  return (
    <Stack width={680}>
      <FanOutGrid
        title="Enrich buyers" job="Look up 180 buyers in their registries"
        tasks={tasksAt(now, retriedAt)} now={now} workers={WORKERS} onRetry={() => setRetriedAt(now)}
      />
    </Stack>
  );
};

export const Narrow = () => (
  <Stack width={360}>
    <FanOutGrid title="Enrich buyers" job="180 buyers" tasks={tasksAt(26_000, null)} now={26_000} workers={WORKERS} onRetry={() => {}} />
  </Stack>
);

export const Empty = () => (
  <Stack width={680}>
    <FanOutGrid title="Enrich buyers" tasks={[]} />
  </Stack>
);
