"use client";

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
    <div className="modal-backdrop">
      <section
        ref={dialogRef}
        className="modal grid gap-3 rounded-lg border border-ownlayer-border bg-ownlayer-surface text-ownlayer-text"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="resource-delete-title"
        aria-describedby="resource-delete-description resource-delete-warning"
        tabIndex={-1}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="eyebrow">RESOURCE LIFECYCLE</div>
            <h2 id="resource-delete-title">Delete temporary resource?</h2>
          </div>
          <button className="modal-close" onClick={onCancel} aria-label="Close deletion confirmation">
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
          <button className="secondary-button" type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            className="secondary-button delete-action border-ownlayer-danger/25 bg-ownlayer-danger-subtle text-ownlayer-danger"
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
