"use client";

import { useState } from "react";
import { MAX_SOURCE_ARCHIVE_BYTES, publishSourceImport, reviewSourceImport } from "@/lib/api/repositories";
import type { ProjectConnector } from "@/lib/api/contracts";
import type { SourceImportReview, SourceImportWarning } from "@/lib/api/repositories";
import styles from "./integration-manager.module.css";

const warningLabels: Record<SourceImportWarning, string> = {
  environment_file: "Environment file",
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
}: {
  projectId: string;
  connectors: ProjectConnector[];
  canManage: boolean;
  onPublished: () => Promise<void>;
}) {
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
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const reviewArchive = async () => {
    if (!archive || !activeConnectorId || !canManage) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const result = await reviewSourceImport(projectId, activeConnectorId, archive);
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
      !window.confirm(
        `Create a new private GitHub repository and upload the reviewed, included files? This filename-based review does not guarantee that credentials are absent.${workflowWarning}`,
      )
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
        description: description.trim() || undefined,
        excludePaths: [...excludedPaths],
        approvedWarningPaths: [...approvedPaths],
      });
      setNotice(`${result.slug} was published as a private GitHub repository and connected to this project.`);
      setArchive(null);
      setReview(null);
      setRepositoryName("");
      setDescription("");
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

  return (
    <section className={`panel overview-list ${styles.sourceImport}`} aria-labelledby="source-import-heading">
      <header className="panel-heading">
        <div>
          <div className="eyebrow">LOCAL SOURCE</div>
          <h2 id="source-import-heading">Import a source archive</h2>
          <p>Review every file before creating a private repository in the connected GitHub account.</p>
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
          <label>
            GitHub account
            <select
              value={activeConnectorId}
              onChange={(event) => {
                setConnectorId(event.target.value);
                setReview(null);
                setArchive(null);
              }}
            >
              {connected.map((connector) => (
                <option key={connector.id} value={connector.id}>
                  {connector.account}
                </option>
              ))}
            </select>
          </label>
          <label>
            ZIP archive
            <input
              type="file"
              accept=".zip,application/zip"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setArchive(file);
                setReview(null);
                setExcludedPaths(new Set());
                setApprovedPaths(new Set());
                setRepositoryName(file ? repositoryNameFromFile(file.name) : "");
                setError(
                  file && !file.name.toLowerCase().endsWith(".zip")
                    ? "Choose a ZIP archive."
                    : file && file.size > MAX_SOURCE_ARCHIVE_BYTES
                      ? "The archive exceeds the 50 MB upload limit."
                      : "",
                );
              }}
            />
          </label>
          {archive && (
            <p className={styles.archiveMeta}>
              {archive.name} · {(archive.size / 1024 / 1024).toFixed(2)} MB · held only in this page until you
              leave
            </p>
          )}
          <button
            className="secondary-button"
            disabled={
              busy ||
              !archive ||
              !activeConnectorId ||
              archive.size > MAX_SOURCE_ARCHIVE_BYTES ||
              !archive.name.toLowerCase().endsWith(".zip")
            }
            onClick={() => void reviewArchive()}
          >
            {busy && !review ? "Reviewing archive…" : review ? "Review archive again" : "Review archive"}
          </button>
          {review && (
            <div className={styles.review}>
              <div className={styles.reviewSummary}>
                <strong>{review.files.length} files</strong>
                <span>{(review.expanded_size_bytes / 1024 / 1024).toFixed(2)} MB expanded</span>
                <span className="mono">Archive SHA-256 · {review.archive_sha256}</span>
              </div>
              <p className={styles.importWarning}>{review.warning}</p>
              <div className={styles.fileReview} role="list" aria-label="Reviewed archive files">
                {review.files.map((file) => {
                  const excluded = excludedPaths.has(file.path);
                  const approved = approvedPaths.has(file.path);
                  return (
                    <article role="listitem" className={styles.fileReviewRow} key={file.path}>
                      <div className={styles.fileIdentity}>
                        <code>{file.path}</code>
                        <small>
                          {file.size_bytes.toLocaleString()} bytes · SHA-256 {file.sha256}
                        </small>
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
                <label>
                  New private repository name
                  <input
                    required
                    maxLength={100}
                    pattern="[A-Za-z0-9_.-]+"
                    value={repositoryName}
                    onChange={(event) => setRepositoryName(event.target.value)}
                  />
                </label>
                <label>
                  Description <span className="field-hint">Optional</span>
                  <input
                    maxLength={200}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                </label>
                <button
                  className="primary-button"
                  disabled={busy || !warningDecisionsComplete || !hasIncludedFiles || !repositoryNameValid}
                  onClick={() => void publish()}
                >
                  {busy ? "Publishing archive…" : "Create private repository and connect"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
