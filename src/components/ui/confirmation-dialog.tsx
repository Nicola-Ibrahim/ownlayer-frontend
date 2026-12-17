"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useAccessibleDialog } from "@/components/ui/use-accessible-dialog";

export type ConfirmationOptions = {
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: "default" | "danger";
};

export function useConfirmationDialog() {
  const [request, setRequest] = useState<ConfirmationOptions | null>(null);
  const resolveRef = useRef<((accepted: boolean) => void) | null>(null);

  const confirm = useCallback((options: ConfirmationOptions) => {
    if (resolveRef.current) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
      setRequest(options);
    });
  }, []);

  const settle = useCallback((accepted: boolean) => {
    const resolve = resolveRef.current;
    resolveRef.current = null;
    setRequest(null);
    resolve?.(accepted);
  }, []);

  useEffect(
    () => () => {
      resolveRef.current?.(false);
      resolveRef.current = null;
    },
    [],
  );

  return {
    confirm,
    confirmationDialog: request ? (
      <ConfirmationDialog request={request} onCancel={() => settle(false)} onConfirm={() => settle(true)} />
    ) : null,
  };
}

function ConfirmationDialog({
  request,
  onCancel,
  onConfirm,
}: {
  request: ConfirmationOptions;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const id = useId();
  useAccessibleDialog(true, dialogRef, onCancel);

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black/55 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
        tabIndex={-1}
        className="grid w-full max-w-lg gap-5 rounded-xl border border-ownlayer-border bg-ownlayer-surface p-6 text-ownlayer-text shadow-2xl"
      >
        <div className="grid gap-2">
          <h2 id={`${id}-title`} className="m-0 text-lg font-semibold">
            {request.title}
          </h2>
          <p id={`${id}-description`} className="m-0 text-sm leading-6 text-ownlayer-muted">
            {request.description}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className="secondary-button" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={
              request.tone === "danger"
                ? "secondary-button border-ownlayer-danger/30 bg-ownlayer-danger-subtle text-ownlayer-danger"
                : "primary-button"
            }
            onClick={onConfirm}
          >
            {request.confirmLabel ?? "Continue"}
          </button>
        </div>
      </section>
    </div>
  );
}
