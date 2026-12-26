import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { Alerts } from "@/lib/api";
import { AlertIcon } from "./alert-icon";

// Top of the dashboard: the most serious alert the farmer hasn't read yet. Nothing if all are read.
export function AlertBanner({ alerts }: { alerts: Alerts }) {
  const top = alerts.alerts.find((a) => !a.read); // the backend sends severe first, then soonest
  if (!top) return null;
  const more = alerts.unread - 1;
  return (
    <Link href="/alerts"
      className={`flex items-center gap-3 rounded-2xl border p-4 transition-colors ${
        top.level === "severe" ? "border-red-500/40 bg-red-500/10 hover:bg-red-500/15" : "border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/15"}`}>
      <AlertIcon alert={top} />
      <div>
        <p className="font-semibold">{top.title}</p>
        <p className="text-sm text-muted-foreground">{top.advice}</p>
      </div>
      <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 text-xs">
        {more > 0 ? `+${more} more` : "View"} <ArrowUpRight aria-hidden className="size-3.5" />
      </span>
    </Link>
  );
}
