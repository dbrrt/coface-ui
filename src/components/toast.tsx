"use client";
import { Toast } from "@base-ui/react/toast";
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { cx } from "../lib/cx.js";
import { CloseIcon } from "../lib/icons.js";
import type { Tone } from "../lib/run.js";

export type ToastPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export interface ToastOptions {
  title?: ReactNode;
  description?: ReactNode;
  tone?: Tone;
  toaster?: string;
  action?: { label: string; onSelect: () => void };
  /** Milliseconds. 0 or Infinity keeps it until it is closed. */
  timeout?: number;
  duration?: number;
}

type ToastManagerInstance = ReturnType<typeof Toast.createToastManager>;

const globalManagers = new Map<string, ToastManagerInstance>();

function getManager(id = "__default__"): ToastManagerInstance {
  let mgr = globalManagers.get(id);
  if (!mgr) {
    mgr = Toast.createToastManager();
    globalManagers.set(id, mgr);
  }
  return mgr;
}

function normalizeTimeout(timeout?: number, duration?: number): number | undefined {
  const raw = duration ?? timeout;
  if (raw === Infinity) return 0;
  return raw;
}

export type ImperativeToastOptions = Omit<ToastOptions, "title">;

function dispatchImperative(
  title: ReactNode,
  tone: Tone,
  opts?: ImperativeToastOptions,
): string {
  const mgr = getManager(opts?.toaster);
  return mgr.add({
    title,
    description: opts?.description,
    type: tone,
    timeout: normalizeTimeout(opts?.timeout, opts?.duration),
    priority: tone === "danger" ? "high" : "low",
    actionProps: opts?.action && { children: opts.action.label, onClick: opts.action.onSelect },
  });
}

type PromiseMessage<T> =
  | ReactNode
  | { title: ReactNode; description?: ReactNode }
  | ((value: T) => ReactNode | { title: ReactNode; description?: ReactNode });

function resolveMessage<T>(msg: PromiseMessage<T>, val: T): { title: ReactNode; description?: ReactNode } {
  const out = typeof msg === "function" ? (msg as (v: T) => ReactNode | { title: ReactNode; description?: ReactNode })(val) : msg;
  if (out && typeof out === "object" && "title" in out) {
    return out as { title: ReactNode; description?: ReactNode };
  }
  return { title: out as ReactNode };
}

/** Imperative toast dispatcher usable from anywhere when `<ToastProvider>` or `<Toaster>` is mounted. */
export const toast = Object.assign(
  (title: ReactNode, options?: ImperativeToastOptions) =>
    dispatchImperative(title, options?.tone ?? "neutral", options),
  {
    success: (title: ReactNode, options?: ImperativeToastOptions) =>
      dispatchImperative(title, "success", options),
    error: (title: ReactNode, options?: ImperativeToastOptions) =>
      dispatchImperative(title, "danger", options),
    warning: (title: ReactNode, options?: ImperativeToastOptions) =>
      dispatchImperative(title, "warning", options),
    info: (title: ReactNode, options?: ImperativeToastOptions) =>
      dispatchImperative(title, "accent", options),
    loading: (title: ReactNode, options?: ImperativeToastOptions) =>
      dispatchImperative(title, "accent", { ...options, duration: options?.duration ?? Infinity }),
    dismiss: (id?: string, toasterId?: string) => {
      const mgr = getManager(toasterId);
      if (id) mgr.close(id);
    },
    promise: async <T,>(
      work: Promise<T> | (() => Promise<T>),
      messages: {
        loading: ReactNode | { title: ReactNode; description?: ReactNode };
        success: PromiseMessage<T>;
        error: PromiseMessage<unknown>;
      },
      options?: ImperativeToastOptions,
    ): Promise<T> => {
      const mgr = getManager(options?.toaster);
      const p = typeof work === "function" ? work() : work;
      const loadMsg = resolveMessage(messages.loading as PromiseMessage<undefined>, undefined);
      return mgr.promise(p, {
        loading: { ...loadMsg, type: "accent" },
        success: (res: T) => ({ ...resolveMessage(messages.success, res), type: "success" }),
        error: (err: unknown) => ({ ...resolveMessage(messages.error, err), type: "danger" }),
      });
    },
  },
);

function ToastList({ closeButton, hairline }: { closeButton: boolean; hairline: boolean }) {
  const { toasts, close } = Toast.useToastManager();
  return toasts.map((t) => (
    <Toast.Root
      key={t.id}
      toast={t}
      className="cf-toast"
      data-tone={t.type ?? "neutral"}
      data-hairline={hairline || undefined}
    >
      <Toast.Content className="cf-toast-content">
        <span className="cf-dot" aria-hidden="true" />
        <div className="cf-fold-text">
          <Toast.Title render={<p />} />
          <Toast.Description className="cf-muted" />
        </div>
        {t.actionProps && (
          <Toast.Action
            className="cf-button"
            data-variant="secondary"
            data-size="sm"
            onClick={() => close(t.id)}
          />
        )}
        {closeButton && (
          <Toast.Close className="cf-button cf-icon-button" data-variant="ghost" data-size="sm" aria-label="Close">
            <CloseIcon />
          </Toast.Close>
        )}
      </Toast.Content>
    </Toast.Root>
  ));
}

