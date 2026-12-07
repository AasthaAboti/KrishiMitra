"use client"; // runs in the browser, so it can call the backend and update live

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

type Status = "checking" | "online" | "offline";

export function BackendStatus() {
  const [status, setStatus] = useState<Status>("checking");

  // Ask the backend's /health route whether it is alive.
  async function check() {
    setStatus("checking");
    try {
      const res = await fetch(`${API_URL}/health`);
      const data = await res.json();
      setStatus(res.ok && data.status === "ok" ? "online" : "offline");
    } catch {
      // fetch throws if the backend is not running or CORS blocks us
      setStatus("offline");
    }
  }

  // Run the check once when the page first loads.
  useEffect(() => {
    check();
  }, []);

  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-muted-foreground">Backend:</span>
      {status === "checking" && <Badge variant="secondary">Checking…</Badge>}
      {status === "online" && (
        <Badge className="bg-green-600 text-white">Online</Badge>
      )}
      {status === "offline" && <Badge variant="destructive">Offline</Badge>}
      <Button variant="outline" size="sm" onClick={check}>
        Check again
      </Button>
    </div>
  );
}
