import { Suspense } from "react";
import LoginForm from "@/app/login/_components/login-form";
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-w-0 min-h-screen content-center justify-items-center gap-[18px] p-6 text-center">
          Loading sign in…
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
