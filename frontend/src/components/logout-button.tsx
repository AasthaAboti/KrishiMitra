"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

export function LogoutButton({ className, compact }: { className?: string; compact?: boolean }) {
  const router = useRouter();
  async function logout() {
    await api("/auth/logout", { method: "POST" }); // backend deletes the cookie
    router.push("/login");
    router.refresh();
  }
  return (
    <Button variant="outline" onClick={logout} className={className} aria-label="Log out">
      {compact ? <LogOut /> : "Log out"}
    </Button>
  );
}
