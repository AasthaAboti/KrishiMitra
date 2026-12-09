import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { CategoryChart } from "@/components/finance/charts";
import { DeleteSeasonButton } from "@/components/finance/delete-season-button";
import { EntryForm } from "@/components/finance/entry-form";
import { EntryList } from "@/components/finance/entry-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CATEGORIES, rupees, type SeasonDetail, shortDate } from "@/lib/finance";
import { backendGet, getCurrentUser } from "@/lib/session";

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <Card>
      <CardContent className="py-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-xl font-bold ${tone ?? ""}`}>{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

async function Season({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) redirect("/login");
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const s = await backendGet<SeasonDetail>(`/seasons/${id}`);
  if (!s) notFound();

  const t = s.totals;
  const spent = Object.entries(s.expense_by_category).map(([k, amount]) => ({
    name: CATEGORIES.expense[k] ?? k,
    amount,
  }));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-3xl font-bold text-green-700">{s.label}</h1>
          <p className="text-sm text-muted-foreground">
            {s.field_name ?? "No field linked"}
            {s.area_hectares && ` · ${s.area_hectares} ha`} · started {shortDate(s.start_date)}
          </p>
        </div>
        <DeleteSeasonButton id={s.id} label={s.label} count={s.entries.length} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Income" value={rupees(t.income)}
          sub={s.avg_sale_price ? `${s.quintals_sold} q sold · avg ${rupees(s.avg_sale_price)}/q` : undefined} />
        <Stat label="Expense" value={rupees(t.expense)} />
        <Stat label={t.profit >= 0 ? "Profit" : "Loss"} value={rupees(t.profit)}
          tone={t.profit >= 0 ? "text-green-700" : "text-destructive"} />
        <Stat label="Profit per hectare" value={t.profit_per_ha === null ? "—" : rupees(t.profit_per_ha)}
          sub={t.profit_per_ha === null ? "Add the area to see this" : undefined} />
      </div>

      <section className="grid gap-2">
        <h2 className="font-semibold">Add an entry</h2>
        <EntryForm seasonId={s.id} />
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="grid content-start gap-2">
          <h2 className="font-semibold">Entries</h2>
          <EntryList seasonId={s.id} entries={s.entries} />
        </section>
        {spent.length > 0 && (
          <section className="grid content-start gap-2">
            <h2 className="font-semibold">Where the money went</h2>
            <CategoryChart data={spent} />
          </section>
        )}
      </div>
    </>
  );
}

export default function SeasonPage(props: PageProps<"/finance/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8">
      <div>
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/finance" />}>
          ← All seasons
        </Button>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Loading season…</p>}>
        <Season params={props.params} />
      </Suspense>
    </main>
  );
}
