import { Suspense } from "react";
import { IntegrationManager } from "./_components/integration-manager";

export default function IntegrationsPage() {
  return (
    <Suspense fallback={<main className="center-screen">Loading source control…</main>}>
      <IntegrationManager />
    </Suspense>
  );
}
