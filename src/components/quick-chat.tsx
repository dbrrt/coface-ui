"use client";
import { Menu } from "@base-ui/react/menu";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { useControlled, useNow } from "../lib/hooks.js";
import { ArrowUpIcon, CheckIcon, ChevronDownIcon, PlusIcon } from "../lib/icons.js";
import { PixelMark } from "../lib/mark.js";
import { formatDuration } from "../lib/run.js";
import { Button, IconButton } from "./actions.js";

export interface QuickChatTurn {
  id: string;
  message: string;
  status: "running" | "done" | "failed";
  /** What the agent does, for example "Building the deck". */
  label?: string;
  /** Epoch milliseconds. Shows a clock while running. */
  startedAt?: number;
  durationMs?: number;
  /** Shown while running, oldest first. The last one is the current one. */
  steps?: string[];
  /** The answer, or what went wrong. */
  answer?: string;
  /** Shown as a folder. Add files as they arrive. */
  result?: { label: string; files: string[] };
  /** The action was taken. */
  acted?: boolean;
}

export interface QuickChatOption {
  value: string;
  /** Shown in the menu instead of the value. */
  label?: string;
  icon?: ReactNode;
}

export interface QuickChatProps {
  /** The last one is shown. Without any, there is only the field. */
  turns: QuickChatTurn[];
  onSend: (message: string) => void;
  /** Stop the run and empty the turns. Without it there is no button for a new chat. */
  onNew?: () => void;
  agent?: { id: string; name: string };
  /** Shown while folded. The first message by default. */
  title?: string;
  /** A message ready to be sent. */
  defaultValue?: string;
  placeholder?: string;
  followUpPlaceholder?: string;
  /** Names that are shown as a chip in the message. */
  mentions?: { name: string; icon?: ReactNode }[];
  /** Words of the message that can be swapped. Each group is one menu. */
  swaps?: QuickChatOption[][];
  /** Gets the whole new message. Set the turn back to running with it. */
  onSwap?: (id: string, message: string) => void;
  /** Offered once an answer is done. */
  action?: { label: string; doneLabel: string };
  onAction?: (id: string) => void;
  /** Makes the folder a button. */
  onOpenResult?: (id: string) => void;
  models?: QuickChatOption[];
  model?: string;
  defaultModel?: string;
  onModelChange?: (model: string) => void;
  className?: string;
}

const optionLabel = (option: QuickChatOption) => option.label ?? option.value;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Splits a message around whole words, longer ones first. Matches are at the odd places. */
function splitWords(message: string, words: string[]): string[] {
  const known = words.filter(Boolean).sort((a, b) => b.length - a.length);
  if (known.length === 0) return [message];
  return message.split(new RegExp(`(?<![\\p{L}\\p{N}])(${known.map(escape).join("|")})(?![\\p{L}\\p{N}])`, "u"));
}

interface ChoiceMenuProps {
  className: string;
  label: string;
  options: QuickChatOption[];
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}

