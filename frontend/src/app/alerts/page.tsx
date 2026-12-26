import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertIcon } from "@/components/alerts/alert-icon";
import { MarkReadButton } from "@/components/alerts/mark-read-button";
import { Button } from "@/components/ui/button";
import type { Alerts } from "@/lib/api";
import { backendGet, getCurrentUser } from "@/lib/session";

async function AlertList() {
  if (!(await getCurrentUser())) redirect("/login");
  const data = await backendGet<Alerts>("/alerts");

  if (!data) {
    return <p className="text-sm text-muted-foreground">Alerts can&apos;t be loaded right now. Please try again in a few minutes.</p>;
  }
  if (!data.location) {
    return (
      <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        <Link href="/weather" className="text-primary hover:underline">Set your farm&apos;s place</Link> to get weather alerts.
      </p>
    );
  }
  if (data.alerts.length === 0) {
    return (
      <p className="flex items-center gap-3 rounded-2xl border bg-card p-5 text-sm">
        <CircleCheck aria-hidden className="size-5 shrink-0 text-primary" />
        No dangerous weather expected in {data.location} for the next 7 days.
      </p>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Next 7 days in {data.location}</p>
        {data.unread > 0 && <MarkReadButton />}
      </div>
      <ul className="flex flex-col gap-3">
        {data.alerts.map((a) => (
          <li key={a.id} className="flex gap-4 rounded-2xl border bg-card p-5">
            <AlertIcon alert={a} />
            <div className="flex flex-col gap-1">
              <h2 className="flex flex-wrap items-center gap-2 font-semibold">
                {a.title}
                {a.level === "severe" && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">Severe</span>}
                {!a.read && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">New</span>}
              </h2>
              {a.detail && <p className="text-sm text-muted-foreground">{a.detail}</p>}
              <p className="text-sm">{a.advice}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function AlertsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-8">
      <div>
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/dashboard" />}>
          ← Dashboard
        </Button>
        <h1 className="mt-2 text-3xl font-bold text-primary">Weather alerts</h1>
        <p className="text-sm text-muted-foreground">
          Warnings for heavy rain or snow, thunderstorms, extreme heat, frost and strong wind at your farm.
        </p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Checking the forecast…</p>}>
        <AlertList />
      </Suspense>
    </main>
  );
}
