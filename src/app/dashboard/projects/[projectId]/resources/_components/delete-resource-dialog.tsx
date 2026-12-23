"use client";

import { buttonClassName } from "@/components/ui/button";
import type { RefObject } from "react";
import type { Resource } from "@/lib/api/contracts";

export function DeleteResourceDialog({
  resource,
  busy,
  dialogRef,
  onCancel,
  onConfirm,
}: {
  resource: Resource;
  busy: boolean;
  dialogRef: RefObject<HTMLElement | null>;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-5">
      <section
        ref={dialogRef}
        className="relative max-h-[90vh] w-full max-w-[570px] overflow-auto rounded-lg border border-ownlayer-border bg-ownlayer-surface p-7 text-ownlayer-text shadow-[var(--shadow)] max-[740px]:px-5 max-[740px]:py-[26px] max-[520px]:p-5"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="resource-delete-title"
        aria-describedby="resource-delete-description resource-delete-warning"
        tabIndex={-1}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
              RESOURCE LIFECYCLE
            </div>
            <h2 id="resource-delete-title">Delete temporary resource?</h2>
          </div>
          <button
            className="grid min-w-0 size-[34px] place-items-center rounded-md bg-ownlayer-surface-hover text-xl text-ownlayer-muted"
            onClick={onCancel}
            aria-label="Close deletion confirmation"
          >
            ×
          </button>
        </div>
        <div className="rounded-lg bg-ownlayer-danger-subtle p-3 text-[13px] leading-[1.4]">
          <strong className="text-ownlayer-danger">This action removes stored data</strong>
          <p id="resource-delete-warning" className="mb-0 mt-1 text-ownlayer-text">
            Deleting a temporary resource requests asynchronous cleanup. The resource stays visible until
            cleanup completes.
          </p>
        </div>
        <p id="resource-delete-description" className="m-0 text-sm text-ownlayer-muted">
          Confirm that you no longer need{" "}
          <strong className="text-ownlayer-text">{resource.display_name}</strong>. Its database container,
          volume, and data will be removed.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <button className={buttonClassName("secondary")} type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            className={buttonClassName("danger", "delete-action")}
            type="button"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Requesting cleanup…" : "Delete database"}
          </button>
        </div>
      </section>
    </div>
  );
}
