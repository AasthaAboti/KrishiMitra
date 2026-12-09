import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { IncomeExpenseChart, ProfitChart } from "@/components/finance/charts";
import { SeasonForm } from "@/components/finance/season-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { FieldRecord } from "@/lib/api";
import { type FinanceSummary, rupees, type Season } from "@/lib/finance";
import { backendGet, getCurrentUser } from "@/lib/session";

function Stat({ label, value, tone }: { label: string; value: number; tone?: "profit" }) {
  const color = tone ? (value >= 0 ? "text-green-700" : "text-destructive") : "";
  return (
    <Card>
      <CardContent className="py-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-2xl font-bold ${color}`}>{rupees(value)}</p>
      </CardContent>
    </Card>
  );
}

// "▲ ₹9,000 (+30%)" in green, or "▼ …" in red; the arrow + sign mean colour is never the only cue.
function ChangeBadge({ row }: { row?: FinanceSummary["seasons"][number] }) {
  if (row?.in_progress) return <span className="text-muted-foreground">in progress (no sale yet)</span>;
  const change = row?.change;
  if (!change) return <span className="text-muted-foreground">first season</span>;
  const up = change.profit_change >= 0;
  return (
    <span className={up ? "text-green-700" : "text-destructive"}>
      {up ? "▲" : "▼"} {rupees(Math.abs(change.profit_change))}
      {change.profit_change_pct !== null && ` (${up ? "+" : "−"}${Math.abs(change.profit_change_pct)}%)`}
    </span>
  );
}

async function Finance() {
  if (!(await getCurrentUser())) redirect("/login");
  const [summary, seasons, fields] = await Promise.all([
    backendGet<FinanceSummary>("/finance/summary"),
    backendGet<Season[]>("/seasons"),
    backendGet<FieldRecord[]>("/fields"),
  ]);
  if (!summary || !seasons) return <p className="text-destructive">Couldn&apos;t load your accounts. Please try again.</p>;

  const chartData = summary.seasons.map((s) => ({
    label: s.label,
    income: s.totals.income,
    expense: s.totals.expense,
    profit: s.totals.profit,
  }));
  const byId = new Map(summary.seasons.map((s) => [s.id, s]));

  return (
    <>
      <div>
        <SeasonForm fields={fields ?? []} />
      </div>

      {seasons.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No seasons yet. Create one for your current crop, then add expenses (seed, fertiliser, labour…)
          and income (crop sale) as they happen.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Total income" value={summary.all_time.income} />
            <Stat label="Total expense" value={summary.all_time.expense} />
            <Stat label={summary.all_time.profit >= 0 ? "Total profit" : "Total loss"} value={summary.all_time.profit} tone="profit" />
          </div>

          {chartData.length > 0 && (
            <div className="grid gap-6 md:grid-cols-2">
              <section>
                <h2 className="mb-2 font-semibold">Income and expense by season</h2>
                <IncomeExpenseChart data={chartData} />
              </section>
              <section>
                <h2 className="mb-2 font-semibold">Profit / loss by season</h2>
                <ProfitChart data={chartData} />
              </section>
            </div>
          )}

          {/* The table is also the accessible view of the charts. */}
          <section>
            <h2 className="mb-2 font-semibold">Seasons</h2>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="p-2">Season</th>
                    <th className="p-2 text-right">Income</th>
                    <th className="p-2 text-right">Expense</th>
                    <th className="p-2 text-right">Profit</th>
                    <th className="p-2 text-right">Per ha</th>
                    <th className="p-2 text-right">vs previous</th>
                  </tr>
                </thead>
                <tbody>
                  {seasons.map((s) => (
                    <tr key={s.id} className="border-t">
                      <td className="p-2">
                        <Link href={`/finance/${s.id}`} className="font-medium text-green-700 hover:underline">
                          {s.label}
                        </Link>
                        {s.field_name && <span className="block text-xs text-muted-foreground">{s.field_name}</span>}
                      </td>
                      <td className="p-2 text-right">{rupees(s.totals.income)}</td>
                      <td className="p-2 text-right">{rupees(s.totals.expense)}</td>
                      <td className={`p-2 text-right font-semibold ${s.totals.profit >= 0 ? "text-green-700" : "text-destructive"}`}>
                        {rupees(s.totals.profit)}
                      </td>
                      <td className="p-2 text-right">{s.totals.profit_per_ha === null ? "—" : rupees(s.totals.profit_per_ha)}</td>
                      <td className="whitespace-nowrap p-2 text-right text-xs">
                        <ChangeBadge row={byId.get(s.id)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}

export default function FinancePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8">
      <div>
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/dashboard" />}>
          ← Dashboard
        </Button>
        <h1 className="mt-2 text-3xl font-bold text-green-700">Farm accounts</h1>
        <p className="text-sm text-muted-foreground">Track money in and out for each crop season.</p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Loading your accounts…</p>}>
        <Finance />
      </Suspense>
    </main>
  );
}
