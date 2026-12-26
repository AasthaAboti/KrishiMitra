import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { RecommendationList } from "@/components/recommendation-list";
import { Button } from "@/components/ui/button";
import type { FieldRecord, Recommendation } from "@/lib/api";
import { backendGet, getCurrentUser } from "@/lib/session";

async function Recommendations({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) redirect("/login");
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const field = await backendGet<FieldRecord>(`/fields/${id}`);
  if (!field) notFound();
  const data = await backendGet<Recommendation>(`/fields/${id}/recommendations`);

  return (
    <>
      <div>
        <h1 className="text-3xl font-bold text-primary">Best crops for {field.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Based on your soil (N {field.nitrogen}, P {field.phosphorus}, K {field.potassium}, pH{" "}
          {field.ph}) and climate ({field.temperature} °C, {field.humidity}% humidity,{" "}
          {field.rainfall} mm rain).
        </p>
      </div>
      {data ? (
        <>
          <RecommendationList fieldId={field.id} data={data} chosen={field.crop} />
          <p className="text-xs text-muted-foreground">
            Profit is an estimate, not a promise. Harvest: all-India average from the Ministry of Agriculture. Price:
            middle mandi price of the last week, which may change by harvest time. Cost: government figures, including
            your family&apos;s labour but not rent for your own land.
          </p>
          <p className="text-xs text-muted-foreground">
            ▲ helped this crop · ▼ counted against it. Model: {data.model.model_name.replace("_", " ")},{" "}
            {Math.round(data.model.metrics.test_accuracy * 100)}% accurate on test data.
          </p>
        </>
      ) : (
        <p className="text-destructive">Couldn&apos;t get recommendations right now. Please try again.</p>
      )}
    </>
  );
}

export default function RecommendPage(props: PageProps<"/fields/[id]/recommend">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-10">
      <div>
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/dashboard" />}>
          ← Dashboard
        </Button>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Thinking about your field…</p>}>
        <Recommendations params={props.params} />
      </Suspense>
    </main>
  );
}