export interface ToastProviderProps {
  position?: ToastPosition;
  inline?: boolean;
  id?: string;
  /** Default time on screen in ms. */
  duration?: number;
  /** Alias of `duration`. */
  timeout?: number;
  /** Toasts visible at once. */
  visibleToasts?: number;
  /** Alias of `visibleToasts`. */
  max?: number;
  /** Alias of `visibleToasts`. */
  limit?: number;
  expand?: boolean;
  offset?: number;
  gap?: number;
  hotkey?: string | null;
  hairline?: boolean;
  closeButton?: boolean;
  label?: string;
  className?: string;
  children?: ReactNode;
}

/** Put it once around the app (or standalone as `<Toaster />`), then call `useToast()` or `toast(...)`. */
export function ToastProvider({
  position = "bottom-right",
  inline = false,
  id,
  duration,
  timeout,
  visibleToasts,
  max,
  limit,
  expand = false,
  offset,
  gap = 10,
  hotkey = "F8",
  hairline = true,
  closeButton = true,
  label = "Notifications",
  className,
  children,
}: ToastProviderProps) {
  const resolvedLimit = visibleToasts ?? max ?? limit ?? 3;
  const resolvedTimeout = normalizeTimeout(timeout, duration) ?? 4000;
  const resolvedOffset = offset ?? (inline ? 20 : 24);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const manager = useMemo(() => getManager(id), [id]);

  useEffect(() => {
    if (!hotkey) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === hotkey || event.code === hotkey) {
        const firstToast = viewportRef.current?.querySelector<HTMLElement>(".cf-toast");
        firstToast?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkey]);

  const regionLabel = hotkey ? `${label} (${hotkey})` : label;
  const viewport = (
    <Toast.Viewport
      ref={viewportRef}
      aria-label={regionLabel}
      className={cx("cf-toasts", className)}
      data-position={position}
      data-inline={inline || undefined}
      data-expand={expand || undefined}
      style={{ "--cf-toast-offset": `${resolvedOffset}px`, "--cf-toast-gap": `${gap}px` } as CSSProperties}
    >
      <ToastList closeButton={closeButton} hairline={hairline} />
    </Toast.Viewport>
  );

  return (
    <Toast.Provider toastManager={manager} limit={resolvedLimit} timeout={resolvedTimeout}>
      {children}
      {inline ? viewport : <Toast.Portal>{viewport}</Toast.Portal>}
    </Toast.Provider>
  );
}

/** Standalone 1:1 alias for `ToastProvider`. */
export const Toaster = ToastProvider;

/** Short messages about something that just happened. Keep errors that need an answer on the page. */
export function useToast() {
  const { toasts, add, close, promise } = Toast.useToastManager();
  return useMemo(() => {
    const show = ({ title, description, tone = "neutral", action, timeout, duration }: ToastOptions) =>
      add({
        title,
        description,
        type: tone,
        timeout: normalizeTimeout(timeout, duration),
        priority: tone === "danger" ? "high" : "low",
        actionProps: action && { children: action.label, onClick: action.onSelect },
      });

    return {
      /** Returns an id for `close` / `dismiss`. */
      show,
      success: (title: ReactNode, opts?: ImperativeToastOptions) => show({ ...opts, title, tone: "success" }),
      error: (title: ReactNode, opts?: ImperativeToastOptions) => show({ ...opts, title, tone: "danger" }),
      warning: (title: ReactNode, opts?: ImperativeToastOptions) => show({ ...opts, title, tone: "warning" }),
      info: (title: ReactNode, opts?: ImperativeToastOptions) => show({ ...opts, title, tone: "accent" }),
      loading: (title: ReactNode, opts?: ImperativeToastOptions) =>
        show({ ...opts, title, tone: "accent", duration: opts?.duration ?? Infinity }),
      close: (id: string) => close(id),
      dismiss: (id?: string) => {
        if (id) close(id);
        else for (const t of toasts) close(t.id);
      },
      /** One toast that follows a promise. */
      track: <T,>(work: Promise<T>, text: { loading: string; success: string; error: string }) =>
        promise(work, {
          loading: { title: text.loading, type: "accent" },
          success: { title: text.success, type: "success" },
          error: { title: text.error, type: "danger" },
        }),
    };
  }, [add, close, promise, toasts]);
}
