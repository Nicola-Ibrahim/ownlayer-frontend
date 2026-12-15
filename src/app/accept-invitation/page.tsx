import { Suspense } from "react";
import AcceptInvitationForm from "./_components/accept-invitation-form";

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={<main className="center-screen">Loading invitation…</main>}>
      <AcceptInvitationForm />
    </Suspense>
  );
}
