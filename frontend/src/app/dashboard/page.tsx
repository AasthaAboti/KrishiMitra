import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DeleteFieldButton } from "@/components/delete-field-button";
import { LogoutButton } from "@/components/logout-button";
import { FieldsOverviewMap } from "@/components/map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FieldRecord } from "@/lib/api";
import { cropIcon, cropName } from "@/lib/crops";
import { backendGet, getCurrentUser } from "@/lib/session";

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

function FieldCard({ field }: { field: FieldRecord }) {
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

// Reads the login cookie, so it must run per request (inside <Suspense>).
async function Dashboard() {
  const user = await getCurrentUser();
  if (!user) redirect("/login"); // not logged in -> send to login page
  const fields = (await backendGet<FieldRecord[]>("/fields")) ?? [];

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

      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Your fields</h2>
        <div className="flex gap-2">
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
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-10">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Dashboard />
      </Suspense>
    </main>
  );
}
