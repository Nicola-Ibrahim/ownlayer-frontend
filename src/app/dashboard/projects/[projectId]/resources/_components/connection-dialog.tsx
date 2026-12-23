"use client";

import { buttonClassName } from "@/components/ui/button";
import type { RefObject } from "react";
import type { ConnectionDetails } from "@/lib/api/contracts";

export function ConnectionDialog({
  details,
  dialogRef,
  onClose,
  onCopyResult,
}: {
  details: ConnectionDetails;
  dialogRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  onCopyResult: (copied: boolean) => void;
}) {
  async function copyConnection() {
    try {
      await navigator.clipboard.writeText(details.connection_string);
      onCopyResult(true);
    } catch {
      onCopyResult(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="relative max-h-[90vh] w-full max-w-[570px] overflow-auto rounded-lg border border-ownlayer-border bg-ownlayer-surface p-7 text-ownlayer-text shadow-[var(--shadow)]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resource-connection-title"
        tabIndex={-1}
      >
        <button
          className="absolute right-3 top-3 grid min-w-0 size-[34px] place-items-center rounded-md bg-ownlayer-surface-hover text-xl text-ownlayer-muted"
          onClick={onClose}
          aria-label="Close connection details"
        >
          ×
        </button>
        <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
          SENSITIVE ACCESS
        </div>
        <h2 id="resource-connection-title" className="text-[23px]">
          Database connection
        </h2>
        <p className="text-xs leading-[1.8] text-ownlayer-muted">
          Credentials remain in page memory and are cleared when you close this dialog.
        </p>
        <div className="mb-4 grid min-w-0 grid-cols-2 gap-[15px] rounded-md bg-ownlayer-background p-[15px] max-[500px]:grid-cols-1">
          <span className="grid min-w-0 gap-[5px]">
            <small className="text-[9px] tracking-[0.1em] text-ownlayer-muted">HOST</small>
            <b className="break-words text-[11px] text-ownlayer-text">{details.host}</b>
          </span>
          <span className="grid min-w-0 gap-[5px]">
            <small className="text-[9px] tracking-[0.1em] text-ownlayer-muted">PORT</small>
            <b className="break-words text-[11px] text-ownlayer-text">{details.port}</b>
          </span>
          <span className="grid min-w-0 gap-[5px]">
            <small className="text-[9px] tracking-[0.1em] text-ownlayer-muted">DATABASE</small>
            <b className="break-words text-[11px] text-ownlayer-text">{details.database}</b>
          </span>
          <span className="grid min-w-0 gap-[5px]">
            <small className="text-[9px] tracking-[0.1em] text-ownlayer-muted">USER</small>
            <b className="break-words text-[11px] text-ownlayer-text">{details.user}</b>
          </span>
        </div>
        <textarea
          readOnly
          value={details.connection_string}
          className="mb-3 min-h-[95px] w-full resize-y rounded-md border border-ownlayer-border bg-ownlayer-surface p-3 font-mono text-[11px] text-ownlayer-text"
          aria-label="Database connection string"
          onFocus={(event) => event.currentTarget.select()}
        />
        <p className="text-xs leading-[1.8] text-ownlayer-muted">{details.instructions}</p>
        <div className="mt-[18px] flex flex-wrap items-center justify-end gap-2">
          <span className="mr-auto text-[10px] text-ownlayer-muted">Access is recorded for security.</span>
          <button className={buttonClassName("secondary")} onClick={() => void copyConnection()}>
            Copy connection
          </button>
          <button className={buttonClassName("primary")} onClick={onClose}>
            Done
          </button>
        </div>
      </section>
    </div>
  );
}
