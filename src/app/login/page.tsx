import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

// A fixed, made-up day of response times for the sign-in illustration.
const BEATS = [34, 38, 31, 42, 36, 40, 33, 30, 45, 39, 35, 41, 37, 32, 44, 38, 36, 40, 34, 47, 52, 100, 64, 41, 36, 33, 39, 35, 42, 37, 34, 38];

function Brand() {
  return (
    <p className="relative flex items-center gap-2.5 text-[1.1rem] font-semibold tracking-[-0.02em]">
      <span className="grid size-8 place-items-center rounded-lg bg-ice/10 text-ice ring-1 ring-ice/30">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="size-[18px]">
          <path d="M2.5 10h3.5l2-4.5 3.5 9 2-4.5h4" />
        </svg>
      </span>
      <span>
        Nex<span className="text-ice">Pulse</span>
      </span>
    </p>
  );
}

export default function SignInPage() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section aria-hidden className="relative hidden overflow-hidden border-r border-line bg-deep lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -top-32 -left-24 h-80 w-[40rem] rounded-full bg-ok opacity-[0.08] blur-3xl" />
        <Brand />
        <div className="relative">
          <p className="max-w-[18ch] text-[2.6rem] leading-[1.1] font-semibold tracking-[-0.025em] text-balance">
            Know the moment your API stops answering.
          </p>
          <div className="scope mt-10 flex h-36 items-end gap-[3px] rounded-xl px-2 pt-4 pb-2 ring-1 ring-line-soft" style={{ backgroundSize: "calc(100% / 32) 25%" }}>
            {BEATS.map((h, i) => (
              <span
                key={i}
                className={`pulse-bar flex-1 rounded-[3px] ${i === 21 ? "bg-bad" : i === 22 ? "bg-warn" : "bg-ok"}`}
                style={{ height: `${h}%`, animationDelay: `${i * 18}ms` }}
              />
            ))}
          </div>
          <p className="mt-4 text-sm text-muted">Real checks every few minutes, an incident and an email the moment something breaks.</p>
        </div>
        <p className="relative text-xs text-faint">API health monitoring</p>
      </section>
      <div className="grid place-items-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="lg:hidden">
            <Brand />
          </div>
          <h1 className="mt-8 text-[1.875rem] leading-tight font-semibold tracking-[-0.02em] lg:mt-0">Sign in</h1>
          <p className="mt-1.5 text-muted">Health checks, uptime and email alerts for your APIs.</p>
          <Suspense fallback={<p className="mt-8 text-sm text-muted">Loading…</p>}>
            <SignInForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
