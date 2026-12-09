import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SoilChart } from "@/components/dashboard/soil-chart";
import { DeleteFieldButton } from "@/components/delete-field-button";
import { FarmScene } from "@/components/farm3d";
import { ProfitChart } from "@/components/finance/charts";
import { LogoutButton } from "@/components/logout-button";
import { FieldsOverviewMap } from "@/components/map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardData } from "@/lib/api";
import { cropIcon, cropName } from "@/lib/crops";
import { rupees } from "@/lib/finance";
import { backendGet, getCurrentUser } from "@/lib/session";

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

function FieldCard({ field }: { field: DashboardData["fields"][number] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <span>{field.name}</span>
          <Badge variant="secondary">{field.area_hectares} ha</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm">
          {field.crop ? (
            <>
              Growing: <span className="font-medium">{cropIcon(field.crop)} {cropName(field.crop)}</span>
            </>
          ) : (
            <span className="text-muted-foreground">No crop chosen yet</span>
          )}
        </p>
        {(field.latest_season || field.price) && (
          <div className="grid gap-1 rounded-md bg-muted/50 p-2 text-xs">
            {field.latest_season && (
              <Link href={`/finance/${field.latest_season.id}`} className="hover:underline">
                📒 {field.latest_season.label}:{" "}
                {field.latest_season.in_progress ? (
                  <span className="text-muted-foreground">in progress</span>
                ) : (
                  <span className={field.latest_season.profit >= 0 ? "text-green-700" : "text-destructive"}>
                    {field.latest_season.profit >= 0 ? "profit " : "loss "}
                    {rupees(Math.abs(field.latest_season.profit))}
                  </span>
                )}
              </Link>
            )}
            {field.price && (
              <Link href={`/market?commodity=${encodeURIComponent(field.price.commodity)}`} className="hover:underline">
                💰 {field.price.commodity}: {rupees(field.price.median_modal)}/q typical · {field.price.mandis} mandis
              </Link>
            )}
          </div>
        )}
        <div className="grid grid-cols-4 gap-3 text-sm">
          <Stat label="N" value={field.nitrogen} />
          <Stat label="P" value={field.phosphorus} />
          <Stat label="K" value={field.potassium} />
          <Stat label="pH" value={field.ph} />
          <Stat label="Temp" value={`${field.temperature} °C`} />
          <Stat label="Humidity" value={`${field.humidity}%`} />
          <Stat label="Rain" value={`${field.rainfall} mm`} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" nativeButton={false} render={<Link href={`/fields/${field.id}/recommend`} />}>
            Crop advice
          </Button>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href={`/fields/${field.id}/edit`} />}
          >
            Edit
          </Button>
          <DeleteFieldButton id={field.id} name={field.name} />
        </div>
      </CardContent>
    </Card>
  );
}

function Tile({ label, value, sub, href, tone }: { label: string; value: string; sub?: string; href?: string; tone?: string }) {
  const body = (
    <Card className="h-full transition-colors hover:bg-muted/40">
      <CardContent className="py-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-2xl font-bold ${tone ?? ""}`}>{value}</p>
        {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

// Reads the login cookie, so it must run per request (inside <Suspense>).
async function Dashboard() {
  const user = await getCurrentUser();
  if (!user) redirect("/login"); // not logged in -> send to login page
  const data = await backendGet<DashboardData>("/dashboard");
  const fields = data?.fields ?? [];
  const priced = fields.find((f) => f.price)?.price ?? null;
  const finished = data?.seasons.filter((x) => !x.in_progress) ?? [];
  const lastDone = finished.at(-1);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-green-700">
            Namaste, {user.full_name.split(" ")[0]}!
          </h1>
          <p className="text-sm text-muted-foreground">
            {user.email} · <span className="capitalize">{user.role}</span>
          </p>
        </div>
        <LogoutButton />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Your fields</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" nativeButton={false} render={<Link href="/finance" />}>
            📒 Accounts
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/market" />}>
            💰 Mandi prices
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/chat" />}>
            💬 Ask advisor
          </Button>
          <Button nativeButton={false} render={<Link href="/fields/new" />}>
            Add field
          </Button>
        </div>
      </div>

      {fields.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            No fields yet. Add your first field to get crop advice.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label="Fields" value={`${data?.field_count}`} sub={`${data?.total_area_ha} ha in total`} />
            <Tile label={(data?.money.profit ?? 0) >= 0 ? "All-time profit" : "All-time loss"}
              value={rupees(data?.money.profit ?? 0)} href="/finance"
              tone={(data?.money.profit ?? 0) >= 0 ? "text-green-700" : "text-destructive"}
              sub={`${rupees(data?.money.income ?? 0)} in · ${rupees(data?.money.expense ?? 0)} out`} />
            <Tile label="Last finished season" value={lastDone ? rupees(lastDone.profit) : "—"}
              sub={lastDone?.label ?? "No harvest recorded yet"} href="/finance"
              tone={lastDone ? (lastDone.profit >= 0 ? "text-green-700" : "text-destructive") : undefined} />
            <Tile label={priced ? `${priced.commodity} today` : "Your crop price"}
              value={priced ? `${rupees(priced.median_modal)}/q` : "—"}
              href={priced ? `/market?commodity=${encodeURIComponent(priced.commodity)}` : "/market"}
              sub={priced ? (priced.change_pct === null ? `${priced.mandis} mandis` :
                `${priced.change_pct >= 0 ? "▲" : "▼"} ${Math.abs(priced.change_pct)}% vs previous day`) : "Choose a crop for a field"} />
          </div>

          <section className="grid gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 className="text-xl font-semibold">Your farm in 3D</h2>
              <p className="text-xs text-muted-foreground">
                <span className="pointer-fine:hidden">Two fingers to turn and zoom · tap a field for crop advice</span>
                <span className="hidden pointer-fine:inline">Drag to turn · scroll to zoom · click a field for crop advice</span>
              </p>
            </div>
            <FarmScene fields={fields} />
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <section>
              <h2 className="mb-2 font-semibold">Soil nutrients by field (kg/ha)</h2>
              <SoilChart data={fields.map((f) => ({ name: f.name, nitrogen: f.nitrogen, phosphorus: f.phosphorus, potassium: f.potassium }))} />
            </section>
            <section>
              <h2 className="mb-2 font-semibold">Profit / loss by season</h2>
              {data?.seasons.length ? (
                <ProfitChart data={data.seasons.map((x) => ({ label: x.label, profit: x.profit, income: 0, expense: 0 }))} />
              ) : (
                <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  No seasons yet. <Link href="/finance" className="text-green-700 hover:underline">Start tracking money</Link>.
                </p>
              )}
            </section>
          </div>

          <h2 className="text-xl font-semibold">Map and field details</h2>
          <FieldsOverviewMap fields={fields} />
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <FieldCard key={f.id} field={f} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-10">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Dashboard />
      </Suspense>
    </main>
  );
}
