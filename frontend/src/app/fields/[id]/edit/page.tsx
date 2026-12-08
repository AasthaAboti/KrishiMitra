import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { FieldForm } from "@/components/field-form";
import type { FieldRecord } from "@/lib/api";
import { backendGet, getCurrentUser } from "@/lib/session";

async function EditField({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) redirect("/login");
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const field = await backendGet<FieldRecord>(`/fields/${id}`);
  if (!field) notFound(); // not found, or belongs to someone else
  return <FieldForm initial={field} />;
}

export default function EditFieldPage(props: PageProps<"/fields/[id]/edit">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-bold text-green-700">Edit field</h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <EditField params={props.params} />
      </Suspense>
    </main>
  );
}
