"use client";
import { useId, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useRolling } from "../lib/hooks.js";
import { ChevronRightIcon } from "../lib/icons.js";
import type { Tone } from "../lib/run.js";

interface VitalsCardProps {
  title: string;
  /** Makes the whole card a link. */
  href?: string;
  /** Makes the whole card a button. With `href` it runs on the click. */
  onOpen?: () => void;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

export interface AgentScoreProps extends VitalsCardProps {
  /** From 0 to `max`. Higher is better. */
  score: number;
  max?: number;
  view?: "scale" | "dial";
  /** A short sentence about the score. */
  children?: ReactNode;
}

export interface Vital {
  id: string;
  label: string;
  value: number;
  /** The limit or goal. The drawing is full once the value reaches it. */
  max: number;
  /** Written after the number, for example "%". */
  unit?: string;
  /** Short by default: 1.2M. */
  format?: (n: number) => string;
  /** Any CSS color. By default each vital gets its own. */
  color?: string;
}

export interface AgentVitalsProps extends VitalsCardProps {
  /** Two to four fit best. Rings are drawn for the first three, the first one outside. */
  vitals: Vital[];
  view?: "bars" | "gauges" | "rings";
  /** What the vitals add up to, shown above them. */
  total?: { label: string; value: number; unit?: string; format?: (n: number) => string };
}

const TOTAL = "total";
const vitalKey = (id: string) => `vital:${id}`;
const COLORS = [
  "light-dark(#2f7de1, #6cb0ff)",
  "light-dark(#d98a00, #ffbd4a)",
  "light-dark(#2c9a5b, #5fc88a)",
  "light-dark(#cf4b93, #f58cc4)",
];
const LEVELS: { label: string; tone: Tone }[] = [
  { label: "Poor", tone: "danger" },
  { label: "Fair", tone: "warning" },
  { label: "Good", tone: "accent" },
  { label: "Excellent", tone: "success" },
];
const RING_RADII = [42, 31, 20];
const ARC = "M10 60A50 50 0 0 1 110 60";

const shareOf = (value: number, max: number) => (max > 0 ? Math.max(0, Math.min(1, value / max)) : 0);
const compact = (n: number) => n.toLocaleString(undefined, { notation: "compact", maximumFractionDigits: 1 });
const write = (n: number, { unit = "", format = compact }: Pick<Vital, "unit" | "format">) =>
  `${format(n)}${unit && unit !== "%" ? ` ${unit}` : unit}`;

/** The link or button in the title covers the card, so its content stays readable on its own. */
function VitalsHead({ id, title, href, onOpen, headingLevel = 3 }: VitalsCardProps & { id: string }) {
  const Heading = `h${headingLevel}` as const;
  const opens = Boolean(href || onOpen);
  return (
    <header className="cf-card-head cf-av-head">
      <Heading id={id} className="cf-card-title" title={title}>
        {href ? <a href={href} onClick={onOpen}>{title}</a> : onOpen ? <button type="button" onClick={onOpen}>{title}</button> : title}
      </Heading>
      {opens && <ChevronRightIcon className="cf-av-arrow" />}
    </header>
  );
}

/** A counting number for the eye only. The final one holds the room, so nothing beside it moves. */
function Count({ shown, final }: { shown: string; final: string }) {
  return (
    <span className="cf-av-count" aria-hidden="true">
      <span>{final}</span>
      <span>{shown}</span>
    </span>
  );
}

/** A half circle that fills from left to right. */
function Arc({ share, knob = false }: { share: number; knob?: boolean }) {
  const angle = Math.PI * (1 - share);
  return (
    <svg className="cf-av-arc" viewBox="0 0 120 68" aria-hidden="true">
      <path className="cf-av-track" d={ARC} />
      {share > 0 && <path className="cf-av-fill" d={ARC} pathLength={1} strokeDasharray={`${share} 2`} />}
      {knob && <circle className="cf-av-knob" cx={60 + 50 * Math.cos(angle)} cy={60 - 50 * Math.sin(angle)} r="6" />}
    </svg>
  );
}

/** One score on a scale of four zones, or on a dial. */
export function AgentScore({ title, score, max = 10, view = "scale", href, onOpen, children, headingLevel, className }: AgentScoreProps) {
  const titleId = useId();
  const shown = useRolling(new Map([[TOTAL, score]]), true).get(TOTAL) ?? 0;
  const level = LEVELS[Math.min(LEVELS.length - 1, Math.floor(shareOf(score, max) * LEVELS.length))]!;
  const share = shareOf(shown, max);
  return (
    <section className={cx("cf-card cf-av", className)} data-link={href || onOpen ? "" : undefined} data-tone={level.tone} aria-labelledby={titleId}>
      <VitalsHead id={titleId} title={title} href={href} onOpen={onOpen} headingLevel={headingLevel} />
      <div className="cf-av-score" data-view={view}>
        {view === "dial" && <Arc share={share} knob />}
        <div className="cf-av-score-text">
          <p className="cf-av-figure">
            <span className="cf-sr-only">{compact(score)} of {compact(max)}, </span>
            <Count shown={compact(shown)} final={compact(score)} />
            <span className="cf-av-level">{level.label}</span>
          </p>
          {children && <div className="cf-muted cf-av-note">{children}</div>}
        </div>
        {view === "scale" && (
          <div className="cf-av-scale" dir="ltr" aria-hidden="true">
            {LEVELS.map(({ label, tone }) => <span key={label} data-tone={tone} data-on={label === level.label || undefined} />)}
            <span className="cf-av-marker" style={{ left: `${share * 100}%` }} />
          </div>
        )}
      </div>
    </section>
  );
}

/** Key numbers of an agent, each drawn as the share of its limit. */
export function AgentVitals({ title, vitals, view = "bars", total, href, onOpen, headingLevel, className }: AgentVitalsProps) {
  const titleId = useId();
  const [pointed, setPointed] = useState<string | null>(null);
  const rolling = useRolling(new Map([
    ...(total ? [[TOTAL, total.value] as [string, number]] : []),
    ...vitals.map((vital): [string, number] => [vitalKey(vital.id), vital.value]),
  ]), true);
  const shown = (vital: Vital) => rolling.get(vitalKey(vital.id)) ?? 0;
  const colorOf = (vital: Vital, index: number) => ({ "--cf-av-color": vital.color ?? COLORS[index % COLORS.length] }) as CSSProperties;
  const dim = (vital: Vital) => (vitals.some(({ id }) => id === pointed) && vital.id !== pointed) || undefined;

  // By position, because the link over the card is what the pointer really touches.
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const hit = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-vital]")].find((element) => {
      const box = element.getBoundingClientRect();
      return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    });
    setPointed(hit?.dataset.vital ?? null);
  };

  return (
    <section
      className={cx("cf-card cf-av", className)}
      data-link={href || onOpen ? "" : undefined}
      aria-labelledby={titleId}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setPointed(null)}
    >
      <VitalsHead id={titleId} title={title} href={href} onOpen={onOpen} headingLevel={headingLevel} />
      {total && (
        <p className="cf-av-total">
          <span className="cf-sr-only">{total.label}: {write(total.value, total)}</span>
          <Count shown={write(rolling.get(TOTAL) ?? 0, total)} final={write(total.value, total)} />
          <span className="cf-muted" aria-hidden="true">{total.label}</span>
        </p>
      )}
      {vitals.length === 0 ? <p className="cf-card-body cf-muted">No data yet</p> : (
        <div className="cf-av-body" data-view={view}>
          {view === "rings" && (
            <svg className="cf-av-rings" viewBox="0 0 96 96" aria-hidden="true">
              {vitals.slice(0, RING_RADII.length).map((vital, index) => {
                const share = shareOf(shown(vital), vital.max);
                const circle = { cx: 48, cy: 48, r: RING_RADII[index] };
                return (
                  <g key={vital.id} style={colorOf(vital, index)} data-dim={dim(vital)}>
                    <circle className="cf-av-track" {...circle} />
                    {share > 0 && <circle className="cf-av-fill" {...circle} pathLength={1} strokeDasharray={`${share} 2`} transform="rotate(-90 48 48)" />}
                  </g>
                );
              })}
            </svg>
          )}
          <ul className="cf-av-list">
            {vitals.map((vital, index) => {
              const share = shareOf(shown(vital), vital.max);
              return (
                <li key={vital.id} data-vital={vital.id} data-dim={dim(vital)} style={colorOf(vital, index)}>
                  <span className="cf-sr-only">{vital.label}: {vital.format ? vital.format(vital.value) : compact(vital.value)} of {write(vital.max, vital)}</span>
                  {view === "gauges" && <Arc share={share} />}
                  <span className="cf-av-label" title={vital.label} aria-hidden="true">
                    {view === "rings" && <span className="cf-av-swatch" />}
                    <span>{vital.label}</span>
                  </span>
                  <Count shown={write(shown(vital), vital)} final={write(vital.value, vital)} />
                  {view === "bars" && <span className="cf-av-bar" aria-hidden="true"><span style={{ width: `${share * 100}%` }} /></span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
