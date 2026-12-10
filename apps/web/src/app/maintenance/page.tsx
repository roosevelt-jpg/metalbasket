import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Maintenance" };

export default function MaintenancePage() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-6 py-16">
      <p className="text-sm text-[var(--gold)]">Maintenance</p>
      <h1 className="mt-2 text-3xl font-semibold">Website temporarily unavailable</h1>
      <p className="mt-3 text-[var(--text-muted)]">
        MetalBasket web is in maintenance mode. Expert Advisors on your own MT5 terminal keep trading and
        protecting positions on their own. Dashboards and settings will return when maintenance ends.
      </p>
      <p className="mt-6 text-xs text-[var(--text-muted)]">
        Admins can still reach the console. Health checks stay up for operators.
      </p>
      <Link className="mt-8 text-sm text-[var(--text)]" href="/support">
        Contact support
      </Link>
    </main>
  );
}
