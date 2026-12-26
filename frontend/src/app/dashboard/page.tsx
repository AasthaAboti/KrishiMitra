import {
  ArrowUpRight,
  CalendarCheck,
  Droplets,
  IndianRupee,
  LandPlot,
  Plus,
  Sprout,
  Thermometer,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertBanner } from "@/components/alerts/alert-banner";
import { AlertBell } from "@/components/alerts/alert-bell";
import { SoilChart } from "@/components/dashboard/soil-chart";
import { FarmScene } from "@/components/farm3d";
import { FieldName } from "@/components/field-name";
import { ProfitChart } from "@/components/finance/charts";
import { LogoutButton } from "@/components/logout-button";
import { WeatherStrip } from "@/components/weather/weather-strip";
import type { Alerts, DashboardData, Weather } from "@/lib/api";
import { cropIcon, cropName, SOIL_TYPES } from "@/lib/crops";
import { rupees } from "@/lib/finance";
import { backendGet, getCurrentUser } from "@/lib/session";

type Field = DashboardData["fields"][number];

// ---------- small building blocks ----------

// A dark rounded panel: the basic surface of this theme.
function Panel({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={`rounded-2xl border bg-card p-5 ${className}`}>{children}</div>;
}

const NAV = [
  { href: "/dashboard", label: "Overview" },
  { href: "/finance", label: "Accounts" },
  { href: "/market", label: "Mandi prices" },
  { href: "/weather", label: "Weather" },
  { href: "/chat", label: "Ask advisor" },
];

function TopBar({ name, unread }: { name: string; unread: number }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/dashboard" className="flex items-center gap-2 text-lg font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Sprout className="size-5" />
          </span>
          KrishiMitra
        </Link>
        {/* Pill tabs: the current page is highlighted. */}
        <nav className="flex flex-wrap gap-1 rounded-full border bg-card p-1" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={n.href === "/dashboard" ? "page" : undefined}
              className="rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-secondary aria-[current=page]:text-foreground">
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-3">
        <Link href="/fields/new"
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[0_0_24px_-4px] shadow-primary/60 transition hover:brightness-110">
          <Plus className="size-4" /> Add field
        </Link>
        <AlertBell unread={unread} />
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-full bg-secondary text-sm font-semibold" aria-hidden>
            {name.charAt(0).toUpperCase()}
          </span>
          <span className="hidden text-sm sm:inline">{name}</span>
        </div>
        <LogoutButton compact className="rounded-full" />
      </div>
    </header>
  );
}

const TONES = {
  green: "bg-emerald-500/15 text-emerald-300",
  amber: "bg-amber-500/15 text-amber-300",
  violet: "bg-violet-500/15 text-violet-300",
  blue: "bg-sky-500/15 text-sky-300",
};

