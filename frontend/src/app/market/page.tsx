import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import type { MarketPrice } from "@/lib/api";
import { backendGet, getCurrentUser } from "@/lib/session";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const day = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

async function Prices({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await getCurrentUser())) redirect("/login");
  const sp = await searchParams;
  const commodity = typeof sp.commodity === "string" ? sp.commodity : "";
  const state = typeof sp.state === "string" ? sp.state : "";

  const qs = new URLSearchParams({ days: "7" });
  if (commodity) qs.set("commodity", commodity);
  if (state) qs.set("state", state);
  const [commodities, states, prices] = await Promise.all([
    backendGet<string[]>("/market/commodities"),
    backendGet<string[]>("/market/states"),
    backendGet<MarketPrice[]>(`/market/prices?${qs}`),
  ]);

  if (!commodities?.length) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No market prices yet. Prices are fetched from data.gov.in every evening at 7 PM.
      </p>
    );
  }

  const select = "h-9 rounded-md border bg-transparent px-2 text-sm";
  return (
    <>
      {/* A plain GET form: choosing filters just reloads the page with ?commodity=…&state=… */}
      <form className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-sm">
          Crop
          <select name="commodity" defaultValue={commodity} className={select}>
            <option value="">All crops</option>
            {commodities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          State
          <select name="state" defaultValue={state} className={select}>
            <option value="">All states</option>
            {(states ?? []).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <Button type="submit">Show prices</Button>
      </form>

      {!prices?.length ? (
        <p className="text-sm text-muted-foreground">No prices for this choice in the last 7 days.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th className="p-2">Date</th>
                <th className="p-2">Crop</th>
                <th className="p-2">Mandi</th>
                <th className="p-2 text-right">Min</th>
                <th className="p-2 text-right">Modal</th>
                <th className="p-2 text-right">Max</th>
              </tr>
            </thead>
            <tbody>
              {prices.map((p, i) => (
                <tr key={i} className="border-t">
                  <td className="whitespace-nowrap p-2">{day(p.arrival_date)}</td>
                  <td className="p-2">
                    {p.commodity}
                    {p.variety && p.variety !== "Other" && (
                      <span className="text-muted-foreground"> · {p.variety}</span>
                    )}
                  </td>
                  <td className="p-2">
                    {p.market}
                    <span className="block text-xs text-muted-foreground">
                      {p.district}, {p.state}
                    </span>
                  </td>
                  <td className="p-2 text-right">{rupees(p.min_price)}</td>
                  <td className="p-2 text-right font-semibold text-green-700">{rupees(p.modal_price)}</td>
                  <td className="p-2 text-right">{rupees(p.max_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function MarketPage(props: PageProps<"/market">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-4 py-8">
      <div>
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/dashboard" />}>
          ← Dashboard
        </Button>
        <h1 className="mt-2 text-3xl font-bold text-green-700">Mandi prices</h1>
        <p className="text-sm text-muted-foreground">
          Daily prices from data.gov.in (Agmarknet), in rupees per quintal (100 kg). Modal = the most
          common price that day.
        </p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Loading prices…</p>}>
        <Prices searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
