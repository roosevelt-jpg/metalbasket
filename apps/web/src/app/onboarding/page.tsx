import { auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-semibold">Onboarding</h1>
      <p className="mt-3 text-sm text-[var(--text-muted)]">
        Signed in as {session.user.email}. The stepper for referral verification is added in the next session.
      </p>
    </main>
  );
}
