"use client";

import { CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";

export function MarkReadButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function markRead() {
    setBusy(true);
    setError("");
    try {
      await api("/alerts/read", { method: "POST" });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't reach the server.");
    }
    setBusy(false);
  }

  return (
    <div className="flex items-center gap-3">
      <Button variant="outline" size="sm" disabled={busy} onClick={markRead}>
        <CheckCheck /> Mark all as read
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
