"use client";
import { useId, useRef, useState } from "react";
import { cx } from "../lib/cx.js";
import { CloseIcon } from "../lib/icons.js";
import { Button, IconButton } from "./actions.js";

export interface SteeringNote {
  id: string;
  text: string;
}

export interface SteeringInputProps {
  agent: string;
  /** Notes the agent has not read yet, in order. */
  queued?: SteeringNote[];
  /** "next" waits for the current step to end. "now" interrupts it. */
  onSend: (text: string, when: "next" | "now") => void;
  onRemove?: (note: SteeringNote) => void;
  /** While false there is nothing to interrupt, so only one send button is shown. */
  running?: boolean;
  placeholder?: string;
  className?: string;
}

/** Guide an agent while it works: leave a note for its next step, or interrupt it. */
export function SteeringInput({
  agent, queued = [], onSend, onRemove, running = true, placeholder = "Add guidance", className,
}: SteeringInputProps) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();
  const send = (when: "next" | "now") => {
    if (!text.trim()) return;
    onSend(text.trim(), when);
    setText("");
    setMessage(!running ? "Sent" : when === "now" ? `${agent} interrupted` : "Added for the next step");
    input.current?.focus();
  };
  return (
    <div className={cx("cf-steering", className)}>
      {queued.length > 0 && (
        <ol aria-label="Waiting to be read">
          {queued.map((note) => (
            <li key={note.id}>
              <span>{note.text}</span>
              {onRemove && (
                <IconButton
                  size="sm" tooltip={false} label={`Remove: ${note.text}`} icon={<CloseIcon />}
                  onClick={() => {
                    input.current?.focus();
                    setMessage("Note removed");
                    onRemove(note);
                  }}
                />
              )}
            </li>
          ))}
        </ol>
      )}
      <div className="cf-steering-box">
        <textarea
          ref={input} rows={2} aria-label={`Guide ${agent}`} aria-describedby={hintId} placeholder={placeholder} value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Enter also confirms a word while composing, for example in Japanese.
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            send(running && (event.ctrlKey || event.metaKey) ? "now" : "next");
          }}
        />
        <div className="cf-steering-foot">
          <span id={hintId} className="cf-muted">{running ? "Enter for the next step, Ctrl or ⌘ Enter to interrupt" : "Enter to send"}</span>
          {running && <Button size="sm" disabled={!text.trim()} onClick={() => send("now")}>Interrupt</Button>}
          <Button size="sm" variant="primary" disabled={!text.trim()} onClick={() => send("next")}>{running ? "Next step" : "Send"}</Button>
        </div>
      </div>
      <span role="status" className="cf-sr-only">{message}</span>
    </div>
  );
}
