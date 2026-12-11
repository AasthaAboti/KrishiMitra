"use client"; // runs in the browser, so it can call the backend and update live

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Status = "checking" | "online" | "offline";

// Ask the backend's /health route whether it is alive.
async function fetchStatus(): Promise<Status> {
  try {
    const res = await fetch("/api/health"); // forwarded to the backend by next.config.ts
    const data = await res.json();
    return res.ok && data.status === "ok" ? "online" : "offline";
  } catch {
    return "offline"; // backend not running
  }
}

export function BackendStatus() {
  const [status, setStatus] = useState<Status>("checking");

  // Run the check once when the page first loads.
  useEffect(() => {
    fetchStatus().then(setStatus);
  }, []);

  function check() {
    setStatus("checking");
    fetchStatus().then(setStatus);
  }

  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-muted-foreground">Backend:</span>
      {status === "checking" && <Badge variant="secondary">Checking…</Badge>}
      {status === "online" && (
        <Badge className="bg-primary text-primary-foreground">Online</Badge>
      )}
      {status === "offline" && <Badge variant="destructive">Offline</Badge>}
      <Button variant="outline" size="sm" onClick={check}>
        Check again
      </Button>
    </div>
  );
}
