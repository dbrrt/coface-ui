"use client";
import { Toast } from "@base-ui/react/toast";
import { useMemo, type ReactNode } from "react";
import { CloseIcon } from "../lib/icons.js";
import type { Tone } from "../lib/run.js";

export interface ToastOptions {
  title: string;
  description?: ReactNode;
  tone?: Tone;
  action?: { label: string; onSelect: () => void };
  /** Milliseconds. 0 keeps it until it is closed. */
  timeout?: number;
}

function ToastList() {
  const { toasts, close } = Toast.useToastManager();
  return toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} className="cf-toast" data-tone={toast.type ?? "neutral"}>
      <Toast.Content className="cf-toast-content">
        <span className="cf-dot" aria-hidden="true" />
        <div className="cf-fold-text">
          <Toast.Title render={<p />} />
          <Toast.Description className="cf-muted" />
        </div>
        {toast.actionProps && (
          <Toast.Action
            className="cf-button" data-variant="secondary" data-size="sm"
            onClick={() => close(toast.id)}
          />
        )}
        <Toast.Close className="cf-button cf-icon-button" data-variant="ghost" data-size="sm" aria-label="Close"><CloseIcon /></Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ));
}

export interface ToastProviderProps {
  /** How many show at once. */
  limit?: number;
  /** Milliseconds. */
  timeout?: number;
  children: ReactNode;
}

/** Put it once around the app, then call `useToast` anywhere inside. */
export function ToastProvider({ limit = 3, timeout = 5000, children }: ToastProviderProps) {
  return (
    <Toast.Provider limit={limit} timeout={timeout}>
      {children}
      <Toast.Portal><Toast.Viewport className="cf-toasts"><ToastList /></Toast.Viewport></Toast.Portal>
    </Toast.Provider>
  );
}

/** Short messages about something that just happened. Keep errors that need an answer on the page. */
export function useToast() {
  const { add, close, promise } = Toast.useToastManager();
  return useMemo(
    () => ({
      /** Returns an id for `close`. */
      show: ({ title, description, tone = "neutral", action, timeout }: ToastOptions) =>
        add({
          title, description, type: tone, timeout, priority: tone === "danger" ? "high" : "low",
          actionProps: action && { children: action.label, onClick: action.onSelect },
        }),
      close: (id: string) => close(id),
      /** One toast that follows a promise. */
      track: <T,>(work: Promise<T>, text: { loading: string; success: string; error: string }) =>
        promise(work, {
          loading: { title: text.loading, type: "accent" },
          success: { title: text.success, type: "success" },
          error: { title: text.error, type: "danger" },
        }),
    }),
    [add, close, promise],
  );
}
