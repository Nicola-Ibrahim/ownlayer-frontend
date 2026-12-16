"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { isStaleRequest } from "@/lib/api/client";
import {
  getServerConfiguration,
  getServerVerification,
  listCustomerServers,
  registerCustomerServer,
  requestServerConfiguration,
  requestServerVerification,
} from "@/lib/api/infrastructure";
import type { CustomerServer, ServerOperation } from "@/lib/api/infrastructure";
import { useWorkspace } from "@/providers/workspace-provider";
import { TerraformManager } from "./terraform-manager";
import styles from "./infrastructure-manager.module.css";

type OperationKind = "verification" | "configuration";
type ActiveOperation = { kind: OperationKind; value: ServerOperation };

const operationIsActive = (operation: ServerOperation) =>
  operation.status === "pending" || operation.status === "running";
const operationLabel = (operation: ServerOperation) =>
  operation.status === "pending"
    ? "Queued"
    : operation.status === "running"
      ? "In progress"
      : operation.status === "succeeded"
        ? "Completed"
        : operation.status === "cancelled"
          ? "Cancelled"
          : "Failed";
const formatBytes = (value: number) =>
  value >= 1024 ** 3 ? `${(value / 1024 ** 3).toFixed(1)} GB` : `${Math.round(value / 1024 ** 2)} MB`;

