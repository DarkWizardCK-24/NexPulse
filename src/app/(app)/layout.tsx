import { Suspense } from "react";
import { AppShell } from "@/components/shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="py-24 text-center text-sm text-[#8ba3ac]">Loading NexPulse…</p>}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
