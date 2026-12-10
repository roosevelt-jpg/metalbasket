import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-6 py-16">
      <p className="text-sm text-[var(--text-muted)]">404</p>
      <h1 className="mt-2 text-3xl font-semibold">Page not found</h1>
      <p className="mt-3 text-[var(--text-muted)]">
        That address is not part of MetalBasket. The trading Expert Advisor on your own terminal is not affected.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link className="rounded-md bg-[var(--primary)] px-4 py-3 text-[var(--on-primary)] no-underline" href="/">
          Home
        </Link>
        <Link className="rounded-md border border-[var(--border)] px-4 py-3 text-[var(--text)] no-underline" href="/app">
          Dashboard
        </Link>
      </div>
    </main>
  );
}
