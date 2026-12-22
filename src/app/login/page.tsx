import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-12">
      <div className="w-full max-w-sm">
        <p className="text-[1.15rem] font-semibold tracking-[-0.02em]">
          Nex<span className="text-ice">Pulse</span>
        </p>
        <h1 className="mt-8 text-[1.75rem] leading-tight font-semibold tracking-[-0.01em]">Sign in</h1>
        <p className="mt-1.5 text-muted">Health checks, uptime and email alerts for your APIs.</p>
        <Suspense fallback={<p className="mt-8 text-sm text-muted">Loading…</p>}>
          <SignInForm />
        </Suspense>
      </div>
    </main>
  );
}
