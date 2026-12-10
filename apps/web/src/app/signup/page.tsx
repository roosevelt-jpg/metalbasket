import { googleSignInConfigured } from "@/auth";
import { SignupForm } from "./signup-form";

export default function SignupPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[420px] items-center px-4 py-10">
      <SignupForm google={googleSignInConfigured()} />
    </main>
  );
}
