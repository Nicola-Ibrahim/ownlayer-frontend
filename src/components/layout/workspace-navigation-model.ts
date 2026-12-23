export const configureLinks = [
  ["integrations", "Source control"],
  ["repositories", "Repositories"],
  ["services", "Services"],
  ["environments", "Environments"],
  ["hosting", "Hosting setup"],
] as const;
export const operateLinks = [
  ["delivery", "Delivery"],
  ["infrastructure", "Infrastructure"],
  ["resources", "Temporary resources"],
  ["activity", "Activity"],
] as const;
export const manageLinks = [["settings", "Settings & access"]] as const;

export const navItemBaseClassName =
  "nav-item flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md border-0 px-3 py-1.5 text-left text-xs font-[inherit] text-ownlayer-muted";
export const navigationItemClassName = (active: boolean) =>
  `${navItemBaseClassName} max-[740px]:min-h-11 max-[740px]:rounded-lg max-[740px]:border max-[740px]:border-ownlayer-border max-[740px]:px-3 max-[740px]:py-0 max-[740px]:text-sm [&.active_.nav-icon]:text-ownlayer-accent ${active ? "active bg-ownlayer-selection text-ownlayer-text max-[740px]:border-ownlayer-selection" : "hover:bg-ownlayer-surface-hover hover:text-ownlayer-text"}`;

type ConfigureName = (typeof configureLinks)[number][0];
type OperateName = (typeof operateLinks)[number][0];
type ManageName = (typeof manageLinks)[number][0];
export type NavName =
  | ConfigureName
  | OperateName
  | ManageName
  | "overview"
  | "projects"
  | "project"
  | "panel"
  | "logout";

export function navigationLabel(active: string) {
  return (
    [...configureLinks, ...operateLinks, ...manageLinks].find(([id]) => id === active)?.[1] ?? "Overview"
  );
}
