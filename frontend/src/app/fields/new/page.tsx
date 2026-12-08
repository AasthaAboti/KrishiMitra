import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FieldForm } from "@/components/field-form";
import { getCurrentUser } from "@/lib/session";

async function NewField() {
  if (!(await getCurrentUser())) redirect("/login");
  return <FieldForm />;
}

export default function NewFieldPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-bold text-green-700">Add a field</h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <NewField />
      </Suspense>
    </main>
  );
}
