import { AuthForm } from "@/components/auth-form";
import { GrassBorder } from "@/components/grass-border";

export default function SignupPage() {
  return (
    <>
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <AuthForm mode="signup" />
      </main>
      <GrassBorder />
    </>
  );
}
