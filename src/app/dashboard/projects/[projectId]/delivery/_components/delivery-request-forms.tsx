import type { FormEvent } from "react";
import { buttonClassName } from "@/components/ui/button";
import { requestFormClassName } from "@/components/ui/form-layout";
import type { Build, Environment } from "@/lib/api/contracts";
import type { ProjectService } from "@/lib/api/services";

export type BuildArchitecture = "linux_amd64" | "linux_arm64";

export function BuildRequestForm({
  services,
  serviceId,
  onServiceChange,
  sourceRef,
  onSourceRefChange,
  architecture,
  onArchitectureChange,
  selectedService,
  busy,
  canMutate,
  onSubmit,
}: {
  services: ProjectService[];
  serviceId: string;
  onServiceChange: (serviceId: string) => void;
  sourceRef: string;
  onSourceRefChange: (sourceRef: string) => void;
  architecture: BuildArchitecture;
  onArchitectureChange: (architecture: BuildArchitecture) => void;
  selectedService: ProjectService | undefined;
  busy: boolean;
  canMutate: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form className={requestFormClassName()} onSubmit={onSubmit}>
      <label>
        Service
        <select value={serviceId} onChange={(event) => onServiceChange(event.target.value)} required>
          <option value="">Select service</option>
          {services.map((service) => (
            <option key={service.service_id} value={service.service_id}>
              {service.specification.service_name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Source branch or revision
        <input
          required
          value={sourceRef}
          onChange={(event) => onSourceRefChange(event.target.value)}
          placeholder="main"
        />
      </label>
      <label>
        Build architecture
        <select
          value={architecture}
          onChange={(event) => onArchitectureChange(event.target.value as BuildArchitecture)}
        >
          <option value="linux_amd64">Linux amd64</option>
          <option value="linux_arm64">Linux arm64</option>
        </select>
      </label>
      {selectedService && (
        <p className="field-hint">
          Uses {selectedService.specification.dockerfile} with build context{" "}
          {selectedService.specification.build_context} from the registered service configuration.
        </p>
      )}
      <button
        className={buttonClassName("primary")}
        disabled={busy || !canMutate || !selectedService || !sourceRef.trim()}
      >
        Queue build
      </button>
    </form>
  );
}

export function DeploymentRequestForm({
  environments,
  environmentId,
  onEnvironmentChange,
  selectedEnvironment,
  selectedBuild,
  busy,
  canDeploy,
  onDeploy,
}: {
  environments: Environment[];
  environmentId: string;
  onEnvironmentChange: (environmentId: string) => void;
  selectedEnvironment: Environment | undefined;
  selectedBuild: Build | undefined;
  busy: boolean;
  canDeploy: boolean;
  onDeploy: (build: Build) => void;
}) {
  return (
    <div className={requestFormClassName()}>
      <label>
        Target environment
        <select value={environmentId} onChange={(event) => onEnvironmentChange(event.target.value)}>
          <option value="">Select configured environment</option>
          {environments.map((environment) => (
            <option value={environment.id} key={environment.id}>
              {environment.name}
              {environment.domain ? ` · ${environment.domain}` : ""}
            </option>
          ))}
        </select>
      </label>
      <p className="field-hint">
        {selectedEnvironment?.customer_server_id
          ? `Assigned customer server ${selectedEnvironment.customer_server_id.slice(0, 8)}.`
          : "This environment has no customer server assigned yet."}
      </p>
      <button
        className={buttonClassName("primary")}
        disabled={busy || !canDeploy || !selectedBuild}
        onClick={() => selectedBuild && onDeploy(selectedBuild)}
      >
        {busy
          ? "Submitting…"
          : `Deploy latest successful build${selectedEnvironment?.name === "production" ? " to production" : " to development"}`}
      </button>
    </div>
  );
}