export function InfrastructureManager() {
  const { project, organizations } = useWorkspace();
  const organizationId = project?.organization_id ?? "";
  const organization = organizations.find((item) => item.organization_id === organizationId);
  const canManage = ["owner", "admin"].includes(organization?.role ?? "");
  const [servers, setServers] = useState<CustomerServer[]>([]);
  const [operations, setOperations] = useState<Record<string, ActiveOperation>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [name, setName] = useState("");
  const [hostname, setHostname] = useState("");
  const [port, setPort] = useState("22");
  const [username, setUsername] = useState("");
  const [fingerprint, setFingerprint] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [showRegistration, setShowRegistration] = useState(false);
  const [terraformFocused, setTerraformFocused] = useState(false);

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!organizationId) return;
      setLoading(true);
      setError("");
      try {
        const result = await listCustomerServers(organizationId, signal);
        if (!signal?.aborted) {
          setServers(result);
          const statusResults = await Promise.allSettled(
            result.map((server) =>
              server.status === "verified"
                ? getServerConfiguration(organizationId, server.server_id, signal)
                : getServerVerification(organizationId, server.server_id, signal),
            ),
          );
          if (!signal?.aborted) {
            const restored: Record<string, ActiveOperation> = {};
            statusResults.forEach((status, index) => {
              if (status.status !== "fulfilled") return;
              const server = result[index];
              if (!server) return;
              restored[server.server_id] = {
                kind: server.status === "verified" ? "configuration" : "verification",
                value: status.value,
              };
            });
            setOperations(restored);
          }
        }
      } catch (cause) {
        if (!signal?.aborted && !isStaleRequest(cause))
          setError(cause instanceof Error ? cause.message : "Could not load infrastructure");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [organizationId],
  );

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void refresh(controller.signal);
    });
    return () => {
      controller.abort();
    };
  }, [refresh]);

  useEffect(() => {
    const active = Object.entries(operations).filter(([, operation]) => operationIsActive(operation.value));
    if (!active.length || !organizationId) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const results = await Promise.allSettled(
        active.map(([serverId, operation]) =>
          operation.kind === "verification"
            ? getServerVerification(organizationId, serverId)
            : getServerConfiguration(organizationId, serverId),
        ),
      );
      if (cancelled) return;
      const completed = active.filter((_, index) => results[index].status === "fulfilled");
      if (completed.length) {
        setOperations((current) => {
          const next = { ...current };
          completed.forEach(([serverId]) => {
            const result = results[active.findIndex(([id]) => id === serverId)];
            if (result?.status === "fulfilled") next[serverId] = { ...next[serverId], value: result.value };
          });
          return next;
        });
        void refresh();
      } else setOperations((current) => ({ ...current }));
    }, 2500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [operations, organizationId, refresh]);

  const registrationReady = useMemo(
    () => name.trim() && hostname.trim() && username.trim() && fingerprint.trim() && privateKey.trim(),
    [name, hostname, username, fingerprint, privateKey],
  );

  async function submitRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organizationId || !canManage || !registrationReady) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await registerCustomerServer(organizationId, {
        name: name.trim(),
        hostname: hostname.trim(),
        port: Number(port),
        username: username.trim(),
        host_key_fingerprint: fingerprint.trim(),
        private_key: privateKey,
      });
      setName("");
      setHostname("");
      setPort("22");
      setUsername("");
      setFingerprint("");
      setNotice("Server registered. Verify it before installing the approved runtime.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not register the server");
    } finally {
      setPrivateKey("");
      setBusy(false);
    }
  }

  async function beginOperation(server: CustomerServer, kind: OperationKind) {
    if (!canManage) return;
    const confirmation =
      kind === "verification"
        ? `Verify SSH access and inspect ${server.hostname}?`
        : `Install Ownlayer’s approved Docker Compose runtime on ${server.hostname}?`;
    if (!window.confirm(confirmation)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const value =
        kind === "verification"
          ? await requestServerVerification(organizationId, server.server_id)
          : await requestServerConfiguration(organizationId, server.server_id);
      setOperations((current) => ({ ...current, [server.server_id]: { kind, value } }));
      setNotice(
        kind === "verification" ? "Server verification requested." : "Runtime configuration requested.",
      );
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start the operation");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`content-wrap ${styles.page} ${terraformFocused ? styles.terraformFocusedPage : ""}`}>
      <header className={`page-heading ${styles.heading} ${terraformFocused ? styles.hiddenHeading : ""}`}>
        <div>
          <h1>Customer infrastructure</h1>
          <p>Manage verified customer-owned VPS targets and approved runtime configuration.</p>
        </div>
        <div className={styles.headingActions}>
          <button className="secondary-button" onClick={() => void refresh()} disabled={loading}>
            Refresh
          </button>
          {canManage && (
            <button
              className="primary-button"
              onClick={() => setShowRegistration((shown) => !shown)}
              aria-expanded={showRegistration}
              aria-controls="register-server-panel"
            >
              {showRegistration ? "Close registration" : "Register VPS"}
            </button>
          )}
        </div>
      </header>
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="alert success" role="status">
          {notice}
        </p>
      )}
      {!canManage && (
        <p className="notice">Organization administrators can register and configure customer servers.</p>
      )}

      {canManage && showRegistration && !terraformFocused && (
        <section
          id="register-server-panel"
          className={`panel settings-panel ${styles.registration}`}
          aria-labelledby="register-server-title"
        >
          <header className="panel-heading">
            <div>
              <div className="eyebrow">CUSTOMER-OWNED VPS</div>
              <h2 id="register-server-title">Register a server</h2>
              <p>
                Use a dedicated non-root SSH account. Ownlayer receives the private key for server operations
                and clears it from this form after submission.
              </p>
            </div>
          </header>
          <form className="request-form" onSubmit={submitRegistration}>
            <label>
              Server name
              <input
                required
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              Hostname or IP address
              <input
                required
                maxLength={253}
                autoComplete="url"
                value={hostname}
                onChange={(event) => setHostname(event.target.value)}
              />
            </label>
            <label>
              SSH port
              <input
                required
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(event) => setPort(event.target.value)}
              />
            </label>
            <label>
              SSH username
              <input
                required
                maxLength={32}
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
              <span className="field-hint">Root login is not accepted.</span>
            </label>
            <label>
              SSH host key fingerprint
              <input
                required
                pattern="SHA256:[A-Za-z0-9+/]{43}"
                title="Use the SHA256 fingerprint reported by your SSH host key scan."
                placeholder="SHA256:…"
                value={fingerprint}
                onChange={(event) => setFingerprint(event.target.value)}
              />
            </label>
            <label>
              SSH private key
              <textarea
                required
                maxLength={16384}
                autoComplete="off"
                spellCheck={false}
                value={privateKey}
                onChange={(event) => setPrivateKey(event.target.value)}
                rows={6}
              />
            </label>
            <p className="field-hint">
              The key is never saved in browser storage. Registration only stores it encrypted for
              verification and server management.
            </p>
            <button className="primary-button" disabled={busy || !registrationReady}>
              {busy ? "Registering…" : "Register server"}
            </button>
          </form>
        </section>
      )}

      <div className={`${styles.infrastructureGrid} ${terraformFocused ? styles.terraformFocusedGrid : ""}`}>
        <section className={`panel overview-list ${styles.serversPanel}`} aria-labelledby="servers-title">
          <header className="panel-heading">
            <div>
              <h2 id="servers-title">Registered servers</h2>
            </div>
            <span>{servers.length} registered</span>
          </header>
          {loading ? (
            <p role="status">Loading organization servers…</p>
          ) : servers.length ? (
            <div className="grid">
              {servers.map((server) => {
                const operation = operations[server.server_id];
                const configurationSucceeded =
                  operation?.kind === "configuration" && operation.value.status === "succeeded";
                return (
                  <article className="panel" key={server.server_id}>
                    <header className="panel-heading">
                      <div>
                        <h3>{server.name}</h3>
                        <p>
                          {server.hostname}:{server.port} · {server.username}
                        </p>
                      </div>
                      <span className="tag">{server.status.replaceAll("_", " ")}</span>
                    </header>
                    {server.inspection && (
                      <dl className="detail-facts">
                        <div>
                          <dt>System</dt>
                          <dd>
                            {server.inspection.distribution} {server.inspection.os_version} ·{" "}
                            {server.inspection.architecture}
                          </dd>
                        </div>
                        <div>
                          <dt>Capacity</dt>
                          <dd>
                            {server.inspection.cpu_count} CPU · {formatBytes(server.inspection.memory_bytes)}{" "}
                            memory · {formatBytes(server.inspection.available_storage_bytes)} available
                          </dd>
                        </div>
                        <div>
                          <dt>Docker</dt>
                          <dd>{server.inspection.docker_version ?? "Not detected"}</dd>
                        </div>
                      </dl>
                    )}
                    {operation && (
                      <p role="status">
                        {operation.kind === "verification" ? "Verification" : "Runtime configuration"}:{" "}
                        {operationLabel(operation.value)}
                        {operation.value.status === "failed"
                          ? ". Review the server details and retry when ready."
                          : ""}
                      </p>
                    )}
                    <div className="toolbar">
                      {server.status === "pending_verification" && (
                        <button
                          className="secondary-button"
                          disabled={busy || !!(operation && operationIsActive(operation.value))}
                          onClick={() => void beginOperation(server, "verification")}
                        >
                          Verify server
                        </button>
                      )}
                      {server.status === "verified" && !configurationSucceeded && (
                        <button
                          className="primary-button"
                          disabled={
                            busy ||
                            !!(operation?.kind === "configuration" && operationIsActive(operation.value))
                          }
                          onClick={() => void beginOperation(server, "configuration")}
                        >
                          Install approved runtime
                        </button>
                      )}
                      {configurationSucceeded && <span className="tag">Runtime configured</span>}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="empty-state">No customer servers are registered in this organization.</p>
          )}
        </section>
        <aside className={styles.aside}>
          <TerraformManager isFocused={terraformFocused} onFocusChange={setTerraformFocused} />
          <section className={`panel ${styles.handover}`} aria-labelledby="infrastructure-handover-heading">
            <h2 id="infrastructure-handover-heading">Management handover</h2>
            <p>Revoking management access does not destroy your servers, repositories or persistent data.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
