import { Bell } from "lucide-react";
import Link from "next/link";

// Bell in the top bar, with the number of unread alerts.
export function AlertBell({ unread }: { unread: number }) {
  return (
    <Link href="/alerts" aria-label={unread ? `Weather alerts, ${unread} new` : "Weather alerts"}
      className="relative grid size-9 place-items-center rounded-full border bg-card transition-colors hover:bg-secondary">
      <Bell aria-hidden className="size-4" />
      {unread > 0 && (
        <span aria-hidden className="absolute -top-1 -right-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-semibold text-white">
          {unread}
        </span>
      )}
    </Link>
  );
}
