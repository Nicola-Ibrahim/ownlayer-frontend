import { api } from "@/lib/api/client";
import type { Activity } from "@/lib/api/contracts";
import type { Page } from "@/lib/api/pagination";

export const listProjectActivity = async (projectId: string, cursor?: string | null, signal?: AbortSignal): Promise<Page<Activity> & { next_cursor: string | null }> => {
  const query = new URLSearchParams({ limit: "25" });
  if (cursor) query.set("cursor", cursor);
  const page = await api<Page<Activity>>(`projects/${projectId}/activity?${query}`, { signal });
  return { ...page, next_cursor: page.next_cursor ?? null };
};
