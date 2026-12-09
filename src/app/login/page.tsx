import { Suspense } from "react";
import LoginForm from "@/app/login/_components/login-form";
export default function LoginPage() {
  return (
    <Suspense fallback={<main className="center-screen">Loading sign in…</main>}>
      <LoginForm />
    </Suspense>
  );
}
