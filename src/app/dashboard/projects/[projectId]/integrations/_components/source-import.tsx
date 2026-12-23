"use client";

import { alertClassName } from "@/components/ui/callout";
import { buttonClassName } from "@/components/ui/button";
import { useRef, useState } from "react";
import { MAX_SOURCE_ARCHIVE_BYTES, publishSourceImport, reviewSourceImport } from "@/lib/api/repositories";
import type { ProjectConnector } from "@/lib/api/contracts";
import type { SourceImportReview, SourceImportWarning } from "@/lib/api/repositories";
import { useConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { EmptyState } from "@/components/ui/empty-state";

const warningLabels: Record<SourceImportWarning, string> = {
  environment_file: "Potential secret",
  private_key_or_certificate: "Private key or certificate",
  database_or_dump_file: "Database or dump file",
  credential_named_file: "Credential named file",
  local_development_artifact: "Local development artifact",
  repository_metadata: "Git repository metadata (must be excluded)",
  ci_workflow: "GitHub Actions workflow",
};

const repositoryNameFromFile = (name: string) =>
  name
    .replace(/\.zip$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "")
    .slice(0, 100);

export function SourceImport({
  projectId,
  connectors,
  canManage,
  onPublished,
  onWorkflowModeChange,
}: {
  projectId: string;
  connectors: ProjectConnector[];
  canManage: boolean;
  onPublished: () => Promise<void>;
  onWorkflowModeChange: (reviewMode: boolean) => void;
}) {
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const connected = connectors.filter((connector) => connector.connected);
  const [connectorId, setConnectorId] = useState("");
  const activeConnectorId = connected.some((item) => item.id === connectorId)
    ? connectorId
    : (connected[0]?.id ?? "");
  const [archive, setArchive] = useState<File | null>(null);
  const [review, setReview] = useState<SourceImportReview | null>(null);
  const [excludedPaths, setExcludedPaths] = useState<Set<string>>(new Set());
  const [approvedPaths, setApprovedPaths] = useState<Set<string>>(new Set());
  const [repositoryName, setRepositoryName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const archiveInput = useRef<HTMLInputElement>(null);

  const reviewArchive = async (targetArchive: File | null = archive) => {
    if (!targetArchive || !activeConnectorId || !canManage) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const result = await reviewSourceImport(projectId, activeConnectorId, targetArchive);
      setReview(result);
      setExcludedPaths(
        new Set(
          result.files
            .filter((file) => file.warnings.includes("repository_metadata"))
            .map((file) => file.path),
        ),
      );
      setApprovedPaths(new Set());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to review this archive.");
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    if (!archive || !review || !activeConnectorId || !canManage) return;
    const approvalIncomplete = review.files.some(
      (file) => file.warnings.length > 0 && !excludedPaths.has(file.path) && !approvedPaths.has(file.path),
    );
    if (approvalIncomplete || !repositoryName.trim()) return;
    const workflowFiles = review.files.filter(
      (file) => file.warnings.includes("ci_workflow") && !excludedPaths.has(file.path),
    );
    const workflowWarning = workflowFiles.length
      ? ` The archive includes ${workflowFiles.length} GitHub Actions workflow file(s); those workflows may run after the repository is created.`
      : "";
    if (
      !(await confirm({
        title: "Create a private repository from this archive?",
        description: `The reviewed included files will be uploaded. Filename review cannot guarantee credentials are absent.${workflowWarning}`,
        confirmLabel: "Create private repository",
      }))
    )
      return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await publishSourceImport(projectId, activeConnectorId, archive, {
        importId: review.import_id,
        archiveSha256: review.archive_sha256,
        repositoryName: repositoryName.trim(),
        excludePaths: [...excludedPaths],
        approvedWarningPaths: [...approvedPaths],
      });
      setNotice(`${result.slug} was published as a private GitHub repository and connected to this project.`);
      setArchive(null);
      setReview(null);
      onWorkflowModeChange(false);
      setRepositoryName("");
      await onPublished();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to publish the reviewed archive.");
    } finally {
      setBusy(false);
    }
  };

  const warningDecisionsComplete =
    !!review &&
    review.files.every(
      (file) => !file.warnings.length || excludedPaths.has(file.path) || approvedPaths.has(file.path),
    );
  const hasIncludedFiles = !!review && review.files.some((file) => !excludedPaths.has(file.path));
  const repositoryNameValid = /^[A-Za-z0-9_.-]{1,100}$/.test(repositoryName);

  const archiveReviewMode = archive !== null;

  return (
    <section
      className={`min-w-0 rounded-[var(--radius-md)] border border-ownlayer-border bg-ownlayer-surface shadow-none grid gap-4 p-[18px] ${archiveReviewMode ? "contents [&>header]:col-span-full [&>header]:mb-1 [&>header_h1]:m-0 [&>header_h1]:text-[30px] [&>header_h1]:font-semibold [&>header_p]:mt-1.5 [&>header_p]:text-sm [&>.alert]:col-span-full [&>.source-import-form]:col-start-1 [&>.source-import-form]:content-start [&>.source-import-form]:rounded-lg [&>.source-import-form]:border [&>.source-import-form]:border-ownlayer-border [&>.source-import-form]:bg-ownlayer-surface [&>.source-import-form]:p-[22px] [&_.review]:border-0 [&_.review]:bg-transparent [&_.review]:p-0 [&_.file-review]:max-h-none [&_.file-review]:overflow-visible [&_.file-review]:border-0 [&_.file-review]:bg-transparent [&_.file-review-row]:grid [&_.file-review-row]:grid-cols-[minmax(0,1fr)_minmax(150px,auto)] [&_.file-review-row]:items-center [&_.file-review-row]:border-0 [&_.file-review-row]:py-2 [&_.archive-summary]:col-start-2 max-[640px]:[&_.file-review-row]:grid-cols-1 max-[640px]:[&_.file-review-row]:gap-1.5 max-[640px]:[&_.file-decisions]:grid-cols-2 max-[640px]:[&_.archive-summary]:col-start-1" : ""}`}
      aria-labelledby="source-import-heading"
    >
      {confirmationDialog}
      <header className="flex items-center justify-between gap-3 mb-[17px]">
        <div>
          <h1 id="source-import-heading" className="m-0">
            {archiveReviewMode ? "Import local source" : "Import a source archive"}
          </h1>
          <p className="m-0 mt-1 text-xs text-ownlayer-muted">
            {archiveReviewMode
              ? "Review a ZIP archive before creating a private repository in your connected GitHub account."
              : "Review a ZIP archive and publish a new private repository to the connected GitHub account."}
          </p>
        </div>
      </header>
      {notice && (
        <p className={alertClassName("success")} role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className={alertClassName("error")} role="alert">
          {error}
        </p>
      )}
      {!canManage ? (
        <p className="field-hint">Only project administrators can publish a source archive.</p>
      ) : !connected.length ? (
        <EmptyState>Connect GitHub before importing local source.</EmptyState>
      ) : (
        <div className="source-import-form grid min-w-0 gap-3.5">
          {(connected.length > 1 || archiveReviewMode) && (
            <label
              className={
                archiveReviewMode
                  ? "grid max-w-none gap-1.5 text-[13px] [&_select]:h-[42px] [&_select]:w-full [&_small]:text-xs [&_small]:text-ownlayer-muted"
                  : ""
              }
            >
              GitHub account
              <select
                value={activeConnectorId}
                disabled={connected.length === 1}
                onChange={(event) => {
                  setConnectorId(event.target.value);
                  setReview(null);
                  setArchive(null);
                  onWorkflowModeChange(false);
                }}
              >
                {connected.map((connector) => (
                  <option key={connector.id} value={connector.id}>
                    {connector.account}
                  </option>
                ))}
              </select>
              {archiveReviewMode && <small>Connected GitHub account</small>}
            </label>
          )}
          <input
            ref={archiveInput}
            className="sr-only"
            type="file"
            accept=".zip,application/zip"
            aria-label="Choose ZIP archive"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setArchive(file);
              setReview(null);
              onWorkflowModeChange(file !== null);
              setExcludedPaths(new Set());
              setApprovedPaths(new Set());
              setRepositoryName(file ? repositoryNameFromFile(file.name) : "");
              const fileError =
                file && !file.name.toLowerCase().endsWith(".zip")
                  ? "Choose a ZIP archive."
                  : file && file.size > MAX_SOURCE_ARCHIVE_BYTES
                    ? "The archive exceeds the 50 MB upload limit."
                    : "";
              setError(fileError);
              if (file && !fileError) void reviewArchive(file);
            }}
          />
          {archive && (
            <div className="grid min-w-0 gap-1.5 text-[13px]">
              <label htmlFor="archive-file-name">ZIP archive</label>
              <div className="flex min-h-[42px] min-w-0 items-center justify-between gap-3 rounded-md border border-ownlayer-border bg-ownlayer-surface px-3 py-[7px] [&>span:first-child]:truncate">
                <span>
                  {archive.name} · {(archive.size / 1024 / 1024).toFixed(1)} MB
                </span>
                <button
                  className="shrink-0 border-0 bg-transparent p-0 text-ownlayer-accent"
                  type="button"
                  disabled={busy}
                  onClick={() => archiveInput.current?.click()}
                >
                  Choose file
                </button>
              </div>
              <small className="text-xs text-ownlayer-muted">Maximum 50 MB</small>
            </div>
          )}
          {!archive && (
            <button
              className={buttonClassName("primary", "w-fit min-w-[184px]")}
              onClick={() => archiveInput.current?.click()}
            >
              Import local ZIP
            </button>
          )}
          {archive &&
            !review &&
            (busy ? (
              <p className="field-hint" role="status">
                Reviewing archive…
              </p>
            ) : (
              <button className={buttonClassName("secondary")} onClick={() => void reviewArchive()}>
                Review files
              </button>
            ))}
          {review && (
            <div className="grid min-w-0 gap-3.5 rounded-md border border-ownlayer-border bg-ownlayer-surface-subtle p-4">
              <h2>Review files</h2>
              <div className="grid min-w-0 gap-1.5 rounded-lg bg-ownlayer-warning-subtle p-3.5 text-[13px]">
                <strong className="text-xs text-ownlayer-warning">Review potentially sensitive files</strong>
                <p className="m-0 text-[13px] leading-[1.45]">{review.warning}</p>
              </div>
              <div
                className="grid min-w-0 max-h-[560px] overflow-auto rounded-md border border-ownlayer-border bg-ownlayer-surface"
                role="list"
                aria-label="Reviewed archive files"
              >
                {review.files.map((file) => {
                  const excluded = excludedPaths.has(file.path);
                  const approved = approvedPaths.has(file.path);
                  const decisionLabel = !file.warnings.length
                    ? excluded
                      ? "Excluded"
                      : "Included"
                    : excluded
                      ? `${warningLabels[file.warnings[0]]} · Excluded`
                      : approved
                        ? `${warningLabels[file.warnings[0]]} · Acknowledged`
                        : `${warningLabels[file.warnings[0]]} · Review required`;
                  return (
                    <article
                      role="listitem"
                      className="flex min-w-0 items-start justify-between gap-4 border-b border-ownlayer-border p-3 last:border-0 max-[640px]:flex-col"
                      key={file.path}
                    >
                      <div className="grid min-w-0 flex-1 gap-[5px] [&_code]:wrap-anywhere [&_code]:text-ownlayer-text [&_small]:wrap-anywhere">
                        <code className={archiveReviewMode ? "text-[13px]" : ""}>{file.path}</code>
                        <small className="text-[11px] text-ownlayer-muted">{decisionLabel}</small>
                        <span
                          className={`flex min-h-4 items-center justify-center rounded-md text-[11px] font-semibold ${excluded || approved || !file.warnings.length ? "bg-ownlayer-brand-subtle text-ownlayer-success" : "bg-ownlayer-warning-subtle text-ownlayer-warning"}`}
                          aria-hidden="true"
                        >
                          {excluded || approved || !file.warnings.length ? "✓" : "!"}
                        </span>
                        {file.warnings.length > 0 && (
                          <ul className="my-1 flex list-none flex-wrap gap-[5px] p-0 [&_li]:rounded-sm [&_li]:bg-ownlayer-warning-subtle [&_li]:px-1.5 [&_li]:py-0.5 [&_li]:text-[10px] [&_li]:text-ownlayer-warning">
                            {file.warnings.map((warning) => (
                              <li key={warning}>{warningLabels[warning]}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <div
                        className={`grid min-w-0 min-w-[188px] gap-2 text-[11px] ${archiveReviewMode ? "min-w-0 gap-[5px] max-[640px]:grid-cols-2" : ""}`}
                      >
                        <label>
                          <input
                            type="checkbox"
                            checked={excluded}
                            disabled={file.warnings.includes("repository_metadata") || busy}
                            onChange={(event) => {
                              const next = new Set(excludedPaths);
                              if (event.target.checked) next.add(file.path);
                              else next.delete(file.path);
                              setExcludedPaths(next);
                              if (event.target.checked) {
                                const approvals = new Set(approvedPaths);
                                approvals.delete(file.path);
                                setApprovedPaths(approvals);
                              }
                            }}
                          />
                          Exclude
                          {file.warnings.includes("repository_metadata") && (
                            <span className="rounded-sm bg-ownlayer-warning-subtle px-1.5 py-0.5 text-[10px] text-ownlayer-warning">
                              Required
                            </span>
                          )}
                        </label>
                        {file.warnings.length > 0 && (
                          <label>
                            <input
                              type="checkbox"
                              checked={approved}
                              disabled={excluded || busy}
                              onChange={(event) => {
                                const next = new Set(approvedPaths);
                                if (event.target.checked) next.add(file.path);
                                else next.delete(file.path);
                                setApprovedPaths(next);
                              }}
                            />
                            Keep and acknowledge
                          </label>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
              <div className="grid min-w-0 grid-cols-1 items-end gap-3">
                <label className="grid min-w-0 max-w-none gap-1.5 text-[13px]">
                  New private repository name
                  <input
                    required
                    maxLength={100}
                    pattern="[A-Za-z0-9_.-]+"
                    value={repositoryName}
                    onChange={(event) => setRepositoryName(event.target.value)}
                  />
                  <small className="text-xs text-ownlayer-muted">Description is optional.</small>
                </label>
                <div className="flex flex-wrap gap-3">
                  <button
                    className={buttonClassName("primary", "h-11 w-[320px] max-[460px]:w-full")}
                    disabled={busy || !warningDecisionsComplete || !hasIncludedFiles || !repositoryNameValid}
                    onClick={() => void publish()}
                  >
                    {busy ? "Publishing archive…" : "Create private repository and connect"}
                  </button>
                  <button
                    className={buttonClassName("secondary", "h-11 w-[144px] max-[460px]:w-full")}
                    disabled={busy}
                    onClick={() => void reviewArchive()}
                  >
                    Review again
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {archiveReviewMode && (
        <aside
          className="col-start-2 content-start rounded-lg border border-ownlayer-border bg-ownlayer-surface p-6 max-[640px]:col-start-1 max-[640px]:mb-4"
          aria-labelledby="archive-summary-heading"
        >
          <h2 className="m-0 text-lg" id="archive-summary-heading">
            Archive review
          </h2>
          <p className="my-2 mb-3.5 text-[13px] leading-[1.45] text-ownlayer-muted">
            Publish only after required warnings are excluded or explicitly acknowledged.
          </p>
          <dl className="m-0 grid min-w-0">
            <div className="grid min-w-0 gap-[5px] border-t border-ownlayer-border py-2.5">
              <dt className="text-xs text-ownlayer-muted">Source</dt>
              <dd className="m-0 wrap-anywhere text-sm">{archive.name}</dd>
            </div>
            <div className="grid min-w-0 gap-[5px] border-t border-ownlayer-border py-2.5">
              <dt className="text-xs text-ownlayer-muted">Target</dt>
              <dd className="m-0 wrap-anywhere text-sm">
                {connected.find((item) => item.id === activeConnectorId)?.account ?? "GitHub account"} /{" "}
                {repositoryName || "new-repository"}
              </dd>
            </div>
            <div className="grid min-w-0 gap-[5px] border-t border-ownlayer-border py-2.5">
              <dt className="text-xs text-ownlayer-muted">Visibility</dt>
              <dd className="m-0 wrap-anywhere text-sm">Private</dd>
            </div>
            <div className="grid min-w-0 gap-[5px] border-t border-ownlayer-border py-2.5">
              <dt className="text-xs text-ownlayer-muted">Review</dt>
              <dd className="m-0 wrap-anywhere text-sm">
                {review
                  ? `${review.files.length} files · ${excludedPaths.size} excluded · ${approvedPaths.size} acknowledged`
                  : "Review pending"}
              </dd>
            </div>
          </dl>
        </aside>
      )}
    </section>
  );
}