// Summary tile: label + coloured icon on top, big number, a note and "View more".
function Tile({ label, value, sub, href, icon: Icon, tone, valueTone }: {
  label: string; value: string; sub: React.ReactNode; href?: string;
  icon: React.ComponentType<{ className?: string }>; tone: keyof typeof TONES; valueTone?: string;
}) {
  const body = (
    <Panel className="group flex h-full flex-col gap-3 transition-colors hover:border-primary/30">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${TONES[tone]}`}>
          <Icon className="size-4.5" />
        </span>
      </div>
      <p className={`text-3xl font-semibold tracking-tight ${valueTone ?? ""}`}>{value}</p>
      <div className="mt-auto flex items-end justify-between gap-2 text-xs text-muted-foreground">
        <span>{sub}</span>
        {href && (
          <span className="inline-flex shrink-0 items-center gap-0.5 transition-colors group-hover:text-foreground">
            View <ArrowUpRight className="size-3.5" />
          </span>
        )}
      </div>
    </Panel>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}

function Reading({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-secondary/70 px-3 py-2">
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </div>
      <div className="mt-0.5 font-medium">{value}</div>
    </div>
  );
}

// One field: a real field photo on top with name/crop/area, then readings and crop advice.
function FieldCard({ field }: { field: Field }) {
  return (
    <article className="overflow-hidden rounded-2xl border bg-card">
      <div className="relative h-40">
        {/* eslint-disable-next-line @next/next/no-img-element -- small static photo, no resizing needed */}
        <img src="/images/field.jpg" alt="" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/40 to-transparent" />
        <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2">
          <div className="min-w-0 flex-1">
            <FieldName id={field.id} name={field.name} />
            <p className="text-sm text-foreground/80">
              {field.crop ? `${cropIcon(field.crop)} ${cropName(field.crop)}` : "Empty field · ready to sow"}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-black/50 px-2.5 py-1 text-xs backdrop-blur">{field.area_hectares} ha</span>
        </div>
      </div>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-sm text-muted-foreground">
          {field.length_m} m × {field.breadth_m} m
          {field.soil_type && <> · {SOIL_TYPES[field.soil_type] ?? field.soil_type} soil</>}
        </p>
        {(field.latest_season || field.price) && (
          <div className="grid gap-1.5 text-sm">
            {field.latest_season && (
              <Link href={`/finance/${field.latest_season.id}`} className="flex justify-between gap-2 hover:underline">
                <span className="text-muted-foreground">{field.latest_season.label}</span>
                {field.latest_season.in_progress ? (
                  <span className="text-muted-foreground">in progress</span>
                ) : (
                  <span className={field.latest_season.profit >= 0 ? "text-primary" : "text-destructive"}>
                    {field.latest_season.profit >= 0 ? "profit " : "loss "}
                    {rupees(Math.abs(field.latest_season.profit))}
                  </span>
                )}
              </Link>
            )}
            {field.price && (
              <Link href={`/market?commodity=${encodeURIComponent(field.price.commodity)}`}
                className="flex justify-between gap-2 hover:underline">
                <span className="text-muted-foreground">{field.price.commodity} at mandi</span>
                <span>{rupees(field.price.median_modal)}/q</span>
              </Link>
            )}
          </div>
        )}
        <div className="grid grid-cols-4 gap-2 text-sm">
          <Reading icon={Sprout} label="N" value={`${field.nitrogen}`} />
          <Reading icon={Sprout} label="P" value={`${field.phosphorus}`} />
          <Reading icon={Sprout} label="K" value={`${field.potassium}`} />
          <Reading icon={Droplets} label="pH" value={`${field.ph}`} />
          <Reading icon={Thermometer} label="Temp" value={`${field.temperature}°C`} />
          <Reading icon={Droplets} label="Humidity" value={`${field.humidity}%`} />
          <div className="col-span-2">
            <Reading icon={Droplets} label="Rain" value={`${field.rainfall} mm`} />
          </div>
        </div>
        <Link href={`/fields/${field.id}/recommend`}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-110">
          <Sprout className="size-4" /> Crop advice
        </Link>
      </div>
    </article>
  );
}

// ---------- page ----------

// Reads the login cookie, so it must run per request (inside <Suspense>).
async function Dashboard() {
  const user = await getCurrentUser();
  if (!user) redirect("/login"); // not logged in -> send to login page
  const [data, weather, alerts] = await Promise.all([
    backendGet<DashboardData>("/dashboard"),
    backendGet<Weather>("/weather"), // null if the weather service is down: the strip is just left out
    backendGet<Alerts>("/alerts"),
  ]);
  const fields = data?.fields ?? [];
  const pricedField = fields.find((f) => f.price && f.crop);
  const priced = pricedField?.price ?? null;
  const finished = data?.seasons.filter((x) => !x.in_progress) ?? [];
  const lastDone = finished.at(-1);
  const profit = data?.money.profit ?? 0;
  const firstName = user.full_name.split(" ")[0];

  return (
    <>
      <TopBar name={user.full_name} unread={alerts?.unread ?? 0} />

      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-muted-foreground">Namaste, {firstName}! Here is how your farm is doing.</p>
      </div>

      {alerts && <AlertBanner alerts={alerts} />}

      {fields.length === 0 ? (
        <>
        <Panel className="py-12 text-center text-muted-foreground">
          No fields yet. <Link href="/fields/new" className="text-primary hover:underline">Add your first field</Link> to get crop advice.
        </Panel>
        {weather && <WeatherStrip weather={weather} />}
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Tile label="Your fields" value={`${data?.field_count}`} icon={LandPlot} tone="green"
              sub={`${data?.total_area_ha} ha in total`} />
            <Tile label={profit >= 0 ? "All-time profit" : "All-time loss"} value={rupees(profit)} href="/finance"
              icon={IndianRupee} tone="amber" valueTone={profit >= 0 ? "text-primary" : "text-destructive"}
              sub={`${rupees(data?.money.income ?? 0)} in · ${rupees(data?.money.expense ?? 0)} out`} />
            <Tile label="Last harvest" value={lastDone ? rupees(lastDone.profit) : "—"} href="/finance"
              icon={CalendarCheck} tone="violet"
              valueTone={lastDone ? (lastDone.profit >= 0 ? "text-primary" : "text-destructive") : undefined}
              sub={lastDone?.label ?? "No harvest recorded yet"} />
            <Tile label={pricedField?.crop ? `${cropName(pricedField.crop)} price today` : "Your crop price"}
              value={priced ? `${rupees(priced.median_modal)}/q` : "—"} icon={priced && (priced.change_pct ?? 0) < 0 ? TrendingDown : TrendingUp}
              tone="blue" href={priced ? `/market?commodity=${encodeURIComponent(priced.commodity)}` : "/market"}
              sub={priced ? (priced.change_pct === null ? `${priced.mandis} mandis` :
                `${priced.change_pct >= 0 ? "▲" : "▼"} ${Math.abs(priced.change_pct)}% vs previous day`) : "Choose a crop for a field"} />
          </div>

          {weather && <WeatherStrip weather={weather} />}

          <Panel className="grid gap-3 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 px-1">
              <h2 className="text-lg font-semibold">Your farm in 3D</h2>
              <p className="text-xs text-muted-foreground">
                <span className="pointer-fine:hidden">Two fingers to turn and zoom · tap a field for crop advice</span>
                <span className="hidden pointer-fine:inline">Drag to turn · scroll to zoom · click a field for crop advice</span>
              </p>
            </div>
            <FarmScene fields={fields} weather={weather} />
          </Panel>

          <div className="grid gap-4 md:grid-cols-2">
            <Panel>
              <h2 className="mb-3 font-semibold">Soil nutrients by field <span className="font-normal text-muted-foreground">(kg/ha)</span></h2>
              <SoilChart data={fields.map((f) => ({ name: f.name, nitrogen: f.nitrogen, phosphorus: f.phosphorus, potassium: f.potassium }))} />
            </Panel>
            <Panel>
              <h2 className="mb-3 font-semibold">Profit / loss by season</h2>
              {data?.seasons.length ? (
                <ProfitChart data={data.seasons.map((x) => ({ label: x.label, profit: x.profit, income: 0, expense: 0 }))} />
              ) : (
                <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                  No seasons yet. <Link href="/finance" className="text-primary hover:underline">Start tracking money</Link>.
                </p>
              )}
            </Panel>
          </div>

          <section className="grid gap-4">
            <h2 className="text-lg font-semibold">Field details</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {fields.map((f) => (
                <FieldCard key={f.id} field={f} />
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}

export default function DashboardPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
        <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
          <Dashboard />
        </Suspense>
      </main>
    </div>
  );
}
