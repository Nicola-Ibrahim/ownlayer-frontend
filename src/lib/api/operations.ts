import { api } from "@/lib/api/client";
import type { Operation } from "@/lib/api/contracts";

export const getOperation = (projectId: string, operationId: string, signal?: AbortSignal) =>
  api<Operation>(
    `projects/${encodeURIComponent(projectId)}/resource-operations/${encodeURIComponent(operationId)}`,
    { signal },
  );
