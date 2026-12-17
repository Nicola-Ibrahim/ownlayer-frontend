"use client";

import { useRef, useState } from "react";
import { MAX_SOURCE_ARCHIVE_BYTES, publishSourceImport, reviewSourceImport } from "@/lib/api/repositories";
import type { ProjectConnector } from "@/lib/api/contracts";
import type { SourceImportReview, SourceImportWarning } from "@/lib/api/repositories";
import styles from "./integration-manager.module.css";
import { useConfirmationDialog } from "@/components/ui/confirmation-dialog";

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
      className={`panel ${styles.sourceImport} ${archiveReviewMode ? styles.archiveReviewPage : ""}`}
      aria-labelledby="source-import-heading"
    >
      {confirmationDialog}
      <header className="panel-heading">
        <div>
          <h1 id="source-import-heading">
            {archiveReviewMode ? "Import local source" : "Import a source archive"}
          </h1>
          <p>
            {archiveReviewMode
              ? "Review a ZIP archive before creating a private repository in your connected GitHub account."
              : "Review a ZIP archive and publish a new private repository to the connected GitHub account."}
          </p>
        </div>
      </header>
      {notice && (
        <p className="alert success" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      {!canManage ? (
        <p className="field-hint">Only project administrators can publish a source archive.</p>
      ) : !connected.length ? (
        <p className="empty-state">Connect GitHub before importing local source.</p>
      ) : (
        <div className={styles.sourceImportForm}>
          {(connected.length > 1 || archiveReviewMode) && (
            <label className={archiveReviewMode ? styles.archiveAccount : ""}>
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
            className={styles.archivePicker}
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
            <div className={styles.archiveField}>
              <label htmlFor="archive-file-name">ZIP archive</label>
              <div className={styles.archiveFileName} id="archive-file-name">
                <span>
                  {archive.name} · {(archive.size / 1024 / 1024).toFixed(1)} MB
                </span>
                <button type="button" disabled={busy} onClick={() => archiveInput.current?.click()}>
                  Choose file
                </button>
              </div>
              <small>Maximum 50 MB</small>
            </div>
          )}
          {!archive && (
            <button
              className={`primary-button ${styles.importTrigger}`}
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
              <button className="secondary-button" onClick={() => void reviewArchive()}>
                Review files
              </button>
            ))}
          {review && (
            <div className={styles.review}>
              <h2>Review files</h2>
              <div className={styles.importWarning}>
                <strong>Review potentially sensitive files</strong>
                <p>{review.warning}</p>
              </div>
              <div className={styles.fileReview} role="list" aria-label="Reviewed archive files">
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
                    <article role="listitem" className={styles.fileReviewRow} key={file.path}>
                      <div className={styles.fileIdentity}>
                        <code>{file.path}</code>
                        <small className={styles.fileDecisionLabel}>{decisionLabel}</small>
                        <span
                          className={`${styles.fileDecisionBar} ${excluded || approved || !file.warnings.length ? styles.fileDecisionConfirmed : styles.fileDecisionPending}`}
                          aria-hidden="true"
                        >
                          {excluded || approved || !file.warnings.length ? "✓" : "!"}
                        </span>
                        {file.warnings.length > 0 && (
                          <ul className={styles.warningList}>
                            {file.warnings.map((warning) => (
                              <li key={warning}>{warningLabels[warning]}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <div className={styles.fileDecisions}>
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
                            <span className={styles.required}>Required</span>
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
              <div className={styles.repositoryForm}>
                <label className="grid max-w-none gap-1.5 text-[13px]">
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
                    className="primary-button h-11 w-[320px] max-[460px]:w-full"
                    disabled={busy || !warningDecisionsComplete || !hasIncludedFiles || !repositoryNameValid}
                    onClick={() => void publish()}
                  >
                    {busy ? "Publishing archive…" : "Create private repository and connect"}
                  </button>
                  <button
                    className="secondary-button h-11 w-[144px] max-[460px]:w-full"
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
        <aside className={styles.archiveSummary} aria-labelledby="archive-summary-heading">
          <h2 id="archive-summary-heading">Archive review</h2>
          <p>Publish only after required warnings are excluded or explicitly acknowledged.</p>
          <dl>
            <div>
              <dt>Source</dt>
              <dd>{archive.name}</dd>
            </div>
            <div>
              <dt>Target</dt>
              <dd>
                {connected.find((item) => item.id === activeConnectorId)?.account ?? "GitHub account"} /{" "}
                {repositoryName || "new-repository"}
              </dd>
            </div>
            <div>
              <dt>Visibility</dt>
              <dd>Private</dd>
            </div>
            <div>
              <dt>Review</dt>
              <dd>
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
