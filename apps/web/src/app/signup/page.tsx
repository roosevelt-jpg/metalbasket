import { googleSignInConfigured } from "@/auth";
import { AuthBack } from "@/components/auth-back";
import { SignupForm } from "./signup-form";

export default function SignupPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col justify-center px-4 py-10">
      <AuthBack />
      <SignupForm google={googleSignInConfigured()} />
    </main>
  );
}
