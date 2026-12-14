import { AuthForm } from "@/components/auth-form";
import { GrassBorder } from "@/components/grass-border";

export default function LoginPage() {
  return (
    <>
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <AuthForm mode="login" />
      </main>
      <GrassBorder />
    </>
  );
}
