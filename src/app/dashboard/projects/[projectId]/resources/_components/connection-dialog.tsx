"use client";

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
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resource-connection-title"
        tabIndex={-1}
      >
        <button className="modal-close" onClick={onClose} aria-label="Close connection details">
          ×
        </button>
        <div className="eyebrow">SENSITIVE ACCESS</div>
        <h2 id="resource-connection-title">Database connection</h2>
        <p>Credentials remain in page memory and are cleared when you close this dialog.</p>
        <div className="connection-facts">
          <span>
            <small>HOST</small>
            <b>{details.host}</b>
          </span>
          <span>
            <small>PORT</small>
            <b>{details.port}</b>
          </span>
          <span>
            <small>DATABASE</small>
            <b>{details.database}</b>
          </span>
          <span>
            <small>USER</small>
            <b>{details.user}</b>
          </span>
        </div>
        <textarea
          readOnly
          value={details.connection_string}
          aria-label="Database connection string"
          onFocus={(event) => event.currentTarget.select()}
        />
        <p>{details.instructions}</p>
        <div className="modal-footer">
          <span>Access is recorded for security.</span>
          <button className="secondary-button" onClick={() => void copyConnection()}>
            Copy connection
          </button>
          <button className="primary-button" onClick={onClose}>
            Done
          </button>
        </div>
      </section>
    </div>
  );
}