function ChoiceMenu({ className, label, options, value, onChange, children }: ChoiceMenuProps) {
  return (
    <Menu.Root>
      <Menu.Trigger className={className} aria-label={label}>
        {children}
        <ChevronDownIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="cf-positioner" align="start" sideOffset={6}>
          <Menu.Popup className="cf-popup cf-menu">
            <Menu.RadioGroup value={value} onValueChange={(next) => next !== value && onChange(next as string)}>
              {options.map((option) => (
                <Menu.RadioItem key={option.value} value={option.value} className="cf-menu-item" closeOnClick>
                  {option.icon}
                  <span className="cf-menu-text">{optionLabel(option)}</span>
                  <Menu.RadioItemIndicator className="cf-menu-end"><CheckIcon /></Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function Folder({ result, onOpen }: { result: { label: string; files: string[] }; onOpen?: () => void }) {
  const count = result.files.length;
  const content = (
    <>
      <span className="cf-qc-folder" aria-hidden="true">
        {result.files.slice(-3).map((file, index) => <span key={`${count > 3 ? count - 3 + index : index}-${file}`} className="cf-qc-paper" data-place={index} />)}
        <span className="cf-qc-pocket" />
      </span>
      <span className="cf-qc-result-text">
        <span title={result.label}>{result.label}</span>
        <span className="cf-muted">{count} {count === 1 ? "file" : "files"}</span>
      </span>
    </>
  );
  return onOpen
    ? <button type="button" className="cf-qc-result" onClick={onOpen}>{content}</button>
    : <div className="cf-qc-result">{content}</div>;
}

/** A single field that opens into a small card with the message, the agent's answer and its files. */
export function QuickChat({
  turns, onSend, onNew, agent = { id: "agent", name: "Agent" }, title, defaultValue = "", placeholder = "Ask anything…",
  followUpPlaceholder = "Ask a follow-up…", mentions = [], swaps = [], onSwap, action, onAction, onOpenResult,
  models = [], model, defaultModel, onModelChange, className,
}: QuickChatProps) {
  const layerId = useId();
  const [draft, setDraft] = useState(defaultValue);
  const [folded, setFolded] = useState(false);
  const [currentModel, setCurrentModel] = useControlled(model, defaultModel ?? models[0]?.value ?? "", onModelChange);
  const field = useRef<HTMLTextAreaElement>(null);
  const foldButton = useRef<HTMLButtonElement>(null);
  const titleButton = useRef<HTMLButtonElement>(null);
  // Where the focus goes after the next render, because its target may not be there yet.
  const focusNext = useRef<"fold" | "title" | "field" | null>(null);

  const turn = turns[turns.length - 1];
  const running = turn?.status === "running";
  const closed = !turn || folded;
  const now = useNow(running && turn.startedAt !== undefined);
  const elapsed = running
    ? turn.startedAt !== undefined && now !== null ? Math.max(0, Math.floor((now - turn.startedAt) / 1000) * 1000) : undefined
    : turn?.durationMs;
  const label = turn?.label ?? (running ? "Working" : turn?.status === "failed" ? "Did not finish" : "Done");
  const chosenModel = models.find((option) => option.value === currentModel);
  const announcement = !turn ? "" : running ? `${agent.name} is working` : turn.answer ?? label;

  useEffect(() => {
    const target = { fold: foldButton, title: titleButton, field }[focusNext.current ?? "field"];
    if (focusNext.current) target.current?.focus();
    focusNext.current = null;
  });

  // A chat that was emptied starts open again.
  const empty = turns.length === 0;
  useEffect(() => {
    if (empty) setFolded(false);
  }, [empty]);

  const fold = (next: boolean) => {
    focusNext.current = next ? "title" : "fold";
    setFolded(next);
  };

  const send = () => {
    const message = draft.trim();
    if (!message || running) return;
    onSend(message);
    setDraft("");
  };

  const startNew = () => {
    focusNext.current = "field";
    setDraft("");
    onNew?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };

  const renderMessage = (current: QuickChatTurn) => {
    const groups = onSwap ? swaps : [];
    const parts = splitWords(current.message, [...groups.flat().map((option) => option.value), ...mentions.map(({ name }) => name)]);
    return parts.map((part, index) => {
      if (index % 2 === 0) return part;
      const group = groups.find((options) => options.some((option) => option.value === part));
      if (group) {
        return (
          <ChoiceMenu
            key={index}
            className="cf-qc-swap"
            label={`${part}, change`}
            options={group}
            value={part}
            onChange={(next) => onSwap?.(current.id, parts.map((old, place) => (place === index ? next : old)).join(""))}
          >
            {part}
          </ChoiceMenu>
        );
      }
      return <span key={index} className="cf-qc-mention">{mentions.find(({ name }) => name === part)?.icon}{part}</span>;
    });
  };

  return (
    <section className={cx("cf-qc", className)} aria-label={`Chat with ${agent.name}`}>
      <div className="cf-sr-only" role="status">{announcement}</div>
      <div id={layerId} className="cf-qc-layer" data-open={!closed || undefined}>
        <div className="cf-qc-clip" inert={closed || undefined}>
          {turn && (
            <div className="cf-qc-card">
              <div className="cf-qc-bar">
                {onNew && <IconButton label="New chat" size="sm" variant="ghost" icon={<PlusIcon />} onClick={startNew} />}
                <IconButton
                  ref={foldButton}
                  label="Fold chat"
                  size="sm"
                  variant="ghost"
                  icon={<ChevronDownIcon />}
                  aria-expanded={!closed}
                  aria-controls={layerId}
                  onClick={() => fold(true)}
                />
              </div>
              <div className="cf-qc-scroll" tabIndex={0} role="region" aria-label="Latest message and answer">
                <p key={`${turn.id}-message`} className="cf-qc-bubble">{renderMessage(turn)}</p>
                <div key={turn.id} className="cf-qc-answer" data-status={turn.status}>
                  <p className="cf-qc-state">
                    <PixelMark seed={agent.id} working={running} size={14} />
                    <span className="cf-qc-label" title={label}>{label}</span>
                    {elapsed !== undefined && <span className="cf-time">{running ? `${elapsed / 1000}s` : formatDuration(elapsed)}</span>}
                  </p>
                  {running && turn.steps && turn.steps.length > 0 && (
                    <ol className="cf-qc-steps">
                      {turn.steps.map((step, index) => <li key={index} aria-current={index === turn.steps!.length - 1 ? "step" : undefined}>{step}</li>)}
                    </ol>
                  )}
                  {!running && turn.answer && <p className="cf-qc-text">{turn.answer}</p>}
                  {turn.result && turn.result.files.length > 0 && (
                    <Folder result={turn.result} onOpen={onOpenResult && (() => onOpenResult(turn.id))} />
                  )}
                </div>
              </div>
              <div className="cf-qc-foot">
                {models.length > 0 && (
                  <ChoiceMenu className="cf-qc-model" label={`Model: ${chosenModel ? optionLabel(chosenModel) : currentModel}`} options={models} value={currentModel} onChange={setCurrentModel}>
                    {chosenModel?.icon}
                    <span>{chosenModel ? optionLabel(chosenModel) : currentModel}</span>
                  </ChoiceMenu>
                )}
                {action && turn.status === "done" && (turn.acted
                  ? <span className="cf-qc-acted"><CheckIcon />{action.doneLabel}</span>
                  : <Button size="sm" onClick={() => onAction?.(turn.id)}>{action.label}</Button>)}
              </div>
            </div>
          )}
        </div>
      </div>
      {turn && folded ? (
        <button ref={titleButton} type="button" className="cf-qc-title" aria-expanded={false} aria-controls={layerId} onClick={() => fold(false)}>
          <PixelMark seed={agent.id} working={running} size={14} />
          <span>{title ?? turns[0]!.message}</span>
          <ChevronDownIcon />
        </button>
      ) : (
        <form className="cf-qc-field" onSubmit={(event) => { event.preventDefault(); send(); }}>
          {!turn && <PixelMark seed={agent.id} size={14} />}
          <textarea
            ref={field}
            rows={1}
            value={draft}
            aria-label={`Message ${agent.name}`}
            placeholder={turn ? followUpPlaceholder : placeholder}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <IconButton type="submit" label="Send" size="sm" variant="primary" icon={<ArrowUpIcon />} aria-disabled={!draft.trim() || running || undefined} />
        </form>
      )}
    </section>
  );
}
