import { api } from "@/lib/api/client";
import type { Operation } from "@/lib/api/contracts";

export const getOperation = (operationId: string, signal?: AbortSignal) =>
  api<Operation>(`operations/${encodeURIComponent(operationId)}`, { signal });
