export type Project = {
  id: string;
  name: string;
  team: string;
  repos: string[];
  envs: string[];
  resources: number;
};
export const projects: Project[] = [
  {
    id: "payments",
    name: "Payments Platform",
    team: "Commerce Engineering",
    repos: ["checkout-api", "payment-webhooks", "billing-worker"],
    envs: ["development", "staging", "production"],
    resources: 4,
  },
  {
    id: "developer-portal",
    name: "Developer Portal",
    team: "Developer Experience",
    repos: ["portal-web", "platform-api"],
    envs: ["development", "staging"],
    resources: 2,
  },
  {
    id: "customer-data",
    name: "Customer Data",
    team: "Data Platform",
    repos: ["customer-events", "warehouse-models", "profile-service", "data-contracts"],
    envs: ["development", "staging", "production"],
    resources: 7,
  },
  {
    id: "mobile-app",
    name: "Mobile App",
    team: "Product Engineering",
    repos: ["ios-client", "android-client"],
    envs: ["development", "qa"],
    resources: 1,
  },
  {
    id: "observability",
    name: "Observability",
    team: "Platform Operations",
    repos: ["service-health", "infra-modules"],
    envs: ["staging", "production"],
    resources: 3,
  },
];
export const sections = [
  ["overview", "Overview"],
  ["repositories", "Repositories"],
  ["delivery", "Delivery"],
  ["resources", "Resources"],
  ["activity", "Activity"],
  ["integrations", "Integrations"],
  ["settings", "Project settings"],
  ["account", "My account"],
];
export const names = ["Nicolai Ibrahim", "Maya Chen", "Alex Rivera", "Sam Okafor"];
export const times = ["2 minutes ago", "18 minutes ago", "1 hour ago", "3 hours ago", "Yesterday"];

export function resourceRows(project: Project) {
  return Array.from({ length: Math.min(project.resources, 5) }, (_, i) => ({
    id: `db-${project.id}-${String(i + 1).padStart(3, "0")}`,
    name: [
      "checkout-integration-test",
      "feature-ledger-v2",
      "staging-smoke-test",
      "billing-migration-check",
      "local-debug-session",
    ][i],
    state: ["Ready", "Ready", "Provisioning", "Ready", "Failed"][i],
    expires: ["in 5 days", "in 2 days", "in 11 hours", "in 6 days", "Expired"][i],
  }));
}
