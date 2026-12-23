"use client";

import { buttonClassName } from "@/components/ui/button";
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
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-5">
      <section
        ref={dialogRef}
        className="relative max-h-[90vh] w-full max-w-[570px] overflow-auto rounded-lg border border-ownlayer-border bg-ownlayer-surface p-7 text-ownlayer-text shadow-ownlayer max-[520px]:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resource-renew-title"
        tabIndex={-1}
      >
        <button
          className="absolute right-3 top-3 grid min-w-0 size-[34px] place-items-center rounded-md bg-ownlayer-surface-hover text-xl text-ownlayer-muted"
          onClick={onClose}
          aria-label="Close lease form"
        >
          ×
        </button>
        <div className="mb-[7px] text-[10px] font-[650] tracking-[0.11em] text-ownlayer-brand uppercase">
          RESOURCE LIFECYCLE
        </div>
        <h2 id="resource-renew-title" className="text-[23px]">
          Extend lease
        </h2>
        <p className="text-xs leading-[1.8] text-ownlayer-muted">
          The new expiry is measured from the resource creation time and must fit the catalog limit.
        </p>
        <form onSubmit={submit}>
          <label className="grid min-w-0 gap-2 text-xs">
            Total lease
            <select
              className="h-[42px] min-w-0 rounded-md border border-ownlayer-border bg-ownlayer-surface px-[11px] text-xs"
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
          <div className="mt-[18px] flex flex-wrap items-center justify-end gap-2">
            <button className={buttonClassName("secondary")} type="button" onClick={onClose}>
              Cancel
            </button>
            <button
              className={buttonClassName("primary")}
              type="submit"
              disabled={busy || !choices.includes(seconds)}
            >
              {busy ? "Saving…" : "Update lease"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
