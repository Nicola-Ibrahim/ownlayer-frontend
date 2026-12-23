import { Suspense } from "react";
import AcceptInvitationForm from "./_components/accept-invitation-form";

export default function AcceptInvitationPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-w-0 min-h-screen content-center justify-items-center gap-[18px] p-6 text-center">
          Loading invitation…
        </main>
      }
    >
      <AcceptInvitationForm />
    </Suspense>
  );
}
