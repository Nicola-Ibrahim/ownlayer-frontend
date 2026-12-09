"use client";

import type { FormEvent, RefObject } from "react";
import type { Resource } from "@/lib/api/contracts";
import { resourceLeaseExpiry } from "./resource-lifecycle";

export function LeaseDialog({
  resource,
  choices,
  seconds,
  busy,
  dialogRef,
  onSecondsChange,
  onClose,
  onRenew,
}: {
  resource: Resource;
  choices: number[];
  seconds: number;
  busy: boolean;
  dialogRef: RefObject<HTMLElement | null>;
  onSecondsChange: (seconds: number) => void;
  onClose: () => void;
  onRenew: () => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onRenew();
  }

  return (
    <div className="modal-backdrop">
      <section
        ref={dialogRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resource-renew-title"
        tabIndex={-1}
      >
        <button className="modal-close" onClick={onClose} aria-label="Close lease form">
          ×
        </button>
        <div className="eyebrow">RESOURCE LIFECYCLE</div>
        <h2 id="resource-renew-title">Extend lease</h2>
        <p>The new expiry is measured from the resource creation time and must fit the catalog limit.</p>
        <form onSubmit={submit}>
          <label>
            Total lease
            <select
              value={seconds}
              onChange={(event) => onSecondsChange(Number(event.target.value))}
              disabled={!choices.length}
            >
              {choices.map((choice) => (
                <option key={choice} value={choice}>
                  {choice / 3600} hours total
                </option>
              ))}
            </select>
          </label>
          {choices.length ? (
            <p className="field-hint">
              New expiry:{" "}
              {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
                new Date(resourceLeaseExpiry(resource, seconds)),
              )}
            </p>
          ) : (
            <p className="field-hint">This resource reached its maximum permitted lifetime.</p>
          )}
          <div className="modal-footer">
            <button className="secondary-button" type="button" onClick={onClose}>
              Cancel
            </button>
            <button className="primary-button" type="submit" disabled={busy || !choices.includes(seconds)}>
              {busy ? "Saving…" : "Update lease"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
