import { AuthBack } from "@/components/auth-back";
import { signInMailIsConsole } from "@/server/mail";
import { VerifyPanel } from "./verify-panel";

export const dynamic = "force-dynamic";

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const params = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col justify-center px-4 py-10">
      <AuthBack />
      <VerifyPanel email={params.email ?? "your inbox"} consoleMail={signInMailIsConsole()} />
    </main>
  );
}
