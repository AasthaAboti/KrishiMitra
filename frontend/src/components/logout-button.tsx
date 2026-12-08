"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

export function LogoutButton() {
  const router = useRouter();
  async function logout() {
    await api("/auth/logout", { method: "POST" }); // backend deletes the cookie
    router.push("/login");
    router.refresh();
  }
  return (
    <Button variant="outline" onClick={logout}>
      Log out
    </Button>
  );
}
