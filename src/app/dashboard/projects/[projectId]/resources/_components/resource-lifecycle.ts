import type { Resource, ResourceOption } from "@/lib/api/contracts";
import { deleteResource, renewResource } from "@/lib/api/resources";

export function getLeaseExtensionChoices(resource: Resource, options: ResourceOption[], now: number) {
  const maximum = options
    .filter(
      (option) =>
        option.template_id === resource.template_id &&
        option.target_id === resource.target_id &&
        option.size.id === resource.size_id,
    )
    .reduce((max, option) => Math.max(max, option.max_lifetime_seconds), 0);
  const created = Date.parse(resource.created_at);
  const expiry = Date.parse(resource.expires_at);
  if (!maximum || Number.isNaN(created) || Number.isNaN(expiry)) return [];
  return [7200, 14400, 28800, 43200, 86400].filter(
    (seconds) => seconds <= maximum && created + seconds * 1000 > expiry && created + seconds * 1000 > now,
  );
}

export const resourceLeaseExpiry = (resource: Resource, seconds: number) =>
  new Date(Date.parse(resource.created_at) + seconds * 1000).toISOString();

export const renewResourceLease = (resource: Resource, seconds: number) =>
  renewResource(resource.id, resource.revision, resourceLeaseExpiry(resource, seconds));

export const requestResourceDeletion = (resource: Resource) => deleteResource(resource.id);

export const canManageResource = (resource: Resource, userId?: string, projectRole?: string) =>
  projectRole === "admin" || (!!userId && resource.owner_id === userId);

export const resourceDeletionConfirmation = (resource: Resource) =>
  `Delete ${resource.display_name}? This permanently removes its database container, volume, and data. This cannot be undone.`;
