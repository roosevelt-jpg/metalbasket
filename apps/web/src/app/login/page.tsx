import { googleSignInConfigured } from "@/auth";
import { AuthBack } from "@/components/auth-back";
import { LoginForm } from "./login-form";

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return <LoginScreen searchParams={searchParams} google={googleSignInConfigured()} />;
}

async function LoginScreen({
  searchParams,
  google,
}: {
  searchParams: Promise<{ error?: string }>;
  google: boolean;
}) {
  const params = await searchParams;
  const initialError =
    params.error === "AccessDenied" || params.error === "Configuration"
      ? "Sign-in could not be completed."
      : undefined;
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col justify-center px-4 py-10">
      <AuthBack />
      <LoginForm google={google} initialError={initialError} />
    </main>
  );
}
