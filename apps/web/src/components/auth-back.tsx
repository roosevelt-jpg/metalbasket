import Link from "next/link";

export function AuthBack() {
  return (
    <Link
      href="/"
      className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm text-[var(--text-muted)] no-underline hover:text-[var(--text)]"
    >
      <span aria-hidden>←</span>
      Back
    </Link>
  );
}
