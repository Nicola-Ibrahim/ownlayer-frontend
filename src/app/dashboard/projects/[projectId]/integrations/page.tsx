import { Suspense } from "react";
import { IntegrationManager } from "./_components/integration-manager";

export default function IntegrationsPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-w-0 min-h-screen content-center justify-items-center gap-[18px] p-6 text-center">
          Loading source control…
        </main>
      }
    >
      <IntegrationManager />
    </Suspense>
  );
}
